import * as THREE from 'three';

/** A box or a round post on the floor the player cannot walk through, in xz. */
export type Collider =
  | { kind: 'box'; minX: number; maxX: number; minZ: number; maxZ: number }
  | { kind: 'post'; x: number; z: number; r: number };

/** Something you can look at, with a line about it and maybe a thing to do. */
export type Interactable = {
  object: THREE.Object3D;
  name: string;
  line: string | (() => string);
  /** the verb on the prompt, when there is something to do */
  act?: string;
  /** how far away you can still reach it */
  reach?: number;
  onUse?: () => void;
};

/** Where a seat puts the eye and what it looks at. */
export type Seat = { eye: THREE.Vector3; look: THREE.Vector3 };

export type TimeOfDay = 'golden' | 'day' | 'night';

/** One room of the world: the hole or the garden. */
export interface World {
  readonly scene: THREE.Scene;
  readonly place: string;
  readonly colliders: Collider[];
  readonly interactables: Interactable[];
  readonly spawn: { position: THREE.Vector3; yaw: number };
  /** the height of the floor or ground under a point */
  floorAt(x: number, z: number): number;
  /** keeps the player inside the room */
  clamp(p: THREE.Vector3): void;
  setLight(t: TimeOfDay): void;
  update(dt: number, time: number, camera: THREE.PerspectiveCamera): void;
  /** swings the round door open, and shut again once you are through */
  openDoor?(): void;
  shutDoor?(): void;
  /** the plane in the doorway that shows the other world while the door is open */
  readonly doorView?: THREE.Mesh;
  /** what to hide when this world is drawn through the other world's door: its own door, and whatever stands behind it */
  readonly seenThroughHide?: THREE.Object3D[];
  /** called before and after this world is drawn through the other's door or windows, to swap out what is too dear to draw twice */
  seenThrough?(on: boolean): void;
}

export const box = (cx: number, cz: number, w: number, d: number): Collider =>
  ({ kind: 'box', minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
export const post = (x: number, z: number, r: number): Collider => ({ kind: 'post', x, z, r });

/** Pushes a circle of radius r at p out of every collider. */
export const resolve = (p: THREE.Vector3, r: number, colliders: Collider[]): void => {
  for (const c of colliders) {
    if (c.kind === 'box') {
      const nx = Math.max(c.minX, Math.min(c.maxX, p.x));
      const nz = Math.max(c.minZ, Math.min(c.maxZ, p.z));
      let dx = p.x - nx;
      let dz = p.z - nz;
      let d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-6) {
        // inside the box: leave by the nearest side
        const left = p.x - c.minX, right = c.maxX - p.x, front = p.z - c.minZ, back = c.maxZ - p.z;
        const m = Math.min(left, right, front, back);
        if (m === left) p.x = c.minX - r;
        else if (m === right) p.x = c.maxX + r;
        else if (m === front) p.z = c.minZ - r;
        else p.z = c.maxZ + r;
        continue;
      }
      dx /= d; dz /= d;
      p.x = nx + dx * r;
      p.z = nz + dz * r;
    } else {
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = r + c.r;
      if (d >= min || d < 1e-6) continue;
      p.x = c.x + (dx / d) * min;
      p.z = c.z + (dz / d) * min;
    }
  }
};
