import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateBlockConsensus } from '../../src/crypto/consensus';
import {
  buildValidationPipeline,
  VALIDATION_SCENARIOS,
  type PipelineGateId,
  type ValidationScenarioId,
} from '../../src/components/module10/validationPipelineModel';

// Slice 6 & 6.1: pemetaan skenario gerbang validasi Modul 10 ke model existing.
// Verdict harus berasal dari validateBlockConsensus() — panel tidak boleh
// membuat validator kedua; satu-satunya tambahan adalah check skrip FIXTURE.

function gateStatuses(ids: ValidationScenarioId): Record<PipelineGateId, string> {
  const r = buildValidationPipeline(ids);
  return Object.fromEntries(r.gates.map((g) => [g.id, g.status])) as Record<PipelineGateId, string>;
}

function readM10(rel: string): string {
  return readFileSync(new URL(`../../src/${rel}`, import.meta.url), 'utf8');
}

describe('peta gerbang validasi blok & timeline UTXO (Slice 6.1)', () => {
  it('baseline valid: input diperiksa dulu lalu UpdateCoins menghapus UTXO & menambah output baru', () => {
    const r = buildValidationPipeline('valid');
    expect(r.accepted).toBe(true);
    expect(r.applied).toBe(true);
    expect(r.firstFailedGateId).toBeNull();
    expect(r.gates.every((g) => g.status === 'passed')).toBe(true);

    // Tahap pemeriksaan mendahului tahap UpdateCoins/flush
    expect(r.utxoTimeline[1].phaseKind).toBe('checking');
    expect(r.utxoTimeline[1].coins.every((c) => c.status === 'checking')).toBe(true);

    const last = r.utxoTimeline[r.utxoTimeline.length - 1];
    expect(last.phaseKind).toBe('persistent-after');
    expect(last.coins.some((c) => c.status === 'spent')).toBe(true);
    expect(last.coins.some((c) => c.status === 'created')).toBe(true);
    expect(r.utxoTimeline.map((s) => s.note).join(' ')).toContain('WriteUndoDataForBlock');
  });

  it('PoW gagal: Gerbang 0 (header), high-hash, tidak ada perubahan UTXO', () => {
    const r = buildValidationPipeline('pow-fail');
    expect(r.firstFailedGateId).toBe('header');
    expect(r.firstRejectCode).toBe('high-hash');
    expect(r.applied).toBe(false);
    const st = gateStatuses('pow-fail');
    expect(st.structural).toBe('not-run');
    expect(st.contextual).toBe('not-run');
    expect(st.state).toBe('not-run');
    const allCoins = r.utxoTimeline.flatMap((s) => s.coins);
    expect(allCoins.every((c) => c.status === 'available')).toBe(true);
  });

  it('Merkle mismatch: Gerbang 1 (CheckBlock), bad-txnmrklroot, tidak ada perubahan UTXO', () => {
    const r = buildValidationPipeline('merkle-mismatch');
    expect(r.firstFailedGateId).toBe('structural');
    expect(r.firstRejectCode).toBe('bad-txnmrklroot');
    expect(r.applied).toBe(false);
    expect(gateStatuses('merkle-mismatch').header).toBe('passed');
    expect(gateStatuses('merkle-mismatch').state).toBe('not-run');
    expect(r.utxoTimeline.flatMap((s) => s.coins).every((c) => c.status === 'available')).toBe(true);
  });

  it('timestamp MTP: Gerbang 0, time-too-old, tidak ada perubahan UTXO', () => {
    const r = buildValidationPipeline('mtp-fail');
    expect(r.firstFailedGateId).toBe('header');
    expect(r.firstRejectCode).toBe('time-too-old');
    expect(r.applied).toBe(false);
    expect(r.utxoTimeline.flatMap((s) => s.coins).every((c) => c.status === 'available')).toBe(true);
  });

  it('coinbase height mismatch: Gerbang 1b (kontekstual), bad-cb-height, tidak ada perubahan UTXO', () => {
    const r = buildValidationPipeline('coinbase-height');
    expect(r.firstFailedGateId).toBe('contextual');
    expect(r.firstRejectCode).toBe('bad-cb-height');
    expect(r.applied).toBe(false);
    expect(gateStatuses('coinbase-height').structural).toBe('passed');
    expect(gateStatuses('coinbase-height').state).toBe('not-run');
    expect(r.utxoTimeline.flatMap((s) => s.coins).every((c) => c.status === 'available')).toBe(true);
  });

  it('UTXO tidak ditemukan: input gagal diperiksa & TIDAK PERNAH ditandai berhasil dibelanjakan', () => {
    const r = buildValidationPipeline('missing-utxo');
    expect(r.firstFailedGateId).toBe('state');
    expect(r.firstRejectCode).toBe('bad-txns-inputs-missingorspent');
    expect(r.applied).toBe(false);

    const allCoins = r.utxoTimeline.flatMap((s) => s.coins);
    expect(allCoins.some((c) => c.status === 'missing')).toBe(true);
    expect(allCoins.some((c) => c.status === 'checking')).toBe(true);
    expect(allCoins.some((c) => c.status === 'discarded')).toBe(true);
    expect(allCoins.some((c) => c.status === 'spent' || c.status === 'spent-temp')).toBe(false);
    expect(allCoins.some((c) => c.status === 'created' || c.status === 'created-temp')).toBe(false);
    expect(r.outcomeNote).toContain('dibuang');
  });

  it('output melebihi input: transaksi gagal pemeriksaan nilai sebelum UpdateCoins', () => {
    const r = buildValidationPipeline('output-exceeds');
    expect(r.firstFailedGateId).toBe('state');
    expect(r.firstRejectCode).toBe('bad-txns-in-belowout');
    expect(r.applied).toBe(false);

    const allCoins = r.utxoTimeline.flatMap((s) => s.coins);
    expect(allCoins.some((c) => c.status === 'checking')).toBe(true);
    expect(allCoins.some((c) => c.status === 'discarded')).toBe(true);
    expect(allCoins.some((c) => c.status === 'spent' || c.status === 'spent-temp')).toBe(false);
    expect(allCoins.some((c) => c.status === 'created' || c.status === 'created-temp')).toBe(false);
  });

  it('script gagal (fixture): model dasar tetap accepted, transaksi gagal skrip tidak menerapkan UpdateCoins', () => {
    const r = buildValidationPipeline('script-fail');
    // Perilaku consensus.ts tidak diubah: tanpa check fixture, model lolos.
    expect(r.baseReport.accepted).toBe(true);
    expect(r.accepted).toBe(false);
    expect(r.applied).toBe(false);
    expect(r.firstFailedGateId).toBe('state');
    expect(r.firstRejectCode).toContain('fixture');
    const scriptCheck = r.gates
      .find((g) => g.id === 'state')
      ?.checks.find((c) => c.id === 'script-verify');
    expect(scriptCheck?.evidence).toBe('fixture-boolean');
    expect(scriptCheck?.label).toContain('FIXTURE');
    expect(scriptCheck?.coreSymbol).toBe('CheckInputScripts');

    const allCoins = r.utxoTimeline.flatMap((s) => s.coins);
    expect(allCoins.some((c) => c.status === 'checking')).toBe(true);
    expect(allCoins.some((c) => c.status === 'discarded')).toBe(true);
    expect(allCoins.some((c) => c.status === 'spent' || c.status === 'spent-temp')).toBe(false);
    expect(allCoins.some((c) => c.status === 'created' || c.status === 'created-temp')).toBe(false);
  });

  it('coinbase berlebih 1 sat: bad-cb-amount membedakan perubahan cache sementara vs pembatalan (tidak persisten)', () => {
    const r = buildValidationPipeline('coinbase-excess');
    expect(r.firstFailedGateId).toBe('state');
    expect(r.firstRejectCode).toBe('bad-cb-amount');
    expect(r.applied).toBe(false);

    // Tahap 2 menunjukkan perubahan sementara di CCoinsViewCache (bukan state persisten)
    const tempStage = r.utxoTimeline[1];
    expect(tempStage.phaseKind).toBe('temp-cache');
    expect(tempStage.coins.some((c) => c.status === 'spent-temp')).toBe(true);
    expect(tempStage.coins.some((c) => c.status === 'created-temp')).toBe(true);

    // Tahap 3 menunjukkan perubahan cache dibuang, tanpa ada status persisten spent/created
    const finalStage = r.utxoTimeline[r.utxoTimeline.length - 1];
    expect(finalStage.phaseKind).toBe('discarded');
    expect(finalStage.coins.every((c) => c.status === 'discarded')).toBe(true);
    const allCoins = r.utxoTimeline.flatMap((s) => s.coins);
    expect(allCoins.some((c) => c.status === 'spent' || c.status === 'created')).toBe(false);
  });

  it('semua skenario kegagalan tidak menerapkan UTXO persisten', () => {
    for (const s of VALIDATION_SCENARIOS) {
      const r = buildValidationPipeline(s.id);
      if (s.id === 'valid') {
        expect(r.applied).toBe(true);
      } else {
        expect(r.applied).toBe(false);
        expect(r.firstFailedGateId).not.toBeNull();
        const allCoins = r.utxoTimeline.flatMap((stage) => stage.coins);
        expect(allCoins.some((c) => c.status === 'spent' || c.status === 'created')).toBe(false);
      }
    }
  });

  it('verdict skenario (selain skrip) identik dengan validateBlockConsensus langsung', () => {
    for (const s of VALIDATION_SCENARIOS) {
      if (s.id === 'script-fail') continue;
      const r = buildValidationPipeline(s.id);
      const direct = validateBlockConsensus(r.input);
      expect(r.accepted).toBe(direct.accepted);
      expect(r.firstRejectCode).toBe(direct.firstRejectCode);
    }
  });

  it('semantik undo dipisahkan dari pembatalan cache saat gagal & hanya dipakai untuk DisconnectBlock saat reorg', () => {
    const r = buildValidationPipeline('valid');
    expect(r.undoSemantics.cacheDiscard).toContain('CCoinsViewCache');
    expect(r.undoSemantics.cacheDiscard).toContain('TIDAK dipakai');
    expect(r.undoSemantics.undoRecording).toContain('WriteUndoDataForBlock');
    expect(r.undoSemantics.reorgDisconnect).toContain('DisconnectBlock');
  });

  it('semantik short-circuit jujur: gerbang adalah pemetaan edukatif dari verdict model, bukan klaim eksekusi Core literal', () => {
    const r = buildValidationPipeline('pow-fail');
    expect(r.mappingNotice).toContain('pemetaan edukatif');
    expect(r.mappingNotice).toContain('validateBlockConsensus()');
    expect(r.mappingNotice).toContain('bukan rekonstruksi');

    for (const gate of r.gates) {
      expect(gate.notRunNote).not.toContain('Tidak dijalankan karena');
    }

    const ui = readM10('components/module10/BlockValidationPipeline.tsx');
    expect(ui).not.toContain("'Belum dijalankan'");
    expect(ui).toContain('Tidak dilanjutkan di simulasi');
  });

  it('pemetaan gerbang dan materi Modul 10 selaras dengan Bitcoin Core v28.0', () => {
    const r = buildValidationPipeline('valid');
    expect(r.gates.map((g) => g.id)).toEqual(['header', 'structural', 'contextual', 'state']);
    expect(r.gates[0].coreFunction).toContain('AcceptBlockHeader');
    expect(r.gates[1].coreFunction).toContain('CheckBlock');
    expect(r.gates[2].coreFunction).toContain('ContextualCheckBlock');
    expect(r.gates[3].coreFunction).toContain('ConnectBlock');
    expect(r.outcomeNote).toContain('bukan bukti diterima Bitcoin Core');

    // Weight penuh di ContextualCheckBlock (Gerbang 1b), SigOps Cost penuh di ConnectBlock (Gerbang 2)
    expect(r.gates[2].checks.map((c) => c.id)).toContain('block-weight');
    expect(r.gates[3].checks.map((c) => c.id)).toContain('block-sigops');

    // Materi Konsep & Glosarium konsisten dengan Core v28.0
    const concept = readM10('components/module10/ConceptSectionM10.tsx');
    expect(concept).toContain('TX_NO_WITNESS');
    expect(concept).toContain('GetBlockWeight');
    expect(concept).toContain('GetTransactionSigOpCost');
    expect(concept).toContain('SequenceLocks');
    expect(concept).toContain('BIP 113');
    expect(concept).toContain('BIP 68');
  });
});

