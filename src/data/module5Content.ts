import { bytesToHex, sha256, utf8ToBytes } from '../crypto/hash';
import { deriveSecp256k1Key } from '../crypto/secp256k1';

export interface ScriptPreset {
  id: string;
  label: string;
  shortDesc: string;
  unlockingScript: string;
  lockingScript: string;
  defaultLocktime: number;
  defaultSequence: number;
  supportsSigToggle: boolean;
  supportsCltvControl: boolean;
  supportsMultisigDummyToggle: boolean;
  notes: string;
}

const KEY1 = deriveSecp256k1Key(1n);
const KEY2 = deriveSecp256k1Key(2n);
const KEY3 = deriveSecp256k1Key(3n);

const DEMO_SIG_1 = '30440220' + '11'.repeat(32) + '0220' + '22'.repeat(32) + '01';
const DEMO_SIG_2 = '30440220' + '33'.repeat(32) + '0220' + '44'.repeat(32) + '01';
const SATOSHI_SHA256 = bytesToHex(sha256(utf8ToBytes('satoshi')));

export const MODULE5_PRESETS: ScriptPreset[] = [
  {
    id: 'p2pkh',
    label: 'P2PKH Standar',
    shortDesc: 'Skrip klasik Pay-to-PubKey-Hash: mencocokkan HASH160 kunci publik lalu memeriksa tanda tangan.',
    unlockingScript: `${DEMO_SIG_1} ${KEY1.compressedHex}`,
    lockingScript: `OP_DUP OP_HASH160 ${KEY1.hash160CompressedHex} OP_EQUALVERIFY OP_CHECKSIG`,
    defaultLocktime: 0,
    defaultSequence: 0xfffffffd,
    supportsSigToggle: true,
    supportsCltvControl: false,
    supportsMultisigDummyToggle: false,
    notes:
      'Kunci publik yang dipakai di sini adalah hasil perkalian k=1 pada kurva secp256k1 (0279be66...) dengan HASH160 asli 751e76e8...bd6.',
  },
  {
    id: 'hash-puzzle',
    label: 'Hash Puzzle (OP_SHA256)',
    shortDesc: 'Tebakan rahasia (preimage) tanpa tanda tangan: siapa pun yang tahu teks aslinya bisa mencairkan.',
    unlockingScript: '"satoshi"',
    lockingScript: `OP_SHA256 ${SATOSHI_SHA256} OP_EQUAL`,
    defaultLocktime: 0,
    defaultSequence: 0xfffffffd,
    supportsSigToggle: false,
    supportsCltvControl: false,
    supportsMultisigDummyToggle: false,
    notes:
      'Coba ubah "satoshi" di kolom scriptSig menjadi teks lain untuk melihat OP_EQUAL menaruh 0 (FALSE) di puncak stack.',
  },
  {
    id: 'multisig-2of3',
    label: 'Multisig 2-dari-3',
    shortDesc: 'Membutuhkan 2 tanda tangan dari 3 kunci publik berbeda, plus aturan dummy OP_0 (BIP 147).',
    unlockingScript: `OP_0 ${DEMO_SIG_1} ${DEMO_SIG_2}`,
    lockingScript: `OP_2 ${KEY1.compressedHex} ${KEY2.compressedHex} ${KEY3.compressedHex} OP_3 OP_CHECKMULTISIG`,
    defaultLocktime: 0,
    defaultSequence: 0xfffffffd,
    supportsSigToggle: true,
    supportsCltvControl: false,
    supportsMultisigDummyToggle: true,
    notes:
      'OP_CHECKMULTISIG memiliki bug bersejarah sejak versi 0.1: ia menarik 1 elemen ekstra dari stack. Sejak BIP 147, elemen ekstra itu wajib OP_0.',
  },
  {
    id: 'cltv-timelock',
    label: 'Timelock (OP_CLTV)',
    shortDesc: 'Mengunci dana hingga tinggi blok ke-840.000 (Halving ke-4) sebelum dapat dibelanjakan.',
    unlockingScript: `${DEMO_SIG_1} ${KEY1.compressedHex}`,
    lockingScript: `840000 OP_CHECKLOCKTIMEVERIFY OP_DROP OP_DUP OP_HASH160 ${KEY1.hash160CompressedHex} OP_EQUALVERIFY OP_CHECKSIG`,
    defaultLocktime: 840000,
    defaultSequence: 0xfffffffd,
    supportsSigToggle: true,
    supportsCltvControl: true,
    supportsMultisigDummyToggle: false,
    notes:
      'OP_CHECKLOCKTIMEVERIFY hanya mengintip (tidak membuang) angka 840000 di stack, sehingga wajib diikuti OP_DROP sebelum melanjutkan verifikasi P2PKH.',
  },
  {
    id: 'arithmetic',
    label: 'Aritmetika & Stack',
    shortDesc: 'Contoh manipulasi stack dan operasi bilangan bulat CScriptNum: (3 + 4) == 7.',
    unlockingScript: '3 4',
    lockingScript: 'OP_ADD 7 OP_NUMEQUAL',
    defaultLocktime: 0,
    defaultSequence: 0xfffffffd,
    supportsSigToggle: false,
    supportsCltvControl: false,
    supportsMultisigDummyToggle: false,
    notes:
      'Coba ganti 4 menjadi 5 atau ubah OP_ADD menjadi OP_SUB untuk melihat pergerakan angka di atas stack.',
  },
];

