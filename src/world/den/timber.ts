import * as THREE from 'three';

import { M } from '../materials';
import { DADO, Room, SHUT_DOORS, T, Wall, isHall, openingHalf, roomAt } from './plan';
import { ShellCtx } from './shell';
import { BEAM, BEAM_H, CAP, CAP_H, Edge, SKIRT, SKIRT_H, board, carvedUpright, hallPlank, moulding, narrowest, peg, planking, raisedField } from './carving';

// The timber of the hole's walls: framed oak panelling to dado height, stiles and rails round
// raised-and-fielded panels under a moulded cap rail, on a moulded skirting, pegged at the
// joints; carved uprights between the bays and flanking the doorways; and in the halls the
// timber carried on up to the wall plate as planking, so they read as timber tunnels. The
// entrance hall keeps its plaster above the dado but gets the heavy posts and a head beam.
// Built last, so the posts keep clear of the furniture. The rooms' corners are square to just
// over the cap rail (the shell rounds them above it), so the panelling runs square into them.

const BAY = 0.78;        // the bays of the panelling are about this wide
const STILE = 0.07;      // the width of the stiles and rails
const GROUND = 0.018;    // the ground board the frame sits on, proud of the plaster
const FRAME = 0.03;      // the frame, proud of the ground
const RISE = 0.045;      // the field, proud of the ground: a step above the frame
const BEVEL = 0.03;      // the width of the field's bevel
const MARGIN = 0.034;    // from the frame to the field's top face
const RAIL_LO = [SKIRT_H, SKIRT_H + 0.08];
const RAIL_HI = [DADO - 0.1, DADO];
const POST_OUT = 0.07;   // the uprights stand this proud of the plaster, the rest in the wall
const POST_IN = 0.09;
const POST_GAP = 1.1;    // uprights come no closer than this
const BEAM_Y = 1.53;     // the entrance hall's head beam
/** the underside of the shell's wall plate, below the springing */
const plateUnder = (r: Room): number => r.wall - 0.08;

/** A cut through the panelling: a doorway or a shut door, in the wall's own coordinates. */
type Cut = {
  at: number;
  /** half the cut's width at a height, 0 where the wall is whole */
  half: Edge;
  /** the heights blocked at a position along the wall, widened by a margin, if any */
  blocked: (u: number, margin: number) => [number, number] | null;
  /** how far an upright stands off the cut's edge: room for the ring or the lining round it */
  clear: number;
};

const circle = (at: number, r: number, cy: number, half: Edge, clear: number): Cut => ({
  at, half, clear,
  blocked: (u, m) => {
    const R = r + m, s = R * R - (u - at) * (u - at);
    if (s <= 0) return null;
    const q = Math.sqrt(s);
    return [cy - q, cy + q];
  },
});

/** The furthest a cut reaches from its centre at any height. */
const reach = (c: Cut): number => {
  let r = 0;
  for (let y = 0; y <= 2; y += 0.05) r = Math.max(r, c.half(y));
  return r;
};

/**
 * Oak panelling to dado height along every wall that faces a room, cut round the doorways and
 * the shut doors, with carved uprights kept clear of the furniture and the windows; planked to
 * the plate in the halls.
 */
