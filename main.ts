import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
const FACE_INDEX = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };

// Sticker geometry in Kociemba facelet order: U,R,F,D,L,B, each face row-major
// as seen looking at that face in the standard net orientation.
function buildStickers() {
  const stickers = [];
  const add = (face, pos, normal) => stickers.push({ face, pos, normal });
  for (const z of [-1, 0, 1]) for (const x of [-1, 0, 1]) add(0, [x, 1, z], [0, 1, 0]);
  for (const y of [1, 0, -1]) for (const z of [1, 0, -1]) add(1, [1, y, z], [1, 0, 0]);
  for (const y of [1, 0, -1]) for (const x of [-1, 0, 1]) add(2, [x, y, 1], [0, 0, 1]);
  for (const z of [1, 0, -1]) for (const x of [-1, 0, 1]) add(3, [x, -1, z], [0, -1, 0]);
  for (const y of [1, 0, -1]) for (const z of [-1, 0, 1]) add(4, [-1, y, z], [-1, 0, 0]);
  for (const y of [1, 0, -1]) for (const x of [1, 0, -1]) add(5, [x, y, -1], [0, 0, -1]);
  return stickers;
}
const STICKERS = buildStickers();
const STICKER_ID = new Map(STICKERS.map((s, i) => [`${s.pos}|${s.normal}`, i]));
function rotate(face, v) {
  const [x, y, z] = v;
  switch (face) {
    case 0: return [-z, y, x];
    case 1: return [x, z, -y];
    case 2: return [y, -x, z];
    case 3: return [z, y, -x];
    case 4: return [x, -z, y];
    default: return [-y, x, z];
  }
}
function faceletPerm(face) {
  const perm = new Array(54);
  const axis = face === 0 || face === 3 ? 1 : face === 1 || face === 4 ? 0 : 2;
  const layer = face === 0 || face === 1 || face === 2 ? 1 : -1;
  for (let i = 0; i < 54; i++) {
    const s = STICKERS[i];
    if (s.pos[axis] !== layer) { perm[i] = i; continue; }
    const dest = STICKER_ID.get(`${rotate(face, s.pos)}|${rotate(face, s.normal)}`);
    perm[i] = dest;
  }
  return perm;
}
const FACELET_PERMS = FACES.map((_, f) => faceletPerm(f));
function applyFaceletPerm(facelets, perm) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[perm[i]] = facelets[i];
  return out;
}

// Cubie positions in Kociemba order.
const CORNER_FACELETS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
const CORNER_COLORS = [[0, 1, 2], [0, 2, 4], [0, 4, 5], [0, 5, 1], [3, 2, 1], [3, 4, 2], [3, 5, 4], [3, 1, 5]];
const EDGE_FACELETS = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
const EDGE_COLORS = [[0, 1], [0, 2], [0, 4], [0, 5], [3, 1], [3, 2], [3, 4], [3, 5], [2, 1], [2, 4], [5, 4], [5, 1]];

function parseCubies(faceletString) {
  const f = [...faceletString.trim()].map((ch) => FACE_INDEX[ch]);
  if (f.length !== 54 || f.some((x) => x === undefined)) throw new Error('bad cube');
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    const cols = CORNER_FACELETS[i].map((j) => f[j]);
    const cubie = CORNER_COLORS.findIndex((cc) => cc.every((c) => cols.includes(c)));
    if (cubie < 0) throw new Error('bad corner');
    cp[i] = cubie;
    co[i] = cols.findIndex((c) => c === 0 || c === 3);
  }
  for (let i = 0; i < 12; i++) {
    const cols = EDGE_FACELETS[i].map((j) => f[j]);
    const cubie = EDGE_COLORS.findIndex((cc) => cc.every((c) => cols.includes(c)));
    if (cubie < 0) throw new Error('bad edge');
    ep[i] = cubie;
    const primary = cubie < 8 ? (EDGE_COLORS[cubie][0]) : EDGE_COLORS[cubie][0];
    eo[i] = cols[0] === primary ? 0 : 1;
  }
  return { cp, co, ep, eo };
}

