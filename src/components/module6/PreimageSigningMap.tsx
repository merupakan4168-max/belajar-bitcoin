import { useMemo, useState } from 'react';
import { GitCompareArrows, KeyRound, ShieldCheck } from 'lucide-react';
import type { SighashBaseFlag } from '../../crypto/signatures';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import {
  buildEcdsaFlow,
  buildPreimageMap,
  buildSchnorrFlow,
  buildTapscriptExtension,
  PREIMAGE_MAP_DEFAULTS,
  type PreimageMapParams,
} from './preimageMapModel';

const SEGMENT_COLORS = [
  'bg-amber-400',
  'bg-sky-400',
  'bg-emerald-400',
  'bg-violet-400',
  'bg-rose-400',
  'bg-teal-400',
  'bg-indigo-400',
  'bg-orange-400',
  'bg-cyan-400',
  'bg-lime-500',
];

export function PreimageSigningMap() {
  const [scheme, setScheme] = useState<'bip143' | 'bip341'>('bip341');
  const [baseFlag, setBaseFlag] = useState<SighashBaseFlag>('DEFAULT');
  const [anyoneCanPay, setAnyoneCanPay] = useState(false);
  const [out1AmountStr, setOut1AmountStr] = useState('450000');
  const [seqMutated, setSeqMutated] = useState(false);
  const [selectedSegId, setSelectedSegId] = useState<string>('shaPrevouts');

  const params: PreimageMapParams = useMemo(
    () => ({
      baseFlag,
      anyoneCanPay,
      out1AmountSat: Number(out1AmountStr) || 0,
      out2AmountSat: PREIMAGE_MAP_DEFAULTS.out2AmountSat,
      input1Sequence: seqMutated ? 0xffffffff : PREIMAGE_MAP_DEFAULTS.input1Sequence,
    }),
    [baseFlag, anyoneCanPay, out1AmountStr, seqMutated]
  );

  const map143 = useMemo(() => buildPreimageMap('bip143', params), [params]);
  const map341 = useMemo(() => buildPreimageMap('bip341', params), [params]);
  const current = scheme === 'bip143' ? map143 : map341;
  const baseline = useMemo(
    () =>
      buildPreimageMap(scheme, {
        ...PREIMAGE_MAP_DEFAULTS,
        baseFlag: scheme === 'bip341' ? 'DEFAULT' : 'ALL',
      }),
    [scheme]
  );
  const changedSegIds = useMemo(() => {
    const baseById = new Map(baseline.segments.map((s) => [s.id, s.hex]));
    return current.segments.filter((s) => baseById.get(s.id) !== s.hex).map((s) => s.id);
  }, [baseline, current]);

  const ecdsaFlow = useMemo(
    () => buildEcdsaFlow(map143.digestHex, map143.sighashTypeByte),
    [map143]
  );
  const schnorrFlow = useMemo(() => buildSchnorrFlow(map341.digestHex), [map341]);
  const extension = useMemo(() => buildTapscriptExtension(params), [params]);

  const selectedSeg =
    current.segments.find((s) => s.id === selectedSegId) ?? current.segments[0];
  // Slice 5.1: SIGHASH_DEFAULT (0x00) hanya dikenal BIP 341 dan ACP tidak berlaku
  // bersamanya. Pada BIP 143 DEFAULT dipetakan ke ALL di model, jadi kontrol ACP
  // sengaja hanya nonaktif pada kombinasi BIP 341 + DEFAULT (dengan penjelasan UI).
  const acpDisabled = scheme === 'bip341' && baseFlag === 'DEFAULT';
  const effectiveAcp = acpDisabled ? false : anyoneCanPay;
  const handleSchemeChange = (next: 'bip143' | 'bip341') => {
    setScheme(next);
    if (next === 'bip143' && baseFlag === 'DEFAULT') setBaseFlag('ALL');
  };
  const totalSegBytes = current.segments.reduce((sum, s) => sum + s.byteCount, 0);

  const flagButton = (flag: SighashBaseFlag, label: string) => (
    <button
      key={flag}
      type="button"
      id={`sighashmap-flag-${flag.toLowerCase()}`}
      aria-pressed={baseFlag === flag}
      onClick={() => setBaseFlag(flag)}
      className={`min-h-[40px] min-w-0 flex-1 rounded-lg px-3 py-2 text-xs font-semibold leading-tight transition sm:flex-none ${
        baseFlag === flag
          ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950'
          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
      }`}
    >
      {label}
    </button>
  );

  return (
    <section aria-label="Peta byte preimage dan alur signing" className="min-w-0">
      <div className="rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-deep dark:text-amber-300">
          <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
          <span>Simulasi Interaktif · Lanjutan</span>
        </div>
        <h3 className="mt-1.5 text-lg font-bold text-ink dark:text-slate-100 sm:text-xl">
          Peta Byte Preimage: BIP 143 vs SigMsg BIP 341
        </h3>
        <p className="mt-2 min-w-0 text-sm leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
          <strong>Apa yang dilihat:</strong> susunan byte yang sebenarnya dikomit tanda tangan, per field.
          <strong> Mengapa penting:</strong> preimage, <em>message digest</em>, nonce, dan signature adalah
          empat hal berbeda — hanya digest-lah yang ditandatangani. <strong>Bagaimana membaca:</strong>{' '}
          pilih skema dan flag, klik satu segmen untuk melihat isinya, lalu ubah output atau sequence
          input lain dan perhatikan segmen serta digest mana yang ikut berubah.
        </p>

        <SimulatorAudioGuide
          moduleLabel="Modul 06 · Peta Preimage BIP 143 & BIP 341"
          steps={[
            {
              id: 'sighashmap-1',
              title: 'Langkah 1 · Preimage adalah daftar byte yang dikomit',
              spokenText: `Skema terpilih ${scheme === 'bip143' ? 'BIP 143' : 'BIP 341'} dengan tipe ${current.sighashLabel}. ${scheme === 'bip341' ? `SigMsg berukuran ${current.sigMsgByteLength} byte, ditambah epoch 1 byte menjadi ${current.preimageByteLength} byte byte-stream TapSighash.` : `Preimage berukuran ${current.preimageByteLength} byte.`} Tersusun dari ${current.segments.filter((s) => !s.omitted).length} segmen.`,
            },
            {
              id: 'sighashmap-2',
              title: 'Langkah 2 · Digest adalah hash atas preimage',
              spokenText: `${scheme === 'bip143' ? 'BIP 143 memakai SHA256 ganda atas preimage.' : 'BIP 341 memakai tagged hash TapSighash atas SigMsg, dan komponennya memakai SHA256 tunggal.'} Digest saat ini ${current.digestHex.slice(0, 16)}. Segmen yang diganti nol atau dihilangkan tidak ikut mengunci bagian transaksi terkait.`,
            },
            {
              id: 'sighashmap-3',
              title: 'Langkah 3 · Nonce dan signature adalah tahap terpisah',
              spokenText: `ECDSA mengambil nonce dari RFC 6979 yang deterministik, sedangkan Schnorr BIP 340 memakai aux_rand dan tagged hash. Keduanya ditampilkan dengan nilai nyata untuk digest yang sedang dilihat.`,
            },
          ]}
          bitcoinComparison="Peta ini memecah hasil computeTransactionSighash existing menjadi segmen atomik per field; gabungan segmen menyatu persis menjadi preimage yang sama. Nilai nonce dan signature dihitung dari digest yang tampil, dengan kunci demo d=3."
        />

        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Skema
            </span>
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5 min-[480px]:grid-cols-2" role="group" aria-label="Skema sighash">
              <button
                type="button"
                id="sighashmap-scheme-bip143"
                aria-pressed={scheme === 'bip143'}
                onClick={() => handleSchemeChange('bip143')}
                className={`min-h-[44px] w-full min-w-0 rounded-lg px-3 py-2 text-xs font-semibold leading-tight transition [overflow-wrap:anywhere] ${scheme === 'bip143' ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'}`}
              >
                SegWit v0 · BIP 143 (ECDSA)
              </button>
              <button
                type="button"
                id="sighashmap-scheme-bip341"
                aria-pressed={scheme === 'bip341'}
                onClick={() => handleSchemeChange('bip341')}
                className={`min-h-[44px] w-full min-w-0 rounded-lg px-3 py-2 text-xs font-semibold leading-tight transition [overflow-wrap:anywhere] ${scheme === 'bip341' ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'}`}
              >
                Taproot · BIP 341 (Schnorr)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Flag
            </span>
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5 min-[480px]:flex min-[480px]:flex-wrap" role="group" aria-label="Tipe dasar sighash">
              {scheme === 'bip341' && flagButton('DEFAULT', 'DEFAULT (0x00)')}
              {flagButton('ALL', 'ALL')}
              {flagButton('NONE', 'NONE')}
              {flagButton('SINGLE', 'SINGLE')}
            </div>
            {scheme === 'bip143' && baseFlag === 'DEFAULT' && (
              <span className="text-xs text-amber-700 dark:text-amber-300">
                BIP 143 tidak mengenal DEFAULT — dipetakan ke ALL.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 text-xs font-semibold text-slate-600 dark:text-slate-300 sm:flex-none" htmlFor="sighashmap-out1">
              Nominal output #0 (sat)
              <input
                id="sighashmap-out1"
                type="number"
                min={0}
                step={1}
                value={out1AmountStr}
                onChange={(e) => setOut1AmountStr(e.target.value)}
                className="mt-1 block min-h-[42px] w-full min-w-0 rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:w-40"
              />
            </label>
            <label className="flex min-h-[42px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <input
                id="sighashmap-acp"
                type="checkbox"
                checked={effectiveAcp}
                disabled={acpDisabled}
                aria-describedby={acpDisabled ? 'sighashmap-acp-hint' : undefined}
                onChange={(e) => setAnyoneCanPay(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-amber-600"
              />
              ANYONECANPAY
            </label>
            {acpDisabled && (
              <span id="sighashmap-acp-hint" className="w-full text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                ANYONECANPAY tidak berlaku dengan SIGHASH_DEFAULT (0x00) pada BIP 341 — pilih ALL, NONE, atau SINGLE untuk mengaktifkannya.
              </span>
            )}
            <button
              type="button"
              id="sighashmap-seq-toggle"
              aria-pressed={seqMutated}
              onClick={() => setSeqMutated((v) => !v)}
              className={`min-h-[42px] min-w-0 rounded-lg px-3 py-2 text-xs font-semibold leading-tight transition ${seqMutated ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'}`}
            >
              {seqMutated ? 'Sequence input #1: 0xffffffff (diubah)' : 'Uji: ubah sequence input #1'}
            </button>
          </div>
        </div>

        <div className="mt-5 min-w-0">
          <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-sm font-bold text-ink dark:text-slate-100">
              {scheme === 'bip143'
                ? `Preimage BIP 143 — ${current.preimageByteLength} byte`
                : `SigMsg BIP 341 — ${current.sigMsgByteLength} byte (+ epoch 0x00: ${current.epochByteLength} byte = ${current.preimageByteLength} byte byte-stream TapSighash)`}
            </h4>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {current.sighashLabel}
            </span>
          </div>
          <div className="mt-2 flex h-9 min-w-0 overflow-hidden rounded-lg border border-line dark:border-slate-700" aria-hidden="true">
            {current.segments
              .filter((s) => s.byteCount > 0)
              .map((s, i) => (
                <div
                  key={s.id}
                  className={`h-full ${SEGMENT_COLORS[i % SEGMENT_COLORS.length]} ${s.committed ? '' : 'opacity-35'}`}
                  style={{ width: `${(s.byteCount / Math.max(1, totalSegBytes)) * 100}%` }}
                />
              ))}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Bar proporsional per byte. Segmen pudar = diganti nol / tidak mengunci. Klik segmen di daftar untuk membedah isinya.
            {scheme === 'bip341' && ' Byte pertama (epoch 0x00) bukan bagian SigMsg — ia adalah prefix dalam masukan tagged hash TapSighash: 0x00 ‖ SigMsg.'}
          </p>

          <div className="mt-3 flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="Pilih segmen preimage">
            {current.segments.map((s, i) => (
              <button
                key={s.id}
                type="button"
                id={`sighashmap-seg-${s.id}`}
                aria-pressed={selectedSeg.id === s.id}
                onClick={() => setSelectedSegId(s.id)}
                className={`inline-flex min-h-[36px] min-w-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold leading-tight transition ${
                  selectedSeg.id === s.id
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                    : 'border-line bg-white text-slate-700 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${SEGMENT_COLORS[i % SEGMENT_COLORS.length]}`} aria-hidden="true" />
                <span className="min-w-0">
                  {s.label} · {s.omitted ? 'dihilangkan' : `${s.byteCount}B`}
                </span>
              </button>
            ))}
          </div>

          {selectedSeg && (
            <div className="mt-3 min-w-0 rounded-xl border border-line bg-surface-soft p-4 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-ink dark:text-slate-100">{selectedSeg.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    selectedSeg.omitted
                      ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      : selectedSeg.committed
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                  }`}
                >
                  {selectedSeg.omitted ? 'DIHILANGKAN' : selectedSeg.committed ? 'DIKOMIT' : 'DIGANTI NOL'}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{selectedSeg.byteCount} byte</span>
              </div>
              <p className="mt-2 min-w-0 break-all font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
                {selectedSeg.omitted ? '(tidak ada byte — segmen ini tidak masuk SigMsg)' : selectedSeg.hex}
              </p>
              <p className="mt-2 min-w-0 text-xs leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
                {selectedSeg.note}
              </p>
            </div>
          )}

          <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl bg-navy-panel p-4 text-white">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">Message digest skema terpilih</div>
              <div className="mt-1 min-w-0 break-all font-mono text-xs leading-relaxed">{current.digestHex}</div>
              <div className="mt-1 text-[11px] text-slate-300">
                {scheme === 'bip143' ? 'SHA256d(preimage)' : 'hash_TapSighash(0x00 ‖ SigMsg)'}
              </div>
            </div>
            <div className="min-w-0 rounded-xl border border-line p-4 dark:border-slate-700">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Pengaruh perubahan terhadap digest
              </div>
              {changedSegIds.length === 0 ? (
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Belum ada perubahan dari baseline — ubah nominal output #0 atau sequence input #1 untuk melihat segmen mana yang ikut berubah.
                </p>
              ) : (
                <div className="mt-1 min-w-0 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <span className="[overflow-wrap:anywhere]">
                    Berubah dari baseline: <strong>{changedSegIds.join(', ')}</strong>. Digest baseline{' '}
                    <span className="font-mono break-all">{baseline.digestHex.slice(0, 16)}…</span> → saat ini{' '}
                    <span className="font-mono break-all">{current.digestHex.slice(0, 16)}…</span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 min-w-0">
          <h4 className="flex items-center gap-2 text-sm font-bold text-ink dark:text-slate-100">
            <GitCompareArrows className="h-4 w-4 text-brand-deep dark:text-amber-300" aria-hidden="true" />
            Perbandingan berdampingan — parameter transaksi yang sama
          </h4>
          <div className="mt-2 grid min-w-0 gap-2 md:grid-cols-2">
            {[
              { m: map143, title: 'BIP 143 — SegWit v0', hash: 'SHA256d(preimage); sub-hash diganti 0×32 bila tidak dikomit' },
              { m: map341, title: 'BIP 341 — Taproot SigMsg', hash: 'tagged TapSighash; sub-hash SHA256 tunggal, dihilangkan bila tidak dikomit' },
            ].map(({ m, title, hash }) => (
              <div key={m.scheme} className="min-w-0 rounded-xl border border-line p-4 dark:border-slate-700">
                <div className="text-sm font-bold text-ink dark:text-slate-100">{title}</div>
                <div className="mt-1 font-mono text-xs text-slate-600 dark:text-slate-300">{m.sighashLabel}</div>
                <div className="mt-1 min-w-0 break-all font-mono text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {m.scheme === 'bip341'
                    ? `SigMsg ${m.sigMsgByteLength} byte + epoch ${m.epochByteLength} byte = ${m.preimageByteLength} byte byte-stream · digest ${m.digestHex}`
                    : `preimage ${m.preimageByteLength} byte · digest ${m.digestHex}`}
                </div>
                <div className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{hash}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 min-w-0 text-xs leading-relaxed text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400">
            Perbedaan kunci: BIP 341 mengomit segmen yang tidak dikomit (bukan mengisi nol), memakai SHA256
            tunggal untuk sub-hash, dan mengomit scriptCode BIP 143 — digantikan komitmen ke seluruh
            scriptPubKey dan amount input.
          </p>
        </div>

        <div className="mt-6 min-w-0">
          <h4 className="flex items-center gap-2 text-sm font-bold text-ink dark:text-slate-100">
            <KeyRound className="h-4 w-4 text-brand-deep dark:text-amber-300" aria-hidden="true" />
            Alur signing dari digest — nonce ECDSA ≠ nonce Schnorr
          </h4>
          <p className="mt-1 min-w-0 text-xs leading-relaxed text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400">
            Kunci demo d=3 untuk kedua alur. ECDSA (RFC 6979) menurunkan nonce deterministik dari HMAC atas
            kunci + digest; Schnorr BIP 340 menurunkan nonce dari aux_rand (di sini nol) + tagged hash atas
            kunci efektif dan pesan, lalu menormalisasi titik R ke Y genap. Mengubah digest mengubah nonce
            dan signature pada kedua skema — tetapi dengan resep yang berbeda.
          </p>
          <div className="mt-2 grid min-w-0 gap-2 lg:grid-cols-2">
            {[ecdsaFlow, schnorrFlow].map((flow) => (
              <div key={flow.algorithm} className="min-w-0 rounded-xl border border-line p-4 dark:border-slate-700">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-ink dark:text-slate-100">
                    {flow.algorithm === 'ECDSA' ? 'ECDSA untuk digest BIP 143' : 'Schnorr BIP 340 untuk digest BIP 341'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    terverifikasi: {flow.verifiedOk ? 'ya' : 'tidak'}
                  </span>
                </div>
                <ol className="mt-2 space-y-2">
                  {flow.steps.map((step) => (
                    <li key={step.title} className="min-w-0">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">{step.title}</div>
                      <div className="min-w-0 break-all font-mono text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{step.value}</div>
                      <div className="min-w-0 text-[11px] leading-relaxed text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400">{step.note}</div>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>

        <details className="mt-5 min-w-0 rounded-xl border border-line p-4 dark:border-slate-700">
          <summary className="min-h-[32px] cursor-pointer text-sm font-semibold text-ink dark:text-slate-100">
            Ekstensi Tapscript BIP 342 (script-path) — spend_type 0x02
          </summary>
          <div className="mt-2 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <p className="min-w-0 [overflow-wrap:anywhere]">
              Untuk tanda tangan di dalam script Tapscript, SigMsg memakai <code className="font-mono">ext_flag=1</code>{' '}
              sehingga <code className="font-mono">spend_type = (1×2)+annex = 0x02</code> (tanpa annex), lalu ditambah
              ekstensi <code className="font-mono">tapleaf_hash ‖ key_version(0x00) ‖ codesep_pos</code>. Simulator
              kripto existing menghitung SigMsg key-path (ext_flag=0); digest ekstensi berikut dihitung langsung
              dari segmen SigMsg yang sama untuk script contoh di bawah — bukan nilai ilustratif.
            </p>
            <div className="min-w-0 break-all font-mono text-[11px] leading-relaxed">
              script: {extension.scriptHex}
              <br />
              tapleaf_hash: {extension.tapleafHashHex}
              <br />
              key_version: {extension.keyVersionHex} · codesep_pos (LE): {extension.codesepPosHex} (tidak ada
              OP_CODESEPARATOR yang dieksekusi)
              <br />
              digest TapSighash(0x00‖SigMsg‖ext): {extension.digestHex}
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}
