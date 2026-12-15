import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Blocks,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  KeyRound,
  Layers,
  Network,
  Pickaxe,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import { deriveAllBitcoinAddresses } from '../crypto/address';
import { validateBlockConsensus, computeBlockMerkleRoot } from '../crypto/consensus';
import { bytesToHex, sha256d, utf8ToBytes } from '../crypto/hash';
import { buildMultiHopHtlcRoute } from '../crypto/lightning';
import { assembleMempoolBlock, type MempoolTxItem } from '../crypto/mempool';
import { buildP2PV1MessageFrame, calculateCompactBlockSavings } from '../crypto/p2p';
import { evaluateBlockHeaderPow, getBlockSubsidy } from '../crypto/pow';
import { deriveSecp256k1Key, generatePracticePrivateKeyHex } from '../crypto/secp256k1';
import { signAndVerifyEcdsa, signAndVerifySchnorrBip340 } from '../crypto/signatures';
import { buildPracticeTransaction } from '../crypto/tx';

const SANDBOX_DEFAULT_PRIVKEY =
  '1e99423a4ed27608a15a2616a2b0e9e52ced330ac530edcc32c8ffc6a526aedd';
const SANDBOX_BITS = 0x1f3fffff; // Target ramah browser (~9+ bit nol terdepan)
const SANDBOX_BLOCK_HEIGHT = 875000;
const SANDBOX_BLOCK_CAPACITY_VB = 1400;

interface StageInfo {
  id: number;
  shortTitle: string;
  title: string;
  moduleTag: string;
  icon: typeof KeyRound;
}

const STAGES: StageInfo[] = [
  { id: 1, shortTitle: 'Kunci Privat', title: '1. Kunci Privat & Kurva secp256k1', moduleTag: 'Modul 02', icon: KeyRound },
  { id: 2, shortTitle: 'Alamat', title: '2. Derivasi Alamat Bech32 / Taproot', moduleTag: 'Modul 03', icon: Wallet },
  { id: 3, shortTitle: 'Transaksi', title: '3. Susun & Tandatangani Transaksi UTXO', moduleTag: 'Modul 04–07', icon: ShieldCheck },
  { id: 4, shortTitle: 'Mempool', title: '4. Antrean Mempool & Prioritas Fee', moduleTag: 'Modul 08', icon: Layers },
  { id: 5, shortTitle: 'Blok PoW', title: '5. Merkle Root, PoW & Validasi Blok', moduleTag: 'Modul 09–10', icon: Pickaxe },
  { id: 6, shortTitle: 'Jaringan P2P', title: '6. Bingkai P2P & Compact Block Relay', moduleTag: 'Modul 11', icon: Network },
  { id: 7, shortTitle: 'Lightning L2', title: '7. Buka Channel & Bayar HTLC Instan', moduleTag: 'Modul 12', icon: Zap },
];

function parsePrivKeyBigInt(hexInput: string): bigint | null {
  const clean = hexInput.trim().toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{1,64}$/.test(clean)) return null;
  try {
    return BigInt(`0x${clean}`);
  } catch {
    return null;
  }
}

interface UnifiedSandboxProps {
  onOpenModule: (moduleId: number) => void;
}

