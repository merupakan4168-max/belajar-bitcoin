import { describe, expect, it } from 'vitest';
import {
  BOLT3_MAX_COMMITMENT_INDEX,
  buildCommitmentOutputs,
  buildMultiHopHtlcRoute,
  calculateChannelReserveSat,
  describeCloseKind,
  derivePrivkeyFromBasepointSecret,
  derivePubkeyFromBasepoint,
  deriveRevocationPrivkey,
  deriveRevocationPubkey,
  evaluateChannelBreach,
  evaluateHtlcOutcome,
  generatePerCommitmentSecret,
  perCommitmentPointFromSecret,
  validateHtlcRouteDescent,
  verifyHtlcPreimage,
  type ChannelStateSnapshot,
} from '../../src/crypto/lightning';
import { bytesToHex, hexToBytes, sha256 } from '../../src/crypto/hash';
import { deriveSecp256k1Key } from '../../src/crypto/secp256k1';

// Vektor resmi BOLT #3 Appendix D (Generation Tests) & Appendix E (Key Derivation).
const APPENDIX_D: Array<{ seed: string; index: bigint; output: string }> = [
  {
    seed: '00'.repeat(32),
    index: 281474976710655n,
    output: '02a40c85b6f28da08dfdbe0926c53fab2de6d28c10301f8f7c4073d5e42e3148',
  },
  {
    seed: 'ff'.repeat(32),
    index: 281474976710655n,
    output: '7cc854b54e3e0dcdb010d7a3fee464a9687be6e8db3be6854c475621e007a5dc',
  },
  {
    seed: 'ff'.repeat(32),
    index: BigInt('0xaaaaaaaaaaa'), // 11 digit 'a' sesuai Appendix D (0xaaaaaaaaaaa)
    output: '56f4008fb007ca9acf0e15b054d5c9fd12ee06cea347914ddbaed70d1c13a528',
  },
  {
    seed: 'ff'.repeat(32),
    index: 0x555555555555n,
    output: '9015daaeb06dba4ccc05b91b2f73bd54405f2be9f217fbacd3c5ac2e62327d31',
  },
  {
    seed: '01'.repeat(32),
    index: 1n,
    output: '915c75942a26bb3a433a8ce2cb0427c29ec6c1775cfc78328b57f6ba7bfeaa9c',
  },
];

const BASE_SECRET = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
const PCP_SECRET = '1f1e1d1c1b1a191817161514131211100f0e0d0c0b0a09080706050403020100';
const BASE_POINT = '036d6caac248af96f6afa7f904f550253a0f3ef3f5aa2fe6838a95b216691468e2';
const PCP_POINT = '025f7117a78150fe2ef97db7cfc83bd57b2e2c0d0dd25eaf467a4a1c2a45ce1486';

describe('BOLT #3 per-commitment secret generation (Appendix D)', () => {
  it.each(APPENDIX_D)('seed $seed index $index cocok vektor resmi', ({ seed, index, output }) => {
    const result = generatePerCommitmentSecret(seed, index);
    expect(result.valid).toBe(true);
    expect(result.secretHex).toBe(output);
  });

  it('menolak seed bukan 32 byte dan indeks di luar 0..2^48-1', () => {
    expect(generatePerCommitmentSecret('00'.repeat(16), 1n).valid).toBe(false);
    expect(generatePerCommitmentSecret('00'.repeat(32), BOLT3_MAX_COMMITMENT_INDEX + 1n).valid).toBe(false);
    expect(generatePerCommitmentSecret('00'.repeat(32), -1n).valid).toBe(false);
    expect(generatePerCommitmentSecret('zz'.repeat(32), 1n).valid).toBe(false);
  });

  it('deterministik dan indeks berbeda menghasilkan secret berbeda', () => {
    const a = generatePerCommitmentSecret('11'.repeat(32), BOLT3_MAX_COMMITMENT_INDEX);
    const b = generatePerCommitmentSecret('11'.repeat(32), BOLT3_MAX_COMMITMENT_INDEX);
    const c = generatePerCommitmentSecret('11'.repeat(32), BOLT3_MAX_COMMITMENT_INDEX - 1n);
    expect(a.secretHex).toBe(b.secretHex);
    expect(a.secretHex).not.toBe(c.secretHex);
  });
});

