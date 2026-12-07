// Kociemba coordinates, move tables and pruning tables for the two-phase
// solver. Everything here is generated at runtime from the cube's geometry
// (no lookup data ships in the repository): move tables by applying moves to
// coordinates, pruning tables by breadth-first search from the solved state.
// Deterministic: no clock, no randomness anywhere in this file.
//
// The pruning tables are COMBINED coordinates, which is what makes the
// search fast: phase 1 uses (flip, slice) and (twist, slice) distances,
// phase 2 uses (UD-edge permutation, slice permutation, corner parity) and
// (corner permutation, slice permutation, corner parity). A combined table
// is the exact distance in the subgroup that ignores the other coordinate,
// so the max of the two is a much tighter lower bound than any single
// coordinate's distance.

import { QUARTER } from './cube.ts';

// ---- small combinatorics ----
function binom(n: number, k: number): number {
  if (n < k || k < 0) return 0;
  if (k === 0) return 1;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

// ---- coordinates ----

/** Corner orientation as a base-3 number over the first 7 corners: 0..2186. */
export function twistOf(co: number[]): number {
  let t = 0;
  for (let i = 6; i >= 0; i--) t = t * 3 + co[i];
  return t;
}

export function coOfTwist(t: number, out: number[]): void {
  let s = 0;
  for (let i = 0; i < 7; i++) {
    out[i] = t % 3;
    s += out[i];
    t = (t / 3) | 0;
  }
  out[7] = (3 - (s % 3)) % 3;
}

/** Edge orientation as bits over the first 11 edges: 0..2047. */
export function flipOf(eo: number[]): number {
  let f = 0;
  for (let i = 10; i >= 0; i--) f = f * 2 + eo[i];
  return f;
}

export function eoOfFlip(f: number, out: number[]): void {
  let s = 0;
  for (let i = 0; i < 11; i++) {
    out[i] = f & 1;
    s += out[i];
    f >>= 1;
  }
  out[11] = s % 2;
}

/**
 * Slice coordinate: which 4 of the 12 edge slots hold a middle-slice edge
 * (FR, FL, BL, BR, values 8..11). Positions a<b<c<d give
 * C(a,1)+C(b,2)+C(c,3)+C(d,4): 0..494. Solved cube = 494.
 */
export function sliceOf(ep: number[]): number {
  const pos: number[] = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) pos.push(i);
  return binom(pos[0], 1) + binom(pos[1], 2) + binom(pos[2], 3) + binom(pos[3], 4);
}

export function epOfSlice(idx: number, out: number[]): void {
  let rem = idx;
  const pos: number[] = [];
  for (let k = 4; k >= 1; k--) {
    let p = k - 1;
    while (binom(p + 1, k) <= rem) p++;
    pos.push(p);
    rem -= binom(p, k);
  }
  pos.reverse();
  let sliceEdge = 8;
  let plainEdge = 0;
  for (let i = 0; i < 12; i++) {
    if (pos.includes(i)) out[i] = sliceEdge++;
    else out[i] = plainEdge++;
  }
}

/** Lehmer code of a permutation of 0..n-1: 0..n!-1. */
export function permCode(arr: number[]): number {
  const n = arr.length;
  let code = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (arr[j] < arr[i]) smaller++;
    code += smaller * FACT[n - 1 - i];
  }
  return code;
}

export function permOfCode(code: number, n: number, out: number[]): void {
  const pool = [];
  for (let i = 0; i < n; i++) pool.push(i);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const q = (code / f) | 0;
    code -= q * f;
    out[i] = pool.splice(q, 1)[0];
  }
}

/**
 * Edge codes of a G1 state: the permutation of the 8 UD edges (slots 0..7,
 * values 0..7) and of the 4 slice edges (slots 8..11, values 8..11).
 */
export function edgeCodes(ep: number[]): [number, number] {
  const ud = ep.slice(0, 8);
  const sp = ep.slice(8, 12).map((v) => v - 8);
  return [permCode(ud), permCode(sp)];
}

export function epOfEdgeCodes(udCode: number, spCode: number, out: number[]): void {
  const ud: number[] = new Array(8);
  const sp: number[] = new Array(4);
  permOfCode(udCode, 8, ud);
  permOfCode(spCode, 4, sp);
  for (let i = 0; i < 8; i++) out[i] = ud[i];
  for (let i = 0; i < 4; i++) out[8 + i] = sp[i] + 8;
}

/** Parity (0 even, 1 odd) of a permutation, by inversion count. */
export function permParity(arr: number[]): number {
  let inv = 0;
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) if (arr[j] < arr[i]) inv++;
  }
  return inv % 2;
}

// ---- move application on raw arrays (no allocation in the hot loop) ----

