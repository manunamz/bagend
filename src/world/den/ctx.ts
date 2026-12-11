import * as THREE from 'three';

import { Collider } from '../types';
import { Fire } from './fire';

// What the room builders need of the hole: the scene to add to, the colliders and flames to register,
// the shared materials and fires, and the two things every room does: name what can be looked at,
// and hang a fill light that the night can dim.

export type DenHooks = { door(): void; sit(): void; say(text: string): void };

export interface RoomCtx {
  scene: THREE.Scene;
  colliders: Collider[];
  /** every candle flame, for the flicker */
  flames: THREE.Object3D[];
  hooks: DenHooks;
  oak: THREE.MeshStandardMaterial;
  brickMat: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshBasicMaterial;
  fire: Fire;
  rangeFire: Fire;
  smokingFire: Fire;
  /** the study's fire, on its inner wall beside the door to the west hall */
  studyFire: Fire;
  /** the seal on the envelope on the parlour mantel, which glints in the update */
  envelopeGlint: THREE.Mesh | null;
  look(object: THREE.Object3D, name: string, line: string, act?: string, onUse?: () => void, reach?: number): void;
  fill(color: string, intensity: number, distance: number, x: number, y: number, z: number): THREE.PointLight;
}
