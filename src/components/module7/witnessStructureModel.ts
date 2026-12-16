import { encodeSegwitAddress, taggedHash } from '../../crypto/address';
import { bytesToHex, hexToBytes } from '../../crypto/hash';
import {
  buildComparisonTransaction,
  computeTapLeaf,
  computeTaprootScriptPath,
  verifyTaprootControlBlock,
  type ComparisonTxResult,
  type TaprootScriptPathResult,
  type WitnessMode,
} from '../../crypto/segwitTaproot';
import { parseRawTransaction, type TxByteSpan } from '../../crypto/tx';

// Model murni untuk panel Slice 4 Fase 2.1. Semua byte dihitung oleh
// buildComparisonTransaction + parseRawTransaction yang sudah ada; file ini
// hanya menyusunnya menjadi segmen layout, isi stack witness, rincian
// control block, dan pohon MAST (rekursi yang sama dengan BIP 341, diuji
// terhadap merkleRoot dari computeTaprootScriptPath).

export const WITNESS_INTERNAL_X =
  '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
export const WITNESS_SCRIPT_CHECK = '20' + WITNESS_INTERNAL_X + 'ac';
export const WITNESS_SCRIPT_TIMELOCK =
  '024000b17520' + WITNESS_INTERNAL_X + 'ac';
export const WITNESS_DEFAULT_SCRIPTS = [WITNESS_SCRIPT_CHECK, WITNESS_SCRIPT_TIMELOCK];

const DEFAULT_TXID = '11'.repeat(32);
const RECIPIENT_PROGRAM = '751e76e8199196d454941c45d1b3a323f1433bd6';
const CHANGE_PROGRAM = '1111111111111111111111111111111111111111';
const INPUT_AMOUNT_SAT = 100000n;
const SEND_SAT = 70000n;
const FEE_SAT = 2000n;

export const WITNESS_STRUCTURE_MODES: Array<{
  id: WitnessMode;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'p2tr-key',
    label: 'Taproot Key-Path',
    shortLabel: 'Key-Path',
    description: 'Witness satu item: tanda tangan Schnorr 64 byte atas kunci output Q.',
  },
  {
    id: 'p2tr-script',
    label: 'Taproot Script-Path',
    shortLabel: 'Script-Path',
    description: 'Witness tiga item: tanda tangan, satu script leaf, dan control block.',
  },
  {
    id: 'p2wpkh',
    label: 'SegWit v0 (P2WPKH)',
    shortLabel: 'P2WPKH',
    description: 'Witness dua item: tanda tangan DER dan kunci publik — tidak ada script.',
  },
  {
    id: 'legacy',
    label: 'Legacy (P2PKH)',
    shortLabel: 'Legacy',
    description: 'Tidak ada witness: tanda tangan tinggal di scriptSig dan ikut di-hash.',
  },
];

export interface WitnessItemView {
  index: number;
  role: 'signature' | 'script' | 'control-block' | 'pubkey';
  label: string;
  hex: string;
  byteLength: number;
  note: string;
}

export interface ControlBlockPart {
  label: string;
  hex: string;
  byteLength: number;
  note: string;
}

export interface MastTreeNodeView {
  label: string;
  hashHex: string;
  height: number;
  leafIndex?: number;
  onChosenPath: boolean;
}

export interface WitnessModeComparisonRow {
  mode: WitnessMode;
  label: string;
  witnessItemCount: number;
  witnessBytes: number;
  vBytes: number;
  txid: string;
  wtxid: string;
  txidEqualsWtxid: boolean;
}

