import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { Audio } from './audio';
import { Interact } from './interact';
import { Player } from './player';
import { Hud } from './ui/hud';
import { Reader } from './ui/reader';
import { Den } from './world/den/den';
import { Garden } from './world/garden/garden';
import { TimeOfDay, World } from './world/types';

// Bag End. The page opens on the garden path looking at the round door; from there you go in to
// the study or out into the garden, and the door takes you between the two.

type Room = 'den' | 'garden';
type Settings = { v: 1; start: Room; light: TimeOfDay; sound: boolean; room: Room | null };
const SAVE = 'bag-end.settings';
const DEFAULTS: Settings = { v: 1, start: 'den', light: 'golden', sound: true, room: null };

const load = (): Settings => {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE) ?? 'null');
    if (raw && raw.v === 1) return { ...DEFAULTS, ...raw };
  } catch {}
  return { ...DEFAULTS };
};
const settings = load();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(settings)); } catch {} };

// ---------------------------------------------------------------- the renderer

const canvas = document.getElementById('view') as HTMLCanvasElement;
const small = Math.min(innerWidth, innerHeight) < 600;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
const titleCamera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

// a gentle bloom on desktop: the fire, the candles, the lanterns and the sun catch it
const composer = small ? null : new EffectComposer(renderer);
const renderPass = new RenderPass(new THREE.Scene(), camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.25, 0.4, 1.0);
if (composer) {
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
const draw = (scene: THREE.Scene, cam: THREE.PerspectiveCamera) => {
  if (!composer) {
    renderer.render(scene, cam);
    return;
  }
  renderPass.scene = scene;
  renderPass.camera = cam;
  composer.render();
};

const resize = () => {
  renderer.setSize(innerWidth, innerHeight, false);
  composer?.setSize(innerWidth, innerHeight);
  camera.aspect = titleCamera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  titleCamera.updateProjectionMatrix();
};
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- the pieces

const hud = new Hud();
const reader = new Reader();
const audio = new Audio();
const player = new Player(camera, canvas);
const interact = new Interact();
const fade = document.createElement('div');
fade.className = 'fade';
document.body.appendChild(fade);

let room: Room = 'den';
let playing = false;
let menuOpen = true;
let seatedOn: 'desk' | 'bench' | null = null;
let busy = false;

const say = (t: string, ms?: number) => hud.say(t, ms);
const den = new Den({ door: () => goThrough('garden'), sit: () => sit('desk'), say });
const garden = new Garden({ door: () => goThrough('den'), sit: () => sit('bench'), say }, small ? 0.45 : 1);
const worlds: Record<Room, World> = { den, garden };
garden.onTreesPlanted = () => { if (room === 'garden') interact.setWorld(garden.scene, garden.interactables); };
// the trees come from a three-megabyte library, fetched once the page is up
setTimeout(() => garden.plantTrees().catch((e) => console.warn('no trees', e)), 400);

const applyLight = (t: TimeOfDay) => {
  den.setLight(t);
  garden.setLight(t);
  audio.setPlace(playing ? room : 'none', t === 'night');
};

const enter = (r: Room) => {
  room = r;
  const w = worlds[r];
  player.place(w.spawn.position, w.spawn.yaw);
  player.pace = r === 'den' ? 0.85 : 1.2;
  interact.setWorld(w.scene, w.interactables);
  hud.setPlace(w.place);
  audio.setPlace(r, settings.light === 'night');
  settings.room = r;
  save();
};

const goThrough = (to: Room) => {
  if (busy) return;
  busy = true;
  audio.door();
  fade.classList.add('on');
  setTimeout(() => {
    enter(to);
    hud.setLook(null);
    setTimeout(() => {
      fade.classList.remove('on');
      busy = false;
      if (to === 'garden') say(settings.light === 'night' ? 'The Hill at night. Fireflies over the beds, lanterns in the Party Tree.' : 'The garden. Sit on the bench, or follow the path down to the gate.');
      else say('Home again. The study is through the hall, past the low beam.');
    }, 650);
  }, 650);
};

const sit = (where: 'desk' | 'bench') => {
  if (seatedOn) return;
  seatedOn = where;
  hud.setLook(null);
  if (where === 'desk') {
    player.sit(den.deskSeat);
    setTimeout(() => { if (seatedOn === 'desk') { reader.show(); audio.page(); } }, 700);
  } else {
    player.sit(garden.benchSeat);
    say(player.touch ? 'Tap "puff" for a smoke ring. Tap the menu button to stand up.' : 'E blows a smoke ring. Esc stands you up.', 5000);
    document.getElementById('act')!.textContent = 'puff';
    (document.getElementById('act') as HTMLButtonElement).disabled = false;
  }
};

const stand = () => {
  if (!seatedOn) return;
  seatedOn = null;
  reader.hide();
  player.stand();
  if (!player.touch) player.lock();
};

reader.onClose = stand;
reader.onTurn = () => audio.page();

// ---------------------------------------------------------------- the menu

const veil = document.getElementById('veil')!;
const go = document.getElementById('go') as HTMLButtonElement;
const seg = (attr: string, value: string) => {
  document.querySelectorAll<HTMLButtonElement>(`[data-${attr}]`).forEach((b) => b.classList.toggle('on', b.dataset[attr] === value));
};
const syncMenu = () => {
  seg('start', settings.start);
  seg('light', settings.light);
  seg('sound', settings.sound ? 'on' : 'off');
  go.textContent = playing ? 'Back to it' : settings.start === 'den' ? 'Go in' : 'Into the garden';
  document.getElementById('how')!.hidden = false;
};
document.querySelectorAll<HTMLButtonElement>('[data-start]').forEach((b) => b.addEventListener('click', () => {
  settings.start = b.dataset.start as Room;
  save();
  syncMenu();
}));
document.querySelectorAll<HTMLButtonElement>('[data-light]').forEach((b) => b.addEventListener('click', () => {
  settings.light = b.dataset.light as TimeOfDay;
  save();
  applyLight(settings.light);
  syncMenu();
}));
document.querySelectorAll<HTMLButtonElement>('[data-sound]').forEach((b) => b.addEventListener('click', () => {
  settings.sound = b.dataset.sound === 'on';
  save();
  audio.setMuted(!settings.sound);
  hud.setMuted(!settings.sound);
  syncMenu();
}));
document.getElementById('reset')!.addEventListener('click', () => {
  try { localStorage.removeItem(SAVE); localStorage.removeItem('bag-end.page'); } catch {}
  location.reload();
});

const openMenu = () => {
  menuOpen = true;
  veil.hidden = false;
  veil.classList.toggle('opening', !playing);
  player.unlock();
  syncMenu();
};
const closeMenu = () => {
  menuOpen = false;
  veil.hidden = true;
  if (!playing) {
    playing = true;
    enter(settings.start);
    hud.show();
    hud.setTouch(player.touch);
    audio.chord();
    if (settings.start === 'den') say('Through the hall is the study. Mind the beam.', 4500);
  }
  if (!player.touch) player.lock();
};
go.addEventListener('click', () => { audio.start(); closeMenu(); });
document.getElementById('menu-btn')!.addEventListener('click', () => { if (seatedOn) stand(); openMenu(); });
document.getElementById('mute')!.addEventListener('click', () => toggleMute());
const toggleMute = () => {
  settings.sound = !settings.sound;
  save();
  audio.setMuted(!settings.sound);
  hud.setMuted(!settings.sound);
  syncMenu();
};

// ---------------------------------------------------------------- input

const use = () => {
  if (menuOpen || busy) return;
  if (seatedOn === 'bench') {
    garden.puff(camera);
    audio.puff();
    return;
  }
  if (seatedOn) return;
  interact.use();
};

addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  if (e.code === 'Tab') {
    e.preventDefault();
    if (menuOpen && playing) closeMenu();
    else if (!menuOpen) { if (seatedOn) stand(); openMenu(); }
    return;
  }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (menuOpen) {
    if (e.code === 'Enter' || e.code === 'Space') { audio.start(); closeMenu(); }
    return;
  }
  if (e.code === 'Escape' && seatedOn) { stand(); return; }
  if (reader.open) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') reader.turn(-1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') reader.turn(1);
    return;
  }
  if (e.code === 'KeyE' || e.code === 'Enter' || (e.code === 'Space' && seatedOn === 'bench')) { use(); return; }
  player.keys.add(e.code);
});
addEventListener('keyup', (e) => player.keys.delete(e.code));
addEventListener('blur', () => player.keys.clear());

