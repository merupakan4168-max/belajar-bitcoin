import {
  convertBits,
  deriveAllBitcoinAddresses,
  encodeSegwitAddress,
  getBitcoinAddressNetwork,
  segwitScriptPubKeyHex,
  type Bech32Details,
  type BitcoinNetworkId,
} from '../../crypto/address';
import { bytesToHex, hexToBytes, sha256 } from '../../crypto/hash';

export type AddressFormatType = 'p2pkh' | 'p2sh-nested' | 'p2wpkh' | 'p2wsh' | 'p2tr';
export type AddressFormatNetwork = 'mainnet' | 'testnet' | 'regtest';

export const ADDRESS_FORMAT_TYPES: AddressFormatType[] = [
  'p2pkh',
  'p2sh-nested',
  'p2wpkh',
  'p2wsh',
  'p2tr',
];

export const ADDRESS_FORMAT_LABELS: Record<AddressFormatType, string> = {
  p2pkh: 'Legacy P2PKH',
  'p2sh-nested': 'P2SH Nested SegWit',
  p2wpkh: 'Native SegWit v0 P2WPKH',
  p2wsh: 'Native SegWit v0 P2WSH',
  p2tr: 'Taproot P2TR',
};

/** Kunci publik generator G (compressed) dan 2G — contoh tertambat untuk semua jenis. */
export const EXAMPLE_COMPRESSED_PUBKEY_HEX =
  '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const EXAMPLE_SECOND_PUBKEY_HEX =
  '02c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5';

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';

export interface AddressFormatSegment {
  key: string;
  label: string;
  /** Teks potongan: substring alamat (SegWit) atau hex byte sebelum encoding (Base58Check). */
  text: string;
  description: string;
  /** Bobot proporsional untuk bar visual (panjang teks SegWit, atau jumlah byte Base58). */
  weight: number;
}

export interface ScriptPubKeySegment {
  label: string;
  hex: string;
}

export interface AddressFormatResult {
  valid: boolean;
  error?: string;
  type: AddressFormatType;
  label: string;
  network: AddressFormatNetwork;
  networkLabel: string;
  encodingLabel: string;
  address: string;
  /** Potongan yang membentuk alamat — untuk SegWit, gabungan teksnya persis sama dengan alamat. */
  segments: AddressFormatSegment[];
  /** Untuk Base58Check: version||payload||checksum (25 byte) sebagai hex lengkap. */
  encodedBytesHex?: string;
  payloadHex: string;
  payloadLabel: string;
  versionInfo: string;
  checksumText: string;
  checksumDescription: string;
  scriptPubKeyHex: string;
  scriptPubKeySegments: ScriptPubKeySegment[];
  scriptPubKeyExplanation: string;
  sourceLabel: string;
  sourceHex: string;
  note: string;
}

function segwitDataChars(details: Bech32Details): string {
  const program = hexToBytes(details.programHex).bytes!;
  const words = convertBits(program, 8, 5, true) ?? [];
  return words.map((w) => BECH32_CHARSET[w]).join('');
}

function segwitSegments(details: Bech32Details, programDescription: string): AddressFormatSegment[] {
  return [
    {
      key: 'hrp',
      label: 'HRP (human-readable part)',
      text: details.hrp,
      description: 'Penanda jaringan: bc = mainnet, tb = testnet/signet, bcrt = regtest.',
      weight: details.hrp.length,
    },
    {
      key: 'separator',
      label: 'Pemisah "1"',
      text: '1',
      description: 'Karakter pemisah terakhir antara HRP dan data (posisinya dicari dari kanan).',
      weight: 1,
    },
    {
      key: 'version',
      label: 'Karakter versi witness',
      text: BECH32_CHARSET[details.witnessVersion],
      description:
        details.witnessVersion === 0
          ? 'Witness version 0 → wajib Bech32 (BIP 173).'
          : 'Witness version 1 → wajib Bech32m (BIP 350).',
      weight: 1,
    },
    {
      key: 'data',
      label: 'Witness program (data 5-bit)',
      text: segwitDataChars(details),
      description: programDescription,
      weight: details.fiveBitWordsCount,
    },
    {
      key: 'checksum',
      label: 'Checksum 6 karakter',
      text: details.checksumChars,
      description: `Polymod atas HRP + data dengan konstanta ${details.encoding === 'bech32' ? 'Bech32 (1)' : 'Bech32m (0x2bc830a3)'} — salah satu karakter saja berubah, alamat langsung tidak valid.`,
      weight: 6,
    },
  ];
}