/** Apply one quarter turn of face f to a corner-permutation array, in place. */
export function quarterCp(cp: number[], f: number): void {
  const q = QUARTER[f].cp;
  const old = cp.slice();
  for (let to = 0; to < 8; to++) cp[to] = old[q[to]];
}

/** Apply one quarter turn of face f to an edge-permutation array, in place. */
export function quarterEp(ep: number[], f: number): void {
  const q = QUARTER[f].ep;
  const old = ep.slice();
  for (let to = 0; to < 12; to++) ep[to] = old[q[to]];
}

/** Apply one quarter turn of face f to a corner-orientation array, in place. */
export function quarterCo(co: number[], f: number): void {
  const q = QUARTER[f];
  const old = co.slice();
  for (let to = 0; to < 8; to++) co[to] = (old[q.cp[to]] + q.co[to]) % 3;
}

/** Apply one quarter turn of face f to an edge-orientation array, in place. */
export function quarterEo(eo: number[], f: number): void {
  const q = QUARTER[f];
  const old = eo.slice();
  for (let to = 0; to < 12; to++) eo[to] = (old[q.ep[to]] + q.eo[to]) % 2;
}

/** Apply move m (face*3+power) to a corner-permutation array, in place. */
export function moveCp(cp: number[], m: number): void {
  const times = (m % 3) + 1;
  for (let k = 0; k < times; k++) quarterCp(cp, (m / 3) | 0);
}

/** Apply move m to an edge-permutation array, in place. */
export function moveEp(ep: number[], m: number): void {
  const times = (m % 3) + 1;
  for (let k = 0; k < times; k++) quarterEp(ep, (m / 3) | 0);
}

// ---- phase-2 move list: U, U2, U', D, D2, D', R2, L2, F2, B2 ----
export const P2_MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];
/** Whether phase-2 move mi (index into P2_MOVES) is a quarter turn. */
export const P2_QUARTER = [true, false, true, true, false, true, false, false, false, false];

// ---- tables ----

export interface Tables {
  twistMove: Uint16Array; // [2187][18]
  flipMove: Uint16Array; // [2048][18]
  sliceMove: Uint16Array; // [495][18]
  cpMove: Uint16Array; // [40320][10] phase-2 moves
  epMove: Uint16Array; // [40320][10] phase-2 moves (UD edges)
  spMove: Uint8Array; // [24][10] phase-2 moves (slice edges)
  sliceFlip: Uint8Array; // [2048*495] phase-1 (flip, slice)
  sliceTwist: Uint8Array; // [2187*495] phase-1 (twist, slice)
  p2Edge: Uint8Array; // [40320*24*2] phase-2 (UD-edge perm, slice perm, parity)
  p2Corner: Uint8Array; // [40320*24*2] phase-2 (corner perm, slice perm, parity)
  cpPerm: number[][]; // [18] corner permutation of each move
  epPerm: number[][]; // [18] edge permutation of each move
}

function buildMoveTables(): Pick<
  Tables,
  'twistMove' | 'flipMove' | 'sliceMove' | 'cpMove' | 'epMove' | 'spMove' | 'cpPerm' | 'epPerm'
> {
  const twistMove = new Uint16Array(2187 * 18);
  const flipMove = new Uint16Array(2048 * 18);
  const sliceMove = new Uint16Array(495 * 18);
  const cpMove = new Uint16Array(40320 * 10);
  const epMove = new Uint16Array(40320 * 10);
  const spMove = new Uint8Array(24 * 10);
  const cpPerm: number[][] = [];
  const epPerm: number[][] = [];

  for (let m = 0; m < 18; m++) {
    const cp = [0, 1, 2, 3, 4, 5, 6, 7];
    const ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    moveCp(cp, m);
    moveEp(ep, m);
    cpPerm.push(cp);
    epPerm.push(ep);
  }

  const co = new Array(8);
  const eo = new Array(12);
  const ep = new Array(12);
  const cp = new Array(8);
  for (let t = 0; t < 2187; t++) {
    coOfTwist(t, co);
    for (let m = 0; m < 18; m++) {
      const c2 = co.slice();
      const times = (m % 3) + 1;
      for (let k = 0; k < times; k++) quarterCo(c2, (m / 3) | 0);
      twistMove[t * 18 + m] = twistOf(c2);
    }
  }
  for (let f = 0; f < 2048; f++) {
    eoOfFlip(f, eo);
    for (let m = 0; m < 18; m++) {
      const e2 = eo.slice();
      const times = (m % 3) + 1;
      for (let k = 0; k < times; k++) quarterEo(e2, (m / 3) | 0);
      flipMove[f * 18 + m] = flipOf(e2);
    }
  }
  for (let s = 0; s < 495; s++) {
    epOfSlice(s, ep);
    for (let m = 0; m < 18; m++) {
      const e2 = ep.slice();
      moveEp(e2, m);
      sliceMove[s * 18 + m] = sliceOf(e2);
    }
  }
  for (let c = 0; c < 40320; c++) {
    permOfCode(c, 8, cp);
    for (let mi = 0; mi < 10; mi++) {
      const c2 = cp.slice();
      moveCp(c2, P2_MOVES[mi]);
      cpMove[c * 10 + mi] = permCode(c2);
    }
  }
  for (let e = 0; e < 40320; e++) {
    epOfEdgeCodes(e, 0, ep);
    for (let mi = 0; mi < 10; mi++) {
      const e2 = ep.slice();
      moveEp(e2, P2_MOVES[mi]);
      epMove[e * 10 + mi] = edgeCodes(e2)[0];
    }
  }
  for (let s = 0; s < 24; s++) {
    epOfEdgeCodes(0, s, ep);
    for (let mi = 0; mi < 10; mi++) {
      const e2 = ep.slice();
      moveEp(e2, P2_MOVES[mi]);
      spMove[s * 10 + mi] = edgeCodes(e2)[1];
    }
  }
  return { twistMove, flipMove, sliceMove, cpMove, epMove, spMove, cpPerm, epPerm };
}