export function UnifiedSandbox({ onOpenModule }: UnifiedSandboxProps) {
  const [activeStage, setActiveStage] = useState<number>(1);

  // Stage 1 parameters
  const [privKeyInput, setPrivKeyInput] = useState<string>(SANDBOX_DEFAULT_PRIVKEY);

  // Stage 2 parameters
  const [addressScheme, setAddressScheme] = useState<'p2wpkh' | 'p2tr'>('p2wpkh');

  // Stage 3 parameters
  const [sendSat, setSendSat] = useState<number>(120_000);
  const [feeRateSatVb, setFeeRateSatVb] = useState<number>(14);

  // Stage 5 parameters
  const [nonce, setNonce] = useState<number>(0);

  // Stage 7 parameters
  const [htlcPreimageSeed, setHtlcPreimageSeed] = useState<string>('kopi-satoshi-42');
  const [htlcPaymentSat, setHtlcPaymentSat] = useState<number>(25_000);

  // Stage 1 calculation
  const keyResult = useMemo(() => {
    const parsed = parsePrivKeyBigInt(privKeyInput);
    if (parsed === null) {
      return deriveSecp256k1Key(0n);
    }
    return deriveSecp256k1Key(parsed);
  }, [privKeyInput]);

  const effectivePrivKey = useMemo(() => {
    const parsed = parsePrivKeyBigInt(privKeyInput);
    if (parsed !== null && keyResult.valid) return parsed;
    return BigInt(`0x${SANDBOX_DEFAULT_PRIVKEY}`);
  }, [privKeyInput, keyResult.valid]);

  // Stage 2 calculation
  const addressBundle = useMemo(() => {
    const pub = keyResult.valid
      ? keyResult.compressedHex
      : deriveSecp256k1Key(BigInt(`0x${SANDBOX_DEFAULT_PRIVKEY}`)).compressedHex;
    return deriveAllBitcoinAddresses(pub, 'mainnet');
  }, [keyResult]);

  const ownerAddress = useMemo(() => {
    if (!addressBundle.valid) return '';
    return addressScheme === 'p2tr'
      ? addressBundle.p2tr.bech32m.address
      : addressBundle.p2wpkh.address;
  }, [addressBundle, addressScheme]);

  // Counterparty / 2-of-2 channel target address (deterministic valid P2WPKH)
  const recipientAddress = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';

  // Stage 3 calculation: build real UTXO tx + sign digest
  const txStage = useMemo(() => {
    const estVBytes = 141;
    const feeSat = BigInt(estVBytes * feeRateSatVb);
    const utxoAmount = 250_000n;
    const safeChangeAddr =
      addressBundle.valid ? addressBundle.p2wpkh.address : recipientAddress;

    const built = buildPracticeTransaction({
      selectedUtxos: [
        {
          id: 'sandbox-utxo-1',
          label: 'UTXO Modal Awal',
          txid: '8a4e92f1074c25e12b9d73c059a6a871b24193529a1e044fa3311a51c39a7d20',
          vout: 0,
          amountSat: utxoAmount,
          type: 'P2WPKH',
          address: safeChangeAddr,
        },
      ],
      recipientAddress,
      sendSat: BigInt(sendSat),
      feeSat,
      changeAddress: safeChangeAddr,
      version: 2,
      locktime: 0,
      enableRbf: true,
      includeSampleWitness: true,
    });

    const msgDigest = sha256d(
      utf8ToBytes(built.parsed?.rawHex || `${ownerAddress}:${sendSat}:${feeRateSatVb}`)
    ).secondPass.digestBytes;

    const ecdsaSig = signAndVerifyEcdsa(effectivePrivKey, msgDigest, 0x01);
    const schnorrSig = signAndVerifySchnorrBip340(effectivePrivKey, msgDigest);

    return {
      built,
      feeSat: Number(feeSat),
      msgHashHex: bytesToHex(msgDigest),
      ecdsaSig,
      schnorrSig,
    };
  }, [addressBundle, effectivePrivKey, feeRateSatVb, ownerAddress, sendSat]);

  const userTxid =
    txStage.built.parsed?.txid ??
    'c209f63a154b7e9d81a4f7c3b2a58e1098d76a543c21b0fe891234567890abcd';
  const userVBytes = txStage.built.parsed?.vBytes ?? 141;

  // Stage 4 calculation: Mempool competition
  const mempoolStage = useMemo(() => {
    const items: MempoolTxItem[] = [
      { id: 'tx_user', label: 'Transaksi Anda (Dana Channel)', vBytes: userVBytes, feeSat: userVBytes * feeRateSatVb, signalsRbf: true },
      { id: 'mp_a', label: 'Batch Exchange #1', vBytes: 380, feeSat: 380 * 24, signalsRbf: true },
      { id: 'mp_b', label: 'CoinJoin P2TR', vBytes: 420, feeSat: 420 * 18, signalsRbf: false },
      { id: 'mp_c', label: 'Pembayaran Retail', vBytes: 220, feeSat: 220 * 15, signalsRbf: true },
      { id: 'mp_d', label: 'Konsolidasi UTXO', vBytes: 350, feeSat: 350 * 9, signalsRbf: true },
      { id: 'mp_e', label: 'Transfer Santai', vBytes: 190, feeSat: 190 * 4, signalsRbf: false },
    ];
    const result = assembleMempoolBlock(items, SANDBOX_BLOCK_CAPACITY_VB);
    const selected = result.transactions.filter((tx) => tx.includedInBlock);
    const isIncluded = selected.some((tx) => tx.id === 'tx_user');
    return { items, result, selected, isIncluded };
  }, [feeRateSatVb, userVBytes]);

  // Stage 5 calculation: Merkle Root + Block Header PoW + Consensus Rules
  const blockStage = useMemo(() => {
    const coinbaseTxid =
      '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b';
    const includedTxids = mempoolStage.selected.map((tx) =>
      tx.id === 'tx_user'
        ? userTxid
        : sha256d(utf8ToBytes(tx.id)).secondPass.digestHex
    );
    const allTxids = [coinbaseTxid, ...includedTxids];
    const merkle = computeBlockMerkleRoot(allTxids);

    const powEval = evaluateBlockHeaderPow(
      {
        version: 0x20000000,
        prevBlockHex:
          '000000000000000000024bead8df69990852c202db0e0097c1a12ea637d7e96d',
        merkleRootHex: merkle.merkleRootHex,
        time: 1734250000,
        bits: SANDBOX_BITS,
        nonce,
      },
      false
    );

    const subsidy = getBlockSubsidy(SANDBOX_BLOCK_HEIGHT);
    const totalFeesSat = mempoolStage.result.totalFeesSat;
    const maxRewardSat = Number(subsidy.subsidySat) + totalFeesSat;

    const validation = validateBlockConsensus({
      height: SANDBOX_BLOCK_HEIGHT,
      headerPowValid: powEval.meetsTarget,
      blockWeight: mempoolStage.result.usedVBytes * 4 + 1200,
      sigopsCost: allTxids.length * 4,
      txCount: allTxids.length,
      hasCoinbaseFirst: true,
      hasExtraCoinbase: false,
      duplicateTxidInBlock: false,
      merkleRootOverrideBad: false,
      nTime: 1734250000,
      medianTimePast: 1734248000,
      networkAdjustedTime: 1734250100,
      bip34HeightValid: true,
      nonFinalTxPresent: false,
      missingOrDoubleSpentUtxo: false,
      oldestSpentCoinbaseAge: 140,
      spendsCoinbaseUtxo: false,
      totalInputsSat: 250_000 + totalFeesSat + 500_000,
      totalRegularOutputsSat: 250_000 + 500_000,
      coinbaseClaimSat: maxRewardSat,
    });

    return {
      allTxids,
      merkle,
      powEval,
      subsidy,
      totalFeesSat,
      maxRewardSat,
      validation,
    };
  }, [mempoolStage, nonce, userTxid]);

  // Stage 6 calculation: P2P v1 Compact Block Relay
  const p2pStage = useMemo(() => {
    const payload = `block=${blockStage.powEval.blockHashDisplayHex.slice(0, 16)}&tx=${blockStage.allTxids.length}&merkle=${blockStage.merkle.merkleRootHex.slice(0, 16)}`;
    const frame = buildP2PV1MessageFrame('mainnet', 'cmpctblock', payload);
    const compactSavings = calculateCompactBlockSavings(blockStage.allTxids.length, 250, 96);
    return { frame, compactSavings };
  }, [blockStage]);

  // Stage 7 calculation: Lightning Channel + HTLC
  const lightningStage = useMemo(() => {
    const route = buildMultiHopHtlcRoute(
      htlcPreimageSeed,
      htlcPaymentSat,
      SANDBOX_BLOCK_HEIGHT,
      500
    );
    return {
      channelCapacitySat: sendSat,
      route,
    };
  }, [htlcPaymentSat, htlcPreimageSeed, sendSat]);

  const handleMineValidNonce = () => {
    const merkleHex = blockStage.merkle.merkleRootHex;
    const prevHex = '000000000000000000024bead8df69990852c202db0e0097c1a12ea637d7e96d';
    for (let candidate = nonce + 1; candidate < nonce + 2000; candidate++) {
      const res = evaluateBlockHeaderPow(
        {
          version: 0x20000000,
          prevBlockHex: prevHex,
          merkleRootHex: merkleHex,
          time: 1734250000,
          bits: SANDBOX_BITS,
          nonce: candidate,
        },
        false
      );
      if (res.meetsTarget) {
        setNonce(candidate);
        return;
      }
    }
  };

  const handleResetAll = () => {
    setPrivKeyInput(SANDBOX_DEFAULT_PRIVKEY);
    setAddressScheme('p2wpkh');
    setSendSat(120_000);
    setFeeRateSatVb(14);
    setNonce(0);
    setHtlcPreimageSeed('kopi-satoshi-42');
    setHtlcPaymentSat(25_000);
    setActiveStage(1);
  };

  const currentStageInfo = STAGES[activeStage - 1] ?? STAGES[0];

  return (
    <section
      aria-label="Sandbox Terpadu End-to-End Bitcoin"
      className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 space-y-6"
    >
      {/* Pipeline Progress Stepper (Interactive Stage Progression) */}
      <div
        id="sandbox-tahapan"
        className="min-w-0 scroll-mt-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between mb-4">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Peta Aliran Data End-to-End (7 Tahap Terhubung)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ubah input pada tahap mana saja dan lihat efek berantainya ke tahap berikutnya.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAll}
            className="self-start sm:self-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Simulasi</span>
          </button>
        </div>

        <div className="flex min-w-0 w-full items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isCurrent = stage.id === activeStage;
            return (
              <div key={stage.id} className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveStage(stage.id)}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-amber-700 dark:border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isCurrent
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      {stage.moduleTag}
                    </div>
                    <div className="text-xs font-semibold whitespace-nowrap">
                      {stage.id}. {stage.shortTitle}
                    </div>
                  </div>
                </button>
                {idx < STAGES.length - 1 && (
                  <ArrowRight
                    className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Two-Zone Sandbox Stage: Interactive Stage + Control Deck */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left / Main Zone: Live Cryptographic State & Visualization */}
        <div className="lg:col-span-7 min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="min-w-0">
              <div className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-300">
                {currentStageInfo.moduleTag} · Tahap {activeStage} dari 7
              </div>
              <h3 className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                {currentStageInfo.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenModule(
                  activeStage === 1
                    ? 2
                    : activeStage === 2
                    ? 3
                    : activeStage === 3
                    ? 6
                    : activeStage === 4
                    ? 8
                    : activeStage === 5
                    ? 9
                    : activeStage === 6
                    ? 11
                    : 12
                )
              }
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Buka {currentStageInfo.moduleTag}</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Stage 1 Output */}
          {activeStage === 1 && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Semua kepemilikan Bitcoin berawal dari bilangan acak 256-bit (<code className="font-mono">k</code>).
                Dengan perkalian titik kurva eliptik <code className="font-mono">K = k · G</code> pada{' '}
                <code className="font-mono">secp256k1</code>, sistem menurunkan kunci publik terkompresi
                secara satu arah.
              </p>
              <div className="rounded-xl bg-slate-950 p-4 space-y-3 text-xs font-mono">
                <div>
                  <div className="text-slate-400 text-[11px]">Kunci Privat (32 byte hex)</div>
                  <div className="mt-1 break-all text-amber-300">{keyResult.privateKeyHex}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">
                    Kunci Publik Terkompresi ({keyResult.yIsEven ? '02 · Y genap' : '03 · Y ganjil'})
                  </div>
                  <div className="mt-1 break-all text-emerald-300">
                    {keyResult.valid ? keyResult.compressedHex : 'Input kunci tidak valid'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Koordinat X-Only (BIP 340 Taproot)</div>
                  <div className="mt-1 break-all text-sky-300">
                    {keyResult.valid ? keyResult.xOnlyHex : '-'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stage 2 Output */}
          {activeStage === 2 && addressBundle.valid && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Kunci publik dari Tahap 1 di-hash dengan <code className="font-mono">HASH160</code> (untuk
                SegWit v0 <code className="font-mono">bc1q</code>) atau ditweak dengan{' '}
                <code className="font-mono">TapTweak</code> (untuk Taproot v1{' '}
                <code className="font-mono">bc1p</code>).
              </p>
              <div className="space-y-3">
                <div
                  className={`rounded-xl border p-4 ${
                    addressScheme === 'p2wpkh'
                      ? 'border-amber-600 dark:border-amber-500 bg-amber-50/50 dark:bg-amber-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Alamat SegWit v0 (Bech32 · P2WPKH)
                  </div>
                  <div className="mt-1 font-mono text-xs sm:text-sm font-bold break-all text-slate-900 dark:text-slate-100">
                    {addressBundle.p2wpkh.address}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                    HASH160: {addressBundle.pubkeyHash160Hex}
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-4 ${
                    addressScheme === 'p2tr'
                      ? 'border-amber-600 dark:border-amber-500 bg-amber-50/50 dark:bg-amber-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Alamat Taproot v1 (Bech32m · P2TR)
                  </div>
                  <div className="mt-1 font-mono text-xs sm:text-sm font-bold break-all text-slate-900 dark:text-slate-100">
                    {addressBundle.p2tr.bech32m.address}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                    Tweaked Pubkey Q: {addressBundle.p2tr.tweak.tweakedPubkeyXOnlyHex}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stage 3 Output */}
          {activeStage === 3 && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Dana UTXO <code className="font-mono">250.000 sat</code> dibelanjakan menuju alamat
                tujuan (dan alamat kembalian <code className="font-mono">{ownerAddress.slice(0, 16)}…</code>),
                lalu ditandatangani secara kriptografis menggunakan kunci privat Anda dari Tahap 1.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Ukuran Virtual</div>
                  <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                    {userVBytes} vB
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Fee</div>
                  <div className="mt-1 font-mono text-base font-bold text-amber-800 dark:text-amber-300">
                    {txStage.feeSat.toLocaleString('id-ID')} sat
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Kembalian (Change)</div>
                  <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                    {Number(txStage.built.changeSat).toLocaleString('id-ID')} sat
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950 p-4 space-y-2.5 text-xs font-mono">
                <div>
                  <div className="text-slate-400 text-[11px]">TXID Transaksi (SHA256d dibalik)</div>
                  <div className="mt-0.5 break-all text-amber-300">{userTxid}</div>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-400">
                      {addressScheme === 'p2tr'
                        ? 'Tanda Tangan Schnorr (BIP 340 · 64 byte)'
                        : 'Tanda Tangan ECDSA DER + SIGHASH_ALL'}
                    </span>
                    <span className="text-emerald-400 font-semibold">
                      {(addressScheme === 'p2tr'
                        ? txStage.schnorrSig.verifiedOk
                        : txStage.ecdsaSig.verifiedOk)
                        ? 'VERIFIED'
                        : 'INVALID'}
                    </span>
                  </div>
                  <div className="mt-0.5 break-all text-emerald-300">
                    {addressScheme === 'p2tr'
                      ? txStage.schnorrSig.signature64Hex
                      : txStage.ecdsaSig.derWithSighashHex}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stage 4 Output */}
          {activeStage === 4 && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Transaksi Anda disiarkan ke mempool node dan bersaing dengan transaksi lain untuk
                masuk ke blok berkapasitas simulasi{' '}
                <code className="font-mono">{SANDBOX_BLOCK_CAPACITY_VB} vB</code>.
              </p>

              <div
                className={`flex items-center gap-2 rounded-xl border p-3.5 text-xs font-semibold ${
                  mempoolStage.isIncluded
                    ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                    : 'border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 text-amber-950 dark:text-amber-200'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {mempoolStage.isIncluded
                    ? `Masuk Kandidat Blok (${feeRateSatVb} sat/vB cukup tinggi mengalahkan antrean bawah).`
                    : `Tertunda di Mempool (${feeRateSatVb} sat/vB kalah bersaing — naikkan fee rate di panel kontrol!).`}
                </span>
              </div>

              <div className="space-y-2">
                {mempoolStage.selected.map((tx) => (
                    <div
                      key={tx.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                        tx.id === 'tx_user'
                          ? 'border-amber-600 dark:border-amber-500 bg-amber-50/70 dark:bg-amber-950/40 font-semibold text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="min-w-0 truncate">{tx.label}</span>
                      <span className="font-mono whitespace-nowrap shrink-0">
                        {tx.ownFeeRate.toFixed(1)} sat/vB · {tx.vBytes} vB
                      </span>
                    </div>
                ))}
              </div>
            </div>
          )}

          {/* Stage 5 Output */}
          {activeStage === 5 && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Penambang merangkum TXID transaksi ke dalam Merkle Root lalu mencari{' '}
                <code className="font-mono">nonce</code> agar hash SHA256d header 80-byte lebih
                kecil dari target, kemudian seluruh node memvalidasi aturan konsensus.
              </p>

              <div className="rounded-xl bg-slate-950 p-4 space-y-2.5 text-xs font-mono">
                <div>
                  <div className="text-slate-400 text-[11px]">Merkle Root Blok ({blockStage.allTxids.length} tx)</div>
                  <div className="mt-0.5 break-all text-sky-300">
                    {blockStage.merkle.merkleRootHex}
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-400">Block Hash (Nonce = {nonce})</span>
                    <span
                      className={
                        blockStage.powEval.meetsTarget
                          ? 'text-emerald-400 font-semibold'
                          : 'text-amber-400 font-semibold'
                      }
                    >
                      {blockStage.powEval.meetsTarget
                        ? `SAH (${blockStage.powEval.leadingZeroBits} bit nol)`
                        : 'BELUM MEMENUHI TARGET'}
                    </span>
                  </div>
                  <div className="mt-0.5 break-all text-amber-300">
                    {blockStage.powEval.blockHashDisplayHex}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(['CheckBlock', 'ContextualCheckBlock', 'ConnectBlock'] as const).map((stage) => {
                  const stageChecks = blockStage.validation.checks.filter((c) => c.stage === stage);
                  const allPassed = stageChecks.every((c) => c.passed);
                  return (
                    <div
                      key={stage}
                      className={`rounded-xl border p-3 text-xs ${
                        allPassed
                          ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                          : 'border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200'
                      }`}
                    >
                      <div className="font-mono font-bold">{stage}</div>
                      <div className="mt-1 text-[11px]">
                        {allPassed ? 'Lulus semua cek' : 'Menunggu PoW sah'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stage 6 Output */}
          {activeStage === 6 && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Blok yang baru ditambang disebarkan ke 8 peer <code className="font-mono">outbound-full-relay</code>{' '}
                dan 2 peer <code className="font-mono">block-relay-only</code> memakai protokol{' '}
                <code className="font-mono">cmpctblock</code> (BIP 152) agar menghemat bandwidth.
              </p>

              <div className="rounded-xl bg-slate-950 p-4 space-y-2.5 text-xs font-mono">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <div className="text-slate-400 text-[10px]">Magic Mainnet</div>
                    <div className="text-amber-300">{p2pStage.frame.magicHex}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px]">Perintah</div>
                    <div className="text-sky-300">{p2pStage.frame.command}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px]">Checksum (4B)</div>
                    <div className="text-emerald-300">{p2pStage.frame.checksumHex4}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px]">Hemat BIP 152</div>
                    <div className="text-emerald-300">
                      {p2pStage.compactSavings.bandwidthSavedPercent.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stage 7 Output */}
          {activeStage === 7 && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Setelah transaksi pendanaan <code className="font-mono">{sendSat.toLocaleString('id-ID')} sat</code>{' '}
                terkonfirmasi di Lapisan 1, Anda bisa mengirim ribuan pembayaran mikro secara instan
                melalui rute HTLC (<code className="font-mono">SHA256(preimage)</code>) tanpa biaya
                on-chain lagi.
              </p>

              <div className="rounded-xl bg-slate-950 p-4 space-y-2.5 text-xs font-mono">
                <div>
                  <div className="text-slate-400 text-[11px]">Payment Hash = SHA256(Preimage)</div>
                  <div className="mt-0.5 break-all text-sky-300">
                    {lightningStage.route.paymentHashHex32}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
                  {lightningStage.route.hops.map((hop) => (
                    <div
                      key={hop.hopIndex}
                      className="rounded-lg border border-slate-800 bg-slate-900 p-2.5"
                    >
                      <div className="text-amber-300 font-semibold">
                        {hop.from} → {hop.to}
                      </div>
                      <div className="text-slate-200 mt-1">
                        {hop.amountSat.toLocaleString('id-ID')} sat
                      </div>
                      <div className="text-slate-400 text-[10px]">
                        CLTV {hop.cltvExpiryHeight} (Δ{hop.cltvDelta})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Stage Prev/Next Bar */}
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-between border-t border-slate-200 dark:border-slate-800 pt-4">
            <button
              type="button"
              disabled={activeStage <= 1}
              onClick={() => setActiveStage((s) => Math.max(1, s - 1))}
              className="min-w-0 min-h-[40px] inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Sebelumnya</span>
              <span className="hidden sm:inline">Tahap Sebelumnya</span>
            </button>

            <button
              type="button"
              disabled={activeStage >= STAGES.length}
              onClick={() => setActiveStage((s) => Math.min(STAGES.length, s + 1))}
              className="min-w-0 min-h-[40px] inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg bg-amber-700 px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <span className="sm:hidden">Tahap {Math.min(7, activeStage + 1)}</span>
              <span className="hidden sm:inline">Lanjut Tahap {Math.min(7, activeStage + 1)}</span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right Zone: Control Deck & Live Pipeline Summary */}
        <div id="sandbox-kontrol" className="lg:col-span-5 min-w-0 scroll-mt-24 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Cpu className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <span>Panel Kontrol Parameter</span>
            </div>

            {/* Private Key control */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="sandbox-privkey"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Tahap 1 · Kunci Privat (Hex 64 karakter)
                </label>
                <button
                  type="button"
                  onClick={() => setPrivKeyInput(generatePracticePrivateKeyHex())}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Acak Kunci</span>
                </button>
              </div>
              <input
                id="sandbox-privkey"
                type="text"
                value={privKeyInput}
                onChange={(e) => setPrivKeyInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            {/* Address format toggle */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Tahap 2 &amp; 3 · Skema Alamat &amp; Tanda Tangan
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAddressScheme('p2wpkh')}
                  className={`min-w-0 min-h-[38px] rounded-lg border px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    addressScheme === 'p2wpkh'
                      ? 'border-amber-700 dark:border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="sm:hidden">SegWit (bc1q)</span>
                  <span className="hidden sm:inline">SegWit (bc1q / ECDSA)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddressScheme('p2tr')}
                  className={`min-w-0 min-h-[38px] rounded-lg border px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    addressScheme === 'p2tr'
                      ? 'border-amber-700 dark:border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="sm:hidden">Taproot (bc1p)</span>
                  <span className="hidden sm:inline">Taproot (bc1p / Schnorr)</span>
                </button>
              </div>
            </div>

            {/* Send amount & Fee Rate sliders */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="sandbox-send-sat"
                  className="font-semibold text-slate-800 dark:text-slate-200"
                >
                  Tahap 3 · Dana Channel (satoshi)
                </label>
                <span className="font-mono font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                  {sendSat.toLocaleString('id-ID')} sat
                </span>
              </div>
              <input
                id="sandbox-send-sat"
                type="range"
                min={50_000}
                max={220_000}
                step={5_000}
                value={sendSat}
                onChange={(e) => setSendSat(Number(e.target.value))}
                className="w-full accent-amber-700"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="sandbox-fee-rate"
                  className="font-semibold text-slate-800 dark:text-slate-200"
                >
                  Tahap 4 · Fee Rate Mempool (sat/vB)
                </label>
                <span className="font-mono font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                  {feeRateSatVb} sat/vB
                </span>
              </div>
              <input
                id="sandbox-fee-rate"
                type="range"
                min={2}
                max={30}
                step={1}
                value={feeRateSatVb}
                onChange={(e) => setFeeRateSatVb(Number(e.target.value))}
                className="w-full accent-amber-700"
              />
            </div>

            {/* Mining Nonce action */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Tahap 5 · Penambangan PoW
                </span>
                <span className="font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">Nonce: {nonce}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleMineValidNonce();
                  setActiveStage(5);
                }}
                className="min-h-[40px] w-full inline-flex items-center justify-center gap-2 rounded-lg border border-amber-700 dark:border-amber-500 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer"
              >
                <Blocks className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Tambang Nonce Sah Sekarang</span>
              </button>
            </div>

            {/* Lightning HTLC */}
            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
              <label
                htmlFor="sandbox-preimage"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Tahap 7 · Rahasia Preimage HTLC
              </label>
              <input
                id="sandbox-preimage"
                type="text"
                value={htlcPreimageSeed}
                onChange={(e) => setHtlcPreimageSeed(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                <label
                  htmlFor="sandbox-htlc-amt"
                  className="font-semibold text-slate-800 dark:text-slate-200"
                >
                  Nominal Pembayaran Lightning
                </label>
                <span className="font-mono font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                  {htlcPaymentSat.toLocaleString('id-ID')} sat
                </span>
              </div>
              <input
                id="sandbox-htlc-amt"
                type="range"
                min={2_000}
                max={Math.max(5_000, Math.floor(sendSat * 0.8))}
                step={1_000}
                value={Math.min(htlcPaymentSat, Math.floor(sendSat * 0.8))}
                onChange={(e) => setHtlcPaymentSat(Number(e.target.value))}
                className="w-full accent-amber-700"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