function scriptPubKeyForLegacy(type: 'p2pkh' | 'p2sh-nested', payloadHex: string): {
  hex: string;
  segments: ScriptPubKeySegment[];
  explanation: string;
} {
  if (type === 'p2pkh') {
    return {
      hex: `76a914${payloadHex}88ac`,
      segments: [
        { label: 'OP_DUP (76)', hex: '76' },
        { label: 'OP_HASH160 (a9)', hex: 'a9' },
        { label: 'PUSH20 (14)', hex: '14' },
        { label: 'HASH160(pubkey) — payload alamat', hex: payloadHex },
        { label: 'OP_EQUALVERIFY (88)', hex: '88' },
        { label: 'OP_CHECKSIG (ac)', hex: 'ac' },
      ],
      explanation:
        'Saat dibelanjakan: HASH160(pubkey yang ditebak) harus sama dengan payload, lalu tandatangannya diverifikasi ECDSA terhadap pubkey itu.',
    };
  }
  return {
    hex: `a914${payloadHex}87`,
    segments: [
      { label: 'OP_HASH160 (a9)', hex: 'a9' },
      { label: 'PUSH20 (14)', hex: '14' },
      { label: 'HASH160(redeemScript) — payload alamat', hex: payloadHex },
      { label: 'OP_EQUAL (87)', hex: '87' },
    ],
    explanation:
      'scriptPubKey-nya hanya memeriksa hash redeemScript; skrip sebenarnya (OP_0 <HASH160(pubkey)> untuk nested SegWit) dibuka dari input saat pembelanjaan.',
  };
}

function scriptPubKeyForSegwit(
  details: Bech32Details,
  explanation: string
): { hex: string; segments: ScriptPubKeySegment[]; explanation: string } {
  const op =
    details.witnessVersion === 0
      ? 'OP_0 (00)'
      : `OP_${details.witnessVersion} (${(0x50 + details.witnessVersion).toString(16)})`;
  const push = details.programHex.length / 2;
  return {
    hex: segwitScriptPubKeyHex(details.witnessVersion, details.programHex),
    segments: [
      { label: `${op} — versi witness`, hex: segwitScriptPubKeyHex(details.witnessVersion, details.programHex).slice(0, 2) },
      { label: `PUSH${push} (${push.toString(16).padStart(2, '0')})`, hex: push.toString(16).padStart(2, '0') },
      { label: 'Witness program', hex: details.programHex },
    ],
    explanation,
  };
}

