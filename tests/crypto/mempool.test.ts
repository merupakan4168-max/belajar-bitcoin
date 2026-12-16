import { describe, expect, it } from 'vitest';
import {
  assembleMempoolBlock,
  evaluateBip125Rbf,
  evaluateCpfpPackageMulti,
  evaluateDescendantLimit,
  getMempoolAncestors,
  getMempoolDescendants,
  SEQUENCE_FINAL,
  type MempoolTxItem,
} from '../../src/crypto/mempool';

function rbfParams(overrides: Partial<Parameters<typeof evaluateBip125Rbf>[0]> = {}) {
  return {
    originalVBytes: 141,
    originalFeeSat: 1410, // 10 sat/vB
    originalSequence: 0xfffffffd,
    evictedChildCount: 0,
    evictedChildFeeSat: 0,
    evictedChildVBytes: 0,
    addsUnconfirmedInput: false,
    replacementVBytes: 141,
    replacementFeeSat: 2820, // 20 sat/vB
    ...overrides,
  };
}

const item = (tx: Partial<MempoolTxItem> & Pick<MempoolTxItem, 'id'>): MempoolTxItem => ({
  label: tx.id,
  vBytes: 141,
  feeSat: 141,
  signalsRbf: true,
  ...tx,
});

describe('kebijakan RBF opt-in vs full-rbf', () => {
  it('opt-in: transaksi bersinyal dengan fee lebih tinggi diterima', () => {
    const r = evaluateBip125Rbf(rbfParams());
    expect(r.mode).toBe('opt-in');
    expect(r.signalingRequired).toBe(true);
    expect(r.accepted).toBe(true);
    expect(r.rules).toHaveLength(6);
    expect(r.rules.every((rule) => rule.passed)).toBe(true);
  });

  it('opt-in: transaksi final (tanpa sinyal) ditolak pada Aturan 1', () => {
    const r = evaluateBip125Rbf(rbfParams({ originalSequence: SEQUENCE_FINAL }));
    expect(r.signalingPassed).toBe(false);
    expect(r.rules[0].passed).toBe(false);
    expect(r.accepted).toBe(false);
  });

  it('full-rbf: transaksi final diterima bila aturan fee lolos, tanpa sinyal', () => {
    const r = evaluateBip125Rbf(
      rbfParams({ originalSequence: SEQUENCE_FINAL, mode: 'full-rbf' })
    );
    expect(r.mode).toBe('full-rbf');
    expect(r.signalingRequired).toBe(false);
    expect(r.rules[0].passed).toBe(true);
    expect(r.accepted).toBe(true);
    expect(r.policyLabel).toContain('Full-RBF');
  });

  it('full-rbf tetap menolak fee di bawah minimum relay node (Aturan 6)', () => {
    const r = evaluateBip125Rbf(
      rbfParams({
        mode: 'full-rbf',
        originalSequence: SEQUENCE_FINAL,
        originalFeeSat: 141, // 1 sat/vB
        replacementFeeSat: 423, // 3 sat/vB, masih > original
        minRelayFeePerKvb: 5000, // 5 sat/vB
      })
    );
    expect(r.rules[5].passed).toBe(false);
    expect(r.replacementMeetsMinRelayFee).toBe(false);
    expect(r.accepted).toBe(false);
  });

  it('fee pengganti harus absolut >= total digusur + incremental (Aturan 4)', () => {
    // 1510 sat = 1410 + 100; rate 10,71 > 10 lolos Aturan 3, tetapi incremental wajib +141.
    const r = evaluateBip125Rbf(rbfParams({ replacementFeeSat: 1510 }));
    expect(r.rules[2].passed).toBe(true);
    expect(r.minAbsoluteFeeSat).toBe(1410 + 141);
    expect(r.rules[3].passed).toBe(false);
    expect(r.accepted).toBe(false);
  });

  it('fee absolut di bawah total digusur ditolak (Aturan 3)', () => {
    const r = evaluateBip125Rbf(rbfParams({ replacementFeeSat: 1000 }));
    expect(r.rules[2].passed).toBe(false);
    expect(r.accepted).toBe(false);
  });

  it('descendant yang ikut tergusur masuk total fee dan jumlah (Aturan 3 & 5)', () => {
    const r = evaluateBip125Rbf(
      rbfParams({
        evictedDescendantCount: 2,
        evictedDescendantFeeSat: 1410,
        evictedDescendantVBytes: 141,
        replacementFeeSat: 3100,
      })
    );
    expect(r.evictedDescendantCount).toBe(2);
    expect(r.evictedTotalCount).toBe(3);
    expect(r.evictedTotalFeeSat).toBe(2820);
    expect(r.accepted).toBe(true);
  });

  it('menggusur lebih dari batas transaksi ditolak (Aturan 5)', () => {
    const r = evaluateBip125Rbf(
      rbfParams({ evictedChildCount: 100, replacementFeeSat: 100_000 })
    );
    expect(r.evictedTotalCount).toBe(101);
    expect(r.rules[4].passed).toBe(false);
    expect(r.accepted).toBe(false);
  });
});

