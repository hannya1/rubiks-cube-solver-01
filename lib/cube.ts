// Cubie model of the 3x3x3 cube, written from the cube's geometry.
// Faces U, R, F, D, L, B are indices 0..5. A move is face * 3 + power:
// power 0 = clockwise quarter turn (seen looking at the face), 1 = half turn,
// 2 = counter-clockwise quarter turn. Half-turn metric: every move counts 1.
//
// Corners: 0 URF, 1 UFL, 2 ULB, 3 UBR, 4 DFR, 5 DLF, 6 DBL, 7 DRB.
// Edges:   0 UR, 1 UF, 2 UL, 3 UB, 4 DR, 5 DF, 6 DL, 7 DB, 8 FR, 9 FL, 10 BL, 11 BR.
//
// A state is cp[8], co[8], ep[12], eo[12]. Applying a move m to a state:
//   newCp[to] = oldCp[m.cp[to]]; newCo[to] = (oldCo[m.cp[to]] + m.co[to]) % 3
//   newEp[to] = oldEp[m.ep[to]]; newEo[to] = (oldEo[m.ep[to]] + m.eo[to]) % 2

export const FACES = 'URFDLB';
export const FACE_COUNT = 6;
export const MOVE_COUNT = 18;

/** Quarter-turn tables, one per face, in U R F D L B order. */
export const QUARTER: { cp: number[]; co: number[]; ep: number[]; eo: number[] }[] = [
  // U
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // R
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // F
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  // D
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // L
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // B
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

/** The face opposite each face: U<->D, R<->L, F<->B. */
export const OPPOSITE = [3, 4, 5, 0, 1, 2];

/** Name of move number m, e.g. 0 -> "U", 1 -> "U2", 2 -> "U'". */
export const moveName = (m: number): string =>
  FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

/** Move number for a token like "U", "U2", "U'", or -1 when it is no move. */
export function parseMoveToken(tok: string): number {
  const m = /^([URFDLB])([2']?)$/.exec(tok);
  if (m === null) return -1;
  return FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2);
}

/** A move string (moves separated by white space) as move numbers, or null. */
export function parseMoves(text: string): number[] | null {
  const out: number[] = [];
  for (const tok of text.split(/\s+/)) {
    if (tok === '') continue;
    const m = parseMoveToken(tok);
    if (m < 0) return null;
    out.push(m);
  }
  return out;
}

export interface Cubie {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}

export function solvedCubie(): Cubie {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function cloneCubie(c: Cubie): Cubie {
  return { cp: c.cp.slice(), co: c.co.slice(), ep: c.ep.slice(), eo: c.eo.slice() };
}

/** Applies one quarter turn of face f (0..5) to the state, in place. */
export function applyQuarter(c: Cubie, f: number): void {
  const q = QUARTER[f];
  const ncp = new Array(8);
  const nco = new Array(8);
  for (let to = 0; to < 8; to++) {
    const from = q.cp[to];
    ncp[to] = c.cp[from];
    nco[to] = (c.co[from] + q.co[to]) % 3;
  }
  const nep = new Array(12);
  const neo = new Array(12);
  for (let to = 0; to < 12; to++) {
    const from = q.ep[to];
    nep[to] = c.ep[from];
    neo[to] = (c.eo[from] + q.eo[to]) % 2;
  }
  c.cp = ncp;
  c.co = nco;
  c.ep = nep;
  c.eo = neo;
}

/** Applies move number m (face + power) to the state, in place. */
export function applyMove(c: Cubie, m: number): void {
  const f = (m / 3) | 0;
  const times = (m % 3) + 1;
  for (let k = 0; k < times; k++) applyQuarter(c, f);
}

export function applyMoves(c: Cubie, moves: number[]): void {
  for (const m of moves) applyMove(c, m);
}

export function isSolved(c: Cubie): boolean {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

// ---- Facelets (Kociemba's 54-letter string, faces U R F D L B, row-major) ----

const fidx = (face: string, n: number): number => 9 * FACES.indexOf(face) + n - 1;

const CORNER_FACELET = [
  [fidx('U', 9), fidx('R', 1), fidx('F', 3)],
  [fidx('U', 7), fidx('F', 1), fidx('L', 3)],
  [fidx('U', 1), fidx('L', 1), fidx('B', 3)],
  [fidx('U', 3), fidx('B', 1), fidx('R', 3)],
  [fidx('D', 3), fidx('F', 9), fidx('R', 7)],
  [fidx('D', 1), fidx('L', 9), fidx('F', 7)],
  [fidx('D', 7), fidx('B', 9), fidx('L', 7)],
  [fidx('D', 9), fidx('R', 9), fidx('B', 7)],
];
const EDGE_FACELET = [
  [fidx('U', 6), fidx('R', 2)],
  [fidx('U', 8), fidx('F', 2)],
  [fidx('U', 4), fidx('L', 2)],
  [fidx('U', 2), fidx('B', 2)],
  [fidx('D', 6), fidx('R', 8)],
  [fidx('D', 2), fidx('F', 8)],
  [fidx('D', 4), fidx('L', 8)],
  [fidx('D', 8), fidx('B', 8)],
  [fidx('F', 6), fidx('R', 4)],
  [fidx('F', 4), fidx('L', 6)],
  [fidx('B', 6), fidx('L', 4)],
  [fidx('B', 4), fidx('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** The 54-letter facelet string of a cubie state. */
export function toFacelets(c: Cubie): string {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) {
    for (let n = 0; n < 3; n++) {
      out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
    }
  }
  for (let i = 0; i < 12; i++) {
    for (let n = 0; n < 2; n++) {
      out[EDGE_FACELET[i][(n + c.eo[i]) % 2]] = EDGE_COLOR[c.ep[i]][n];
    }
  }
  return out.join('');
}

/** The cubie state a facelet string names, or null when it names no cube. */
export function fromFacelets(s: string): Cubie | null {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = solvedCubie();
  const seenC = new Set<number>();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex(
      (cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2,
    );
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j);
    c.cp[i] = j;
    c.co[i] = ori;
  }
  const seenE = new Set<number>();
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) {
      j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
      o = 1;
    }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j);
    c.ep[i] = j;
    c.eo[i] = o;
  }
  if (toFacelets(c) !== s) return null;
  return c;
}

// ---- Whole-cube rotations, built from 3D geometry ----
// Coordinates: x right (R+), y up (U+), z front (F+). A facelet is (face, row, col)
// with rows/cols as the face is seen from outside: U's rows run B->F, D's F->B,
// R's cols F->B, L's cols B->F, B's cols R->L, all other rows top->bottom
// and cols left->right. Its 3D position and outward normal follow from that.

type Vec = [number, number, number];

function faceletVec(face: number, row: number, col: number): { p: Vec; n: Vec } {
  switch (face) {
    case 0: return { p: [col - 1, 1, row - 1], n: [0, 1, 0] }; // U
    case 1: return { p: [1, 1 - row, 1 - col], n: [1, 0, 0] }; // R
    case 2: return { p: [col - 1, 1 - row, 1], n: [0, 0, 1] }; // F
    case 3: return { p: [col - 1, -1, 1 - row], n: [0, -1, 0] }; // D
    case 4: return { p: [-1, 1 - row, col - 1], n: [-1, 0, 0] }; // L
    default: return { p: [1 - col, 1 - row, -1], n: [0, 0, -1] }; // B
  }
}

const FACE_NORMAL: Vec[] = [
  [0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1],
];

const keyOf = (v: Vec): string => v.join(',');

/** All 54 facelets' (position, normal), and a lookup from (position, normal). */
const FACELET_VEC: { p: Vec; n: Vec }[] = [];
const FACELET_BY_KEY = new Map<string, number>();
for (let face = 0; face < 6; face++) {
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const v = faceletVec(face, row, col);
      const idx = 9 * face + 3 * row + col;
      FACELET_VEC.push(v);
      FACELET_BY_KEY.set(keyOf(v.p) + '|' + keyOf(v.n), idx);
    }
  }
}

