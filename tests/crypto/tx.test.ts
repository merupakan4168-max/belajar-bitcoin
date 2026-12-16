import { describe, expect, it } from 'vitest';
import {
  MAX_MONEY_SATOSHIS,
  buildPracticeTransaction,
  decodeTransaction,
  estimateDustThresholdSat,
  isDustOutput,
  parseRawTransaction,
  readCompactSize,
  validateTransactionStructure,
  writeCompactSize,
  writeUint32LE,
  writeUint64LE,
  type ParsedTransaction,
} from '../../src/crypto/tx';
import { bytesToHex, hexToBytes } from '../../src/crypto/hash';

const GENESIS_P2PKH = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
const P2WPKH_ADDR = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const P2PKH_SPK = '76a91462e907b15cbf27d5425399ebf6f0fb50ebb88f1888ac';

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((a, c) => a + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const part of parts) {
    out.set(part, off);
    off += part.length;
  }
  return out;
}

interface CraftInput {
  prevTxidHex?: string;
  vout?: number;
  sequence?: number;
}

interface CraftOutput {
  valueSat: bigint;
  scriptPubKeyHex: string;
}

/** Rakit transaksi legacy manual untuk kasus tepi (nilai ekstrem, duplikat, dsb.). */
function craftLegacyTx(inputs: CraftInput[], outputs: CraftOutput[]): string {
  const parts: Uint8Array[] = [writeUint32LE(2), writeCompactSize(inputs.length)];
  for (const inp of inputs) {
    const prev = hexToBytes(inp.prevTxidHex ?? '11'.repeat(32)).bytes!;
    parts.push(new Uint8Array([...prev].reverse())); // wire format little-endian
    parts.push(writeUint32LE(inp.vout ?? 0));
    parts.push(writeCompactSize(0));
    parts.push(writeUint32LE(inp.sequence ?? 0xffffffff));
  }
  parts.push(writeCompactSize(outputs.length));
  for (const out of outputs) {
    parts.push(writeUint64LE(out.valueSat));
    const spk = hexToBytes(out.scriptPubKeyHex).bytes!;
    parts.push(writeCompactSize(spk.length), spk);
  }
  parts.push(writeUint32LE(0));
  return bytesToHex(concat(...parts));
}

function craftSegwitTxHex(): string {
  const built = buildPracticeTransaction({
    selectedUtxos: [
      {
        id: 'u1',
        label: 'UTXO uji',
        txid: '22'.repeat(32),
        vout: 0,
        amountSat: 100_000n,
        type: 'P2WPKH',
        address: P2WPKH_ADDR,
      },
    ],
    recipientAddress: P2WPKH_ADDR,
    sendSat: 50_000n,
    feeSat: 1_000n,
    changeAddress: P2WPKH_ADDR,
    includeSampleWitness: true,
  });
  if (!built.valid || !built.parsed?.valid) throw new Error(built.error ?? 'build gagal');
  return built.parsed.rawHex;
}

describe('parseRawTransaction: legacy dan SegWit', () => {
  it('transaksi legacy tanpa witness terparse dengan weight = 4 × ukuran', () => {
    const hex = craftLegacyTx([{}], [{ valueSat: 1000n, scriptPubKeyHex: P2PKH_SPK }]);
    const parsed = parseRawTransaction(hex);
    expect(parsed.valid).toBe(true);
    expect(parsed.isSegwit).toBe(false);
    expect(parsed.witnessBytes).toBe(0);
    expect(parsed.weightUnits).toBe(parsed.totalBytes * 4);
    expect(parsed.vBytes).toBe(parsed.totalBytes);
    expect(parsed.txid).toBe(parsed.wtxid);
    expect(parsed.outputs[0]?.decodedAddress).toBe(GENESIS_P2PKH);
  });

  it('transaksi SegWit: TXID berbeda dari WTXID dan weight memakai diskon witness', () => {
    const parsed = parseRawTransaction(craftSegwitTxHex());
    expect(parsed.valid).toBe(true);
    expect(parsed.isSegwit).toBe(true);
    expect(parsed.txid).not.toBe(parsed.wtxid);
    expect(parsed.weightUnits).toBe(parsed.baseBytes * 3 + parsed.totalBytes);
    expect(parsed.vBytes).toBe(Math.ceil(parsed.weightUnits / 4));
    expect(parsed.inputs[0]?.witnessItems.length).toBeGreaterThan(0);
  });

  it('decodeTransaction adalah lapisan presentasi atas parser yang sama', () => {
    const hex = craftLegacyTx([{}], [{ valueSat: 1n, scriptPubKeyHex: P2PKH_SPK }]);
    expect(decodeTransaction(hex).txid).toBe(parseRawTransaction(hex).txid);
  });

  it('serialisasi malformed (terpotong / byte berlebih / hex rusak) ditolak sebagai parse error', () => {
    const hex = craftLegacyTx([{}], [{ valueSat: 1n, scriptPubKeyHex: P2PKH_SPK }]);
    expect(parseRawTransaction(hex.slice(0, -8)).valid).toBe(false);
    expect(parseRawTransaction(`${hex}00`).valid).toBe(false);
    expect(parseRawTransaction('zz'.repeat(20)).valid).toBe(false);
    expect(parseRawTransaction('').valid).toBe(false);
  });
});

