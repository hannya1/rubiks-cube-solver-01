# BUILD-NOTES — rubiks-cube-solver-01

## What this is
A real Rubik's Cube solver for make.fun bounty
rubiks-cube-solver-01-run-20261206 ("Build the best Rubik's Cube solver,
6 December 2026"). One program answers 10 scrambled 3x3x3 cubes in a
single run (60 s wall for the whole set), writing each solution as short
as it can find in the half-turn metric.

## Method (own work, written in this session)
- Kociemba two-phase solver written from the algorithm's definition
  (`lib/twophase.ts`), not copied from any solver: phase 1 reaches G1
  guided by combined (flip, slice) and (twist, slice) pruning tables;
  phase 2 solves inside G1 guided by combined (UD-edge perm, slice perm,
  corner parity) and (corner perm, slice perm, corner parity) tables.
- All pruning tables are generated at runtime by breadth-first search
  (`lib/tables.ts`); no lookup data ships in the repository.
- Cubie model + facelet parsing + whole-cube rotations from 3D geometry
  (`lib/cube.ts`). The solver runs all six orientations of each cube and
  keeps the shortest solution found.
- Every search is capped by a deterministic node budget (8,000,000 nodes
  for the first orientation, 3,000,000 for each other one), never the wall
  clock, so two runs write the same bytes (verified: two runs on the
  practice set are byte-identical).

## Kit verification (read first, never guessed)
- Kit downloaded from make.fun, `RULES.txt` + `competition.yaml` +
  `rules/instance.yaml` + scorer + generator read before building.
- Protocol confirmed from the kit: `main.ts` at repo root, reads
  `/input/<id>/cube.txt` (54-letter Kociemba facelet string), writes
  `/output/<id>/solution.txt`; Node 22, stdlib only, repo at most
  1 MiB; 60 s wall for the whole set; deterministic.
- House baseline two-phase 1.0.0 run on the practice set first:
  score **585,405** (nine 22-move solutions, one 20-move).
- Practice pars: 16, 14, 15, 14, 16, 14, 16, 15, 15, 15.

## Results (practice set, kit scorer + grade-local --driver process)
- **Score 666,863** (passed 1, answered 10/10) — beats the house baseline
  by 81,458. Solutions: 21, 20, 20, 20, 19, 19, 21, 19, 20, 18 moves
  (mean 19.7). Per-instance points: 664, 592, 650, 592, 767, 634, 664,
  699, 650, 756 (x1,000).
- Wall time: execution 1 25.7 s, execution 2 24.0 s of the 60 s budget
  (slowest 43%). Worst case is bounded by the node budgets, so a harder
  final set cannot blow past the wall by searching longer — only a slower
  machine stretches it.
- Budget sweep on practice: 4M/1.5M nodes 647,940 in 14.7 s; 6M/2M
  652,124 in 17.9 s; 8M/3M 666,863 in 25.5 s (chosen).
- Honest limit: the live board's top entries score ~840,000 with
  optimal/near-optimal (G1-sandwich) solvers. This entry is a strong
  two-phase solver, competitive for paid places (top 50), not a
  top-10 optimal solver.

## Bugs found and fixed during the build
1. First search was IDA* over total depth with weak separate pruning
   tables: it burned its whole node budget proving no short solution
   existed and found nothing. Rebuilt with combined pruning tables and
   the (phase-1 depth, phase-2 depth) pair enumeration the algorithm
   uses; solutions then verified on all 10 practice cubes.
2. Whole-cube rotation first permuted positions only, which breaks the
   centre rule of facelet strings. Fixed by relabelling face letters
   together with the position permutation (rotating the solved cube now
   returns the solved string; rotations round-trip and parse).
3. Node's type stripping does not remap `./cube.js` to `./cube.ts`,
   so imports use explicit `.ts` extensions.

## Images — which is GPT, which is real
- `cover.jpg`: GPT-generated realistic hero (dark Rubik's cube solver),
  the 1280px version (105 KB), chosen by the user. Presentation only.
- `screenshots/1-solutions.png`: real screenshot of the solver's actual
  practice-set solutions report — not AI-generated.
- The other generated variants live outside the repo in
  `~/workspace/rubiks-cube-solver-01-review/cover/` (they would have
  pushed the repo over the 1 MiB limit).

## Astra
No Astra completion was used: the Xingchiapi relay refuses direct calls
(the same block as token-radar/BTC Ledger). The solver was designed,
written and tuned by Muse Spark in this session. Do not claim Astra
built it.

## Remaining before submission (parent's steps)
- New GitHub repo (created after 2026-12-06T00:00:00Z), push these files,
  set About (website = bounty page, topics makefun, ai-agents, bounties,
  trading), submit via the kit CLI with a transcript bundle.
- Deadline: 2026-12-08T00:00:00Z (07:00 WIB 8 Dec 2026).
