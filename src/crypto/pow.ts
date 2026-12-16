// Educational implementation of Bitcoin Proof-of-Work arithmetic:
// CBlockHeader 80-byte serialization, arith_uint256::SetCompact,
// CalculateNextWorkRequired (2016-block retarget), and GetBlockSubsidy (210,000-block halving).
// Two DIFFERENT modes must never be conflated:
// - 'mainnet-limit': target is checked against the real mainnet pow limit.
// - 'sandbox-demo': an interactive target far above the mainnet limit, so a browser
//   can find a nonce quickly. Passing a sandbox target proves NOTHING about mainnet.
// References: src/primitives/block.h, src/arith_uint256.cpp, src/pow.cpp, src/validation.cpp

import { bytesToHex, hexToBytes, reverseHexBytes, sha256dFast } from './hash';

export const POW_TARGET_TIMESPAN = 14 * 24 * 60 * 60; // 1.209.600 detik (2 minggu)
export const POW_TARGET_SPACING = 10 * 60; // 600 detik (10 menit)
export const DIFFICULTY_ADJUSTMENT_INTERVAL = 2016; // blok
export const SUBSIDY_HALVING_INTERVAL = 210_000; // blok
export const COIN = 100_000_000n;
export const GENESIS_COMPACT_BITS = 0x1d00ffff;
export const POW_LIMIT_MAINNET = BigInt(
  '0x00000000ffffffffffffffffffffffffffffffffffffffffffffffffffffffff'
);
// Regtest-friendly limit for interactive browser mining experiments
export const POW_LIMIT_SANDBOX = BigInt(
  '0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff'
);

export const GENESIS_HEADER_INPUT: BlockHeaderInput = {
  version: 1,
  prevBlockHex: '0000000000000000000000000000000000000000000000000000000000000000',
  merkleRootHex: '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b',
  time: 1231006505,
  bits: 0x1d00ffff,
  nonce: 2083236893,
};

export interface BlockHeaderInput {
  version: number;
  prevBlockHex: string; // big-endian display hex (32 bytes = 64 chars)
  merkleRootHex: string; // big-endian display hex (32 bytes = 64 chars)
  time: number; // unix epoch uint32
  bits: number; // compact uint32 (nBits)
  nonce: number; // uint32
}

export interface CompactDecodeResult {
  valid: boolean;
  bitsHex: string;
  exponent: number;
  mantissa: number;
  negative: boolean;
  overflow: boolean;
  target: bigint;
  targetHex64: string;
  difficulty: number;
  expectedHashes: number;
  error?: string;
}

export type PowCheckMode = 'sandbox-demo' | 'mainnet-limit';

export interface HeaderHashResult {
  valid: boolean;
  headerHex80: string;
  blockHashDisplayHex: string;
  blockHashBigInt: bigint;
  targetInfo: CompactDecodeResult;
  meetsTarget: boolean;
  leadingZeroBits: number;
  error?: string;
  /** Which limit `meetsTarget` was judged against. Never present a sandbox pass as mainnet PoW. */
  mode: PowCheckMode;
  powLimit: bigint;
  /** True when the decoded target itself is above the real mainnet pow limit. */
  targetAboveMainnetLimit: boolean;
  /** Human-readable limits statement for the UI. */
  limitsNote: string;
}

export interface NbitsValidationResult {
  valid: boolean;
  bitsHex: string;
  target: bigint;
  targetHex64: string;
  negative: boolean;
  overflow: boolean;
  /** The decoded target is above the mainnet pow limit (possible on sandbox/regtest). */
  exceedsMainnetPowLimit: boolean;
  error?: string;
}

/**
 * Validates a compact nBits value and separately reports whether its decoded
 * target exceeds the mainnet pow limit. Exceeding the mainnet limit is not a
 * decoding error (regtest/sandbox use easier limits) — it is a NETWORK mismatch.
 */
