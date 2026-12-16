import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CURRICULUM_MODULES } from '../../src/data/curriculum';
import { GLOSSARY_ENTRIES, GLOSSARY_MODULE_FILTERS } from '../../src/data/glossaryIndex';
import { MODULE_BEGINNER_CONTENT } from '../../src/data/beginnerContent';
import { GUIDED_SCENARIOS } from '../../src/data/guidedScenarios';
import { MODULE_TECHNICAL_NOTES } from '../../src/data/technicalNotes';
import { MODULE1_QUIZ } from '../../src/data/module1Content';
import { MODULE2_QUIZ } from '../../src/data/module2Content';
import { MODULE3_QUIZ } from '../../src/data/module3Content';
import { MODULE4_QUIZ } from '../../src/data/module4Content';
import { MODULE5_QUIZ } from '../../src/data/module5Content';
import { MODULE6_QUIZ } from '../../src/data/module6Content';
import { MODULE7_QUIZ } from '../../src/data/module7Content';
import { MODULE8_QUIZ } from '../../src/data/module8Content';
import { MODULE9_QUIZ } from '../../src/data/module9Content';
import { MODULE10_QUIZ } from '../../src/data/module10Content';
import { MODULE11_QUIZ } from '../../src/data/module11Content';
import { MODULE12_QUIZ } from '../../src/data/module12Content';
import { bytesToHex, sha256, utf8ToBytes } from '../../src/crypto/hash';
import { deriveSecp256k1Key } from '../../src/crypto/secp256k1';
import { decodeBase58Check, decodeSegwitAddress } from '../../src/crypto/address';
import { buildPracticeTransaction } from '../../src/crypto/tx';
import { executeBitcoinScript } from '../../src/crypto/script';
import {
  computeTransactionSighash,
  signAndVerifySchnorrBip340,
} from '../../src/crypto/signatures';
import {
  computeTaprootScriptPath,
  verifyTaprootControlBlock,
} from '../../src/crypto/segwitTaproot';
import { assembleMempoolBlock, evaluateBip125Rbf, SEQUENCE_FINAL } from '../../src/crypto/mempool';
import { GENESIS_HEADER_INPUT, evaluateBlockHeaderPow } from '../../src/crypto/pow';
import { validateBlockConsensus, type SimulatedBlockValidationInput } from '../../src/crypto/consensus';
import {
  GENESIS_COINBASE_TXID_DISPLAY_HEX,
  GENESIS_HEADER_HEX,
  computeBip152ShortId,
} from '../../src/crypto/p2p';
import {
  BOLT3_DEMO_REVOCATION_BASEPOINT_HEX,
  BOLT3_DEMO_SEED_HEX,
  BOLT3_MAX_COMMITMENT_INDEX,
  deriveRevocationPubkey,
  generatePerCommitmentSecret,
  perCommitmentPointFromSecret,
} from '../../src/crypto/lightning';

const G_XONLY = '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const G_COMPRESSED = `02${G_XONLY}`;

function readSrc(rel: string): string {
  return readFileSync(new URL(`../../src/${rel}`, import.meta.url), 'utf8');
}

/**
 * Sprint 5 — regression smoke test lintas modul.
 * Suite per-modul di tests/crypto tetap menjadi sumber kebenaran detail;
 * file ini memastikan SELURUH modul tetap terhubung dan berfungsi
 * secara minimal (deteksi regresi silang), plus integritas konten.
 */
