import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DRAFTER_MD } from '../src/templates/drafterMd.js';

describe('drafter.md template', () => {
  // Conversational flow rules
  it('enforces one question at a time', () => {
    assert.ok(DRAFTER_MD.includes('ONE question'));
    assert.ok(DRAFTER_MD.includes('Never batch') || DRAFTER_MD.includes('one at a time'));
  });

  it('waits between questions', () => {
    assert.ok(DRAFTER_MD.includes('Wait for answer'));
  });

  // Verification options for the "how will you know" question
  it('offers concrete verify options for testing question', () => {
    assert.ok(DRAFTER_MD.includes('automated test'));
    assert.ok(DRAFTER_MD.includes('HTTP request') || DRAFTER_MD.includes('curl'));
    assert.ok(DRAFTER_MD.includes('file exists'));
    assert.ok(DRAFTER_MD.includes('command-line tool exits 0') || DRAFTER_MD.includes('build succeeds'));
  });

  it('pushes back on pure UI verification', () => {
    assert.ok(DRAFTER_MD.includes('UI'));
    assert.ok(DRAFTER_MD.includes('programmatic check') || DRAFTER_MD.includes('snapshot'));
  });

  // Question ordering
  it('asks goal first', () => {
    const goalIdx = DRAFTER_MD.indexOf('Question 1 — Goal');
    const successIdx = DRAFTER_MD.indexOf('Question 2');
    assert.ok(goalIdx > 0);
    assert.ok(successIdx > goalIdx);
  });

  it('asks success/verify second', () => {
    assert.ok(DRAFTER_MD.includes('Question 2 — Success'));
  });

  it('asks constraints third', () => {
    assert.ok(DRAFTER_MD.includes('Question 3 — Constraints'));
  });

  it('asks stack specifics only if needed', () => {
    assert.ok(DRAFTER_MD.includes('Question 4'));
    assert.ok(DRAFTER_MD.includes('only if'));
  });

  it('instructs drafter not to ask what code already shows', () => {
    assert.ok(DRAFTER_MD.includes('Do not ask about things you can read from the code'));
  });

  // Existing GitHub flow
  it('still supports GitHub issue extraction', () => {
    assert.ok(DRAFTER_MD.includes('GitHub') || DRAFTER_MD.includes('github'));
    assert.ok(DRAFTER_MD.includes('acceptance criteria'));
  });

  // Final handoff
  it('outputs DRAFT DONE block when complete', () => {
    assert.ok(DRAFTER_MD.includes('DRAFT DONE'));
  });

  it('waits for user approval (go/start/run/yes) before triggering build', () => {
    assert.ok(DRAFTER_MD.includes('go'));
    assert.ok(DRAFTER_MD.includes('User approved'));
  });
});
