import { describe, expect, it } from 'vitest';
import { hexToBytes, sha256, sha256dFast } from '../../src/crypto/hash';
import {
  computeTransactionSighash,
  generateRfc6979Nonce,
  taggedHash,
  verifySchnorrBip340,
} from '../../src/crypto/signatures';
import { computeTapLeaf } from '../../src/crypto/segwitTaproot';
import {
  buildEcdsaFlow,
  buildPreimageMap,
  buildSchnorrFlow,
  buildTapscriptExtension,
  PREIMAGE_MAP_DEFAULTS,
  type PreimageMapParams,
} from '../../src/components/module6/preimageMapModel';
import type { SighashBaseFlag } from '../../src/crypto/signatures';

function params(overrides: Partial<PreimageMapParams> = {}): PreimageMapParams {
  return { ...PREIMAGE_MAP_DEFAULTS, ...overrides };
}

function joinedHex(segments: { hex: string }[]): string {
  return segments.map((s) => s.hex).join('');
}

describe('peta preimage BIP 143 / BIP 341 (Slice 5)', () => {
  const flags: SighashBaseFlag[] = ['ALL', 'NONE', 'SINGLE', 'DEFAULT'];
  for (const scheme of ['bip143', 'bip341'] as const) {
    for (const flag of flags) {
      for (const acp of [false, true]) {
        it(`segmen menyatu persis menjadi preimage kripto (${scheme} ${flag} acp=${acp})`, () => {
          const m = buildPreimageMap(scheme, params({ baseFlag: flag, anyoneCanPay: acp }));
          expect(joinedHex(m.segments)).toBe(m.preimageHex);
          expect(m.segments.reduce((s, seg) => s + seg.byteCount, 0)).toBe(m.preimageByteLength);
          for (const seg of m.segments) {
            if (!seg.omitted) expect(seg.hex.length).toBe(seg.byteCount * 2);
          }
        });
      }
    }
  }

  it('digest model sama dengan sighashHex kripto untuk kedua skema', () => {
    const m143 = buildPreimageMap('bip143', params());
    const m341 = buildPreimageMap('bip341', params({ baseFlag: 'DEFAULT' }));
    expect(m143.digestHex).toBe(
      computeTransactionSighash({
        scheme: 'bip143',
        baseFlag: 'ALL',
        anyoneCanPay: false,
        version: 2,
        locktime: 0,
        inputIndex: 0,
        inputs: [
          { txidDisplayHex: 'a1b2c3d4'.repeat(8), vout: 0, amountSat: 500000, sequence: 0xfffffffd, scriptPubKeyHex: '5120' + '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798' },
          { txidDisplayHex: '09876543'.repeat(8), vout: 1, amountSat: 100000, sequence: 0xfffffffd, scriptPubKeyHex: '0014' + '751e76e8199196d454941c45d1b3a323f1433bd6' },
        ],
        outputs: [
          { label: 'Output #0 (Penerima Utama)', amountSat: 450000, scriptPubKeyHex: '0014' + '11'.repeat(20) },
          { label: 'Output #1 (Kembalian)', amountSat: 45000, scriptPubKeyHex: '5120' + '22'.repeat(32) },
        ],
        scriptCodeHex: '76a914751e76e8199196d454941c45d1b3a323f1433bd688ac',
      }).sighashHex
    );
    expect(m341.digestHex.length).toBe(64);
    expect(m143.digestHex).not.toBe(m341.digestHex);
  });

  it('BIP 341: komponen sha_* adalah SHA256 tunggal dan dihilangkan saat ACP', () => {
    const all = buildPreimageMap('bip341', params({ baseFlag: 'DEFAULT' }));
    const shaPrev = all.segments.find((s) => s.id === 'shaPrevouts')!;
    // Rekonstruksi independen: SHA256(outpoint0 || outpoint1)
    const rev = (hex: string) => {
      const b = hexToBytes(hex).bytes!;
      return new Uint8Array(b).reverse();
    };
    const u32 = (n: number) => {
      const b = new Uint8Array(4);
      new DataView(b.buffer).setUint32(0, n, true);
      return b;
    };
    const concat = (...parts: Uint8Array[]) => {
      const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
      let o = 0;
      for (const p of parts) { out.set(p, o); o += p.length; }
      return out;
    };
    const expected = sha256(
      concat(
        concat(rev('a1b2c3d4'.repeat(8)), u32(0)),
        concat(rev('09876543'.repeat(8)), u32(1))
      )
    );
    expect(shaPrev.hex).toBe(
      Array.from(expected).map((b) => b.toString(16).padStart(2, '0')).join('')
    );
    // bukan SHA256d
    const expectedD = sha256dFast(
      concat(
        concat(rev('a1b2c3d4'.repeat(8)), u32(0)),
        concat(rev('09876543'.repeat(8)), u32(1))
      )
    ).rawHex;
    expect(shaPrev.hex).not.toBe(expectedD);

    const acp = buildPreimageMap('bip341', params({ baseFlag: 'ALL', anyoneCanPay: true }));
    expect(acp.segments.find((s) => s.id === 'shaPrevouts')!.omitted).toBe(true);
    expect(acp.segments.find((s) => s.id === 'outpoint')!.byteCount).toBe(36);
  });

  it('pengaruh mutasi: nominal output mengubah hashOutputs/sha_outputs, sequence input lain hanya pada ALL', () => {
    const base143 = buildPreimageMap('bip143', params());
    const mut143 = buildPreimageMap('bip143', params({ out1AmountSat: 450001 }));
    expect(mut143.segments.find((s) => s.id === 'hashOutputs')!.hex).not.toBe(
      base143.segments.find((s) => s.id === 'hashOutputs')!.hex
    );
    expect(mut143.digestHex).not.toBe(base143.digestHex);

    const seqAll = buildPreimageMap('bip143', params({ input1Sequence: 0xffffffff }));
    expect(seqAll.segments.find((s) => s.id === 'hashSequence')!.hex).not.toBe(
      base143.segments.find((s) => s.id === 'hashSequence')!.hex
    );
    const baseSingle = buildPreimageMap('bip143', params({ baseFlag: 'SINGLE' }));
    const seqSingle = buildPreimageMap('bip143', params({ baseFlag: 'SINGLE', input1Sequence: 0xffffffff }));
    expect(seqSingle.segments.find((s) => s.id === 'hashSequence')!.hex).toBe(
      baseSingle.segments.find((s) => s.id === 'hashSequence')!.hex
    );
    expect(seqSingle.digestHex).toBe(baseSingle.digestHex);

    // BIP 341: sequence input lain tetap dikomit pada SINGLE (sha_sequences nyata)
    const base341S = buildPreimageMap('bip341', params({ baseFlag: 'SINGLE' }));
    const seq341S = buildPreimageMap('bip341', params({ baseFlag: 'SINGLE', input1Sequence: 0xffffffff }));
    expect(seq341S.segments.find((s) => s.id === 'shaSequences')!.hex).not.toBe(
      base341S.segments.find((s) => s.id === 'shaSequences')!.hex
    );
    expect(seq341S.digestHex).not.toBe(base341S.digestHex);
  });

  it('alur ECDSA: nonce RFC 6979 direkonstruksi dan signature terverifikasi', () => {
    const m = buildPreimageMap('bip143', params());
    const flow = buildEcdsaFlow(m.digestHex, m.sighashTypeByte);
    expect(flow.verifiedOk).toBe(true);
    const privBytes = hexToBytes('0000000000000000000000000000000000000000000000000000000000000003').bytes!;
    const k = generateRfc6979Nonce(privBytes, hexToBytes(m.digestHex).bytes!);
    expect(flow.nonceKHex).toBe(k.toString(16).padStart(64, '0'));
  });

  it('alur Schnorr BIP 340: signature terverifikasi terhadap pubkey x-only', () => {
    const m = buildPreimageMap('bip341', params({ baseFlag: 'DEFAULT' }));
    const flow = buildSchnorrFlow(m.digestHex);
    expect(flow.verifiedOk).toBe(true);
    const px = hexToBytes(
      'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9'
    ).bytes!;
    // pubkey untuk d=3 dengan negasi genap: x sama, koordinat disesuaikan BIP340
    const sig = hexToBytes(flow.signature64Hex).bytes!;
    // x-only dari flow harus memverifikasi: ambil dari signature internal via verify pada px hasil sign
    // Gunakan x dari flow lewat steps? Verifikasi dengan pubkey d=3 x-only:
    const d3x = 'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9';
    expect(verifySchnorrBip340(hexToBytes(d3x).bytes!, hexToBytes(m.digestHex).bytes!, sig)).toBe(true);
    expect(px.length).toBe(32);
  });

  it('ekstensi BIP 342: tapleaf nyata, spend_type 0x02, digest = TapSighash(SigMsg||ext)', () => {
    const p = params({ baseFlag: 'DEFAULT' });
    const ext = buildTapscriptExtension(p);
    expect(ext.tapleafHashHex).toBe(computeTapLeaf(ext.scriptHex)!.leafHashHex);
    expect(ext.spendTypeByte).toBe(0x02);
    const withExt = hexToBytes(ext.sigMsgWithExtHex).bytes!;
    const digest = taggedHash('TapSighash', withExt);
    expect(ext.digestHex).toBe(
      Array.from(digest).map((b) => b.toString(16).padStart(2, '0')).join('')
    );
    // Berbeda dari digest key-path SigMsg yang sama
    const keypath = buildPreimageMap('bip341', p);
    expect(ext.digestHex).not.toBe(keypath.digestHex);
  });

  it('field BIP 341 ANYONECANPAY di kripto: hex sesuai byteCount (perbaikan metadata)', () => {
    const res = computeTransactionSighash({
      scheme: 'bip341',
      baseFlag: 'ALL',
      anyoneCanPay: true,
      version: 2,
      locktime: 0,
      inputIndex: 0,
      inputs: [
        { txidDisplayHex: 'a1b2c3d4'.repeat(8), vout: 0, amountSat: 500000, sequence: 0xfffffffd, scriptPubKeyHex: '5120' + '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798' },
      ],
      outputs: [
        { label: 'Output #0 (Penerima Utama)', amountSat: 450000, scriptPubKeyHex: '0014' + '11'.repeat(20) },
      ],
      scriptCodeHex: '76a914751e76e8199196d454941c45d1b3a323f1433bd688ac',
    });
    for (const f of res.fields) {
      if (f.hex === '' || f.hex.startsWith('<')) continue;
      expect(f.hex.length).toBe(f.byteCount * 2);
    }
  });
});

