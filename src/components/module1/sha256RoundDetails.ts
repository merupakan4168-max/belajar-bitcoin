import type { Sha256BlockTrace } from '../../crypto/hash';

export type Sha256Registers = [number, number, number, number, number, number, number, number];

export interface Sha256RoundDetails {
  roundIndex: number;
  /** Register a–h sebelum putaran ini dijalankan. */
  preRegisters: Sha256Registers;
  /** Register a–h sesudah putaran ini (sama persis dengan trace). */
  postRegisters: Sha256Registers;
  w: number;
  k: number;
  t1: number;
  t2: number;
  /** Σ1(e) — dipakai untuk T1 */
  bigSigma1: number;
  /** Σ0(a) — dipakai untuk T2 */
  bigSigma0: number;
  /** Ch(e, f, g) */
  ch: number;
  /** Maj(a, b, c) */
  maj: number;
  /** σ0(W[t−15]) — hanya untuk t ≥ 16 */
  smallSigma0?: number;
  /** σ1(W[t−2]) — hanya untuk t ≥ 16 */
  smallSigma1?: number;
  wMinus16?: number;
  wMinus15?: number;
  wMinus7?: number;
  wMinus2?: number;
}

function rotr32(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

export function getPreRoundRegisters(block: Sha256BlockTrace, roundIndex: number): Sha256Registers {
  const t = Math.min(63, Math.max(0, roundIndex));
  return t === 0 ? block.initialState : block.rounds[t - 1].registers;
}

/**
 * Turunan nilai satu putaran SHA-256 yang dihitung langsung dari register
 * trace asli (bukan angka ilustratif):
 *   Σ1 = ROTR(e,6)⊕ROTR(e,11)⊕ROTR(e,25)     Ch  = (e∧f)⊕(¬e∧g)
 *   Σ0 = ROTR(a,2)⊕ROTR(a,13)⊕ROTR(a,22)     Maj = (a∧b)⊕(a∧c)⊕(b∧c)
 *   T1 = h + Σ1 + Ch + K[t] + W[t]            T2  = Σ0 + Maj
 *   σ0 = ROTR(W[t−15],7)⊕ROTR(W[t−15],18)⊕SHR(W[t−15],3)
 *   σ1 = ROTR(W[t−2],17)⊕ROTR(W[t−2],19)⊕SHR(W[t−2],10)   (hanya t ≥ 16)
 * Semua penjumlahan modulo 2^32.
 */
export function getSha256RoundDetails(
  block: Sha256BlockTrace,
  roundIndex: number,
): Sha256RoundDetails {
  const t = Math.min(63, Math.max(0, roundIndex));
  const round = block.rounds[t];
  const preRegisters = getPreRoundRegisters(block, t);
  const [a, b, c, , e, f, g, h] = preRegisters;

  const bigSigma1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
  const ch = ((e & f) ^ (~e & g)) >>> 0;
  const bigSigma0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
  const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;

  const details: Sha256RoundDetails = {
    roundIndex: t,
    preRegisters,
    postRegisters: round.registers,
    w: round.w,
    k: round.k,
    t1: round.t1,
    t2: round.t2,
    bigSigma1,
    bigSigma0,
    ch,
    maj,
  };

  if (t >= 16) {
    const wMinus15 = block.rounds[t - 15].w;
    const wMinus2 = block.rounds[t - 2].w;
    details.wMinus16 = block.rounds[t - 16].w;
    details.wMinus15 = wMinus15;
    details.wMinus7 = block.rounds[t - 7].w;
    details.wMinus2 = wMinus2;
    details.smallSigma0 = (rotr32(wMinus15, 7) ^ rotr32(wMinus15, 18) ^ (wMinus15 >>> 3)) >>> 0;
    details.smallSigma1 = (rotr32(wMinus2, 17) ^ rotr32(wMinus2, 19) ^ (wMinus2 >>> 10)) >>> 0;
  }

  return details;
}