describe('rantai ancestor/descendant multi-parent', () => {
  const diamond: MempoolTxItem[] = [
    item({ id: 'A' }),
    item({ id: 'B', parentId: 'A' }),
    item({ id: 'C', parentId: 'A' }),
    item({ id: 'D', parentIds: ['B', 'C'] }),
  ];

  it('ancestor multi-parent terdaftar satu kali, parent lebih dulu', () => {
    const ancestors = getMempoolAncestors(diamond, 'D');
    expect(ancestors.map((tx) => tx.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(getMempoolDescendants(diamond, 'A').map((tx) => tx.id).sort()).toEqual([
      'B',
      'C',
      'D',
    ]);
  });

  it('batas descendant dievaluasi dari graf terbalik', () => {
    expect(evaluateDescendantLimit(diamond, 'A', 25).withinLimit).toBe(true);
    const tight = evaluateDescendantLimit(diamond, 'A', 2);
    expect(tight.descendantCount).toBe(3);
    expect(tight.withinLimit).toBe(false);
  });

  it('assemble menghormati opsi maxDescendants dan maxAncestors', () => {
    const chain: MempoolTxItem[] = [
      item({ id: 'P1', feeSat: 14_100 }),
      item({ id: 'P2', parentId: 'P1', feeSat: 14_100 }),
      item({ id: 'P3', parentId: 'P2', feeSat: 14_100 }),
    ];
    expect(assembleMempoolBlock(chain, 10_000).includedCount).toBe(3);
    expect(assembleMempoolBlock(chain, 10_000, { maxDescendants: 1 }).includedCount).toBe(0);
    expect(assembleMempoolBlock(chain, 10_000, { maxAncestors: 0 }).includedCount).toBe(0);
    expect(assembleMempoolBlock(chain, 10_000).policyNote).toContain('bukan konsensus');
  });

  it('child multi-parent masuk blok bersama kedua parent sebagai satu paket', () => {
    const items: MempoolTxItem[] = [
      item({ id: 'PA', feeSat: 141 }),
      item({ id: 'PB', feeSat: 141 }),
      item({ id: 'KID', parentIds: ['PA', 'PB'], feeSat: 14_100 }),
    ];
    const result = assembleMempoolBlock(items, 1_000);
    expect(result.includedCount).toBe(3);
    expect(result.transactions.every((tx) => tx.includedInBlock)).toBe(true);
  });
});

describe('CPFP paket multi-parent/multi-child', () => {
  it('satu parent rendah diselamatkan child berfee tinggi (skor paket total)', () => {
    const r = evaluateCpfpPackageMulti({
      parents: [{ vBytes: 141, feeSat: 141 }],
      children: [{ vBytes: 141, feeSat: 14_100 }],
      targetMempoolCutoffSatPerVb: 12,
    });
    expect(r.parentCount).toBe(1);
    expect(r.childCount).toBe(1);
    expect(r.parentsFeeRate).toBe(1);
    expect(r.rescuedPackage).toBe(true);
    expect(r.packageFeeSat).toBe(14_241);
  });

  it('dua parent: fee rate paket memakai total fee/total vB, bukan parent tunggal', () => {
    const r = evaluateCpfpPackageMulti({
      parents: [
        { vBytes: 141, feeSat: 141 },
        { vBytes: 141, feeSat: 423 },
      ],
      children: [{ vBytes: 141, feeSat: 1410 }],
      targetMempoolCutoffSatPerVb: 5,
    });
    expect(r.parentsFeeRate).toBe(2);
    expect(r.packageVBytes).toBe(423);
    // Target total = ceil(5 * 423) = 2115; parent membayar 564; anak wajib menambah 1551.
    expect(r.minAdditionalFeeFromChildrenSat).toBe(1551);
    expect(r.feeShortfallSat).toBe(141);
    expect(r.rescuedPackage).toBe(false);
  });

  it('dua child bersama-sama menyelamatkan paket', () => {
    const r = evaluateCpfpPackageMulti({
      parents: [{ vBytes: 141, feeSat: 141 }],
      children: [
        { vBytes: 141, feeSat: 2820 },
        { vBytes: 141, feeSat: 2820 },
      ],
      targetMempoolCutoffSatPerVb: 12,
    });
    expect(r.childCount).toBe(2);
    expect(r.childrenFeeRate).toBe(20);
    expect(r.rescuedPackage).toBe(true);
    expect(r.childFeeRates).toEqual([20, 20]);
  });
});
