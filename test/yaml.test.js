import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseYaml } from '../src/core/yaml.js';

describe('parseYaml', () => {
  it('parses simple key-value pairs', () => {
    const result = parseYaml('name: MyProject\nversion: 1\n');
    assert.equal(result.name, 'MyProject');
    assert.equal(result.version, 1);
  });

  it('parses nested mappings', () => {
    const yaml = `
context:
  stack:
    language: typescript
    runtime: node
`;
    const result = parseYaml(yaml);
    assert.equal(result.context.stack.language, 'typescript');
    assert.equal(result.context.stack.runtime, 'node');
  });

  it('parses inline sequences', () => {
    const result = parseYaml('depends_on: [O1, O2]\n');
    assert.deepEqual(result.depends_on, ['O1', 'O2']);
  });

  it('parses empty inline sequences', () => {
    const result = parseYaml('depends_on: []\n');
    assert.deepEqual(result.depends_on, []);
  });

  it('parses sequences of mappings (outcomes)', () => {
    const yaml = `
outcomes:
  must:
    - id: O1
      description: First outcome
      verify: echo ok
      depends_on: []
`;
    const result = parseYaml(yaml);
    assert.equal(result.outcomes.must[0].id, 'O1');
    assert.equal(result.outcomes.must[0].description, 'First outcome');
    assert.equal(result.outcomes.must[0].verify, 'echo ok');
  });

  it('strips comments', () => {
    const result = parseYaml('name: Test # this is a comment\n');
    assert.equal(result.name, 'Test');
  });

  it('parses quoted strings', () => {
    const result = parseYaml('name: "Hello World"\n');
    assert.equal(result.name, 'Hello World');
  });

  it('parses booleans', () => {
    const result = parseYaml('active: true\ndisabled: false\n');
    assert.equal(result.active, true);
    assert.equal(result.disabled, false);
  });

  it('handles the full contract template without throwing', async () => {
    const { CONTRACT_YAML } = await import('../src/templates/contractYaml.js');
    const filled = CONTRACT_YAML.replace(/{name}/g, 'test').replace('{date}', '2026-01-01');
    assert.doesNotThrow(() => parseYaml(filled));
    const result = parseYaml(filled);
    assert.equal(result.name, 'test');
    assert.ok(Array.isArray(result.outcomes.must));
  });
});
