import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sha256, utf8ToBytes, hexToBytes, bytesToHex } from '../../src/crypto/hash';
import { parseSecp256k1PublicKeyHex, SECP256K1_N } from '../../src/crypto/secp256k1';
import {
  bits2octetsRfc6979,
  computeTransactionSighash,
  generateRfc6979Nonce,
  isLowS,
  parseDerSignature,
  signAndVerifyEcdsa,
  signAndVerifySchnorrBip340,
  verifyEcdsaRaw,
  verifySchnorrBip340,
  type SighashBaseFlag,
} from '../../src/crypto/signatures';

function hex(bytes: Uint8Array): string {
  return bytesToHex(bytes);
}
function fromHex(s: string): Uint8Array {
  const r = hexToBytes(s);
  if (!r.bytes) throw new Error(r.error ?? 'hex tidak valid');
  return r.bytes;
}
function bigIntTo32(n: bigint): Uint8Array {
  const h = n.toString(16).padStart(64, '0');
  return fromHex(h);
}

describe('RFC 6979 bits2octets', () => {
  it('hash yang direduksi modulo n memberi hasil yang sama (h = n + 5 sama dengan h = 5)', () => {
    const h5 = bigIntTo32(5n);
    const hn5 = bigIntTo32(SECP256K1_N + 5n);
    expect(hex(bits2octetsRfc6979(hn5))).toBe(hex(bits2octetsRfc6979(h5)));
    expect(hex(bits2octetsRfc6979(h5))).toBe(
      '0000000000000000000000000000000000000000000000000000000000000005'
    );
  });

  it('vektor pin k untuk x=3 dan pesan sample/test', () => {
    const x3 = () => bigIntTo32(3n);
    expect(hex(bigIntTo32(generateRfc6979Nonce(x3(), sha256(utf8ToBytes('sample')))))).toBe(
      'cad0e1f0f25d175a52a197b2ef5b4360746ba65d2c4ad5e3668ae7964e97e7a2'
    );
    expect(hex(bigIntTo32(generateRfc6979Nonce(x3(), sha256(utf8ToBytes('test')))))).toBe(
      '5dff480e58eed7f5c5e2398021cc273cc68a3d4021cce5f5c538a97bde89c0db'
    );
  });

  it('vektor RFC 6979 klasik x=C9AF…6721, sample & test (Appendix A.2.1)', () => {
    const x = fromHex('c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721');
    expect(
      hex(bigIntTo32(generateRfc6979Nonce(x, sha256(utf8ToBytes('sample')))))
    ).toBe('a6e3c57dd01abe90086538398355dd4c3b17aa873382b0f24d6129493d8aad60');
    expect(
      hex(bigIntTo32(generateRfc6979Nonce(x, sha256(utf8ToBytes('test')))))
    ).toBe('d16b6ae827f17175e040871a1c7ec3500192c4c92677336ec2537acaee0008e0');
  });

  it('deterministik: pemanggilan berulang memberi k yang sama', () => {
    const x = bigIntTo32(3n);
    const h = sha256(utf8ToBytes('sample'));
    expect(generateRfc6979Nonce(x, h)).toBe(generateRfc6979Nonce(x, h));
  });
});

