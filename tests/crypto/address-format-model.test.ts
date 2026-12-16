import { describe, expect, it } from 'vitest';
import {
  ADDRESS_FORMAT_TYPES,
  buildAddressFormatBreakdown,
  EXAMPLE_COMPRESSED_PUBKEY_HEX,
} from '../../src/components/module3/addressFormatModel';
import {
  classifyBase58CheckAddress,
  classifySegwitAddress,
  decodeBase58CheckForNetwork,
} from '../../src/crypto/address';
import { bytesToHex, hexToBytes, sha256 } from '../../src/crypto/hash';

describe('model diagram format alamat (Fase 2.1 Slice 3)', () => {
  it('P2PKH mainnet dari kunci G: alamat terpin + roundtrip Base58Check', () => {
    const r = buildAddressFormatBreakdown('p2pkh', 'mainnet');
    expect(r.valid).toBe(true);
    expect(r.address).toBe('1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH');
    expect(r.payloadHex).toBe('751e76e8199196d454941c45d1b3a323f1433bd6');
    expect(r.scriptPubKeyHex).toBe(`76a914${r.payloadHex}88ac`);
    const decoded = decodeBase58CheckForNetwork(r.address, 'mainnet');
    expect(decoded.valid).toBe(true);
    expect(decoded.type).toBe('p2pkh');
    expect(decoded.payloadHex).toBe(r.payloadHex);
    // 25 byte sebelum encoding = version(00) + payload + checksum
    expect(r.encodedBytesHex).toBe(`00${r.payloadHex}${r.checksumText}`);
    expect(r.encodedBytesHex).toHaveLength(50);
  });

  it('P2SH nested mainnet dari kunci G: alamat 3… + scriptPubKey a914…87', () => {
    const r = buildAddressFormatBreakdown('p2sh-nested', 'mainnet');
    expect(r.valid).toBe(true);
    expect(r.address).toBe('3JvL6Ymt8MVWiCNHC7oWU6nLeHNJKLZGLN');
    expect(r.scriptPubKeyHex).toBe(`a914${r.payloadHex}87`);
    const classified = classifyBase58CheckAddress(r.address);
    expect(classified.valid).toBe(true);
    expect(classified.type).toBe('p2sh');
    expect(classified.payloadHex).toBe(r.payloadHex);
    // redeemScript sumber = OP_0 PUSH20 HASH160(pubkey G)
    expect(r.sourceHex).toBe(`0014${buildAddressFormatBreakdown('p2pkh', 'mainnet').payloadHex}`);
  });

  it('P2WPKH mainnet dari kunci G: alamat BIP 173 terpin + segmen teks menyatu', () => {
    const r = buildAddressFormatBreakdown('p2wpkh', 'mainnet');
    expect(r.valid).toBe(true);
    expect(r.address).toBe('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4');
    expect(r.segments.map((s) => s.text).join('')).toBe(r.address);
    expect(r.payloadHex).toBe('751e76e8199196d454941c45d1b3a323f1433bd6');
    expect(r.scriptPubKeyHex).toBe(`0014${r.payloadHex}`);
    const classified = classifySegwitAddress(r.address);
    expect(classified.valid).toBe(true);
    expect(classified.programHex).toBe(r.payloadHex);
    expect(classified.scriptPubKeyHex).toBe(r.scriptPubKeyHex);
  });

  it('P2WSH mainnet: program = SHA-256(witnessScript 2-dari-2) + roundtrip Bech32', () => {
    const r = buildAddressFormatBreakdown('p2wsh', 'mainnet');
    expect(r.valid).toBe(true);
    const witnessBytes = hexToBytes(r.sourceHex).bytes!;
    expect(bytesToHex(sha256(witnessBytes))).toBe(r.payloadHex);
    expect(r.payloadHex).toHaveLength(64);
    expect(r.scriptPubKeyHex).toBe(`0020${r.payloadHex}`);
    expect(r.segments.map((s) => s.text).join('')).toBe(r.address);
    const classified = classifySegwitAddress(r.address);
    expect(classified.valid).toBe(true);
    expect(classified.witnessVersion).toBe(0);
    expect(classified.programHex).toBe(r.payloadHex);
  });

  it('P2TR mainnet: program 32 byte output key, scriptPubKey 5120…, Bech32m', () => {
    const r = buildAddressFormatBreakdown('p2tr', 'mainnet');
    expect(r.valid).toBe(true);
    expect(r.address).toMatch(/^bc1p/);
    expect(r.encodingLabel).toContain('Bech32m');
    expect(r.scriptPubKeyHex).toBe(`5120${r.payloadHex}`);
    expect(r.segments.map((s) => s.text).join('')).toBe(r.address);
    const classified = classifySegwitAddress(r.address);
    expect(classified.valid).toBe(true);
    expect(classified.witnessVersion).toBe(1);
    expect(classified.encoding).toBe('bech32m');
    expect(classified.programHex).toBe(r.payloadHex);
  });

  it('semua jenis × semua jaringan valid dan awalan alamat sesuai jaringan', () => {
    for (const type of ADDRESS_FORMAT_TYPES) {
      for (const network of ['mainnet', 'testnet', 'regtest'] as const) {
        const r = buildAddressFormatBreakdown(type, network);
        expect(r.valid, `${type}/${network}`).toBe(true);
        if (type === 'p2wpkh' || type === 'p2wsh' || type === 'p2tr') {
          const hrp = network === 'mainnet' ? 'bc1' : network === 'testnet' ? 'tb1' : 'bcrt1';
          expect(r.address.startsWith(hrp), `${type}/${network} ${r.address}`).toBe(true);
          expect(classifySegwitAddress(r.address).valid).toBe(true);
        } else {
          const decoded = decodeBase58CheckForNetwork(r.address, network);
          expect(decoded.valid, `${type}/${network}`).toBe(true);
        }
      }
    }
  });

  it('testnet P2PKH ditolak sebagai alamat mainnet dan sebaliknya', () => {
    const testnetAddr = buildAddressFormatBreakdown('p2pkh', 'testnet').address;
    expect(decodeBase58CheckForNetwork(testnetAddr, 'testnet').valid).toBe(true);
    expect(decodeBase58CheckForNetwork(testnetAddr, 'mainnet').valid).toBe(false);
    const mainnetAddr = buildAddressFormatBreakdown('p2pkh', 'mainnet').address;
    expect(decodeBase58CheckForNetwork(mainnetAddr, 'testnet').valid).toBe(false);
  });

  it('segmen scriptPubKey menyatu menjadi scriptPubKeyHex utuh di semua jenis', () => {
    for (const type of ADDRESS_FORMAT_TYPES) {
      const r = buildAddressFormatBreakdown(type, 'mainnet');
      expect(r.scriptPubKeySegments.map((s) => s.hex).join('')).toBe(r.scriptPubKeyHex);
    }
  });

  it('kunci tidak valid menghasilkan error spesifik, bukan diagram palsu', () => {
    const r = buildAddressFormatBreakdown('p2wpkh', 'mainnet', 'zz');
    expect(r.valid).toBe(false);
    expect(r.error).toContain('66 karakter hex');
    expect(r.address).toBe('—');
    expect(EXAMPLE_COMPRESSED_PUBKEY_HEX).toHaveLength(66);
  });
});