function cubieMove(face) {
  const solved = [];
  for (let faceIndex = 0; faceIndex < 6; faceIndex++) for (let i = 0; i < 9; i++) solved.push(faceIndex);
  const moved = applyFaceletPerm(solved, FACELET_PERMS[face]);
  return parseCubies(moved.map((x) => FACES[x]).join(''));
}
const MOVES = [];
for (let face = 0; face < 6; face++) {
  const m = cubieMove(face);
  MOVES.push(m);
  const m2 = multiply(m, m);
  MOVES.push(m2, multiply(m2, m));
}
function multiply(a, b) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[i] = a.cp[b.cp[i]]; co[i] = (a.co[b.cp[i]] + b.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[i] = a.ep[b.ep[i]]; eo[i] = (a.eo[b.ep[i]] + b.eo[i]) % 2; }
  return { cp, co, ep, eo };
}
function applyMove(state, move) { return multiply(state, MOVES[move]); }

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800, 479001600];
function permRank(p) {
  let rank = 0;
  for (let i = 0; i < p.length; i++) {
    let smaller = 0;
    for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) smaller++;
    rank += smaller * FACT[p.length - 1 - i];
  }
  return rank;
}
function permUnrank(rank, n, offset = 0) {
  const items = Array.from({ length: n }, (_, i) => i + offset);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const idx = Math.floor(rank / FACT[i]);
    rank %= FACT[i];
    out.push(items.splice(idx, 1)[0]);
  }
  return out;
}
function choose(n, k) { return k < 0 || k > n ? 0 : FACT[n] / (FACT[k] * FACT[n - k]); }
function sliceRank(ep) {
  const pos = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) pos.push(i);
  let rank = 0;
  for (let i = 0; i < 4; i++) rank += choose(pos[i], i + 1);
  return 494 - rank;
}
function slicePositions(rank) {
  const pos = [];
  let r = 494 - rank;
  for (let k = 4; k >= 1; k--) {
    let n = k - 1;
    while (choose(n + 1, k) <= r) n++;
    pos.unshift(n);
    r -= choose(n, k);
  }
  return pos;
}
function twistCoord(co) { let x = 0; for (let i = 0; i < 7; i++) x = x * 3 + co[i]; return x; }
function flipCoord(eo) { let x = 0; for (let i = 0; i < 11; i++) x = x * 2 + eo[i]; return x; }
function coords(state) {
  return {
    twist: twistCoord(state.co),
    flip: flipCoord(state.eo),
    slice: sliceRank(state.ep),
    corner: permRank(state.cp),
    edge: permRank(state.ep.slice(0, 8)),
    slicePerm: permRank(state.ep.slice(8).map((x) => x - 8)),
  };
}
function stateFromCoords(kind, value) {
  const s = { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: new Array(8).fill(0), ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: new Array(12).fill(0) };
  if (kind === 'twist') {
    let x = value, sum = 0;
    for (let i = 6; i >= 0; i--) { s.co[i] = x % 3; sum += s.co[i]; x = Math.floor(x / 3); }
    s.co[7] = (3 - (sum % 3)) % 3;
  } else if (kind === 'flip') {
    let x = value, sum = 0;
    for (let i = 10; i >= 0; i--) { s.eo[i] = x % 2; sum += s.eo[i]; x = Math.floor(x / 2); }
    s.eo[11] = sum % 2;
  } else if (kind === 'slice') {
    const pos = new Set(slicePositions(value));
    let sliceEdge = 8, other = 0;
    for (let i = 0; i < 12; i++) s.ep[i] = pos.has(i) ? sliceEdge++ : other++;
  } else if (kind === 'corner') s.cp = permUnrank(value, 8);
  else if (kind === 'edge') s.ep = [...permUnrank(value, 8), 8, 9, 10, 11];
  else if (kind === 'slicePerm') s.ep = [0, 1, 2, 3, 4, 5, 6, 7, ...permUnrank(value, 4, 8)];
  return s;
}
function buildMoveTable(kind, size) {
  const table = new Uint16Array(size * 18);
  for (let i = 0; i < size; i++) {
    const s = stateFromCoords(kind, i);
    for (let m = 0; m < 18; m++) table[i * 18 + m] = coords(applyMove(s, m))[kind];
  }
  return table;
}
const TWIST_MOVE = buildMoveTable('twist', 2187);
const FLIP_MOVE = buildMoveTable('flip', 2048);
const SLICE_MOVE = buildMoveTable('slice', 495);
const CORNER_MOVE = buildMoveTable('corner', 40320);
const EDGE_MOVE = buildMoveTable('edge', 40320);
const SLICEPERM_MOVE = buildMoveTable('slicePerm', 24);

