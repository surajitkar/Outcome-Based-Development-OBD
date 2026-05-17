import { readFileSync } from 'node:fs';
import { parseYaml } from './yaml.js';

export function loadContract(filePath) {
  return parseYaml(readFileSync(filePath, 'utf8'));
}

export function findOutcome(contract, id) {
  for (const tier of ['must', 'should', 'nice']) {
    for (const o of contract?.outcomes?.[tier] ?? []) {
      if (o.id === id) return o;
    }
  }
  return null;
}
