import { describe, expect, it } from 'vitest';
import {
  BITCOIN_ADDRESS_NETWORKS,
  classifyBase58CheckAddress,
  classifySegwitAddress,
  decodeBase58CheckForNetwork,
  decodeSegwitAddress,
  decodeSegwitAddressForNetwork,
  deriveAllBitcoinAddresses,
  encodeSegwitAddress,
  segwitScriptPubKeyHex,
} from '../../src/crypto/address';
import { hexToBytes } from '../../src/crypto/hash';
import { MODULE3_CALCULATOR } from '../../src/calculators/module3';

const G_COMPRESSED = '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const P2WPKH_BIP173 = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const P2WPKH_PROGRAM = '751e76e8199196d454941c45d1b3a323f1433bd6';
const P2WSH_BIP173 = 'bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3';
const P2WSH_PROGRAM =
  '1863143c14c5166804bd19203356da136c985678cd4d27a1b8c6329604903262';

describe('vektor BIP 173 (SegWit v0)', () => {
  it('P2WPKH valid dan programnya benar', () => {
    const r = decodeSegwitAddress(P2WPKH_BIP173);
    expect(r).toMatchObject({
      valid: true,
      hrp: 'bc',
      witnessVersion: 0,
      encoding: 'bech32',
      programHex: P2WPKH_PROGRAM,
    });
  });

  it('P2WSH valid dan programnya benar', () => {
    const r = decodeSegwitAddress(P2WSH_BIP173);
    expect(r).toMatchObject({
      valid: true,
      hrp: 'bc',
      witnessVersion: 0,
      encoding: 'bech32',
      programHex: P2WSH_PROGRAM,
    });
  });

  it('checksum rusak ditolak', () => {
    expect(decodeSegwitAddress(`${P2WPKH_BIP173.slice(0, -1)}x`).valid).toBe(false);
    expect(decodeSegwitAddress(`${P2WSH_BIP173.slice(0, -1)}x`).valid).toBe(false);
  });

  it('classifySegwitAddress mengembalikan jaringan dan scriptPubKey', () => {
    const r = classifySegwitAddress(P2WPKH_BIP173);
    expect(r.valid).toBe(true);
    expect(r.networks).toEqual(['mainnet']);
    expect(r.scriptPubKeyHex).toBe(`0014${P2WPKH_PROGRAM}`);
    expect(segwitScriptPubKeyHex(0, P2WPKH_PROGRAM)).toBe(`0014${P2WPKH_PROGRAM}`);
  });
});

describe('jaringan eksplisit mainnet/testnet/regtest/signet', () => {
  it('alamat testnet valid sebagai testnet, ditolak sebagai mainnet', () => {
    const tb = 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx';
    expect(decodeSegwitAddressForNetwork(tb, 'testnet')).toMatchObject({ valid: true });
    const asMainnet = decodeSegwitAddressForNetwork(tb, 'mainnet');
    expect(asMainnet.valid).toBe(false);
    expect(asMainnet.error).toContain('tb');
  });

  it('regtest memakai HRP bcrt; decode lintas jaringan ditolak', () => {
    const program = hexToBytes(P2WPKH_PROGRAM).bytes!;
    const regtestAddr = encodeSegwitAddress('bcrt', 0, program).address;
    expect(regtestAddr.startsWith('bcrt1')).toBe(true);
    expect(decodeSegwitAddressForNetwork(regtestAddr, 'regtest')).toMatchObject({
      valid: true,
      programHex: P2WPKH_PROGRAM,
    });
    expect(decodeSegwitAddressForNetwork(regtestAddr, 'mainnet').valid).toBe(false);
    expect(classifySegwitAddress(regtestAddr).networks).toEqual(['regtest']);
  });

  it('konfigurasi jaringan memuat keempat jaringan dengan HRP yang benar', () => {
    expect(BITCOIN_ADDRESS_NETWORKS.mainnet.bech32Hrp).toBe('bc');
    expect(BITCOIN_ADDRESS_NETWORKS.testnet.bech32Hrp).toBe('tb');
    expect(BITCOIN_ADDRESS_NETWORKS.regtest.bech32Hrp).toBe('bcrt');
    expect(BITCOIN_ADDRESS_NETWORKS.signet.bech32Hrp).toBe('tb');
  });
});

describe('validasi witness program (BIP 173/350)', () => {
  function encodeThenDecode(version: number, programHex: string) {
    const program = hexToBytes(programHex).bytes!;
    return decodeSegwitAddress(encodeSegwitAddress('bc', version, program).address);
  }

  it('witness version 17 ditolak', () => {
    expect(encodeThenDecode(17, P2WPKH_PROGRAM).valid).toBe(false);
  });

  it('program witness v0 sepanjang 21 byte ditolak', () => {
    expect(encodeThenDecode(0, `${P2WPKH_PROGRAM}00`).valid).toBe(false);
  });

  it('program witness v1 sepanjang 20 byte ditolak', () => {
    expect(encodeThenDecode(1, P2WPKH_PROGRAM).valid).toBe(false);
  });

  it('program di bawah 2 byte ditolak', () => {
    expect(encodeThenDecode(2, 'abcd').valid).toBe(true); // 2 byte adalah minimum yang sah.
    expect(encodeThenDecode(2, 'ab').valid).toBe(false);
  });
});