function bfsPrune(sizeA, sizeB, moveA, moveB, moves) {
  const dist = new Int8Array(sizeA * sizeB).fill(-1);
  const queue = new Int32Array(sizeA * sizeB);
  let head = 0, tail = 0;
  dist[0] = 0; queue[tail++] = 0;
  while (head < tail) {
    const cur = queue[head++];
    const a = Math.floor(cur / sizeB), b = cur % sizeB, d = dist[cur];
    for (const m of moves) {
      const next = moveA[a * 18 + m] * sizeB + moveB[b * 18 + m];
      if (dist[next] < 0) { dist[next] = d + 1; queue[tail++] = next; }
    }
  }
  return dist;
}
const ALL_MOVES = Array.from({ length: 18 }, (_, i) => i);
const PHASE2_MOVES = [0, 1, 2, 4, 7, 10, 9, 10 + 2, 13, 16].filter((v, i, a) => a.indexOf(v) === i);
// Move ids are face*3 + (power-1): U=0,1,2 R=3,4,5 F=6,7,8 D=9,10,11 L=12,13,14 B=15,16,17.
const P2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const TWIST_SLICE_PRUNE = bfsPrune(2187, 495, TWIST_MOVE, SLICE_MOVE, ALL_MOVES);
const FLIP_SLICE_PRUNE = bfsPrune(2048, 495, FLIP_MOVE, SLICE_MOVE, ALL_MOVES);
const CORNER_SLICE_PRUNE = bfsPrune(40320, 24, CORNER_MOVE, SLICEPERM_MOVE, P2);
const EDGE_SLICE_PRUNE = bfsPrune(40320, 24, EDGE_MOVE, SLICEPERM_MOVE, P2);

function phase1Bound(twist, flip, slice) {
  return Math.max(TWIST_SLICE_PRUNE[twist * 495 + slice], FLIP_SLICE_PRUNE[flip * 495 + slice]);
}
function phase2Bound(corner, edge, slicePerm) {
  return Math.max(CORNER_SLICE_PRUNE[corner * 24 + slicePerm], EDGE_SLICE_PRUNE[edge * 24 + slicePerm]);
}
function moveFace(m) { return Math.floor(m / 3); }
function axis(face) { return face % 3; }
function allowed(prevFace, face) {
  if (prevFace < 0) return true;
  if (face === prevFace) return false;
  if (axis(face) === axis(prevFace) && face < prevFace) return false;
  return true;
}

function searchPhase2(corner, edge, slicePerm, depth, prevFace, path, deadline) {
  if (corner === 0 && edge === 0 && slicePerm === 0) return path.slice();
  if (depth === 0 || phase2Bound(corner, edge, slicePerm) > depth) return null;
  if ((path.length & 31) === 0 && Date.now() > deadline) return null;
  for (const m of P2) {
    const face = moveFace(m);
    if (!allowed(prevFace, face)) continue;
    path.push(m);
    const found = searchPhase2(CORNER_MOVE[corner * 18 + m], EDGE_MOVE[edge * 18 + m], SLICEPERM_MOVE[slicePerm * 18 + m], depth - 1, face, path, deadline);
    if (found) return found;
    path.pop();
    if (Date.now() > deadline) return null;
  }
  return null;
}