describe('CompactSize kanonis', () => {
  it('readCompactSize menandai canonical dengan benar untuk semua lebar', () => {
    const cases: Array<{ hex: string; value: number; canonical: boolean }> = [
      { hex: 'fc', value: 252, canonical: true },
      { hex: 'fdfc0000'.slice(0, 0) + 'fdfc00', value: 252, canonical: false },
      { hex: 'fdfd00', value: 253, canonical: true },
      { hex: 'feffff0000', value: 0xffff, canonical: false },
      { hex: 'fe00000100', value: 0x10000, canonical: true },
      { hex: 'ff0000000001000000', value: 0x100000000, canonical: true },
      { hex: 'ff' + 'ffffffff' + '00000000', value: 0xffffffff, canonical: false },
      { hex: 'ff0100000001000000', value: 0x100000001, canonical: true },
    ];
    for (const c of cases) {
      const bytes = hexToBytes(c.hex).bytes!;
      const res = readCompactSize(bytes, 0);
      expect(res.value).toBe(c.value);
      expect(res.canonical).toBe(c.canonical);
    }
  });

  it('parser menolak vin_count non-kanonis', () => {
    const parts: Uint8Array[] = [
      writeUint32LE(2),
      new Uint8Array([0xfd, 0x01, 0x00]), // nilai 1 tetapi ditulis 3 byte
      hexToBytes('11'.repeat(32)).bytes!,
      writeUint32LE(0),
      writeCompactSize(0),
      writeUint32LE(0xffffffff),
      writeCompactSize(1),
      writeUint64LE(1n),
      writeCompactSize(0),
      writeUint32LE(0),
    ];
    const parsed = parseRawTransaction(bytesToHex(concat(...parts)));
    expect(parsed.valid).toBe(false);
    expect(parsed.error).toContain('non-kanonis');
  });

  it('parser menolak panjang scriptPubKey non-kanonis', () => {
    const spk = hexToBytes(P2PKH_SPK).bytes!;
    const parts: Uint8Array[] = [
      writeUint32LE(2),
      writeCompactSize(1),
      hexToBytes('11'.repeat(32)).bytes!,
      writeUint32LE(0),
      writeCompactSize(0),
      writeUint32LE(0xffffffff),
      writeCompactSize(1),
      writeUint64LE(1n),
      new Uint8Array([0xfd, spk.length, 0x00]), // 25 ditulis 3 byte
      spk,
      writeUint32LE(0),
    ];
    const parsed = parseRawTransaction(bytesToHex(concat(...parts)));
    expect(parsed.valid).toBe(false);
    expect(parsed.error).toContain('non-kanonis');
  });
});

