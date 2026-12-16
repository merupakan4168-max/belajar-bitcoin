// Real Bitcoin Core P2P Message Framing (24-byte header + SHA-256d 4-byte checksum),
// Version Handshake, AddrMan bucket model sederhana (New/Tried + /16 subnet diversity,
// BUKAN replika persis src/addrman.cpp), Compact Block Relay BIP 152 dengan SipHash-2-4
// yang sebenarnya untuk Short ID, dan BIP 324 v2 Transport sebagai KONSEP saja
// (tidak ada enkripsi nyata di simulator ini).
// References: src/net.cpp, src/net_processing.cpp, src/addrman.cpp, src/blockencodings.cpp,
// src/crypto/siphash.cpp (Bitcoin Core), BIP 152, BIP 155, BIP 324.

import {
  bytesToHex,
  hexToBytes,
  reverseHexBytes,
  sha256,
  sha256dFast,
  utf8ToBytes,
} from './hash';

export const MAINNET_MAGIC_HEX = 'f9beb4d9';
export const TESTNET3_MAGIC_HEX = '0b110907';
export const SIGNET_MAGIC_HEX = '0a03cf40';
export const PROTOCOL_VERSION = 70016;
export const MAX_OUTBOUND_FULL_RELAY = 8;
export const MAX_BLOCK_RELAY_ONLY = 2;
export const MAX_TOTAL_OUTBOUND = 10;
export const MAX_INBOUND_CONNECTIONS = 115; // DEFAULT_MAX_PEER_CONNECTIONS (125) - 10 outbound

export type NetworkMagicId = 'mainnet' | 'testnet3' | 'signet';

export const NETWORK_MAGICS: Record<NetworkMagicId, { label: string; magicHex: string; port: number }> = {
  mainnet: { label: 'Mainnet', magicHex: MAINNET_MAGIC_HEX, port: 8333 },
  testnet3: { label: 'Testnet3', magicHex: TESTNET3_MAGIC_HEX, port: 18333 },
  signet: { label: 'Signet', magicHex: SIGNET_MAGIC_HEX, port: 38333 },
};

export interface P2PFrameResult {
  network: NetworkMagicId;
  command: string;
  magicHex: string;
  commandHex12: string;
  payloadLengthBytes: number;
  lengthHex4Le: string;
  checksumHex4: string;
  payloadHex: string;
  fullMessageHex: string;
  totalWireBytes: number;
}

/**
 * Mirrors V1Transport::SerializeMessage in Bitcoin Core (src/net.cpp):
 * [4B Magic][12B ASCII Command zero-padded][4B uint32 LE Payload Size][4B First 4 bytes of SHA256d(payload)][Payload]
 */
export function buildP2PV1MessageFrame(
  network: NetworkMagicId,
  commandRaw: string,
  payloadText: string
): P2PFrameResult {
  const cleanCmd = commandRaw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'ping';
  const cmdBytes = new Uint8Array(12);
  const encodedCmd = utf8ToBytes(cleanCmd);
  cmdBytes.set(encodedCmd.slice(0, 12), 0);

  const payloadBytes = utf8ToBytes(payloadText);
  const lengthBytes = new Uint8Array(4);
  new DataView(lengthBytes.buffer).setUint32(0, payloadBytes.length, true);

  // Checksum = first 4 bytes of SHA256(SHA256(payload))
  const hashRes = sha256dFast(payloadBytes);
  const checksumBytes = hashRes.digestBytes.slice(0, 4);

  const magicHex = NETWORK_MAGICS[network].magicHex;
  const commandHex12 = bytesToHex(cmdBytes);
  const lengthHex4Le = bytesToHex(lengthBytes);
  const checksumHex4 = bytesToHex(checksumBytes);
  const payloadHex = bytesToHex(payloadBytes);

  return {
    network,
    command: cleanCmd,
    magicHex,
    commandHex12,
    payloadLengthBytes: payloadBytes.length,
    lengthHex4Le,
    checksumHex4,
    payloadHex,
    fullMessageHex: `${magicHex}${commandHex12}${lengthHex4Le}${checksumHex4}${payloadHex}`,
    totalWireBytes: 24 + payloadBytes.length,
  };
}

export interface AddrManBucketPlacement {
  ipAddress: string;
  subnetGroup: string;
  table: 'NEW' | 'TRIED';
  bucketIndex: number;
  slotIndex: number;
  diversityNote: string;
}

/**
 * MODEL SEDERHANA penempatan bucket AddrMan: memakai SHA-256 atas salt + tabel +
 * grup subnet /16. Ini mendemonstrasikan prinsip diversitas /16 (mitigasi
 * Eclipse Attack), tetapi BUKAN replika persis src/addrman.cpp Bitcoin Core
 * (Core memakai kunci rahasia 256-bit per node + SipHash-ish hashing dan
 * struktur bucket/slot yang jauh lebih rumit).
 */
