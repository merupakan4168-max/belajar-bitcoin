import { bytesToHex, hexToBytes, sha256, utf8ToBytes } from './hash';
import { encodeSegwitAddress, taggedHash } from './address';
import {
  addressToScriptPubKey,
  parseRawTransaction,
  reverseBytes,
  writeCompactSize,
  writeUint32LE,
  writeUint64LE,
} from './tx';
import {
  pointAdd,
  pointDouble,
  secp256k1DecompressY,
  SECP256K1_G,
  SECP256K1_N,
  SECP256K1_P,
  bigIntToHex32,
  type ECPoint,
} from './secp256k1';

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function scalarMultAnyPoint(k: bigint, base: ECPoint): ECPoint | null {
  let result: ECPoint | null = null;
  for (const bit of k.toString(2)) {
    result = pointDouble(result, SECP256K1_P);
    if (bit === '1') result = pointAdd(result, base, SECP256K1_P);
  }
  return result;
}

export interface TapLeafInfo {
  scriptHex: string;
  leafHashHex: string;
  leafHashBytes: Uint8Array;
}

export interface TaprootScriptPathResult {
  valid: boolean;
  error?: string;
  internalPubkeyXOnlyHex: string;
  leaves: TapLeafInfo[];
  merkleRootHex: string;
  tweakHex: string;
  tweakedPubkeyXOnlyHex: string;
  outputKeyParity: 0 | 1;
  paymentAddress: string;
  outputScriptHex: string;
  controlBlockHex: string;
  controlBlockItems: Array<{ label: string; hex: string; byteLength: number }>;
  witnessScriptHex: string;
  witnessStackHex: string[];
  spendingPathSummary: string;
  chosenLeafIndex: number;
  // Item tanda tangan pada witnessStackHex adalah contoh buatan (hash dari
  // string demo), BUKAN Schnorr BIP 340 yang valid atas pesan apa pun.
  witnessSignatureIsDemo: true;
}

export function computeTapLeaf(scriptHex: string): TapLeafInfo | null {
  const script = hexToBytes(scriptHex).bytes;
  if (!script || script.length === 0) return null;
  const preimage = concatBytes(
    new Uint8Array([0xc0]),
    writeCompactSize(script.length),
    script
  );
  const leafHashBytes = taggedHash('TapLeaf', preimage);
  return {
    scriptHex: bytesToHex(script),
    leafHashHex: bytesToHex(leafHashBytes),
    leafHashBytes,
  };
}