describe('integritas kurikulum dan konten 12 modul', () => {
  it('kurikulum berisi 12 modul aktif dengan slug unik dan referensi', () => {
    expect(CURRICULUM_MODULES).toHaveLength(12);
    expect(CURRICULUM_MODULES.map((m) => m.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(CURRICULUM_MODULES.every((m) => m.status === 'active')).toBe(true);
    expect(new Set(CURRICULUM_MODULES.map((m) => m.slug)).size).toBe(12);
    expect(CURRICULUM_MODULES.every((m) => m.references.length > 0)).toBe(true);
  });

  it('glosarium terindeks untuk semua modul tanpa duplikat (modul, istilah)', () => {
    expect(GLOSSARY_MODULE_FILTERS).toHaveLength(12);
    for (let moduleId = 1; moduleId <= 12; moduleId++) {
      const count = GLOSSARY_ENTRIES.filter((e) => e.moduleId === moduleId).length;
      expect(count, `modul ${moduleId} harus punya glosarium`).toBeGreaterThan(0);
    }
    const keys = GLOSSARY_ENTRIES.map((e) => `${e.moduleId}:${e.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(GLOSSARY_ENTRIES.length).toBeGreaterThanOrEqual(116);
  });

  it('lapisan pemula lengkap untuk 12 modul (cerita, 3 intisari, 2 mitos, 4 langkah skenario)', () => {
    for (let moduleId = 1; moduleId <= 12; moduleId++) {
      const beginner = MODULE_BEGINNER_CONTENT[moduleId];
      expect(beginner, `beginner modul ${moduleId}`).toBeDefined();
      expect(beginner.storyBody.length).toBeGreaterThan(0);
      expect(beginner.takeaways).toHaveLength(3);
      expect(beginner.myths).toHaveLength(2);

      const scenario = GUIDED_SCENARIOS[moduleId];
      expect(scenario, `skenario modul ${moduleId}`).toBeDefined();
      expect(scenario.steps).toHaveLength(4);
      expect(new Set(scenario.steps.map((s) => s.id)).size).toBe(4);
    }
  });

  it('catatan teknis dan bank kuis lengkap untuk 12 modul', () => {
    const quizBanks = [
      MODULE1_QUIZ, MODULE2_QUIZ, MODULE3_QUIZ, MODULE4_QUIZ, MODULE5_QUIZ, MODULE6_QUIZ,
      MODULE7_QUIZ, MODULE8_QUIZ, MODULE9_QUIZ, MODULE10_QUIZ, MODULE11_QUIZ, MODULE12_QUIZ,
    ];
    for (let moduleId = 1; moduleId <= 12; moduleId++) {
      const note = MODULE_TECHNICAL_NOTES[moduleId];
      expect(note, `catatan teknis modul ${moduleId}`).toBeDefined();
      expect(note.coreFunctions.length).toBeGreaterThan(0);
      expect(note.standards.length).toBeGreaterThan(0);
      expect(note.exactMatches.length).toBeGreaterThan(0);
      expect(note.learningAdjustments.length).toBeGreaterThan(0);

      const quiz = quizBanks[moduleId - 1];
      expect(quiz.length, `kuis modul ${moduleId}`).toBeGreaterThanOrEqual(3);
      expect(quiz.every((q) => q.options.length === 4)).toBe(true);
      expect(quiz.every((q) => q.correctIndex >= 0 && q.correctIndex < q.options.length)).toBe(true);
      expect(new Set(quiz.map((q) => q.id)).size).toBe(quiz.length);
    }
  });
});

describe('smoke crypto lintas modul (jalur utama tetap berfungsi)', () => {
  it('M1 hash: SHA-256("abc") cocok vektor FIPS', () => {
    expect(bytesToHex(sha256(utf8ToBytes('abc')))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('M2 secp256k1: k=1 menghasilkan titik generator G', () => {
    const derived = deriveSecp256k1Key(1n);
    expect(derived.valid).toBe(true);
    expect(derived.compressedHex).toBe(G_COMPRESSED);
  });

  it('M3 alamat: genesis P2PKH dan P2WPKH BIP 173 terdecode valid', () => {
    const legacy = decodeBase58Check('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa');
    expect(legacy.valid).toBe(true);
    expect(legacy.payloadHex).toBe('62e907b15cbf27d5425399ebf6f0fb50ebb88f18');

    const segwit = decodeSegwitAddress('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4');
    expect(segwit.valid).toBe(true);
    expect(segwit.programHex).toBe('751e76e8199196d454941c45d1b3a323f1433bd6');
  });

  it('M4 transaksi: transaksi praktik SegWit terparse, TXID != WTXID', () => {
    const built = buildPracticeTransaction({
      selectedUtxos: [
        {
          id: 'u1',
          label: 'UTXO uji smoke',
          txid: '22'.repeat(32),
          vout: 0,
          amountSat: 100_000n,
          type: 'P2WPKH',
          address: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
        },
      ],
      recipientAddress: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
      sendSat: 50_000n,
      feeSat: 1_000n,
      changeAddress: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
      includeSampleWitness: true,
    });
    expect(built.valid).toBe(true);
    expect(built.parsed?.valid).toBe(true);
    expect(built.parsed?.isSegwit).toBe(true);
    expect(built.parsed?.txid).not.toBe(built.parsed?.wtxid);
  });

  it('M5 script: OP_1 berhasil dan OP_0 gagal eval-false', () => {
    const ctx = { locktime: 0, sequence: 0xfffffffd, simulateValidSig: true };
    expect(executeBitcoinScript('OP_1', '', ctx).success).toBe(true);
    const fail = executeBitcoinScript('OP_0', '', ctx);
    expect(fail.success).toBe(false);
    expect(fail.finalErrorCode).toBe('SCRIPT_ERR_EVAL_FALSE');
    expect(fail.signatureMode).toBe('educational');
  });

  it('M6 signature: Schnorr BIP 340 vektor #0 dan sighash legacy terpin', () => {
    const signed = signAndVerifySchnorrBip340(3n, new Uint8Array(32));
    expect(signed.valid).toBe(true);
    expect(signed.verifiedOk).toBe(true);
    expect(signed.signature64Hex).toBe(
      'e907831f80848d1069a5371b402410364bdf1c5f8307b0084c55f1ce2dca821525f66a4a85ea8b71e482a74f382d2ce5ebeee8fdb2172f477df4900d310536c0',
    );

    const sighash = computeTransactionSighash({
      scheme: 'legacy',
      baseFlag: 'ALL',
      anyoneCanPay: false,
      version: 2,
      locktime: 0,
      inputIndex: 0,
      inputs: [
        {
          txidDisplayHex: 'aa'.repeat(32),
          vout: 1,
          amountSat: 50000,
          sequence: 0xfffffffd,
          scriptPubKeyHex: '76a914' + '11'.repeat(20) + '88ac',
        },
      ],
      outputs: [
        { label: 'O0', amountSat: 40000, scriptPubKeyHex: '0014' + '33'.repeat(20) },
        { label: 'O1', amountSat: 5000, scriptPubKeyHex: '76a914' + '44'.repeat(20) + '88ac' },
      ],
      scriptCodeHex: '76a914' + '11'.repeat(20) + '88ac',
    });
    expect(sighash.scheme).toBe('legacy');
    expect(sighash.sighashHex).toMatch(/^[0-9a-f]{64}$/);
  });

  it('M7 Taproot: script-path valid dan control block terverifikasi', () => {
    const r = computeTaprootScriptPath(G_XONLY, [`20${G_XONLY}ac`]);
    expect(r.valid).toBe(true);
    expect(r.paymentAddress.startsWith('bc1p')).toBe(true);
    expect(r.witnessSignatureIsDemo).toBe(true);
    const check = verifyTaprootControlBlock({
      leafHashHex: r.leaves[0].leafHashHex,
      controlBlockHex: r.controlBlockHex,
      outputKeyXOnlyHex: r.tweakedPubkeyXOnlyHex,
    });
    expect(check.valid).toBe(true);
  });

  it('M8 mempool: assemble berlabel policy dan Full-RBF menerima tx final berfee cukup', () => {
    const assembled = assembleMempoolBlock(
      [{ id: 'a', label: 'A', vBytes: 141, feeSat: 2820, signalsRbf: true }],
      10_000,
    );
    expect(assembled.includedCount).toBe(1);
    expect(assembled.policyNote).toContain('bukan konsensus');

    const fullRbf = evaluateBip125Rbf({
      originalVBytes: 141,
      originalFeeSat: 1410,
      originalSequence: SEQUENCE_FINAL,
      evictedChildCount: 0,
      evictedChildFeeSat: 0,
      evictedChildVBytes: 0,
      addsUnconfirmedInput: false,
      replacementVBytes: 141,
      replacementFeeSat: 2820,
      mode: 'full-rbf',
    });
    expect(fullRbf.mode).toBe('full-rbf');
    expect(fullRbf.accepted).toBe(true);
  });

  it('M9 PoW: header Genesis memenuhi target mainnet-limit', () => {
    const r = evaluateBlockHeaderPow(GENESIS_HEADER_INPUT, 'mainnet-limit');
    expect(r.valid).toBe(true);
    expect(r.mode).toBe('mainnet-limit');
    expect(r.meetsTarget).toBe(true);
  });

  it('M10 konsensus: model simulasi lolos tetapi tidak pernah mengklaim consensusValidated', () => {
    const validBlock: SimulatedBlockValidationInput = {
      height: 840_005,
      headerPowValid: true,
      blockWeight: 3_880_000,
      sigopsCost: 14_200,
      txCount: 6,
      hasCoinbaseFirst: true,
      hasExtraCoinbase: false,
      duplicateTxidInBlock: false,
      merkleRootOverrideBad: false,
      nTime: 1_713_601_200,
      medianTimePast: 1_713_598_200,
      networkAdjustedTime: 1_713_601_300,
      bip34HeightValid: true,
      nonFinalTxPresent: false,
      missingOrDoubleSpentUtxo: false,
      oldestSpentCoinbaseAge: 105,
      spendsCoinbaseUtxo: true,
      totalInputsSat: 250_000_000,
      totalRegularOutputsSat: 235_000_000,
      coinbaseClaimSat: 312_500_000 + 15_000_000,
    };
    const report = validateBlockConsensus(validBlock);
    expect(report.accepted).toBe(true);
    expect(report.isSimulation).toBe(true);
    expect(report.consensusValidated).toBe(false);
  });

  it('M11 P2P: Short ID BIP 152 SipHash untuk Genesis terpin', () => {
    const r = computeBip152ShortId({
      headerHex: GENESIS_HEADER_HEX,
      nonce: 0n,
      txidDisplayHex: GENESIS_COINBASE_TXID_DISPLAY_HEX,
    });
    expect(r.valid).toBe(true);
    expect(r.shortIdHex6).toBe('d3ba0ccd4266');
  });

  it('M12 Lightning: derivasi BOLT #3 menghasilkan secret, point, dan revocation pubkey', () => {
    const secret = generatePerCommitmentSecret(BOLT3_DEMO_SEED_HEX, BOLT3_MAX_COMMITMENT_INDEX);
    expect(secret.valid).toBe(true);
    const point = perCommitmentPointFromSecret(secret.secretHex);
    expect(point.valid).toBe(true);
    expect(point.pointHex).toMatch(/^0[23][0-9a-f]{64}$/);
    const revocation = deriveRevocationPubkey(BOLT3_DEMO_REVOCATION_BASEPOINT_HEX, point.pointHex);
    expect(revocation.valid).toBe(true);
    expect(revocation.pubkeyHex).toMatch(/^0[23][0-9a-f]{64}$/);
  });
});

describe('regresi aksesibilitas Sprint 5 (penjaga statis)', () => {
  it('App menyediakan skip-link, target #konten, dan ErrorBoundary untuk area lazy', () => {
    const app = readSrc('App.tsx');
    expect(app).toContain('Lewati ke konten utama');
    expect(app).toContain('id="konten"');
    expect(app).toContain('<ErrorBoundary');
    expect(app).toContain('</ErrorBoundary>');
  });

  it('input Modul 6 terasosiasi label secara programatis', () => {
    const sim = readSrc('components/module6/SignatureSimulator.tsx');
    for (const id of [
      'm6-output-0', 'm6-output-1', 'm6-locktime',
      'm6-demo-priv', 'm6-demo-nonce', 'm6-reuse-msg1', 'm6-reuse-msg2',
    ]) {
      expect(sim, `htmlFor ${id}`).toContain(`htmlFor="${id}"`);
      expect(sim, `id ${id}`).toContain(`id="${id}"`);
    }
    expect(sim).toContain('aria-label="Pesan transaksi kustom untuk ditandatangani"');
  });

  it('dialog glosarium memindahkan fokus ke tombol tutup saat dibuka', () => {
    const glossary = readSrc('components/module1/GlossarySection.tsx');
    expect(glossary).toContain('autoFocus aria-label="Tutup popup glosarium"');
  });

  it('panel catatan teknis tidak lagi mengklaim umum 100% sama dan tidak menaruh heading di dalam button', () => {
    const panel = readSrc('components/TechnicalAccuracyPanel.tsx');
    expect(panel).not.toContain('100% Sama dengan Cara Kerja Bitcoin Asli');
    expect(panel).not.toContain('<h3');
  });

  it('istilah skenario Modul 10 tidak lagi menyebut preset blok sah / pipeline Bitcoin Core', () => {
    const scenarios = readSrc('data/guidedScenarios.ts');
    expect(scenarios).not.toContain('Jalankan preset blok sah');
    expect(scenarios).not.toContain('pipeline validasi Bitcoin Core,');
    expect(scenarios).toContain('bukan validator Bitcoin Core');
  });
});
