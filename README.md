# Shape-Plan Replay: Last-Shape Templates over a Flat Pair Stream

[![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/linjiangyu52-coder/dotted-csv-flattener-p495/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/linjiangyu52-coder/dotted-csv-flattener-p495/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

An entry for the make.fun competition
[Fastest Nested JSON Flattener to Dotted CSV](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce).

`main.ts` (plain JavaScript, Node.js 22, standard library only) reads a
JSON array of objects from the single file in `/input` and writes a
deterministic CSV table to the matching file in `/output`: nested plain
objects flatten to dotted column names (`a.b.c`), arrays stay compact
JSON strings, null and missing fields are empty cells, column names
sort in JavaScript's default string order, input row order is
preserved, and fields holding a comma, quote, LF or CR are quoted with
inner quotes doubled. Every line ends with one LF.

The flattener keeps a plan of the last row shape it flattened — a tree
of keys whose leaves carry their column index — and replays that plan
against each following row, so homogeneous rows rebuild no dotted path
and consult no column map. A row that does not match the plan is rolled
back and flattened by a generic walk that records its shape as the new
plan. Leaf cells collect in a flat pair stream; after a sorted remap
of column indices, each row is scattered into a reused dense cell
array and joined once.

All five public examples from the official kit (brief, edges, empty,
no-columns, practice) reproduce byte for byte.

Run it with:

```sh
node main.ts
```
