import { bytesToHex, hash160, hexToBytes, sha256, sha256d, utf8ToBytes } from './hash';
import {
  bigIntToHex32,
  ECPoint,
  pointAdd,
  pointDouble,
  SECP256K1_G,
  SECP256K1_N,
  SECP256K1_P,
  secp256k1DecompressY,
} from './secp256k1';

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32_CONST = 1;
const BECH32M_CONST = 0x2bc830a3;

export interface Base58CheckDetails {
  address: string;
  versionByteHex: string;
  payloadHex: string;
  checksumHex: string;
  leadingZeroCount: number;
}

export function encodeBase58(bytes: Uint8Array): string {
  let num = 0n;
  for (const b of bytes) {
    num = (num << 8n) | BigInt(b);
  }

  let encoded = '';
  while (num > 0n) {
    const rem = Number(num % 58n);
    num /= 58n;
    encoded = BASE58_ALPHABET[rem] + encoded;
  }

  for (const b of bytes) {
    if (b === 0) encoded = '1' + encoded;
    else break;
  }
  return encoded;
}

export function encodeBase58Check(versionByte: number, payload: Uint8Array): Base58CheckDetails {
  const versioned = new Uint8Array(1 + payload.length);
  versioned[0] = versionByte & 0xff;
  versioned.set(payload, 1);

  const hash = sha256d(versioned).secondPass.digestBytes;
  const checksum = hash.slice(0, 4);

  const full = new Uint8Array(versioned.length + 4);
  full.set(versioned, 0);
  full.set(checksum, versioned.length);

  let leadingZeroCount = 0;
  for (const b of full) {
    if (b === 0) leadingZeroCount++;
    else break;
  }

  return {
    address: encodeBase58(full),
    versionByteHex: (versionByte & 0xff).toString(16).padStart(2, '0'),
    payloadHex: bytesToHex(payload),
    checksumHex: bytesToHex(checksum),
    leadingZeroCount,
  };
}

export function decodeBase58Check(address: string): {
  valid: boolean;
  versionByte?: number;
  payloadHex?: string;
  error?: string;
} {
  if (!address.length) return { valid: false, error: 'Alamat kosong.' };

  let num = 0n;
  for (const ch of address) {
    const idx = BASE58_ALPHABET.indexOf(ch);
    if (idx === -1) {
      return {
        valid: false,
        error: `Karakter '${ch}' tidak ada dalam alfabet Base58 (0, O, I, l dilarang).`,
      };
    }
    num = num * 58n + BigInt(idx);
  }

  const hex = num === 0n ? '' : num.toString(16);
  const paddedHex = hex.length % 2 === 1 ? '0' + hex : hex;
  const decodedBytes = hexToBytes(paddedHex).bytes ?? new Uint8Array(0);

  let leadingOnes = 0;
  for (const ch of address) {
    if (ch === '1') leadingOnes++;
    else break;
  }

  const full = new Uint8Array(leadingOnes + decodedBytes.length);
  full.set(decodedBytes, leadingOnes);

  if (full.length < 5) {
    return { valid: false, error: 'Panjang data Base58Check terlalu pendek.' };
  }

  const body = full.slice(0, full.length - 4);
  const checksum = full.slice(full.length - 4);
  const expected = sha256d(body).secondPass.digestBytes.slice(0, 4);

  for (let i = 0; i < 4; i++) {
    if (checksum[i] !== expected[i]) {
      return {
        valid: false,
        error: `Checksum tidak cocok! (Tertulis ${bytesToHex(checksum)}, seharusnya ${bytesToHex(expected)})`,
      };
    }
  }

  return {
    valid: true,
    versionByte: body[0],
    payloadHex: bytesToHex(body.slice(1)),
  };
}

// Bech32 / Bech32m (BIP 173 & BIP 350)
function bech32Polymod(values: number[]): number {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const b = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      if ((b >> i) & 1) {
        chk ^= GEN[i];
      }
    }
  }
  return chk >>> 0;
}

function bech32HrpExpand(hrp: string): number[] {
  const ret: number[] = [];
  for (let i = 0; i < hrp.length; i++) {
    ret.push(hrp.charCodeAt(i) >> 5);
  }
  ret.push(0);
  for (let i = 0; i < hrp.length; i++) {
    ret.push(hrp.charCodeAt(i) & 31);
  }
  return ret;
}

export function convertBits(
  data: Uint8Array | number[],
  fromBits: number,
  toBits: number,
  pad: boolean
): number[] | null {
  let acc = 0;
  let bits = 0;
  const ret: number[] = [];
  const maxv = (1 << toBits) - 1;
  for (const value of data) {
    if (value < 0 || value >> fromBits !== 0) return null;
    acc = (acc << fromBits) | value;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      ret.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) {
      ret.push((acc << (toBits - bits)) & maxv);
    }
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxv) !== 0) {
    return null;
  }
  return ret;
}

export interface Bech32Details {
  address: string;
  hrp: string;
  witnessVersion: number;
  encoding: 'bech32' | 'bech32m';
  fiveBitWordsCount: number;
  checksumChars: string;
  programHex: string;
}