export interface WitnessStructurePreview {
  valid: boolean;
  error?: string;
  mode: WitnessMode;
  chosenLeafIndex: number;
  leafCount: number;
  tx: ComparisonTxResult;
  spans: TxByteSpan[];
  witnessItems: WitnessItemView[];
  /** Hanya terisi pada mode legacy: isi scriptSig input pertama. */
  scriptSigHex?: string;
  scriptPath?: TaprootScriptPathResult;
  controlBlockParts: ControlBlockPart[];
  controlBlockValid?: boolean;
  /** Level pohon dari atas (root) ke bawah (leaf). */
  treeLevels: MastTreeNodeView[][];
  paymentAddress?: string;
  comparison: WitnessModeComparisonRow[];
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

interface MastNode {
  label: string;
  hashHex: string;
  height: number;
  leafIndex?: number;
  onChosenPath: boolean;
  children?: [MastNode, MastNode];
}

// Rekursi yang sama dengan computeTaprootScriptPath: rentang setengah
// terbuka [lo, hi), dipecah di tengah — untuk 3 leaf bentuknya
// Branch(A, Branch(B, C)), bukan Branch(Branch(A, B), C).
function buildMastRange(
  scriptsHex: string[],
  lo: number,
  hi: number,
  chosenLeafIndex: number
): MastNode | null {
  if (hi - lo === 1) {
    const leaf = computeTapLeaf(scriptsHex[lo]);
    if (!leaf) return null;
    return {
      label: `Leaf #${lo + 1}`,
      hashHex: leaf.leafHashHex,
      height: 0,
      leafIndex: lo,
      onChosenPath: lo === chosenLeafIndex,
    };
  }
  const mid = lo + Math.floor((hi - lo) / 2);
  const left = buildMastRange(scriptsHex, lo, mid, chosenLeafIndex);
  const right = buildMastRange(scriptsHex, mid, hi, chosenLeafIndex);
  if (!left || !right) return null;
  const sorted = left.hashHex <= right.hashHex ? [left, right] : [right, left];
  const leftBytes = hexToBytes(sorted[0].hashHex).bytes;
  const rightBytes = hexToBytes(sorted[1].hashHex).bytes;
  if (!leftBytes || !rightBytes) return null;
  const hashBytes = taggedHash('TapBranch', concatBytes(leftBytes, rightBytes));
  const height = Math.max(left.height, right.height) + 1;
  return {
    label: `TapBranch (tinggi ${height})`,
    hashHex: bytesToHex(hashBytes),
    height,
    onChosenPath: left.onChosenPath || right.onChosenPath,
    children: [left, right],
  };
}

function flattenTreeLevels(root: MastNode): MastTreeNodeView[][] {
  const byHeight = new Map<number, MastTreeNodeView[]>();
  const visit = (node: MastNode, isRoot: boolean) => {
    const view: MastTreeNodeView = {
      label: isRoot ? 'Root MAST (TapBranch)' : node.label,
      hashHex: node.hashHex,
      height: node.height,
      leafIndex: node.leafIndex,
      onChosenPath: node.onChosenPath,
    };
    const bucket = byHeight.get(node.height) ?? [];
    bucket.push(view);
    byHeight.set(node.height, bucket);
    if (node.children) {
      visit(node.children[0], false);
      visit(node.children[1], false);
    }
  };
  visit(root, true);
  return [...byHeight.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, nodes]) => nodes);
}

function addressFromProgram(programHex: string): string {
  const bytes = hexToBytes(programHex).bytes;
  if (!bytes) throw new Error('Program alamat contoh tidak valid.');
  return encodeSegwitAddress('bc', 0, bytes).address;
}

function buildTx(mode: WitnessMode, scriptsHex: string[], chosenLeafIndex: number) {
  return buildComparisonTransaction({
    mode,
    txidHex: DEFAULT_TXID,
    vout: 0,
    inputAmountSat: INPUT_AMOUNT_SAT,
    sendSat: SEND_SAT,
    feeSat: FEE_SAT,
    recipientAddress: addressFromProgram(RECIPIENT_PROGRAM),
    changeAddress: addressFromProgram(CHANGE_PROGRAM),
    internalPubkeyXOnlyHex: WITNESS_INTERNAL_X,
    scriptsHex,
    chosenLeafIndex,
  });
}

function labelWitnessItems(
  mode: WitnessMode,
  tx: ComparisonTxResult,
  scriptPath: TaprootScriptPathResult | undefined,
  chosenLeafIndex: number
): WitnessItemView[] {
  const demoNote = tx.demoWitness
    ? 'Byte contoh buatan simulator — bukan tanda tangan kriptografis valid atas transaksi ini.'
    : '';
  return tx.witnessItems.map((hex, index) => {
    const byteLength = hex.length / 2;
    if (mode === 'p2tr-key') {
      return {
        index,
        role: 'signature' as const,
        label: 'Tanda tangan Schnorr BIP 340 (DEMO)',
        hex,
        byteLength,
        note: `64 byte, diverifikasi terhadap output key Q. ${demoNote}`,
      };
    }
    if (mode === 'p2tr-script') {
      if (index === 0) {
        return {
          index,
          role: 'signature' as const,
          label: 'Tanda tangan Schnorr untuk script (DEMO)',
          hex,
          byteLength,
          note: `Tanda tangan atas sighash BIP 341 dari eksekusi script. ${demoNote}`,
        };
      }
      if (index === 1) {
        return {
          index,
          role: 'script' as const,
          label: `Script leaf terpilih (Leaf #${chosenLeafIndex + 1})`,
          hex,
          byteLength,
          note: scriptPath?.leaves[chosenLeafIndex]
            ? `Hash TapLeaf-nya: ${scriptPath.leaves[chosenLeafIndex].leafHashHex}`
            : 'Script yang dibuka pada spend ini; leaf lain tetap tersembunyi di pohon.',
        };
      }
      return {
        index,
        role: 'control-block' as const,
        label: 'Control block',
        hex,
        byteLength,
        note: 'Membuktikan script terpilih termasuk dalam pohon MAST yang ter-commit ke Q.',
      };
    }
    // p2wpkh: [DER signature + sighash byte, compressed pubkey]
    if (index === 0) {
      return {
        index,
        role: 'signature' as const,
        label: 'Tanda tangan ECDSA DER + byte SIGHASH (DEMO)',
        hex,
        byteLength,
        note: `DER 71 byte termasuk byte sighash ALL di akhir. ${demoNote}`,
      };
    }
    return {
      index,
      role: 'pubkey' as const,
      label: 'Kunci publik compressed',
      hex,
      byteLength,
      note: '33 byte diawali 02/03; HASH160-nya harus sama dengan program output.',
    };
  });
}