function rotX(v: Vec): Vec { return [v[0], -v[2], v[1]]; } // +90 deg about x (right-hand rule)
function rotY(v: Vec): Vec { return [v[2], v[1], -v[0]]; } // +90 deg about y

function permOfRotation(rot: (v: Vec) => Vec): { perm: number[]; faceMap: number[] } {
  const inv = (v: Vec): Vec => {
    // inverse of a 90-degree rotation: apply it three times
    return rot(rot(rot(v)));
  };
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) {
    const { p, n } = FACELET_VEC[i];
    const j = FACELET_BY_KEY.get(keyOf(inv(p)) + '|' + keyOf(inv(n)));
    if (j === undefined) throw new Error('rotation lookup failed');
    perm[i] = j;
  }
  // faceMap[g]: a solver move of face g on the rotated cube is a move of face
  // faceMap[g] on the original cube: the face whose normal rot maps to g's.
  const faceMap = new Array(6);
  for (let g = 0; g < 6; g++) {
    const want = FACE_NORMAL[g];
    for (let h = 0; h < 6; h++) {
      if (keyOf(rot(FACE_NORMAL[h])) === keyOf(want)) faceMap[g] = h;
    }
  }
  return { perm, faceMap };
}

function composePerm(a: number[], b: number[]): number[] {
  // apply a first, then b: new[i] = old[a[b[i]]]
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[i] = a[b[i]];
  return out;
}

