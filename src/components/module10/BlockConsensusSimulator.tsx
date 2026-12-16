import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitFork,
  Scale,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  evaluateForkReorg,
  type SimulatedBlockValidationInput,
  validateBlockConsensus,
} from '../../crypto/consensus';
import { parseHexBitsInput } from '../../crypto/pow';
import { SimulatorAudioGuide, type AudioGuideStep } from '../SimulatorAudioGuide';

type SimTabM10 = 'pipeline' | 'reorg' | 'policy';

const AUDIO_STEPS: AudioGuideStep[] = [
  {
    id: 'm10-step-1',
    title: 'Audit dari CheckBlock, ContextualCheckBlock, hingga ConnectBlock',
    spokenText:
      'Bitcoin Core memeriksa aturan bebas konteks yang murah lebih dulu di CheckBlock—seperti ukuran pra-witness, posisi coinbase, legacy SigOps, dan akar Merkle. Setelah konteks rantai induk cocok di ContextualCheckBlock (nLockTime BIP 113, BIP 34, witness commitment, dan bobot penuh empat juta Weight Unit), barulah ConnectBlock membuka database UTXO untuk cek input, BIP 68 SequenceLocks, SigOps Cost penuh, skrip, dan batas coinbase.',
  },
  {
    id: 'm10-step-2',
    title: 'Penambang dilarang mengklaim satu satoshi pun berlebih',
    spokenText:
      'Pada tahap ConnectBlock, total output transaksi coinbase tidak boleh melampaui subsidi halving ditambah seluruh biaya transaksi blok. Satu satoshi saja berlebih langsung memicu penolakan bad-cb-amount.',
  },
  {
    id: 'm10-step-3',
    title: 'Chainwork lebih besar selalu mengalahkan jumlah blok',
    spokenText:
      'Saat terjadi fork, node memilih rantai dengan akumulasi total Proof-of-Work tertinggi bernama nChainWork, bukan cabang dengan jumlah blok terbanyak. Jika cabang baru menang, terjadi reorganisasi rantai otomatis.',
  },
  {
    id: 'm10-step-4',
    title: 'Kebijakan mempool berbeda dengan aturan konsensus mutlak',
    spokenText:
      'Transaksi dengan fee sangat kecil atau keluaran dust biasanya ditolak oleh mempool lokal demi mencegah spam. Namun jika penambang memasukkannya ke dalam blok yang sah, semua full node tetap wajib menerima blok tersebut.',
  },
];

export const DEFAULT_VALID_BLOCK: SimulatedBlockValidationInput = {
  height: 840005,
  headerPowValid: true,
  blockWeight: 3_880_000,
  sigopsCost: 14_200,
  txCount: 6,
  hasCoinbaseFirst: true,
  hasExtraCoinbase: false,
  duplicateTxidInBlock: false,
  merkleRootOverrideBad: false,
  nTime: 1713601200,
  medianTimePast: 1713598200,
  networkAdjustedTime: 1713601300,
  bip34HeightValid: true,
  nonFinalTxPresent: false,
  missingOrDoubleSpentUtxo: false,
  spendsCoinbaseUtxo: true,
  oldestSpentCoinbaseAge: 105,
  totalInputsSat: 250_000_000,
  totalRegularOutputsSat: 235_000_000, // fee = 15.000.000 sat
  coinbaseClaimSat: 312_500_000 + 15_000_000, // 3,125 BTC + 0,15 BTC fee
};

interface PolicyScenario {
  id: string;
  label: string;
  description: string;
  acceptedByMempool: boolean;
  acceptedInBlock: boolean;
  mempoolReason: string;
  consensusReason: string;
}

