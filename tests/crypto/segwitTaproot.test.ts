import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { taprootKeyPathTweak } from '../../src/crypto/address';
import {
  buildComparisonTransaction,
  computeTapLeaf,
  computeTaprootOutputKey,
  computeTaprootScriptPath,
  hasTaprootAnnex,
  verifyTaprootControlBlock,
} from '../../src/crypto/segwitTaproot';

const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/bip341-wallet-test-vectors.json', import.meta.url), 'utf8')
) as {
  scriptPubKey: Array<{
    given: { internalPubkey: string; scriptTree: unknown };
    intermediary: {
      merkleRoot: string | null;
      tweak: string;
      tweakedPubkey: string;
      leafHashes?: string[];
    };
    expected: {
      scriptPubKey: string;
      bip350Address: string;
      scriptPathControlBlocks?: string[];
    };
  }>;
};

interface LeafNode {
  script: string;
  leafVersion: number;
}
function flattenLeaves(tree: unknown): LeafNode[] {
  if (tree === null || tree === undefined) return [];
  if (Array.isArray(tree)) return tree.flatMap((child) => flattenLeaves(child));
  const node = tree as LeafNode;
  return [node];
}

const INTERNAL_X =
  'e0dfe2300b0dd746a3f8674dfd4525623639042569d829c7f0eed9602d263e6f';

describe('BIP 341 wallet test vectors — scriptPubKey', () => {
  it('idx 0: key-path only cocok (reuse taprootKeyPathTweak Modul 3)', () => {
    const v = fixture.scriptPubKey[0];
    const r = taprootKeyPathTweak(v.given.internalPubkey);
    expect(r.valid).toBe(true);
    expect(r.tweakHex).toBe(v.intermediary.tweak);
    expect(r.tweakedPubkeyXOnlyHex).toBe(v.intermediary.tweakedPubkey);
    const out = computeTaprootOutputKey(v.given.internalPubkey, null);
    expect(out.valid).toBe(true);
    expect(out.tweakHex).toBe(v.intermediary.tweak);
    expect(out.outputKeyXOnlyHex).toBe(v.intermediary.tweakedPubkey);
  });

  // idx 3 memakai TapLeaf versi 0xfa (250) — TIDAK didukung implementasi
  // edukasi ini (hanya 0xc0/c3). Semua idx lain (1,2,4,5,6) wajib cocok persis.
  for (const idx of [1, 2, 4, 5, 6]) {
    it(`idx ${idx}: root/tweak/output/alamat dan semua control block cocok`, () => {
      const v = fixture.scriptPubKey[idx];
      const leaves = flattenLeaves(v.given.scriptTree);
      expect(leaves.length).toBeGreaterThan(0);
      expect(leaves.every((l) => l.leafVersion === 192)).toBe(true);
      const scripts = leaves.map((l) => l.script);

      for (let chosen = 0; chosen < scripts.length; chosen++) {
        const r = computeTaprootScriptPath(v.given.internalPubkey, scripts, {
          chosenLeafIndex: chosen,
        });
        expect(r.valid, `leaf ${chosen}`).toBe(true);
        expect(r.chosenLeafIndex).toBe(chosen);
        expect(r.merkleRootHex).toBe(v.intermediary.merkleRoot);
        expect(r.tweakHex).toBe(v.intermediary.tweak);
        expect(r.tweakedPubkeyXOnlyHex).toBe(v.intermediary.tweakedPubkey);
        expect(r.paymentAddress).toBe(v.expected.bip350Address);
        expect(r.outputScriptHex).toBe(v.expected.scriptPubKey);
        expect(r.controlBlockHex).toBe(v.expected.scriptPathControlBlocks?.[chosen]);
        expect(r.witnessSignatureIsDemo).toBe(true);
        // verifikasi kriptografis control block terhadap output key
        const check = verifyTaprootControlBlock({
          leafHashHex: r.leaves[chosen].leafHashHex,
          controlBlockHex: r.controlBlockHex,
          outputKeyXOnlyHex: r.tweakedPubkeyXOnlyHex,
        });
        expect(check.valid, `verify leaf ${chosen}`).toBe(true);
        expect(check.merkleRootHex).toBe(v.intermediary.merkleRoot);
      }
    });
  }

  it('idx 3 (leaf version 0xfa/250) dinyatakan di luar dukungan: leaf 0xc0 saja menghasilkan root berbeda', () => {
    const v = fixture.scriptPubKey[3];
    const leaves = flattenLeaves(v.given.scriptTree);
    expect(leaves.map((l) => l.leafVersion)).toEqual([192, 250]);
    const r = computeTaprootScriptPath(
      v.given.internalPubkey,
      leaves.map((l) => l.script)
    );
    // Implementasi hanya mengenal leaf version 0xc0, jadi root untuk tree
    // campuran 0xfa ini memang tidak akan cocok — itu batas scope yang jujur.
    expect(r.valid).toBe(true);
    expect(r.merkleRootHex).not.toBe(v.intermediary.merkleRoot);
  });
});

