import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSignature,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  Unlock,
  XCircle,
} from 'lucide-react';
import { bytesToHex, hexToBytes, sha256, utf8ToBytes } from '../../crypto/hash';
import { generatePracticePrivateKeyHex, SECP256K1_N } from '../../crypto/secp256k1';
import {
  bytesToBigInt,
  computeTransactionSighash,
  pointMul,
  recoverPrivateKeyFromNonceReuse,
  SighashBaseFlag,
  signAndVerifyEcdsa,
  signAndVerifySchnorrBip340,
  verifyEcdsaRaw,
  verifySchnorrBip340,
} from '../../crypto/signatures';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';

type SimulatorTab = 'sighash' | 'sign-compare' | 'nonce-reuse';

export function SignatureSimulator() {
  const [activeTab, setActiveTab] = useState<SimulatorTab>('sign-compare');

  // --- Tab 1: Sighash state ---
  const [scheme, setScheme] = useState<'bip341' | 'bip143' | 'legacy'>('bip341');
  const [baseFlag, setBaseFlag] = useState<SighashBaseFlag>('DEFAULT');
  const [anyoneCanPay, setAnyoneCanPay] = useState<boolean>(false);
  const [out1Amount, setOut1Amount] = useState<number>(450000);
  const [out2Amount, setOut2Amount] = useState<number>(45000);
  const [txLocktime, setTxLocktime] = useState<number>(0);

  const sighashResult = useMemo(() => {
    const effectiveFlag: SighashBaseFlag =
      (scheme === 'bip143' || scheme === 'legacy') && baseFlag === 'DEFAULT' ? 'ALL' : baseFlag;
    return computeTransactionSighash({
      scheme,
      baseFlag: effectiveFlag,
      anyoneCanPay,
      version: 2,
      locktime: txLocktime,
      inputIndex: 0,
      inputs: [
        {
          txidDisplayHex: 'a1b2c3d4'.repeat(8),
          vout: 0,
          amountSat: 500000,
          sequence: 0xfffffffd,
          scriptPubKeyHex: '5120' + '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798',
        },
        {
          txidDisplayHex: '09876543'.repeat(8),
          vout: 1,
          amountSat: 100000,
          sequence: 0xfffffffd,
          scriptPubKeyHex: '0014' + '751e76e8199196d454941c45d1b3a323f1433bd6',
        },
      ],
      outputs: [
        {
          label: 'Output #0 (Penerima Utama)',
          amountSat: Math.max(0, out1Amount),
          scriptPubKeyHex: '0014' + '11'.repeat(20),
        },
        {
          label: 'Output #1 (Kembalian)',
          amountSat: Math.max(0, out2Amount),
          scriptPubKeyHex: '5120' + '22'.repeat(32),
        },
      ],
      scriptCodeHex: '76a914751e76e8199196d454941c45d1b3a323f1433bd688ac',
    });
  }, [scheme, baseFlag, anyoneCanPay, out1Amount, out2Amount, txLocktime]);

  // --- Tab 2: ECDSA vs Schnorr BIP 340 state ---
  const [privHexInput, setPrivHexInput] = useState<string>(
    '0000000000000000000000000000000000000000000000000000000000000003'
  );
  const [msgMode, setMsgMode] = useState<'zero32' | 'text' | 'sighash'>('zero32');
  const [customTextMsg, setCustomTextMsg] = useState<string>('Kirim 0.0045 BTC ke Alice');
  const [auxZero, setAuxZero] = useState<boolean>(true);
  const [tamperMsg, setTamperMsg] = useState<boolean>(false);

  const parsedPrivBigInt = useMemo(() => {
    const cleaned = privHexInput.replace(/\s+/g, '').replace(/^0x/i, '');
    if (!/^[0-9a-fA-F]{1,64}$/.test(cleaned)) return null;
    try {
      const n = BigInt('0x' + cleaned);
      if (n < 1n || n >= SECP256K1_N) return null;
      return n;
    } catch {
      return null;
    }
  }, [privHexInput]);

  const msg32Bytes = useMemo(() => {
    if (msgMode === 'zero32') return new Uint8Array(32);
    if (msgMode === 'sighash') return hexToBytes(sighashResult.sighashHex).bytes!;
    return sha256(utf8ToBytes(customTextMsg));
  }, [msgMode, customTextMsg, sighashResult.sighashHex]);

  const auxRand32 = useMemo(() => {
    if (auxZero) return new Uint8Array(32);
    return sha256(utf8ToBytes('aux-entropy-latihan-bitcoin-modul-6'));
  }, [auxZero]);

  const ecdsaResult = useMemo(() => {
    if (!parsedPrivBigInt) return null;
    return signAndVerifyEcdsa(
      parsedPrivBigInt,
      msg32Bytes,
      sighashResult.sighashTypeByte === 0 ? 0x01 : sighashResult.sighashTypeByte
    );
  }, [parsedPrivBigInt, msg32Bytes, sighashResult.sighashTypeByte]);

  const schnorrResult = useMemo(() => {
    if (!parsedPrivBigInt) return null;
    return signAndVerifySchnorrBip340(parsedPrivBigInt, msg32Bytes, auxRand32);
  }, [parsedPrivBigInt, msg32Bytes, auxRand32]);

  const verificationCheckAfterTamper = useMemo(() => {
    if (!ecdsaResult?.valid || !schnorrResult?.valid) return null;
    const testedMsg = new Uint8Array(msg32Bytes);
    if (tamperMsg) {
      testedMsg[0] ^= 0x01; // Flip 1 bit in the digest
    }

    const r = BigInt('0x' + ecdsaResult.rHex);
    const s = BigInt('0x' + ecdsaResult.sLowHex);
    const pubQ = parsedPrivBigInt ? pointMul(parsedPrivBigInt) : null;
    const ecdsaOk = pubQ ? verifyEcdsaRaw(testedMsg, r, s, pubQ) : false;

    const pxBytes = hexToBytes(schnorrResult.xOnlyPubKeyHex).bytes!;
    const sig64Bytes = hexToBytes(schnorrResult.signature64Hex).bytes!;
    const schnorrOk = verifySchnorrBip340(pxBytes, testedMsg, sig64Bytes);

    return {
      testedMsgHex: bytesToHex(testedMsg),
      ecdsaOk,
      schnorrOk,
    };
  }, [ecdsaResult, schnorrResult, msg32Bytes, tamperMsg, parsedPrivBigInt]);

  const isOfficialVector0 =
    parsedPrivBigInt === 3n && msgMode === 'zero32' && auxZero && !tamperMsg;

  // --- Tab 3: Nonce Reuse Vulnerability Demo ---
  const [demoPrivNum, setDemoPrivNum] = useState<string>('987654321');
  const [demoNonceK, setDemoNonceK] = useState<string>('777');
  const [reuseMsg1, setReuseMsg1] = useState<string>('Kirim 0.01 BTC ke Toko A');
  const [reuseMsg2, setReuseMsg2] = useState<string>('Kirim 2.50 BTC ke Penyerang');
  const [showRecovered, setShowRecovered] = useState<boolean>(true);

  const nonceReuseDemo = useMemo(() => {
    let d = 987654321n;
    let k = 777n;
    try {
      if (/^\d+$/.test(demoPrivNum.trim()) && BigInt(demoPrivNum.trim()) >= 1n) {
        d = BigInt(demoPrivNum.trim()) % SECP256K1_N || 1n;
      }
      if (/^\d+$/.test(demoNonceK.trim()) && BigInt(demoNonceK.trim()) >= 1n) {
        k = BigInt(demoNonceK.trim()) % SECP256K1_N || 1n;
      }
    } catch {
      // keep defaults
    }

    const z1Bytes = sha256(utf8ToBytes(reuseMsg1));
    const z2Bytes = sha256(utf8ToBytes(reuseMsg2));
    const sig1 = signAndVerifyEcdsa(d, z1Bytes, 0x01, k);
    const sig2 = signAndVerifyEcdsa(d, z2Bytes, 0x01, k);

    const recovered = recoverPrivateKeyFromNonceReuse(
      bytesToBigInt(z1Bytes),
      bytesToBigInt(z2Bytes),
      BigInt('0x' + sig1.rHex),
      BigInt('0x' + sig1.sRawHex),
      BigInt('0x' + sig2.sRawHex)
    );

    return {
      actualPrivBigInt: d,
      actualPrivHex: sig1.privKeyHex,
      sig1,
      sig2,
      recovered,
      matched: recovered.ok && recovered.recoveredPrivKeyHex === sig1.privKeyHex,
    };
  }, [demoPrivNum, demoNonceK, reuseMsg1, reuseMsg2]);

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-6 sm:px-6 sm:py-12">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <FileSignature className="h-4 w-4" aria-hidden="true" />
              <span>03. Laboratorium Tanda Tangan &amp; Sighash Bitcoin</span>
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              Uji Sighash, Bandingkan ECDSA vs Schnorr, dan Simulasikan Nonce Reuse
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Seluruh perkalian kurva <code className="font-mono">secp256k1</code>, RFC 6979,
              BIP 340, dan <code className="font-mono">TapSighash</code> dihitung langsung secara
              matematis di browser.
            </p>
          </div>
        </div>

        <SimulatorAudioGuide
          moduleLabel="Modul 06 · Sighash, ECDSA & Schnorr BIP 340"
          steps={
            activeTab === 'sighash'
              ? [
                  {
                    id: 'm6-sh-preimage',
                    title: 'Langkah 1 · Menyusun Preimage Transaksi Sesuai Flag',
                    spokenText: `Anda sedang memakai skema ${scheme === 'bip341' ? 'Taproot BIP 341' : scheme === 'legacy' ? 'Legacy pra-SegWit' : 'SegWit v0 BIP 143'} dengan flag ${sighashResult.sighashLabel}. Sistem menyusun preimage sepanjang ${sighashResult.preimageByteLength} byte yang menentukan bagian mana dari transaksi yang ikut dikunci.`,
                  },
                  {
                    id: 'm6-sh-lock',
                    title: 'Langkah 2 · Memeriksa Bagian yang Terkunci vs Terbuka',
                    spokenText: `Pada flag saat ini, nilai Output penerima pertama sebesar ${out1Amount} satoshi ${baseFlag === 'NONE' ? 'tidak dikunci sehingga masih bisa diubah' : 'terkunci penuh di dalam hash'}. Sedangkan input lain ${anyoneCanPay ? 'bebas ditambahkan karena flag ANYONECANPAY aktif' : 'ikut terkunci rapat'}.`,
                  },
                  {
                    id: 'm6-sh-digest',
                    title: 'Langkah 3 · Menghasilkan Digest Sighash 32-Byte',
                    spokenText: `Preimage tersebut lalu di-hash menjadi sidik jari 32 byte yang diawali ${sighashResult.sighashHex.slice(0, 8)}. Digest inilah yang benar-benar ditandatangani oleh kunci privat di tab pertama.`,
                  },
                ]
              : activeTab === 'nonce-reuse'
              ? [
                  {
                    id: 'm6-nr-1',
                    title: 'Langkah 1 · Satu Angka Nonce k Dipakai Dua Kali',
                    spokenText: `Pada simulasi kebocoran ini, dua pesan berbeda ditandatangani dengan angka rahasia k yang sama yaitu ${demoNonceK}. Akibatnya, koordinat r pada kedua tanda tangan bernilai kembar.`,
                  },
                  {
                    id: 'm6-nr-2',
                    title: 'Langkah 2 · Mengeliminasi Kunci Privat Lewat Selisih Dua Persamaan',
                    spokenText:
                      'Siapa pun yang melihat kedua tanda tangan di blockchain dapat langsung mengurangi nilai pesan dan komponen s untuk menghitung nilai k aslinya tanpa perlu menebak.',
                  },
                  {
                    id: 'm6-nr-3',
                    title: 'Langkah 3 · Membongkar Kunci Privat Asli Seketika',
                    spokenText: nonceReuseDemo.matched
                      ? `Begitu nilai k ketemu, rumus aljabar langsung menemukan kunci privat asli sebesar ${nonceReuseDemo.actualPrivBigInt.toString(10)}. Itulah sebabnya Bitcoin Core mewajibkan nonce deterministik RFC 6979 dan BIP 340.`
                      : 'Masukkan dua teks transaksi yang berbeda untuk menyaksikan pembongkaran kunci privat secara matematis.',
                  },
                ]
              : [
                  {
                    id: 'm6-sc-ecdsa',
                    title: 'Langkah 1 · Penandatanganan ECDSA dengan RFC 6979 & Low-S',
                    spokenText: ecdsaResult?.valid
                      ? `Di sisi kiri, ECDSA membangkitkan nonce deterministik lewat RFC 6979, memastikan nilai s di paruh bawah kurva Low-S, lalu membungkusnya memakai format DER menjadi ${ecdsaResult.derByteLengthWithSighash} byte.`
                      : 'Masukkan kunci privat hex valid agar ECDSA dapat dihitung.',
                  },
                  {
                    id: 'm6-sc-schnorr',
                    title: 'Langkah 2 · Penandatanganan Schnorr BIP 340 (64 Byte)',
                    spokenText: schnorrResult?.valid
                      ? `Di sisi kanan, Schnorr memakai kunci publik 32-byte berkoordinat y genap dan persamaan penjumlahan linear tanpa pembagian invers, menghasilkan tepat 64 byte tanda tangan tanpa pembungkus DER.`
                      : 'Schnorr BIP 340 menyederhanakan tanda tangan menjadi 64 byte tetap.',
                  },
                  {
                    id: 'm6-sc-verify',
                    title: 'Langkah 3 · Verifikasi Matematis Terhadap Perubahan Pesan',
                    spokenText: tamperMsg
                      ? 'Karena Anda mencentang simulasi perubahan 1 bit pesan, baik verifikator ECDSA maupun Schnorr langsung MENOLAK tanda tangan karena titik kurvanya tidak cocok.'
                      : 'Kedua tanda tangan saat ini terverifikasi SAH terhadap digest pesan yang sama, dan Schnorr menghemat beberapa byte dibanding DER ECDSA.',
                  },
                ]
          }
          bitcoinComparison="Matematika kurva 256-bit di modul ini adalah replika edukasi: RFC 6979 (dengan bits2octets yang benar), normalisasi Low-S, penyusunan ASN.1 DER, BIP 340 Schnorr, serta kalkulasi sighash legacy/BIP 143/BIP 341. Implementasi ini diuji cocok dengan vektor uji resmi BIP 340 dalam suite test repo, tetapi ditulis dengan BigInt JavaScript yang tidak constant-time — bukan libsecp256k1 dan bukan untuk kunci privat asli."
        />

        {/* Tab Selector */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-slate-800 pb-4 sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => setActiveTab('sign-compare')}
            className={`rounded-lg border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'sign-compare'
                ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            1. Tanda Tangan ECDSA vs Schnorr (BIP 340)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sighash')}
            className={`rounded-lg border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'sighash'
                ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            2. Kalkulator Flag Sighash (BIP 143 &amp; TapSighash)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('nonce-reuse')}
            className={`rounded-lg border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'nonce-reuse'
                ? 'border-red-700 bg-red-700 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            3. Eksperimen Bahaya Nonce Reuse (Curi Kunci Privat)
          </button>
        </div>

        {/* TAB 1: ECDSA vs SCHNORR COMPARISON */}
        {activeTab === 'sign-compare' && (
          <div className="space-y-6">
            {/* Controls Card */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-6 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="m6-privkey"
                      className="text-xs font-semibold text-slate-900 dark:text-slate-100"
                    >
                      Kunci Privat Latihan (32 Byte Hex · Rentang 1 s/d n−1)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPrivHexInput(
                            '0000000000000000000000000000000000000000000000000000000000000003'
                          );
                          setMsgMode('zero32');
                          setAuxZero(true);
                          setTamperMsg(false);
                        }}
                        className="rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/60 cursor-pointer"
                      >
                        Vektor Uji BIP 340 #0 (k=3)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrivHexInput(generatePracticePrivateKeyHex())}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>Acak</span>
                      </button>
                    </div>
                  </div>
                  <input
                    id="m6-privkey"
                    type="text"
                    value={privHexInput}
                    onChange={(e) => setPrivHexInput(e.target.value)}
                    spellCheck={false}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none"
                  />
                  {!parsedPrivBigInt && (
                    <p className="text-[11px] text-red-700 dark:text-red-400">
                      Kunci privat harus hex valid 1–64 karakter dengan nilai antara 1 dan n−1.
                    </p>
                  )}
                </div>

                <div className="min-w-0 lg:col-span-6 space-y-2">
                  <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Pesan / Digest 32-Byte yang Ditandatangani
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMsgMode('zero32');
                        setTamperMsg(false);
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        msgMode === 'zero32'
                          ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      0x00…00 (BIP 340 Vektor #0)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMsgMode('text');
                        setTamperMsg(false);
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        msgMode === 'text'
                          ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Teks (SHA-256)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMsgMode('sighash');
                        setTamperMsg(false);
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        msgMode === 'sighash'
                          ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Pakai Sighash dari Tab 2
                    </button>
                  </div>

                  {msgMode === 'text' && (
                    <input
                      type="text"
                      aria-label="Pesan transaksi kustom untuk ditandatangani" value={customTextMsg}
                      onChange={(e) => setCustomTextMsg(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none"
                      placeholder="Ketik pesan transaksi..."
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!auxZero}
                      onChange={(e) => setAuxZero(!e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-amber-700 dark:text-amber-400"
                    />
                    <span>Sertakan aux_rand32 acak pada Schnorr BIP 340</span>
                  </label>

                  <label className="inline-flex items-center gap-2 font-medium text-red-900 dark:text-red-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tamperMsg}
                      onChange={(e) => setTamperMsg(e.target.checked)}
                      className="h-4 w-4 rounded border-red-300 dark:border-red-700 text-red-700 dark:text-red-400"
                    />
                    <span>Simulasi Penyerang Ubah 1 Bit Pesan Saat Verifikasi</span>
                  </label>
                </div>

                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  Digest ({msg32Bytes.length}B): {bytesToHex(msg32Bytes).slice(0, 20)}…
                </div>
              </div>
            </div>

            {isOfficialVector0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-950 dark:text-emerald-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Cocok 100% dengan BIP 340 Test Vector #0 Resmi:</strong> Kunci privat{' '}
                  <code className="font-mono">k=3</code>, pesan nol, dan aux nol menghasilkan
                  x-only pubkey{' '}
                  <code className="font-mono">f9308a...36f9</code> serta tanda tangan{' '}
                  <code className="font-mono">e907831f...0d310536c0</code> persis seperti dokumen
                  spesifikasi resmi BIP 340.
                </span>
              </div>
            )}

            {/* Side by Side Comparison */}
            {ecdsaResult?.valid && schnorrResult?.valid && verificationCheckAfterTamper && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Left: ECDSA */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        Legacy &amp; SegWit v0
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        ECDSA (RFC 6979 + Low-S + DER)
                      </h3>
                    </div>
                    <span className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                      {ecdsaResult.derByteLengthWithSighash} byte
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium">
                        Kunci Publik Compressed (33 byte)
                      </div>
                      <div className="mt-0.5 font-mono text-slate-900 dark:text-slate-100 break-all bg-slate-50 dark:bg-slate-950 rounded p-2 border border-slate-200 dark:border-slate-800">
                        {ecdsaResult.pubKeyCompressedHex}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400 font-medium">Nonce Deterministik k</div>
                        <div className="mt-0.5 font-mono text-slate-800 dark:text-slate-200 break-all bg-slate-50 dark:bg-slate-950 rounded p-2 border border-slate-200 dark:border-slate-800">
                          {ecdsaResult.nonceKHex.slice(0, 24)}…
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400 font-medium">
                          Normalisasi Low-S — penanda tangan selalu memilih s ≤ n/2
                        </div>
                        <div className="mt-0.5 font-mono text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 rounded p-2 border border-slate-200 dark:border-slate-800">
                          {ecdsaResult.wasLowSNormApplied
                            ? 'Diubah menjadi n − s (signer selalu low-S)'
                            : 'Sudah Low-S (s <= n/2)'}
                          <span className="block mt-1 font-sans text-[11px] text-slate-500 dark:text-slate-400 break-words">
                            Kedua bentuk (r,s) dan (r,n−s) sah secara matematis; BIP 146 mewajibkan low-S sebagai aturan konsensus untuk witness SegWit v0, sedangkan high-S pada input legacy tetap valid konsensus tetapi non-standard di relay (kebijakan mempool).
                          </span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium">
                        Komponen r (R.x mod n) &amp; s_low
                      </div>
                      <div className="mt-1 space-y-1 font-mono text-[11px] bg-slate-50 dark:bg-slate-950 rounded p-2.5 border border-slate-200 dark:border-slate-800 break-all">
                        <div>
                          <span className="text-amber-800 dark:text-amber-300 font-semibold">r =</span> {ecdsaResult.rHex}
                        </div>
                        <div>
                          <span className="text-sky-800 dark:text-sky-300 font-semibold">s =</span>{' '}
                          {ecdsaResult.sLowHex}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium">
                        Output Wire Format: ASN.1 DER + Sighash Byte (
                        {ecdsaResult.derByteLengthWithSighash} B)
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-900 dark:text-slate-100 bg-slate-900/5 rounded p-2.5 border border-slate-200 dark:border-slate-800 break-all">
                        {ecdsaResult.derWithSighashHex}
                      </div>
                    </div>

                    <div
                      className={`flex items-center gap-2 rounded-lg border p-3 font-semibold ${
                        verificationCheckAfterTamper.ecdsaOk
                          ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                          : 'border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 text-red-900 dark:text-red-200'
                      }`}
                    >
                      {verificationCheckAfterTamper.ecdsaOk ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <span>Verifikasi ECDSA SAH (R&apos;.x mod n == r)</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 text-red-700 dark:text-red-400 shrink-0" />
                          <span>
                            Verifikasi ECDSA DITOLAK! Hash pesan telah diubah sehingga R&apos;.x != r.
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Schnorr BIP 340 */}
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/15 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-amber-200 dark:border-amber-800/70 pb-3">
                    <div>
                      <div className="text-xs font-mono text-amber-800 dark:text-amber-300">Taproot v1 (BIP 340)</div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        Schnorr (64 Byte Tanpa DER)
                      </h3>
                    </div>
                    <span className="rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-2.5 py-1 font-mono text-xs font-bold text-amber-900 dark:text-amber-200">
                      64 byte tetap
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium">
                        x-only PubKey P.x (32 byte · y dipaksa genap)
                      </div>
                      <div className="mt-0.5 font-mono text-slate-900 dark:text-slate-100 break-all bg-white dark:bg-slate-900 rounded p-2 border border-slate-200 dark:border-slate-800">
                        {schnorrResult.xOnlyPubKeyHex}
                        {schnorrResult.wasPrivNegatedForEvenY && (
                          <div className="mt-1 text-[10px] text-amber-800 dark:text-amber-300">
                            Catatan: koordinat y(P) ganjil, sehingga kunci privat d dinegasi
                            menjadi n − d sebelum tanda tangan.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400 font-medium">
                          Nonce R.x (y(R) genap)
                        </div>
                        <div className="mt-0.5 font-mono text-slate-800 dark:text-slate-200 break-all bg-white dark:bg-slate-900 rounded p-2 border border-slate-200 dark:border-slate-800">
                          {schnorrResult.rPointXHex.slice(0, 24)}…
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400 font-medium">
                          Challenge e (BIP0340/challenge)
                        </div>
                        <div className="mt-0.5 font-mono text-slate-800 dark:text-slate-200 break-all bg-white dark:bg-slate-900 rounded p-2 border border-slate-200 dark:border-slate-800">
                          {schnorrResult.challengeEHex.slice(0, 24)}…
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium">
                        Komponen R.x (32B) &amp; s = k + e·d (32B)
                      </div>
                      <div className="mt-1 space-y-1 font-mono text-[11px] bg-white dark:bg-slate-900 rounded p-2.5 border border-slate-200 dark:border-slate-800 break-all">
                        <div>
                          <span className="text-amber-800 dark:text-amber-300 font-semibold">R.x =</span>{' '}
                          {schnorrResult.rPointXHex}
                        </div>
                        <div>
                          <span className="text-sky-800 dark:text-sky-300 font-semibold">s =</span>{' '}
                          {schnorrResult.sHex}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium">
                        Output Wire Format: 64 Byte Langsung (Hemat{' '}
                        {ecdsaResult.derByteLengthWithSighash - 64} byte dari ECDSA!)
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-900 dark:text-slate-100 bg-amber-50 dark:bg-amber-950/35 rounded p-2.5 border border-amber-200 dark:border-amber-800/70 break-all">
                        {schnorrResult.signature64Hex}
                      </div>
                    </div>

                    <div
                      className={`flex items-center gap-2 rounded-lg border p-3 font-semibold ${
                        verificationCheckAfterTamper.schnorrOk
                          ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                          : 'border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 text-red-900 dark:text-red-200'
                      }`}
                    >
                      {verificationCheckAfterTamper.schnorrOk ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <span>Verifikasi Schnorr SAH (s·G == R + e·P)</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 text-red-700 dark:text-red-400 shrink-0" />
                          <span>
                            Verifikasi Schnorr DITOLAK! Titik s·G − e·P tidak sama dengan R.
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SIGHASH CALCULATOR */}
        {activeTab === 'sighash' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-5 space-y-2">
                  <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Skema Sighash Protokol
                  </span>
                  <div className="flex flex-col min-w-0 gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setScheme('bip341')}
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                        scheme === 'bip341'
                          ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Taproot (BIP 341)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScheme('bip143');
                        if (baseFlag === 'DEFAULT') setBaseFlag('ALL');
                      }}
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                        scheme === 'bip143'
                          ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      SegWit v0 (BIP 143)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScheme('legacy');
                        if (baseFlag === 'DEFAULT') setBaseFlag('ALL');
                      }}
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer min-w-0 ${
                        scheme === 'legacy'
                          ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Legacy (pra-SegWit)
                    </button>
                  </div>
                </div>

                <div className="min-w-0 lg:col-span-7 space-y-2">
                  <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Pilih Flag Sighash (Mengatur Komponen yang Dikunci)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(['DEFAULT', 'ALL', 'NONE', 'SINGLE'] as SighashBaseFlag[]).map((flag) => {
                      if (flag === 'DEFAULT' && scheme !== 'bip341') return null;
                      const active = baseFlag === flag;
                      return (
                        <button
                          key={flag}
                          type="button"
                          onClick={() => {
                            setBaseFlag(flag);
                            if (flag === 'DEFAULT') setAnyoneCanPay(false);
                          }}
                          className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold cursor-pointer ${
                            active
                              ? 'border-amber-700 bg-amber-700 text-white'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {flag === 'DEFAULT' ? 'DEFAULT (0x00)' : `SIGHASH_${flag}`}
                        </button>
                      );
                    })}

                    <label
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs ${
                        baseFlag === 'DEFAULT'
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={baseFlag === 'DEFAULT'}
                        checked={baseFlag !== 'DEFAULT' && anyoneCanPay}
                        onChange={(e) => setAnyoneCanPay(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-700 text-amber-700 dark:text-amber-400"
                      />
                      <span>+ ANYONECANPAY (0x80)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Editable Tx Values to watch Sighash change or stay invariant! */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300" htmlFor="m6-output-0">
                    Output #0 Penerima (satoshi)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    id="m6-output-0" value={out1Amount}
                    onChange={(e) => setOut1Amount(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300" htmlFor="m6-output-1">
                    Output #1 Kembalian (satoshi)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    id="m6-output-1" value={out2Amount}
                    onChange={(e) => setOut2Amount(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                  <span className="mt-0.5 block text-[10px] text-slate-500 dark:text-slate-400">
                    Coba ubah saat mode SINGLE atau NONE: lihat apakah digest sighash ikut berubah!
                  </span>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300" htmlFor="m6-locktime">
                    nLockTime Transaksi
                  </label>
                  <input
                    type="number"
                    min={0}
                    id="m6-locktime" value={txLocktime}
                    onChange={(e) => setTxLocktime(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* Sighash Field Breakdown & Result */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7 space-y-2.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Struktur Komitmen Preimage ({sighashResult.preimageByteLength} byte total)
                </div>
                {sighashResult.fields.map((f) => (
                  <div
                    key={f.name}
                    className={`rounded-xl border p-3.5 text-xs ${
                      f.committed
                        ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/30'
                        : 'border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                        {f.committed ? (
                          <Lock className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                        )}
                        <span className="font-mono">{f.name}</span>
                      </div>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          f.committed ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        {f.committed ? `TERKUNCI (${f.byteCount} B)` : 'TIDAK DIKUNCI'}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{f.note}</p>
                    <div className="mt-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400 break-all">
                      {f.hex.length > 96 ? `${f.hex.slice(0, 64)}…${f.hex.slice(-24)}` : f.hex}
                    </div>
                  </div>
                ))}
              </div>

              <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-300">
                    {sighashResult.sighashLabel} (0x
                    {sighashResult.sighashTypeByte.toString(16).padStart(2, '0')})
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Hasil Digest Sighash 32-Byte
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {scheme === 'bip341'
                      ? 'Dihitung dengan tagged hash "TapSighash" atas seluruh preimage BIP 341.'
                      : scheme === 'legacy'
                        ? 'Dihitung dengan double-SHA256 atas serialisasi transaksi legacy (scriptSig hanya diisi pada input yang sedang ditandatangani).'
                        : 'Dihitung dengan double-SHA256 (CHash256) atas preimage BIP 143.'}
                  </p>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 p-3.5 font-mono text-xs text-amber-200 break-all">
                    {sighashResult.sighashHex}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMsgMode('sighash');
                    setTamperMsg(false);
                    setActiveTab('sign-compare');
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  <span>Tandatangani Sighash Ini di Tab ECDSA &amp; Schnorr</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: NONCE REUSE ATTACK DEMO */}
        {activeTab === 'nonce-reuse' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50/50 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-bold text-red-950 dark:text-red-100">
                    Simulasi Nyata: Bagaimana Angka Nonce k yang Dipakai Ulang Membocorkan Kunci
                    Privat
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-red-900 dark:text-red-200">
                    Jika sebuah dompet rusak gagal membuat nonce unik (tidak memakai RFC 6979) dan
                    memakai nilai <code className="font-mono font-bold">k</code> yang sama persis
                    untuk dua transaksi berbeda, kedua tanda tangan memiliki nilai{' '}
                    <code className="font-mono font-bold">r</code> identik. Siapa pun di internet
                    bisa mengurangkan dua tanda tangan tersebut untuk menghitung kunci privat asli.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200" htmlFor="m6-demo-priv">
                    Kunci Privat Rahasia Korban (Angka)
                  </label>
                  <input
                    type="text"
                    id="m6-demo-priv" value={demoPrivNum}
                    onChange={(e) => setDemoPrivNum(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-red-900 dark:text-red-200" htmlFor="m6-demo-nonce">
                    Nonce k yang Dipakai Dua Kali
                  </label>
                  <input
                    type="text"
                    id="m6-demo-nonce" value={demoNonceK}
                    onChange={(e) => setDemoNonceK(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs text-red-950 dark:text-red-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200" htmlFor="m6-reuse-msg1">
                    Transaksi #1 (z1)
                  </label>
                  <input
                    type="text"
                    id="m6-reuse-msg1" value={reuseMsg1}
                    onChange={(e) => setReuseMsg1(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200" htmlFor="m6-reuse-msg2">
                    Transaksi #2 (z2)
                  </label>
                  <input
                    type="text"
                    id="m6-reuse-msg2" value={reuseMsg2}
                    onChange={(e) => setReuseMsg2(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
                <div className="font-semibold text-slate-900 dark:text-slate-100">Tanda Tangan #1 (Publik di Blok)</div>
                <div className="font-mono text-[11px] break-all text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-red-700 dark:text-red-400 font-bold">r1 =</span>{' '}
                    {nonceReuseDemo.sig1.rHex}
                  </div>
                  <div className="mt-1">
                    <span className="text-slate-600 dark:text-slate-400 font-semibold">s1 =</span>{' '}
                    {nonceReuseDemo.sig1.sRawHex}
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
                <div className="font-semibold text-slate-900 dark:text-slate-100">Tanda Tangan #2 (Publik di Blok)</div>
                <div className="font-mono text-[11px] break-all text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-red-700 dark:text-red-400 font-bold">r2 =</span>{' '}
                    {nonceReuseDemo.sig2.rHex}
                  </div>
                  <div className="mt-1">
                    <span className="text-slate-600 dark:text-slate-400 font-semibold">s2 =</span>{' '}
                    {nonceReuseDemo.sig2.sRawHex}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>
                  Perhatikan nilai <code className="font-mono font-bold text-red-700 dark:text-red-400">r1 == r2</code>{' '}
                  karena titik <code className="font-mono">R = k·G</code> sama persis!
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowRecovered((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {showRecovered ? 'Sembunyikan Hasil Pembongkaran' : 'Hitung & Bongkar Kunci Privat'}
                </span>
              </button>
            </div>

            {showRecovered && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-red-300 dark:border-red-700 bg-slate-900 dark:bg-slate-950 p-5 text-xs text-slate-100 space-y-3"
              >
                <div className="font-mono text-amber-300 font-semibold">
                  Rumus Aljabar Penyerang (tanpa brute-force):
                </div>
                <div className="break-all font-mono text-xs text-slate-300">
                  1) k = (z1 − z2) · (s1 − s2)⁻¹ mod n &rarr;{' '}
                  <span className="text-emerald-300">
                    {nonceReuseDemo.recovered.ok ? nonceReuseDemo.recovered.recoveredKHex : '-'}
                  </span>
                  <br />
                  2) d = (s1 · k − z1) · r⁻¹ mod n &rarr;{' '}
                  <span className="text-red-300 font-bold">
                    {nonceReuseDemo.recovered.ok
                      ? nonceReuseDemo.recovered.recoveredPrivKeyHex
                      : nonceReuseDemo.recovered.error}
                  </span>
                </div>
                {nonceReuseDemo.matched && (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-emerald-200">
                    Kunci privat berhasil direkonstruksi 100% cocok dengan kunci asli korban (
                    <code className="font-mono">
                      d = {nonceReuseDemo.actualPrivBigInt.toString(10)}
                    </code>
                    ). Inilah alasan mutlak Bitcoin memakai <strong>RFC 6979</strong> (ECDSA) dan{' '}
                    <strong>BIP 340</strong> (Schnorr).
                  </div>
                )}
              </motion.div>
            )}
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
          <a
            href="#kalkulator"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-4 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 transition hover:bg-amber-100 dark:hover:bg-amber-950/60"
          >
            Buka lembar hitung: preimage, sighash, dan verifikasi tanda tangan →
          </a>
        </div>
      </div>
    </section>
  );
}