const POLICY_SCENARIOS: PolicyScenario[] = [
  {
    id: 'std-p2wpkh',
    label: 'Transaksi P2WPKH Normal (12 sat/vB)',
    description: 'Transaksi SegWit standar dengan fee wajar 12 sat/vB dan tanpa input dust.',
    acceptedByMempool: true,
    acceptedInBlock: true,
    mempoolReason: 'LOLOS Policy: memenuhi IsStandardTx() dan minRelayTxFee >= 1 sat/vB.',
    consensusReason: 'LOLOS Konsensus: tanda tangan, input UTXO, dan konservasi nilai sah.',
  },
  {
    id: 'zero-fee',
    label: 'Transaksi 0 sat/vB (Tanpa Biaya)',
    description: 'Transaksi valid secara kriptografi, tetapi pengirim memasang fee 0 satoshi.',
    acceptedByMempool: false,
    acceptedInBlock: true,
    mempoolReason: 'DITOLAK Mempool (min relay fee not met): node lokal menolak menyebarkan transaksi gratis agar tidak terkena spam.',
    consensusReason: 'LOLOS Konsensus di Blok: aturan konsensus hanya mewajibkan input >= output (0 fee sah jika ditambang penambang).',
  },
  {
    id: 'dust-output',
    label: 'Output Dust (200 satoshi P2PKH)',
    description: 'Mengirim 200 satoshi ke alamat P2PKH (lebih kecil dari batas dust 546 satoshi).',
    acceptedByMempool: false,
    acceptedInBlock: true,
    mempoolReason: 'DITOLAK Mempool (dust): biaya untuk membelanjakan UTXO ini di masa depan lebih mahal dari nilainya sendiri.',
    consensusReason: 'LOLOS Konsensus di Blok: tidak ada batas minimal satoshi per output di aturan konsensus Bitcoin Core (selama >= 0).',
  },
  {
    id: 'bare-script',
    label: 'Bare Script Khusus (Non-Standard ScriptPubKey)',
    description: 'Mengunci koin langsung dengan skrip teka-teki hash OP_SHA256 <hash> OP_EQUAL tanpa bungkus P2SH/P2WSH.',
    acceptedByMempool: false,
    acceptedInBlock: true,
    mempoolReason: 'DITOLAK Mempool (scriptpubkey): IsStandard() hanya meneruskan template skrip standar demi keamanan relay.',
    consensusReason: 'LOLOS Konsensus di Blok: jika dikirim langsung ke pool penambang, full node tetap menerima bloknya.',
  },
  {
    id: 'inflation-coinbase',
    label: 'Coinbase Mengklaim +1 Satoshi Lebih Banyak',
    description: 'Penambang menyusun transaksi coinbase melebihi subsidi halving + total fee blok.',
    acceptedByMempool: false,
    acceptedInBlock: false,
    mempoolReason: 'TIDAK MASUK Mempool: transaksi coinbase tidak pernah disebarkan lewat mempool.',
    consensusReason: 'DITOLAK Konsensus (bad-cb-amount): seluruh full node menolak blok secara permanen di ConnectBlock().',
  },
];

const integerFormatter = new Intl.NumberFormat('id-ID');
function fmt(val: number): string {
  return integerFormatter.format(val);
}

