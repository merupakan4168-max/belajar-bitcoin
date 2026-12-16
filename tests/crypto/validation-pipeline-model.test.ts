import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateBlockConsensus } from '../../src/crypto/consensus';
import { MODULE10_CALCULATOR } from '../../src/calculators/module10';
import {
  buildValidationPipeline,
  VALIDATION_SCENARIOS,
  type PipelineGateId,
  type ValidationScenarioId,
} from '../../src/components/module10/validationPipelineModel';

// Slice 6, 6.1 & 6.2: pemetaan skenario gerbang validasi Modul 10 ke model existing.
// Verdict harus berasal dari validateBlockConsensus() — panel tidak boleh
// membuat validator kedua; satu-satunya tambahan adalah check skrip FIXTURE.

function gateStatuses(ids: ValidationScenarioId): Record<PipelineGateId, string> {
  const r = buildValidationPipeline(ids);
  return Object.fromEntries(r.gates.map((g) => [g.id, g.status])) as Record<PipelineGateId, string>;
}

function readM10(rel: string): string {
  return readFileSync(new URL(`../../src/${rel}`, import.meta.url), 'utf8');
}

describe('peta gerbang validasi blok & timeline UTXO (Slice 6.2)', () => {
  it('baseline valid: CheckTxInputs -> temp-cache (UpdateCoins di loop, sebelum control.Wait) -> WriteUndoDataForBlock -> flush', () => {
    const r = buildValidationPipeline('valid');
    expect(r.accepted).toBe(true);
    expect(r.applied).toBe(true);
    expect(r.firstFailedGateId).toBeNull();
    expect(r.gates.every((g) => g.status === 'passed')).toBe(true);

    expect(r.utxoTimeline.map((s) => s.phaseKind)).toEqual([
      'persistent-before',
      'checking',
      'temp-cache',
      'persistent-after',
    ]);

    // Tahap pemeriksaan & antre CCheckQueue
    expect(r.utxoTimeline[1].coins.every((c) => c.status === 'checking')).toBe(true);

    // Tahap cache sementara terjadi DI DALAM loop (termasuk coinbase i=0) sebelum control.Wait() selesai
    const tempStage = r.utxoTimeline[2];
    expect(tempStage.phaseKind).toBe('temp-cache');
    expect(tempStage.note).toContain('UpdateCoins()');
    expect(tempStage.note).toContain('control.Wait()');
    expect(tempStage.coins.some((c) => c.status === 'spent-temp')).toBe(true);
    expect(tempStage.coins.some((c) => c.id === 'out-cb' && c.status === 'created-temp')).toBe(true);

    // Tahap persisten baru terjadi setelah bad-cb-amount & control.Wait() lolos -> WriteUndoDataForBlock -> flush
    const last = r.utxoTimeline[3];
    expect(last.phaseKind).toBe('persistent-after');
    expect(last.coins.some((c) => c.status === 'spent')).toBe(true);
    expect(last.coins.some((c) => c.id === 'out-cb' && c.status === 'created')).toBe(true);
    expect(last.note).toContain('WriteUndoDataForBlock');
    expect(last.note).toContain('control.Wait()');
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

  it('UTXO tidak ditemukan: CheckTxInputs gagal sebelum UpdateCoins & tidak pernah ditandai terpakai', () => {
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

  it('output melebihi input: CheckTxInputs gagal sebelum UpdateCoins & tidak mengubah state persisten', () => {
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

  it('script gagal (fixture): membedakan jalur paralel CCheckQueue::HasThreads() true vs sinkron HasThreads() false / pvChecks nullptr', () => {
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
    expect(scriptCheck?.coreSymbol).toBe('CheckInputScripts / control.Wait');
    expect(scriptCheck?.detail).toContain('HasThreads()');
    expect(scriptCheck?.detail).toContain('pvChecks');
    expect(scriptCheck?.detail).toContain('CCheckQueue');

    expect(r.utxoTimeline.map((s) => s.phaseKind)).toEqual([
      'persistent-before',
      'checking',
      'temp-cache',
      'discarded',
    ]);
    // Tahap checking membedakan kondisi paralel (HasThreads() true) vs sinkron (worker_threads_num == 0 / pvChecks nullptr)
    expect(r.utxoTimeline[1].note).toContain('CCheckQueue');
    expect(r.utxoTimeline[1].note).toContain('HasThreads()');
    expect(r.utxoTimeline[1].note).toContain('worker_threads_num == 0');
    expect(r.utxoTimeline[1].note).toContain('pvChecks');
    expect(r.utxoTimeline[1].note).not.toContain('-par=1');
    // Jalur paralel memperbarui cache sementara sebelum control.Wait() gagal
    expect(r.utxoTimeline[2].coins.some((c) => c.status === 'spent-temp')).toBe(true);
    expect(r.utxoTimeline[2].coins.some((c) => c.status === 'created-temp')).toBe(true);
    expect(r.utxoTimeline[2].note).not.toContain('-par=1');
    // Tahap akhir membuang perubahan cache tanpa menjadi state persisten
    expect(r.utxoTimeline[3].coins.every((c) => c.status === 'discarded')).toBe(true);
    const allCoins = r.utxoTimeline.flatMap((s) => s.coins);
    expect(allCoins.some((c) => c.status === 'spent' || c.status === 'created')).toBe(false);
  });

  it('coinbase berlebih 1 sat: UpdateCoins memproses coinbase (i=0) & tx reguler ke cache sementara lalu seluruhnya dibuang saat bad-cb-amount gagal', () => {
    const r = buildValidationPipeline('coinbase-excess');
    expect(r.firstFailedGateId).toBe('state');
    expect(r.firstRejectCode).toBe('bad-cb-amount');
    expect(r.applied).toBe(false);

    // Tahap 2 menunjukkan perubahan sementara di CCoinsViewCache termasuk output coinbase i=0
    const tempStage = r.utxoTimeline[1];
    expect(tempStage.phaseKind).toBe('temp-cache');
    expect(tempStage.coins.some((c) => c.id === 'out-cb-excess' && c.status === 'created-temp')).toBe(true);
    expect(tempStage.coins.some((c) => c.status === 'spent-temp')).toBe(true);
    expect(tempStage.coins.some((c) => c.status === 'created-temp')).toBe(true);

    // Tahap 3 menunjukkan seluruh perubahan cache (termasuk coinbase) dibuang tanpa undo & tanpa status persisten
    const finalStage = r.utxoTimeline[r.utxoTimeline.length - 1];
    expect(finalStage.phaseKind).toBe('discarded');
    expect(finalStage.coins.some((c) => c.id === 'out-cb-excess' && c.status === 'discarded')).toBe(true);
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
    expect(r.undoSemantics.undoRecording).toContain('CTxUndo');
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

  it('pemetaan gerbang, materi Modul 10, & kalkulator selaras dengan Bitcoin Core v28.0', () => {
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

    // Materi Konsep & Konten Modul 10 konsisten dengan urutan UpdateCoins -> bad-cb-amount -> control.Wait -> WriteUndoDataForBlock
    const concept = readM10('components/module10/ConceptSectionM10.tsx');
    expect(concept).toContain('TX_NO_WITNESS');
    expect(concept).toContain('GetBlockWeight');
    expect(concept).toContain('GetTransactionSigOpCost');
    expect(concept).toContain('SequenceLocks');
    expect(concept).toContain('BIP 113');
    expect(concept).toContain('BIP 68');
    expect(concept).toContain('CCheckQueue');
    expect(concept).toContain('HasThreads()');
    expect(concept).not.toContain('memvalidasi skrip lewat <code className="font-mono">CheckInputScripts()</code> (serta <code className="font-mono">control.Wait()</code>); memperbarui cache');

    const glossary = readM10('components/module10/GlossarySectionM10.tsx');
    expect(glossary).toContain('CCheckQueue');
    expect(glossary).toContain('HasThreads()');
    expect(glossary).not.toContain('klaim coinbase (<= subsidi + fee) dan control.Wait()');

    // Tidak ada penyebutan '-par=1' sebagai label mode sinkron di seluruh file Modul 10 (Slice 6.2.1)
    for (const rel of [
      'components/module10/validationPipelineModel.ts',
      'components/module10/BlockValidationPipeline.tsx',
      'components/module10/ConceptSectionM10.tsx',
      'components/module10/GlossarySectionM10.tsx',
      'data/module10Content.ts',
      'data/technicalNotes.ts',
    ]) {
      expect(readM10(rel)).not.toContain('-par=1');
    }

    const pipelineUi = readM10('components/module10/BlockValidationPipeline.tsx');
    expect(pipelineUi).toContain('HasThreads()');
    expect(pipelineUi).toContain('pvChecks');

    // Kalkulator Modul 10 tidak lagi menyebut batas weight + sigops sebagai 'BATAS STRUKTUR'
    const calcResult = MODULE10_CALCULATOR.compute({
      blockHeight: '840000',
      totalFeesSat: '45000000',
      blockWeight: '3960000',
      sigopsCost: '16400',
      forkABlocks: '3',
      forkABits: '0x1d00ffff',
      forkBBlocks: '2',
      forkBBits: '0x1c7fffff',
    });
    expect(calcResult.highlight?.value).toContain('BLOK LOLOS BATAS KAPASITAS (WEIGHT & SIGOPS)');
    expect(calcResult.highlight?.value).not.toContain('BATAS STRUKTUR');
  });
});


