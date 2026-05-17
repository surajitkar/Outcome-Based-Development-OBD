import { readFileSync, writeFileSync } from 'node:fs';

export const initialMemory = () => ({});
export const loadMemory = (p) => JSON.parse(readFileSync(p, 'utf8'));
export const saveMemory = (p, m) => writeFileSync(p, JSON.stringify(m, null, 2));
