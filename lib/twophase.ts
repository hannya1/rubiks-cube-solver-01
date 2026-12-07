// Kociemba two-phase search, written from the algorithm's definition.
//
// Outer loop: phase-1 depth d1 = 0, 1, 2, ... . For each d1, depth-first
// search phase 1 to exactly d1 moves (pruned by the combined (flip, slice)
// and (twist, slice) tables); every phase-1 path that lands in G1 starts
// phase 2, which tries depths d2 = lower bound, lower bound + 1, ... while
// d1 + d2 is still shorter than the best solution found so far. The first
// solution found at a (d1, d2) pair is the shortest for that pair, and the
// loop keeps going for shorter totals until d1 reaches the best length or
// the node budget runs out. Search is capped by a deterministic node
// budget, never the wall clock, so two runs write the same bytes.
//
// Phase-2 coordinates are computed by replaying the phase-1 path from the
// initial state (cheap: the path is at most ~13 moves), so phase 1 only
// tracks (twist, flip, slice) coordinates during its search.

import { OPPOSITE } from './cube.ts';
import { edgeCodes, permCode, permParity, P2_MOVES, P2_QUARTER } from './tables.ts';
import type { Tables } from './tables.ts';

export interface Phase1State {
  twist: number;
  flip: number;
  slice: number;
  cp: number[];
  ep: number[];
}

/** Coordinates of a cubie state, for the search entry point. */
export function stateOf(c: {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}): Phase1State {
  let twist = 0;
  for (let i = 6; i >= 0; i--) twist = twist * 3 + c.co[i];
  let flip = 0;
  for (let i = 10; i >= 0; i--) flip = flip * 2 + c.eo[i];
  const pos: number[] = [];
  for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) pos.push(i);
  const binom = (n: number, k: number): number => {
    if (n < k || k < 0) return 0;
    if (k === 0) return 1;
    let r = 1;
    for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
    return r;
  };
  const slice = binom(pos[0], 1) + binom(pos[1], 2) + binom(pos[2], 3) + binom(pos[3], 4);
  return { twist, flip, slice, cp: c.cp.slice(), ep: c.ep.slice() };
}

const ALL_MOVES: number[] = [];
for (let m = 0; m < 18; m++) ALL_MOVES.push(m);

/** Phase-2 moves as a set, for the "last phase-1 move" rule below. */
const P2_SET = new Set<number>(P2_MOVES);

export class TwoPhase {
  T: Tables;
  nodes = 0;
  budget = 0;
  aborted = false;

  constructor(tables: Tables) {
    this.T = tables;
  }

  private countNode(): boolean {
    this.nodes++;
    if (this.nodes > this.budget) {
      this.aborted = true;
      return false;
    }
    return true;
  }

  private dist1(twist: number, flip: number, slice: number): number {
    const T = this.T;
    return Math.max(
      T.sliceFlip[flip * 495 + slice],
      T.sliceTwist[twist * 495 + slice],
    );
  }

  private dist2(cp: number, ep: number, sp: number, parity: number): number {
    const T = this.T;
    return Math.max(
      T.p2Edge[(ep * 24 + sp) * 2 + parity],
      T.p2Corner[(cp * 24 + sp) * 2 + parity],
    );
  }

  /**
   * Phase 2 to exactly `togo` moves: true when the state solves within them.
   * The state is (corner perm, UD-edge perm, slice perm, corner parity).
   */
  private dfs2(
    cp: number,
    ep: number,
    sp: number,
    parity: number,
    togo: number,
    lastFace: number,
    path: number[],
    depth: number,
  ): boolean {
    if (!this.countNode()) return false;
    if (togo === 0) return this.dist2(cp, ep, sp, parity) === 0;
    if (this.dist2(cp, ep, sp, parity) > togo) return false;
    const T = this.T;
    for (let mi = 0; mi < 10; mi++) {
      const m = P2_MOVES[mi];
      const f = (m / 3) | 0;
      if (f === lastFace) continue;
      if (lastFace >= 0 && f === OPPOSITE[lastFace] && f < lastFace) continue;
      path[depth] = m;
      if (
        this.dfs2(
          T.cpMove[cp * 10 + mi],
          T.epMove[ep * 10 + mi],
          T.spMove[sp * 10 + mi],
          parity ^ (P2_QUARTER[mi] ? 1 : 0),
          togo - 1,
          f,
          path,
          depth + 1,
        )
      ) {
        return true;
      }
      if (this.aborted) return false;
    }
    return false;
  }

