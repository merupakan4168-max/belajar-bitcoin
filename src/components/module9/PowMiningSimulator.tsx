import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Gauge,
  Hammer,
  Play,
  RotateCcw,
  Square,
  XCircle,
} from 'lucide-react';
import {
  calculateNextWorkRequired,
  compactBitsToTarget,
  evaluateBlockHeaderPow,
  GENESIS_HEADER_INPUT,
  getBlockSubsidy,
  parseHexBitsInput,
  POW_TARGET_TIMESPAN,
} from '../../crypto/pow';
import { SimulatorAudioGuide, type AudioGuideStep } from '../SimulatorAudioGuide';

type SimTabM9 = 'mining' | 'nbits' | 'retarget';

const AUDIO_STEPS: AudioGuideStep[] = [
  {
    id: 'm9-step-1',
    title: 'Penambang hanya meng-hash Block Header 80 byte',
    spokenText:
      'Semua transaksi di dalam blok sudah diringkas menjadi satu akar Merkle tiga puluh dua byte di dalam header delapan puluh byte. Mesin penambang cukup mengganti angka nonce di empat byte terakhir dan mengulang double SHA-256 hingga menemukan hash di bawah target.',
  },
  {
    id: 'm9-step-2',
    title: 'Field nBits adalah versi ringkas target 256-bit',
    spokenText:
      'Agar hemat ruang di header, batas target dua ratus lima puluh enam bit dipadatkan menjadi empat byte nBits: satu byte pertama menentukan jumlah pergeseran byte, dan tiga byte sisanya adalah angka mantissa.',
  },
  {
    id: 'm9-step-3',
    title: 'Setiap 2.016 blok kesulitan menyesuaikan diri otomatis',
    spokenText:
      'Jika dua ribu enam belas blok selesai kurang dari dua minggu karena hashrate naik, target diperkecil sehingga kesulitan naik. Perubahan per periode dibatasi maksimal empat kali lipat demi menjaga stabilitas jaringan.',
  },
  {
    id: 'm9-step-4',
    title: 'Hadiah koin baru terpotong separuh tiap 210.000 blok',
    spokenText:
      'Fungsi GetBlockSubsidy memulai hadiah dari lima puluh BTC lalu menggeser bit ke kanan setiap dua ratus sepuluh ribu blok. Di masa depan, porsi terbesar pendapatan penambang berasal dari biaya transaksi.',
  },
];

const integerFormatter = new Intl.NumberFormat('id-ID');
function fmt(value: number): string {
  return integerFormatter.format(value);
}