export function computeTaprootScriptPath(
  internalPubkeyXOnlyHex: string,
  scriptsHex: string[],
  options?: { chosenLeafIndex?: number }
): TaprootScriptPathResult {
  const chosenLeafIndex = options?.chosenLeafIndex ?? 0;
  const internal = internalPubkeyXOnlyHex.trim().toLowerCase();
  const base: TaprootScriptPathResult = {
    valid: false,
    internalPubkeyXOnlyHex: internal,
    leaves: [],
    merkleRootHex: '',
    tweakHex: '',
    tweakedPubkeyXOnlyHex: '',
    outputKeyParity: 0,
    paymentAddress: '',
    outputScriptHex: '',
    controlBlockHex: '',
    controlBlockItems: [],
    witnessScriptHex: '',
    witnessStackHex: [],
    spendingPathSummary: '',
    chosenLeafIndex,
    witnessSignatureIsDemo: true,
  };

  if (!/^[0-9a-f]{64}$/.test(internal)) {
    return { ...base, error: 'Kunci internal x-only harus tepat 32 byte (64 karakter hex).' };
  }
  const decomp = secp256k1DecompressY(internal, false);
  if (!decomp.valid) {
    return { ...base, error: 'Koordinat x kunci internal tidak berada di atas kurva secp256k1.' };
  }
  if (scriptsHex.length === 0) {
    return { ...base, error: 'Tambahkan minimal satu script alternatif (MAST leaf).' };
  }
  if (
    !Number.isInteger(chosenLeafIndex) ||
    chosenLeafIndex < 0 ||
    chosenLeafIndex >= scriptsHex.length
  ) {
    return {
      ...base,
      error: `Indeks leaf yang dipilih (${chosenLeafIndex}) di luar rentang 0..${scriptsHex.length - 1}.`,
    };
  }

  const leaves: TapLeafInfo[] = [];
  for (const scriptHex of scriptsHex) {
    const leaf = computeTapLeaf(scriptHex);
    if (!leaf) return { ...base, error: 'Script tidak boleh kosong dan harus berupa hex genap.' };
    leaves.push(leaf);
  }

  // MAST: bangun pohon Taproot DINAMIS dari daftar TapLeaf aktual.
  // Mengikuti BIP 341, script tree adalah pohon biner: daftar leaf dipecah
  // rekursif di tengah (subtree kiri berdiri dari separuh pertama, subtree
  // kanan dari sisanya) dan tiap node dalam memakai TapBranch terurut.
  // Contoh 5 leaf A B C D E: root = Branch( Branch(A,B), Branch(C, Branch(D,E)) ).
  // (Bukan level-order dengan leaf ganjil dipromosikan; bentuk pohon inilah
  // yang cocok dengan vektor uji resmi BIP 341.)
  const leafHashes = leaves.map((leaf) => leaf.leafHashBytes);
  const tapBranch = (a: Uint8Array, b: Uint8Array): Uint8Array => {
    const sorted = bytesToHex(a) < bytesToHex(b) ? [a, b] : [b, a];
    return taggedHash('TapBranch', concatBytes(...sorted));
  };
  const buildRange = (lo: number, hi: number): Uint8Array => {
    if (hi - lo === 1) return leafHashes[lo];
    const mid = lo + Math.floor((hi - lo) / 2);
    return tapBranch(buildRange(lo, mid), buildRange(mid, hi));
  };
  const merkleRoot = buildRange(0, leafHashes.length);

  // Jalur Merkle untuk leaf terpilih: sibling pada tiap level rekursif.
  const merklePath: Uint8Array[] = [];
  const collectPath = (lo: number, hi: number, target: number): void => {
    if (hi - lo === 1) return;
    const mid = lo + Math.floor((hi - lo) / 2);
    if (target < mid) {
      collectPath(lo, mid, target);
      merklePath.push(buildRange(mid, hi));
    } else {
      collectPath(mid, hi, target);
      merklePath.push(buildRange(lo, mid));
    }
  };
  collectPath(0, leafHashes.length, chosenLeafIndex);

  const internalBytes = hexToBytes(internal).bytes!;
  const outKey = computeTaprootOutputKey(internal, bytesToHex(merkleRoot));
  if (!outKey.valid) {
    return {
      ...base,
      leaves,
      merkleRootHex: bytesToHex(merkleRoot),
      tweakHex: outKey.tweakHex ?? '',
      error: outKey.error ?? 'Gagal menghitung kunci keluaran Taproot.',
    };
  }
  const tweakHex = outKey.tweakHex!;
  const outputX = outKey.outputKeyXOnlyHex;
  const parity = outKey.outputKeyParity;
  const controlBytes = concatBytes(
    new Uint8Array([0xc0 | parity]),
    internalBytes,
    ...merklePath
  );
  const controlBlockHex = bytesToHex(controlBytes);
  const address = encodeSegwitAddress('bc', 1, hexToBytes(outputX).bytes!).address;

  const controlBlockItems: Array<{ label: string; hex: string; byteLength: number }> = [
    {
      label: `Byte paritas output key (0xc${parity})`,
      hex: bytesToHex(new Uint8Array([0xc0 | parity])),
      byteLength: 1,
    },
    { label: 'Internal pubkey x-only', hex: internal, byteLength: 32 },
    ...merklePath.map((p, i) => ({
      label: `Merkle path #${i + 1} (TapBranch saudara)`,
      hex: bytesToHex(p),
      byteLength: p.length,
    })),
  ];

  // Stack witness script-path: [sig, script, controlBlock] (urutan dari atas stack).
  const sig64Hex =
    bytesToHex(sha256(utf8ToBytes('bctaproot-demo-sig-half-1'))) +
    bytesToHex(sha256(utf8ToBytes('bctaproot-demo-sig-half-2')));
  const witnessStackHex = [sig64Hex, leaves[chosenLeafIndex].scriptHex, controlBlockHex];

  return {
    valid: true,
    internalPubkeyXOnlyHex: internal,
    leaves,
    merkleRootHex: bytesToHex(merkleRoot),
    tweakHex,
    tweakedPubkeyXOnlyHex: outputX,
    outputKeyParity: parity as 0 | 1,
    paymentAddress: address,
    outputScriptHex: '5120' + outputX,
    controlBlockHex,
    controlBlockItems,
    witnessScriptHex: leaves[chosenLeafIndex].scriptHex,
    witnessStackHex,
    spendingPathSummary:
      leaves.length === 1
        ? 'Satu daun MAST: merkle root = TapLeaf itu sendiri, control block = 33 byte (byte versi/paritas + internal key).'
        : `${leaves.length} daun MAST (pohon biner rekursif BIP 341: daftar dipecah di tengah); leaf #${chosenLeafIndex + 1} dipilih: control block menyimpan ${merklePath.length} sibling hash (${33 + merklePath.length * 32} byte). Alamat sama untuk leaf mana pun.`,
    chosenLeafIndex,
    witnessSignatureIsDemo: true,
  };
}

