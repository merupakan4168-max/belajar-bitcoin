import { useMemo, useState } from 'react';
import {
  Binary,
  CircleDollarSign,
  Fingerprint,
  GitCompareArrows,
  Network,
  ShieldCheck,
} from 'lucide-react';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import { bytesToHex, hexToBytes, sha256, utf8ToBytes } from '../../crypto/hash';
import { encodeSegwitAddress, taprootKeyPathTweak } from '../../crypto/address';
import {
  buildComparisonTransaction,
  computeTaprootScriptPath,
  verifyTaprootControlBlock,
  type ComparisonTxResult,
  type WitnessMode,
} from '../../crypto/segwitTaproot';

const INTERNAL_X =
  '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const SCRIPT_CHECK =
  '20' + INTERNAL_X + 'ac';
const SCRIPT_TIMELOCK =
  '024000b17520' + INTERNAL_X + 'ac';
const DEFAULT_TXID = '11'.repeat(32);
const RECIPIENT_PROGRAM = '751e76e8199196d454941c45d1b3a323f1433bd6';
const CHANGE_PROGRAM = '1111111111111111111111111111111111111111';

const MODES: Array<{ id: WitnessMode; label: string; description: string }> = [
  {
    id: 'legacy',
    label: 'Legacy (P2PKH)',
    description: 'scriptSig 107 byte ikut di-hash → TXID bisa berubah bila tanda tangan diubah.',
  },
  {
    id: 'p2wpkh',
    label: 'SegWit v0 (P2WPKH)',
    description: 'Tanda tangan dipindah ke witness → diskon 75% dan TXID stabil.',
  },
  {
    id: 'p2tr-key',
    label: 'Taproot Key-Path',
    description: 'Satu Schnorr 64 byte untuk kunci output Q → paling ringkas.',
  },
  {
    id: 'p2tr-script',
    label: 'Taproot Script-Path',
    description: 'Buka satu MAST leaf + control block → privasi kondisi terjaga.',
  },
];

const AUDIO_STEPS = [
  {
    id: 'malleability',
    title: 'Masalah Malleability',
    spokenText:
      'Pada Legacy, tanda tangan DER berada di scriptSig dan ikut di-hash. Mengubah byte padding yang tetap sah akan mengganti TXID, sehingga transaksi turunan bisa gagal. SegWit memindahkan tanda tangan keluar dari base transaction.',
  },
  {
    id: 'txid-wtxid',
    title: 'TXID versus WTXID',
    spokenText:
      'TXID dihitung tanpa witness, sedangkan WTXID menghitung seluruh byte termasuk witness. Ubah satu bit tanda tangan SegWit: WTXID berubah, TXID tetap. Inilah alasan Lightning bisa aman.',
  },
  {
    id: 'taproot',
    title: 'Key-path dan script-path',
    spokenText:
      'Taproot memakai kunci hasil tweak Q sama untuk semua jalur. Key-path hanya butuh tanda tangan 64 byte. Script-path mengungkap satu daun MAST dan control block, tetapi tetap terlihat seperti alamat satu kunci.',
  },
  {
    id: 'weight',
    title: 'Weight dan vByte',
    spokenText:
      'Byte non-witness bernilai empat weight unit, byte witness hanya satu. Jadi weight sama dengan base byte dikali tiga ditambah total byte, dan vByte dibulatkan weight dibagi empat.',
  },
];

function formatSat(v: bigint): string {
  return new Intl.NumberFormat('id-ID').format(v);
}

function toSat(value: string): bigint {
  try {
    const n = BigInt(value);
    return n > 0n ? n : 0n;
  } catch {
    return 0n;
  }
}