/** Breadth-first distances from `start` over a move table. */
function bfsPrune(
  size: number,
  start: number,
  moves: number,
  moveTable: { [i: number]: number },
): Uint8Array {
  const dist = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const cur = queue[head++];
    const d = dist[cur];
    const base = cur * moves;
    for (let m = 0; m < moves; m++) {
      const nxt = moveTable[base + m];
      if (dist[nxt] === 255) {
        dist[nxt] = d + 1;
        queue[tail++] = nxt;
      }
    }
  }
  return dist;
}

/**
 * Breadth-first distances over a combined (coordA, coordB) pair, where the
 * pair's index is a * coordBSize + b and the moves update each coordinate
 * through its own move table.
 */
function bfsCombined(
  sizeA: number,
  sizeB: number,
  startA: number,
  startB: number,
  moves: number,
  moveA: { [i: number]: number },
  moveB: { [i: number]: number },
): Uint8Array {
  const N = sizeA * sizeB;
  const dist = new Uint8Array(N).fill(255);
  const queue = new Int32Array(N);
  let head = 0;
  let tail = 0;
  const start = startA * sizeB + startB;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const cur = queue[head++];
    const d = dist[cur];
    const a = (cur / sizeB) | 0;
    const b = cur % sizeB;
    const ab = a * moves;
    const bb = b * moves;
    for (let m = 0; m < moves; m++) {
      const nxt = moveA[ab + m] * sizeB + moveB[bb + m];
      if (dist[nxt] === 255) {
        dist[nxt] = d + 1;
        queue[tail++] = nxt;
      }
    }
  }
  return dist;
}

/**
 * Breadth-first distances over a combined (perm, slice, parity) triple for
 * phase 2. Index is (perm * 24 + slice) * 2 + parity; a quarter turn flips
 * the corner parity, a half turn does not.
 */
function bfsPhase2(
  permMove: { [i: number]: number },
  spMove: Uint8Array,
): Uint8Array {
  const N = 40320 * 24 * 2;
  const dist = new Uint8Array(N).fill(255);
  const queue = new Int32Array(N);
  let head = 0;
  let tail = 0;
  dist[0] = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const cur = queue[head++];
    const d = dist[cur];
    const parity = cur & 1;
    const rest = cur >> 1;
    const perm = (rest / 24) | 0;
    const sp = rest % 24;
    const pb = perm * 10;
    const sb = sp * 10;
    for (let mi = 0; mi < 10; mi++) {
      const np = parity ^ (P2_QUARTER[mi] ? 1 : 0);
      const nxt = (permMove[pb + mi] * 24 + spMove[sb + mi]) * 2 + np;
      if (dist[nxt] === 255) {
        dist[nxt] = d + 1;
        queue[tail++] = nxt;
      }
    }
  }
  return dist;
}

/** Builds every table. Run once per run; the BFS passes dominate the time. */
export function buildTables(): Tables {
  const mv = buildMoveTables();
  const sliceFlip = bfsCombined(2048, 495, 0, 494, 18, mv.flipMove, mv.sliceMove);
  const sliceTwist = bfsCombined(2187, 495, 0, 494, 18, mv.twistMove, mv.sliceMove);
  const p2Edge = bfsPhase2(mv.epMove, mv.spMove);
  const p2Corner = bfsPhase2(mv.cpMove, mv.spMove);
  return { ...mv, sliceFlip, sliceTwist, p2Edge, p2Corner };
}
