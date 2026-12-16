import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Layers,
  Plus,
  Replace,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  assembleMempoolBlock,
  evaluateBip125Rbf,
  evaluateCpfpPackage,
  RBF_MAX_SEQUENCE,
  SEQUENCE_FINAL,
  type MempoolTxItem,
  type MempoolRbfMode,
} from '../../crypto/mempool';
import { SimulatorAudioGuide, type AudioGuideStep } from '../SimulatorAudioGuide';

type SimTabM8 = 'mempool' | 'rbf' | 'cpfp';

const INITIAL_MEMPOOL_TXS: MempoolTxItem[] = [
  {
    id: 'tx-a',
    label: 'Tx A · Kirim Taproot (cepat)',
    vBytes: 154,
    feeSat: 4620,
    signalsRbf: true,
    note: '30 sat/vB',
  },
  {
    id: 'tx-b',
    label: 'Tx B · Konsolidasi 3 UTXO',
    vBytes: 310,
    feeSat: 4960,
    signalsRbf: true,
    note: '16 sat/vB',
  },
  {
    id: 'tx-c',
    label: 'Tx C · Parent macet (fee kecil)',
    vBytes: 141,
    feeSat: 423,
    signalsRbf: false,
    note: '3 sat/vB · output ke Anda',
  },
  {
    id: 'tx-d',
    label: 'Tx D · Pembayaran SegWit standar',
    vBytes: 141,
    feeSat: 1692,
    signalsRbf: true,
    note: '12 sat/vB',
  },
  {
    id: 'tx-e',
    label: 'Tx E · Transfer santai',
    vBytes: 226,
    feeSat: 1130,
    signalsRbf: true,
    note: '5 sat/vB',
  },
  {
    id: 'tx-f',
    label: 'Tx F · Batch bursa besar',
    vBytes: 420,
    feeSat: 9240,
    signalsRbf: false,
    note: '22 sat/vB',
  },
];

const AUDIO_STEPS: AudioGuideStep[] = [
  {
    id: 'm8-step-1',
    title: 'Mempool bukan antrean siapa cepat dia dapat',
    spokenText:
      'Semua transaksi yang sah menunggu di mempool node dan diurutkan berdasarkan satoshi per vByte, bukan urutan waktu masuk atau jumlah BTC yang dikirim. Bayangkan truk kargo bermuatan terbatas yang mengenakan tarif per kilogram barang, bukan berdasarkan harga barang di dalam kardusnya.',
  },
  {
    id: 'm8-step-2',
    title: 'Kapasitas blok dibatasi 4.000.000 Weight Unit',
    spokenText:
      'Setiap blok hanya memuat maksimal 4 juta weight unit atau 1 juta vByte. Jika permintaan melebihi kapasitas, transaksi ber-fee rate terendah tersisih ke blok berikutnya, seperti lelang kursi kereta ekspres saat penumpang membludak.',
  },
  {
    id: 'm8-step-3',
    title: 'RBF mengganti transaksi lama dengan syarat BIP 125',
    spokenText:
      'Pengirim dapat mengganti transaksi tertahan bila transaksi awal menandai nSequence kurang dari atau sama dengan 0xfffffffd, membayar total fee yang tergusur, ditambah incremental relay fee. Seperti menukar tiket antrean lama dengan tiket prioritas baru dengan membayar selisih tarif plus biaya administrasi.',
  },
  {
    id: 'm8-step-4',
    title: 'CPFP menarik transaksi induk lewat transaksi anak',
    spokenText:
      'Penerima membelanjakan output belum terkonfirmasi dengan fee besar sehingga skor gabungan ancestor fee dibagi ancestor vByte melampaui batas blok. Penumpang di belakang bersedia menanggung ongkos dua kursi sekaligus agar keduanya berangkat bersama.',
  },
];

const integerFormatter = new Intl.NumberFormat('id-ID');
function fmt(n: number): string {
  return integerFormatter.format(n);
}

