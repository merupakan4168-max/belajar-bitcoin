import {
  convertBits,
  decodeBase58Check,
  decodeSegwitAddress,
  encodeBase58Check,
  encodeSegwitAddress,
  getBitcoinAddressNetwork,
  segwitScriptPubKeyHex,
  type BitcoinNetworkId,
} from '../crypto/address';
import { bytesToHex, hexToBytes } from '../crypto/hash';
import type { CalculatorDefinition, CalcResult } from './types';

type AddressType = 'p2pkh' | 'p2sh' | 'p2wpkh' | 'p2wsh' | 'p2tr';
type NetworkId = BitcoinNetworkId;

interface AddressTypeInfo {
  label: string;
  shortLabel: string;
  encoding: 'base58' | 'bech32' | 'bech32m';
  requiredBytes: number;
  base58Version: Record<NetworkId, number>;
  witnessVersion: number;
}

const ADDRESS_TYPES: Record<AddressType, AddressTypeInfo> = {
  p2pkh: {
    label: 'P2PKH — kunci publik (Base58Check)',
    shortLabel: 'P2PKH',
    encoding: 'base58',
    requiredBytes: 20,
    base58Version: { mainnet: 0x00, testnet: 0x6f, regtest: 0x6f, signet: 0x6f },
    witnessVersion: 0,
  },
  p2sh: {
    label: 'P2SH — hash script (Base58Check)',
    shortLabel: 'P2SH',
    encoding: 'base58',
    requiredBytes: 20,
    base58Version: { mainnet: 0x05, testnet: 0xc4, regtest: 0xc4, signet: 0xc4 },
    witnessVersion: 0,
  },
  p2wpkh: {
    label: 'P2WPKH — SegWit v0 (Bech32)',
    shortLabel: 'P2WPKH',
    encoding: 'bech32',
    requiredBytes: 20,
    base58Version: { mainnet: 0x00, testnet: 0x6f, regtest: 0x6f, signet: 0x6f },
    witnessVersion: 0,
  },
  p2wsh: {
    label: 'P2WSH — SegWit v0 script hash (Bech32)',
    shortLabel: 'P2WSH',
    encoding: 'bech32',
    requiredBytes: 32,
    base58Version: { mainnet: 0x00, testnet: 0x6f, regtest: 0x6f, signet: 0x6f },
    witnessVersion: 0,
  },
  p2tr: {
    label: 'P2TR — Taproot v1 (Bech32m)',
    shortLabel: 'P2TR',
    encoding: 'bech32m',
    requiredBytes: 32,
    base58Version: { mainnet: 0x00, testnet: 0x6f, regtest: 0x6f, signet: 0x6f },
    witnessVersion: 1,
  },
};

