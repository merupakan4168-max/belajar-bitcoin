import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Layers,
  Lock,
  RotateCcw,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import {
  BOLT3_DEMO_REVOCATION_BASEPOINT_HEX,
  BOLT3_DEMO_SEED_HEX,
  BOLT3_MAX_COMMITMENT_INDEX,
  buildCommitmentOutputs,
  buildMultiHopHtlcRoute,
  calculateChannelReserveSat,
  calculateL2ScalingAmortization,
  type ChannelCloseKind,
  type ChannelStateSnapshot,
  describeCloseKind,
  deriveRevocationPubkey,
  evaluateChannelBreach,
  evaluateHtlcOutcome,
  generatePerCommitmentSecret,
  perCommitmentPointFromSecret,
} from '../../crypto/lightning';
import { SimulatorAudioGuide, type AudioGuideStep } from '../SimulatorAudioGuide';

type SimTabM12 = 'channel' | 'htlc' | 'scaling';

const AUDIO_STEPS: AudioGuideStep[] = [
  {
    id: 'm12-step-1',
    title: 'Setiap pembayaran di kanal memperbarui Commitment dan mencabut state lama',
    spokenText:
      'Alice dan Bob menyimpan saldo di multisig dua dari dua. Saat mengirim dana, keduanya menaikkan nomor Commitment dan menukar kunci pencabut untuk state sebelumnya. Jika salah satu mencoba curang menyiarkan transaksi lama, pihak jujur dapat menyapu output revocable milik penyiar pada commitment itu — jumlahnya bergantung pada isi commitment yang disiarkan.',
  },
  {
    id: 'm12-step-2',
    title: 'HTLC mengikat pembayaran multi-hop secara atomik dengan SHA-256',
    spokenText:
      'Dave membuat angka rahasia preimage R lalu mengirim hash-nya ke Alice. Dana terkunci sepanjang rute melalui Bob dan Carol, dan hanya cair mundur secara otomatis begitu Dave membocorkan R sebelum batas waktu blok CLTV habis.',
  },
  {
    id: 'm12-step-3',
    title: 'Selisih batas waktu CLTV mengecil menuju penerima akhir',
    spokenText:
      'Kontrak antara Alice ke Bob memiliki batas blok paling panjang, sedangkan Carol ke Dave paling pendek. Ini menjamin perantara selalu punya cukup waktu mengklaim uangnya kembali di Layer 1 jika jalur putus.',
  },
  {
    id: 'm12-step-4',
    title: 'Satu siklus buka-tutup kanal menampung ribuan pembayaran off-chain',
    spokenText:
      'Ribuan pembayaran harian cukup memakai dua transaksi on-chain saja untuk membuka dan menutup kanal, memangkas biaya serta menghemat lebih dari sembilan puluh sembilan persen ruang blok Layer 1.',
  },
];

const INITIAL_CAPACITY = 1_000_000;

/** Snapshot demo dengan derivasi BOLT #3 nyata (seed/basepoint demo Appendix E). */
function makeChannelSnapshot(
  commitmentIndex: number,
  aliceSat: number,
  bobSat: number,
  lastAction: string
): ChannelStateSnapshot {
  const boltIndex = BOLT3_MAX_COMMITMENT_INDEX - BigInt(commitmentIndex);
  const secret = generatePerCommitmentSecret(BOLT3_DEMO_SEED_HEX, boltIndex);
  const point = secret.valid
    ? perCommitmentPointFromSecret(secret.secretHex)
    : { valid: false, pointHex: '' };
  const revocation = point.valid
    ? deriveRevocationPubkey(BOLT3_DEMO_REVOCATION_BASEPOINT_HEX, point.pointHex)
    : { valid: false, pubkeyHex: '' };
  return {
    commitmentIndex,
    aliceSat,
    bobSat,
    revocationHashHex: revocation.pubkeyHex,
    revocationPubkeyHex: revocation.pubkeyHex,
    perCommitmentPointHex: point.pointHex,
    lastAction,
  };
}

const INITIAL_STATES: ChannelStateSnapshot[] = [
  makeChannelSnapshot(
    0,
    700_000,
    300_000,
    'Kanal 2-of-2 dibuka (Funding Tx #0 terkonfirmasi)'
  ),
];