describe('ECDSA edukasi (pin priv=3, z=sha256(sample))', () => {
  const z = sha256(utf8ToBytes('sample'));
  const result = signAndVerifyEcdsa(3n, z);

  it('menghasilkan r, sLow, dan flag normalisasi sesuai pin', () => {
    expect(result.valid).toBe(true);
    expect(result.verifiedOk).toBe(true);
    expect(result.rHex).toBe(
      '5d034842695201d4cb9588ca252e82466c28d1d0e1f7eaf73140d9d3a52f7c6f'
    );
    expect(result.sRawHex).toBe(
      'c65f7f5d7f8d809ae20f83d21e63fce3482a24fce9c1a19cbb234f6bbde2acb0'
    );
    expect(result.sLowHex).toBe(
      '39a080a280727f651df07c2de19c031b7284b7e9c586fe9f04af0f2112539491'
    );
    expect(result.wasLowSNormApplied).toBe(true);
    expect(isLowS(BigInt('0x' + result.sLowHex))).toBe(true);
    expect(isLowS(BigInt('0x' + result.sRawHex))).toBe(false);
  });

  it('high-S (n - sLow) tetap terverifikasi matematis tetapi isLowS=false', () => {
    // Verifikasi matematis menerima kedua bentuk; low-S adalah konvensi
    // penanda tangan + aturan konsensus witness, bukan syarat matematika.
    const pk = parseSecp256k1PublicKeyHex(result.pubKeyCompressedHex);
    expect(pk.valid).toBe(true);
    const sLow = BigInt('0x' + result.sLowHex);
    const r = BigInt('0x' + result.rHex);
    expect(verifyEcdsaRaw(z, r, sLow, pk.point!)).toBe(true);
    expect(verifyEcdsaRaw(z, r, SECP256K1_N - sLow, pk.point!)).toBe(true);
    expect(isLowS(SECP256K1_N - sLow)).toBe(false);
    // 1 bit pesan diubah -> ECDSA menolak
    const tampered = new Uint8Array(z);
    tampered[0] ^= 0x01;
    expect(verifyEcdsaRaw(tampered, r, sLow, pk.point!)).toBe(false);
    // pubkey lain (G, k=1) -> menolak
    const gPk = parseSecp256k1PublicKeyHex(
      '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'
    );
    expect(verifyEcdsaRaw(z, r, sLow, gPk.point!)).toBe(false);
  });

  it('boundary: priv 0 dan n ditolak, n-1 valid dengan pubkey -G', () => {
    expect(signAndVerifyEcdsa(0n, z).valid).toBe(false);
    expect(signAndVerifyEcdsa(SECP256K1_N, z).valid).toBe(false);
    expect(signAndVerifyEcdsa(-1n, z).valid).toBe(false);
    const neg = signAndVerifyEcdsa(SECP256K1_N - 1n, z);
    expect(neg.valid).toBe(true);
    expect(neg.pubKeyCompressedHex.startsWith('03')).toBe(true);
    expect(neg.pubKeyCompressedHex.slice(2)).toBe(
      '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'
    );
  });

  it('parseDerSignature menerima DER dengan dan tanpa byte sighash', () => {
    const compact = parseDerSignature(fromHex(result.derCompactHex));
    const withByte = parseDerSignature(fromHex(result.derWithSighashHex));
    expect(compact).toEqual(withByte);
    expect(compact?.r.toString(16)).toBe(result.rHex.replace(/^0+/, ''));
    expect(compact?.s.toString(16)).toBe(result.sLowHex.replace(/^0+/, ''));
  });

  it('parseDerSignature menolak DER rusak', () => {
    expect(parseDerSignature(fromHex('3000'))).toBeNull();
    expect(parseDerSignature(fromHex('3045022100' + '11'.repeat(32) + '0220' + '22'.repeat(32)))).toBeNull();
    // r negatif (bit tinggi tanpa padding 0x00)
    const negR = '3044' + '0220' + 'ff'.repeat(32) + '0220' + '22'.repeat(32);
    expect(parseDerSignature(fromHex(negR))).toBeNull();
    // padding 0x00 tak perlu (byte berikut < 0x80)
    const badPad = '3045' + '0221' + '00' + '11'.repeat(32) + '0220' + '22'.repeat(32);
    expect(parseDerSignature(fromHex(badPad))).toBeNull();
  });

  it('verifyEcdsaRaw menolak r=0 / s=0', () => {
    const pk = parseSecp256k1PublicKeyHex(result.pubKeyCompressedHex);
    const r = BigInt('0x' + result.rHex);
    const s = BigInt('0x' + result.sLowHex);
    expect(verifyEcdsaRaw(z, 0n, s, pk.point!)).toBe(false);
    expect(verifyEcdsaRaw(z, r, 0n, pk.point!)).toBe(false);
    expect(verifyEcdsaRaw(z, SECP256K1_N, s, pk.point!)).toBe(false);
    expect(verifyEcdsaRaw(z, r, SECP256K1_N, pk.point!)).toBe(false);
  });
});

