import { describe, expect, it } from 'vitest';
import {
  SUPPORTED_OPCODES,
  UNSUPPORTED_OPCODES,
  castToBool,
  decodeScriptNum,
  encodeScriptNum,
  executeBitcoinScript,
  type ScriptExecutionContext,
} from '../../src/crypto/script';
import { hexToBytes, sha256, utf8ToBytes } from '../../src/crypto/hash';
import { parseSecp256k1PublicKeyHex } from '../../src/crypto/secp256k1';
import { signAndVerifyEcdsa, verifyEcdsaRaw } from '../../src/crypto/signatures';

const G_COMPRESSED = '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
// Practice DER signature (71 byte) + sighash byte 0x01, dipakai simulator sebagai contoh format.
const PRACTICE_SIG =
  '30440220' +
  '1111111111111111111111111111111111111111111111111111111111111111' +
  '0220' +
  '2222222222222222222222222222222222222222222222222222222222222222' +
  '01';

function ctx(partial: Partial<ScriptExecutionContext> = {}): ScriptExecutionContext {
  return {
    locktime: 0,
    sequence: 0xfffffffd,
    simulateValidSig: true,
    ...partial,
  };
}

describe('skrip sederhana berhasil dan gagal', () => {
  it('OP_1 berhasil; OP_0 gagal di pengecekan akhir', () => {
    expect(executeBitcoinScript('OP_1', '', ctx()).success).toBe(true);
    const fail = executeBitcoinScript('OP_0', '', ctx());
    expect(fail.success).toBe(false);
    expect(fail.finalErrorCode).toBe('SCRIPT_ERR_EVAL_FALSE');
  });

  it('stack underflow dilaporkan sebagai INVALID_STACK_OPERATION', () => {
    const r = executeBitcoinScript('OP_ADD', '', ctx());
    expect(r.success).toBe(false);
    expect(r.finalErrorCode).toBe('SCRIPT_ERR_INVALID_STACK_OPERATION');
  });

  it('opcode tak dikenal di tokenizer menghasilkan parse error, bukan eksekusi diam-diam', () => {
    const r = executeBitcoinScript('OP_CAT', '', ctx());
    expect(r.validParse).toBe(false);
  });
});

describe('CastToBool dan negative zero', () => {
  it('mengikuti aturan Bitcoin Core termasuk negative zero', () => {
    expect(castToBool(new Uint8Array([]))).toBe(false);
    expect(castToBool(hexToBytes('00').bytes!)).toBe(false);
    expect(castToBool(hexToBytes('80').bytes!)).toBe(false);
    expect(castToBool(hexToBytes('0080').bytes!)).toBe(false);
    expect(castToBool(hexToBytes('01').bytes!)).toBe(true);
    expect(castToBool(hexToBytes('0081').bytes!)).toBe(true);
    expect(castToBool(hexToBytes('ff').bytes!)).toBe(true);
  });
});

describe('ScriptNum minimal encoding', () => {
  it('encode/decode round-trip', () => {
    for (const n of [0, 1, -1, 127, -127, 128, -128, 840000, -840000]) {
      const enc = encodeScriptNum(n);
      expect(decodeScriptNum(enc, 5)).toEqual({ ok: true, value: n });
    }
  });

  it('encoding non-minimal dan negative zero ditolak', () => {
    expect(decodeScriptNum(hexToBytes('8000').bytes!)).toEqual({ ok: true, value: 128 }); // 0x0080 LE adalah encoding minimal untuk 128
    expect(decodeScriptNum(hexToBytes('80').bytes!).ok).toBe(false);
    expect(decodeScriptNum(hexToBytes('0100').bytes!).ok).toBe(false);
    expect(decodeScriptNum(hexToBytes('81808080').bytes!, 4)).toEqual({ ok: true, value: -8421505 }); // memang encoding minimal untuk -8421505
    expect(decodeScriptNum(hexToBytes('8180808080').bytes!, 4).ok).toBe(false);
  });
});

describe('CLTV (BIP 65)', () => {
  const locking = 'OP_CHECKLOCKTIMEVERIFY OP_DROP OP_1';

  it('lolos bila nLockTime >= syarat dan bertipe sama; nilai tetap di stack', () => {
    const r = executeBitcoinScript('840000', locking, ctx({ locktime: 840000 }));
    expect(r.success).toBe(true);
  });

  it('gagal bila nLockTime belum mencapai syarat', () => {
    const r = executeBitcoinScript('840000', locking, ctx({ locktime: 839999 }));
    expect(r.success).toBe(false);
    expect(r.finalErrorCode).toBe('SCRIPT_ERR_UNSATISFIED_LOCKTIME');
  });

  it('gagal bila tipe locktime tidak cocok (blok vs timestamp)', () => {
    const r = executeBitcoinScript('840000', locking, ctx({ locktime: 600_000_000 }));
    expect(r.success).toBe(false);
    expect(r.finalErrorMessage).toContain('tipe locktime berbeda');
  });

  it('gagal bila nSequence 0xffffffff menonaktifkan nLockTime', () => {
    const r = executeBitcoinScript('840000', locking, ctx({ locktime: 840000, sequence: 0xffffffff }));
    expect(r.success).toBe(false);
    expect(r.finalErrorMessage).toContain('0xffffffff');
  });
});

