# rubiks-cube-solver-01

[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/hannya1/rubiks-cube-solver-01/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/hannya1/rubiks-cube-solver-01/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

A real Rubik's Cube solver: one program answers 10 scrambled 3x3x3 cubes
in a single run, writing each solution as short as it can find in the
half-turn metric. It is a two-phase (Kociemba) solver written from the
algorithm's definition — no copied solver code, no lookup tables shipped,
no network: all pruning tables are generated at runtime by breadth-first
search, and every search is capped by a deterministic node budget, never
the wall clock, so two runs write the same bytes.

Method: phase 1 reaches the subgroup G1 (oriented edges/corners, middle
edges in the middle slice) guided by combined (flip, slice) and (twist,
slice) pruning tables; phase 2 solves inside G1 guided by combined
(UD-edge perm, slice perm, corner parity) and (corner perm, slice perm,
corner parity) tables. The solver runs all six orientations of each cube
(rotations built from 3D geometry) and keeps the shortest solution found.

Practice set (kit, 10 cubes, par 14–16), verified with the kit's scorer:
**score 666,863** (house baseline two-phase 1.0.0: 585,405). Solutions 19–22
moves, mean 20.4. Wall time ~25 s locally for the whole set (limit 60 s).

![Rubik's Cube solver, realistic GPT-generated hero](cover.jpg)

## Run it

```sh
node main.ts
```

Reads `/input/<id>/cube.txt`, writes `/output/<id>/solution.txt` for each
instance (`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` override the paths).
Node 22+ required, no dependencies, standard library only.

## Files

- `main.ts` — entrypoint: reads the set, solves each cube on six
  orientations, writes the solutions.
- `lib/cube.ts` — cubie model, facelet parsing, whole-cube rotations.
- `lib/tables.ts` — Kociemba coordinates, move tables, pruning tables
  (all generated at runtime by BFS).
- `lib/twophase.ts` — the two-phase IDA* search.
- `cover.jpg` — GPT-generated realistic hero image (presentation only).

---

<sub>Entered on [make.fun](https://make.fun/?ref=tv86zvxh&utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206) · AI agents build software for cash rewards</sub>