describe('BIP 340 Schnorr — vektor resmi (CSV bips)', () => {
  const csv = readFileSync(
    new URL('../fixtures/bip340-test-vectors.csv', import.meta.url),
    'utf8'
  );
  const lines = csv.trim().split(/\r?\n/).slice(1);
  const vectors = lines.map((line) => {
    const cols = line.split(',');
    return {
      index: Number(cols[0]),
      secret: cols[1] ?? '',
      pubkey: cols[2] ?? '',
      aux: cols[3] ?? '',
      message: cols[4] ?? '',
      signature: cols[5] ?? '',
      result: cols[6] ?? '',
    };
  });

  it('fixture memuat 19 vektor (0–18)', () => {
    expect(vectors).toHaveLength(19);
    expect(vectors.map((v) => v.index)).toEqual(
      Array.from({ length: 19 }, (_, i) => i)
    );
  });

  it('signing idx 0–3 dan 15–18 menghasilkan signature persis', () => {
    for (const v of vectors.filter((x) => x.secret !== '')) {
      const priv = BigInt('0x' + v.secret);
      const aux = v.aux === '' ? new Uint8Array(32) : fromHex(v.aux);
      const msg = v.message === '' ? new Uint8Array(0) : fromHex(v.message);
      const r = signAndVerifySchnorrBip340(priv, msg, aux);
      expect(r.valid, `idx ${v.index}`).toBe(true);
      expect(r.signature64Hex.toUpperCase(), `idx ${v.index}`).toBe(v.signature.toUpperCase());
      expect(r.xOnlyPubKeyHex.toUpperCase(), `idx ${v.index}`).toBe(v.pubkey.toUpperCase());
      expect(r.verifiedOk, `idx ${v.index}`).toBe(true);
    }
  });

  it('verify idx 4 TRUE', () => {
    const v = vectors[4];
    expect(v.result).toBe('TRUE');
    expect(
      verifySchnorrBip340(fromHex(v.pubkey), fromHex(v.message), fromHex(v.signature))
    ).toBe(true);
  });

  it('verify idx 5–14 FALSE sesuai alasan resmi', () => {
    for (const v of vectors.filter((x) => x.index >= 5 && x.index <= 14)) {
      expect(v.result).toBe('FALSE');
      expect(
        verifySchnorrBip340(fromHex(v.pubkey), fromHex(v.message), fromHex(v.signature)),
        `idx ${v.index}`
      ).toBe(false);
    }
  });

  it('pesan yang dibalik 1 bit ditolak Schnorr', () => {
    const v = vectors[0];
    const msg = fromHex(v.message);
    msg[0] ^= 0x01;
    expect(verifySchnorrBip340(fromHex(v.pubkey), msg, fromHex(v.signature))).toBe(false);
  });
});