canvas.addEventListener('pointerdown', (e) => {
  if (menuOpen) return;
  if (e.pointerType === 'touch') {
    if (!hud) return;
    hud.setTouch(true);
    return;
  }
  if (!player.locked && !seatedOn) {
    player.lock();
    return;
  }
  if (e.button === 0) use();
});
document.getElementById('act')!.addEventListener('pointerdown', (e) => { e.preventDefault(); use(); });
player.onLock = (locked) => hud.setAway(playing && !menuOpen && !locked && !player.touch && !seatedOn);
addEventListener('pointerdown', () => audio.start(), { once: true });
addEventListener('keydown', () => audio.start(), { once: true });

// ---------------------------------------------------------------- the loop

audio.setMuted(!settings.sound);
hud.setMuted(!settings.sound);
applyLight(settings.light);
syncMenu();
titleCamera.position.set(0.9, 1.7, 9.5);
hud.setLook(null);

const timer = new THREE.Timer();
let time = 0;
let frames = 0;
const frame = () => {
  requestAnimationFrame(frame);
  timer.update();
  frames++;
  const dt = Math.min(0.05, timer.getDelta());
  time += dt;
  const world = worlds[room];
  if (!playing) {
    // the title view: the door from the path, drifting a little
    titleCamera.position.set(0.9 + Math.sin(time * 0.15) * 0.4, 1.7 + Math.sin(time * 0.1) * 0.08, 9.5);
    titleCamera.lookAt(0, 1.1, -0.3);
    garden.update(dt, time, titleCamera);
    garden.updateExtra(dt, time);
    draw(garden.scene, titleCamera);
    return;
  }
  if (!menuOpen) player.update(dt, world);
  world.update(dt, time, camera);
  if (room === 'garden') garden.updateExtra(dt, time);
  if (!seatedOn && !menuOpen) hud.setLook(interact.update(camera));
  draw(world.scene, camera);
};
frame();

// a hook for the tests and the demo recorder: place the player, change the light, sit, stand
(window as unknown as { bagEnd: unknown }).bagEnd = {
  player, enter, sit, stand, applyLight, closeMenu, openMenu, camera, interact, renderer,
  get room() { return room; },
  get frames() { return frames; },
  get seated() { return seatedOn; },
  look(yaw: number, pitch: number) { player.yaw = yaw; player.pitch = pitch; },
  teleport(x: number, z: number, yaw: number, pitch = 0) { player.position.set(x, 0, z); player.yaw = yaw; player.pitch = pitch; },
};