export interface CodeExampleM5 {
  id: string;
  title: string;
  plainGuide: string;
  filePath: string;
  functionName: string;
  githubUrl: string;
  languageNote: string;
  originalCode: string;
  simplifiedCode: string;
  originalSummary: string;
  simplifiedSummary: string;
}

export const MODULE5_CODE_EXAMPLES: CodeExampleM5[] = [
  {
    id: 'eval-script',
    title: 'Loop Eksekusi Opcode & OP_EQUALVERIFY',
    plainGuide:
      'Penjelasan sederhana: Fungsi EvalScript membaca setiap byte instruksi satu per satu. Bila menemukan OP_DUP, ia menyalin puncak stack; bila menemukan OP_EQUALVERIFY, ia membandingkan dua data teratas dan langsung membatalkan transaksi jika tidak persis sama.',
    filePath: 'src/script/interpreter.cpp',
    functionName: 'EvalScript',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `case OP_DUP:
{
    if (stack.size() < 1)
        return set_error(serror, SCRIPT_ERR_INVALID_STACK_OPERATION);
    valtype vch = stacktop(-1);
    stack.push_back(vch);
}
break;

case OP_EQUAL:
case OP_EQUALVERIFY:
{
    if (stack.size() < 2)
        return set_error(serror, SCRIPT_ERR_INVALID_STACK_OPERATION);
    valtype& vch1 = stacktop(-2);
    valtype& vch2 = stacktop(-1);
    bool fEqual = (vch1 == vch2);
    popstack(stack);
    popstack(stack);
    stack.push_back(fEqual ? vchTrue : vchFalse);
    if (opcode == OP_EQUALVERIFY)
    {
        if (fEqual)
            popstack(stack);
        else
            return set_error(serror, SCRIPT_ERR_EQUALVERIFY);
    }
}
break;`,
    simplifiedCode: `// Versi ringkas di TypeScript (src/crypto/script.ts)
if (op === 'OP_DUP') {
  if (stack.length < 1) return fail('SCRIPT_ERR_INVALID_STACK_OPERATION');
  stack.push(copyEntry(stack[stack.length - 1]));
}

if (op === 'OP_EQUAL' || op === 'OP_EQUALVERIFY') {
  if (stack.length < 2) return fail('SCRIPT_ERR_INVALID_STACK_OPERATION');
  const b = stack.pop()!;
  const a = stack.pop()!;
  const isEqual = bytesEqual(a.bytes, b.bytes);

  if (op === 'OP_EQUAL') {
    stack.push(encodeBool(isEqual));
  } else if (!isEqual) {
    return fail('SCRIPT_ERR_EQUALVERIFY');
  }
}`,
    originalSummary:
      'Bitcoin Core memelihara vektor byte std::vector<std::vector<unsigned char>> sebagai stack dan menghentikan eksekusi seketika dengan kode galat SCRIPT_ERR_* jika kondisi *_VERIFY gagal.',
    simplifiedSummary:
      'Versi simulator merekam salinan stack sebelum dan sesudah tiap opcode agar Anda dapat menginspeksi pergeseran data langkah demi langkah.',
  },
  {
    id: 'verify-script',
    title: 'Menjalankan scriptSig lalu scriptPubKey & CLEANSTACK',
    plainGuide:
      'Penjelasan sederhana: Fungsi VerifyScript tidak menggabungkan teks mentah scriptSig dan scriptPubKey begitu saja. Ia mengeksekusi scriptSig dulu sampai selesai, mengambil stack hasilnya, lalu meneruskan stack itu untuk mengeksekusi scriptPubKey.',
    filePath: 'src/script/interpreter.cpp',
    functionName: 'VerifyScript',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `bool VerifyScript(const CScript& scriptSig,
                  const CScript& scriptPubKey,
                  const CScriptWitness* witness,
                  unsigned int flags,
                  const BaseSignatureChecker& checker,
                  ScriptError* serror)
{
    std::vector<std::vector<unsigned char>> stack, stackCopy;
    if (!EvalScript(stack, scriptSig, flags, checker, SigVersion::BASE, serror))
        return false;

    if (!EvalScript(stack, scriptPubKey, flags, checker, SigVersion::BASE, serror))
        return false;

    if (stack.empty())
        return set_error(serror, SCRIPT_ERR_EVAL_FALSE);
    if (CastToBool(stack.back()) == false)
        return set_error(serror, SCRIPT_ERR_EVAL_FALSE);

    // Aturan CLEANSTACK (SegWit / kebijakan standar)
    if ((flags & SCRIPT_VERIFY_CLEANSTACK) != 0 && stack.size() != 1)
        return set_error(serror, SCRIPT_ERR_CLEANSTACK);

    return set_success(serror);
}`,
    simplifiedCode: `// Alur dua tahap di TypeScript
// 1. Jalankan token dari scriptSig (unlocking) -> mengisi stack awal
// 2. Lanjutkan token dari scriptPubKey (locking) pada stack yang sama

if (stack.length === 0 || !stack[stack.length - 1].isTruthy) {
  return fail('SCRIPT_ERR_EVAL_FALSE');
}

if (stack.length !== 1) {
  return fail('SCRIPT_ERR_CLEANSTACK');
}

return { success: true };`,
    originalSummary:
      'Pemisahan dua panggilan EvalScript mencegah scriptSig memanipulasi alur OP_IF atau meninggalkan data sisa tersembunyi, serta mewajibkan stack akhir tepat berisi 1 item TRUE.',
    simplifiedSummary:
      'Di simulator, deretan token scriptSig (oranye) diletakkan sebelum scriptPubKey (biru), dan kondisi akhir mewajibkan stack tersisa tepat 1 elemen bernilai TRUE.',
  },
  {
    id: 'cltv-bip65',
    title: 'Pemeriksaan Kunci Waktu OP_CHECKLOCKTIMEVERIFY (BIP 65)',
    plainGuide:
      'Penjelasan sederhana: Sebelum OP_CLTV diperkenalkan lewat soft fork BIP 65, opcode 0xb1 adalah OP_NOP2 (tidak melakukan apa-apa). Agar kompatibel dengan node lama, OP_CLTV hanya mengintip puncak stack tanpa menghapusnya, sehingga skrip wajib menambah OP_DROP sesudahnya.',
    filePath: 'src/script/interpreter.cpp',
    functionName: 'OP_CHECKLOCKTIMEVERIFY (BIP 65)',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `case OP_CHECKLOCKTIMEVERIFY:
{
    if (!(flags & SCRIPT_VERIFY_CHECKLOCKTIMEVERIFY)) {
        break; // node lama menganggapnya OP_NOP2
    }
    if (stack.size() < 1)
        return set_error(serror, SCRIPT_ERR_INVALID_STACK_OPERATION);

    // Perhatikan: stacktop(-1) hanya dibaca, TIDAK di-pop!
    const CScriptNum nLockTime(stacktop(-1), fRequireMinimal, 5);
    if (nLockTime < 0)
        return set_error(serror, SCRIPT_ERR_NEGATIVE_LOCKTIME);

    if (!checker.CheckLockTime(nLockTime))
        return set_error(serror, SCRIPT_ERR_UNSATISFIED_LOCKTIME);
}
break;`,
    simplifiedCode: `// Pemeriksaan CLTV (5-byte signed integer, tanpa pop stack)
const required = decodeScriptNum(stack[stack.length - 1].bytes, 5);
if (!required.ok || required.value < 0) {
  return fail('SCRIPT_ERR_NEGATIVE_LOCKTIME');
}

// Batas 500.000.000: tinggi blok vs waktu Unix
const sameMode =
  (context.locktime < 500_000_000 && required.value < 500_000_000) ||
  (context.locktime >= 500_000_000 && required.value >= 500_000_000);

if (!sameMode || required.value > context.locktime || context.sequence === 0xffffffff) {
  return fail('SCRIPT_ERR_UNSATISFIED_LOCKTIME');
}
// Item tetap berada di stack! Wajib disusul OP_DROP di skrip.`,
    originalSummary:
      'Karena soft fork hanya boleh memperketat aturan OP_NOP tanpa mengubah efek stack node lama, OP_CLTV sengaja dilarang menghapus elemen teratas stack.',
    simplifiedSummary:
      'Anda bisa membuktikannya di simulator: hapus OP_DROP pada preset Timelock, maka CLTV tetap lolos tetapi skrip akan ditolak oleh aturan CLEANSTACK.',
  },
];

