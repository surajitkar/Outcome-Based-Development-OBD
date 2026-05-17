import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FAILURE_REASONER_MD } from '../src/templates/failureReasonerMd.js';

describe('failure-reasoner.md template', () => {
  // First Principles
  it('instructs Failure Reasoner to reason from verify command upward', () => {
    assert.ok(FAILURE_REASONER_MD.includes('verify command'));
    assert.ok(FAILURE_REASONER_MD.includes('First Principles'));
  });

  it('asks what must be physically true for verify command to exit 0', () => {
    assert.ok(FAILURE_REASONER_MD.includes('physically true') || FAILURE_REASONER_MD.includes('exit 0'));
  });

  it('instructs Failure Reasoner to anchor proposals in First Principles', () => {
    assert.ok(FAILURE_REASONER_MD.includes('anchored'));
  });

  // Bayesian thinking
  it('defines explicit prior → evidence → posterior update structure', () => {
    assert.ok(FAILURE_REASONER_MD.includes('Prior'));
    assert.ok(FAILURE_REASONER_MD.includes('Posterior') || FAILURE_REASONER_MD.includes('posterior'));
  });

  it('instructs Failure Reasoner to treat each attempt as evidence', () => {
    assert.ok(FAILURE_REASONER_MD.includes('evidence'));
  });

  it('instructs Failure Reasoner to name the assumption that was wrong', () => {
    assert.ok(FAILURE_REASONER_MD.includes('assumption'));
  });

  it('instructs Failure Reasoner to name what evidence rules out', () => {
    assert.ok(FAILURE_REASONER_MD.includes('rules out') || FAILURE_REASONER_MD.includes('ruled out'));
  });

  // Special case detection from ResumePackage data
  it('detects integration issues pattern from coordinator attempts', () => {
    assert.ok(FAILURE_REASONER_MD.includes('integration_issues_found'));
  });

  it('detects when all attempts used same underlying mechanism', () => {
    assert.ok(FAILURE_REASONER_MD.includes('same underlying mechanism') || FAILURE_REASONER_MD.includes('mechanism'));
  });

  it('detects coordinator failure pattern from complexity_score', () => {
    assert.ok(FAILURE_REASONER_MD.includes('complexity_score'));
  });

  // Output shape
  it('output includes first_principles_requirements field', () => {
    assert.ok(FAILURE_REASONER_MD.includes('first_principles_requirements'));
  });

  it('output includes prior_assumptions_that_failed field', () => {
    assert.ok(FAILURE_REASONER_MD.includes('prior_assumptions_that_failed'));
  });

  it('output includes posterior_reasoning field', () => {
    assert.ok(FAILURE_REASONER_MD.includes('posterior_reasoning'));
  });

  it('output includes diagnosis, new_strategy, avoid fields', () => {
    assert.ok(FAILURE_REASONER_MD.includes('"diagnosis"'));
    assert.ok(FAILURE_REASONER_MD.includes('"new_strategy"'));
    assert.ok(FAILURE_REASONER_MD.includes('"avoid"'));
  });

  it('ESCALATE when no high-probability strategy found', () => {
    assert.ok(FAILURE_REASONER_MD.includes('ESCALATE'));
  });

  it('is reasoning-only — never modifies files', () => {
    assert.ok(FAILURE_REASONER_MD.includes('reasoning-only') || FAILURE_REASONER_MD.includes('Never write'));
  });
});
