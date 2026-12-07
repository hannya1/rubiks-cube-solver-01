// Rubik's Cube solver entry: one program answers 10 scrambled cubes.
// Reads /input/<id>/cube.txt (54-letter facelet string), writes
// /output/<id>/solution.txt (move string, half-turn metric).
//
// Method: a two-phase solver written from the algorithm's definition
// (lib/twophase.ts), run on six orientations of each cube (lib/cube.ts
// builds the rotations from 3D geometry), keeping the shortest solution
// found. Every search is capped by a deterministic node budget, never by
// the wall clock, so two runs write the same bytes.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  applyMoves,
  fromFacelets,
  isSolved,
  moveName,
  rotateFacelets,
  sixOrientations,
  solvedCubie,
  unmapMoves,
} from './lib/cube.ts';
import { buildTables } from './lib/tables.ts';
import { stateOf, TwoPhase } from './lib/twophase.ts';

// Node budgets (deterministic work limits, not wall time).
const BUDGET_FIRST = 8000000;
const BUDGET_OTHER = 3000000;
// Once a cube is solved in 16 moves or fewer, other orientations can only
// tie or save one move, so skip them and save the budget for other cubes.
const STOP_ORIENTATIONS_AT = 16;

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const tables = buildTables();
const solver = new TwoPhase(tables);
const orientations = sixOrientations();

for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best: number[] | null = null;
  for (let oi = 0; oi < orientations.length; oi++) {
    if (best !== null && best.length <= STOP_ORIENTATIONS_AT) break;
    const rot = orientations[oi];
    const rotated = rotateFacelets(facelets, rot);
    const rcube = fromFacelets(rotated);
    if (rcube === null) throw new Error(`${id}: rotation failed`);
    const st = stateOf(rcube);
    const found = solver.solve(st, 22, oi === 0 ? BUDGET_FIRST : BUDGET_OTHER);
    if (found === null) continue;
    const moves = unmapMoves(found, rot.faceMap);
    // Verify before trusting it.
    const check = solvedCubie();
    check.cp = cube.cp.slice();
    check.co = cube.co.slice();
    check.ep = cube.ep.slice();
    check.eo = cube.eo.slice();
    applyMoves(check, moves);
    if (!isSolved(check)) continue;
    if (best === null || moves.length < best.length) best = moves;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