function breakDownControlBlock(
  scriptPath: TaprootScriptPathResult
): ControlBlockPart[] {
  const cbHex = scriptPath.controlBlockHex;
  if (!cbHex || cbHex.length < 66) return [];
  const parts: ControlBlockPart[] = [
    {
      label: 'Byte leaf version + paritas',
      hex: cbHex.slice(0, 2),
      byteLength: 1,
      note: `0xc0 = leaf version Tapscript; bit rendah (0x${cbHex.slice(
        0,
        2
      )}) = paritas Y dari output key Q (${scriptPath.outputKeyParity}).`,
    },
    {
      label: 'Internal key (x-only)',
      hex: cbHex.slice(2, 66),
      byteLength: 32,
      note: `Kunci internal ${scriptPath.internalPubkeyXOnlyHex.slice(0, 16)}… yang di-tweak.`,
    },
  ];
  for (let i = 66; i + 64 <= cbHex.length; i += 64) {
    parts.push({
      label: `Node jalur #${(i - 66) / 64 + 1}`,
      hex: cbHex.slice(i, i + 64),
      byteLength: 32,
      note: 'Hash sibling yang dilipat dengan TapBranch terurut menuju root.',
    });
  }
  return parts;
}

export function buildWitnessStructurePreview(
  mode: WitnessMode,
  chosenLeafIndex = 0,
  scriptsHex: string[] = WITNESS_DEFAULT_SCRIPTS
): WitnessStructurePreview {
  const scripts = scriptsHex.length > 0 ? scriptsHex : WITNESS_DEFAULT_SCRIPTS;
  const clampedLeaf = Math.min(Math.max(0, chosenLeafIndex), scripts.length - 1);

  const tx = buildTx(mode, scripts, clampedLeaf);
  const comparison: WitnessModeComparisonRow[] = WITNESS_STRUCTURE_MODES.map((m) => {
    const row = buildTx(m.id, scripts, clampedLeaf);
    return {
      mode: m.id,
      label: m.shortLabel,
      witnessItemCount: row.witnessItems.length,
      witnessBytes: row.witnessBytes,
      vBytes: row.vBytes,
      txid: row.txid,
      wtxid: row.wtxid,
      txidEqualsWtxid: row.txid === row.wtxid,
    };
  });

  if (!tx.valid) {
    return {
      valid: false,
      error: tx.error || 'Transaksi perbandingan tidak valid.',
      mode,
      chosenLeafIndex: clampedLeaf,
      leafCount: scripts.length,
      tx,
      spans: [],
      witnessItems: [],
      controlBlockParts: [],
      treeLevels: [],
      comparison,
    };
  }

  const parsed = parseRawTransaction(tx.rawHex);

  let scriptPath: TaprootScriptPathResult | undefined;
  let controlBlockValid: boolean | undefined;
  let treeLevels: MastTreeNodeView[][] = [];
  let paymentAddress: string | undefined;
  if (mode === 'p2tr-script') {
    scriptPath = computeTaprootScriptPath(WITNESS_INTERNAL_X, scripts, {
      chosenLeafIndex: clampedLeaf,
    });
    paymentAddress = scriptPath.paymentAddress;
    const leaf = scriptPath.leaves[scriptPath.chosenLeafIndex];
    if (leaf) {
      controlBlockValid = verifyTaprootControlBlock({
        leafHashHex: leaf.leafHashHex,
        controlBlockHex: scriptPath.controlBlockHex,
        outputKeyXOnlyHex: scriptPath.tweakedPubkeyXOnlyHex,
      }).valid;
    }
    const root = buildMastRange(scripts, 0, scripts.length, clampedLeaf);
    if (root) treeLevels = flattenTreeLevels(root);
  }

  return {
    valid: true,
    mode,
    chosenLeafIndex: clampedLeaf,
    leafCount: scripts.length,
    tx,
    spans: parsed.valid ? parsed.spans : [],
    witnessItems: labelWitnessItems(mode, tx, scriptPath, clampedLeaf),
    scriptSigHex:
      mode === 'legacy' ? parsed.inputs[0]?.scriptSigHex || undefined : undefined,
    scriptPath,
    controlBlockParts: scriptPath ? breakDownControlBlock(scriptPath) : [],
    controlBlockValid,
    treeLevels,
    paymentAddress,
    comparison,
  };
}