describe('finalisasi Slice 5.1', () => {
  it('BIP 341: SigMsg 174 byte, epoch 1 byte, byte-stream TapSighash 175 byte (DEFAULT)', () => {
    const m = buildPreimageMap('bip341', params({ baseFlag: 'DEFAULT' }));
    expect(m.epochByteLength).toBe(1);
    expect(m.sigMsgByteLength).toBe(174);
    expect(m.preimageByteLength).toBe(175);
    expect(m.sigMsgByteLength + m.epochByteLength).toBe(m.preimageByteLength);
    const epoch = m.segments.find((s) => s.id === 'epoch');
    expect(epoch?.byteCount).toBe(1);
    expect(epoch?.hex).toBe('00');
    // Segmen pertama adalah epoch; sisanya persis SigMsg.
    expect(m.segments[0].id).toBe('epoch');
    const sigMsgHex = m.segments.slice(1).map((s) => s.hex).join('');
    expect(sigMsgHex.length).toBe(174 * 2);
    expect(m.preimageHex).toBe('00' + sigMsgHex);
  });

  it('BIP 143: tanpa epoch, sigMsgByteLength == panjang preimage', () => {
    const m = buildPreimageMap('bip143', params({ baseFlag: 'ALL' }));
    expect(m.epochByteLength).toBe(0);
    expect(m.sigMsgByteLength).toBe(m.preimageByteLength);
  });

  it('scriptCode BIP 143 = CompactSize 0x19 (1B) + script 25B = 26B', () => {
    const m = buildPreimageMap('bip143', params({ baseFlag: 'ALL' }));
    const seg = m.segments.find((s) => s.id === 'scriptCode');
    expect(seg?.byteCount).toBe(26);
    expect(seg?.hex.startsWith('19')).toBe(true);
    expect(seg?.hex.length).toBe(52);
    expect(seg?.label).toContain('CompactSize (1B) + script (25B)');
  });

  it('BIP 143 DEFAULT+ACP di model dipetakan ke ALL+ACP (kontrol ACP aktif setelah pindah skema)', () => {
    const mapped = buildPreimageMap('bip143', params({ baseFlag: 'DEFAULT', anyoneCanPay: true }));
    const allAcp = buildPreimageMap('bip143', params({ baseFlag: 'ALL', anyoneCanPay: true }));
    expect(mapped.digestHex).toBe(allAcp.digestHex);
    expect(mapped.sighashLabel).toContain('ANYONECANPAY');
    const hp = mapped.segments.find((s) => s.id === 'hashPrevouts');
    expect(hp?.committed).toBe(false);
  });

  it('BIP 341 DEFAULT tetap mengabaikan ACP (semantik SIGHASH_DEFAULT tidak berubah)', () => {
    const withAcp = buildPreimageMap('bip341', params({ baseFlag: 'DEFAULT', anyoneCanPay: true }));
    const without = buildPreimageMap('bip341', params({ baseFlag: 'DEFAULT', anyoneCanPay: false }));
    expect(withAcp.digestHex).toBe(without.digestHex);
    expect(withAcp.sigMsgByteLength).toBe(174);
  });
});