describe('Base58Check classification', () => {
  it('alamat genesis P2PKH mainnet diklasifikasi dengan benar', () => {
    const r = classifyBase58CheckAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa');
    expect(r.valid).toBe(true);
    expect(r.type).toBe('p2pkh');
    expect(r.versionByte).toBe(0);
    expect(r.payloadHex).toBe('62e907b15cbf27d5425399ebf6f0fb50ebb88f18');
    expect(r.networks).toEqual(['mainnet']);
  });

  it('alamat P2SH mainnet diklasifikasi p2sh', () => {
    const r = classifyBase58CheckAddress('3CMNFxN1oHBc4R1EpboAL5yzHGgE611Xou');
    expect(r.valid).toBe(true);
    expect(r.type).toBe('p2sh');
    expect(r.payloadHex).toBe('74f209f6ea907e2ea48f74fae05782ae8a665257');
  });

  it('decodeBase58CheckForNetwork menolak alamat jaringan lain', () => {
    const genesis = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
    expect(decodeBase58CheckForNetwork(genesis, 'mainnet').valid).toBe(true);
    expect(decodeBase58CheckForNetwork(genesis, 'testnet').valid).toBe(false);
  });
});

describe('deriveAllBitcoinAddresses round-trip per jaringan', () => {
  const networks = ['mainnet', 'testnet', 'regtest', 'signet'] as const;

  it.each(networks)('%s: semua format ter-decode cocok dengan jaringan yang diminta', (network) => {
    const bundle = deriveAllBitcoinAddresses(G_COMPRESSED, network);
    expect(bundle.valid).toBe(true);
    if (!bundle.valid) return;

    const cfg = BITCOIN_ADDRESS_NETWORKS[network];
    expect(bundle.p2wpkh.hrp).toBe(cfg.bech32Hrp);
    expect(decodeSegwitAddressForNetwork(bundle.p2wpkh.address, network)).toMatchObject({
      valid: true,
      programHex: bundle.pubkeyHash160Hex,
    });
    expect(decodeSegwitAddressForNetwork(bundle.p2tr.bech32m.address, network)).toMatchObject({
      valid: true,
      witnessVersion: 1,
      encoding: 'bech32m',
    });
    expect(decodeBase58CheckForNetwork(bundle.p2pkh.address, network)).toMatchObject({
      valid: true,
      payloadHex: bundle.pubkeyHash160Hex,
    });
    expect(classifyBase58CheckAddress(bundle.p2shNestedSegwit.base58.address).valid).toBe(true);
  });

  it('kunci publik tidak valid ditolak', () => {
    expect(deriveAllBitcoinAddresses('02zz', 'mainnet').valid).toBe(false);
    expect(deriveAllBitcoinAddresses(G_COMPRESSED.slice(0, 10), 'regtest').valid).toBe(false);
  });
});

describe('kalkulator Modul 3 dengan alamat baru', () => {
  it('compute P2WSH menghasilkan alamat BIP 173', () => {
    const result = MODULE3_CALCULATOR.compute({
      addressType: 'p2wsh',
      network: 'mainnet',
      payloadHex: P2WSH_PROGRAM,
    });
    expect(result.error).toBeUndefined();
    expect(result.highlight?.value).toBe(P2WSH_BIP173);
    expect(result.details?.some((d) => d.includes('5120') || d.includes('0020'))).toBe(true);
  });

  it('compute regtest P2WPKH menghasilkan alamat bcrt1 yang valid', () => {
    const result = MODULE3_CALCULATOR.compute({
      addressType: 'p2wpkh',
      network: 'regtest',
      payloadHex: P2WPKH_PROGRAM,
    });
    expect(result.error).toBeUndefined();
    expect(result.highlight?.value).toMatch(/^bcrt1/);
    expect(decodeSegwitAddressForNetwork(result.highlight!.value, 'regtest').valid).toBe(true);
    expect(result.details?.some((d) => d.startsWith('scriptPubKey'))).toBe(true);
  });

  it('compute menolak payload dengan panjang yang salah untuk tipenya', () => {
    const result = MODULE3_CALCULATOR.compute({
      addressType: 'p2wsh',
      network: 'mainnet',
      payloadHex: P2WPKH_PROGRAM,
    });
    expect(result.error).toBeTruthy();
    expect(result.fieldErrors?.payloadHex).toBeTruthy();
  });
});