export function BlockConsensusSimulator() {
  const [activeTab, setActiveTab] = useState<SimTabM10>('pipeline');

  // Tab 1: Block validation pipeline state
  const [blockInput, setBlockInput] = useState<SimulatedBlockValidationInput>(DEFAULT_VALID_BLOCK);
  const [activePresetLabel, setActivePresetLabel] = useState<string>('Lolos Model Simulasi #840.005');

  // Tab 2: Fork / Chainwork Reorg state
  const [blocksA, setBlocksA] = useState<number>(3);
  const [bitsAHex, setBitsAHex] = useState<string>('0x1d00ffff');
  const [blocksB, setBlocksB] = useState<number>(2);
  const [bitsBHex, setBitsBHex] = useState<string>('0x1c7fffff');

  // Tab 3: Consensus vs Policy state
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>(POLICY_SCENARIOS[1].id);

  const report = useMemo(() => validateBlockConsensus(blockInput), [blockInput]);

  const parsedBitsA = parseHexBitsInput(bitsAHex) ?? 0x1d00ffff;
  const parsedBitsB = parseHexBitsInput(bitsBHex) ?? 0x1c7fffff;
  const forkResult = useMemo(
    () => evaluateForkReorg(blocksA, parsedBitsA, blocksB, parsedBitsB, 'A'),
    [blocksA, parsedBitsA, blocksB, parsedBitsB]
  );

  const activePolicyScenario =
    POLICY_SCENARIOS.find((item) => item.id === selectedPolicyId) ?? POLICY_SCENARIOS[0];

  const applyScenario = (
    label: string,
    patch: Partial<SimulatedBlockValidationInput>
  ) => {
    setActivePresetLabel(label);
    setBlockInput({ ...DEFAULT_VALID_BLOCK, ...patch });
  };

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="text-xs font-medium text-amber-300">
          03. Simulator Interaktif (Pipeline Validasi Bitcoin Core &amp; Chainwork Reorg)
        </div>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Uji 3 Gerbang Validasi Blok, Adu Fork Chainwork, &amp; Filter Consensus vs Policy
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-300">
          Ubah parameter blok atau sengaja langgar satu aturan konsensus di bawah ini untuk melihat
          tahap mana yang menolak blok beserta kode penolakan{' '}
          <code className="font-mono text-amber-200">BlockValidationState</code> dari Bitcoin Core.
        </p>

        {/* Tab Bar */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'pipeline' as const, label: 'Pipeline Validasi 3 Tahap', icon: ShieldCheck },
              { id: 'reorg' as const, label: 'Fork, nChainWork & Reorg', icon: GitFork },
              { id: 'policy' as const, label: 'Consensus vs Policy Mempool', icon: Scale },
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

        {/* TAB 1: VALIDATION PIPELINE */}
        {activeTab === 'pipeline' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-300">
                    Skenario Uji Blok ({activePresetLabel})
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyScenario('Lolos Model Simulasi #840.005', {})}
                    className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Lolos Model Simulasi
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyScenario('Inflasi +1 Satoshi', {
                        coinbaseClaimSat: 327_500_001,
                      })
                    }
                    className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-red-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Over-Claim +1 sat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyScenario('Coinbase Muda (<100)', {
                        spendsCoinbaseUtxo: true,
                        oldestSpentCoinbaseAge: 42,
                      })
                    }
                    className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-slate-800 cursor-pointer"
                  >
                    Coinbase Umur 42
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyScenario('Mutasi Merkle CVE-2012-2459', {
                        duplicateTxidInBlock: true,
                      })
                    }
                    className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Mutasi Merkle
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyScenario('Timestamp Terlalu Tua', {
                        nTime: DEFAULT_VALID_BLOCK.medianTimePast - 120,
                      })
                    }
                    className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-slate-800 cursor-pointer"
                  >
                    nTime &le; MTP
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyScenario('Melebihi 4M WU', {
                        blockWeight: 4_000_004,
                      })
                    }
                    className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-red-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Weight &gt; 4M WU
                  </button>
                </div>

                <div className="space-y-3 border-t border-slate-800 pt-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label htmlFor="m10-weight" className="block text-xs text-slate-300">
                        Block Weight (maks 4.000.000)
                      </label>
                      <input
                        id="m10-weight"
                        type="number"
                        step={10000}
                        value={blockInput.blockWeight}
                        onChange={(e) =>
                          setBlockInput((prev) => ({
                            ...prev,
                            blockWeight: Math.max(1, Number(e.target.value) || 0),
                          }))
                        }
                        className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="m10-sigops" className="block text-xs text-slate-300">
                        SigOps Cost (maks 80.000)
                      </label>
                      <input
                        id="m10-sigops"
                        type="number"
                        step={1000}
                        value={blockInput.sigopsCost}
                        onChange={(e) =>
                          setBlockInput((prev) => ({
                            ...prev,
                            sigopsCost: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label htmlFor="m10-cb-claim" className="block text-xs text-slate-300">
                        Klaim Coinbase (satoshi)
                      </label>
                      <input
                        id="m10-cb-claim"
                        type="number"
                        step={1}
                        value={blockInput.coinbaseClaimSat}
                        onChange={(e) =>
                          setBlockInput((prev) => ({
                            ...prev,
                            coinbaseClaimSat: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="m10-cb-age" className="block text-xs text-slate-300">
                        Umur Input Coinbase (min 100)
                      </label>
                      <input
                        id="m10-cb-age"
                        type="number"
                        min={0}
                        max={500}
                        value={blockInput.oldestSpentCoinbaseAge}
                        onChange={(e) =>
                          setBlockInput((prev) => ({
                            ...prev,
                            spendsCoinbaseUtxo: true,
                            oldestSpentCoinbaseAge: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blockInput.bip34HeightValid}
                        onChange={(e) =>
                          setBlockInput((prev) => ({ ...prev, bip34HeightValid: e.target.checked }))
                        }
                        className="accent-amber-500"
                      />
                      <span>BIP 34 Height Cocok</span>
                    </label>
                    <label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!blockInput.missingOrDoubleSpentUtxo}
                        onChange={(e) =>
                          setBlockInput((prev) => ({
                            ...prev,
                            missingOrDoubleSpentUtxo: !e.target.checked,
                          }))
                        }
                        className="accent-amber-500"
                      />
                      <span>Semua UTXO Ada</span>
                    </label>
                  </div>
                </div>
              </div>

              <SimulatorAudioGuide
                moduleLabel="Modul 10 — Validasi Blok & Konsensus"
                steps={AUDIO_STEPS}
                bitcoinComparison="Urutan 12 pemeriksaan di sebelah kanan adalah model simulasi edukatif dari validateBlockConsensus(). Untuk alur Bitcoin Core v28.0 yang lebih rinci (AcceptBlockHeader, CheckBlock pra-witness/legacy sigops, ContextualCheckBlock weight penuh/BIP 113/BIP 34, dan ConnectBlock UTXO/BIP 68/SigOps Cost penuh), lihat panel Peta Gerbang Validasi Blok di bawah."
              />
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div
                className={`rounded-xl border p-4 sm:p-5 ${
                  report.accepted
                    ? 'border-emerald-700 bg-emerald-950/35 text-emerald-100'
                    : 'border-red-800 bg-red-950/35 text-red-100'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    {report.accepted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {report.accepted
                        ? 'LOLOS MODEL SIMULASI (bukan bukti diterima Bitcoin Core)'
                        : `BLOK DITOLAK di ${report.failedStage} · "${report.firstRejectCode}"`}
                    </span>
                  </div>
                  <span className="font-mono text-xs">
                    Batas Coinbase: {fmt(report.maxAllowedCoinbaseSat)} sat
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-300">
                    Daftar Audit Konsensus ({report.checks.length} Pengecekan Berurutan)
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 [overflow-wrap:anywhere]">
                    Merkle: {report.computedMerkleRoot.slice(0, 18)}…
                  </span>
                </div>

                <div className="space-y-2">
                  {report.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className={`rounded-lg border p-3 ${
                        chk.passed
                          ? 'border-slate-800 bg-slate-950/80'
                          : 'border-red-800 bg-red-950/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                          {chk.passed ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className="h-3.5 w-3.5 shrink-0 text-red-400"
                              aria-hidden="true"
                            />
                          )}
                          <span>{chk.label}</span>
                        </div>
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              chk.evidence === 'computed'
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-slate-500/20 text-slate-300'
                            }`}
                          >
                            {chk.evidence === 'computed' ? 'DIHITUNG' : 'FIXTURE'}
                          </span>
                          <span
                            className={`font-mono text-[10px] ${
                              chk.passed ? 'text-slate-400' : 'font-bold text-red-300'
                            }`}
                          >
                            {chk.passed ? chk.stage : `${chk.stage} · ${chk.rejectCode}`}
                          </span>
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                        <code className="text-amber-200">{chk.coreSymbol}</code> — {chk.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">
                  Batas Model Simulasi Ini ({report.stageSummaries.length} tahap: structural · contextual · state)
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                  Status di atas berarti lolos model edukasi ini saja. Nilai{' '}
                  <code className="font-mono text-amber-200">consensusValidated=false</code> selalu
                  berlaku: ini bukan validator Bitcoin Core. Cek berlabel FIXTURE berasal dari boolean
                 /nilai yang diberikan skenario, bukan bukti kriptografis.
                </p>
                <p className="text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                  Dihitung dari data yang diberikan: {report.computedCheckIds.length} cek · Fixture:{' '}
                  {report.fixtureCheckIds.length} cek
                  {report.fixtureCheckIds.length > 0
                    ? ` (${report.fixtureCheckIds.join(', ')})`
                    : ''}
                </p>
                <ul className="list-disc space-y-1 pl-5 text-[11px] leading-relaxed text-slate-400">
                  {report.limitations.map((item) => (
                    <li key={item} className="min-w-0 [overflow-wrap:anywhere]">
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="text-[11px] font-semibold text-slate-300">
                  Belum diimplementasikan model ini:
                </div>
                <ul className="list-disc space-y-1 pl-5 text-[11px] leading-relaxed text-slate-400">
                  {report.notImplementedChecks.map((item) => (
                    <li key={item} className="min-w-0 [overflow-wrap:anywhere]">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FORK, CHAINWORK & REORG */}
        {activeTab === 'reorg' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div className="text-xs font-semibold text-amber-300">
                  Simulasi Adu Dua Cabang Fork (nChainWork)
                </div>

                <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div className="text-xs font-semibold text-sky-300">
                    Cabang A (Sedang Aktif di Node)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="m10-fa-blk" className="block text-[11px] text-slate-400">
                        Jumlah Blok
                      </label>
                      <input
                        id="m10-fa-blk"
                        type="number"
                        min={1}
                        max={20}
                        value={blocksA}
                        onChange={(e) => setBlocksA(Math.max(1, Number(e.target.value) || 1))}
                        className="mt-1 min-h-[38px] w-full rounded border border-slate-700 bg-slate-900 dark:bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="m10-fa-bits" className="block text-[11px] text-slate-400">
                        nBits Cabang A
                      </label>
                      <select
                        id="m10-fa-bits"
                        value={bitsAHex}
                        onChange={(e) => setBitsAHex(e.target.value)}
                        className="mt-1 min-h-[38px] w-full rounded border border-slate-700 bg-slate-900 dark:bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                      >
                        <option value="0x1d00ffff">0x1d00ffff (Diff 1)</option>
                        <option value="0x1c7fffff">0x1c7fffff (Diff 2)</option>
                        <option value="0x1c3fffff">0x1c3fffff (Diff 4)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div className="text-xs font-semibold text-amber-300">
                    Cabang B (Penantang Baru dari Peer)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="m10-fb-blk" className="block text-[11px] text-slate-400">
                        Jumlah Blok
                      </label>
                      <input
                        id="m10-fb-blk"
                        type="number"
                        min={1}
                        max={20}
                        value={blocksB}
                        onChange={(e) => setBlocksB(Math.max(1, Number(e.target.value) || 1))}
                        className="mt-1 min-h-[38px] w-full rounded border border-slate-700 bg-slate-900 dark:bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="m10-fb-bits" className="block text-[11px] text-slate-400">
                        nBits Cabang B
                      </label>
                      <select
                        id="m10-fb-bits"
                        value={bitsBHex}
                        onChange={(e) => setBitsBHex(e.target.value)}
                        className="mt-1 min-h-[38px] w-full rounded border border-slate-700 bg-slate-900 dark:bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                      >
                        <option value="0x1d00ffff">0x1d00ffff (Diff 1)</option>
                        <option value="0x1c7fffff">0x1c7fffff (Diff 2)</option>
                        <option value="0x1c3fffff">0x1c3fffff (Diff 4)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBlocksA(3);
                      setBitsAHex('0x1d00ffff');
                      setBlocksB(2);
                      setBitsBHex('0x1c7fffff');
                    }}
                    className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-slate-800 cursor-pointer"
                  >
                    2 Blok Berat vs 3 Blok Ringan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBlocksA(2);
                      setBitsAHex('0x1c7fffff');
                      setBlocksB(3);
                      setBitsBHex('0x1c7fffff');
                    }}
                    className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-sky-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Reorg Standar (2 vs 3)
                  </button>
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div
                className={`rounded-xl border p-4 sm:p-5 ${
                  forkResult.reorgOccurred
                    ? 'border-amber-700 bg-amber-950/35 text-amber-100'
                    : 'border-emerald-700 bg-emerald-950/35 text-emerald-100'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {forkResult.reorgOccurred
                        ? `REORG KE CABANG ${forkResult.winner} (Disconnect ${forkResult.disconnectedCount} -> Connect ${forkResult.connectedCount})`
                        : `CABANG ${forkResult.winner === 'TIE' ? 'A (SERI)' : forkResult.winner} MEMEGANG CHAINWORK TERBESAR`}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed opacity-90">{forkResult.summary}</p>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">
                  Perhitungan GetBlockProof() &amp; Total nChainWork
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-1">
                    <div className="text-[11px] font-semibold text-sky-300">
                      Cabang A ({blocksA} blok · {bitsAHex})
                    </div>
                    <div className="font-mono text-xs text-slate-300 [overflow-wrap:anywhere]">
                      Kerja/blok: {forkResult.workPerBlockA.toLocaleString('id-ID')}
                    </div>
                    <div className="font-mono text-sm font-bold text-white [overflow-wrap:anywhere]">
                      Total: {forkResult.totalWorkA.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-1">
                    <div className="text-[11px] font-semibold text-amber-300">
                      Cabang B ({blocksB} blok · {bitsBHex})
                    </div>
                    <div className="font-mono text-xs text-slate-300 [overflow-wrap:anywhere]">
                      Kerja/blok: {forkResult.workPerBlockB.toLocaleString('id-ID')}
                    </div>
                    <div className="font-mono text-sm font-bold text-white [overflow-wrap:anywhere]">
                      Total: {forkResult.totalWorkB.toLocaleString('id-ID')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CONSENSUS VS POLICY */}
        {activeTab === 'policy' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-2.5 lg:col-span-5">
              {POLICY_SCENARIOS.map((sc) => {
                const isSelected = sc.id === activePolicyScenario.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setSelectedPolicyId(sc.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-500 bg-slate-900 dark:bg-slate-950'
                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-900'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-100">{sc.label}</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      {sc.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <h3 className="text-base font-bold text-white">{activePolicyScenario.label}</h3>

                <div
                  className={`rounded-lg border p-4 ${
                    activePolicyScenario.acceptedByMempool
                      ? 'border-emerald-700 bg-emerald-950/30'
                      : 'border-amber-700 bg-amber-950/30'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                    {activePolicyScenario.acceptedByMempool ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      Gerbang Mempool Lokal (Standardness / Policy):{' '}
                      {activePolicyScenario.acceptedByMempool ? 'DITERIMA' : 'DITOLAK'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {activePolicyScenario.mempoolReason}
                  </p>
                </div>

                <div
                  className={`rounded-lg border p-4 ${
                    activePolicyScenario.acceptedInBlock
                      ? 'border-emerald-700 bg-emerald-950/30'
                      : 'border-red-800 bg-red-950/40'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                    {activePolicyScenario.acceptedInBlock ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      Gerbang Full Node saat Ditemukan di Blok (Consensus):{' '}
                      {activePolicyScenario.acceptedInBlock ? 'DITERIMA OLEH MINER/NODE (MODEL)' : 'DITOLAK — TIDAK DIPRIORITASKAN MASUK (MODEL)'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {activePolicyScenario.consensusReason}
                  </p>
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
          Buka lembar hitung: audit batas coinbase, weight/sigops, &amp; chainwork reorg →
        </a>
      </div>
    </section>
  );
}