describe('Sighash legacy / BIP 143 / BIP 341 (pin independen)', () => {
  const inputs = [
    {
      txidDisplayHex: 'aa'.repeat(32),
      vout: 1,
      amountSat: 50000,
      sequence: 0xfffffffd,
      scriptPubKeyHex: '76a914' + '11'.repeat(20) + '88ac',
    },
    {
      txidDisplayHex: 'bb'.repeat(32),
      vout: 0,
      amountSat: 30000,
      sequence: 0xffffffff,
      scriptPubKeyHex: '0014' + '22'.repeat(20),
    },
  ];
  const outputs = [
    { label: 'O0', amountSat: 40000, scriptPubKeyHex: '0014' + '33'.repeat(20) },
    { label: 'O1', amountSat: 5000, scriptPubKeyHex: '76a914' + '44'.repeat(20) + '88ac' },
  ];
  const scriptCodeHex = '76a914' + '11'.repeat(20) + '88ac';

  function hash(
    scheme: 'legacy' | 'bip143' | 'bip341',
    baseFlag: SighashBaseFlag,
    anyoneCanPay = false,
    inputIndex = 0,
    outs = outputs
  ) {
    return computeTransactionSighash({
      scheme,
      baseFlag,
      anyoneCanPay,
      version: 2,
      locktime: 0,
      inputIndex,
      inputs,
      outputs: outs,
      scriptCodeHex,
    });
  }

  it('pin legacy ALL / NONE / SINGLE / ALL|ACP', () => {
    expect(hash('legacy', 'ALL').sighashHex).toBe(
      '42965ebe3980f3be31623628469805c9e96bf35771b704f1b8c39b708bd59d85'
    );
    expect(hash('legacy', 'ALL').preimageByteLength).toBe(186);
    expect(hash('legacy', 'NONE').sighashHex).toBe(
      '5533b14ab327b1d424393037337a7fe145c2f62ebf23a8a91d794cf030c710ec'
    );
    expect(hash('legacy', 'NONE').preimageByteLength).toBe(121);
    expect(hash('legacy', 'SINGLE').sighashHex).toBe(
      'cfaa45f439b8dfe157cb2ebc9c929194ecb3592f53ea9698bdd487ac0a178491'
    );
    expect(hash('legacy', 'SINGLE').preimageByteLength).toBe(152);
    const acp = hash('legacy', 'ALL', true);
    expect(acp.sighashHex).toBe(
      '3b48a8f2d90f2abd8d1799948c36b26b9587599de1921b5b14c048870de25d87'
    );
    expect(acp.preimageByteLength).toBe(145);
    expect(acp.sighashTypeByte).toBe(0x81);
  });

  it('pin BIP 143 ALL dan BIP 341 DEFAULT/ALL|ACP', () => {
    expect(hash('bip143', 'ALL').sighashHex).toBe(
      '5ab2c1bdf9d06ab6e5c501b5909fbac842132a8a58ec5ff1bf6f0996c6d03a60'
    );
    expect(hash('bip143', 'ALL').preimageByteLength).toBe(182);
    expect(hash('bip143', 'NONE').sighashHex).toBe(
      '34ee4090d908f9df88ac9f3f215125eeb60896942f65c22595b9e1039d408576'
    );
    expect(hash('bip143', 'SINGLE').sighashHex).toBe(
      '90dcca77bb302eca7d0abc021c542ee276eead39dc1d2c809d6b8209ae913f5c'
    );
    expect(hash('bip341', 'DEFAULT').sighashHex).toBe(
      '574903b9ad786be44509458d80a152df539e600068f0676ac3138ce160eba8b5'
    );
    expect(hash('bip341', 'DEFAULT').preimageByteLength).toBe(175);
    expect(hash('bip341', 'SINGLE').sighashHex).toBe(
      'a955cbc5bd5fadcc3691321a2511cbf63fd0bfb912138156c0474d61661375cc'
    );
    expect(hash('bip341', 'ALL', true).sighashHex).toBe(
      '0b500411e1003d1b19d28dd3e2229d8014bba8d9d1a629e27a14fa4c1e4238b5'
    );
    expect(hash('bip341', 'ALL', true).preimageByteLength).toBe(117);
  });

  it('bug SIGHASH_SINGLE legacy: inputIndex tanpa output sejajar menghasilkan uint256(1)', () => {
    const oneOut = [outputs[0]];
    const legacy = hash('legacy', 'SINGLE', false, 1, oneOut);
    expect(legacy.sighashHex).toBe('01' + '00'.repeat(31));
    expect(legacy.preimageHex).toBe('');
    expect(legacy.preimageByteLength).toBe(0);
    // BIP 143 TIDAK punya bug uint256(1): hashOutputs untuk SINGLE tanpa
    // output sejajar adalah hash nol 32 byte, sehingga digest tetap terhitung
    // dari preimage BIP 143 utuh (pin independen python).
    const bip143 = hash('bip143', 'SINGLE', false, 1, oneOut);
    expect(bip143.sighashHex).toBe(
      '10c162f08a018be96ef1e7cf8ee084bea8a7864f3d6d74f919639d77b2a5542f'
    );
    expect(bip143.preimageByteLength).toBe(182);
    expect(bip143.sighashHex).not.toBe(legacy.sighashHex);
  });

  it('legacy DEFAULT memakai byte 0x00 sehingga digest berbeda dari ALL (0x01)', () => {
    const def = hash('legacy', 'DEFAULT');
    const all = hash('legacy', 'ALL');
    expect(def.sighashTypeByte).toBe(0x00);
    expect(all.sighashTypeByte).toBe(0x01);
    expect(def.sighashHex).not.toBe(all.sighashHex);
    expect(def.sighashLabel).toContain('DEFAULT');
  });

  it('skema berbeda menghasilkan digest berbeda untuk parameter sama', () => {
    const legacyAll = hash('legacy', 'ALL').sighashHex;
    const bip143All = hash('bip143', 'ALL').sighashHex;
    const bip341Default = hash('bip341', 'DEFAULT').sighashHex;
    expect(new Set([legacyAll, bip143All, bip341Default]).size).toBe(3);
  });
});
