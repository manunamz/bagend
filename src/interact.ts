import * as THREE from 'three';

import { Interactable } from './world/types';

// What you are looking at. A ray from the middle of the view finds the nearest thing with a line
// about it; the hud shows the line, and E or a tap does whatever the thing does.

export class Interact {
  private ray = new THREE.Raycaster();
  current: Interactable | null = null;
  private meshes = new Map<THREE.Object3D, Interactable>();
  private targets: THREE.Object3D[] = [];

  /** The whole room is cast against, so a wall or a desk hides what is behind it. */
  setWorld(scene: THREE.Scene, items: Interactable[]): void {
    this.meshes.clear();
    this.targets = [scene];
    for (const item of items) {
      item.object.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) this.meshes.set(o, item);
      });
    }
    this.current = null;
  }

  /** Finds what is in the middle of the view and within reach. */
  update(camera: THREE.Camera): Interactable | null {
    this.ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    this.ray.far = 80;
    const hits = this.ray.intersectObjects(this.targets, true);
    let found: Interactable | null = null;
    for (const hit of hits) {
      if ((hit.object as THREE.Points).isPoints) continue;
      const item = this.meshes.get(hit.object);
      if (item && hit.distance <= (item.reach ?? 2.6)) found = item;
      break;
    }
    this.current = found;
    return found;
  }

  use(): boolean {
    if (!this.current?.onUse) return false;
    this.current.onUse();
    return true;
  }
}