describe('BOLT #3 key derivation (Appendix E)', () => {
  it('per_commitment_point = secret × G cocok vektor', () => {
    const result = perCommitmentPointFromSecret(PCP_SECRET);
    expect(result.valid).toBe(true);
    expect(result.pointHex).toBe(PCP_POINT);
  });

  it('localpubkey cocok vektor (pubkey = basepoint + SHA256(pcp||base)·G)', () => {
    const result = derivePubkeyFromBasepoint(PCP_POINT, BASE_POINT);
    expect(result.valid).toBe(true);
    expect(result.tweakHex).toBe('cbcdd70fcfad15ea8e9e5c5a12365cf00912504f08ce01593689dd426bca9ff0');
    expect(result.pubkeyHex).toBe('0235f2dbfaa89b57ec7b055afe29849ef7ddfeb1cefdb9ebdc43f5494984db29e5');
  });

  it('localprivkey cocok vektor dan menghasilkan pubkey yang sama', () => {
    const result = derivePrivkeyFromBasepointSecret(PCP_POINT, BASE_POINT, BASE_SECRET);
    expect(result.valid).toBe(true);
    expect(result.privkeyHex).toBe('cbced912d3b21bf196a766651e436aff192362621ce317704ea2f75d87e7be0f');
    const derived = deriveSecp256k1Key(BigInt(`0x${result.privkeyHex}`));
    expect(derived.compressedHex).toBe('0235f2dbfaa89b57ec7b055afe29849ef7ddfeb1cefdb9ebdc43f5494984db29e5');
  });

  it('revocationpubkey cocok vektor Appendix E', () => {
    const result = deriveRevocationPubkey(BASE_POINT, PCP_POINT);
    expect(result.valid).toBe(true);
    expect(result.pubkeyHex).toBe('02916e326636d19c33f13e8c0c3a03dd157f332f3e99c317c141dd865eb01f8ff0');
  });

  it('revocationprivkey cocok vektor dan menghasilkan revocationpubkey yang sama', () => {
    const result = deriveRevocationPrivkey(BASE_SECRET, PCP_SECRET, BASE_POINT, PCP_POINT);
    expect(result.valid).toBe(true);
    expect(result.privkeyHex).toBe('d09ffff62ddb2297ab000cc85bcb4283fdeb6aa052affbc9dddcf33b61078110');
    const derived = deriveSecp256k1Key(BigInt(`0x${result.privkeyHex}`));
    expect(derived.compressedHex).toBe('02916e326636d19c33f13e8c0c3a03dd157f332f3e99c317c141dd865eb01f8ff0');
  });

  it('menolak basepoint off-curve dan secret nol', () => {
    // G dengan y digeser +1 jelas di luar kurva.
    expect(derivePubkeyFromBasepoint(PCP_POINT, `04${'79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'}${'483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8'}1`).valid).toBe(false);
    expect(perCommitmentPointFromSecret('00'.repeat(32)).valid).toBe(false);
  });
});

describe('model output commitment & breach', () => {
  const states: ChannelStateSnapshot[] = [
    {
      commitmentIndex: 0,
      aliceSat: 700_000,
      bobSat: 300_000,
      revocationHashHex: '',
      lastAction: 'open',
    },
    {
      commitmentIndex: 5,
      aliceSat: 100_000,
      bobSat: 900_000,
      revocationHashHex: '',
      lastAction: 'pay',
    },
  ];

  it('memisahkan to_local revocable dan to_remote tidak dapat disapu', () => {
    const built = buildCommitmentOutputs({
      localBalanceSat: 700_000,
      remoteBalanceSat: 300_000,
      dustLimitSat: 546,
    });
    expect(built.outputs.map((o) => o.kind)).toEqual(['to_local', 'to_remote']);
    expect(built.outputs[0].sweepableOnBreach).toBe(true);
    expect(built.outputs[1].sweepableOnBreach).toBe(false);
    expect(built.totalIncludedSat).toBe(1_000_000);
  });

  it('output di bawah dust limit tidak dibuat dan dicatat sebagai trimmed', () => {
    const built = buildCommitmentOutputs({
      localBalanceSat: 100,
      remoteBalanceSat: 300_000,
      dustLimitSat: 546,
    });
    expect(built.outputs.map((o) => o.kind)).toEqual(['to_remote']);
    expect(built.trimmedSat).toBe(100);
  });

  it('breach Alice: hanya to_local Alice pada commitment lama yang dapat disapu, bukan seluruh kanal', () => {
    const breach = evaluateChannelBreach(states, 0, 'Alice');
    expect(breach.penaltyTriggered).toBe(true);
    expect(breach.sweepableSat).toBe(700_000);
    expect(breach.sweptSat).toBe(700_000);
    expect(breach.totalChannelSat).toBe(1_000_000);
    expect(breach.sweepableSat).not.toBe(breach.totalChannelSat);
    expect(breach.sweepableOutputs).toHaveLength(1);
    expect(breach.sweepableOutputs[0].kind).toBe('to_local');
    expect(breach.nonSweepableOutputs[0].kind).toBe('to_remote');
    expect(breach.summary).not.toContain('100%');
  });

  it('breach Bob dari state lama: yang disapu adalah to_local Bob (900k tidak ikut, hanya saldo Bob saat itu)', () => {
    const breach = evaluateChannelBreach(states, 0, 'Bob');
    expect(breach.sweepableSat).toBe(300_000); // bobSat pada state #0 adalah to_local Bob dari perspektif Bob
    expect(breach.honestParty).toBe('Alice');
  });

  it('siaran state terbaru tidak memicu penalty', () => {
    const breach = evaluateChannelBreach(states, 5, 'Alice');
    expect(breach.penaltyTriggered).toBe(false);
    expect(breach.sweepableSat).toBe(0);
  });

  it('output HTLC dari commitment yang disiarkan ikut terhitung bila diberikan eksplisit', () => {
    const { outputs } = buildCommitmentOutputs({
      localBalanceSat: 500_000,
      remoteBalanceSat: 400_000,
      offeredHtlcSat: 60_000,
      receivedHtlcSat: 40_000,
    });
    const breach = evaluateChannelBreach(states, 0, 'Alice', outputs);
    expect(breach.sweepableSat).toBe(500_000 + 60_000 + 40_000);
    expect(breach.sweepableOutputs.map((o) => o.kind)).toEqual([
      'to_local',
      'offered_htlc',
      'received_htlc',
    ]);
  });
});

