import * as THREE from 'three';

// The plan of Bag End: the rooms the films showed, where Weta's plan puts them, the walls between
// them with their doorways and windows, and the shut doors to the rooms that were only ever behind
// a door. Everything that builds the hole reads its shape from here.

export type Floor = 'parquet' | 'tiles' | 'flags' | 'boards' | 'stone';

export type Room = {
  name: string;
  x0: number; x1: number; z0: number; z1: number;
  /** parquet in the best rooms, red tiles in the entrance hall, wide boards in the bedroom and dining room, flagstones in the kitchen and the halls, rough stone in the cellars */
  floor: Floor;
  /** the vault runs along this axis; the profile is across the other */
  along: 'x' | 'z';
  /** the springing of the vault: the top of the straight wall, where the cove begins */
  wall: number;
  peak: number;
  /** the radius the room's vertical corners are rounded with, in plan */
  corner: number;
  /** the radius of the cove the walls curve into the vault with */
  cove: number;
  /** the vault is boarded between the ribs, as the halls are, not plastered */
  boarded?: boolean;
};

export const T = 0.36; // wall thickness

// The rooms the films showed, where Weta's plan of Bag End puts them. The door is at the east
// end of the front; the best rooms run west from it along the garden: parlour, kitchen, dining
// room, study, bedroom. Behind them the east hall leads to the atrium, and the pantry is behind
// that, with the wine and cold cellars the dwarves raided beyond it. From the entrance the oak
// hall runs back to the smoking room, where Bilbo sat by the fire with a wizard the morning he
// ran out of the door; from the atrium the west hall runs on past the study to the back of the
// hole. The spare room, the guest room, the back room and the storage are small rooms where the
// plan has them; the wardrobe and the back door are shut doors in the right places.
export const ROOMS: Room[] = [
  { name: 'entrance', x0: -2.6, x1: 2.6, z0: -4.8, z1: -0.4, floor: 'tiles', along: 'z', wall: 1.75, peak: 2.6, corner: 0.42, cove: 0.55 },
  { name: 'parlour', x0: -9.2, x1: -2.6, z0: -4.8, z1: -0.4, floor: 'parquet', along: 'x', wall: 1.75, peak: 2.55, corner: 0.5, cove: 0.55 },
  { name: 'kitchen', x0: -14.6, x1: -9.2, z0: -4.8, z1: -0.4, floor: 'flags', along: 'x', wall: 1.7, peak: 2.45, corner: 0.5, cove: 0.52 },
  { name: 'dining', x0: -20, x1: -14.6, z0: -4.8, z1: -0.4, floor: 'boards', along: 'x', wall: 1.7, peak: 2.45, corner: 0.5, cove: 0.52 },
  { name: 'study', x0: -25, x1: -20, z0: -4.8, z1: -0.4, floor: 'parquet', along: 'x', wall: 1.75, peak: 2.5, corner: 0.5, cove: 0.52 },
  { name: 'bedroom', x0: -30.4, x1: -25, z0: -4.8, z1: -0.4, floor: 'boards', along: 'x', wall: 1.65, peak: 2.4, corner: 0.5, cove: 0.52 },
  { name: 'easthall', x0: -9.2, x1: -2.6, z0: -6.8, z1: -4.8, floor: 'flags', along: 'x', wall: 1.45, peak: 1.95, corner: 0.3, cove: 0.36, boarded: true },
  { name: 'atrium', x0: -17, x1: -9.2, z0: -9.4, z1: -4.8, floor: 'parquet', along: 'x', wall: 1.85, peak: 2.9, corner: 0.55, cove: 0.6 },
  { name: 'pantry', x0: -15, x1: -11, z0: -13, z1: -9.4, floor: 'flags', along: 'z', wall: 1.6, peak: 2.1, corner: 0.4, cove: 0.42 },
  { name: 'winecellar', x0: -15.6, x1: -13, z0: -16.6, z1: -13, floor: 'stone', along: 'z', wall: 1.5, peak: 1.95, corner: 0.35, cove: 0.38 },
  { name: 'coldcellar', x0: -13, x1: -10.4, z0: -16.6, z1: -13, floor: 'stone', along: 'z', wall: 1.5, peak: 1.95, corner: 0.35, cove: 0.38 },
  { name: 'oakhall', x0: -0.9, x1: 0.9, z0: -11.2, z1: -4.8, floor: 'flags', along: 'z', wall: 1.45, peak: 1.95, corner: 0.3, cove: 0.36, boarded: true },
  { name: 'smoking', x0: -8, x1: -0.9, z0: -13.2, z1: -8.6, floor: 'parquet', along: 'x', wall: 1.75, peak: 2.55, corner: 0.5, cove: 0.55 },
  { name: 'westhall', x0: -31, x1: -17, z0: -7, z1: -4.8, floor: 'flags', along: 'x', wall: 1.45, peak: 1.95, corner: 0.3, cove: 0.36, boarded: true },
  // the rooms the films kept behind a door, opened where Weta's plan puts them: the spare room off
  // the oak hall's east side, the guest room and the back room off the west hall's north side,
  // and the storage beside the pantry, through its west wall
  { name: 'spare', x0: 0.9, x1: 4.9, z0: -10, z1: -6, floor: 'boards', along: 'x', wall: 1.6, peak: 2.1, corner: 0.4, cove: 0.42 },
  { name: 'guest', x0: -25.6, x1: -21.6, z0: -10.6, z1: -7, floor: 'boards', along: 'x', wall: 1.6, peak: 2.1, corner: 0.4, cove: 0.42 },
  { name: 'back', x0: -21.2, x1: -17.4, z0: -10, z1: -7, floor: 'boards', along: 'x', wall: 1.6, peak: 2.1, corner: 0.4, cove: 0.42 },
  { name: 'storage', x0: -19, x1: -15, z0: -13, z1: -10, floor: 'flags', along: 'x', wall: 1.6, peak: 2.1, corner: 0.4, cove: 0.42 },
];