function emptyResult(
  error: string,
  fieldErrors: Record<string, string>,
  typeInfo: AddressTypeInfo
): CalcResult {
  return {
    headline: [
      { label: 'Format alamat', value: typeInfo.shortLabel },
      { label: 'Alamat', value: '—' },
      { label: 'Panjang alamat', value: '—', unit: 'karakter' },
      { label: 'Payload', value: '—', unit: 'byte' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

function normalizeHex(raw: string): string {
  return raw
    .trim()
    .replace(/^0x/i, '')
    .replace(/[\s:_-]/g, '')
    .toLowerCase();
}

export const MODULE3_CALCULATOR: CalculatorDefinition = {
  id: 'm3-address',
  moduleId: 3,
  title: 'Hitung Payload, Checksum, dan Alamat Bitcoin',
  subtitle: 'Modul 03 — Format Alamat',
  description:
    'Masukkan payload hex (20 byte untuk P2PKH/P2SH/P2WPKH atau 32 byte untuk P2WSH/P2TR). Lembar hitung ini menyusun alamat langkah demi langkah: version byte, checksum, encoding Base58Check/Bech32/Bech32m, lalu memverifikasi hasilnya dengan decode ulang.',
  fields: [
    {
      id: 'addressType',
      label: 'Jenis alamat',
      type: 'select',
      defaultValue: 'p2pkh',
      options: [
        { value: 'p2pkh', label: 'P2PKH — Base58Check' },
        { value: 'p2sh', label: 'P2SH — Base58Check' },
        { value: 'p2wpkh', label: 'P2WPKH — Bech32 (v0)' },
        { value: 'p2wsh', label: 'P2WSH — Bech32 (v0)' },
        { value: 'p2tr', label: 'P2TR — Bech32m (v1)' },
      ],
      hint: 'Menentukan encoding, version byte, dan panjang payload.',
    },
    {
      id: 'network',
      label: 'Jaringan',
      type: 'select',
      defaultValue: 'mainnet',
      options: [
        { value: 'mainnet', label: 'Mainnet (bc / 00, 05)' },
        { value: 'testnet', label: 'Testnet (tb / 6f, c4)' },
        { value: 'regtest', label: 'Regtest (bcrt / 6f, c4)' },
        { value: 'signet', label: 'Signet (tb / 6f, c4)' },
      ],
      hint: 'Mainnet bc, testnet/signet tb, regtest bcrt. Testnet, regtest, dan signet berbagi version byte Base58 yang sama.',
    },
    {
      id: 'payloadHex',
      label: 'Payload (hex)',
      type: 'text',
      defaultValue: '62e907b15cbf27d5425399ebf6f0fb50ebb88f18',
      placeholder: '20 byte (40 hex) atau 32 byte (64 hex)',
      hint: 'Untuk Base58Check berisi HASH160; untuk Bech32/Bech32m berisi witness program.',
    },
  ],
  presets: [
    {
      id: 'p2pkh-genesis',
      label: 'P2PKH genesis',
      values: {
        addressType: 'p2pkh',
        network: 'mainnet',
        payloadHex: '62e907b15cbf27d5425399ebf6f0fb50ebb88f18',
      },
    },
    {
      id: 'p2sh',
      label: 'P2SH script hash',
      values: {
        addressType: 'p2sh',
        network: 'mainnet',
        payloadHex: '74f209f6ea907e2ea48f74fae05782ae8a665257',
      },
    },
    {
      id: 'p2wpkh',
      label: 'P2WPKH (BIP 173)',
      values: {
        addressType: 'p2wpkh',
        network: 'mainnet',
        payloadHex: '751e76e8199196d454941c45d1b3a323f1433bd6',
      },
    },
    {
      id: 'p2wsh',
      label: 'P2WSH (BIP 173)',
      values: {
        addressType: 'p2wsh',
        network: 'mainnet',
        payloadHex: '1863143c14c5166804bd19203356da136c985678cd4d27a1b8c6329604903262',
      },
    },
    {
      id: 'p2tr',
      label: 'P2TR Taproot',
      values: {
        addressType: 'p2tr',
        network: 'mainnet',
        payloadHex: 'e0aa6c195e1649b0b22ad1a4a8ad418c4610a69ee08595eea5b57830d99a0e08',
      },
    },
    {
      id: 'testnet-p2wpkh',
      label: 'Testnet P2WPKH',
      values: {
        addressType: 'p2wpkh',
        network: 'testnet',
        payloadHex: '751e76e8199196d454941c45d1b3a323f1433bd6',
      },
    },
  ],
  compute(values: Record<string, string>): CalcResult {
    const rawType = (values.addressType ?? 'p2pkh') as AddressType;
    const addressType: AddressType = rawType in ADDRESS_TYPES ? rawType : 'p2pkh';
    const typeInfo = ADDRESS_TYPES[addressType];
    const network: NetworkId =
      values.network === 'testnet' || values.network === 'regtest' || values.network === 'signet'
        ? values.network
        : 'mainnet';
    const net = getBitcoinAddressNetwork(network);

    const payloadHex = normalizeHex(values.payloadHex ?? '');
    const fieldErrors: Record<string, string> = {};

    if (payloadHex === '') {
      fieldErrors.payloadHex = 'Wajib diisi.';
    } else if (!/^[0-9a-f]+$/.test(payloadHex)) {
      fieldErrors.payloadHex = 'Hanya boleh berisi karakter hex 0-9 dan a-f.';
    } else if (payloadHex.length % 2 !== 0) {
      fieldErrors.payloadHex = 'Jumlah karakter hex harus genap (satu byte = 2 karakter).';
    } else if (payloadHex.length / 2 !== typeInfo.requiredBytes) {
      fieldErrors.payloadHex = `Untuk ${typeInfo.shortLabel}, payload harus ${typeInfo.requiredBytes} byte (${typeInfo.requiredBytes * 2} karakter hex).`;
    }

    if (Object.keys(fieldErrors).length > 0 || payloadHex === '') {
      const firstError = Object.values(fieldErrors)[0] ?? 'Payload tidak valid.';
      return emptyResult(firstError, fieldErrors, typeInfo);
    }

    const parsed = hexToBytes(payloadHex);
    const payload = parsed.bytes ?? new Uint8Array(0);
    const payloadBytes = bytesToHex(payload);

    if (typeInfo.encoding === 'base58') {
      const versionByte = typeInfo.base58Version[network];
      const details = encodeBase58Check(versionByte, payload);
      const decoded = decodeBase58Check(details.address);
      const versionedLength = 1 + payload.length;

      return {
        headline: [
          { label: 'Format alamat', value: typeInfo.shortLabel },
          { label: 'Alamat', value: details.address },
          { label: 'Panjang alamat', value: String(details.address.length), unit: 'karakter' },
          { label: 'Payload', value: String(payload.length), unit: 'byte' },
        ],
        highlight: {
          label: 'Alamat lengkap',
          value: details.address,
          hint: `version 0x${details.versionByteHex} · checksum 4 byte 0x${details.checksumHex}`,
        },
        steps: [
          {
            title: 'Siapkan payload',
            formula: 'payload = hex → byte',
            substitution: payloadBytes,
            result: `${payload.length} byte`,
          },
          {
            title: 'Tambahkan version byte',
            formula: 'versioned = versionByte || payload',
            substitution: `0x${details.versionByteHex} (${typeInfo.shortLabel} ${network}) || ${payloadBytes}`,
            result: `${versionedLength} byte`,
          },
          {
            title: 'Hitung checksum Base58Check',
            formula: 'checksum = first4( SHA256(SHA256(versioned)) )',
            substitution: `versioned = 0x${details.versionByteHex}${payloadBytes}`,
            result: `checksum = 0x${details.checksumHex}`,
            tone: 'good',
          },
          {
            title: 'Encode Base58',
            formula: 'address = Base58Alphabet(versioned || checksum)',
            substitution: `${versionedLength} + 4 = ${versionedLength + 4} byte`,
            result: details.address,
            tone: 'good',
          },
          {
            title: 'Verifikasi dengan decode ulang',
            formula: 'decodeBase58Check(address) → versionByte, payload, checksum',
            substitution: details.address,
            result: decoded.valid
              ? `Valid — version 0x${(decoded.versionByte ?? 0).toString(16).padStart(2, '0')}, payload ${decoded.payloadHex ?? ''}`
              : `Tidak valid: ${decoded.error ?? 'tidak diketahui'}`,
            tone: decoded.valid ? 'good' : 'warn',
          },
        ],
        details: [
          `encoding = Base58Check`,
          `network = ${network}`,
          `versionByte = 0x${details.versionByteHex}`,
          `payload = ${payloadBytes}`,
          `checksum (4 byte) = ${details.checksumHex}`,
          `leadingZeroCount = ${details.leadingZeroCount}`,
          `scriptPubKey = ${addressType === 'p2pkh' ? `76a914${payloadBytes}88ac` : `a914${payloadBytes}87`}`,
          `address = ${details.address}`,
        ],
        note: 'Alamat Base58Check diawali angka 1 untuk P2PKH mainnet atau 3 untuk P2SH mainnet; jumlah karakter "1" di depan mengikuti byte nol di awal data.',
      };
    }

    const hrp = net.bech32Hrp;
    const witnessVersion = typeInfo.witnessVersion;
    const words = convertBits(Array.from(payload), 8, 5, true) ?? [];
    const details = encodeSegwitAddress(hrp, witnessVersion, payload);
    const decoded = decodeSegwitAddress(details.address);
    const encodingLabel = details.encoding === 'bech32m' ? 'Bech32m' : 'Bech32';

    return {
      headline: [
        { label: 'Format alamat', value: typeInfo.shortLabel },
        { label: 'Alamat', value: details.address },
        { label: 'Panjang alamat', value: String(details.address.length), unit: 'karakter' },
        { label: 'Payload', value: String(payload.length), unit: 'byte' },
      ],
      highlight: {
        label: 'Alamat lengkap',
        value: details.address,
        hint: `${encodingLabel} (witness v${witnessVersion}) · hrp "${hrp}" · checksum ${details.checksumChars}`,
      },
      steps: [
        {
          title: 'Siapkan witness program dan versi',
          formula: `witnessVersion = ${witnessVersion} · program = payload (${typeInfo.requiredBytes} byte)`,
          substitution: payloadBytes,
          result: `${payload.length} byte`,
        },
        {
          title: 'Konversi 8-bit ke 5-bit',
          formula: 'words = convertBits(payload, 8, 5, pad=true)',
          substitution: `${payload.length} byte × 8 bit ÷ 5 bit`,
          result: `${words.length} word 5-bit (${words.slice(0, 8).join(', ')}${words.length > 8 ? ', …' : ''})`,
        },
        {
          title: `Susun data dan checksum ${encodingLabel}`,
          formula: `data = [witnessVersion, ...words] + checksum(6 karakter)`,
          substitution: `version = ${witnessVersion}, hrp = "${hrp}", encoding = ${details.encoding}`,
          result: `checksum = ${details.checksumChars}`,
          tone: 'good',
        },
        {
          title: `Encode ${encodingLabel}`,
          formula: 'address = hrp || "1" || data5bit || checksum',
          substitution: `hrp = "${hrp}", version = ${details.witnessVersion}, ${details.fiveBitWordsCount} word data + 6 karakter checksum`,
          result: details.address,
          tone: 'good',
        },
        {
          title: 'Verifikasi dengan decode ulang',
          formula: 'decodeSegwitAddress(address) → hrp, witnessVersion, encoding, program',
          substitution: details.address,
          result: decoded.valid
            ? `Valid — hrp="${decoded.hrp}", v${decoded.witnessVersion} ${decoded.encoding}, program ${decoded.programHex ?? ''}`
            : `Tidak valid: ${decoded.error ?? 'tidak diketahui'}`,
          tone: decoded.valid ? 'good' : 'warn',
        },
      ],
      details: [
        `encoding = ${details.encoding}`,
        `hrp = ${details.hrp}`,
        `witnessVersion = ${details.witnessVersion}`,
        `program = ${details.programHex}`,
        `fiveBitWords = ${details.fiveBitWordsCount}`,
        `checksumChars = ${details.checksumChars}`,
        `scriptPubKey = ${segwitScriptPubKeyHex(witnessVersion, payloadBytes)}`,
        `address = ${details.address}`,
        `roundTrip = ${decoded.valid ? 'valid' : decoded.error ?? 'invalid'}`,
      ],
      note:
        witnessVersion === 0
          ? 'SegWit v0 memakai checksum Bech32 (konstanta 1). Checksum ini melindungi dari salah ketik saat alamat dikirim atau ditempel.'
          : 'Taproot memakai witness version 1 dengan checksum Bech32m (konstanta 0x2bc830a3) sesuai BIP 350 agar tidak tertukar dengan alamat SegWit v0.',
    };
  },
};