describe('CSV (BIP 112)', () => {
  const locking = 'OP_CHECKSEQUENCEVERIFY OP_DROP OP_1';

  it('lolos bila sequence relatif mencukupi (tipe blok)', () => {
    const r = executeBitcoinScript('10', locking, ctx({ sequence: 10 }));
    expect(r.success).toBe(true);
  });

  it('gagal bila sequence relatif belum mencukupi', () => {
    const r = executeBitcoinScript('10', locking, ctx({ sequence: 9 }));
    expect(r.success).toBe(false);
    expect(r.finalErrorCode).toBe('SCRIPT_ERR_UNSATISFIED_LOCKTIME');
  });

  it('disable flag pada nSequence membuat CSV menjadi no-op yang lolos', () => {
    const r = executeBitcoinScript('10', locking, ctx({ sequence: 0x80000000 | 10 }));
    expect(r.success).toBe(true);
  });

  it('gagal bila tipe sequence tidak cocok (skrip waktu vs sequence blok)', () => {
    const timeRequired = 0x00400000 + 10;
    const r = executeBitcoinScript(String(timeRequired), locking, ctx({ sequence: 10 }));
    expect(r.success).toBe(false);
    expect(r.finalErrorMessage).toContain('tipe sequence berbeda');
  });

  it('lolos untuk tipe waktu dengan satuan 512 detik', () => {
    const timeRequired = 0x00400000 + 10;
    const r = executeBitcoinScript(
      String(timeRequired),
      locking,
      ctx({ sequence: 0x00400000 | 12 })
    );
    expect(r.success).toBe(true);
  });

  it('alias OP_CSV bekerja sama dengan OP_CHECKSEQUENCEVERIFY', () => {
    const r = executeBitcoinScript('10', 'OP_CSV OP_DROP OP_1', ctx({ sequence: 10 }));
    expect(r.success).toBe(true);
  });
});

describe('OP_CHECKSIG mode edukasi (simulasi)', () => {
  const locking = 'OP_CHECKSIG';

  it('saklar simulasi menentukan hasil, dan hasilnya dinyatakan sebagai SIMULASI', () => {
    const ok = executeBitcoinScript(`${PRACTICE_SIG} ${G_COMPRESSED}`, locking, ctx({ simulateValidSig: true }));
    expect(ok.success).toBe(true);
    expect(ok.signatureMode).toBe('educational');
    const detail = ok.steps.map((s) => s.actionDetail).join(' ');
    expect(detail).toContain('MODE EDUKASI/SIMULASI');
    expect(detail).toContain('BUKAN verifikasi ECDSA');

    const no = executeBitcoinScript(`${PRACTICE_SIG} ${G_COMPRESSED}`, locking, ctx({ simulateValidSig: false }));
    expect(no.success).toBe(false);
  });

  it('pubkey di luar kurva tetap ditolak walau saklar simulasi menyala', () => {
    const badPub = `02${'00'.repeat(32)}`;
    const r = executeBitcoinScript(`${PRACTICE_SIG} ${badPub}`, locking, ctx({ simulateValidSig: true }));
    expect(r.success).toBe(false);
  });

  it('OP_CHECKSIGVERIFY gagal keras saat simulasi menolak', () => {
    const r = executeBitcoinScript(
      `${PRACTICE_SIG} ${G_COMPRESSED}`,
      'OP_CHECKSIGVERIFY OP_1',
      ctx({ simulateValidSig: false })
    );
    expect(r.success).toBe(false);
    expect(r.finalErrorCode).toBe('SCRIPT_ERR_CHECKSIGVERIFY');
  });
});