export function PowMiningSimulator() {
  const [activeTab, setActiveTab] = useState<SimTabM9>('mining');

  // Tab 1: Header 80-byte & Live Miner
  const [version, setVersion] = useState<string>(String(GENESIS_HEADER_INPUT.version));
  const [prevBlockHex, setPrevBlockHex] = useState<string>(GENESIS_HEADER_INPUT.prevBlockHex);
  const [merkleRootHex, setMerkleRootHex] = useState<string>(GENESIS_HEADER_INPUT.merkleRootHex);
  const [timeVal, setTimeVal] = useState<string>(String(GENESIS_HEADER_INPUT.time));
  const [bitsInput, setBitsInput] = useState<string>('0x1d00ffff');
  const [nonceVal, setNonceVal] = useState<string>(String(GENESIS_HEADER_INPUT.nonce));
  const [isMining, setIsMining] = useState<boolean>(false);
  const [mineAttempts, setMineAttempts] = useState<number>(0);
  const [mineStatus, setMineStatus] = useState<string>('');
  const miningAbortRef = useRef<boolean>(false);

  // Tab 2: nBits Decoder
  const [inspectBitsHex, setInspectBitsHex] = useState<string>('0x17034219');

  // Tab 3: Retarget & Halving
  const [avgBlockMinutes, setAvgBlockMinutes] = useState<number>(8);
  const [retargetBaseBits, setRetargetBaseBits] = useState<string>('0x1d00ffff');
  const [subsidyHeight, setSubsidyHeight] = useState<number>(840000);

  const parsedBits = parseHexBitsInput(bitsInput) ?? 0x1d00ffff;
  const isGenesisTarget = parsedBits === 0x1d00ffff;

  const headerEval = useMemo(() => {
    return evaluateBlockHeaderPow(
      {
        version: Number(version) || 1,
        prevBlockHex,
        merkleRootHex,
        time: Number(timeVal) || 0,
        bits: parsedBits,
        nonce: Number(nonceVal) || 0,
      },
      isGenesisTarget
    );
  }, [version, prevBlockHex, merkleRootHex, timeVal, parsedBits, nonceVal, isGenesisTarget]);

  const stopMining = () => {
    miningAbortRef.current = true;
    setIsMining(false);
  };

  const loadGenesisPreset = () => {
    stopMining();
    setVersion(String(GENESIS_HEADER_INPUT.version));
    setPrevBlockHex(GENESIS_HEADER_INPUT.prevBlockHex);
    setMerkleRootHex(GENESIS_HEADER_INPUT.merkleRootHex);
    setTimeVal(String(GENESIS_HEADER_INPUT.time));
    setBitsInput('0x1d00ffff');
    setNonceVal(String(GENESIS_HEADER_INPUT.nonce));
    setMineAttempts(0);
    setMineStatus('Preset Blok Genesis #0 dimuat (hash nyata Satoshi terverifikasi).');
  };

  const loadSandboxPreset = (compactHex: string, label: string) => {
    stopMining();
    setVersion('536870912'); // 0x20000000 BIP9
    setPrevBlockHex('00000000000000000002a7c4c1e48d76c5a37902165a270156b7a8d72728a054');
    setMerkleRootHex('4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b');
    setTimeVal('1713571767');
    setBitsInput(compactHex);
    setNonceVal('0');
    setMineAttempts(0);
    setMineStatus(`Mode latihan ${label} dimuat. Klik "Mulai Tambang Nonce" untuk mencari hash sah.`);
  };

  const startLiveMining = () => {
    const bitsNum = parseHexBitsInput(bitsInput);
    if (bitsNum === null) {
      setMineStatus('nBits tidak valid.');
      return;
    }
    const decoded = compactBitsToTarget(bitsNum);
    if (!decoded.valid) {
      setMineStatus(decoded.error ?? 'Target nBits tidak valid.');
      return;
    }
    // Prevent browser freeze if user tries to brute-force real mainnet target from scratch
    if (decoded.expectedHashes > 500_000) {
      setMineStatus(
        `Target ${decoded.bitsHex} rata-rata butuh ~${decoded.expectedHashes.toExponential(
          2
        )} hash (terlalu berat untuk CPU browser). Gunakan preset Latihan Mudah (0x200fffff) atau Sedang (0x1f0fffff) untuk mencoba mining live!`
      );
      return;
    }

    miningAbortRef.current = false;
    setIsMining(true);
    setMineStatus('Menambang SHA-256d pada header 80-byte...');

    let currentNonce = Number(nonceVal) || 0;
    let totalTries = 0;
    const maxTries = 250_000;

    const runBatch = () => {
      if (miningAbortRef.current) return;
      const batchSize = 250;
      for (let i = 0; i < batchSize; i++) {
        const res = evaluateBlockHeaderPow(
          {
            version: Number(version) || 1,
            prevBlockHex,
            merkleRootHex,
            time: Number(timeVal) || 0,
            bits: bitsNum,
            nonce: currentNonce,
          },
          false
        );
        totalTries++;
        if (!res.valid && res.error) {
          setIsMining(false);
          setMineStatus(res.error);
          return;
        }
        if (res.meetsTarget) {
          setNonceVal(String(currentNonce));
          setMineAttempts(totalTries);
          setIsMining(false);
          setMineStatus(
            `BLOK DITEMUKAN pada nonce ${fmt(currentNonce)} setelah ${fmt(totalTries)} percobaan hash!`
          );
          return;
        }
        currentNonce = (currentNonce + 1) >>> 0;
        if (totalTries >= maxTries) {
          setNonceVal(String(currentNonce));
          setMineAttempts(totalTries);
          setIsMining(false);
          setMineStatus(`Berhenti setelah ${fmt(maxTries)} percobaan. Klik lagi atau ubah target.`);
          return;
        }
      }

      setNonceVal(String(currentNonce));
      setMineAttempts(totalTries);
      window.requestAnimationFrame(runBatch);
    };

    window.requestAnimationFrame(runBatch);
  };

  const inspectedBitsInfo = useMemo(() => {
    const parsed = parseHexBitsInput(inspectBitsHex);
    if (parsed === null) return null;
    return compactBitsToTarget(parsed);
  }, [inspectBitsHex]);

  const retargetResult = useMemo(() => {
    const baseBits = parseHexBitsInput(retargetBaseBits) ?? 0x1d00ffff;
    const actualSec = avgBlockMinutes * 60 * 2016;
    return calculateNextWorkRequired(baseBits, actualSec);
  }, [retargetBaseBits, avgBlockMinutes]);

  const subsidyInfo = useMemo(() => getBlockSubsidy(subsidyHeight), [subsidyHeight]);

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="text-xs font-medium text-amber-300">
          03. Simulator Interaktif (SHA-256d Header 80-Byte &amp; CheckProofOfWork)
        </div>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Tambang Header Blok 80-Byte, Dekode nBits, dan Simulasi Retarget
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-300">
          Semua hash header dihitung nyata dengan{' '}
          <code className="font-mono text-amber-200">SHA-256d</code> (Modul 01), lalu diuji memakai{' '}
          <code className="font-mono text-amber-200">CheckProofOfWork()</code> dan{' '}
          <code className="font-mono text-amber-200">CalculateNextWorkRequired()</code> di{' '}
          <code className="font-mono text-amber-200">src/crypto/pow.ts</code>.
        </p>

        {/* Tab Bar */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'mining' as const, label: 'Penambang Header 80-Byte', icon: Hammer },
              { id: 'nbits' as const, label: 'Dekode nBits → Target 256-bit', icon: Gauge },
              { id: 'retarget' as const, label: 'Retarget 2.016 & Halving', icon: Coins },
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

        {/* TAB 1: LIVE 80-BYTE BLOCK MINER */}
        {activeTab === 'mining' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="text-xs font-semibold text-amber-300">
                  Preset &amp; Input CBlockHeader (80 Byte)
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={loadGenesisPreset}
                    className="min-h-[36px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-slate-800 cursor-pointer"
                  >
                    Blok Genesis #0
                  </button>
                  <button
                    type="button"
                    onClick={() => loadSandboxPreset('0x200fffff', 'Mudah (~16 hash)')}
                    className="min-h-[36px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Latihan Mudah
                  </button>
                  <button
                    type="button"
                    onClick={() => loadSandboxPreset('0x1f0fffff', 'Sedang (~4.096 hash)')}
                    className="min-h-[36px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Latihan Sedang
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="m9-bits" className="block text-xs text-slate-300">
                      nBits (compact target)
                    </label>
                    <input
                      id="m9-bits"
                      value={bitsInput}
                      onChange={(e) => setBitsInput(e.target.value)}
                      spellCheck={false}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m9-nonce" className="block text-xs text-slate-300">
                      nNonce (uint32)
                    </label>
                    <input
                      id="m9-nonce"
                      inputMode="numeric"
                      value={nonceVal}
                      onChange={(e) => setNonceVal(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="m9-merkle" className="block text-xs text-slate-300">
                    hashMerkleRoot (32 byte hex · ubah 1 huruf untuk lihat efek)
                  </label>
                  <input
                    id="m9-merkle"
                    value={merkleRootHex}
                    onChange={(e) => setMerkleRootHex(e.target.value)}
                    spellCheck={false}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {!isMining ? (
                    <button
                      type="button"
                      onClick={startLiveMining}
                      className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mulai Tambang Nonce</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopMining}
                      className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
                    >
                      <Square className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hentikan ({fmt(mineAttempts)} hash)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      stopMining();
                      setNonceVal((prev) => String(((Number(prev) || 0) + 1) >>> 0));
                    }}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>+1 Nonce</span>
                  </button>
                </div>

                {mineStatus && (
                  <p className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-[11px] leading-relaxed text-amber-200 [overflow-wrap:anywhere]">
                    {mineStatus}
                  </p>
                )}
              </div>

              <SimulatorAudioGuide
                moduleLabel="Modul 9 — Konsensus PoW & Penambangan"
                steps={AUDIO_STEPS}
                bitcoinComparison="Verifikasi header 80-byte dan nBits di atas menjalankan logika identik dengan CheckProofOfWork() di src/pow.cpp serta menghasilkan hash resmi Blok Genesis #0."
              />
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              {!headerEval.valid && headerEval.error ? (
                <div className="rounded-xl border border-red-900 bg-red-950/50 p-4 sm:p-5 text-sm text-red-200">
                  {headerEval.error}
                </div>
              ) : (
                <>
                  <div
                    className={`rounded-xl border p-3 text-xs leading-relaxed sm:p-4 ${
                      headerEval.mode === 'mainnet-limit'
                        ? 'border-sky-700 bg-sky-950/35 text-sky-100'
                        : 'border-amber-600 bg-amber-950/40 text-amber-100'
                    }`}
                  >
                    <strong className="font-semibold [overflow-wrap:anywhere]">
                      {headerEval.mode === 'mainnet-limit'
                        ? 'MODE MAINNET-LIMIT — diperiksa terhadap pow limit mainnet asli.'
                        : 'MODE SANDBOX-DEMO — target latihan jauh lebih mudah dari mainnet.'}
                    </strong>{' '}
                    <span className="[overflow-wrap:anywhere]">{headerEval.limitsNote}</span>
                    {headerEval.targetAboveMainnetLimit ? (
                      <span className="mt-1 block font-semibold [overflow-wrap:anywhere]">
                        Target nBits saat ini berada di atas pow limit mainnet.
                      </span>
                    ) : null}
                  </div>
                  <div
                    className={`rounded-xl border p-4 sm:p-5 ${
                      headerEval.meetsTarget
                        ? 'border-emerald-700 bg-emerald-950/35 text-emerald-100'
                        : 'border-red-800 bg-red-950/35 text-red-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold">
                        {headerEval.meetsTarget ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-400" aria-hidden="true" />
                        )}
                        <span>
                          {headerEval.meetsTarget
                            ? `CheckProofOfWork() = TRUE (hash <= target · mode ${headerEval.mode})`
                            : `CheckProofOfWork() = FALSE (Hash > Target · mode ${headerEval.mode})`}
                        </span>
                      </div>
                      <span className="font-mono text-xs">
                        {headerEval.leadingZeroBits} leading zero bit
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                    <div className="text-xs font-semibold text-amber-300">
                      Perbandingan Hash Blok vs Target 256-Bit (Big-Endian)
                    </div>
                    <div className="rounded-lg bg-slate-950 p-3">
                      <div className="text-[10px] text-slate-400">
                        Hash SHA-256d(Header 80-byte)
                      </div>
                      <div
                        className={`mt-1 [overflow-wrap:anywhere] font-mono text-xs font-semibold ${
                          headerEval.meetsTarget ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {headerEval.blockHashDisplayHex}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950 p-3">
                      <div className="text-[10px] text-slate-400">
                        Batas Target dari nBits ({headerEval.targetInfo.bitsHex} · Diff{' '}
                        {headerEval.targetInfo.difficulty < 1
                          ? headerEval.targetInfo.difficulty.toExponential(2)
                          : headerEval.targetInfo.difficulty.toLocaleString('id-ID')}
                        )
                      </div>
                      <div className="mt-1 [overflow-wrap:anywhere] font-mono text-xs text-amber-200">
                        {headerEval.targetInfo.targetHex64}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-2.5">
                    <div className="text-xs font-semibold text-amber-300">
                      Susunan Serialisasi CBlockHeader (Tepat 80 Byte / 160 Hex)
                    </div>
                    <div className="rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-300 [overflow-wrap:anywhere]">
                      {headerEval.headerHex80}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      4 B version + 32 B prevBlock (LE) + 32 B merkleRoot (LE) + 4 B time + 4 B
                      nBits + 4 B nNonce.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: NBITS DECODER */}
        {activeTab === 'nbits' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="text-xs font-semibold text-amber-300">
                  Masukkan Nilai Compact nBits (32-bit Hex)
                </div>
                <input
                  value={inspectBitsHex}
                  onChange={(e) => setInspectBitsHex(e.target.value)}
                  spellCheck={false}
                  aria-label="Nilai nBits hex"
                  className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Genesis (2009)', hex: '0x1d00ffff' },
                    { label: 'Blok #100.000', hex: '0x1b04864c' },
                    { label: 'Halving #4 (2024)', hex: '0x17034219' },
                    { label: 'Sandbox Mudah', hex: '0x200fffff' },
                  ].map((p) => (
                    <button
                      key={p.hex}
                      type="button"
                      onClick={() => setInspectBitsHex(p.hex)}
                      className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Byte paling kiri (<code className="font-mono text-amber-200">exponent</code>)
                  menentukan panjang total target dalam byte; 3 byte sisanya (
                  <code className="font-mono text-amber-200">mantissa</code>) diletakkan pada 3
                  byte paling signifikan.
                </p>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              {!inspectedBitsInfo || !inspectedBitsInfo.valid ? (
                <div className="rounded-xl border border-red-900 bg-red-950/50 p-4 sm:p-5 text-sm text-red-200">
                  {inspectedBitsInfo?.error ?? 'Format hex nBits harus 1–8 karakter heksadesimal.'}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3">
                      <div className="text-[10px] text-slate-400">Exponent (nSize)</div>
                      <div className="mt-1 font-mono text-base font-bold text-amber-200">
                        0x{inspectedBitsInfo.exponent.toString(16).padStart(2, '0')} (
                        {inspectedBitsInfo.exponent} byte)
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3">
                      <div className="text-[10px] text-slate-400">Mantissa (nWord)</div>
                      <div className="mt-1 font-mono text-base font-bold text-sky-300">
                        0x{inspectedBitsInfo.mantissa.toString(16).padStart(6, '0')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3">
                      <div className="text-[10px] text-slate-400">Difficulty</div>
                      <div className="mt-1 font-mono text-base font-bold text-emerald-300 [overflow-wrap:anywhere]">
                        {inspectedBitsInfo.difficulty >= 1000
                          ? inspectedBitsInfo.difficulty.toExponential(3)
                          : inspectedBitsInfo.difficulty.toFixed(4)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-700 bg-slate-950 p-3.5 space-y-1.5">
                    <div className="text-[11px] text-slate-400">Target 256-bit penuh (64 hex)</div>
                    <div className="font-mono text-xs text-amber-200 [overflow-wrap:anywhere]">
                      0x{inspectedBitsInfo.targetHex64}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-700 bg-slate-950 p-3.5 text-xs text-slate-300">
                    Rata-rata tebakan hash yang diperlukan per blok:{' '}
                    <strong className="font-mono text-white">
                      ~{inspectedBitsInfo.expectedHashes.toExponential(3)} SHA-256d
                    </strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: RETARGET 2016 & HALVING */}
        {activeTab === 'retarget' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div className="text-xs font-semibold text-amber-300">
                  Simulasi Retarget 2.016 Blok (CalculateNextWorkRequired)
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                    <label htmlFor="m9-avg-min">Rata-rata waktu per blok</label>
                    <span className="font-mono font-bold text-amber-200">
                      {avgBlockMinutes} menit/blok
                    </span>
                  </div>
                  <input
                    id="m9-avg-min"
                    type="range"
                    min={1}
                    max={45}
                    step={1}
                    value={avgBlockMinutes}
                    onChange={(e) => setAvgBlockMinutes(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="text-[11px] text-slate-400">
                    Total waktu 2.016 blok ={' '}
                    <span className="font-mono text-slate-200">
                      {fmt(retargetResult.rawTimespanSec)} detik
                    </span>{' '}
                    (ideal: {fmt(POW_TARGET_TIMESPAN)} detik / 14 hari).
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-slate-800 pt-3">
                  <label htmlFor="m9-base-bits" className="block text-xs text-slate-300">
                    nBits awal periode
                  </label>
                  <select
                    id="m9-base-bits"
                    value={retargetBaseBits}
                    onChange={(e) => setRetargetBaseBits(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="0x1d00ffff">0x1d00ffff (Genesis — Diff 1)</option>
                    <option value="0x17034219">0x17034219 (Era modern 2024)</option>
                  </select>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                    <label htmlFor="m9-height-select">Cek Era Halving (Blok ke-)</label>
                    <span className="font-mono font-semibold text-emerald-300">
                      {fmt(subsidyHeight)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 210000, 420000, 630000, 840000, 1050000].map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setSubsidyHeight(h)}
                        className={`min-h-[34px] rounded-md border px-2.5 py-1 font-mono text-[11px] cursor-pointer ${
                          subsidyHeight === h
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200 font-semibold'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {fmt(h)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-300">
                    Hasil Penyesuaian Kesulitan
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                      retargetResult.changePercent >= 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {retargetResult.changePercent >= 0 ? '+' : ''}
                    {retargetResult.changePercent.toFixed(2)}%
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-[10px] text-slate-400">nBits Sebelumnya</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-slate-200">
                      0x{retargetResult.oldBits.toString(16).padStart(8, '0')}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-[10px] text-slate-400">nBits Sesudah Retarget</div>
                    <div className="mt-1 font-mono text-sm font-bold text-amber-200">
                      {retargetResult.newBitsHex}
                    </div>
                  </div>
                </div>

                <div
                  className={`rounded-lg border p-3 text-xs leading-relaxed ${
                    retargetResult.wasClamped
                      ? 'border-amber-700 bg-amber-950/35 text-amber-100'
                      : 'border-slate-700 bg-slate-950 text-slate-300'
                  }`}
                >
                  {retargetResult.clampNote}
                </div>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-2">
                <div className="text-xs font-semibold text-emerald-300">
                  Subsidi Koin Baru di Blok #{fmt(subsidyInfo.height)}
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl font-bold text-white">
                    {subsidyInfo.subsidyBtc} BTC
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    Halving ke-{subsidyInfo.halvings} · {subsidyInfo.subsidySat.toLocaleString('id-ID')}{' '}
                    satoshi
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
          Buka lembar hitung: dekode nBits, retarget 2.016 blok, dan halving →
        </a>
      </div>
    </section>
  );
}
