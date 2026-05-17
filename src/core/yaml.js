/**
 * Minimal YAML parser for the contract.yaml subset.
 * Handles: string/int/bool scalars, block scalars (> and |),
 * nested mappings, sequences of strings, sequences of mappings.
 * Does NOT handle: anchors, aliases, multi-doc, flow mappings.
 */

export function parseYaml(text) {
  const rawLines = text.split('\n');
  let i = 0;

  // Returns first non-blank, non-comment line from position i (without advancing i)
  function peek() {
    let j = i;
    while (j < rawLines.length) {
      const s = rawLines[j].replace(/\s*#.*$/, '').trimEnd();
      if (s.trim()) return { line: s, indent: s.length - s.trimStart().length, j };
      j++;
    }
    return null;
  }

  // Advance i past the first non-blank, non-comment line
  function consume() {
    while (i < rawLines.length) {
      const s = rawLines[i].replace(/\s*#.*$/, '').trimEnd();
      i++;
      if (s.trim()) return;
    }
  }

  // Read a block scalar (> or |). i already advanced past the key line.
  function parseBlockScalar(blockIndent, fold) {
    const parts = [];
    while (i < rawLines.length) {
      const raw = rawLines[i].trimEnd();
      if (!raw.trim()) { parts.push(''); i++; continue; }
      const ind = raw.length - raw.trimStart().length;
      if (ind < blockIndent) break;
      parts.push(raw.slice(blockIndent));
      i++;
    }
    while (parts.length && !parts[parts.length - 1]) parts.pop();
    return fold ? parts.join(' ').trim() : parts.join('\n');
  }

  // Parse a mapping whose keys all have indent === minIndent
  function parseMapping(minIndent) {
    const obj = {};
    while (true) {
      const tok = peek();
      if (!tok || tok.indent < minIndent) break;
      if (tok.indent > minIndent) break;

      const content = tok.line.trimStart();
      if (content.startsWith('- ')) break; // caller should handle this as a sequence

      consume();

      let key, valStr;
      const ci = content.indexOf(': ');
      if (ci !== -1) {
        key = content.slice(0, ci);
        valStr = content.slice(ci + 2).trim();
      } else if (content.endsWith(':')) {
        key = content.slice(0, -1).trim();
        valStr = '';
      } else {
        continue; // skip non-parseable lines
      }

      if (valStr === '>' || valStr === '|') {
        obj[key] = parseBlockScalar(minIndent + 2, valStr === '>');
        continue;
      }

      if (valStr.startsWith('[') && valStr.endsWith(']')) {
        obj[key] = parseInlineSeq(valStr);
        continue;
      }

      if (valStr !== '') {
        const next = peek();
        if (next && next.indent > minIndent && next.line.trimStart().startsWith('- ')) {
          obj[key] = parseSequence(next.indent);
        } else if (next && next.indent > minIndent && !next.line.trimStart().startsWith('- ')) {
          obj[key] = parseMapping(next.indent);
        } else {
          obj[key] = parseScalar(valStr);
        }
        continue;
      }

      // valStr === '' — determine by next non-blank line
      const next = peek();
      if (!next || next.indent <= minIndent) {
        obj[key] = {};
      } else if (next.line.trimStart().startsWith('- ')) {
        obj[key] = parseSequence(next.indent);
      } else {
        obj[key] = parseMapping(next.indent);
      }
    }
    return obj;
  }

  // Parse a sequence whose items all start at seqIndent
  function parseSequence(seqIndent) {
    const arr = [];
    while (true) {
      const tok = peek();
      if (!tok || tok.indent < seqIndent) break;
      if (tok.indent !== seqIndent || !tok.line.trimStart().startsWith('- ')) break;

      consume();

      const itemContent = tok.line.trimStart().slice(2).trim();

      if (itemContent === '') {
        const next = peek();
        if (next && next.indent > seqIndent) {
          arr.push(parseMapping(next.indent));
        }
        continue;
      }

      if (itemContent.startsWith('[') && itemContent.endsWith(']')) {
        arr.push(parseInlineSeq(itemContent));
        continue;
      }

      // Mapping item starting inline: `- id: O1`
      if (itemContent.includes(': ') || (itemContent.endsWith(':') && !itemContent.includes(': '))) {
        const itemIndent = seqIndent + 2;
        const head = parseSingleKV(itemContent, itemIndent);
        const rest = parseMapping(itemIndent);
        arr.push({ ...head, ...rest });
        continue;
      }

      arr.push(parseScalar(itemContent));
    }
    return arr;
  }

  // Parse a single `key: value` or `key:` string (from inline mapping start)
  function parseSingleKV(content, childIndent) {
    const obj = {};
    const ci = content.indexOf(': ');
    if (ci !== -1) {
      const k = content.slice(0, ci).trim();
      const v = content.slice(ci + 2).trim();
      if (v.startsWith('[') && v.endsWith(']')) {
        obj[k] = parseInlineSeq(v);
      } else if (v === '>' || v === '|') {
        obj[k] = parseBlockScalar(childIndent, v === '>');
      } else if (v !== '') {
        obj[k] = parseScalar(v);
      } else {
        const next = peek();
        if (next && next.indent >= childIndent) {
          obj[k] = next.line.trimStart().startsWith('- ')
            ? parseSequence(next.indent)
            : parseMapping(next.indent);
        }
      }
    } else if (content.endsWith(':')) {
      const k = content.slice(0, -1).trim();
      const next = peek();
      if (next && next.indent >= childIndent) {
        obj[k] = next.line.trimStart().startsWith('- ')
          ? parseSequence(next.indent)
          : parseMapping(next.indent);
      }
    }
    return obj;
  }

  return parseMapping(0);
}

function parseScalar(val) {
  if (!val && val !== 0) return '';
  if (val === 'true') return true;
  if (val === 'false') return false;
  if (val === 'null' || val === '~') return null;
  if ((val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))) {
    return val.slice(1, -1);
  }
  if (/^-?\d+$/.test(val)) return parseInt(val, 10);
  if (/^-?\d+\.\d+$/.test(val)) return parseFloat(val);
  return val;
}

function parseInlineSeq(val) {
  const inner = val.slice(1, -1).trim();
  if (!inner) return [];
  return inner.split(',').map(s => parseScalar(s.trim()));
}