  /**
   * Try phase 2 from the G1 state reached by the phase-1 path of length d1.
   * Phase-2 coordinates come from replaying the path on the initial state.
   * Updates this.best/bestLen when a shorter total solution is found.
   */
  private startPhase2(
    st: Phase1State,
    path: number[],
    d1: number,
    best: { moves: number[] | null; len: number },
  ): void {
    const cp = st.cp.slice();
    const ep = st.ep.slice();
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      const cpPerm = this.T.cpPerm[m];
      const epPerm = this.T.epPerm[m];
      const oldCp = cp.slice();
      const oldEp = ep.slice();
      for (let to = 0; to < 8; to++) cp[to] = oldCp[cpPerm[to]];
      for (let to = 0; to < 12; to++) ep[to] = oldEp[epPerm[to]];
    }
    const [epCode, spCode] = edgeCodes(ep);
    const cpCode = permCode(cp);
    const parity = permParity(cp);
    const last = d1 === 0 ? -1 : (path[d1 - 1] / 3) | 0;
    const d2min = this.dist2(cpCode, epCode, spCode, parity);
    for (let d2 = d2min; d1 + d2 < best.len; d2++) {
      if (this.dfs2(cpCode, epCode, spCode, parity, d2, last, path, d1)) {
        best.moves = path.slice(0, d1 + d2);
        best.len = d1 + d2;
        return;
      }
      if (this.aborted) return;
    }
  }

  /** Phase 1 to exactly `togo` moves; at depth 0, try phase 2 if in G1. */
  private dfs1(
    st: Phase1State,
    twist: number,
    flip: number,
    slice: number,
    togo: number,
    lastFace: number,
    path: number[],
    depth: number,
    best: { moves: number[] | null; len: number },
  ): void {
    if (!this.countNode()) return;
    if (togo === 0) {
      if (
        this.dist1(twist, flip, slice) === 0 &&
        (depth === 0 || !P2_SET.has(path[depth - 1]))
      ) {
        this.startPhase2(st, path, depth, best);
      }
      return;
    }
    if (this.dist1(twist, flip, slice) > togo) return;
    const T = this.T;
    for (const m of ALL_MOVES) {
      const f = (m / 3) | 0;
      if (f === lastFace) continue;
      if (lastFace >= 0 && f === OPPOSITE[lastFace] && f < lastFace) continue;
      path[depth] = m;
      this.dfs1(
        st,
        T.twistMove[twist * 18 + m],
        T.flipMove[flip * 18 + m],
        T.sliceMove[slice * 18 + m],
        togo - 1,
        f,
        path,
        depth + 1,
        best,
      );
      if (this.aborted) return;
    }
  }

  /**
   * Best solution of length at most maxLen for one cube (in one
   * orientation): the first solution found, then shorter ones while the
   * node budget allows. Returns null when nothing fits maxLen in budget.
   */
  solve(st: Phase1State, maxLen: number, budget: number): number[] | null {
    this.nodes = 0;
    this.budget = budget;
    this.aborted = false;
    const best: { moves: number[] | null; len: number } = { moves: null, len: maxLen + 1 };
    const path = new Array(64).fill(0);
    for (let d1 = 0; d1 < best.len && !this.aborted; d1++) {
      this.dfs1(st, st.twist, st.flip, st.slice, d1, -1, path, 0, best);
    }
    return best.moves;
  }
}