function shortHex(hex: string, head = 16, tail = 10): string {
  if (hex.length <= head + tail + 3) return hex;
  return `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}

export function SegwitTaprootSimulator() {
  const [activeTab, setActiveTab] = useState<'compare' | 'mast' | 'malleability'>('compare');
  const [mode, setMode] = useState<WitnessMode>('p2tr-key');
  const [internalX, setInternalX] = useState(INTERNAL_X);
  const [scripts, setScripts] = useState(`${SCRIPT_CHECK}\n${SCRIPT_TIMELOCK}`);
  const [inputAmount, setInputAmount] = useState('100000');
  const [sendAmount, setSendAmount] = useState('70000');
  const [feeAmount, setFeeAmount] = useState('2000');
  const [txidHex, setTxidHex] = useState(DEFAULT_TXID);
  const [vout, setVout] = useState('0');
  const [chosenLeafIndex, setChosenLeafIndex] = useState(0);

  const recipient = useMemo(
    () => encodeSegwitAddress('bc', 0, hexToBytes(RECIPIENT_PROGRAM).bytes!).address,
    []
  );
  const changeAddress = useMemo(
    () => encodeSegwitAddress('bc', 0, hexToBytes(CHANGE_PROGRAM).bytes!).address,
    []
  );

  const scriptList = useMemo(
    () =>
      scripts
        .split(/[\n,;\s]+/)
        .map((s) => s.trim().replace(/^0x/, ''))
        .filter(Boolean),
    [scripts]
  );

  const effectiveChosenLeafIndex = Math.min(
    Math.max(0, chosenLeafIndex),
    Math.max(0, scriptList.length - 1)
  );

  const scriptPath = useMemo(
    () =>
      computeTaprootScriptPath(internalX.trim(), scriptList, {
        chosenLeafIndex: effectiveChosenLeafIndex,
      }),
    [internalX, scriptList, effectiveChosenLeafIndex]
  );

  const controlBlockCheck = useMemo(() => {
    if (!scriptPath.valid) return null;
    const leaf = scriptPath.leaves[scriptPath.chosenLeafIndex];
    if (!leaf) return null;
    return verifyTaprootControlBlock({
      leafHashHex: leaf.leafHashHex,
      controlBlockHex: scriptPath.controlBlockHex,
      outputKeyXOnlyHex: scriptPath.tweakedPubkeyXOnlyHex,
    });
  }, [scriptPath]);

  const keyPath = useMemo(
    () => taprootKeyPathTweak(internalX.trim()),
    [internalX]
  );
  const keyPathAddress = useMemo(() => {
    if (!keyPath.valid) return '';
    const bytes = hexToBytes(keyPath.tweakedPubkeyXOnlyHex).bytes;
    return bytes ? encodeSegwitAddress('bc', 1, bytes).address : '';
  }, [keyPath]);

  const baseParams = useMemo(
    () => ({
      mode,
      txidHex: txidHex.trim(),
      vout: Number(vout) || 0,
      inputAmountSat: toSat(inputAmount),
      sendSat: toSat(sendAmount),
      feeSat: toSat(feeAmount),
      recipientAddress: recipient,
      changeAddress,
      internalPubkeyXOnlyHex: internalX.trim(),
      scriptsHex: scriptList,
      chosenLeafIndex: effectiveChosenLeafIndex,
    }),
    [mode, txidHex, vout, inputAmount, sendAmount, feeAmount, recipient, changeAddress, internalX, scriptList, effectiveChosenLeafIndex]
  );

  const result: ComparisonTxResult = useMemo(
    () => buildComparisonTransaction(baseParams),
    [baseParams]
  );

  const tampered = useMemo(
    () => buildComparisonTransaction({ ...baseParams, tamperWitness: true }),
    [baseParams]
  );

  const activeMode = MODES.find((m) => m.id === mode)!;

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="text-xs font-medium text-amber-300">
          03. Simulator Interaktif (Data Byte Transaksi Riil)
        </div>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Rakit Transaksi Legacy, SegWit, dan Taproot di Satu Layar
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-300">
          Semua angka dihitung dari byte transaksi buatan oleh{' '}
          <code className="font-mono text-amber-200">src/crypto/segwitTaproot.ts</code> lalu
          diparsing ulang dengan{' '}
          <code className="font-mono text-amber-200">src/crypto/tx.ts</code>, bukan angka hafalan.
        </p>

        <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'compare' as const, label: 'Bandingkan Format', icon: GitCompareArrows },
              { id: 'mast' as const, label: 'Pohon MAST Taproot', icon: Network },
              { id: 'malleability' as const, label: 'TXID vs WTXID', icon: Fingerprint },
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

        {activeTab === 'compare' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">Pengaturan Transaksi</div>

                <div className="space-y-1.5">
                  <label htmlFor="m7-mode" className="block text-xs text-slate-300">
                    Format input
                  </label>
                  <select
                    id="m7-mode"
                    value={mode}
                    onChange={(e) => setMode(e.target.value as WitnessMode)}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    {MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] leading-relaxed text-slate-400">{activeMode.description}</p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="m7-internal" className="block text-xs text-slate-300">
                    Internal pubkey (x-only, 32 byte hex)
                  </label>
                  <input
                    id="m7-internal"
                    value={internalX}
                    onChange={(e) => setInternalX(e.target.value)}
                    spellCheck={false}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { id: 'm7-amount', label: 'UTXO (sat)', value: inputAmount, set: setInputAmount },
                    { id: 'm7-send', label: 'Kirim (sat)', value: sendAmount, set: setSendAmount },
                    { id: 'm7-fee', label: 'Fee (sat)', value: feeAmount, set: setFeeAmount },
                    { id: 'm7-vout', label: 'Vout', value: vout, set: setVout },
                  ].map((f) => (
                    <div key={f.id} className="space-y-1.5">
                      <label htmlFor={f.id} className="block text-xs text-slate-300">
                        {f.label}
                      </label>
                      <input
                        id={f.id}
                        inputMode="numeric"
                        value={f.value}
                        onChange={(e) => f.set(e.target.value)}
                        className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="m7-txid" className="block text-xs text-slate-300">
                    TXID UTXO (32 byte hex)
                  </label>
                  <input
                    id="m7-txid"
                    value={txidHex}
                    onChange={(e) => setTxidHex(e.target.value)}
                    spellCheck={false}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                  Penerima: <span className="font-mono text-slate-200">{recipient}</span>
                  <br />
                  Kembalian: <span className="font-mono text-slate-200">{changeAddress}</span>
                </div>
              </div>

              <SimulatorAudioGuide
                moduleLabel="Modul 7 — SegWit & Taproot"
                steps={AUDIO_STEPS}
                bitcoinComparison="Bitcoin Core memisahkan witness sejak BIP 141, lalu BIP 341/342 menambah key-path dan script-path dengan satu kunci output yang sama."
              />
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              {!result.valid ? (
                <div className="rounded-xl border border-red-900 bg-red-950/50 p-5 text-sm text-red-200">
                  {result.error}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { label: 'Total byte', value: String(result.totalBytes), hint: 'byte mentah' },
                      { label: 'Base byte', value: String(result.baseBytes), hint: 'tanpa witness' },
                      { label: 'Weight', value: formatSat(BigInt(result.weightUnits)), hint: 'WU (×4 / ×1)' },
                      { label: 'vByte', value: formatSat(BigInt(result.vBytes)), hint: 'ceil(WU / 4)' },
                    ].map((s) => (
                      <div
                        key={s.label}
                        className="rounded-lg border border-slate-700 bg-slate-900 dark:bg-slate-950 p-3.5"
                      >
                        <div className="text-[11px] text-slate-400">{s.label}</div>
                        <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50">
                          {s.value}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{s.hint}</div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3 text-xs">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <Binary className="h-4 w-4 text-amber-300" aria-hidden="true" />
                      <span>Witness stack</span>
                    </div>
                    <p className="text-slate-300">{result.witnessStackSummary}</p>
                    {result.demoWitness && (
                      <p className="rounded-lg border border-amber-900 bg-amber-950/40 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
                        Label DEMO: byte tanda tangan di stack ini contoh buatan untuk
                        menghitung ukuran witness — bukan Schnorr/ECDSA valid atas
                        transaksi ini.
                      </p>
                    )}
                    {result.witnessItems.length > 0 && (
                      <div className="space-y-2">
                        {result.witnessItems.map((item, idx) => (
                          <div key={idx} className="rounded-lg border border-slate-700 bg-slate-950 p-3">
                            <div className="font-mono text-[10px] text-slate-400">
                              item #{idx + 1} · {item.length / 2} byte
                            </div>
                            <div className="mt-1 [overflow-wrap:anywhere] font-mono text-[11px] text-slate-200">
                              {item}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="rounded-lg border border-emerald-900 bg-emerald-950/40 p-3 text-emerald-200">
                      Kembalian: {formatSat(result.changeSat)} sat · Fee: {formatSat(toSat(feeAmount))} sat
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5">
                    <div className="text-xs font-semibold text-amber-300">Raw transaction hex</div>
                    <p className="mt-2 [overflow-wrap:anywhere] font-mono text-[11px] leading-relaxed text-slate-300">
                      {shortHex(result.rawHex, 240, 120)}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'mast' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-6">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">MAST leaf (satu per baris)</div>
                <textarea
                  value={scripts}
                  onChange={(e) => setScripts(e.target.value)}
                  spellCheck={false}
                  rows={5}
                  className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-100 focus:border-amber-500 focus:outline-none"
                />
                <p className="text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                  Setiap leaf di-hash sebagai{' '}
                  <code className="text-amber-200">taggedHash(&quot;TapLeaf&quot;, 0xc0 || compactSize(n) || script)</code>.
                  Dua leaf digabung dengan <code className="text-amber-200">TapBranch</code> yang
                  diurutkan.
                </p>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Alamat hasil (sama untuk key-path &amp; script-path)</span>
                </div>
                {!scriptPath.valid || !keyPath.valid ? (
                  <p className="mt-2 text-xs text-red-300">
                    {scriptPath.error ?? keyPath.error ?? 'Periksa input kunci dan script.'}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2 text-[11px]">
                    <div className="rounded-lg bg-slate-950 p-3 [overflow-wrap:anywhere] font-mono text-slate-200">
                      {scriptPath.paymentAddress}
                    </div>
                    <div className="rounded-lg bg-slate-950 p-3 [overflow-wrap:anywhere] font-mono text-slate-400">
                      scriptPubKey = {scriptPath.outputScriptHex}
                    </div>
                    <div className="rounded-lg bg-slate-950 p-3 [overflow-wrap:anywhere] font-mono text-slate-300">
                      tweak = {scriptPath.tweakHex}
                      <br />
                      Q = {scriptPath.tweakedPubkeyXOnlyHex}
                      <br />
                      parity(Q.y) = {scriptPath.outputKeyParity}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-6">
              {scriptPath.valid && (
                <>
                  <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                    <div className="text-xs font-semibold text-amber-300">TapLeaf &amp; Merkle root</div>
                    {scriptPath.leaves.length > 1 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-slate-400">
                          Leaf yang dibuka (script-path):
                        </span>
                        {scriptPath.leaves.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setChosenLeafIndex(idx)}
                            className={`rounded-md border px-2.5 py-1 font-mono text-[11px] cursor-pointer ${
                              scriptPath.chosenLeafIndex === idx
                                ? 'border-amber-500 bg-amber-950/50 text-amber-200 font-semibold'
                                : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            Leaf #{idx + 1}
                          </button>
                        ))}
                        <span className="text-[10px] text-slate-500">
                          Alamat tetap sama; hanya control block yang berubah.
                        </span>
                      </div>
                    )}
                    {scriptPath.leaves.map((leaf, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border bg-slate-950 p-3 ${
                          scriptPath.chosenLeafIndex === idx
                            ? 'border-amber-600'
                            : 'border-slate-700'
                        }`}
                      >
                        <div className="text-[11px] text-slate-400">
                          Leaf #{idx + 1}
                          {scriptPath.chosenLeafIndex === idx && (
                            <span className="ml-2 font-semibold text-amber-300">
                              (dibuka sekarang)
                            </span>
                          )}
                        </div>
                        <div className="mt-1 [overflow-wrap:anywhere] font-mono text-[11px] text-slate-200">
                          {leaf.scriptHex}
                        </div>
                        <div className="mt-1 [overflow-wrap:anywhere] font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          TapLeaf = {leaf.leafHashHex}
                        </div>
                      </div>
                    ))}
                    <div className="rounded-lg border border-amber-900 bg-amber-950/40 p-3 font-mono text-[11px] text-amber-200 [overflow-wrap:anywhere]">
                      Merkle root = {scriptPath.merkleRootHex}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                    <div className="text-xs font-semibold text-amber-300">Control block</div>
                    <p className="text-[11px] text-slate-300">{scriptPath.spendingPathSummary}</p>
                    {controlBlockCheck &&
                      (controlBlockCheck.valid ? (
                        <p className="rounded-lg border border-emerald-900 bg-emerald-950/40 px-3 py-2 text-[11px] text-emerald-200">
                          Verifikasi control block: valid. Merkle root hasil lipatan
                          jalur = {controlBlockCheck.merkleRootHex?.slice(0, 16)}… dan
                          kunci keluaran (Q) cocok dengan alamat di atas.
                        </p>
                      ) : (
                        <p className="rounded-lg border border-red-900 bg-red-950/40 px-3 py-2 text-[11px] text-red-200">
                          Verifikasi control block: tidak valid —{' '}
                          {controlBlockCheck.error ?? 'periksa leaf dan control block.'}
                        </p>
                      ))}
                    {scriptPath.witnessSignatureIsDemo && (
                      <p className="text-[10px] leading-relaxed text-amber-300/90">
                        Catatan: item tanda tangan pada witness contoh bersifat DEMO,
                        bukan Schnorr BIP 340 sungguhan atas pesan ini.
                      </p>
                    )}
                    {scriptPath.controlBlockItems.map((item, idx) => (
                      <div key={idx} className="rounded-lg bg-slate-950 p-3">
                        <div className="text-[10px] text-slate-400">
                          {item.label} · {item.byteLength} byte
                        </div>
                        <div className="mt-1 [overflow-wrap:anywhere] font-mono text-[11px] text-slate-200">
                          {item.hex}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'malleability' && (
          <div className="mt-5 space-y-5">
            <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <CircleDollarSign className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>Ubah satu bit pada witness, bandingkan TXID dan WTXID</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                Klik tombol di bawah untuk membangun transaksi yang sama dengan tanda tangan yang
                dimutasi. Jika format SegWit/Taproot dipakai, TXID harus tetap identik sedangkan
                WTXID berubah. Format Legacy menunjukkan sebaliknya: byte tanda tangan memang bagian
                dari TXID.
              </p>
              <p className="mt-2 text-[11px] text-slate-400">
                Format aktif: <span className="font-mono text-amber-200">{activeMode.label}</span> ·{' '}
                mode = <span className="font-mono text-amber-200">{mode}</span>
              </p>
            </div>

            {!result.valid || !tampered.valid ? (
              <div className="rounded-xl border border-red-900 bg-red-950/50 p-4 sm:p-5 text-sm text-red-200">
                {result.error ?? tampered.error}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {[
                  { title: 'Transaksi asli', data: result },
                  { title: 'Witness dimutasi (bit pertama dibalik)', data: tampered },
                ].map((row) => (
                  <div key={row.title} className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-2">
                    <div className="text-xs font-semibold text-amber-300">{row.title}</div>
                    <div className="rounded-lg bg-slate-950 p-3">
                      <div className="text-[10px] text-slate-400">TXID</div>
                      <div className="mt-1 [overflow-wrap:anywhere] font-mono text-[11px] text-slate-100">
                        {row.data.txid}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950 p-3">
                      <div className="text-[10px] text-slate-400">WTXID</div>
                      <div className="mt-1 [overflow-wrap:anywhere] font-mono text-[11px] text-slate-200">
                        {row.data.wtxid}
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      weight = {row.data.weightUnits} WU · vByte = {row.data.vBytes} · segwit ={' '}
                      <span className="font-mono">{String(row.data.isSegwit)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-amber-900 bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-100">
              {result.valid && tampered.valid ? (
                result.txid === tampered.txid ? (
                  <span>
                    TXID tetap sama ({shortHex(result.txid)}) sementara WTXID berubah. Child
                    transaction yang mengacu ke TXID ini tidak batal. Ini inti perbaikan malleability
                    oleh BIP 141.
                  </span>
                ) : (
                  <span>
                    TXID ikut berubah karena format Legacy memasukkan tanda tangan ke base
                    transaction. Coba pilih format SegWit v0 atau Taproot untuk melihat perbedaan
                    perilaku.
                  </span>
                )
              ) : (
                <span>Periksa input transaksi agar perbandingan dapat dihitung.</span>
              )}
            </div>

            <div className="break-all rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 font-mono text-[11px] text-slate-300">
              <span className="font-sans font-semibold text-amber-300">
                DEMO (bukan tanda tangan valid):
              </span>{' '}
              demoSchnorrSig ={' '}
              {bytesToHex(sha256(utf8ToBytes('taproot-demo-sig-a')))}
              {bytesToHex(sha256(utf8ToBytes('taproot-demo-sig-b')))}
              <br />
              keyPathAddress = {keyPathAddress || '—'}
            </div>
          </div>
        )}
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <a
          href="#kalkulator"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-slate-800"
        >
          Buka lembar hitung: weight, vByte, dan pohon Taproot →
        </a>
      </div>
    </section>
  );
}