export type Opening =
  | { kind: 'round'; at: number; r: number; cy: number }
  | { kind: 'arch'; at: number; w: number; straight: number; top: number }
  | { kind: 'window'; at: number; r: number; cy: number };

export type Wall = { x0: number; z0: number; x1: number; z1: number; openings: Opening[] };

const R = (at: number, r = 0.9): Opening => ({ kind: 'round', at, r, cy: r - 0.12 });
const A = (at: number): Opening => ({ kind: 'arch', at, w: 1.2, straight: 1.1, top: 1.7 });
const W = (at: number, r = 0.42): Opening => ({ kind: 'window', at, r, cy: 1.3 });

/** The windows of the front rooms, by x, used by the house front outside as well; the fourth is the study's, over Bilbo's desk. */
export const WINDOWS = [-5.9, -11.9, -17.3, -22.5, -27.7];
/** The study window, over the desk: the one with the dust in its beam and shadows in its sun. */
export const DESK_WINDOW = WINDOWS[3];
/** The east end of the front wall, where the entrance hall ends. */
const FRONT = 2.6;

export const WALLS: Wall[] = [
  // the front, along the face of the Hill: the door with a small round window either side of it, and the windows of the best rooms
  { x0: FRONT, z0: -0.4, x1: -30.4, z1: -0.4, openings: [
    { kind: 'round', at: FRONT, r: 0.78, cy: 0.86 }, W(FRONT - 1.7, 0.28), W(FRONT + 1.7, 0.28),
    ...WINDOWS.map((x, i) => W(FRONT - x, i === 0 || i === 3 ? 0.42 : 0.4)),
  ] },
  // between the front rooms: entrance | parlour | kitchen | dining | study | bedroom
  { x0: -2.6, z0: -0.4, x1: -2.6, z1: -4.8, openings: [R(2.2)] },
  { x0: -9.2, z0: -0.4, x1: -9.2, z1: -4.8, openings: [R(2.2)] },
  // the front run stops at the kitchen, as Weta's plan has it: the dining room, the study and the bedroom are reached from behind
  { x0: -14.6, z0: -0.4, x1: -14.6, z1: -4.8, openings: [] },
  { x0: -20, z0: -0.4, x1: -20, z1: -4.8, openings: [] },
  { x0: -25, z0: -0.4, x1: -25, z1: -4.8, openings: [] },
  { x0: FRONT, z0: -0.4, x1: FRONT, z1: -4.8, openings: [] },
  { x0: -30.4, z0: -0.4, x1: -30.4, z1: -4.8, openings: [] },
  // between the front rooms and what is behind: the entrance opens on the oak hall, the parlour
  // on the east hall, the kitchen and the dining room on the atrium, the study and the bedroom on the west hall
  { x0: FRONT, z0: -4.8, x1: -31, z1: -4.8, openings: [R(FRONT, 0.78), A(FRONT + 3.7), A(FRONT + 11.9), R(FRONT + 15.8, 0.8), R(FRONT + 21.0, 0.8), R(FRONT + 27.7, 0.8)] },
  // the east hall and the atrium
  { x0: -2.6, z0: -4.8, x1: -2.6, z1: -6.8, openings: [] },
  { x0: -9.2, z0: -4.8, x1: -9.2, z1: -9.4, openings: [R(1.0, 0.9)] },
  { x0: -17, z0: -4.8, x1: -17, z1: -9.4, openings: [R(1.1, 0.8)] },
  { x0: -2.6, z0: -6.8, x1: -9.2, z1: -6.8, openings: [] },
  { x0: -9.2, z0: -9.4, x1: -17, z1: -9.4, openings: [R(3.8, 0.85)] },
  // the pantry, with the storage room shut beside it and the two cellars through its back wall
  { x0: -11, z0: -9.4, x1: -11, z1: -13, openings: [] },
  { x0: -15, z0: -9.4, x1: -15, z1: -13, openings: [R(1.4, 0.75)] },
  { x0: -10.4, z0: -13, x1: -15.6, z1: -13, openings: [R(1.6, 0.75), R(3.6, 0.75)] },
  { x0: -10.4, z0: -13, x1: -10.4, z1: -16.6, openings: [] },
  { x0: -15.6, z0: -13, x1: -15.6, z1: -16.6, openings: [] },
  { x0: -13, z0: -13, x1: -13, z1: -16.6, openings: [] },
  { x0: -10.4, z0: -16.6, x1: -15.6, z1: -16.6, openings: [] },
  // the oak hall north from the entrance, and the smoking room off it to the west
  { x0: 0.9, z0: -4.8, x1: 0.9, z1: -11.2, openings: [R(3.2, 0.75)] },
  { x0: -0.9, z0: -4.8, x1: -0.9, z1: -11.2, openings: [R(5.2, 0.8)] },
  { x0: 0.9, z0: -11.2, x1: -0.9, z1: -11.2, openings: [] },
  { x0: -0.9, z0: -11.2, x1: -0.9, z1: -13.2, openings: [] },
  { x0: -0.9, z0: -13.2, x1: -8, z1: -13.2, openings: [] },
  { x0: -8, z0: -8.6, x1: -8, z1: -13.2, openings: [] },
  { x0: -8, z0: -8.6, x1: -0.9, z1: -8.6, openings: [] },
  // the west hall from the atrium past the study, to the guest and back rooms and the back door
  { x0: -17, z0: -7, x1: -31, z1: -7, openings: [R(2.6, 0.75), R(6.6, 0.75)] },
  { x0: -31, z0: -4.8, x1: -31, z1: -7, openings: [] },
  // the spare room, east of the oak hall: its door is in the hall's east wall above
  { x0: 0.9, z0: -10, x1: 4.9, z1: -10, openings: [] },
  { x0: 4.9, z0: -6, x1: 4.9, z1: -10, openings: [] },
  { x0: 0.9, z0: -6, x1: 4.9, z1: -6, openings: [] },
  // the guest room and the back room, north of the west hall: their doors are in the hall's north wall above
  { x0: -25.6, z0: -7, x1: -25.6, z1: -10.6, openings: [] },
  { x0: -25.6, z0: -10.6, x1: -21.6, z1: -10.6, openings: [] },
  { x0: -21.6, z0: -7, x1: -21.6, z1: -10.6, openings: [] },
  { x0: -17.4, z0: -7, x1: -17.4, z1: -10, openings: [] },
  { x0: -21.2, z0: -7, x1: -21.2, z1: -10, openings: [] },
  // the wall between the back room and the storage, which runs on as the storage's south wall
  { x0: -21.2, z0: -10, x1: -15, z1: -10, openings: [] },
  // the storage, west of the pantry: its door is in the pantry's west wall above; its north wall joins the cellars' back wall
  { x0: -19, z0: -10, x1: -19, z1: -13, openings: [] },
  { x0: -15.6, z0: -13, x1: -19, z1: -13, openings: [] },
];
/** The wall plate at the springing reaches this far into the room; the cove is flat behind it. */
export const PLATE_DEPTH = 0.14;