describe('HTLC success/timeout & rute multi-hop', () => {
  const preimage = 'ab'.repeat(32);
  const paymentHash = bytesToHex(sha256(hexToBytes(preimage).bytes!));

  it('preimage valid sebelum CLTV -> success', () => {
    const result = evaluateHtlcOutcome({
      paymentHashHex: paymentHash,
      preimageHex: preimage,
      cltvExpiryHeight: 880_040,
      currentHeight: 880_000,
    });
    expect(result.outcome).toBe('success');
    expect(result.receiverCanClaim).toBe(true);
    expect(result.preimageValid).toBe(true);
  });

  it('preimage valid tetapi sesudah CLTV -> timeout (refund pengirim)', () => {
    const result = evaluateHtlcOutcome({
      paymentHashHex: paymentHash,
      preimageHex: preimage,
      cltvExpiryHeight: 880_040,
      currentHeight: 880_040,
    });
    expect(result.outcome).toBe('timeout');
    expect(result.senderRefunded).toBe(true);
  });

  it('preimage salah sebelum CLTV -> pending dan tidak dapat diklaim', () => {
    const result = evaluateHtlcOutcome({
      paymentHashHex: paymentHash,
      preimageHex: 'cd'.repeat(32),
      cltvExpiryHeight: 880_040,
      currentHeight: 880_000,
    });
    expect(result.outcome).toBe('pending');
    expect(result.preimageValid).toBe(false);
    expect(result.receiverCanClaim).toBe(false);
  });

  it('tanpa preimage sebelum CLTV -> pending terkunci', () => {
    const result = evaluateHtlcOutcome({
      paymentHashHex: paymentHash,
      cltvExpiryHeight: 880_040,
      currentHeight: 880_000,
    });
    expect(result.outcome).toBe('pending');
    expect(result.preimageValid).toBeNull();
  });

  it('verifyHtlcPreimage menolak hex rusak dan payment hash salah', () => {
    expect(verifyHtlcPreimage(preimage, paymentHash)).toBe(true);
    expect(verifyHtlcPreimage('zz', paymentHash)).toBe(false);
    expect(verifyHtlcPreimage(preimage, '00'.repeat(32))).toBe(false);
  });

  it('rute hasil builder memiliki CLTV menurun ketat dan lolos validasi turunan', () => {
    const route = buildMultiHopHtlcRoute('kopi-pagi-210000', 100_000, 880_000, 500);
    expect(route.hops.map((h) => h.cltvExpiryHeight)).toEqual([880_144, 880_084, 880_040]);
    expect(validateHtlcRouteDescent(route.hops).valid).toBe(true);
    // Preimage hasil builder memang membuka payment hash-nya.
    expect(verifyHtlcPreimage(route.preimageHex32, route.paymentHashHex32)).toBe(true);
  });

  it('validasi turunan menolak CLTV yang tidak menurun', () => {
    const route = buildMultiHopHtlcRoute('x', 100_000, 880_000, 500);
    const broken = route.hops.map((h, i) => (i === 2 ? { ...h, cltvExpiryHeight: 880_200 } : h));
    const result = validateHtlcRouteDescent(broken);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

describe('close type & channel reserve sebagai parameter', () => {
  it('cooperative close tidak butuh CSV dan tidak ada jalur penalty', () => {
    const desc = describeCloseKind('cooperative');
    expect(desc.requiresCounterpartySignature).toBe(true);
    expect(desc.csvDelayRequired).toBe(false);
    expect(desc.revokedStatePenaltyPossible).toBe(false);
  });

  it('force close butuh CSV dan penalty mungkin bila state dicabut disiarkan', () => {
    const desc = describeCloseKind('force');
    expect(desc.requiresCounterpartySignature).toBe(false);
    expect(desc.csvDelayRequired).toBe(true);
    expect(desc.revokedStatePenaltyPossible).toBe(true);
    expect(desc.onchainTransactions.length).toBeGreaterThan(1);
  });

  it('reserve dihitung dari persen parameter (floor), bukan konstanta', () => {
    expect(calculateChannelReserveSat(2_000_000, 1)).toBe(20_000);
    expect(calculateChannelReserveSat(2_000_000, 2)).toBe(40_000);
    expect(calculateChannelReserveSat(1_500_001, 1)).toBe(15_000);
    expect(calculateChannelReserveSat(2_000_000, 0)).toBe(0);
  });
});
