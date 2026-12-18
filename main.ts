// Fast nested-JSON flattener to dotted CSV.
//
// Shape-plan replay over a flat pair stream. Most rows in a table share
// one shape, so the walk keeps a plan of the last shape it flattened: a
// tree of keys whose leaves carry their provisional column index. A row
// that matches the plan (same key count at every level, every planned
// key present, objects where the plan has objects and leaves where it
// has leaves) is flattened by replaying the plan -- no dotted path is
// rebuilt and no column Map is consulted. A row that does not match is
// rolled back and flattened by the generic walk, which also records the
// row's shape as the new plan.
//
// Every leaf cell lands in a flat pair stream (provisional column
// index, formatted cell text) with row boundaries alongside. Column
// names are sorted in JavaScript's default string order, provisional
// indices are remapped to final positions, and each row is emitted by
// scattering its pairs into a reused dense cell array and joining once.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const NEEDS_QUOTE = /[",\n\r]/;

function formatCell(value) {
  if (value === null) return '';
  const t = typeof value;
  if (t === 'string') {
    return NEEDS_QUOTE.test(value)
      ? '"' + value.replace(/"/g, '""') + '"'
      : value;
  }
  if (t === 'number' || t === 'boolean') return String(value);
  // Arrays stay compact JSON text, then CSV-quoted like any other field.
  const text = JSON.stringify(value);
  return NEEDS_QUOTE.test(text)
    ? '"' + text.replace(/"/g, '""') + '"'
    : text;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function flatten(rows) {
  const columnIndex = new Map(); // dotted name -> provisional index
  const columnNames = []; // provisional index -> dotted name
  const pairColumns = []; // provisional column index per leaf, row by row
  const pairCells = []; // formatted cell text per leaf
  const rowStarts = new Array(rows.length + 1);

  function intern(path) {
    let idx = columnIndex.get(path);
    if (idx === undefined) {
      idx = columnNames.length;
      columnIndex.set(path, idx);
      columnNames.push(path);
    }
    return idx;
  }

  // A plan node is { key, count, kids, col }: for an object level,
  // count is its key count and kids its child nodes; for a leaf, kids
  // is null and col is the leaf's provisional column index. The root
  // plan node has key null and describes a whole row.
  let plan = null;

  // Replay the plan against one row. Returns false on any mismatch;
  // pairs appended before the mismatch are the caller's to roll back.
  function replay(obj, node) {
    let count = 0;
    for (const key in obj) count++;
    if (count !== node.count) return false;
    const kids = node.kids;
    for (let i = 0; i < kids.length; i++) {
      const kid = kids[i];
      const value = obj[kid.key];
      if (value === undefined) return false;
      if (kid.kids !== null) {
        if (!isPlainObject(value) || !replay(value, kid)) return false;
      } else {
        if (isPlainObject(value)) return false;
        pairColumns.push(kid.col);
        pairCells.push(formatCell(value));
      }
    }
    return true;
  }

  // Generic walk: flatten one object level, interning dotted paths,
  // and return the plan node describing this level's shape.
  function walk(obj, prefix) {
    const node = { key: null, count: 0, kids: [], col: -1 };
    for (const key in obj) {
      node.count++;
      const value = obj[key];
      const path = prefix === '' ? key : prefix + '.' + key;
      if (isPlainObject(value)) {
        const kid = walk(value, path);
        kid.key = key;
        node.kids.push(kid);
      } else {
        const col = intern(path);
        pairColumns.push(col);
        pairCells.push(formatCell(value));
        node.kids.push({ key, count: 0, kids: null, col });
      }
    }
    return node;
  }

  for (let r = 0; r < rows.length; r++) {
    rowStarts[r] = pairColumns.length;
    const row = rows[r];
    if (plan === null || !replay(row, plan)) {
      pairColumns.length = rowStarts[r];
      pairCells.length = rowStarts[r];
      plan = walk(row, '');
    }
  }
  rowStarts[rows.length] = pairColumns.length;

  // Sort column names in default (UTF-16 code unit) order and build the
  // provisional -> final remap.
  const sortedNames = columnNames.slice().sort();
  const remap = new Int32Array(columnNames.length);
  const headerCells = new Array(columnNames.length);
  for (let finalIdx = 0; finalIdx < sortedNames.length; finalIdx++) {
    const name = sortedNames[finalIdx];
    remap[columnIndex.get(name)] = finalIdx;
    headerCells[finalIdx] = NEEDS_QUOTE.test(name)
      ? '"' + name.replace(/"/g, '""') + '"'
      : name;
  }

  const lines = new Array(rows.length + 1);
  lines[0] = headerCells.join(',');
  const cells = new Array(columnNames.length);
  for (let r = 0; r < rows.length; r++) {
    cells.fill('');
    for (let p = rowStarts[r]; p < rowStarts[r + 1]; p++) {
      cells[remap[pairColumns[p]]] = pairCells[p];
    }
    lines[r + 1] = cells.join(',');
  }
  return lines.join('\n') + '\n';
}

let inputText;
let outputPath = null;
try {
  const names = readdirSync('/input');
  const name = names.find((n) => n.endsWith('.in')) ?? names[0];
  inputText = readFileSync('/input/' + name, 'utf8');
  outputPath = '/output/' + name.replace(/\.in$/, '') + '.out';
} catch {
  inputText = readFileSync(0, 'utf8');
}

const csv = flatten(JSON.parse(inputText));
if (outputPath === null) {
  process.stdout.write(csv);
} else {
  writeFileSync(outputPath, csv);
}