export function encodeSegwitAddress(
  hrp: string,
  witnessVersion: number,
  program: Uint8Array
): Bech32Details {
  const encoding: 'bech32' | 'bech32m' = witnessVersion === 0 ? 'bech32' : 'bech32m';
  const words = convertBits(program, 8, 5, true) ?? [];
  const data = [witnessVersion, ...words];

  const encConst = encoding === 'bech32' ? BECH32_CONST : BECH32M_CONST;
  const polymod = bech32Polymod([...bech32HrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ encConst;
  const checksumWords: number[] = [];
  for (let p = 0; p < 6; p++) {
    checksumWords.push((polymod >> (5 * (5 - p))) & 31);
  }

  const combined = [...data, ...checksumWords];
  const encodedChars = combined.map((d) => BECH32_CHARSET[d]).join('');
  return {
    address: `${hrp}1${encodedChars}`,
    hrp,
    witnessVersion,
    encoding,
    fiveBitWordsCount: words.length,
    checksumChars: checksumWords.map((d) => BECH32_CHARSET[d]).join(''),
    programHex: bytesToHex(program),
  };
}

export function decodeSegwitAddress(address: string): {
  valid: boolean;
  hrp?: string;
  witnessVersion?: number;
  encoding?: 'bech32' | 'bech32m';
  programHex?: string;
  error?: string;
} {
  if (address.length < 8 || address.length > 90) {
    return { valid: false, error: 'Panjang alamat Bech32 tidak valid.' };
  }
  const hasLower = address !== address.toUpperCase();
  const hasUpper = address !== address.toLowerCase();
  if (hasLower && hasUpper) {
    return { valid: false, error: 'Alamat Bech32 tidak boleh mencampur huruf besar dan kecil.' };
  }
  const lower = address.toLowerCase();
  const sep = lower.lastIndexOf('1');
  if (sep < 1 || sep + 7 > lower.length) {
    return { valid: false, error: 'Pemisah "1" tidak ditemukan pada posisi yang valid.' };
  }
  const hrp = lower.slice(0, sep);
  const dataPart = lower.slice(sep + 1);
  const dataVals: number[] = [];
  for (const ch of dataPart) {
    const idx = BECH32_CHARSET.indexOf(ch);
    if (idx === -1) {
      return { valid: false, error: `Karakter '${ch}' bukan bagian dari alfabet Bech32.` };
    }
    dataVals.push(idx);
  }

  const modVal = bech32Polymod([...bech32HrpExpand(hrp), ...dataVals]);
  let encoding: 'bech32' | 'bech32m' | null = null;
  if (modVal === BECH32_CONST) encoding = 'bech32';
  else if (modVal === BECH32M_CONST) encoding = 'bech32m';

  if (!encoding) {
    return {
      valid: false,
      error: 'Checksum Bech32/Bech32m gagal! Ada karakter yang salah ketik atau tertukar.',
    };
  }

  const version = dataVals[0];
  if (version === 0 && encoding !== 'bech32') {
    return { valid: false, error: 'Witness v0 wajib memakai standar Bech32 (bukan Bech32m).' };
  }
  if (version > 0 && encoding !== 'bech32m') {
    return { valid: false, error: 'Witness v1 (Taproot) wajib memakai standar Bech32m.' };
  }

  const programBytes = convertBits(dataVals.slice(1, -6), 5, 8, false);
  if (!programBytes) {
    return { valid: false, error: 'Konversi bit program witness tidak valid.' };
  }

  return {
    valid: true,
    hrp,
    witnessVersion: version,
    encoding,
    programHex: bytesToHex(new Uint8Array(programBytes)),
  };
}

// BIP 340 / 341 Tagged Hash & Taproot Key-Path Tweaking
export function taggedHash(tag: string, msg: Uint8Array): Uint8Array {
  const tagHash = sha256(utf8ToBytes(tag));
  const combined = new Uint8Array(64 + msg.length);
  combined.set(tagHash, 0);
  combined.set(tagHash, 32);
  combined.set(msg, 64);
  return sha256(combined);
}

function scalarMultAnyPoint(k: bigint, base: ECPoint): ECPoint | null {
  const bin = k.toString(2);
  let res: ECPoint | null = null;
  for (let i = 0; i < bin.length; i++) {
    res = pointDouble(res, SECP256K1_P);
    if (bin[i] === '1') {
      res = pointAdd(res, base, SECP256K1_P);
    }
  }
  return res;
}

export interface TaprootTweakResult {
  valid: boolean;
  internalPubkeyXOnlyHex: string;
  tweakHex: string;
  tweakedPubkeyXOnlyHex: string;
  error?: string;
}

export function taprootKeyPathTweak(xOnlyHex: string): TaprootTweakResult {
  const clean = xOnlyHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(clean)) {
    return {
      valid: false,
      internalPubkeyXOnlyHex: clean,
      tweakHex: '',
      tweakedPubkeyXOnlyHex: '',
      error: 'Internal x-only pubkey harus tepat 64 karakter hex (32 byte).',
    };
  }

  // Lift x to curve point with even Y (BIP 340/341)
  const decomp = secp256k1DecompressY(clean, false);
  if (!decomp.valid) {
    return {
      valid: false,
      internalPubkeyXOnlyHex: clean,
      tweakHex: '',
      tweakedPubkeyXOnlyHex: '',
      error: 'Koordinat x tidak berada di atas kurva secp256k1.',
    };
  }

  const P: ECPoint = {
    x: BigInt('0x' + clean),
    y: BigInt('0x' + decomp.yHex),
  };

  const xBytes = hexToBytes(clean).bytes!;
  const tweakBytes = taggedHash('TapTweak', xBytes);
  const tweakHex = bytesToHex(tweakBytes);
  const t = BigInt('0x' + tweakHex);

  if (t >= SECP256K1_N) {
    return {
      valid: false,
      internalPubkeyXOnlyHex: clean,
      tweakHex,
      tweakedPubkeyXOnlyHex: '',
      error: 'Nilai tweak melebihi batas kurva n.',
    };
  }

  const tG = scalarMultAnyPoint(t, SECP256K1_G);
  const Q = pointAdd(P, tG, SECP256K1_P);
  if (!Q) {
    return {
      valid: false,
      internalPubkeyXOnlyHex: clean,
      tweakHex,
      tweakedPubkeyXOnlyHex: '',
      error: 'Titik hasil berada di tak terhingga.',
    };
  }

  return {
    valid: true,
    internalPubkeyXOnlyHex: clean,
    tweakHex,
    tweakedPubkeyXOnlyHex: bigIntToHex32(Q.x),
  };
}

export interface FullAddressBundle {
  valid: boolean;
  error?: string;
  compressedPubkeyHex: string;
  pubkeyHash160Hex: string;
  p2pkh: Base58CheckDetails;
  p2shNestedSegwit: {
    redeemScriptHex: string;
    scriptHashHex: string;
    base58: Base58CheckDetails;
  };
  p2wpkh: Bech32Details;
  p2tr: {
    tweak: TaprootTweakResult;
    bech32m: Bech32Details;
  };
}

export function deriveAllBitcoinAddresses(
  compressedPubkeyHex: string,
  network: 'mainnet' | 'testnet'
): FullAddressBundle | { valid: false; error: string } {
  const clean = compressedPubkeyHex.replace(/\s+/g, '').toLowerCase();
  if (!/^(02|03)[0-9a-f]{64}$/.test(clean)) {
    return {
      valid: false,
      error:
        'Kunci publik terkompresi harus 66 karakter hex (33 byte) dan diawali 02 atau 03.',
    };
  }

  const xOnly = clean.slice(2);
  const yCheck = secp256k1DecompressY(xOnly, clean.startsWith('03'));
  if (!yCheck.valid) {
    return {
      valid: false,
      error: 'Kunci publik ini tidak berada pada kurva secp256k1.',
    };
  }

  const pubBytes = hexToBytes(clean).bytes!;
  const pubHash160 = hash160(pubBytes);
  const h160Bytes = pubHash160.ripemd160Bytes;
  const h160Hex = pubHash160.ripemd160Hex;

  // 1. Legacy P2PKH: version 0x00 (mainnet) / 0x6f (testnet)
  const p2pkhVersion = network === 'mainnet' ? 0x00 : 0x6f;
  const p2pkh = encodeBase58Check(p2pkhVersion, h160Bytes);

  // 2. Nested SegWit P2SH-P2WPKH: redeemScript = OP_0 (0x00) + PUSH20 (0x14) + hash160
  const redeemScriptBytes = new Uint8Array(22);
  redeemScriptBytes[0] = 0x00;
  redeemScriptBytes[1] = 0x14;
  redeemScriptBytes.set(h160Bytes, 2);
  const scriptHash160 = hash160(redeemScriptBytes);
  const p2shVersion = network === 'mainnet' ? 0x05 : 0xc4;
  const p2shBase58 = encodeBase58Check(p2shVersion, scriptHash160.ripemd160Bytes);

  // 3. Native SegWit v0 P2WPKH: hrp = bc / tb, version = 0, program = hash160
  const hrp = network === 'mainnet' ? 'bc' : 'tb';
  const p2wpkh = encodeSegwitAddress(hrp, 0, h160Bytes);

  // 4. Taproot v1 P2TR: key-path tweak of x-only internal pubkey, version = 1, Bech32m
  const tweak = taprootKeyPathTweak(xOnly);
  if (!tweak.valid) {
    return { valid: false, error: tweak.error ?? 'Gagal menghitung Taproot tweak.' };
  }
  const tweakedBytes = hexToBytes(tweak.tweakedPubkeyXOnlyHex).bytes!;
  const p2trBech32m = encodeSegwitAddress(hrp, 1, tweakedBytes);

  return {
    valid: true,
    compressedPubkeyHex: clean,
    pubkeyHash160Hex: h160Hex,
    p2pkh,
    p2shNestedSegwit: {
      redeemScriptHex: bytesToHex(redeemScriptBytes),
      scriptHashHex: scriptHash160.ripemd160Hex,
      base58: p2shBase58,
    },
    p2wpkh,
    p2tr: {
      tweak,
      bech32m: p2trBech32m,
    },
  };
}
