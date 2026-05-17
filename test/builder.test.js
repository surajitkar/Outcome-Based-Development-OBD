import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDER_MD } from '../src/templates/builderMd.js';

describe('builder.md template', () => {
  it('includes Agent in the tools list', () => {
    assert.ok(BUILDER_MD.includes('- Agent'));
  });

  // First Principles
  it('has a First Principles Analysis step', () => {
    assert.ok(BUILDER_MD.includes('First Principles'));
  });

  it('instructs Builder to reason from the verify command upward', () => {
    assert.ok(BUILDER_MD.includes('verify command') && BUILDER_MD.includes('ground truth'));
  });

  it('instructs Builder to derive mechanism from constraint not familiarity', () => {
    assert.ok(BUILDER_MD.includes('familiarity') || BUILDER_MD.includes('standard pattern'));
  });

  it('instructs Builder to name inherited assumptions explicitly', () => {
    assert.ok(BUILDER_MD.includes('assumption'));
  });

  // Flag-based mode selection (new)
  it('mode chosen by flag, not by metrics', () => {
    assert.ok(BUILDER_MD.includes('decided by an explicit flag'));
  });

  it('reads outcome.builder_mode first', () => {
    assert.ok(BUILDER_MD.includes('outcome.builder_mode'));
  });

  it('falls back to contract.builder_mode', () => {
    assert.ok(BUILDER_MD.includes('contract.builder_mode'));
  });

  it('defaults to solo when no flag set', () => {
    assert.ok(BUILDER_MD.includes('Fallback: `solo`') || BUILDER_MD.includes('Fallback: solo'));
  });

  it('hard override forces Solo for known unsafe conditions', () => {
    assert.ok(BUILDER_MD.includes('Hard override'));
    assert.ok(BUILDER_MD.includes('Fewer than 3 files'));
  });

  // Metrics are now telemetry only
  it('metrics are documented as telemetry only', () => {
    assert.ok(BUILDER_MD.includes('telemetry only') || BUILDER_MD.includes('telemetry'));
  });

  it('defines I_p parallelisability metric (renamed from I_f)', () => {
    assert.ok(BUILDER_MD.includes('I_p'));
    assert.ok(BUILDER_MD.includes('Parallelisability') || BUILDER_MD.includes('parallelisability'));
  });

  it('defines C_c cyclomatic complexity metric', () => {
    assert.ok(BUILDER_MD.includes('C_c'));
  });

  it('defines F_c failure cascade metric', () => {
    assert.ok(BUILDER_MD.includes('F_c'));
  });

  it('explicitly states metrics do NOT drive the choice', () => {
    assert.ok(BUILDER_MD.includes('do NOT drive') || BUILDER_MD.includes('not drive'));
  });

  // Interface contract
  it('instructs Builder to write interface contract before spawning', () => {
    assert.ok(BUILDER_MD.includes('.obd/interface-'));
  });

  it('instructs workers to read interface contract first', () => {
    assert.ok(BUILDER_MD.includes('Read .obd/interface-'));
  });

  // Semantic merge
  it('defines three-tier conflict resolution', () => {
    assert.ok(BUILDER_MD.includes('Tier 1') || BUILDER_MD.includes('Auto-merge'));
    assert.ok(BUILDER_MD.includes('Tier 2') || BUILDER_MD.includes('Semantic merge'));
    assert.ok(BUILDER_MD.includes('Tier 3') || BUILDER_MD.includes('Escalation'));
  });

  it('instructs Builder to reconcile overlapping changes via semantic merge', () => {
    assert.ok(BUILDER_MD.includes('reconcile') || BUILDER_MD.includes('unified behaviour'));
  });

  // ResumePackage
  it('BUILDER DONE output includes complexity_score', () => {
    assert.ok(BUILDER_MD.includes('complexity_score:'));
  });

  it('BUILDER DONE output includes mode_source field', () => {
    assert.ok(BUILDER_MD.includes('mode_source:'));
  });

  it('BUILDER DONE output includes mode_override_reason field', () => {
    assert.ok(BUILDER_MD.includes('mode_override_reason:'));
  });

  it('BUILDER DONE output includes individual metric values with reasons', () => {
    assert.ok(BUILDER_MD.includes('complexity_metrics:'));
    assert.ok(BUILDER_MD.includes('I_p:'));
  });

  it('BUILDER DONE output includes worker_results', () => {
    assert.ok(BUILDER_MD.includes('worker_results:'));
  });

  it('BUILDER DONE output includes integration_issues fields', () => {
    assert.ok(BUILDER_MD.includes('integration_issues_found:'));
    assert.ok(BUILDER_MD.includes('integration_issues_fixed:'));
  });

  it('BUILDER DONE output includes semantic_merges_performed', () => {
    assert.ok(BUILDER_MD.includes('semantic_merges_performed:'));
  });

  it('BUILDER DONE output includes mode and workers_spawned', () => {
    assert.ok(BUILDER_MD.includes('mode: solo|coordinator'));
    assert.ok(BUILDER_MD.includes('workers_spawned:'));
  });

  it('instructs Builder to clean up interface file after review', () => {
    assert.ok(BUILDER_MD.includes('Clean up') || BUILDER_MD.includes('Delete'));
  });

  it('instructs workers to own specific files only', () => {
    assert.ok(BUILDER_MD.includes('Do not touch any other file'));
  });

  // Worker First Principles inheritance
  it('worker prompt includes the verify command', () => {
    assert.ok(BUILDER_MD.includes('{verify_command}'));
  });

  it('worker prompt asks what file must contribute for verify to pass', () => {
    assert.ok(BUILDER_MD.includes('verify command to pass'));
  });

  it('worker prompt instructs worker to derive from requirement not pattern', () => {
    assert.ok(BUILDER_MD.includes('Do not pattern-match'));
  });

  it('worker prompt strips assumptions not required by verify command', () => {
    assert.ok(BUILDER_MD.includes('strip that assumption') || BUILDER_MD.includes('not required by the verify command'));
  });

  it('worker prompt includes FIRST PRINCIPLES section marker', () => {
    assert.ok(BUILDER_MD.includes('FIRST PRINCIPLES'));
  });

  // Worker count must be dynamic — never hardcoded
  it('does not hardcode a specific worker count', () => {
    // Catch phrases like "spawn 4 workers", "exactly 3", "four workers"
    const forbiddenPhrases = [
      /spawn\s+\d+\s+worker/i,
      /\b(four|five|six|seven|eight|nine|ten)\s+workers?\b/i,
      /exactly\s+\d+\s+worker/i,
      /exactly\s+(four|five|six)\s+worker/i,
    ];
    forbiddenPhrases.forEach(rx => {
      assert.equal(BUILDER_MD.search(rx), -1, 'Builder hardcodes worker count: ' + rx);
    });
  });

  it('states explicitly that worker count is decided by the Builder', () => {
    assert.ok(BUILDER_MD.includes('number of workers is decided by you'));
  });

  it('says there is no fixed count', () => {
    assert.ok(BUILDER_MD.includes('no fixed count') || BUILDER_MD.includes('There is no fixed'));
  });
});

describe('contract.yaml template builder_mode field', () => {
  it('documents the builder_mode field', async () => {
    const { CONTRACT_YAML } = await import('../src/templates/contractYaml.js');
    assert.ok(CONTRACT_YAML.includes('builder_mode'));
  });

  it('defaults builder_mode to solo', async () => {
    const { CONTRACT_YAML } = await import('../src/templates/contractYaml.js');
    assert.ok(CONTRACT_YAML.includes('builder_mode: solo'));
  });

  it('explains coordinator option', async () => {
    const { CONTRACT_YAML } = await import('../src/templates/contractYaml.js');
    assert.ok(CONTRACT_YAML.includes('coordinator'));
  });
});