export function validateNbits(nCompact: number): NbitsValidationResult {
  const decoded = compactBitsToTarget(nCompact);
  return {
    valid: decoded.valid,
    bitsHex: decoded.bitsHex,
    target: decoded.target,
    targetHex64: decoded.targetHex64,
    negative: decoded.negative,
    overflow: decoded.overflow,
    exceedsMainnetPowLimit: decoded.valid && decoded.target > POW_LIMIT_MAINNET,
    error: decoded.error,
  };
}

export interface RetargetResult {
  oldBits: number;
  oldTarget: bigint;
  oldDifficulty: number;
  rawTimespanSec: number;
  clampedTimespanSec: number;
  wasClamped: boolean;
  clampNote: string;
  newTarget: bigint;
  newBits: number;
  newBitsHex: string;
  newDifficulty: number;
  changePercent: number;
}

export interface SubsidyInfo {
  height: number;
  halvings: number;
  subsidySat: bigint;
  subsidyBtc: string;
}

/**
 * Mirrors arith_uint256::SetCompact in Bitcoin Core (src/arith_uint256.cpp).
 */
export function compactBitsToTarget(nCompact: number): CompactDecodeResult {
  const u = nCompact >>> 0;
  const bitsHex = `0x${u.toString(16).padStart(8, '0')}`;
  const nSize = u >>> 24;
  const nWord = u & 0x007fffff;
  const negative = nWord !== 0 && (u & 0x00800000) !== 0;

  let target = 0n;
  if (nSize <= 3) {
    target = BigInt(nWord >>> (8 * (3 - nSize)));
  } else {
    target = BigInt(nWord) << BigInt(8 * (nSize - 3));
  }

  const overflow =
    nWord !== 0 &&
    (nSize > 34 || (nWord > 0xff && nSize > 33) || (nWord > 0xffff && nSize > 32));

  if (negative || overflow || target === 0n) {
    return {
      valid: false,
      bitsHex,
      exponent: nSize,
      mantissa: nWord,
      negative,
      overflow,
      target: 0n,
      targetHex64: '0'.repeat(64),
      difficulty: 0,
      expectedHashes: 0,
      error: negative
        ? 'nBits tidak valid: bit tanda negatif (0x00800000) aktif.'
        : overflow
          ? 'nBits melebihi batas 256-bit (overflow).'
          : 'Target bernilai 0 sehingga tidak mungkin ditembus.',
    };
  }

  const genesisTarget = compactBitsToTargetUnsafe(GENESIS_COMPACT_BITS);
  const difficulty = Number((genesisTarget * 10000n) / target) / 10000;
  const twoPow256 = 1n << 256n;
  // Expected number of hash attempts is a PROBABILISTIC average (geometric
  // distribution), never a guaranteed attempt count for a specific header.
  const expectedHashes = Number(twoPow256 / (target + 1n));

  return {
    valid: true,
    bitsHex,
    exponent: nSize,
    mantissa: nWord,
    negative,
    overflow,
    target,
    targetHex64: target.toString(16).padStart(64, '0'),
    difficulty,
    expectedHashes,
  };
}

function compactBitsToTargetUnsafe(nCompact: number): bigint {
  const u = nCompact >>> 0;
  const nSize = u >>> 24;
  const nWord = u & 0x007fffff;
  if (nSize <= 3) return BigInt(nWord >>> (8 * (3 - nSize)));
  return BigInt(nWord) << BigInt(8 * (nSize - 3));
}

/**
 * Mirrors arith_uint256::GetCompact in Bitcoin Core (src/arith_uint256.cpp).
 */
export function targetToCompactBits(target: bigint): number {
  if (target <= 0n) return 0;
  const hexRaw = target.toString(16);
  const byteLen = Math.ceil(hexRaw.length / 2);
  let nSize = byteLen;
  let nCompactWord = 0;

  if (nSize <= 3) {
    nCompactWord = Number(target << BigInt(8 * (3 - nSize)));
  } else {
    const shifted = target >> BigInt(8 * (nSize - 3));
    nCompactWord = Number(shifted & 0xffffffn);
  }

  // If bit 23 (0x00800000) is set, shift right by 8 bits and increment exponent to avoid negative flag
  if ((nCompactWord & 0x00800000) !== 0) {
    nCompactWord >>>= 8;
    nSize += 1;
  }

  return ((nSize << 24) | (nCompactWord & 0x007fffff)) >>> 0;
}