export function computeAddrManBucket(
  ipAddress: string,
  table: 'NEW' | 'TRIED',
  nodeSecretSalt = 'btc-node-local-salt'
): AddrManBucketPlacement {
  const parts = ipAddress.trim().split('.');
  const subnetGroup =
    parts.length >= 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])
      ? `${parts[0]}.${parts[1]}.0.0/16`
      : 'other-netgroup';

  const bucketCount = table === 'NEW' ? 1024 : 256;
  const digest = sha256(utf8ToBytes(`${nodeSecretSalt}:${table}:${subnetGroup}:${ipAddress.trim()}`));
  const view = new DataView(digest.buffer);
  const bucketIndex = view.getUint32(0, true) % bucketCount;
  const slotIndex = view.getUint32(4, true) % 64;

  return {
    ipAddress: ipAddress.trim() || '0.0.0.0',
    subnetGroup,
    table,
    bucketIndex,
    slotIndex,
    diversityNote: `Model sederhana: IP dipetakan deterministik berdasarkan hash(salt+tabel+grup subnet+IP) ke bucket/slot. Berbeda dari AddrMan Bitcoin Core, model ini tidak menegakkan cap jumlah alamat per subnet /16, sehingga tidak boleh dibaca sebagai jaminan satu subnet tidak dapat membanjiri bucket.`,
  };
}


// ---------------------------------------------------------------------------
// SipHash-2-4 (Aumasson & Bernstein, 2012) — dipakai BIP 152 untuk Short ID.
// Diimplementasikan dengan BigInt 64-bit; ini replika edukasi yang mengikuti
// algoritma publiknya secara persis (teruji terhadap vektor resmi SipHash),
// bukan implementasi constant-time untuk produksi.
// ---------------------------------------------------------------------------

const UINT64_MASK = (1n << 64n) - 1n;

function rotl64(x: bigint, b: bigint): bigint {
  return ((x << b) | (x >> (64n - b))) & UINT64_MASK;
}