export const panelling = (h: ShellCtx, wd: Wall): void => {
  const dx = wd.x1 - wd.x0, dz = wd.z1 - wd.z0;
  const len = Math.hypot(dx, dz);
  const ux = dx / len, uz = dz / len;
  const alongX = Math.abs(ux) > 0.5;
  const oak = M.oak(), dark = M.darkOak(), pale = M.paleOak();
  for (const side of [-1, 1] as const) {
    // each side is built in its own frame: +x along the wall, +z into the room it faces, so the
    // far side is the same wall seen from its other end
    const frame = new THREE.Group();
    const ox = side > 0 ? wd.x0 : wd.x1, oz = side > 0 ? wd.z0 : wd.z1;
    frame.position.set(ox, 0, oz);
    frame.rotation.y = -Math.atan2(uz, ux) + (side > 0 ? 0 : Math.PI);
    h.shell.add(frame);
    const ax = side * ux, az = side * uz, nx = -side * uz, nz = side * ux;
    const world = (u: number, n: number) => ({ x: ox + ax * u + nx * n, z: oz + az * u + nz * n });
    const face = T / 2;
    // which rooms this side faces, and where along the wall
    const runs: { u0: number; u1: number; room: Room; corner0: boolean; corner1: boolean }[] = [];
    let current: { u0: number; u1: number; room: Room } | null = null;
    for (let u = 0; u <= len + 1e-6; u += 0.1) {
      const q = world(Math.min(u, len), face + 0.25);
      const room = roomAt(q.x, q.z);
      // the pantry, the storage and the cellars are plain stores: no panelling
      const wants = room && room.name !== 'pantry' && room.name !== 'storage' && room.floor !== 'stone' ? room : null;
      if (wants && current && current.room === wants) current.u1 = Math.min(u, len);
      else {
        if (current) runs.push({ ...current, corner0: false, corner1: false });
        current = wants ? { u0: Math.min(u, len), u1: Math.min(u, len), room: wants } : null;
      }
    }
    if (current) runs.push({ ...current, corner0: false, corner1: false });
    for (const run of runs) {
      // the run is exactly the room's extent along the wall; where that is the room's corner a
      // wall stands across it, and the panelling runs to its face
      const r = run.room;
      const [a, b] = alongX ? [(r.x0 - ox) * ax, (r.x1 - ox) * ax] : [(r.z0 - oz) * az, (r.z1 - oz) * az];
      const lo = Math.min(a, b), hi = Math.max(a, b);
      run.corner0 = lo > -0.01;
      run.corner1 = hi < len + 0.01;
      run.u0 = Math.max(0, lo) + (run.corner0 ? face : 0);
      run.u1 = Math.min(len, hi) - (run.corner1 ? face : 0);
    }
    // every cut through the timber on this wall: the doorways, and the shut doors hung on it
    const cuts: Cut[] = [];
    for (const o of wd.openings) {
      if (o.kind === 'window') continue;
      const at = side > 0 ? o.at : len - o.at;
      // the front door's wide carved surround reaches half a metre past its ring; the uprights stand beyond it
      if (o.kind === 'round') cuts.push(circle(at, o.r, o.cy, (y) => openingHalf(o, y), o.cy > o.r ? 0.45 : 0.15));
      else {
        const w = o.w, straight = o.straight, top = o.top;
        cuts.push({
          at, half: () => w / 2, clear: 0.12,
          blocked: (u, m) => {
            const e = (u - at) / (w / 2 + m);
            if (Math.abs(e) >= 1) return null;
            return [0, straight + (top - straight + m) * Math.sqrt(1 - e * e)];
          },
        });
      }
    }
    for (const d of SHUT_DOORS) {
      const u = (d.x - wd.x0) * ux + (d.z - wd.z0) * uz;
      const off = Math.abs((d.x - wd.x0) * -uz + (d.z - wd.z0) * ux);
      if (u <= 0 || u >= len || off > face + 0.2) continue;
      const at = side > 0 ? u : len - u, R = d.r + 0.15, cy = d.r + 0.1;
      cuts.push(circle(at, R, cy, (y) => (y < cy ? R : Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)))), 0.03));
    }
    const windows = wd.openings.filter((o) => o.kind === 'window').map((o) => ({ at: side > 0 ? o.at : len - o.at, r: o.r }));
    for (const run of runs) {
      if (run.u1 - run.u0 < 0.3) continue;
      const room = run.room;
      const hall = isHall(room);
      const postW = room.name === 'entrance' ? 0.2 : 0.17;
      const top = plateUnder(room) + 0.02;
      // In a corner the two walls' timber would overlap, so the walls that run along the hole
      // give way: their pieces start a piece's depth clear of the wall across them, which runs
      // square into the corner (under its corner upright, in the halls).
      const inset = (depth: number): [number, number] => [run.corner0 && !alongX ? depth : 0, run.corner1 && !alongX ? depth : 0];
      // the stretches between the cuts
      const edges = cuts.filter((c) => c.at > run.u0 - 1.5 && c.at < run.u1 + 1.5).sort((p, q) => p.at - q.at);
      type Bound = { u: number; cut?: Cut; dir: 1 | -1 };
      const bounds: Bound[] = [{ u: run.u0, dir: 1 }];
      for (const c of edges) bounds.push({ u: c.at - c.half(0), cut: c, dir: -1 }, { u: c.at + c.half(0), cut: c, dir: 1 });
      bounds.push({ u: run.u1, dir: -1 });
      const spots: number[] = [];
      const want = (u: number) => { if (u > run.u0 + postW / 2 - 0.01 && u < run.u1 - postW / 2 + 0.01) spots.push(u); };
      // the corner uprights of the halls, whose corners stay square to the plate
      if (hall && alongX && run.corner0) want(run.u0 + postW / 2);
      if (hall && alongX && run.corner1) want(run.u1 - postW / 2);
      for (let i = 0; i < bounds.length - 1; i += 2) {
        const Lb = bounds[i], Rb = bounds[i + 1];
        const edgeL = (depth: number): Edge => { const d = inset(depth)[0]; return (y) => Math.max(run.u0 + d, Lb.cut ? Lb.cut.at + Lb.cut.half(y) : Lb.u); };
        const edgeR = (depth: number): Edge => { const d = inset(depth)[1]; return (y) => Math.min(run.u1 - d, Rb.cut ? Rb.cut.at - Rb.cut.half(y) : Rb.u); };
        const L = edgeL(GROUND + FRAME), R = edgeR(GROUND + FRAME);
        if (narrowest(L, R, 0, DADO) < 0.1) continue;
        const band = (f: Edge, y0: number, y1: number, pick: (a: number, b: number) => number) => {
          let v = f(y0);
          for (let k = 1; k <= 8; k++) v = pick(v, f(y0 + ((y1 - y0) * k) / 8));
          return v;
        };
        const add = (m: THREE.Mesh, z: number) => { m.position.z = face + z; frame.add(m); };
        // the ground board, the skirting and the cap rail
        add(board(L, R, 0, DADO, GROUND, dark), 0);
        const sL = band(edgeL(0.056), 0, SKIRT_H, Math.max), sR = band(edgeR(0.056), 0, SKIRT_H, Math.min);
        if (sR - sL > 0.08) {
          const sk = moulding(SKIRT, sR - sL, dark);
          sk.position.x = sL;
          add(sk, 0);
        }
        const cL = band(edgeL(0.07), DADO, DADO + CAP_H, Math.max), cR = band(edgeR(0.07), DADO, DADO + CAP_H, Math.min);
        if (cR - cL > 0.08) {
          const cap = moulding(CAP, cR - cL, dark);
          cap.position.set(cL, DADO, 0);
          add(cap, 0);
        }
        // the frame: stiles at the ends following the cuts, stiles between the bays, two rails
        const e0: Edge = (y) => L(y) + STILE, en: Edge = (y) => R(y) - STILE;
        const inner = narrowest(L, R, RAIL_LO[0], DADO);
        if (inner < 0.24) {
          // a sliver between two cuts: a plain board
          add(board(L, R, RAIL_LO[0], DADO, FRAME, oak), GROUND);
          continue;
        }
        const Lmax = band(L, RAIL_LO[0], DADO, Math.max), Rmin = band(R, RAIL_LO[0], DADO, Math.min);
        const W = Rmin - Lmax;
        const n = W < 0.3 ? 1 : Math.max(1, Math.round(W / BAY));
        const centres: number[] = [];
        for (let k = 1; k < n; k++) centres.push(Lmax + (W * k) / n);
        add(board(L, e0, RAIL_LO[0], DADO, FRAME, oak), GROUND);
        add(board(en, R, RAIL_LO[0], DADO, FRAME, oak), GROUND);
        add(board(e0, en, RAIL_LO[0], RAIL_LO[1], FRAME, oak, true), GROUND);
        add(board(e0, en, RAIL_HI[0], RAIL_HI[1], FRAME, oak, true), GROUND);
        for (const c of centres) add(board(() => c - STILE / 2, () => c + STILE / 2, RAIL_LO[1], RAIL_HI[0], FRAME, oak), GROUND);
        const pegZ = GROUND + FRAME + 0.005;
        for (const y of [RAIL_LO[0] + 0.04, RAIL_HI[1] - 0.05]) {
          add(peg(L(y) + STILE / 2, y, 0, pale), pegZ);
          add(peg(R(y) - STILE / 2, y, 0, pale), pegZ);
          for (const c of centres) add(peg(c, y, 0, pale), pegZ);
        }
        // the raised and fielded panels in the bays
        const f0 = RAIL_LO[1] + MARGIN, f1 = RAIL_HI[0] - MARGIN;
        for (let k = 0; k < n; k++) {
          const fl: Edge = k === 0 ? (y) => e0(y) + MARGIN : () => centres[k - 1] + STILE / 2 + MARGIN;
          const fr: Edge = k === n - 1 ? (y) => en(y) - MARGIN : () => centres[k] - STILE / 2 - MARGIN;
          if (narrowest(fl, fr, f0, f1) < 0.1) continue;
          add(raisedField(fl, fr, f0, f1, RISE, BEVEL, pale), GROUND);
        }
        // the uprights: flanking the cuts, then at every other stile where there is room; in the
        // rooms they keep out of the corners, which the plaster rounds above the cap rail
        const anchors: number[] = [];
        if (Lb.cut) anchors.push(Lb.cut.at + reach(Lb.cut) + Lb.cut.clear + postW / 2);
        if (Rb.cut) anchors.push(Rb.cut.at - reach(Rb.cut) - Rb.cut.clear - postW / 2);
        anchors.forEach(want);
        const keep = hall ? 0 : room.corner + 0.1;
        let last = Lb.cut ? anchors[0] : run.corner0 ? (hall ? run.u0 + postW / 2 : run.u0 + keep - 0.6) : run.u0 - 0.5;
        const end = Rb.cut ? anchors[anchors.length - 1] : run.corner1 ? (hall ? run.u1 - postW / 2 : run.u1 - keep + 0.6) : run.u1 + 0.5;
        for (const c of centres) {
          if (c - last < POST_GAP || end - c < POST_GAP) continue;
          want(c);
          last = c;
        }
        // the head beam of the entrance hall, between the cuts, the windows and the door
        if (room.name === 'entrance') {
          const bL = band((y) => (Lb.cut ? Lb.cut.at + Lb.cut.half(y) + 0.3 : edgeL(0.062)(y)), BEAM_Y, BEAM_Y + BEAM_H, Math.max);
          const bR = band((y) => (Rb.cut ? Rb.cut.at - Rb.cut.half(y) - 0.3 : edgeR(0.062)(y)), BEAM_Y, BEAM_Y + BEAM_H, Math.min);
          let pieces: [number, number][] = [[bL, bR]];
          for (const w of windows) {
            const next: [number, number][] = [];
            for (const [p0, p1] of pieces) {
              const w0 = w.at - w.r - 0.2, w1 = w.at + w.r + 0.2;
              if (w1 <= p0 || w0 >= p1) { next.push([p0, p1]); continue; }
              if (w0 > p0) next.push([p0, w0]);
              if (w1 < p1) next.push([w1, p1]);
            }
            pieces = next;
          }
          for (const [p0, p1] of pieces) {
            if (p1 - p0 < 0.15) continue;
            const beam = moulding(BEAM, p1 - p0, oak);
            beam.position.set(p0, BEAM_Y, 0);
            add(beam, 0);
          }
        }
      }
      // the halls are timber to the plate: planking above the cap rail, cut round the doorways
      if (hall) {
        const blocked = (u: number): [number, number][] => cuts.map((c) => c.blocked(u, 0.04)).filter((b): b is [number, number] => !!b);
        const [i0, i1] = inset(POST_OUT);
        for (const m of planking(run.u0 + i0, run.u1 - i1, DADO + CAP_H - 0.01, () => plateUnder(room) + 0.03, blocked, hallPlank(), dark)) {
          m.position.z = face;
          frame.add(m);
        }
      }
      // the uprights, where nothing stands against the wall and no window is cut above
      let placed = -9;
      for (const u of spots.sort((p, q) => p - q)) {
        if (u - placed < 0.6) continue;
        if (cuts.some((c) => Math.abs(u - c.at) < reach(c) + postW / 2 + 0.02)) continue;
        if (windows.some((w) => Math.abs(u - w.at) < w.r + 0.2 + postW / 2)) continue;
        if (!hall && ((run.corner0 && u < run.u0 + room.corner + postW / 2) || (run.corner1 && u > run.u1 - room.corner - postW / 2))) continue;
        const q = world(u, face + 0.12);
        if (h.colliders.some((c) => (c.kind === 'box'
          ? q.x > c.minX - 0.06 && q.x < c.maxX + 0.06 && q.z > c.minZ - 0.06 && q.z < c.maxZ + 0.06
          : Math.hypot(q.x - c.x, q.z - c.z) < c.r + 0.1))) continue;
        const post = carvedUpright(top, postW, POST_OUT, POST_IN, DADO);
        post.position.set(u, 0, face);
        frame.add(post);
        placed = u;
      }
    }
  }
};
