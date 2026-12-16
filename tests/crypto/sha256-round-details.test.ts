import { describe, expect, it } from 'vitest';
import { sha256WithTrace, utf8ToBytes } from '../../src/crypto/hash';
import { getSha256RoundDetails } from '../../src/components/module1/sha256RoundDetails';

function rotr32(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

describe('detail putaran SHA-256 untuk visualisasi pilot (Fase 2.1 Slice 1)', () => {
  const trace = sha256WithTrace(utf8ToBytes('abc'));
  const block = trace.blocks[0];

  it.each([0, 1, 15, 16, 17, 63])('putaran %i: Σ/Ch/Maj/T1/T2 cocok dengan trace', (t) => {
    const details = getSha256RoundDetails(block, t);
    const round = block.rounds[t];
    const [a, b, c, d, e, f, g, h] = details.preRegisters;

    // Σ0, Σ1, Ch, Maj dihitung independen di test dari register sebelum putaran.
    expect(details.bigSigma0).toBe((rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0);
    expect(details.bigSigma1).toBe((rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0);
    expect(details.ch).toBe(((e & f) ^ (~e & g)) >>> 0);
    expect(details.maj).toBe(((a & b) ^ (a & c) ^ (b & c)) >>> 0);

    // T1/T2 rekonstruksi harus persis sama dengan yang dicatat trace.
    expect((h + details.bigSigma1 + details.ch + details.k + details.w) >>> 0).toBe(round.t1);
    expect((details.bigSigma0 + details.maj) >>> 0).toBe(round.t2);
    expect(details.t1).toBe(round.t1);
    expect(details.t2).toBe(round.t2);

    // Register sesudah putaran: a dan e dari rumus, sisanya pergeseran.
    expect(details.postRegisters[0]).toBe((round.t1 + round.t2) >>> 0);
    expect(details.postRegisters[4]).toBe((d + round.t1) >>> 0);
    expect(details.postRegisters.slice(1, 4)).toEqual([a, b, c]);
    expect(details.postRegisters.slice(5)).toEqual([e, f, g]);
    expect(details.postRegisters).toEqual(round.registers);
  });

  it('putaran 0 memakai initialState blok sebagai register sebelum putaran', () => {
    expect(getSha256RoundDetails(block, 0).preRegisters).toEqual(block.initialState);
  });

  it('putaran < 16 tidak memiliki σ0/σ1 (W diambil langsung dari blok)', () => {
    const details = getSha256RoundDetails(block, 15);
    expect(details.smallSigma0).toBeUndefined();
    expect(details.smallSigma1).toBeUndefined();
  });

  it.each([16, 17, 63])('putaran %i: σ0/σ1 dan rekursi W[t] konsisten', (t) => {
    const details = getSha256RoundDetails(block, t);
    const w15 = block.rounds[t - 15].w;
    const w2 = block.rounds[t - 2].w;

    expect(details.smallSigma0).toBe((rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3)) >>> 0);
    expect(details.smallSigma1).toBe((rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10)) >>> 0);

    const rebuilt =
      (details.wMinus16! + details.smallSigma0! + details.wMinus7! + details.smallSigma1!) >>> 0;
    expect(rebuilt).toBe(block.rounds[t].w);
    expect(details.w).toBe(block.rounds[t].w);
  });
});