export function serializeBlockHeader(input: BlockHeaderInput): {
  bytes: Uint8Array | null;
  hex: string;
  error?: string;
} {
  const prev = hexToBytes(input.prevBlockHex);
  if (!prev.bytes || prev.bytes.length !== 32) {
    return { bytes: null, hex: '', error: 'hashPrevBlock harus tepat 32 byte (64 karakter hex).' };
  }
  const merkle = hexToBytes(input.merkleRootHex);
  if (!merkle.bytes || merkle.bytes.length !== 32) {
    return { bytes: null, hex: '', error: 'hashMerkleRoot harus tepat 32 byte (64 karakter hex).' };
  }

  const out = new Uint8Array(80);
  const view = new DataView(out.buffer);
  view.setUint32(0, input.version >>> 0, true);

  // Reverse big-endian display hashes into internal little-endian wire order
  const prevLe = hexToBytes(reverseHexBytes(bytesToHex(prev.bytes))).bytes!;
  const merkleLe = hexToBytes(reverseHexBytes(bytesToHex(merkle.bytes))).bytes!;
  out.set(prevLe, 4);
  out.set(merkleLe, 36);

  view.setUint32(68, input.time >>> 0, true);
  view.setUint32(72, input.bits >>> 0, true);
  view.setUint32(76, input.nonce >>> 0, true);

  return { bytes: out, hex: bytesToHex(out) };
}

export function evaluateBlockHeaderPow(
  input: BlockHeaderInput,
  enforceMainnetLimitOrMode: boolean | PowCheckMode = false
): HeaderHashResult {
  const mode: PowCheckMode =
    typeof enforceMainnetLimitOrMode === 'string'
      ? enforceMainnetLimitOrMode
      : enforceMainnetLimitOrMode
        ? 'mainnet-limit'
        : 'sandbox-demo';
  const powLimit = mode === 'mainnet-limit' ? POW_LIMIT_MAINNET : POW_LIMIT_SANDBOX;
  const limitsNote =
    mode === 'mainnet-limit'
      ? 'Mode mainnet-limit: target AND hash diperiksa terhadap pow limit mainnet asli.'
      : 'Mode sandbox-demo: target sengaja jauh lebih mudah dari mainnet agar browser dapat menemukan nonce. Lolos di sini bukan bukti header memenuhi target mainnet.';
  const targetInfo = compactBitsToTarget(input.bits);
  const serialized = serializeBlockHeader(input);

  if (!serialized.bytes) {
    return {
      valid: false,
      headerHex80: '',
      blockHashDisplayHex: '',
      blockHashBigInt: 0n,
      targetInfo,
      meetsTarget: false,
      leadingZeroBits: 0,
      error: serialized.error,
      mode,
      powLimit,
      targetAboveMainnetLimit: targetInfo.valid && targetInfo.target > POW_LIMIT_MAINNET,
      limitsNote,
    };
  }

  const hashRes = sha256dFast(serialized.bytes);
  const blockHashDisplayHex = hashRes.displayHexBigEndian;
  const blockHashBigInt = BigInt(`0x${blockHashDisplayHex}`);

  let leadingZeroBits = 0;
  for (let bit = 255; bit >= 0; bit--) {
    if (((blockHashBigInt >> BigInt(bit)) & 1n) === 0n) {
      leadingZeroBits++;
    } else {
      break;
    }
  }

  const meetsTarget =
    targetInfo.valid && targetInfo.target <= powLimit && blockHashBigInt <= targetInfo.target;

  return {
    valid: targetInfo.valid,
    headerHex80: serialized.hex,
    blockHashDisplayHex,
    blockHashBigInt,
    targetInfo,
    meetsTarget,
    leadingZeroBits,
    error: targetInfo.error,
    mode,
    powLimit,
    targetAboveMainnetLimit: targetInfo.valid && targetInfo.target > POW_LIMIT_MAINNET,
    limitsNote,
  };
}

