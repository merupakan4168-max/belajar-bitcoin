import { describe, expect, it } from 'vitest';
import { validateBlockConsensus } from '../../src/crypto/consensus';
import {
  buildValidationPipeline,
  VALIDATION_SCENARIOS,
  type PipelineGateId,
  type ValidationScenarioId,
} from '../../src/components/module10/validationPipelineModel';

// Slice 6: pemetaan skenario gerbang validasi Modul 10 ke model existing.
// Verdict harus berasal dari validateBlockConsensus() — panel tidak boleh
// membuat validator kedua; satu-satunya tambahan adalah check skrip FIXTURE.

function gateStatuses(ids: ValidationScenarioId): Record<PipelineGateId, string> {
  const r = buildValidationPipeline(ids);
  return Object.fromEntries(r.gates.map((g) => [g.id, g.status])) as Record<PipelineGateId, string>;
}

describe('peta gerbang validasi blok (Slice 6)', () => {
  it('baseline valid: semua gerbang lolos dan UTXO diterapkan', () => {
    const r = buildValidationPipeline('valid');
    expect(r.accepted).toBe(true);
    expect(r.applied).toBe(true);
    expect(r.firstFailedGateId).toBeNull();
    expect(r.gates.every((g) => g.status === 'passed')).toBe(true);
    const last = r.utxoTimeline[r.utxoTimeline.length - 1];
    expect(last.coins.some((c) => c.status === 'created')).toBe(true);
    expect(r.utxoTimeline.map((s) => s.note).join(' ')).toContain('undo');
  });

  it('PoW gagal: Gerbang 0 (header), high-hash, gerbang berikutnya tidak dijalankan', () => {
    const r = buildValidationPipeline('pow-fail');
    expect(r.firstFailedGateId).toBe('header');
    expect(r.firstRejectCode).toBe('high-hash');
    expect(r.applied).toBe(false);
    const st = gateStatuses('pow-fail');
    expect(st.structural).toBe('not-run');
    expect(st.contextual).toBe('not-run');
    expect(st.state).toBe('not-run');
    expect(r.utxoTimeline.every((s) => s.coins.every((c) => c.status !== 'created'))).toBe(true);
  });

  it('Merkle mismatch: Gerbang 1 (CheckBlock), bad-txnmrklroot', () => {
    const r = buildValidationPipeline('merkle-mismatch');
    expect(r.firstFailedGateId).toBe('structural');
    expect(r.firstRejectCode).toBe('bad-txnmrklroot');
    expect(r.applied).toBe(false);
    expect(gateStatuses('merkle-mismatch').header).toBe('passed');
    expect(gateStatuses('merkle-mismatch').state).toBe('not-run');
  });

  it('timestamp MTP: Gerbang 0, time-too-old', () => {
    const r = buildValidationPipeline('mtp-fail');
    expect(r.firstFailedGateId).toBe('header');
    expect(r.firstRejectCode).toBe('time-too-old');
    expect(r.applied).toBe(false);
  });

  it('coinbase height mismatch: Gerbang 1b (kontekstual), bad-cb-height', () => {
    const r = buildValidationPipeline('coinbase-height');
    expect(r.firstFailedGateId).toBe('contextual');
    expect(r.firstRejectCode).toBe('bad-cb-height');
    expect(r.applied).toBe(false);
    expect(gateStatuses('coinbase-height').structural).toBe('passed');
    expect(gateStatuses('coinbase-height').state).toBe('not-run');
  });

  it('UTXO hilang: Gerbang 2 (state), bad-txns-inputs-missingorspent, timeline menunjukkan missing', () => {
    const r = buildValidationPipeline('missing-utxo');
    expect(r.firstFailedGateId).toBe('state');
    expect(r.firstRejectCode).toBe('bad-txns-inputs-missingorspent');
    expect(r.applied).toBe(false);
    const allCoins = r.utxoTimeline.flatMap((s) => s.coins);
    expect(allCoins.some((c) => c.status === 'missing')).toBe(true);
    expect(r.outcomeNote).toContain('dibuang');
  });

  it('script gagal: FIXTURE pada Gerbang 2 — model dasar tetap accepted, panel menolak', () => {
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
  });

  it('output melebihi input: Gerbang 2, bad-txns-in-belowout sebagai kegagalan pertama', () => {
    const r = buildValidationPipeline('output-exceeds');
    expect(r.firstFailedGateId).toBe('state');
    expect(r.firstRejectCode).toBe('bad-txns-in-belowout');
    expect(r.applied).toBe(false);
  });

  it('coinbase berlebih 1 sat: Gerbang 2, bad-cb-amount', () => {
    const r = buildValidationPipeline('coinbase-excess');
    expect(r.firstFailedGateId).toBe('state');
    expect(r.firstRejectCode).toBe('bad-cb-amount');
    expect(r.applied).toBe(false);
  });

  it('semua skenario kegagalan tidak menerapkan UTXO', () => {
    for (const s of VALIDATION_SCENARIOS) {
      const r = buildValidationPipeline(s.id);
      if (s.id === 'valid') {
        expect(r.applied).toBe(true);
      } else {
        expect(r.applied).toBe(false);
        expect(r.firstFailedGateId).not.toBeNull();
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

  it('gerbang mencantumkan fungsi Core v28.0 dan nomor gerbang berurutan', () => {
    const r = buildValidationPipeline('valid');
    expect(r.gates.map((g) => g.id)).toEqual(['header', 'structural', 'contextual', 'state']);
    expect(r.gates[0].coreFunction).toContain('AcceptBlockHeader');
    expect(r.gates[1].coreFunction).toContain('CheckBlock');
    expect(r.gates[2].coreFunction).toContain('ContextualCheckBlock');
    expect(r.gates[3].coreFunction).toContain('ConnectBlock');
    expect(r.outcomeNote).toContain('bukan bukti diterima Bitcoin Core');
  });
});