function searchPhase1(state, twist, flip, slice, depth, totalLimit, prevFace, path, deadline) {
  if (phase1Bound(twist, flip, slice) > depth) return null;
  if (twist === 0 && flip === 0 && slice === 0) {
    const c = coords(state);
    const remaining = totalLimit - path.length;
    if (phase2Bound(c.corner, c.edge, c.slicePerm) > remaining) return null;
    const p2 = searchPhase2(c.corner, c.edge, c.slicePerm, remaining, prevFace, [], deadline);
    return p2 ? [...path, ...p2] : null;
  }
  if (depth === 0) return null;
  for (let m = 0; m < 18; m++) {
    const face = moveFace(m);
    if (!allowed(prevFace, face)) continue;
    const nt = TWIST_MOVE[twist * 18 + m], nf = FLIP_MOVE[flip * 18 + m], ns = SLICE_MOVE[slice * 18 + m];
    if (phase1Bound(nt, nf, ns) > depth - 1) continue;
    path.push(m);
    const found = searchPhase1(applyMove(state, m), nt, nf, ns, depth - 1, totalLimit, face, path, deadline);
    if (found) return found;
    path.pop();
    if (Date.now() > deadline) return null;
  }
  return null;
}

function searchPhase2Min(corner, edge, slicePerm, prevFace, deadline) {
  const lower = phase2Bound(corner, edge, slicePerm);
  for (let depth = lower; depth <= 18 && Date.now() < deadline; depth++) {
    const found = searchPhase2(corner, edge, slicePerm, depth, prevFace, [], deadline);
    if (found) return found;
  }
  return null;
}
function searchPhase1First(state, twist, flip, slice, depth, prevFace, path, deadline) {
  if (phase1Bound(twist, flip, slice) > depth) return null;
  if (twist === 0 && flip === 0 && slice === 0) {
    const c = coords(state);
    const p2 = searchPhase2Min(c.corner, c.edge, c.slicePerm, prevFace, deadline);
    return p2 ? [...path, ...p2] : null;
  }
  if (depth === 0) return null;
  for (let m = 0; m < 18; m++) {
    const face = moveFace(m);
    if (!allowed(prevFace, face)) continue;
    const nt = TWIST_MOVE[twist * 18 + m], nf = FLIP_MOVE[flip * 18 + m], ns = SLICE_MOVE[slice * 18 + m];
    if (phase1Bound(nt, nf, ns) > depth - 1) continue;
    path.push(m);
    const found = searchPhase1First(applyMove(state, m), nt, nf, ns, depth - 1, face, path, deadline);
    if (found) return found;
    path.pop();
    if (Date.now() > deadline) return null;
  }
  return null;
}
function solveCube(facelets, deadline) {
  const state = parseCubies(facelets);
  const c = coords(state);
  if (c.twist === 0 && c.flip === 0 && c.slice === 0 && c.corner === 0 && c.edge === 0 && c.slicePerm === 0) return [];
  const lower = phase1Bound(c.twist, c.flip, c.slice);
  let best = null;
  for (let d1 = lower; d1 <= 12 && Date.now() < deadline; d1++) {
    best = searchPhase1First(state, c.twist, c.flip, c.slice, d1, -1, [], deadline);
    if (best) break;
  }
  if (!best) return [];
  // Spend leftover time looking for a shorter total solution.
  while (Date.now() < deadline && best.length > lower + 4) {
    const target = best.length - 1;
    let improved = null;
    for (let d1 = lower; d1 <= Math.min(lower + 5, target) && Date.now() < deadline; d1++) {
      improved = searchPhase1(state, c.twist, c.flip, c.slice, d1, target, -1, [], deadline);
      if (improved) break;
    }
    if (!improved) break;
    best = improved;
  }
  return best;
}
function moveName(m) {
  const face = FACES[moveFace(m)];
  const power = (m % 3) + 1;
  return power === 1 ? face : power === 2 ? `${face}2` : `${face}'`;
}

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const ids = readdirSync(inputDir).sort();
const started = Date.now();
const totalBudgetMs = 55000;
ids.forEach((id, index) => {
  const cube = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
  const remainingCubes = ids.length - index;
  const elapsed = Date.now() - started;
  const perCube = Math.max(1500, Math.floor((totalBudgetMs - elapsed) / remainingCubes));
  const solution = solveCube(cube, Date.now() + perCube);
  mkdirSync(join(outputDir, id), { recursive: true });
  writeFileSync(join(outputDir, id, 'solution.txt'), `${solution.map(moveName).join(' ')}\n`);
});