export interface TaprootOutputKeyResult {
  valid: boolean;
  error?: string;
  tweakHex: string;
  outputKeyXOnlyHex: string;
  outputKeyParity: 0 | 1;
}

// Q = P + TapTweak(P || root) * G (BIP 341). merkleRootHex null = tanpa
// script tree (key-path only): tweak hanya atas internal key x-only.
export function computeTaprootOutputKey(
  internalPubkeyXOnlyHex: string,
  merkleRootHex: string | null
): TaprootOutputKeyResult {
  const fail = (error: string, tweakHex = ''): TaprootOutputKeyResult => ({
    valid: false,
    error,
    tweakHex,
    outputKeyXOnlyHex: '',
    outputKeyParity: 0,
  });

  const internal = internalPubkeyXOnlyHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(internal)) {
    return fail('Kunci internal x-only harus tepat 32 byte (64 karakter hex).');
  }
  const decomp = secp256k1DecompressY(internal, false);
  if (!decomp.valid) {
    return fail('Koordinat x kunci internal tidak berada di atas kurva secp256k1.');
  }

  const internalBytes = hexToBytes(internal).bytes!;
  const tweakInput = merkleRootHex
    ? concatBytes(internalBytes, hexToBytes(merkleRootHex).bytes ?? new Uint8Array(0))
    : internalBytes;
  const tweakBytes = taggedHash('TapTweak', tweakInput);
  const tweakHex = bytesToHex(tweakBytes);
  const t = BigInt('0x' + tweakHex);
  if (t >= SECP256K1_N) {
    return fail('Nilai TapTweak >= orde kurva n; kombinasi kunci/root ini tidak dapat dipakai (probabilitas sangat kecil).', tweakHex);
  }

  const internalPoint: ECPoint = { x: BigInt('0x' + internal), y: BigInt('0x' + decomp.yHex) };
  const outputPoint = pointAdd(internalPoint, scalarMultAnyPoint(t, SECP256K1_G), SECP256K1_P);
  if (!outputPoint) {
    return fail('Titik kunci keluaran berada di tak terhingga.', tweakHex);
  }
  return {
    valid: true,
    tweakHex,
    outputKeyXOnlyHex: bigIntToHex32(outputPoint.x),
    outputKeyParity: ((outputPoint.y & 1n) === 1n ? 1 : 0) as 0 | 1,
  };
}