/**
 * The section of a room's vault across it: a three-centred arch from the inside faces of the
 * walls, a tight cove of the room's `cove` radius springing from the wall top on either side
 * and a wide, shallow crown between, meeting it without a break. `half` is half the clear
 * width; `rc` the cove radius; `R` the crown radius, centred `cy` up the middle; `junction` the
 * angle up the cove where the crown takes over.
 */
export type Arch = { wall: number; peak: number; half: number; rc: number; R: number; cy: number; junction: number };

export const archOf = (r: Room): Arch => {
  const across = r.along === 'x' ? r.z1 - r.z0 : r.x1 - r.x0;
  const half = across / 2 - T / 2;
  const H = r.peak - r.wall;
  const rc = Math.min(r.cove, H - 0.04, half - 0.1);
  const R = ((half - rc) * (half - rc) + H * H - rc * rc) / (2 * (H - rc));
  const cy = r.wall + H - R;
  const junction = Math.atan2(R - H, half - rc);
  return { wall: r.wall, peak: r.peak, half, rc, R, cy, junction };
};

/** How far the vault has come in from the wall face at a height: 0 at the springing, `half` at the ridge. */
export const insetAt = (a: Arch, y: number): number => {
  if (y <= a.wall) return 0;
  if (y >= a.peak) return a.half;
  const yj = a.wall + a.rc * Math.sin(a.junction);
  if (y <= yj) return a.rc * (1 - Math.cos(Math.asin((y - a.wall) / a.rc)));
  const dy = y - a.cy;
  return a.half - Math.sqrt(Math.max(0, a.R * a.R - dy * dy));
};

