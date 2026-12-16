import { describe, expect, it } from 'vitest';
import {
  buildWitnessStructurePreview,
  WITNESS_DEFAULT_SCRIPTS,
  WITNESS_SCRIPT_CHECK,
  WITNESS_SCRIPT_TIMELOCK,
} from '../../src/components/module7/witnessStructureModel';
import { computeTaprootScriptPath } from '../../src/crypto/segwitTaproot';
import { WITNESS_INTERNAL_X } from '../../src/components/module7/witnessStructureModel';

describe('preview struktur witness Taproot (Fase 2.1 Slice 4)', () => {
  it('script-path default: witness [sig 64, script 34, control block 65]', () => {
    const preview = buildWitnessStructurePreview('p2tr-script', 0);
    expect(preview.valid).toBe(true);
    expect(preview.witnessItems.map((i) => i.byteLength)).toEqual([64, 34, 65]);
    expect(preview.witnessItems[1].hex).toBe(WITNESS_SCRIPT_CHECK);
    expect(preview.witnessItems[2].hex).toBe(preview.tx.controlBlockHex);
    expect(preview.tx.demoWitness).toBe(true);
  });

  it('control block terurai dan terverifikasi valid', () => {
    const preview = buildWitnessStructurePreview('p2tr-script', 1);
    expect(preview.controlBlockValid).toBe(true);
    expect(preview.controlBlockParts.map((p) => p.byteLength)).toEqual([1, 32, 32]);
    expect(preview.controlBlockParts[0].hex).toMatch(/^c[01]$/);
    expect(preview.controlBlockParts[1].hex).toBe(WITNESS_INTERNAL_X);
    expect(preview.witnessItems[1].hex).toBe(WITNESS_SCRIPT_TIMELOCK);
  });

  it('pohon MAST: root model sama dengan merkleRoot kripto untuk 2 dan 3 leaf', () => {
    const two = buildWitnessStructurePreview('p2tr-script', 0, WITNESS_DEFAULT_SCRIPTS);
    const expectedTwo = computeTaprootScriptPath(WITNESS_INTERNAL_X, WITNESS_DEFAULT_SCRIPTS, {
      chosenLeafIndex: 0,
    });
    expect(two.treeLevels[0][0].hashHex).toBe(expectedTwo.merkleRootHex);

    const thirdScript = '20' + '22'.repeat(32) + 'ac';
    const threeScripts = [WITNESS_SCRIPT_CHECK, WITNESS_SCRIPT_TIMELOCK, thirdScript];
    const three = buildWitnessStructurePreview('p2tr-script', 2, threeScripts);
    const expectedThree = computeTaprootScriptPath(WITNESS_INTERNAL_X, threeScripts, {
      chosenLeafIndex: 2,
    });
    expect(three.treeLevels[0][0].hashHex).toBe(expectedThree.merkleRootHex);
    // Pohon 3 leaf BIP 341 = Branch(A, Branch(B, C)): leaf pertama hanya
    // butuh 1 node jalur (control block 65 byte), leaf terakhir butuh 2
    // (97 byte) — regresi bentuk pohon yang salah pada implementasi lama.
    expect(three.controlBlockParts).toHaveLength(4);
    const threeLeaf0 = buildWitnessStructurePreview('p2tr-script', 0, threeScripts);
    expect(threeLeaf0.controlBlockParts).toHaveLength(3);
    expect(threeLeaf0.tx.controlBlockHex.length).toBe(130);
  });

  it('ganti leaf: alamat tetap, control block berubah', () => {
    const leaf0 = buildWitnessStructurePreview('p2tr-script', 0);
    const leaf1 = buildWitnessStructurePreview('p2tr-script', 1);
    expect(leaf0.paymentAddress).toBe(leaf1.paymentAddress);
    expect(leaf0.paymentAddress).toMatch(/^bc1p/);
    expect(leaf0.tx.controlBlockHex).not.toBe(leaf1.tx.controlBlockHex);
  });

  it('key-path: satu item witness 64 byte, tanpa rincian control block', () => {
    const preview = buildWitnessStructurePreview('p2tr-key', 0);
    expect(preview.witnessItems.map((i) => i.byteLength)).toEqual([64]);
    expect(preview.controlBlockParts).toEqual([]);
    expect(preview.treeLevels).toEqual([]);
    // Output yang sama dengan script-path karena builder memakai Q yang sama.
    const scriptPreview = buildWitnessStructurePreview('p2tr-script', 0);
    expect(preview.tx.outputScriptHex).toBe(scriptPreview.tx.outputScriptHex);
  });

  it('p2wpkh: [DER 71, pubkey 33]; legacy: tanpa witness, scriptSig 107 byte', () => {
    const wpkh = buildWitnessStructurePreview('p2wpkh', 0);
    expect(wpkh.witnessItems.map((i) => i.byteLength)).toEqual([71, 33]);

    const legacy = buildWitnessStructurePreview('legacy', 0);
    expect(legacy.witnessItems).toEqual([]);
    expect(legacy.tx.witnessBytes).toBe(0);
    // Konten scriptSig 106 byte (push DER + push pubkey); dengan prefix
    // CompactSize menjadi 107 byte di serialisasi input.
    expect(legacy.scriptSigHex).toHaveLength(212);
    expect(legacy.spans.some((s) => s.section === 'witness')).toBe(false);
  });

  it('span layout menutup seluruh byte transaksi secara berurutan', () => {
    for (const mode of ['p2tr-key', 'p2tr-script', 'p2wpkh', 'legacy'] as const) {
      const preview = buildWitnessStructurePreview(mode, 0);
      const covered = preview.spans.reduce((sum, s) => sum + (s.endByte - s.startByte), 0);
      expect(covered).toBe(preview.tx.totalBytes);
      expect(preview.spans[0].startByte).toBe(0);
      expect(preview.spans[preview.spans.length - 1].endByte).toBe(preview.tx.totalBytes);
    }
  });

  it('TXID identik antar-mode SegWit, WTXID berbeda; legacy TXID=WTXID', () => {
    const preview = buildWitnessStructurePreview('p2tr-script', 0);
    const rows = new Map(preview.comparison.map((r) => [r.mode, r]));
    expect(rows.get('p2tr-key')!.txid).toBe(rows.get('p2tr-script')!.txid);
    expect(rows.get('p2wpkh')!.txid).toBe(rows.get('p2tr-key')!.txid);
    expect(rows.get('p2tr-key')!.wtxid).not.toBe(rows.get('p2tr-script')!.wtxid);
    expect(rows.get('legacy')!.txidEqualsWtxid).toBe(true);
    expect(rows.get('p2tr-key')!.txidEqualsWtxid).toBe(false);
  });

  it('chosenLeafIndex di luar rentang ter-clamp ke leaf terakhir', () => {
    const preview = buildWitnessStructurePreview('p2tr-script', 99);
    expect(preview.chosenLeafIndex).toBe(1);
    expect(preview.witnessItems[1].hex).toBe(WITNESS_SCRIPT_TIMELOCK);
  });
});