export interface QuizQuestionM5 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE5_QUIZ: QuizQuestionM5[] = [
  {
    id: 'm5-q1',
    question:
      'Mengapa bahasa pemrograman Bitcoin Script sengaja dibuat non-Turing-complete (tidak memiliki loop tak terbatas)?',
    options: [
      'Agar ukuran file dompet tetap kecil di ponsel pengguna',
      'Untuk mencegah skrip yang berjalan selamanya (infinite loop) sehingga node bisa membekukan eksekusi jaringan (serangan DoS)',
      'Karena prosesor tahun 2009 belum mendukung perulangan for atau while',
      'Agar pengguna dapat menulis skrip transaksi langsung di Microsoft Excel',
    ],
    correctIndex: 1,
    explanation:
      'Setiap node penuh di jaringan wajib menjalankan skrip semua transaksi yang masuk. Tanpa loop tak terbatas, setiap skrip dijamin selesai dalam waktu singkat yang terprediksi sehingga kebal dari serangan infinite loop (Denial-of-Service).',
  },
  {
    id: 'm5-q2',
    question:
      'Pada skrip Pay-to-PubKey-Hash (OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG), mengapa opcode OP_DUP wajib diletakkan paling awal?',
    options: [
      'Karena OP_HASH160 mengonsumsi dan mengganti elemen puncak stack (pubkey) menjadi hash 20-byte, padahal pubkey aslinya masih dibutuhkan lagi oleh OP_CHECKSIG',
      'Karena OP_DUP secara otomatis memverifikasi tanda tangan digital sebelum hash dihitung',
      'Untuk menggandakan nilai satoshi yang dikirim ke alamat penerima',
      'Karena setiap skrip Bitcoin wajib dimulai dengan OP_DUP sesuai aturan BIP 16',
    ],
    correctIndex: 0,
    explanation:
      'OP_HASH160 mengambil kunci publik teratas dari stack dan menaruh hasil hash-nya saja. Jika tidak diduplikasi dulu oleh OP_DUP, kunci publik asli akan hilang setelah OP_EQUALVERIFY, sehingga OP_CHECKSIG tidak punya kunci publik untuk memverifikasi tanda tangan.',
  },
  {
    id: 'm5-q3',
    question:
      'Mengapa skrip timelock modern memakai OP_DROP tepat setelah OP_CHECKLOCKTIMEVERIFY, dan mengapa OP_CHECKMULTISIG mewajibkan OP_0 di depannya?',
    options: [
      'OP_DROP untuk menyembunyikan nilai transaksi, sedangkan OP_0 untuk membayar fee tambahan',
      'OP_CLTV hanya mengintip puncak stack tanpa menghapusnya (aturan soft fork BIP 65) sehingga perlu dibuang oleh OP_DROP; sedangkan OP_CHECKMULTISIG punya bug off-by-one yang mengonsumsi 1 elemen ekstra sehingga BIP 147 mewajibkannya bernilai OP_0',
      'Kedua opcode tersebut hanya digunakan khusus untuk transaksi coinbase penambang',
      'OP_DROP menghapus kunci publik, dan OP_0 menandakan transaksi memakai jaringan Testnet',
    ],
    correctIndex: 1,
    explanation:
      'Kedua sifat ini adalah ciri nyata desain konsensus Bitcoin Core: OP_CLTV berasal dari OP_NOP2 sehingga tidak boleh mengubah isi stack (butuh OP_DROP agar lolos CLEANSTACK), dan OP_CHECKMULTISIG memiliki bug bersejarah yang mengambil 1 elemen tambahan (wajib OP_0 menurut BIP 147).',
  },
];