describe('OP_CHECKSIG mode verified (verifier nyata Modul 6)', () => {
  function makeRealSignature() {
    const msgHash = sha256(utf8ToBytes('sighash uji mode verified Prompt 4'));
    const signed = signAndVerifyEcdsa(3n, msgHash);
    expect(signed.valid).toBe(true);
    expect(signed.verifiedOk).toBe(true);
    return { msgHash, signed };
  }

  function derToRS(sigBytes: Uint8Array) {
    // Format simulator: DER (0x30 len 0x02 lenR R 0x02 lenS S) + 1 byte sighash.
    expect(sigBytes[0]).toBe(0x30);
    expect(sigBytes[2]).toBe(0x02);
    const lenR = sigBytes[3];
    const rHex = Buffer.from(sigBytes.slice(4, 4 + lenR)).toString('hex');
    const sMarker = 4 + lenR;
    expect(sigBytes[sMarker]).toBe(0x02);
    const lenS = sigBytes[sMarker + 1];
    const sHex = Buffer.from(sigBytes.slice(sMarker + 2, sMarker + 2 + lenS)).toString('hex');
    return { r: BigInt(`0x${rHex}`), s: BigInt(`0x${sHex}`) };
  }

  function realVerifier(expectedMsgHash: Uint8Array) {
    return (sigBytes: Uint8Array, pubkeyBytes: Uint8Array) => {
      const parsed = parseSecp256k1PublicKeyHex(Buffer.from(pubkeyBytes).toString('hex'));
      if (!parsed.valid || !parsed.point) return false;
      const { r, s } = derToRS(sigBytes);
      return verifyEcdsaRaw(expectedMsgHash, r, s, parsed.point);
    };
  }

  it('signature ECDSA nyata atas sighash yang benar diterima', () => {
    const { msgHash, signed } = makeRealSignature();
    const r = executeBitcoinScript(
      `${signed.derWithSighashHex} ${signed.pubKeyCompressedHex}`,
      'OP_CHECKSIG',
      ctx({ signatureMode: 'verified', simulateValidSig: false, verifySignature: realVerifier(msgHash) })
    );
    expect(r.signatureMode).toBe('verified');
    expect(r.success).toBe(true);
    expect(r.steps.map((s) => s.actionDetail).join(' ')).toContain('MODE VERIFIED');
  });

  it('signature yang sama ditolak terhadap sighash berbeda', () => {
    const { signed } = makeRealSignature();
    const otherMsg = sha256(utf8ToBytes('sighash lain yang salah'));
    const r = executeBitcoinScript(
      `${signed.derWithSighashHex} ${signed.pubKeyCompressedHex}`,
      'OP_CHECKSIG',
      ctx({ signatureMode: 'verified', simulateValidSig: true, verifySignature: realVerifier(otherMsg) })
    );
    expect(r.success).toBe(false);
  });

  it('mode verified tanpa verifier tidak pernah dianggap sah', () => {
    const { signed } = makeRealSignature();
    const r = executeBitcoinScript(
      `${signed.derWithSighashHex} ${signed.pubKeyCompressedHex}`,
      'OP_CHECKSIG',
      ctx({ signatureMode: 'verified', simulateValidSig: true })
    );
    expect(r.success).toBe(false);
    expect(r.steps.map((s) => s.actionDetail).join(' ')).toContain('verifier');

    const rv = executeBitcoinScript(
      `${signed.derWithSighashHex} ${signed.pubKeyCompressedHex}`,
      'OP_CHECKSIGVERIFY OP_1',
      ctx({ signatureMode: 'verified', simulateValidSig: true })
    );
    expect(rv.success).toBe(false);
    expect(rv.finalErrorCode).toBe('SCRIPT_ERR_CHECKSIGVERIFY');
  });
});

describe('batas script', () => {
  it('stack lebih dari 1000 elemen ditolak', () => {
    const unlocking = Array.from({ length: 1001 }, () => 'OP_1').join(' ');
    const r = executeBitcoinScript(unlocking, '', ctx());
    expect(r.success).toBe(false);
    // Batas elemen tercapai sebelum stack selesai diisi.
    expect(r.finalErrorCode).toBe('SCRIPT_ERR_STACK_SIZE');
  });

  it('elemen lebih dari 520 byte ditolak', () => {
    const big = `"${'a'.repeat(521)}"`;
    const r = executeBitcoinScript(big, 'OP_1', ctx());
    expect(r.success).toBe(false);
    expect(r.finalErrorCode).toBe('SCRIPT_ERR_PUSH_SIZE');
  });

  it('script gabungan lebih dari 10000 byte ditolak', () => {
    const locking = Array.from({ length: 10001 }, () => 'OP_NOP').join(' ');
    const r = executeBitcoinScript('OP_1', locking, ctx());
    expect(r.success).toBe(false);
    expect(r.finalErrorCode).toBe('SCRIPT_ERR_SCRIPT_TOO_LONG');
  });
});

describe('dokumentasi opcode', () => {
  it('daftar dukungan dan ketidakdukungan terisi dan konsisten', () => {
    expect(SUPPORTED_OPCODES).toContain('OP_CHECKSIG');
    expect(SUPPORTED_OPCODES).toContain('OP_CHECKSEQUENCEVERIFY');
    expect(SUPPORTED_OPCODES).toContain('OP_CHECKLOCKTIMEVERIFY');
    expect(SUPPORTED_OPCODES).not.toContain('OP_CSV'); // alias disaring, nama kanonis yang terdaftar.
    expect(UNSUPPORTED_OPCODES.length).toBeGreaterThan(0);
    expect(UNSUPPORTED_OPCODES.some((o) => o.name.includes('OP_CAT'))).toBe(true);
    for (const op of UNSUPPORTED_OPCODES) expect(op.reason.length).toBeGreaterThan(0);
  });
});