const integerFormatter = new Intl.NumberFormat('id-ID');
function fmt(val: number): string {
  return integerFormatter.format(val);
}

export function LightningSimulator() {
  const [activeTab, setActiveTab] = useState<SimTabM12>('channel');

  // Tab 1: Payment Channel & LN-Penalty
  const [states, setStates] = useState<ChannelStateSnapshot[]>(INITIAL_STATES);
  const [transferAmountSat, setTransferAmountSat] = useState<number>(50_000);
  const [broadcastIndex, setBroadcastIndex] = useState<number>(0);
  const [broadcaster, setBroadcaster] = useState<'Alice' | 'Bob'>('Alice');

  // Tab 2: Multi-Hop HTLC
  const [preimageSeed, setPreimageSeed] = useState<string>('kopi-pagi-210000');
  const [htlcAmountSat, setHtlcAmountSat] = useState<number>(100_000);
  const [htlcPhase, setHtlcPhase] = useState<'invoice' | 'locked' | 'settled' | 'refunded'>(
    'locked'
  );

  // Tab 3: L1 vs L2 Amortization
  const [offchainCount, setOffchainCount] = useState<number>(500);
  const [l1FeeRate, setL1FeeRate] = useState<number>(25);
  const [useTaprootClose, setUseTaprootClose] = useState<boolean>(true);

  const [closeKind, setCloseKind] = useState<ChannelCloseKind>('cooperative');
  const [htlcCurrentHeight, setHtlcCurrentHeight] = useState<number>(880_000);

  const latestState = states[states.length - 1];
  // Contoh 1% dari kapasitas — parameter negosiasi BOLT #2, bukan angka universal.
  const channelReserveSat = calculateChannelReserveSat(INITIAL_CAPACITY, 1);

  const sendOffchain = (direction: 'A_TO_B' | 'B_TO_A') => {
    const amt = Math.max(1_000, Math.floor(transferAmountSat));
    if (direction === 'A_TO_B' && latestState.aliceSat - amt < channelReserveSat) return;
    if (direction === 'B_TO_A' && latestState.bobSat - amt < channelReserveSat) return;

    const nextIdx = latestState.commitmentIndex + 1;
    const nextAlice =
      direction === 'A_TO_B' ? latestState.aliceSat - amt : latestState.aliceSat + amt;
    const nextBob =
      direction === 'A_TO_B' ? latestState.bobSat + amt : latestState.bobSat - amt;

    const snapshot: ChannelStateSnapshot = makeChannelSnapshot(
      nextIdx,
      nextAlice,
      nextBob,
      direction === 'A_TO_B'
        ? `Alice → Bob ${fmt(amt)} sat (State #${latestState.commitmentIndex} dicabut)`
        : `Bob → Alice ${fmt(amt)} sat (State #${latestState.commitmentIndex} dicabut)`
    );
    setStates((prev) => [...prev, snapshot]);
  };

  const resetChannel = () => {
    setStates(INITIAL_STATES);
    setBroadcastIndex(0);
    setBroadcaster('Alice');
  };

  const breachEval = useMemo(
    () => evaluateChannelBreach(states, broadcastIndex, broadcaster),
    [states, broadcastIndex, broadcaster]
  );

  const htlcRoute = useMemo(
    () => buildMultiHopHtlcRoute(preimageSeed, htlcAmountSat, 880_000, 500),
    [preimageSeed, htlcAmountSat]
  );

  const latestOutputs = useMemo(
    () =>
      buildCommitmentOutputs({
        localBalanceSat: latestState.aliceSat,
        remoteBalanceSat: latestState.bobSat,
      }).outputs,
    [latestState]
  );

  const htlcOutcome = useMemo(
    () =>
      evaluateHtlcOutcome({
        paymentHashHex: htlcRoute.paymentHashHex32,
        preimageHex: htlcPhase === 'settled' ? htlcRoute.preimageHex32 : undefined,
        cltvExpiryHeight: htlcRoute.hops[htlcRoute.hops.length - 1].cltvExpiryHeight,
        currentHeight: htlcCurrentHeight,
      }),
    [htlcRoute, htlcPhase, htlcCurrentHeight]
  );

  const closeDescription = useMemo(() => describeCloseKind(closeKind), [closeKind]);

  const scaling = useMemo(
    () => calculateL2ScalingAmortization(offchainCount, l1FeeRate, useTaprootClose),
    [offchainCount, l1FeeRate, useTaprootClose]
  );

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="text-xs font-medium text-amber-300">
          03. Simulator Interaktif (Payment Channel 2-of-2, HTLC SHA-256 &amp; Skalabilitas L2)
        </div>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Perbarui Saldo Kanal Off-Chain, Uji Hukuman Curang LN-Penalty, &amp; Lacak HTLC
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-300">
          Derivasi kunci BOLT #3 (per-commitment secret, per-commitment point, revocation pubkey)
          dihitung nyata di <code className="font-mono text-amber-200">src/crypto/lightning.ts</code> dan
          diuji terhadap vektor resmi Appendix D/E. Simulator ini TIDAK membangun/menandatangani
          commitment transaction BOLT #3 secara lengkap — jenis output dan jalur spend-nya dimodelkan.
        </p>

        {/* Tab Bar */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'channel' as const, label: 'Payment Channel & LN-Penalty', icon: Lock },
              { id: 'htlc' as const, label: 'Rute Multi-Hop HTLC (SHA-256)', icon: Zap },
              { id: 'scaling' as const, label: 'Amortisasi Ruang Blok L1 vs L2', icon: Layers },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-700 bg-slate-900 dark:bg-slate-950 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: PAYMENT CHANNEL & BREACH REMEDY */}
        {activeTab === 'channel' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-300">
                    Transaksi Off-Chain (Commitment #{latestState.commitmentIndex})
                  </span>
                  <button
                    type="button"
                    onClick={resetChannel}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="space-y-1">
                  <label htmlFor="m12-amt" className="block text-xs text-slate-300">
                    Nominal Transfer Off-Chain (satoshi · contoh reserve 1% — parameter negosiasi
                    BOLT #2, bukan universal — = {fmt(channelReserveSat)} sat)
                  </label>
                  <input
                    id="m12-amt"
                    type="number"
                    min={1000}
                    max={500000}
                    step={10000}
                    value={transferAmountSat}
                    onChange={(e) => setTransferAmountSat(Math.max(1000, Number(e.target.value) || 0))}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={latestState.aliceSat - transferAmountSat < channelReserveSat}
                    onClick={() => sendOffchain('A_TO_B')}
                    className="min-h-[40px] rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                  >
                    Kirim Alice → Bob
                  </button>
                  <button
                    type="button"
                    disabled={latestState.bobSat - transferAmountSat < channelReserveSat}
                    onClick={() => sendOffchain('B_TO_A')}
                    className="min-h-[40px] rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                  >
                    Kirim Bob → Alice
                  </button>
                </div>

                <div className="border-t border-slate-800 pt-3 space-y-2.5">
                  <div className="text-xs font-semibold text-red-300">
                    Uji Kecurangan (Broadcast State ke Layer 1)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="m12-cheater" className="block text-[11px] text-slate-400">
                        Pelaku Siar L1
                      </label>
                      <select
                        id="m12-cheater"
                        value={broadcaster}
                        onChange={(e) => setBroadcaster(e.target.value as 'Alice' | 'Bob')}
                        className="mt-1 min-h-[38px] w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
                      >
                        <option value="Alice">Alice</option>
                        <option value="Bob">Bob</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="m12-state-pick" className="block text-[11px] text-slate-400">
                        State yang Disiarkan
                      </label>
                      <select
                        id="m12-state-pick"
                        value={broadcastIndex}
                        onChange={(e) => setBroadcastIndex(Number(e.target.value))}
                        className="mt-1 min-h-[38px] w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                      >
                        {states.map((st) => (
                          <option key={st.commitmentIndex} value={st.commitmentIndex}>
                            Commitment #{st.commitmentIndex} ({fmt(st.aliceSat)} / {fmt(st.bobSat)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <SimulatorAudioGuide
                moduleLabel="Modul 12 — Skalabilitas & Lightning Network"
                steps={AUDIO_STEPS}
                bitcoinComparison="Derivasi kunci mengikuti BOLT #3 Appendix D/E dan diuji terhadap vektor resmi; skrip asimetris to_local (OP_IF <revocation> OP_ELSE <to_self_delay> OP_CSV OP_DROP <local> OP_ENDIF OP_CHECKSIG) dijelaskan, tetapi konstruksi/tanda tangan commitment transaction BOLT #3 yang lengkap tidak dibangun simulator ini (model edukasi, bukan node Lightning)."
              />
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-300">
                    Pembagian Saldo Kanal 2-of-2 (Total {fmt(INITIAL_CAPACITY)} sat)
                  </span>
                  <span className="font-mono text-slate-400">
                    State Aktif #{latestState.commitmentIndex}
                  </span>
                </div>

                <div className="h-4 w-full overflow-hidden rounded-full bg-slate-800 flex">
                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{ width: `${(latestState.aliceSat / INITIAL_CAPACITY) * 100}%` }}
                  />
                  <div
                    className="h-full bg-sky-500 transition-all"
                    style={{ width: `${(latestState.bobSat / INITIAL_CAPACITY) * 100}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-slate-400">Saldo Alice</div>
                    <div className="mt-1 font-mono text-base font-bold text-amber-300">
                      {fmt(latestState.aliceSat)} sat
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-slate-400">Saldo Bob</div>
                    <div className="mt-1 font-mono text-base font-bold text-sky-300">
                      {fmt(latestState.bobSat)} sat
                    </div>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-950 px-3 py-2 text-[11px] text-slate-300 [overflow-wrap:anywhere]">
                  <span className="text-slate-400">Pembaruan terakhir:</span>{' '}
                  {latestState.lastAction} ·{' '}
                  <span className="font-mono text-emerald-300">
                    RevPubkey BOLT #3: {(latestState.revocationPubkeyHex ?? latestState.revocationHashHex).slice(0, 16)}…
                  </span>
                </div>
              </div>

              <div
                className={`rounded-xl border p-4 sm:p-5 ${
                  breachEval.penaltyTriggered
                    ? 'border-red-800 bg-red-950/40 text-red-100'
                    : 'border-emerald-700 bg-emerald-950/35 text-emerald-100'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  {breachEval.penaltyTriggered ? (
                    <ShieldAlert className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {breachEval.penaltyTriggered
                      ? `LN-PENALTY: ${breachEval.honestParty} menyapu output revocable ${breachEval.cheater} (${fmt(breachEval.sweepableSat)} dari total disiarkan ${fmt(breachEval.totalChannelSat)} sat)`
                      : `Commitment #${breachEval.broadcastedIndex} Sah (Tidak Ada Pelanggaran)`}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed opacity-90">{breachEval.summary}</p>
                {breachEval.penaltyTriggered && (
                  <ul className="mt-3 space-y-1 text-[11px] leading-relaxed">
                    {breachEval.sweepableOutputs.map((o) => (
                      <li key={`sweep-${o.kind}`} className="font-mono">
                        Dapat disapu: {o.kind} · {fmt(o.amountSat)} sat · owner {o.owner}
                      </li>
                    ))}
                    {breachEval.nonSweepableOutputs.map((o) => (
                      <li key={`keep-${o.kind}`} className="font-mono opacity-80">
                        Tetap milik owner: {o.kind} · {fmt(o.amountSat)} sat · owner {o.owner}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">
                  Jenis Output pada Commitment Terbaru (perspektif Alice)
                </div>
                <ul className="space-y-2 text-[11px] leading-relaxed text-slate-300">
                  {latestOutputs.map((o) => (
                    <li key={o.kind} className="rounded-lg bg-slate-950 px-3 py-2">
                      <span className="font-mono font-semibold text-slate-100">{o.kind}</span> ·{' '}
                      {fmt(o.amountSat)} sat · owner {o.owner} ·{' '}
                      {o.revocable ? 'revocable via revocation key' : 'tidak dapat disapu lawan'}
                      <span className="block text-slate-400">{o.conditions[0]}</span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-slate-800 pt-3">
                  <div className="text-xs font-semibold text-slate-200">Jenis Penutupan Kanal</div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={closeKind === 'cooperative'}
                      onClick={() => setCloseKind('cooperative')}
                      className={`min-h-[36px] rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${closeKind === 'cooperative' ? 'border-amber-500 bg-amber-500 text-slate-950 font-bold' : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'}`}
                    >
                      Cooperative Close
                    </button>
                    <button
                      type="button"
                      aria-pressed={closeKind === 'force'}
                      onClick={() => setCloseKind('force')}
                      className={`min-h-[36px] rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${closeKind === 'force' ? 'border-amber-500 bg-amber-500 text-slate-950 font-bold' : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'}`}
                    >
                      Force Close (Unilateral)
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                    {closeDescription.summary}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Transaksi on-chain: {closeDescription.onchainTransactions.join(' → ')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MULTI-HOP HTLC */}
        {activeTab === 'htlc' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="text-xs font-semibold text-amber-300">
                  Invoice Dave (Preimage R &amp; SHA-256 Payment Hash)
                </div>

                <div className="space-y-1">
                  <label htmlFor="m12-preimage" className="block text-xs text-slate-300">
                    Teks Rahasia Preimage R milik Dave (contoh — preimage nyata harus berupa 32 byte acak dari RNG aman; teks berentropi rendah dapat ditebak dari payment hash-nya)
                  </label>
                  <input
                    id="m12-preimage"
                    value={preimageSeed}
                    onChange={(e) => setPreimageSeed(e.target.value)}
                    spellCheck={false}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="m12-htlc-amt" className="block text-xs text-slate-300">
                    Nilai Invoice untuk Dave (satoshi)
                  </label>
                  <input
                    id="m12-htlc-amt"
                    type="number"
                    min={1000}
                    step={5000}
                    value={htlcAmountSat}
                    onChange={(e) => setHtlcAmountSat(Math.max(1000, Number(e.target.value) || 1000))}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="m12-height" className="block text-xs text-slate-300">
                    Tinggi Blok Saat Ini (dibandingkan CLTV hop terakhir)
                  </label>
                  <input
                    id="m12-height"
                    type="number"
                    min={1}
                    step={10}
                    value={htlcCurrentHeight}
                    onChange={(e) => setHtlcCurrentHeight(Math.max(1, Number(e.target.value) || 1))}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5 border-t border-slate-800 pt-3">
                  <div className="text-xs text-slate-300">Tahap Eksekusi Atomik HTLC:</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'invoice' as const, label: '1. Buat Invoice (H)' },
                        { id: 'locked' as const, label: '2. Kunci HTLC Maju' },
                        { id: 'settled' as const, label: '3. Buka R & Cairkan' },
                        { id: 'refunded' as const, label: '4. Simulasi Timeout' },
                      ]
                    ).map((ph) => (
                      <button
                        key={ph.id}
                        type="button"
                        onClick={() => setHtlcPhase(ph.id)}
                        className={`min-h-[36px] rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                          htlcPhase === ph.id
                            ? 'border-amber-500 bg-amber-500 text-slate-950 font-bold'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {ph.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-[10px] text-slate-400">
                      Payment Hash H = SHA256(R) (Publik)
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-amber-200 [overflow-wrap:anywhere]">
                      {htlcRoute.paymentHashHex32}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-[10px] text-slate-400">
                      Preimage Rahasia R (Hanya Dibuka Saat Klaim)
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-emerald-300 [overflow-wrap:anywhere]">
                      {htlcPhase === 'settled'
                        ? htlcRoute.preimageHex32
                        : 'TERSEMBUNYI (diketahui hanya oleh Dave)'}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {htlcRoute.hops.map((hop) => (
                    <div
                      key={hop.hopIndex}
                      className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                          <span>Hop {hop.hopIndex}:</span>
                          <span className="text-amber-300">{hop.from}</span>
                          <ArrowRight className="h-3 w-3 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                          <span className="text-sky-300">{hop.to}</span>
                        </div>
                        <span className="font-mono text-[11px] text-emerald-300">
                          {fmt(hop.amountSat)} sat · CLTV #{fmt(hop.cltvExpiryHeight)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {htlcPhase === 'invoice' &&
                          `Menunggu penguncian dana terhadap H (${htlcRoute.paymentHashHex32.slice(0, 12)}…).`}
                        {htlcPhase === 'locked' &&
                          `HTLC terkunci hingga blok #${fmt(hop.cltvExpiryHeight)} (delta +${hop.cltvDelta}). Fee hop: ${hop.routingFeeSat} sat.`}
                        {htlcPhase === 'settled' &&
                          `CAIR! ${hop.to} menyerahkan preimage R dan mengklaim ${fmt(hop.amountSat)} sat secara atomik.`}
                        {htlcPhase === 'refunded' &&
                          `TIMEOUT! Lewat blok #${fmt(hop.cltvExpiryHeight)} tanpa R, dana kembali utuh ke ${hop.from}.`}
                      </p>
                    </div>
                  ))}
                </div>

                <div className={`rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${htlcOutcome.outcome === 'success' ? 'border-emerald-700 bg-emerald-950/40 text-emerald-100' : htlcOutcome.outcome === 'timeout' ? 'border-red-800 bg-red-950/40 text-red-100' : 'border-slate-700 bg-slate-950/70 text-slate-300'}`}>
                  <strong>Hasil evaluasi HTLC (hop terakhir): {htlcOutcome.outcome.toUpperCase()}</strong>
                  <span className="block mt-0.5">{htlcOutcome.reason}</span>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-300">
                  Total dikirim Alice:{' '}
                  <strong className="font-mono text-white">
                    {fmt(htlcRoute.totalSentByAliceSat)} sat
                  </strong>{' '}
                  · Total fee routing (Bob + Carol):{' '}
                  <strong className="font-mono text-amber-300">
                    {fmt(htlcRoute.totalRoutingFeeSat)} sat
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: L1 VS L2 SCALING AMORTIZATION */}
        {activeTab === 'scaling' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div className="text-xs font-semibold text-amber-300">
                  Simulasi Efisiensi Ruang Blok L1 vs Layer 2
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <label htmlFor="m12-offchain-n">Jumlah Pembayaran Off-Chain</label>
                    <span className="font-mono font-bold text-amber-200">
                      {fmt(offchainCount)} tx
                    </span>
                  </div>
                  <input
                    id="m12-offchain-n"
                    type="range"
                    min={10}
                    max={5000}
                    step={10}
                    value={offchainCount}
                    onChange={(e) => setOffchainCount(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <label htmlFor="m12-feerate">Fee Rate Layer 1</label>
                    <span className="font-mono font-bold text-sky-300">{l1FeeRate} sat/vB</span>
                  </div>
                  <input
                    id="m12-feerate"
                    type="range"
                    min={2}
                    max={150}
                    step={1}
                    value={l1FeeRate}
                    onChange={(e) => setL1FeeRate(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useTaprootClose}
                    onChange={(e) => setUseTaprootClose(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>Gunakan Simple Taproot Channel Close (MuSig2 ~111 vB)</span>
                </label>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-emerald-700 bg-emerald-950/35 p-4 sm:p-5 text-emerald-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>
                      Hemat {scaling.vbytesSavedPercent.toFixed(1)}% Ruang Blok Layer 1
                    </span>
                  </div>
                  <span className="font-mono text-xs text-emerald-200">
                    ~{scaling.effectiveFeePerL2TxSat.toFixed(1)} sat biaya L1/pembayaran
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="text-slate-400">Jika Semua di L1 On-Chain</div>
                    <div className="mt-1 font-mono text-lg font-bold text-red-300">
                      {fmt(scaling.onchainAllFeeSat)} sat
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {fmt(scaling.onchainAllVbytes)} vB
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="text-slate-400">Kanal L2 (Open + Close Saja)</div>
                    <div className="mt-1 font-mono text-lg font-bold text-emerald-300">
                      {fmt(scaling.l2LifecycleFeeSat)} sat
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {fmt(scaling.l2LifecycleVbytes)} vB
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
                  <span>
                    Tanpa Layer 2, {fmt(offchainCount)} transaksi harian tersebut akan memakan{' '}
                    <strong className="font-mono text-white">
                      {scaling.l1BlocksNeededIfAllOnchain.toFixed(3)} blok penuh
                    </strong>{' '}
                    dan langsung mendorong antrean mempool (Modul 08) naik drastis.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <a
          href="#kalkulator"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-slate-800"
        >
          Buka lembar hitung: amortisasi Layer 2, reserve parameter BOLT #2, &amp; biaya routing multi-hop →
        </a>
      </div>
    </section>
  );
}