export interface TaprootControlBlockVerifyResult {
  valid: boolean;
  error?: string;
  merkleRootHex?: string;
  outputKeyParity?: 0 | 1;
  pathLength?: number;
}

// Verifikasi control block script-path terhadap kunci keluaran (BIP 341):
// lipat TapLeaf terpilih dengan sibling-sibling di control block memakai
// TapBranch terurut untuk memperoleh root, hitung ulang Q dari internal
// key di control block, lalu cocokkan x-only dan bit paritasnya.
export function verifyTaprootControlBlock(params: {
  leafHashHex: string;
  controlBlockHex: string;
  outputKeyXOnlyHex: string;
}): TaprootControlBlockVerifyResult {
  const leafHash = hexToBytes(params.leafHashHex.trim()).bytes;
  if (!leafHash || leafHash.length !== 32) {
    return { valid: false, error: 'TapLeaf hash harus tepat 32 byte.' };
  }
  const cb = hexToBytes(params.controlBlockHex.trim()).bytes;
  if (!cb) return { valid: false, error: 'Control block bukan hex yang valid.' };
  if (cb.length < 33 || (cb.length - 33) % 32 !== 0) {
    return { valid: false, error: 'Panjang control block harus 33 + 32*k byte.' };
  }
  if ((cb[0] & 0xfe) !== 0xc0) {
    return { valid: false, error: 'Byte pertama control block bukan leaf version 0xc0 (dengan bit paritas).' };
  }
  const parityBit = (cb[0] & 1) as 0 | 1;
  const internalHex = bytesToHex(cb.slice(1, 33));
  const path: Uint8Array[] = [];
  for (let i = 33; i < cb.length; i += 32) path.push(cb.slice(i, i + 32));

  let h = leafHash;
  for (const sibling of path) {
    const sorted = bytesToHex(h) < bytesToHex(sibling) ? [h, sibling] : [sibling, h];
    h = taggedHash('TapBranch', concatBytes(...sorted));
  }
  const merkleRootHex = bytesToHex(h);

  const outKey = computeTaprootOutputKey(internalHex, merkleRootHex);
  if (!outKey.valid) {
    return { valid: false, error: outKey.error, merkleRootHex, outputKeyParity: parityBit, pathLength: path.length };
  }

  const expectedX = params.outputKeyXOnlyHex.trim().toLowerCase();
  if (outKey.outputKeyXOnlyHex !== expectedX) {
    return {
      valid: false,
      error: 'Kunci keluaran hasil hitung ulang tidak cocok dengan output key yang diberikan.',
      merkleRootHex,
      outputKeyParity: outKey.outputKeyParity,
      pathLength: path.length,
    };
  }
  if (outKey.outputKeyParity !== parityBit) {
    return {
      valid: false,
      error: 'Bit paritas pada control block tidak cocok dengan paritas kunci keluaran.',
      merkleRootHex,
      outputKeyParity: outKey.outputKeyParity,
      pathLength: path.length,
    };
  }
  return { valid: true, merkleRootHex, outputKeyParity: outKey.outputKeyParity, pathLength: path.length };
}

// Annex (BIP 341): annex hadir bila item witness TERAKHIR diawali byte 0x50.
// Simulator ini sengaja TIDAK mendukung annex; spend yang dibangun selalu
// tanpa annex (spend_type key-path 0x00 / script-path 0x01 dan 0x02).
export function hasTaprootAnnex(witnessItemsHex: string[]): boolean {
  if (witnessItemsHex.length === 0) return false;
  const last = witnessItemsHex[witnessItemsHex.length - 1].trim().toLowerCase();
  return last.length >= 2 && last.slice(0, 2) === '50';
}

