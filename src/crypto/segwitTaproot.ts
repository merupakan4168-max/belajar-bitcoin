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
}

function computeTapLeaf(scriptHex: string): TapLeafInfo | null {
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
  scriptsHex: string[]
): TaprootScriptPathResult {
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
  };

  if (!/^[0-9a-f]{64}$/.test(internal)) {
    return { ...base, error: 'Kunci internal x-only harus tepat 32 byte (64 karakter hex).' };
  }
  const decomp = secp256k1DecompressY(internal, false);
  if (!decomp.valid) {
    return { ...base, error: 'Koordinat x kunci internal tidak berada di atas kurva secp256k1.' };
  }
  const internalPoint: ECPoint = {
    x: BigInt('0x' + internal),
    y: BigInt('0x' + decomp.yHex),
  };

  if (scriptsHex.length === 0) {
    return { ...base, error: 'Tambahkan minimal satu script alternatif (MAST leaf).' };
  }

  const leaves: TapLeafInfo[] = [];
  for (const scriptHex of scriptsHex) {
    const leaf = computeTapLeaf(scriptHex);
    if (!leaf) return { ...base, error: 'Script tidak boleh kosong dan harus berupa hex genap.' };
    leaves.push(leaf);
  }

  // MAST: gabungkan pasangan TapLeaf dengan TapBranch yang sudah diurutkan.
  let level = leaves.map((leaf) => leaf.leafHashBytes);
  const merklePath: Uint8Array[] = [];
  const chosenIndex = 0;
  while (level.length > 1) {
    const next: Uint8Array[] = [];
    const siblingAtLevel = level[chosenIndex ^ 1] ?? level[level.length - 1];
    if (level.length % 2 === 1 && chosenIndex === level.length - 1) {
      // BIP 341: leaf ganjil terakhir dipromosikan ke level berikutnya.
      next.push(level[level.length - 1]);
    }
    for (let i = 0; i + 1 < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1];
      const sorted = bytesToHex(left) < bytesToHex(right) ? [left, right] : [right, left];
      const branch = taggedHash('TapBranch', concatBytes(...sorted));
      if (i >> 1 === chosenIndex >> 1) merklePath.push(siblingAtLevel);
      next.push(branch);
    }
    level = next;
  }

  const merkleRoot = level[0];
  const internalBytes = hexToBytes(internal).bytes!;
  const tweakBytes = taggedHash('TapTweak', concatBytes(internalBytes, merkleRoot));
  const tweakHex = bytesToHex(tweakBytes);
  const t = BigInt('0x' + tweakHex);
  if (t >= SECP256K1_N) {
    return { ...base, leaves, merkleRootHex: bytesToHex(merkleRoot), tweakHex, error: 'Nilai tweak melebihi orde kurva n.' };
  }

  const tG = scalarMultAnyPoint(t, SECP256K1_G);
  const outputPoint = pointAdd(internalPoint, tG, SECP256K1_P);
  if (!outputPoint) {
    return { ...base, leaves, merkleRootHex: bytesToHex(merkleRoot), tweakHex, error: 'Titik kunci keluaran berada di tak terhingga.' };
  }

  const outputX = bigIntToHex32(outputPoint.x);
  const parity = (outputPoint.y & 1n) === 1n ? 1 : 0;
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
  const witnessStackHex = [sig64Hex, leaves[chosenIndex].scriptHex, controlBlockHex];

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
    witnessScriptHex: leaves[chosenIndex].scriptHex,
    witnessStackHex,
    spendingPathSummary:
      leaves.length === 1
        ? 'Satu daun MAST: merkle root = TapLeaf, control block = 1 + 32 byte.'
        : `${leaves.length} daun MAST: root = TapBranch(leaf terurut), control block menyimpan 1 sibling hash (33 byte).`,
  };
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
      params.scriptsHex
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
  };
}