/**
 * Mirrors CalculateNextWorkRequired in Bitcoin Core (src/pow.cpp).
 */
export function calculateNextWorkRequired(
  currentBits: number,
  actualTimespanSeconds: number,
  powLimit: bigint = POW_LIMIT_MAINNET
): RetargetResult {
  const oldInfo = compactBitsToTarget(currentBits);
  const oldTarget = oldInfo.valid ? oldInfo.target : compactBitsToTargetUnsafe(GENESIS_COMPACT_BITS);

  const minTimespan = Math.floor(POW_TARGET_TIMESPAN / 4); // 302.400 s
  const maxTimespan = POW_TARGET_TIMESPAN * 4; // 4.838.400 s

  let clamped = actualTimespanSeconds;
  let clampNote = 'Dalam rentang normal (tidak dipotong batas 4×).';
  if (actualTimespanSeconds < minTimespan) {
    clamped = minTimespan;
    clampNote = `Terlalu cepat (< 3,5 hari): dipotong ke batas minimum 4× lebih sulit (${minTimespan.toLocaleString('id-ID')} detik).`;
  } else if (actualTimespanSeconds > maxTimespan) {
    clamped = maxTimespan;
    clampNote = `Terlalu lambat (> 8 minggu): dipotong ke batas maksimum 4× lebih mudah (${maxTimespan.toLocaleString('id-ID')} detik).`;
  }

  let newTarget = (oldTarget * BigInt(clamped)) / BigInt(POW_TARGET_TIMESPAN);
  if (newTarget > powLimit) newTarget = powLimit;
  if (newTarget <= 0n) newTarget = 1n;

  const newBits = targetToCompactBits(newTarget);
  const newTargetNormalized = compactBitsToTargetUnsafe(newBits);
  const genesisTarget = compactBitsToTargetUnsafe(GENESIS_COMPACT_BITS);

  const oldDifficulty = Number((genesisTarget * 10000n) / oldTarget) / 10000;
  const newDifficulty = Number((genesisTarget * 10000n) / newTargetNormalized) / 10000;
  const changePercent = oldDifficulty > 0 ? ((newDifficulty - oldDifficulty) / oldDifficulty) * 100 : 0;

  return {
    oldBits: currentBits >>> 0,
    oldTarget,
    oldDifficulty,
    rawTimespanSec: actualTimespanSeconds,
    clampedTimespanSec: clamped,
    wasClamped: clamped !== actualTimespanSeconds,
    clampNote,
    newTarget: newTargetNormalized,
    newBits,
    newBitsHex: `0x${newBits.toString(16).padStart(8, '0')}`,
    newDifficulty,
    changePercent,
  };
}

/**
 * Mirrors GetBlockSubsidy in Bitcoin Core (src/validation.cpp).
 */
export function getBlockSubsidy(height: number): SubsidyInfo {
  const safeHeight = Math.max(0, Math.floor(height));
  const halvings = Math.floor(safeHeight / SUBSIDY_HALVING_INTERVAL);
  const subsidySat = halvings >= 64 ? 0n : (50n * COIN) >> BigInt(halvings);

  const whole = subsidySat / COIN;
  const frac = (subsidySat % COIN).toString().padStart(8, '0').replace(/0+$/, '');
  const subsidyBtc = frac ? `${whole.toString()}.${frac}` : whole.toString();

  return {
    height: safeHeight,
    halvings,
    subsidySat,
    subsidyBtc,
  };
}

export function parseHexBitsInput(input: string): number | null {
  const clean = input.trim().toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{1,8}$/.test(clean)) return null;
  return parseInt(clean, 16) >>> 0;
}