export type WitnessMode = 'p2tr-script' | 'p2tr-key' | 'p2wpkh' | 'legacy';

export interface ComparisonTxParams {
  mode: WitnessMode;
  txidHex: string;
  vout: number;
  inputAmountSat: bigint;
  sendSat: bigint;
  feeSat: bigint;
  recipientAddress: string;
  changeAddress: string;
  version?: number;
  locktime?: number;
  internalPubkeyXOnlyHex: string;
  scriptsHex: string[];
  chosenLeafIndex?: number;
  tamperWitness?: boolean;
}

export interface ComparisonTxResult {
  valid: boolean;
  error?: string;
  rawHex: string;
  txid: string;
  wtxid: string;
  totalBytes: number;
  baseBytes: number;
  witnessBytes: number;
  weightUnits: number;
  vBytes: number;
  isSegwit: boolean;
  witnessItems: string[];
  witnessItemSizes: number[];
  witnessStackSummary: string;
  outputScriptHex: string;
  controlBlockHex: string;
  changeSat: bigint;
  // Semua byte tanda tangan pada witness/scriptSig transaksi perbandingan
  // adalah DEMO (hash dari string tetap / pola tetap), bukan tanda tangan
  // kriptografis yang valid atas digest transaksi ini.
  demoWitness: boolean;
}

const DEMO_DER_SIG_71_HEX =
  '3044' +
  '0220' +
  '11'.repeat(32) +
  '0220' +
  '22'.repeat(32) +
  '01';

const DEMO_COMPRESSED_PUBKEY_HEX =
  '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';

function demoSchnorrSig64Hex(): string {
  return (
    bytesToHex(sha256(utf8ToBytes('taproot-demo-sig-a'))) +
    bytesToHex(sha256(utf8ToBytes('taproot-demo-sig-b')))
  );
}