/** The height of the vault where it has come in `inset` from the wall face; the inverse of insetAt. */
export const heightAtInset = (a: Arch, inset: number): number => {
  if (inset <= 0) return a.wall;
  if (inset >= a.half) return a.peak;
  const ij = a.rc * (1 - Math.cos(a.junction));
  if (inset <= ij) return a.wall + a.rc * Math.sin(Math.acos(1 - inset / a.rc));
  const x = a.half - inset;
  return a.cy + Math.sqrt(Math.max(0, a.R * a.R - x * x));
};

/** The inward normal of the section at a height, as [horizontal toward the middle, vertical]. */
export const sectionNormal = (a: Arch, y: number): [number, number] => {
  if (y <= a.wall) return [1, 0];
  const yj = a.wall + a.rc * Math.sin(a.junction);
  if (y <= yj) {
    const t = Math.asin(THREE.MathUtils.clamp((y - a.wall) / a.rc, 0, 1));
    return [Math.cos(t), -Math.sin(t)];
  }
  const dy = THREE.MathUtils.clamp(y - a.cy, -a.R, a.R);
  const x = Math.sqrt(Math.max(0, a.R * a.R - dy * dy));
  return [x / a.R, -dy / a.R];
};

/** The inside faces of a room's walls. */
export const faces = (r: Room): { x0: number; x1: number; z0: number; z1: number } => ({ x0: r.x0 + T / 2, x1: r.x1 - T / 2, z0: r.z0 + T / 2, z1: r.z1 - T / 2 });

/**
 * How far inside the room's rounded outline a point of its plan is: the distance to the nearest
 * wall face, less in the corners where the outline curves; below 0 in the sliver a corner's
 * rounding takes.
 */
export const planInset = (r: Room, x: number, z: number): number => {
  const f = faces(r);
  const dx = Math.min(x - f.x0, f.x1 - x), dz = Math.min(z - f.z0, f.z1 - z);
  if (dx >= r.corner || dz >= r.corner) return Math.min(dx, dz);
  return r.corner - Math.hypot(r.corner - dx, r.corner - dz);
};

/**
 * The ceiling's height over a point of a room, 0 outside it: the springing at and behind the
 * wall plate, rising through the cove to the ridge as the vault's rings come in from every face.
 */
export const vaultAt = (r: Room, x: number, z: number): number => {
  const m = T / 2 + 0.02;
  if (x < r.x0 - m || x > r.x1 + m || z < r.z0 - m || z > r.z1 + m) return 0;
  const d = planInset(r, x, z);
  if (d <= PLATE_DEPTH) return r.wall;
  return heightAtInset(archOf(r), d);
};

/** The halls are timber tunnels: lower, boarded, with lintels over their doorways. */
export const isHall = (r: Room): boolean => !!r.boarded;

/** The ribs of the vaults come this close together, as the film's do. */
export const RIB_STEP = 0.45;
/** The oak dado runs this high up the walls. */
export const DADO = 0.9;

/** The room a point of the floor is in, if any. */
export const roomAt = (x: number, z: number): Room | undefined => ROOMS.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);

/** Half the width of an opening at a height, for cutting the dado round it: 0 where the wall is solid. */
export const openingHalf = (o: Opening, y: number): number => {
  if (o.kind === 'window') return 0;
  if (o.kind === 'arch') return o.w / 2;
  // a round door that clears the floor has a sill below it, and the panelling stops at its full width;
  // a round doorway cut by the floor is followed round its curve
  if (o.cy > o.r) return o.r;
  return Math.sqrt(Math.max(0, o.r * o.r - (y - o.cy) * (y - o.cy)));
};

export type ShutDoor = { x: number; z: number; ry: number; r: number; color: string; name: string; line: string };

/** The doors the films did not go through, shut, where the plan has them: the wardrobe and the back door. */
export const SHUT_DOORS: ShutDoor[] = [
  { x: -30.4, z: -2.6, ry: Math.PI / 2, r: 0.62, color: '#6a4a2a', name: 'A wardrobe', line: 'A whole room devoted to clothes, as hobbits of means have. Waistcoats mostly, in every colour but the one he wanted.' },
  { x: -31, z: -5.9, ry: Math.PI / 2, r: 0.62, color: '#3a5a3a', name: 'The back door', line: 'Out to the back garden and the Hill. The way Bilbo left, the night of the party, with a bag and no handkerchief.' },
];

