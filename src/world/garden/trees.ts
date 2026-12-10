import * as THREE from 'three';

import { contactShadow } from '../build';
import { Collider, Interactable, post } from '../types';
import { groundAt, heightAt } from './terrain';

// Real trees, grown by ez-tree (Daniel Greenheck, MIT): oak bark from Poly Haven, leaf cards that
// move in the wind. The library is three megabytes with its textures, so it is loaded after the
// page is up and the trees come in a moment later.

export type TreeSpec = {
  preset: 'oak_large' | 'oak_medium' | 'oak_small' | 'pine_large' | 'pine_medium' | 'pine_small' | 'ash_medium' | 'ash_small' | 'aspen_medium' | 'aspen_small' | 'bush_1' | 'bush_2' | 'bush_3';
  x: number;
  z: number;
  /** how tall it should stand, in metres */
  height: number;
  seed?: number;
  name?: string;
  line?: string;
  reach?: number;
  /** the hobbit-hole's turf is a few steps up: sink the roots by this much */
  sink?: number;
};

type EzTree = THREE.Group & { options: { seed: number }; loadPreset(name: string): void; generate(): void; update(t: number): void; branchesMesh: THREE.Mesh; leavesMesh: THREE.Mesh };

export class Trees {
  readonly group = new THREE.Group();
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  private trees: EzTree[] = [];
  /** called with each tree once it stands, so the garden can hang its lanterns */
  onPlanted: ((spec: TreeSpec, tree: THREE.Group, height: number) => void) | null = null;

  async plant(specs: TreeSpec[]): Promise<void> {
    const { Tree } = await import('@dgreenheck/ez-tree');
    const box = new THREE.Box3();
    for (const spec of specs) {
      const tree = new Tree() as unknown as EzTree;
      tree.loadPreset(spec.preset);
      if (spec.seed !== undefined) {
        tree.options.seed = spec.seed;
        tree.generate();
      }
      box.setFromObject(tree);
      const k = spec.height / Math.max(1, box.max.y - box.min.y);
      tree.scale.setScalar(k);
      const y = heightAt(spec.x, spec.z) - (spec.sink ?? 0.15);
      tree.position.set(spec.x, y, spec.z);
      tree.rotation.y = (spec.seed ?? 0) * 0.37;
      tree.branchesMesh.castShadow = true;
      tree.branchesMesh.receiveShadow = true;
      tree.leavesMesh.castShadow = true;
      const m = tree.leavesMesh.material as THREE.MeshStandardMaterial;
      m.roughness = 0.9;
      this.group.add(tree);
      const r = Math.max(0.3, spec.height * 0.03);
      const shadow = contactShadow(r * 5, r * 5, 0, 0, 0.22, 0);
      shadow.position.set(spec.x, groundAt(spec.x, spec.z) + 0.035, spec.z);
      this.group.add(shadow);
      this.colliders.push(post(spec.x, spec.z, r));
      if (spec.name && spec.line) this.interactables.push({ object: tree, name: spec.name, line: spec.line, reach: spec.reach ?? 30 });
      this.trees.push(tree);
      this.onPlanted?.(spec, tree, spec.height);
    }
  }

  update(time: number): void {
    for (const t of this.trees) t.update(time);
  }
}