describe('pohon MAST rekursif BIP 341 (regresi bug promosi ganjil lama)', () => {
  const scripts = [
    '20' + '11'.repeat(32) + 'ac',
    '20' + '22'.repeat(32) + 'ac',
    '20' + '33'.repeat(32) + 'ac',
  ];

  it('leafHash cocok dengan computeTapLeaf langsung', () => {
    const r = computeTaprootScriptPath(INTERNAL_X, scripts, { chosenLeafIndex: 2 });
    expect(r.valid).toBe(true);
    r.leaves.forEach((leaf, i) => {
      expect(leaf.leafHashHex).toBe(computeTapLeaf(scripts[i])?.leafHashHex);
    });
    // control block leaf terakhir TIDAK kosong (bug lama)
    expect(r.controlBlockHex.length).toBe(97 * 2);
  });

  it('chosenLeafIndex di luar rentang ditolak spesifik', () => {
    expect(computeTaprootScriptPath(INTERNAL_X, scripts, { chosenLeafIndex: 3 }).valid).toBe(false);
    expect(computeTaprootScriptPath(INTERNAL_X, scripts, { chosenLeafIndex: -1 }).valid).toBe(false);
    expect(computeTaprootScriptPath(INTERNAL_X, scripts, { chosenLeafIndex: 1.5 }).valid).toBe(false);
  });
});

describe('verifyTaprootControlBlock menolak tamper', () => {
  const scripts = ['20' + '11'.repeat(32) + 'ac', '20' + '22'.repeat(32) + 'ac'];
  const r = computeTaprootScriptPath(INTERNAL_X, scripts, { chosenLeafIndex: 1 });
  expect(r.valid).toBe(true);
  const base = {
    leafHashHex: r.leaves[1].leafHashHex,
    controlBlockHex: r.controlBlockHex,
    outputKeyXOnlyHex: r.tweakedPubkeyXOnlyHex,
  };

  function flipByte(hexStr: string, byteIndex: number): string {
    const bytes = Buffer.from(hexStr, 'hex');
    bytes[byteIndex] ^= 0xff;
    return bytes.toString('hex');
  }

  it('valid untuk control block utuh', () => {
    expect(verifyTaprootControlBlock(base).valid).toBe(true);
  });

  it('byte paritas/leaf-version dibalik -> invalid', () => {
    expect(
      verifyTaprootControlBlock({ ...base, controlBlockHex: flipByte(base.controlBlockHex, 0) })
        .valid
    ).toBe(false);
  });

  it('byte jalur Merkle dibalik -> invalid', () => {
    expect(
      verifyTaprootControlBlock({ ...base, controlBlockHex: flipByte(base.controlBlockHex, 40) })
        .valid
    ).toBe(false);
  });

  it('control block terpotong -> invalid', () => {
    expect(
      verifyTaprootControlBlock({
        ...base,
        controlBlockHex: base.controlBlockHex.slice(0, 66),
      }).valid
    ).toBe(false);
  });

  it('output key yang salah -> invalid', () => {
    expect(
      verifyTaprootControlBlock({ ...base, outputKeyXOnlyHex: '00'.repeat(32) }).valid
    ).toBe(false);
  });
});

describe('annex & transaksi perbandingan', () => {
  it('hasTaprootAnnex mendeteksi item terakhir berawalan 0x50', () => {
    expect(hasTaprootAnnex(['ab'.repeat(64), '50ff'])).toBe(true);
    expect(hasTaprootAnnex(['ab'.repeat(64)])).toBe(false);
    expect(hasTaprootAnnex([])).toBe(false);
  });

  it('computeTaprootOutputKey(null) sama dengan taprootKeyPathTweak', () => {
    const a = computeTaprootOutputKey(INTERNAL_X, null);
    const b = taprootKeyPathTweak(INTERNAL_X);
    expect(a.valid && b.valid).toBe(true);
    expect(a.tweakHex).toBe(b.tweakHex);
    expect(a.outputKeyXOnlyHex).toBe(b.tweakedPubkeyXOnlyHex);
  });

  const common = {
    txidHex: '11'.repeat(32),
    vout: 0,
    inputAmountSat: 100000n,
    sendSat: 60000n,
    feeSat: 2000n,
    recipientAddress: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
    changeAddress: 'bc1pz37fc4cn9ah8anwm4xqqhvxygjf9rjf2resrw8h8w4tmvcs0863sa2e586',
    internalPubkeyXOnlyHex: INTERNAL_X,
    scriptsHex: ['20' + '11'.repeat(32) + 'ac', '20' + '22'.repeat(32) + 'ac'],
  };

  it('p2tr-script leaf #1: witness [sig demo, script#2, controlBlock] dan cb terverifikasi', () => {
    const tx = buildComparisonTransaction({
      ...common,
      mode: 'p2tr-script',
      chosenLeafIndex: 1,
    });
    expect(tx.valid).toBe(true);
    expect(tx.demoWitness).toBe(true);
    expect(tx.witnessItems).toHaveLength(3);
    expect(tx.witnessItems[1]).toBe(common.scriptsHex[1]);
    expect(tx.witnessItems[2]).toBe(tx.controlBlockHex);
    expect(tx.witnessItemSizes).toEqual([64, 34, 65]);
    const leaf = computeTapLeaf(common.scriptsHex[1])!;
    expect(
      verifyTaprootControlBlock({
        leafHashHex: leaf.leafHashHex,
        controlBlockHex: tx.controlBlockHex,
        outputKeyXOnlyHex: (() => {
          const s = computeTaprootScriptPath(INTERNAL_X, common.scriptsHex, {
            chosenLeafIndex: 1,
          });
          return s.tweakedPubkeyXOnlyHex;
        })(),
      }).valid
    ).toBe(true);
  });

  it('p2tr-key: witness tepat 1 item 64 byte', () => {
    const tx = buildComparisonTransaction({ ...common, mode: 'p2tr-key' });
    expect(tx.valid).toBe(true);
    expect(tx.witnessItems).toHaveLength(1);
    expect(tx.witnessItemSizes).toEqual([64]);
    expect(tx.demoWitness).toBe(true);
  });
});