describe('validateTransactionStructure (bukan konsensus)', () => {
  function structured(hex: string) {
    return validateTransactionStructure(parseRawTransaction(hex));
  }

  it('transaksi normal lolos struktur dan dinyatakan bukan consensusValidated', () => {
    const r = structured(craftLegacyTx([{}], [{ valueSat: 500n, scriptPubKeyHex: P2PKH_SPK }]));
    expect(r.valid).toBe(true);
    expect(r.consensusValidated).toBe(false);
    expect(r.totalOutputSatoshis).toBe(500n);
    expect(r.maxMoneySatoshis).toBe(MAX_MONEY_SATOSHIS);
  });

  it('output bernilai nol lolos (tidak dilarang struktur), nilai 0 tetap tercatat', () => {
    const r = structured(craftLegacyTx([{}], [{ valueSat: 0n, scriptPubKeyHex: P2PKH_SPK }]));
    expect(r.errors.join(' ')).not.toContain('MAX_MONEY');
    expect(r.totalOutputSatoshis).toBe(0n);
  });

  it('satu output melebihi MAX_MONEY ditolak', () => {
    const tooBig = MAX_MONEY_SATOSHIS + 1n;
    const r = structured(craftLegacyTx([{}], [{ valueSat: tooBig, scriptPubKeyHex: P2PKH_SPK }]));
    expect(r.valid).toBe(false);
    expect(r.errors.join(' ')).toContain('MAX_MONEY');
  });

  it('total beberapa output melebihi MAX_MONEY ditolak', () => {
    const half = MAX_MONEY_SATOSHIS / 2n + 1n;
    const r = structured(
      craftLegacyTx(
        [{}],
        [
          { valueSat: half, scriptPubKeyHex: P2PKH_SPK },
          { valueSat: half, scriptPubKeyHex: P2PKH_SPK },
        ]
      )
    );
    expect(r.valid).toBe(false);
    expect(r.errors.join(' ')).toContain('Total output');
  });

  it('input ganda (outpoint sama) ditolak', () => {
    const r = structured(
      craftLegacyTx([{}, {}], [{ valueSat: 1n, scriptPubKeyHex: P2PKH_SPK }])
    );
    expect(r.valid).toBe(false);
    expect(r.errors.join(' ')).toContain('mendup likasi'.replace(' ', ''));
  });

  it('hasil parse gagal menghasilkan error struktur yang jelas', () => {
    const bad: ParsedTransaction = parseRawTransaction('00'.repeat(5));
    const r = validateTransactionStructure(bad);
    expect(r.valid).toBe(false);
  });
});

describe('dust sebagai kebijakan mempool (bukan konsensus)', () => {
  const P2WPKH_SPK = '0014751e76e8199196d454941c45d1b3a323f1433bd6';
  const P2TR_SPK =
    '5120e0aa6c195e1649b0b22ad1a4a8ad418c4610a69ee08595eea5b57830d99a0e08';

  it('P2PKH pada 1 sat/vB berada pada ambang klasik 546 sat', () => {
    expect(estimateDustThresholdSat(P2PKH_SPK, 1)).toBe(546n);
    expect(isDustOutput(545n, P2PKH_SPK, 1)).toBe(true);
    expect(isDustOutput(546n, P2PKH_SPK, 1)).toBe(false);
  });

  it('ambang naik sebanding fee relay: 3 sat/vB untuk P2PKH adalah 1638 sat', () => {
    expect(estimateDustThresholdSat(P2PKH_SPK, 3)).toBe(1638n);
    expect(isDustOutput(546n, P2PKH_SPK, 3)).toBe(true);
  });

  it('P2WPKH dan P2TR memakai ukuran input belanja yang lebih kecil dari legacy', () => {
    // P2WPKH: output 31 byte + input 67 -> (98)*3*1 = 294
    expect(estimateDustThresholdSat(P2WPKH_SPK, 1)).toBe(294n);
    // P2TR: output 43 byte (8 nilai + 1 CompactSize + 34 spk) + input 57 -> (100)*3*1 = 300
    expect(estimateDustThresholdSat(P2TR_SPK, 1)).toBe(300n);
  });

  it('OP_RETURN bukan dust (provably unspendable) dan hex rusak menghasilkan null', () => {
    expect(estimateDustThresholdSat('6a04deadbeef', 1)).toBeNull();
    expect(isDustOutput(1n, '6a04deadbeef', 1)).toBe(false);
    expect(estimateDustThresholdSat('zz', 1)).toBeNull();
  });
});

describe('klasifikasi scriptPubKey network-aware', () => {
  it('testnet: alamat P2PKH hasil klasifikasi memakai prefix testnet', () => {
    const hex = craftLegacyTx([{}], [{ valueSat: 1n, scriptPubKeyHex: P2PKH_SPK }]);
    const mainnet = parseRawTransaction(hex, 'mainnet');
    const testnet = parseRawTransaction(hex, 'testnet');
    expect(mainnet.outputs[0]?.decodedAddress).toBe(GENESIS_P2PKH);
    expect(testnet.outputs[0]?.decodedAddress).not.toBe(GENESIS_P2PKH);
    expect(testnet.outputs[0]?.decodedAddress).toMatch(/^[mn]/);
  });
});
