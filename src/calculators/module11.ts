import {
  calculateCompactBlockSavings,
  MAX_BLOCK_RELAY_ONLY,
  MAX_INBOUND_CONNECTIONS,
  MAX_OUTBOUND_FULL_RELAY,
  MAX_TOTAL_OUTBOUND,
} from '../crypto/p2p';
import type { CalculatorDefinition, CalcResult } from './types';

const integerFormatter = new Intl.NumberFormat('id-ID');

function fmt(value: number): string {
  return integerFormatter.format(value);
}

function readInteger(
  values: Record<string, string>,
  id: string
): { value: number | null; error?: string } {
  const raw = (values[id] ?? '').trim();
  if (raw === '') return { value: null, error: 'Wajib diisi.' };
  const value = Number(raw);
  if (!Number.isFinite(value)) return { value: null, error: 'Harus berupa angka.' };
  if (!Number.isInteger(value)) return { value: null, error: 'Harus bilangan bulat.' };
  return { value };
}

function emptyResult(error: string, fieldErrors: Record<string, string>): CalcResult {
  return {
    headline: [
      { label: 'Blok utuh (Legacy)', value: '—', unit: 'KB' },
      { label: 'Compact Block (BIP 152)', value: '—', unit: 'KB' },
      { label: 'Hemat bandwidth', value: '—', unit: '%' },
      { label: 'Batas slot peer', value: '—', unit: 'peer' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

export const MODULE11_CALCULATOR: CalculatorDefinition = {
  id: 'm11-p2p',
  moduleId: 11,
  title: 'Hitung Efisiensi Compact Block (BIP 152) & Kapasitas Peer Node',
  subtitle: 'Modul 11 — Jaringan P2P & Penemuan Peer',
  description:
    'Bandingkan konsumsi bandwidth saat menyebarkan blok penuh vs Compact Block (short TXID 6-byte BIP 152) serta hitung total kapasitas slot koneksi peer Bitcoin Core.',
  fields: [
    {
      id: 'txCount',
      label: 'Jumlah transaksi di dalam blok',
      type: 'number',
      unit: 'tx',
      defaultValue: '3000',
      min: 1,
      max: 20000,
      step: 100,
      hint: 'Blok Bitcoin modern rata-rata berisi 2.500–3.800 transaksi.',
    },
    {
      id: 'avgTxBytes',
      label: 'Rata-rata ukuran satu transaksi',
      type: 'number',
      unit: 'byte',
      defaultValue: '420',
      min: 120,
      max: 10000,
      step: 10,
      hint: 'Transaksi SegWit/Taproot umum berukuran sekitar 220–500 byte.',
    },
    {
      id: 'mempoolHitPercent',
      label: 'Kecocokan mempool peer (Cache Hit)',
      type: 'number',
      unit: '%',
      defaultValue: '98',
      min: 0,
      max: 100,
      step: 1,
      hint: 'Jika 98% TXID sudah ada di mempool penerima, hanya 2% transaksi yang perlu diminta ulang.',
    },
    {
      id: 'maxConnections',
      label: 'Batas maxconnections Bitcoin Core',
      type: 'number',
      unit: 'peer',
      defaultValue: '125',
      min: 10,
      max: 1000,
      step: 5,
      hint: 'Default Bitcoin Core = 125 peer (10 outbound + 115 inbound).',
    },
  ],
  presets: [
    {
      id: 'typical-bip152',
      label: 'Blok Normal (3.000 tx, 98% hit)',
      values: { txCount: '3000', avgTxBytes: '420', mempoolHitPercent: '98', maxConnections: '125' },
    },
    {
      id: 'high-bandwidth-perfect',
      label: 'Mempool Sinkron 100% (18 KB)',
      values: { txCount: '3200', avgTxBytes: '450', mempoolHitPercent: '100', maxConnections: '125' },
    },
    {
      id: 'cold-mempool',
      label: 'Node Baru / Mempool Kosong (20% hit)',
      values: { txCount: '2500', avgTxBytes: '400', mempoolHitPercent: '20', maxConnections: '125' },
    },
    {
      id: 'public-archival-node',
      label: 'Node Publik Kapasitas Besar (300 peer)',
      values: { txCount: '3500', avgTxBytes: '430', mempoolHitPercent: '97', maxConnections: '300' },
    },
  ],
  compute(values) {
    const tx = readInteger(values, 'txCount');
    const avg = readInteger(values, 'avgTxBytes');
    const hit = readInteger(values, 'mempoolHitPercent');
    const maxConn = readInteger(values, 'maxConnections');

    const fieldErrors: Record<string, string> = {};
    if (tx.error) fieldErrors.txCount = tx.error;
    if (avg.error) fieldErrors.avgTxBytes = avg.error;
    if (hit.error) fieldErrors.mempoolHitPercent = hit.error;
    if (maxConn.error) fieldErrors.maxConnections = maxConn.error;

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Periksa kolom angka yang bertanda merah.', fieldErrors);
    }

    if (tx.value! < 1) fieldErrors.txCount = 'Minimal 1 transaksi.';
    if (avg.value! < 120) fieldErrors.avgTxBytes = 'Minimal 120 byte.';
    if (hit.value! < 0 || hit.value! > 100) fieldErrors.mempoolHitPercent = 'Harus antara 0–100%.';
    if (maxConn.value! < MAX_TOTAL_OUTBOUND) {
      fieldErrors.maxConnections = `Minimal ${MAX_TOTAL_OUTBOUND} agar slot outbound terpenuhi.`;
    }

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Ada nilai di luar rentang yang valid.', fieldErrors);
    }

    const savings = calculateCompactBlockSavings(tx.value!, avg.value!, hit.value!);
    const inboundSlots = Math.max(0, maxConn.value! - MAX_TOTAL_OUTBOUND);
    const missingCount = Math.round(((tx.value! - 1) * (100 - hit.value!)) / 100);

    return {
      headline: [
        {
          label: 'Blok utuh (Legacy)',
          value: (savings.legacyFullBlockBytes / 1000).toFixed(1),
          unit: 'KB',
          hint: `${fmt(savings.legacyFullBlockBytes)} byte dikirim ulang`,
        },
        {
          label: 'Compact Block (BIP 152)',
          value: (savings.totalCompactBytes / 1000).toFixed(1),
          unit: 'KB',
          hint: `Header+ShortID ${(savings.compactHeaderAndShortIdsBytes / 1000).toFixed(1)} KB`,
        },
        {
          label: 'Hemat bandwidth',
          value: savings.bandwidthSavedPercent.toFixed(1),
          unit: '%',
          hint: `${fmt(savings.bandwidthSavedBytes)} byte dihemat`,
        },
        {
          label: 'Slot peer node',
          value: fmt(maxConn.value!),
          unit: 'peer',
          hint: `${MAX_TOTAL_OUTBOUND} outbound + ${fmt(inboundSlots)} inbound`,
        },
      ],
      highlight: {
        label: 'Ringkasan Penyebaran Blok BIP 152 & Topologi Node',
        value: `Hemat ${savings.bandwidthSavedPercent.toFixed(1)}% Bandwidth · Sisa Permintaan Ulang ${fmt(missingCount)} Tx`,
        hint: `Default Bitcoin Core membuka ${MAX_OUTBOUND_FULL_RELAY} outbound full-relay + ${MAX_BLOCK_RELAY_ONLY} block-relay-only + hingga ${fmt(inboundSlots)} inbound.`,
      },
      steps: [
        {
          title: 'Hitung ukuran blok utuh tanpa BIP 152 (Relay Lama)',
          formula: 'legacyBytes = 80 B header + 3 B CompactSize + (txCount × avgTxBytes)',
          substitution: `83 + (${fmt(tx.value!)} × ${fmt(avg.value!)})`,
          result: `${fmt(savings.legacyFullBlockBytes)} byte (${(savings.legacyFullBlockBytes / 1000).toFixed(2)} KB)`,
        },
        {
          title: 'Hitung pesan cmpctblock (Short TXID 6 byte)',
          formula: 'cmpctBytes = 80 + 8 + 3 + (txCount − 1) × 6 + 210 B coinbase',
          substitution: `91 + (${fmt(tx.value! - 1)} × 6) + 210`,
          result: `${fmt(savings.compactHeaderAndShortIdsBytes)} byte (~${(savings.compactHeaderAndShortIdsBytes / 1000).toFixed(2)} KB)`,
          tone: 'good',
        },
        {
          title: 'Tambahkan transaksi yang belum ada di mempool (blocktxn)',
          formula: 'missingBytes = missingTx × avgTxBytes + overhead getblocktxn',
          substitution: `${fmt(missingCount)} tx hilang × ${fmt(avg.value!)} byte`,
          result:
            missingCount === 0
              ? '0 byte (0 RTT — mempool 100% sinkron!)'
              : `${fmt(savings.missingTxRoundTripBytes)} byte`,
          tone: hit.value! >= 95 ? 'good' : 'warn',
        },
        {
          title: 'Alokasi slot koneksi outbound vs inbound (src/net.cpp)',
          formula: 'inboundSlots = maxconnections − (8 full-relay + 2 block-relay-only)',
          substitution: `${fmt(maxConn.value!)} − (${MAX_OUTBOUND_FULL_RELAY} + ${MAX_BLOCK_RELAY_ONLY})`,
          result: `${MAX_TOTAL_OUTBOUND} outbound + ${fmt(inboundSlots)} inbound (default: ${MAX_INBOUND_CONNECTIONS} inbound)`,
        },
      ],
      details: [
        `Blok utuh = ${fmt(savings.legacyFullBlockBytes)} B · Compact Block total = ${fmt(savings.totalCompactBytes)} B.`,
        `Penghematan bersih = ${fmt(savings.bandwidthSavedBytes)} B (${savings.bandwidthSavedPercent.toFixed(2)}%).`,
        `Contoh Short ID 6-byte BIP 152 (SipHash-2-4 nyata atas TXID coinbase Genesis, nonce 0): 0x${savings.shortIdExampleHex6} (SipHash penuh 0x${savings.shortIdSipHashHex16}).`,
        `Asumsi model: header 80 B + nonce 8 B + CompactSize panjang short ID (3 B untuk >=253 short ID) + 6 B per short ID + prefilled coinbase diasumsikan 210 B (bukan konstanta protokol). Transaksi hilang diasumsikan ${fmt(savings.missingTxCount)} dari hit-rate yang dimasukkan.`,
        `Perkiraan false-match acak: ≈ ${savings.estimatedRandomFalseMatches.toExponential(2)} kejadian per blok (asumsi: kandidat mempool = txCount, dibanding 2^48); indikasi tabrakan cukup untuk meminta ulang via getblocktxn.`,
        `Slot outbound otomatis (${MAX_OUTBOUND_FULL_RELAY} full-relay + ${MAX_BLOCK_RELAY_ONLY} block-relay-only) lebih dipercaya node daripada koneksi inbound pasif.`,
      ],
      note: `Penghematan dihitung dari komponen aktual untuk input Anda: blok utuh ${fmt(savings.legacyFullBlockBytes)} byte vs compact ${fmt(savings.totalCompactBytes)} byte (${savings.bandwidthSavedPercent.toFixed(1)}% hemat). Angka ini berubah mengikuti txCount, ukuran rata-rata, dan hit-rate mempool — bukan persentase tetap.`,
    };
  },
};