export function MempoolFeeSimulator() {
  const [activeTab, setActiveTab] = useState<SimTabM8>('mempool');

  // Tab 1: Mini-block mempool assembler
  const [blockCapVb, setBlockCapVb] = useState<number>(950);
  const [mempoolTxs, setMempoolTxs] = useState<MempoolTxItem[]>(INITIAL_MEMPOOL_TXS);
  const [cpfpAttached, setCpfpAttached] = useState<boolean>(false);
  const [cpfpChildFee, setCpfpChildFee] = useState<number>(5200);

  // Tab 2: RBF BIP 125
  const [rbfOptIn, setRbfOptIn] = useState<boolean>(true);
  const [rbfMode, setRbfMode] = useState<MempoolRbfMode>('opt-in');
  const [origVb, setOrigVb] = useState<string>('141');
  const [origFee, setOrigFee] = useState<string>('423');
  const [childEvictCount, setChildEvictCount] = useState<string>('0');
  const [childEvictFee, setChildEvictFee] = useState<string>('0');
  const [addsUnconfirmed, setAddsUnconfirmed] = useState<boolean>(false);
  const [replVb, setReplVb] = useState<string>('141');
  const [replFee, setReplFee] = useState<string>('1692');

  // Tab 3: CPFP
  const [cpfpParentVb, setCpfpParentVb] = useState<string>('141');
  const [cpfpParentFee, setCpfpParentFee] = useState<string>('423');
  const [cpfpChildVb, setCpfpChildVb] = useState<string>('110');
  const [cpfpChildFeeInput, setCpfpChildFeeInput] = useState<string>('4200');
  const [mempoolCutoff, setMempoolCutoff] = useState<string>('15');

  const combinedMempool = useMemo(() => {
    if (!cpfpAttached) return mempoolTxs;
    const childTx: MempoolTxItem = {
      id: 'tx-cpfp-child',
      label: 'Tx G · Child CPFP (belanja dari Tx C)',
      vBytes: 110,
      feeSat: cpfpChildFee,
      parentId: 'tx-c',
      signalsRbf: true,
      note: 'membawa induk Tx C',
    };
    return [...mempoolTxs, childTx];
  }, [mempoolTxs, cpfpAttached, cpfpChildFee]);

  const blockAssembly = useMemo(
    () => assembleMempoolBlock(combinedMempool, blockCapVb),
    [combinedMempool, blockCapVb]
  );

  const handleBumpTxE = () => {
    setMempoolTxs((prev) =>
      prev.map((tx) =>
        tx.id === 'tx-e'
          ? { ...tx, feeSat: tx.feeSat + 2500, label: 'Tx E · Transfer (di-bump RBF)' }
          : tx
      )
    );
  };

  const handleResetMempool = () => {
    setMempoolTxs(INITIAL_MEMPOOL_TXS);
    setCpfpAttached(false);
    setCpfpChildFee(5200);
    setBlockCapVb(950);
  };

  const rbfEval = useMemo(() => {
    const oVb = Math.max(1, Number(origVb) || 1);
    const oFee = Math.max(0, Number(origFee) || 0);
    const cCount = Math.max(0, Number(childEvictCount) || 0);
    const cFee = cCount > 0 ? Math.max(0, Number(childEvictFee) || 0) : 0;
    const rVb = Math.max(1, Number(replVb) || 1);
    const rFee = Math.max(0, Number(replFee) || 0);

    return evaluateBip125Rbf({
      originalVBytes: oVb,
      originalFeeSat: oFee,
      originalSequence: rbfOptIn ? RBF_MAX_SEQUENCE : SEQUENCE_FINAL,
      evictedChildCount: cCount,
      evictedChildFeeSat: cFee,
      evictedChildVBytes: cCount * 140,
      addsUnconfirmedInput: addsUnconfirmed,
      replacementVBytes: rVb,
      replacementFeeSat: rFee,
      mode: rbfMode,
    });
  }, [rbfOptIn, rbfMode, origVb, origFee, childEvictCount, childEvictFee, addsUnconfirmed, replVb, replFee]);

  const cpfpEval = useMemo(() => {
    return evaluateCpfpPackage({
      parentVBytes: Math.max(1, Number(cpfpParentVb) || 1),
      parentFeeSat: Math.max(0, Number(cpfpParentFee) || 0),
      childVBytes: Math.max(1, Number(cpfpChildVb) || 1),
      childFeeSat: Math.max(0, Number(cpfpChildFeeInput) || 0),
      targetMempoolCutoffSatPerVb: Math.max(1, Number(mempoolCutoff) || 1),
    });
  }, [cpfpParentVb, cpfpParentFee, cpfpChildVb, cpfpChildFeeInput, mempoolCutoff]);

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="text-xs font-medium text-amber-300">
          03. Simulator Interaktif (Logika Kebijakan Bitcoin Core)
        </div>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Antrean Mempool, Uji Aturan RBF, dan Paket CPFP
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-300">
          Simulasikan bagaimana <code className="font-mono text-amber-200">BlockAssembler</code>{' '}
          memilih transaksi ke dalam blok berdasarkan skor ancestor fee rate, serta uji aturan{' '}
          <code className="font-mono text-amber-200">BIP 125</code> dan{' '}
          <code className="font-mono text-amber-200">CPFP</code> secara langsung.
        </p>

        {/* Tab Bar */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'mempool' as const, label: 'Antrean Mempool & Blok', icon: Layers },
              { id: 'rbf' as const, label: 'Simulasi RBF (BIP 125)', icon: Replace },
              { id: 'cpfp' as const, label: 'Simulasi CPFP', icon: ArrowUpRight },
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

        {/* TAB 1: MEMPOOL BLOCK ASSEMBLER */}
        {activeTab === 'mempool' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-300">
                    Kontrol Kapasitas Mini-Blok &amp; Aksi
                  </div>
                  <button
                    type="button"
                    onClick={handleResetMempool}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <label htmlFor="m8-block-cap">Kapasitas blok simulasi</label>
                    <span className="font-mono font-semibold text-amber-200">
                      {fmt(blockCapVb)} vB ({fmt(blockCapVb * 4)} WU)
                    </span>
                  </div>
                  <input
                    id="m8-block-cap"
                    type="range"
                    min={400}
                    max={1600}
                    step={50}
                    value={blockCapVb}
                    onChange={(e) => setBlockCapVb(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <p className="text-[11px] text-slate-400">
                    Skala mini dari batas asli Bitcoin (1.000.000 vB = 4.000.000 WU) agar persaingan
                    slot blok terlihat jelas.
                  </p>
                </div>

                <div className="space-y-2.5 border-t border-slate-800 pt-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Eksperimen Interaktif
                  </div>

                  <button
                    type="button"
                    onClick={() => setCpfpAttached((v) => !v)}
                    className={`min-h-[40px] w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      cpfpAttached
                        ? 'border-emerald-500 bg-emerald-950/50 text-emerald-100'
                        : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Plus className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                      <span>
                        {cpfpAttached
                          ? 'Lepas Transaksi Child CPFP (Tx G)'
                          : 'Kirim Child CPFP (Tx G) untuk menyelamatkan Tx C (3 sat/vB)'}
                      </span>
                    </span>
                  </button>

                  {cpfpAttached && (
                    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <label htmlFor="m8-cpfp-slider">Fee untuk Child Tx G (110 vB)</label>
                        <span className="font-mono font-semibold text-emerald-300">
                          {fmt(cpfpChildFee)} sat
                        </span>
                      </div>
                      <input
                        id="m8-cpfp-slider"
                        type="range"
                        min={500}
                        max={8000}
                        step={100}
                        value={cpfpChildFee}
                        onChange={(e) => setCpfpChildFee(Number(e.target.value))}
                        className="w-full accent-emerald-400 cursor-pointer"
                      />
                      <div className="text-[11px] text-slate-400">
                        Skor paket Tx C + Tx G ={' '}
                        <span className="font-mono font-semibold text-amber-200">
                          {((423 + cpfpChildFee) / (141 + 110)).toFixed(2)} sat/vB
                        </span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleBumpTxE}
                    className="min-h-[40px] w-full flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    <Replace className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                    <span>Bump Fee Tx E (+2.500 sat via RBF)</span>
                  </button>
                </div>
              </div>

              <SimulatorAudioGuide
                moduleLabel="Modul 8 — Mempool, Biaya, & Weight"
                steps={AUDIO_STEPS}
                bitcoinComparison="Bitcoin Core memilih kandidat blok memakai CTxMemPool::GetModFeesWithAncestors() dan mengevaluasi pergantian transaksi lewat BIP 125 di src/policy/rbf.cpp."
              />
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    label: 'Terpakai',
                    value: `${fmt(blockAssembly.usedVBytes)} vB`,
                    hint: `${blockAssembly.utilizationPercent.toFixed(1)}% kapasitas`,
                  },
                  {
                    label: 'Bobot Blok',
                    value: `${fmt(blockAssembly.usedWeightUnits)}`,
                    hint: `dari ${fmt(blockCapVb * 4)} WU`,
                  },
                  {
                    label: 'Total Fee Miner',
                    value: `${fmt(blockAssembly.totalFeesSat)}`,
                    hint: 'satoshi',
                  },
                  {
                    label: 'Clearing Rate',
                    value: `${blockAssembly.clearingFeeRateSatPerVb.toFixed(1)}`,
                    hint: 'sat/vB terendah masuk',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-slate-700 bg-slate-900 dark:bg-slate-950 p-3.5"
                  >
                    <div className="text-[11px] text-slate-400">{stat.label}</div>
                    <div className="mt-0.5 font-mono text-base sm:text-lg font-semibold text-slate-50 [overflow-wrap:anywhere]">
                      {stat.value}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{stat.hint}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                    <Cpu className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Hasil Seleksi Template Blok</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {blockAssembly.includedCount} masuk blok · {blockAssembly.waitingCount} antre di
                    mempool
                  </span>
                </div>

                {/* Block fill bar */}
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, blockAssembly.utilizationPercent)}%` }}
                  />
                </div>

                <div className="space-y-2.5 pt-1">
                  <p className="text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                    {blockAssembly.policyNote}
                  </p>
                  {blockAssembly.transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className={`rounded-lg border p-3 text-xs transition-colors ${
                        tx.includedInBlock
                          ? 'border-emerald-700/80 bg-emerald-950/30'
                          : 'border-slate-700 bg-slate-950/80 opacity-85'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-100">{tx.label}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                tx.includedInBlock
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {tx.includedInBlock ? 'MASUK BLOK' : 'MENUNGGU'}
                            </span>
                            {tx.signalsRbf && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                                RBF opt-in
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">{tx.reason}</p>
                        </div>

                        <div className="text-left sm:text-right font-mono shrink-0">
                          <div className="text-xs font-bold text-amber-200">
                            {tx.ancestorFeeRate.toFixed(1)} sat/vB
                            {tx.ancestorFeeRate > tx.ownFeeRate && (
                              <span className="ml-1 text-[10px] text-emerald-300">
                                (own {tx.ownFeeRate.toFixed(1)})
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {fmt(tx.feeSat)} sat · {tx.vBytes} vB ({fmt(tx.weightUnits)} WU)
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BIP 125 RBF INSPECTOR */}
        {activeTab === 'rbf' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="text-xs font-semibold text-amber-300">
                  Parameter Transaksi Awal &amp; Pengganti
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-300">
                    Kebijakan node simulasi (bukan konsensus)
                  </div>
                  <div className="flex min-w-0 flex-col gap-2 sm:flex-row" role="group" aria-label="Mode RBF node simulasi">
                    {(
                      [
                        { value: 'opt-in' as const, label: 'Opt-in BIP 125' },
                        { value: 'full-rbf' as const, label: 'Full-RBF' },
                      ]
                    ).map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={rbfMode === option.value}
                        onClick={() => setRbfMode(option.value)}
                        className={`min-h-[40px] min-w-0 flex-1 rounded-lg border px-3 py-2 text-center text-xs font-semibold leading-tight transition ${
                          rbfMode === option.value
                            ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                    {rbfMode === 'full-rbf'
                      ? 'Full-RBF: node simulasi menerima penggantian walau tx awal final (tanpa sinyal). Ini pilihan kebijakan relay node; aturan fee tetap berlaku dan node lain bisa berbeda.'
                      : 'Opt-in: penggantian hanya diterima bila tx awal memberi sinyal nSequence ≤ 0xfffffffd (BIP 125 Rule 1).'}
                  </p>
                </div>

                <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200">
                  <span>Sinyal nSequence &le; 0xfffffffd (Opt-in RBF)</span>
                  <input
                    type="checkbox"
                    checked={rbfOptIn}
                    onChange={(e) => setRbfOptIn(e.target.checked)}
                    className="h-4 w-4 accent-amber-500 cursor-pointer"
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="m8-rbf-ovb" className="block text-xs text-slate-300">
                      Ukuran Tx Awal (vB)
                    </label>
                    <input
                      id="m8-rbf-ovb"
                      inputMode="numeric"
                      value={origVb}
                      onChange={(e) => setOrigVb(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m8-rbf-ofee" className="block text-xs text-slate-300">
                      Fee Tx Awal (sat)
                    </label>
                    <input
                      id="m8-rbf-ofee"
                      inputMode="numeric"
                      value={origFee}
                      onChange={(e) => setOrigFee(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="m8-rbf-ccount" className="block text-xs text-slate-300">
                      Jumlah Child Tergusur
                    </label>
                    <input
                      id="m8-rbf-ccount"
                      inputMode="numeric"
                      value={childEvictCount}
                      onChange={(e) => setChildEvictCount(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m8-rbf-cfee" className="block text-xs text-slate-300">
                      Total Fee Child (sat)
                    </label>
                    <input
                      id="m8-rbf-cfee"
                      inputMode="numeric"
                      value={childEvictFee}
                      onChange={(e) => setChildEvictFee(e.target.value)}
                      disabled={Number(childEvictCount) <= 0}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 disabled:opacity-45 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="m8-rbf-rvb" className="block text-xs text-slate-300">
                      Ukuran Pengganti (vB)
                    </label>
                    <input
                      id="m8-rbf-rvb"
                      inputMode="numeric"
                      value={replVb}
                      onChange={(e) => setReplVb(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m8-rbf-rfee" className="block text-xs text-slate-300">
                      Fee Pengganti (sat)
                    </label>
                    <input
                      id="m8-rbf-rfee"
                      inputMode="numeric"
                      value={replFee}
                      onChange={(e) => setReplFee(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200">
                  <span>Simulasikan tambah input unconfirmed baru (uji Rule 2)</span>
                  <input
                    type="checkbox"
                    checked={addsUnconfirmed}
                    onChange={(e) => setAddsUnconfirmed(e.target.checked)}
                    className="h-4 w-4 accent-amber-500 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div
                className={`rounded-xl border p-4 sm:p-5 ${
                  rbfEval.accepted
                    ? 'border-emerald-700 bg-emerald-950/35 text-emerald-100'
                    : 'border-red-800 bg-red-950/35 text-red-100'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    {rbfEval.accepted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-400" aria-hidden="true" />
                    )}
                    <span>
                      {rbfEval.accepted
                        ? 'REPLACEMENT DITERIMA MEMPOOL'
                        : 'REPLACEMENT DITOLAK MEMPOOL'}
                    </span>
                  </div>
                  <span className="font-mono text-xs">
                    Min. syarat: {fmt(rbfEval.minAbsoluteFeeSat)} sat
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300">
                  Fee awal {rbfEval.originalFeeRate.toFixed(2)} sat/vB → Fee pengganti{' '}
                  <strong className="font-mono text-white">
                    {rbfEval.replacementFeeRate.toFixed(2)} sat/vB
                  </strong>{' '}
                  (incremental relay minimal +{fmt(rbfEval.incrementalFeeRequiredSat)} sat).
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                  {rbfEval.policyLabel} · Kebijakan mempool node ini, bukan aturan konsensus.
                </p>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-2.5">
                <div className="text-xs font-semibold text-amber-300">
                  Evaluasi Aturan RBF ({rbfEval.rules.length} aturan · mode {rbfEval.mode})
                </div>
                {rbfEval.rules.map((rule) => (
                  <div
                    key={rule.ruleNumber}
                    className={`rounded-lg border p-3 text-xs ${
                      rule.passed
                        ? 'border-slate-700 bg-slate-950/80'
                        : 'border-red-800/80 bg-red-950/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">{rule.title}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          rule.passed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {rule.passed ? 'LOLOS' : 'GAGAL'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                      {rule.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CPFP PACKAGE INSPECTOR */}
        {activeTab === 'cpfp' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="text-xs font-semibold text-amber-300">
                  Paket Transaksi Induk (Parent) + Anak (Child)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="m8-cpfp-pvb" className="block text-xs text-slate-300">
                      Ukuran Parent (vB)
                    </label>
                    <input
                      id="m8-cpfp-pvb"
                      inputMode="numeric"
                      value={cpfpParentVb}
                      onChange={(e) => setCpfpParentVb(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m8-cpfp-pfee" className="block text-xs text-slate-300">
                      Fee Parent (sat)
                    </label>
                    <input
                      id="m8-cpfp-pfee"
                      inputMode="numeric"
                      value={cpfpParentFee}
                      onChange={(e) => setCpfpParentFee(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m8-cpfp-cvb" className="block text-xs text-slate-300">
                      Ukuran Child (vB)
                    </label>
                    <input
                      id="m8-cpfp-cvb"
                      inputMode="numeric"
                      value={cpfpChildVb}
                      onChange={(e) => setCpfpChildVb(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m8-cpfp-cfee" className="block text-xs text-slate-300">
                      Fee Child (sat)
                    </label>
                    <input
                      id="m8-cpfp-cfee"
                      inputMode="numeric"
                      value={cpfpChildFeeInput}
                      onChange={(e) => setCpfpChildFeeInput(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1 border-t border-slate-800 pt-3">
                  <label htmlFor="m8-cpfp-cutoff" className="block text-xs text-slate-300">
                    Batas Fee Rate Blok Berikutnya (sat/vB)
                  </label>
                  <input
                    id="m8-cpfp-cutoff"
                    inputMode="numeric"
                    value={mempoolCutoff}
                    onChange={(e) => setMempoolCutoff(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4">
                  <div className="text-[11px] text-slate-400">Rate Parent Awal</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-slate-100">
                    {cpfpEval.parentFeeRate.toFixed(2)} sat/vB
                  </div>
                </div>
                <div className="rounded-lg border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4">
                  <div className="text-[11px] text-slate-400">Rate Child Sendiri</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-amber-300">
                    {cpfpEval.childFeeRate.toFixed(2)} sat/vB
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-700/70 bg-slate-900 dark:bg-slate-950 p-4">
                  <div className="text-[11px] text-slate-400">Skor Efektif Paket</div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-300">
                    {cpfpEval.effectiveFeeRate.toFixed(2)} sat/vB
                  </div>
                </div>
              </div>

              <div
                className={`rounded-xl border p-4 sm:p-5 text-xs leading-relaxed ${
                  cpfpEval.rescuedParent
                    ? 'border-emerald-700 bg-emerald-950/35 text-emerald-100'
                    : 'border-amber-800 bg-amber-950/30 text-amber-100'
                }`}
              >
                <div className="font-bold text-sm">
                  {cpfpEval.rescuedParent
                    ? 'BERHASIL: Paket Parent + Child melampaui batas blok'
                    : 'BELUM CUKUP: Tambah fee transaksi child'}
                </div>
                <p className="mt-1.5 text-slate-300 [overflow-wrap:anywhere]">
                  Total ukuran paket = <span className="font-mono">{fmt(cpfpEval.packageVBytes)} vB</span>{' '}
                  ({fmt(cpfpEval.packageVBytes * 4)} WU) dengan total biaya{' '}
                  <span className="font-mono">{fmt(cpfpEval.packageFeeSat)} sat</span>. Agar
                  mencapai batas <span className="font-mono">{mempoolCutoff} sat/vB</span>,
                  transaksi child minimal membutuhkan{' '}
                  <strong className="font-mono text-white">
                    {fmt(cpfpEval.minChildFeeNeededSat)} sat
                  </strong>
                  {cpfpEval.feeShortfallSat > 0
                    ? ` (kurang ${fmt(cpfpEval.feeShortfallSat)} sat lagi).`
                    : '.'}
                </p>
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
          Buka lembar hitung: fee rate, syarat RBF, dan skor paket CPFP →
        </a>
      </div>
    </section>
  );
}