/**
 * Six rotations, one per choice of up face, found by closing the rotation
 * group generated by quarter turns about x and y. Each entry:
 * - perm: rotate a facelet string's positions, new[i] = old[perm[i]]
 * - sigma: relabel face letters, new letter = sigma[old letter index]
 *   (a physical rotation moves stickers between faces, so the letters must
 *   be renamed for the centres to match their faces again; with the
 *   relabelling, rotating the solved cube still gives the solved string)
 * - faceMap: the inverse of sigma; a solver move of face g on the rotated
 *   cube is a move of face faceMap[g] on the original cube
 * - up: which original face is now on top
 */
export function sixOrientations(): { perm: number[]; sigma: number[]; faceMap: number[]; up: number }[] {
  const start = permOfRotation((v: Vec): Vec => v);
  const perms: number[][] = [start.perm];
  const seen = new Set<string>([start.perm.join(',')]);
  const genPerms = [rotX, rotY].map((g) => permOfRotation(g).perm);
  for (let qi = 0; qi < perms.length; qi++) {
    for (const gp of genPerms) {
      const np = composePerm(perms[qi], gp);
      const k = np.join(',');
      if (!seen.has(k)) {
        seen.add(k);
        perms.push(np);
      }
    }
  }
  // For each generated perm, the face now at position g holds the stickers
  // of original face h = (perm[9g+4] / 9) | 0, so sigma[h] = g and
  // faceMap[g] = h. (permOfRotation's faceMap is the same mapping.)
  const out: { perm: number[]; sigma: number[]; faceMap: number[]; up: number }[] = [];
  const upsSeen = new Set<number>();
  for (const perm of perms) {
    const faceMap = new Array(6);
    for (let g = 0; g < 6; g++) faceMap[g] = (perm[9 * g + 4] / 9) | 0;
    const sigma = new Array(6);
    for (let g = 0; g < 6; g++) sigma[faceMap[g]] = g;
    const up = faceMap[0]; // which original face is now on top
    if (upsSeen.has(up)) continue;
    upsSeen.add(up);
    out.push({ perm, sigma, faceMap, up });
    if (out.length === 6) break;
  }
  // Identity (up = U) first for determinism.
  out.sort((a, b) => a.up - b.up);
  return out;
}

/**
 * Rotate a facelet string by an orientation: move stickers to their new
 * positions, then rename the face letters. Rotating the solved cube gives
 * the solved string back.
 */
export function rotateFacelets(s: string, o: { perm: number[]; sigma: number[] }): string {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[i] = FACES[o.sigma[FACES.indexOf(s[o.perm[i]])]] ;
  return out.join('');
}

/** Map solution moves from a rotated frame back to the original cube. */
export function unmapMoves(moves: number[], faceMap: number[]): number[] {
  return moves.map((m) => faceMap[(m / 3) | 0] * 3 + (m % 3));
}