export function buildComparisonTransaction(
  params: ComparisonTxParams
): ComparisonTxResult {
  const empty: ComparisonTxResult = {
    valid: false,
    error: '',
    rawHex: '',
    txid: '',
    wtxid: '',
    totalBytes: 0,
    baseBytes: 0,
    witnessBytes: 0,
    weightUnits: 0,
    vBytes: 0,
    isSegwit: false,
    witnessItems: [],
    witnessItemSizes: [],
    witnessStackSummary: '',
    outputScriptHex: '',
    controlBlockHex: '',
    changeSat: 0n,
    demoWitness: false,
  };

  const total = params.inputAmountSat;
  const needed = params.sendSat + params.feeSat;
  const changeSat = total - needed;
  if (total <= 0n || params.sendSat <= 0n || params.feeSat < 0n || changeSat < 0n) {
    return { ...empty, error: 'Jumlah kirim + fee tidak boleh melebihi nilai UTXO yang dipilih.' };
  }

  const recip = addressToScriptPubKey(params.recipientAddress);
  if (!recip.valid || !recip.script) {
    return { ...empty, error: recip.error ?? 'Alamat penerima tidak dikenali.' };
  }
  const changeScript = addressToScriptPubKey(params.changeAddress);
  if (!changeScript.valid || !changeScript.script) {
    return { ...empty, error: changeScript.error ?? 'Alamat kembalian tidak dikenali.' };
  }

  const prevHash = hexToBytes(params.txidHex).bytes;
  if (!prevHash || prevHash.length !== 32) {
    return { ...empty, error: 'TXID sumber harus tepat 32 byte (64 karakter hex).' };
  }

  const isSegwit = params.mode !== 'legacy';
  let controlBlockHex = '';
  let witnessItems: string[] = [];

  if (params.mode === 'p2tr-key' || params.mode === 'p2tr-script') {
    const scriptPath = computeTaprootScriptPath(
      params.internalPubkeyXOnlyHex,
      params.scriptsHex,
      { chosenLeafIndex: params.chosenLeafIndex ?? 0 }
    );
    if (!scriptPath.valid) {
      return { ...empty, error: scriptPath.error ?? 'Gagal menyusun alamat Taproot.' };
    }
    controlBlockHex = scriptPath.controlBlockHex;
    witnessItems =
      params.mode === 'p2tr-key'
        ? [demoSchnorrSig64Hex()]
        : [...scriptPath.witnessStackHex];
  } else if (params.mode === 'p2wpkh') {
    witnessItems = [DEMO_DER_SIG_71_HEX, DEMO_COMPRESSED_PUBKEY_HEX];
  } else {
    witnessItems = [];
  }

  if (params.tamperWitness && witnessItems.length > 0) {
    const mutated = hexToBytes(witnessItems[0]).bytes!;
    mutated[0] ^= 0x01;
    witnessItems = [bytesToHex(mutated), ...witnessItems.slice(1)];
  }

  const chunks: Uint8Array[] = [];
  chunks.push(writeUint32LE(params.version ?? 2));
  if (isSegwit) chunks.push(new Uint8Array([0x00, 0x01]));

  chunks.push(writeCompactSize(1));
  chunks.push(reverseBytes(prevHash));
  chunks.push(writeUint32LE(params.vout));

  if (params.mode === 'legacy') {
    // P2PKH scriptSig: push 71-byte DER sig + push 33-byte compressed pubkey.
    const scriptSig = concatBytes(
      new Uint8Array([DEMO_DER_SIG_71_HEX.length / 2]),
      hexToBytes(DEMO_DER_SIG_71_HEX).bytes!,
      new Uint8Array([DEMO_COMPRESSED_PUBKEY_HEX.length / 2]),
      hexToBytes(DEMO_COMPRESSED_PUBKEY_HEX).bytes!
    );
    chunks.push(writeCompactSize(scriptSig.length));
    chunks.push(scriptSig);
  } else {
    chunks.push(writeCompactSize(0));
  }
  chunks.push(writeUint32LE(0xfffffffd));

  chunks.push(writeCompactSize(2));
  for (const [value, script] of [
    [params.sendSat, recip.script],
    [changeSat, changeScript.script],
  ] as const) {
    chunks.push(writeUint64LE(value));
    chunks.push(writeCompactSize(script.length));
    chunks.push(script);
  }

  if (isSegwit) {
    chunks.push(writeCompactSize(witnessItems.length));
    for (const item of witnessItems) {
      const bytes = hexToBytes(item).bytes!;
      chunks.push(writeCompactSize(bytes.length));
      chunks.push(bytes);
    }
  }

  chunks.push(writeUint32LE(params.locktime ?? 0));
  const rawBytes = concatBytes(...chunks);
  const rawHex = bytesToHex(rawBytes);
  const parsed = parseRawTransaction(rawHex);
  if (!parsed.valid) {
    return { ...empty, error: parsed.error ?? 'Gagal mem-parsing transaksi buatan.' };
  }

  const witnessItemSizes = witnessItems.map((h) => h.length / 2);
  const witnessStackSummary =
    witnessItemSizes.length === 0
      ? 'Legacy: scriptSig 107 byte di dalam base transaction (tanpa diskon witness).'
      : `Witness ${witnessItemSizes.length} item: ${witnessItemSizes.join(' + ')} byte = ${witnessItemSizes.reduce((a, b) => a + b, 0)} byte data`;

  return {
    valid: true,
    rawHex,
    txid: parsed.txid,
    wtxid: parsed.wtxid,
    totalBytes: parsed.totalBytes,
    baseBytes: parsed.baseBytes,
    witnessBytes: parsed.witnessBytes,
    weightUnits: parsed.weightUnits,
    vBytes: parsed.vBytes,
    isSegwit: parsed.isSegwit,
    witnessItems,
    witnessItemSizes,
    witnessStackSummary,
    outputScriptHex: bytesToHex(recip.script),
    controlBlockHex,
    changeSat,
    demoWitness: true,
  };
}