export function buildAddressFormatBreakdown(
  type: AddressFormatType,
  network: AddressFormatNetwork,
  compressedPubkeyHex: string = EXAMPLE_COMPRESSED_PUBKEY_HEX
): AddressFormatResult {
  const base = {
    type,
    label: ADDRESS_FORMAT_LABELS[type],
    network,
    networkLabel: getBitcoinAddressNetwork(network).label,
  } as const;

  const bundle = deriveAllBitcoinAddresses(compressedPubkeyHex, network satisfies BitcoinNetworkId);
  if (!bundle.valid) {
    return {
      ...base,
      valid: false,
      error: bundle.error,
      encodingLabel: '—',
      address: '—',
      segments: [],
      payloadHex: '—',
      payloadLabel: '—',
      versionInfo: '—',
      checksumText: '—',
      checksumDescription: '—',
      scriptPubKeyHex: '—',
      scriptPubKeySegments: [],
      scriptPubKeyExplanation: '—',
      sourceLabel: 'Kunci publik contoh (compressed)',
      sourceHex: compressedPubkeyHex,
      note: 'Perbaiki kunci publik contoh untuk melihat diagramnya.',
    };
  }

  const net = getBitcoinAddressNetwork(network);
  const sourceHex = bundle.compressedPubkeyHex;

  if (type === 'p2pkh' || type === 'p2sh-nested') {
    const isP2pkh = type === 'p2pkh';
    const details = isP2pkh ? bundle.p2pkh : bundle.p2shNestedSegwit.base58;
    const payloadHex = details.payloadHex;
    const spk = scriptPubKeyForLegacy(isP2pkh ? 'p2pkh' : 'p2sh-nested', payloadHex);
    return {
      ...base,
      valid: true,
      encodingLabel: 'Base58Check (25 byte sebelum encoding)',
      address: details.address,
      segments: [
        {
          key: 'version',
          label: isP2pkh ? 'Version byte' : 'Version byte P2SH',
          text: details.versionByteHex,
          description: isP2pkh
            ? `0x${net.p2pkhVersion.toString(16).padStart(2, '0')} untuk ${net.label} — menentukan awalan alamat dan jenisnya.`
            : `0x${net.p2shVersion.toString(16).padStart(2, '0')} untuk ${net.label} — menandai alamat ini komitmen HASH160 atas sebuah skrip.`,
          weight: 1,
        },
        {
          key: 'payload',
          label: 'Payload 20 byte',
          text: payloadHex,
          description: isP2pkh
            ? 'HASH160(pubkey) = RIPEMD-160(SHA-256(pubkey)). Alamat tidak memuat pubkey-nya, hanya sidik jarinya.'
            : 'HASH160(redeemScript), yaitu HASH160 dari skrip OP_0 <HASH160(pubkey)> (22 byte) milik nested SegWit.',
          weight: 20,
        },
        {
          key: 'checksum',
          label: 'Checksum 4 byte',
          text: details.checksumHex,
          description:
            '4 byte pertama SHA-256 ganda (SHA-256d) atas version||payload — salah ketik satu karakter saja membuat alamat ditolak.',
          weight: 4,
        },
      ],
      encodedBytesHex: `${details.versionByteHex}${payloadHex}${details.checksumHex}`,
      payloadHex,
      payloadLabel: isP2pkh
        ? 'HASH160(pubkey)'
        : 'HASH160(redeemScript OP_0 <HASH160(pubkey)>)',
      versionInfo: `Version byte 0x${details.versionByteHex}`,
      checksumText: details.checksumHex,
      checksumDescription:
        '4 byte pertama SHA-256d(version||payload), lalu ketiga potongan (25 byte) di-encode Base58 menjadi alamat di atas.',
      scriptPubKeyHex: spk.hex,
      scriptPubKeySegments: spk.segments,
      scriptPubKeyExplanation: spk.explanation,
      sourceLabel: isP2pkh
        ? 'Kunci publik contoh (compressed) yang di-HASH160'
        : 'redeemScript nested SegWit (22 byte) yang di-HASH160',
      sourceHex: isP2pkh ? sourceHex : bundle.p2shNestedSegwit.redeemScriptHex,
      note: isP2pkh
        ? 'Alamat legacy adalah Base58Check atas 1 byte versi + 20 byte payload + 4 byte checksum. Pubkey baru terungkap saat UTXO-nya dibelanjakan.'
        : 'P2SH alamatnya tidak menunjukkan jenis skripnya: P2SH bisa menampung multisig, HTLC, atau nested SegWit — isinya baru terlihat dari redeemScript saat dibelanjakan.',
    };
  }

  if (type === 'p2wpkh') {
    const details = bundle.p2wpkh;
    const spk = scriptPubKeyForSegwit(
      details,
      'Witness program 20 byte adalah HASH160(pubkey) yang sama dengan P2PKH, tetapi dibungkus format SegWit v0: saat dibelanjakan, pubkey + tanda tangan ECDSA berpindah ke data witness.'
    );
    return {
      ...base,
      valid: true,
      encodingLabel: 'Bech32 (BIP 173)',
      address: details.address,
      segments: segwitSegments(
        details,
        'Witness program 20 byte = HASH160(pubkey), dikonversi 8-bit → 5-bit (32 kata data).'
      ),
      payloadHex: details.programHex,
      payloadLabel: 'Witness program = HASH160(pubkey) (20 byte)',
      versionInfo: 'Witness version 0',
      checksumText: details.checksumChars,
      checksumDescription: `Checksum Bech32 6 karakter atas HRP "${details.hrp}" + data.`,
      scriptPubKeyHex: spk.hex,
      scriptPubKeySegments: spk.segments,
      scriptPubKeyExplanation: spk.explanation,
      sourceLabel: 'Kunci publik contoh (compressed) yang di-HASH160',
      sourceHex,
      note: 'Program P2WPKH dan payload P2PKH identik (HASH160 yang sama) — yang berbeda hanya pembungkus dan tempat tanda tangan tinggal saat pembelanjaan.',
    };
  }

  if (type === 'p2wsh') {
    // Contoh witnessScript nyata: multisig 2-dari-2 dengan dua kunci contoh berbeda.
    const witnessScriptHex = `52${'21'}${EXAMPLE_COMPRESSED_PUBKEY_HEX}${'21'}${EXAMPLE_SECOND_PUBKEY_HEX}52ae`;
    const programBytes = sha256(hexToBytes(witnessScriptHex).bytes!);
    const programHex = bytesToHex(programBytes);
    const details = encodeSegwitAddress(net.bech32Hrp, 0, programBytes);
    const spk = scriptPubKeyForSegwit(
      details,
      'Witness program 32 byte adalah SHA-256(witnessScript) — komitmen atas seluruh skrip. Saat dibelanjakan, witnessScript utuh dibuka di data witness dan dieksekusi.'
    );
    return {
      ...base,
      valid: true,
      encodingLabel: 'Bech32 (BIP 173)',
      address: details.address,
      segments: segwitSegments(
        details,
        'Witness program 32 byte = SHA-256(witnessScript 2-dari-2 multisig di bawah), dikonversi 8-bit → 5-bit (52 kata data).'
      ),
      payloadHex: programHex,
      payloadLabel: 'Witness program = SHA-256(witnessScript) (32 byte)',
      versionInfo: 'Witness version 0',
      checksumText: details.checksumChars,
      checksumDescription: `Checksum Bech32 6 karakter atas HRP "${details.hrp}" + data.`,
      scriptPubKeyHex: spk.hex,
      scriptPubKeySegments: spk.segments,
      scriptPubKeyExplanation: spk.explanation,
      sourceLabel: 'witnessScript contoh (multisig 2-dari-2, 71 byte)',
      sourceHex: witnessScriptHex,
      note: 'Berbeda dengan P2WPKH, payload P2WSH mengomentari skrip — alamatnya tidak bisa diturunkan dari satu kunci publik saja.',
    };
  }

  // type === 'p2tr' — key-path only (tanpa script tree / Merkle root)
  const details = bundle.p2tr.bech32m;
  const spk = scriptPubKeyForSegwit(
    details,
    'Witness program 32 byte adalah x-coordinate output key Q = P + TapTweak(P)·G (key-path only, tanpa Merkle root) — saat dibelanjakan lewat key-path cukup satu tanda tangan Schnorr BIP 340.'
  );
  return {
    ...base,
    valid: true,
    encodingLabel: 'Bech32m (BIP 350)',
    address: details.address,
    segments: segwitSegments(
      details,
      'Witness program 32 byte = x-coordinate output key Taproot hasil tweak (bukan hash), dikonversi 8-bit → 5-bit (52 kata data).'
    ),
    payloadHex: details.programHex,
    payloadLabel: 'Witness program = output key Taproot (x-only, 32 byte)',
    versionInfo: 'Witness version 1',
    checksumText: details.checksumChars,
    checksumDescription: `Checksum Bech32m 6 karakter (konstanta 0x2bc830a3) atas HRP "${details.hrp}" + data.`,
    scriptPubKeyHex: spk.hex,
    scriptPubKeySegments: spk.segments,
    scriptPubKeyExplanation: spk.explanation,
    sourceLabel: 'Internal pubkey x-only + TapTweak(P) untuk menghasilkan output key Q',
    sourceHex: `${sourceHex.slice(2)} (internal) → tweak ${bundle.p2tr.tweak.tweakHex}`,
    note: 'Alamat P2TR key-path hanya memuat output key Q — script tree (jika ada) tidak tertulis di alamat; hanya komitmen Merkle-nya yang ikut di-tweak ke Q.',
  };
}
