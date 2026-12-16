import {
  calculateChannelReserveSat,
  calculateL2ScalingAmortization,
  L1_AVG_SEGWIT_TX_VB,
  LN_CHANNEL_OPEN_VB,
  LN_COOP_CLOSE_VB,
} from '../crypto/lightning';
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
      { label: 'Total biaya L1 murni', value: '—', unit: 'sat' },
      { label: 'Total biaya L1 kanal', value: '—', unit: 'sat' },
      { label: 'Hemat ruang blok', value: '—', unit: '%' },
      { label: 'Channel reserve (parameter)', value: '—', unit: 'sat' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

export const MODULE12_CALCULATOR: CalculatorDefinition = {
  id: 'm12-lightning',
  moduleId: 12,
  title: 'Hitung Amortisasi Ruang Blok Layer 2, Reserve Parameter, & Fee Multi-Hop',
  subtitle: 'Modul 12 — Skalabilitas & Lightning Network',
  description:
    'Bandingkan total biaya dan vByte bila semua transaksi dilakukan di Layer 1 vs diselesaikan lewat 1 siklus Channel Lightning (buka + tutup kooperatif), ditambah channel reserve parameter BOLT #2 (dinegosiasikan, bukan universal) dan biaya routing.',
  fields: [
    {
      id: 'channelCapacitySat',
      label: 'Kapasitas Payment Channel (2-of-2)',
      type: 'number',
      unit: 'satoshi',
      defaultValue: '2000000',
      min: 20000,
      step: 50000,
      hint: 'Contoh: 2.000.000 satoshi (0,02 BTC). Kapasitas dipakai untuk menghitung reserve pada field persen di bawah.',
    },
    {
      id: 'reservePercent',
      label: 'Channel reserve (persen kapasitas)',
      type: 'number',
      unit: '%',
      defaultValue: '1',
      min: 0,
      max: 100,
      step: 1,
      hint: 'Parameter channel_reserve_satoshis yang dinegosiasikan kedua pihak (BOLT #2) — sering 1%, bukan angka universal.',
    },
    {
      id: 'offchainPayments',
      label: 'Jumlah pembayaran off-chain di dalam kanal',
      type: 'number',
      unit: 'pembayaran',
      defaultValue: '500',
      min: 1,
      max: 100000,
      step: 10,
      hint: 'Berapa kali Alice dan Bob bertransaksi sebelum menutup kanal.',
    },
    {
      id: 'feeRateSatVb',
      label: 'Fee rate Layer 1 saat membuka/menutup kanal',
      type: 'number',
      unit: 'sat/vB',
      defaultValue: '25',
      min: 1,
      max: 1000,
      step: 1,
      hint: 'Semakin padat mempool L1, semakin besar keunggulan efisiensi kanal L2.',
    },
    {
      id: 'paymentAmountSat',
      label: 'Nominal per pembayaran untuk simulasi fee routing',
      type: 'number',
      unit: 'satoshi',
      defaultValue: '50000',
      min: 100,
      step: 1000,
      hint: 'Dipakai untuk menghitung biaya routing 3 hop (1 sat base + 500 ppm per hop).',
    },
  ],
  presets: [
    {
      id: 'cafe-500',
      label: 'Pembayaran Harian (500× · 25 sat/vB)',
      values: {
        channelCapacitySat: '2000000',
        reservePercent: '1',
        offchainPayments: '500',
        feeRateSatVb: '25',
        paymentAmountSat: '50000',
      },
    },
    {
      id: 'mempool-spike',
      label: 'Saat Mempool Padat (1.000× · 85 sat/vB)',
      values: {
        channelCapacitySat: '5000000',
        reservePercent: '1',
        offchainPayments: '1000',
        feeRateSatVb: '85',
        paymentAmountSat: '100000',
      },
    },
    {
      id: 'micro-stream',
      label: 'Mikropembayaran Streaming (5.000× · 15 sat/vB)',
      values: {
        channelCapacitySat: '1000000',
        reservePercent: '2',
        offchainPayments: '5000',
        feeRateSatVb: '15',
        paymentAmountSat: '1000',
      },
    },
    {
      id: 'too-few-tx',
      label: 'Kanal Dibuka Untuk 2 Tx Saja (Tidak Efisien)',
      values: {
        channelCapacitySat: '500000',
        reservePercent: '1',
        offchainPayments: '2',
        feeRateSatVb: '20',
        paymentAmountSat: '25000',
      },
    },
  ],
  compute(values) {
    const cap = readInteger(values, 'channelCapacitySat');
    const reservePct = readInteger(values, 'reservePercent');
    const count = readInteger(values, 'offchainPayments');
    const rate = readInteger(values, 'feeRateSatVb');
    const amount = readInteger(values, 'paymentAmountSat');

    const fieldErrors: Record<string, string> = {};
    if (cap.error) fieldErrors.channelCapacitySat = cap.error;
    if (reservePct.error) fieldErrors.reservePercent = reservePct.error;
    if (count.error) fieldErrors.offchainPayments = count.error;
    if (rate.error) fieldErrors.feeRateSatVb = rate.error;
    if (amount.error) fieldErrors.paymentAmountSat = amount.error;

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Periksa kolom angka yang bertanda merah.', fieldErrors);
    }

    if (cap.value! < 20000) fieldErrors.channelCapacitySat = 'Minimal 20.000 satoshi.';
    if (reservePct.value! < 0 || reservePct.value! > 100) fieldErrors.reservePercent = 'Harus 0–100%.';
    if (count.value! < 1) fieldErrors.offchainPayments = 'Minimal 1 pembayaran.';
    if (rate.value! < 1) fieldErrors.feeRateSatVb = 'Minimal 1 sat/vB.';
    if (amount.value! < 1) fieldErrors.paymentAmountSat = 'Minimal 1 satoshi.';

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Ada nilai di luar rentang valid.', fieldErrors);
    }

    const scaling = calculateL2ScalingAmortization(count.value!, rate.value!, false);
    const reserveSat = calculateChannelReserveSat(cap.value!, reservePct.value!);
    const routingFeePerHop = 1 + Math.floor((amount.value! * 500) / 1_000_000);
    const total2HopRoutingFee = routingFeePerHop * 2;
    const isAmortizedWorthwhile = scaling.l2LifecycleVbytes < scaling.onchainAllVbytes;

    return {
      headline: [
        {
          label: 'Biaya jika semua di L1',
          value: fmt(scaling.onchainAllFeeSat),
          unit: 'sat',
          hint: `${fmt(scaling.onchainAllVbytes)} vB (${count.value!} × ${L1_AVG_SEGWIT_TX_VB} vB)`,
        },
        {
          label: 'Biaya L1 kanal L2 (Open+Close)',
          value: fmt(scaling.l2LifecycleFeeSat),
          unit: 'sat',
          hint: `${fmt(scaling.l2LifecycleVbytes)} vB total (~${scaling.effectiveFeePerL2TxSat.toFixed(1)} sat/tx)`,
        },
        {
          label: 'Hemat ruang blok L1',
          value: scaling.vbytesSavedPercent.toFixed(1),
          unit: '%',
          hint: isAmortizedWorthwhile ? 'Jauh lebih hemat via Layer 2' : 'Terlalu sedikit tx untuk balik modal',
        },
        {
          label: `Channel reserve (${reservePct.value!}%)`,
          value: fmt(reserveSat),
          unit: 'sat',
          hint: `Parameter negosiasi · Biaya routing 2-hop ≈ ${fmt(total2HopRoutingFee)} sat`,
        },
      ],
      highlight: {
        label: 'Hasil Amortisasi Skalabilitas Layer 1 vs Lightning Network',
        value: isAmortizedWorthwhile
          ? `Hemat ${scaling.vbytesSavedPercent.toFixed(1)}% Ruang Blok L1 · ~${scaling.effectiveFeePerL2TxSat.toFixed(1)} sat/tx L1`
          : 'Pembukaan Kanal Lebih Mahal dari On-Chain Langsung (Perlu >= 3 Pembayaran)',
        hint: `Membuka & menutup kanal kooperatif memakai ${LN_CHANNEL_OPEN_VB + LN_COOP_CLOSE_VB} vB di L1, setara ruang ~2,07 transaksi biasa (${L1_AVG_SEGWIT_TX_VB} vB).`,
      },
      steps: [
        {
          title: 'Hitung beban Layer 1 jika semua pembayaran dilakukan on-chain',
          formula: 'onchainVbytes = offchainPayments × 141 vB · fee = vBytes × feeRate',
          substitution: `${fmt(count.value!)} × ${L1_AVG_SEGWIT_TX_VB} vB × ${rate.value!} sat/vB`,
          result: `${fmt(scaling.onchainAllVbytes)} vB (${fmt(scaling.onchainAllFeeSat)} sat)`,
        },
        {
          title: 'Hitung beban Layer 1 siklus kanal Lightning (Open + Coop Close)',
          formula: 'l2Vbytes = 154 vB (2-of-2 Open) + 138 vB (Coop Close)',
          substitution: `${LN_CHANNEL_OPEN_VB} + ${LN_COOP_CLOSE_VB} = ${scaling.l2LifecycleVbytes} vB × ${rate.value!} sat/vB`,
          result: `${fmt(scaling.l2LifecycleFeeSat)} sat (~${scaling.effectiveFeePerL2TxSat.toFixed(2)} sat biaya L1 per pembayaran)`,
          tone: isAmortizedWorthwhile ? 'good' : 'warn',
        },
        {
          title: 'Hitung Channel Reserve parameter BOLT #2',
          formula: 'channelReserve = floor(channelCapacity × reservePercent / 100)',
          substitution: `floor(${fmt(cap.value!)} × ${reservePct.value!} / 100)`,
          result: `${fmt(reserveSat)} sat ditahan di kanal sesuai parameter negosiasi kedua pihak`,
        },
        {
          title: 'Hitung estimasi fee routing per pembayaran multi-hop (2 perantara)',
          formula: 'hopFee = baseFee (1 sat) + floor(amount × 500 / 1.000.000)',
          substitution: `2 hop × (1 + floor(${fmt(amount.value!)} × 500 ppm))`,
          result: `${fmt(total2HopRoutingFee)} sat total biaya routing untuk ${fmt(amount.value!)} sat`,
        },
      ],
      details: [
        `Jika ${fmt(count.value!)} pembayaran masuk Layer 1, butuh ${scaling.l1BlocksNeededIfAllOnchain.toFixed(3)} blok penuh (1 juta vB/blok).`,
        `Dengan Lightning, hanya 2 transaksi (${scaling.l2LifecycleVbytes} vB) yang menyentuh blockchain Bitcoin.`,
        `Reserve ${fmt(reserveSat)} sat (${reservePct.value!}%) adalah parameter hasil negosiasi channel_reserve_satoshis, bukan konstanta universal.`,
      ],
      note: 'Layer 1 Bitcoin bertindak sebagai pengadilan penyelesaian akhir (settlement layer), sedangkan Lightning Network menampung ribuan hingga jutaan pembayaran harian secara instan di luar rantai.',
    };
  },
};