/** Encode a uint64 as 8 little-endian bytes. Throws on out-of-range input. */
export function encodeUint64Le(value: bigint): Uint8Array {
  if (typeof value !== 'bigint' || value < 0n || value > UINT64_MASK) {
    throw new Error('nonce harus uint64 (0 <= nonce < 2^64).');
  }
  const out = new Uint8Array(8);
  let v = value;
  for (let i = 0; i < 8; i++) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

function readUint64Le(bytes: Uint8Array, offset: number): bigint {
  let v = 0n;
  for (let i = 7; i >= 0; i--) {
    v = (v << 8n) | BigInt(bytes[offset + i]);
  }
  return v;
}

/**
 * SipHash-2-4 with explicit 64-bit keys k0/k1, following the reference
 * algorithm (https://131002.net/siphash/). `data` is hashed byte-for-byte.
 */
export function sipHash24(k0: bigint, k1: bigint, data: Uint8Array): bigint {
  const sipRound = (v: [bigint, bigint, bigint, bigint]): void => {
    v[0] = (v[0] + v[1]) & UINT64_MASK;
    v[1] = rotl64(v[1], 13n);
    v[1] ^= v[0];
    v[0] = rotl64(v[0], 32n);
    v[2] = (v[2] + v[3]) & UINT64_MASK;
    v[3] = rotl64(v[3], 16n);
    v[3] ^= v[2];
    v[0] = (v[0] + v[3]) & UINT64_MASK;
    v[3] = rotl64(v[3], 21n);
    v[3] ^= v[0];
    v[2] = (v[2] + v[1]) & UINT64_MASK;
    v[1] = rotl64(v[1], 17n);
    v[1] ^= v[2];
    v[2] = rotl64(v[2], 32n);
  };

  const v: [bigint, bigint, bigint, bigint] = [
    k0 ^ 0x736f6d6570736575n,
    k1 ^ 0x646f72616e646f6dn,
    k0 ^ 0x6c7967656e657261n,
    k1 ^ 0x7465646279746573n,
  ];

  let offset = 0;
  while (offset + 8 <= data.length) {
    const m = readUint64Le(data, offset);
    v[3] ^= m;
    sipRound(v);
    sipRound(v);
    v[0] ^= m;
    offset += 8;
  }

  let last = BigInt(data.length & 0xff) << 56n;
  for (let i = data.length - 1; i >= offset; i--) {
    last |= BigInt(data[i]) << BigInt(8 * (i - offset));
  }
  v[3] ^= last;
  sipRound(v);
  sipRound(v);
  v[0] ^= last;
  v[2] ^= 0xffn;
  sipRound(v);
  sipRound(v);
  sipRound(v);
  sipRound(v);

  return (v[0] ^ v[1] ^ v[2] ^ v[3]) & UINT64_MASK;
}

/** SipHash-2-4 with a 16-byte key (k0 = first 8 bytes LE, k1 = next 8 bytes LE). */
export function sipHash24WithKey(keyBytes: Uint8Array, data: Uint8Array): bigint {
  if (keyBytes.length !== 16) {
    throw new Error('Kunci SipHash harus tepat 16 byte.');
  }
  return sipHash24(readUint64Le(keyBytes, 0), readUint64Le(keyBytes, 8), data);
}

export interface Bip152ShortIdResult {
  valid: boolean;
  error?: string;
  /** Byte sequence sha256(header80 || nonceLE8) in hex (first 16 bytes are the SipHash key). */
  keyMaterialHex: string;
  sipHashHex16: string;
  /** Low 48 bits of the SipHash output (2 most significant bytes dropped, per BIP 152). */
  shortIdValue: bigint;
  /** The 6 wire bytes of the short ID, little-endian, as hex (12 chars). */
  shortIdHex6: string;
  /** Internal-order bytes of the input txid/wtxid that were fed into SipHash. */
  inputIdInternalHex: string;
}

function normalizeHexInput(raw: string): string {
  return raw.trim().replace(/^0x/i, '').replace(/[\s:_-]/g, '').toLowerCase();
}

/**
 * BIP 152 Short ID derivation (version 1 and 2 use the same process):
 *  1. keyMaterial = SHA-256(blockHeader80 || nonceLE8)  [single SHA-256]
 *  2. k0/k1 = first two little-endian uint64 of keyMaterial
 *  3. sip = SipHash-2-4(k0, k1, txidInternalBytes)
 *     - BIP 152 v1: input is the TXID; v2: input is the WTXID (BIP 141).
 *     `txidDisplayHex` must be the display (big-endian) hex of whichever ID
 *     the negotiated version uses; it is reversed to internal order here,
 *     matching Bitcoin Core's uint256 serialization.
 *  4. shortId = sip truncated to its low 48 bits, serialized little-endian.
 */
export function computeBip152ShortId(params: {
  headerHex: string;
  nonce: bigint;
  txidDisplayHex: string;
}): Bip152ShortIdResult {
  const fail = (error: string): Bip152ShortIdResult => ({
    valid: false,
    error,
    keyMaterialHex: '',
    sipHashHex16: '',
    shortIdValue: 0n,
    shortIdHex6: '',
    inputIdInternalHex: '',
  });

  const headerClean = normalizeHexInput(params.headerHex ?? '');
  const headerParsed = hexToBytes(headerClean);
  if (!headerParsed.bytes || headerParsed.bytes.length !== 80) {
    return fail('Header blok harus tepat 80 byte (160 karakter hex).');
  }

  const txidClean = normalizeHexInput(params.txidDisplayHex ?? '');
  if (!/^[0-9a-f]{64}$/.test(txidClean)) {
    return fail('TXID/WTXID harus tepat 32 byte (64 karakter hex tampilan).');
  }

  let nonceBytes: Uint8Array;
  try {
    nonceBytes = encodeUint64Le(params.nonce);
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Nonce tidak valid.');
  }

  const materialInput = new Uint8Array(88);
  materialInput.set(headerParsed.bytes, 0);
  materialInput.set(nonceBytes, 80);
  const keyMaterial = sha256(materialInput);
  const k0 = readUint64Le(keyMaterial, 0);
  const k1 = readUint64Le(keyMaterial, 8);

  const internalHex = reverseHexBytes(txidClean);
  const internalParsed = hexToBytes(internalHex);
  if (!internalParsed.bytes) return fail('TXID/WTXID tidak dapat diuraikan.');

  const sip = sipHash24(k0, k1, internalParsed.bytes);
  const shortIdValue = sip & ((1n << 48n) - 1n);
  const wire = new Uint8Array(6);
  let rest = shortIdValue;
  for (let i = 0; i < 6; i++) {
    wire[i] = Number(rest & 0xffn);
    rest >>= 8n;
  }

  return {
    valid: true,
    keyMaterialHex: bytesToHex(keyMaterial),
    sipHashHex16: sip.toString(16).padStart(16, '0'),
    shortIdValue,
    shortIdHex6: bytesToHex(wire),
    inputIdInternalHex: internalHex,
  };
}

/** Header blok Genesis (80 byte) — contoh deterministik untuk demo Short ID. */
export const GENESIS_HEADER_HEX =
  '0100000000000000000000000000000000000000000000000000000000000000000000003ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c';
/** TXID coinbase Genesis (display hex). */
export const GENESIS_COINBASE_TXID_DISPLAY_HEX =
  '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b';

export interface CompactBlockComparison {
  txCount: number;
  avgTxBytes: number;
  mempoolHitPercent: number;
  legacyFullBlockBytes: number;
  compactHeaderAndShortIdsBytes: number;
  missingTxRoundTripBytes: number;
  totalCompactBytes: number;
  bandwidthSavedBytes: number;
  bandwidthSavedPercent: number;
  shortIdExampleHex6: string;
  /** Full SipHash-2-4 output (16 hex) behind the example Short ID. */
  shortIdSipHashHex16: string;
  /** SHA-256(header||nonceLE) key material (hex) behind the example Short ID. */
  shortIdKeyMaterialHex: string;
  /** Number of transactions assumed missing (shortIds not in peer mempool). */
  missingTxCount: number;
  /** Prefilled transactions assumed in the compact bytes (coinbase = 1). */
  prefilledTxCount: number;
  /**
   * Rough expected number of random false matches: comparisons
   * (shortIdsCount x mempoolCandidatesAssumed) divided by 2^48, where
   * mempoolCandidatesAssumed = txCount (explicit modelling assumption).
   */
  estimatedRandomFalseMatches: number;
}

/**
 * Mirrors BIP 152 Compact Block Relay (cmpctblock + getblocktxn + blocktxn) vs full block relay.
 * Short TXID = 6 bytes per transaction + 80B header + 8B nonce + ~200B prefilled coinbase.
 */
export function calculateCompactBlockSavings(
  txCount: number,
  avgTxBytes: number,
  mempoolHitPercent: number,
  shortIdInput?: {
    headerHex?: string;
    nonce?: bigint;
    /** Display hex of the ID the negotiated version hashes: TXID (v1) or WTXID (v2). */
    txidDisplayHex?: string;
  }
): CompactBlockComparison {
  const safeTx = Math.max(1, Math.floor(txCount));
  const safeAvg = Math.max(120, Math.floor(avgTxBytes));
  const safeHit = Math.min(100, Math.max(0, mempoolHitPercent));

  const legacyFullBlockBytes = 80 + 3 + safeTx * safeAvg;
  const prefilledCoinbaseBytes = 210;
  const shortIdsCount = Math.max(0, safeTx - 1);
  // 80B header + 8B siphash nonce + 3B CompactSize + 6B * shortIds + prefilled coinbase
  const compactHeaderAndShortIdsBytes = 80 + 8 + 3 + shortIdsCount * 6 + prefilledCoinbaseBytes;

  const missingCount = Math.round((shortIdsCount * (100 - safeHit)) / 100);
  // getblocktxn request (~12 + 2*missing) + blocktxn response (~12 + missing*avgTxBytes)
  const missingTxRoundTripBytes =
    missingCount > 0 ? 12 + missingCount * 2 + (12 + missingCount * safeAvg) : 0;

  const totalCompactBytes = compactHeaderAndShortIdsBytes + missingTxRoundTripBytes;
  const bandwidthSavedBytes = Math.max(0, legacyFullBlockBytes - totalCompactBytes);
  const bandwidthSavedPercent =
    legacyFullBlockBytes > 0 ? (bandwidthSavedBytes / legacyFullBlockBytes) * 100 : 0;

  // Real BIP 152 Short ID example (SipHash-2-4), not a truncated SHA-256d.
  const example = computeBip152ShortId({
    headerHex: shortIdInput?.headerHex ?? GENESIS_HEADER_HEX,
    nonce: shortIdInput?.nonce ?? 0n,
    txidDisplayHex: shortIdInput?.txidDisplayHex ?? GENESIS_COINBASE_TXID_DISPLAY_HEX,
  });
  const shortIdExampleHex6 = example.valid ? example.shortIdHex6 : '';
  const estimatedRandomFalseMatches =
    (shortIdsCount * safeTx) / Number(1n << 48n);

  return {
    txCount: safeTx,
    avgTxBytes: safeAvg,
    mempoolHitPercent: safeHit,
    legacyFullBlockBytes,
    compactHeaderAndShortIdsBytes,
    missingTxRoundTripBytes,
    totalCompactBytes,
    bandwidthSavedBytes,
    bandwidthSavedPercent,
    shortIdExampleHex6,
    shortIdSipHashHex16: example.sipHashHex16,
    shortIdKeyMaterialHex: example.keyMaterialHex,
    missingTxCount: missingCount,
    prefilledTxCount: 1,
    estimatedRandomFalseMatches,
  };
}
