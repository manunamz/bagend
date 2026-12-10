import * as THREE from 'three';

import { TimeOfDay } from './types';

// The light of three hours of a Shire day. Golden hour is the one from the films: the low warm
// sun over Hobbiton, long shadows, haze in the valley. Midday is clear and green. Night has a
// moon, stars, lanterns in the Party Tree and fireflies in the garden.

export type Palette = {
  sunDir: THREE.Vector3;
  sun: THREE.Color;
  sunIntensity: number;
  sky: THREE.Color;
  zenith: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  hemi: number;
  fog: THREE.Color;
  fogNear: number;
  fogFar: number;
  night: number;
  clouds: number;
  /** what comes through the study window */
  windowLight: THREE.Color;
  windowIntensity: number;
};

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
const c = (hex: string) => new THREE.Color(hex);

export const PALETTES: Record<TimeOfDay, Palette> = {
  golden: {
    sunDir: v(-0.7, 0.28, 0.55), sun: c('#ffd59a'), sunIntensity: 3.2,
    sky: c('#9fb8d8'), zenith: c('#1f4a8e'), horizon: c('#e8a85c'), ground: c('#4a5a2a'), hemi: 1.3,
    fog: c('#d4b088'), fogNear: 30, fogFar: 170, night: 0, clouds: 0.5,
    windowLight: c('#ffd08a'), windowIntensity: 2.6,
  },
  day: {
    sunDir: v(-0.45, 0.8, 0.3), sun: c('#fff5e0'), sunIntensity: 3.4,
    sky: c('#a8c8ee'), zenith: c('#2256b8'), horizon: c('#c8dcf0'), ground: c('#58702e'), hemi: 1.1,
    fog: c('#c9dcef'), fogNear: 50, fogFar: 240, night: 0, clouds: 0.8,
    windowLight: c('#fff0d0'), windowIntensity: 3.0,
  },
  night: {
    sunDir: v(0.4, 0.55, -0.5), sun: c('#9ab0e0'), sunIntensity: 1.5,
    sky: c('#2a3658'), zenith: c('#04070f'), horizon: c('#1c2440'), ground: c('#14221a'), hemi: 0.75,
    fog: c('#182238'), fogNear: 25, fogFar: 150, night: 1, clouds: 0.25,
    windowLight: c('#8aa0d0'), windowIntensity: 0.5,
  },
};
