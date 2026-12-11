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
import { groundAt } from './world/garden/terrain';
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
if (!document.createElement('canvas').getContext('webgl2')) {
  document.getElementById('lede')!.textContent = 'This browser cannot draw the hole: it has no WebGL. A current Chrome, Firefox or Safari will.';
  document.getElementById('go')!.setAttribute('disabled', '');
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 1.5));
// a software renderer (a virtual machine, the test browser) gets the phone's lighter scene
const gl = renderer.getContext();
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
const gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
const lite = small || /swiftshader|llvmpipe|software/i.test(gpu);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
const titleCamera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

// a gentle bloom on desktop: the fire, the candles, the lanterns and the sun catch it
const composer = lite ? null : new EffectComposer(renderer);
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

// ---------------------------------------------------------------- the view through the door
// The hole and the garden share one frame: the round door is at the origin of both, so while
// it swings the other world is drawn from the player's own camera into a texture, and the
// doorway shows that texture where it falls on the screen. What you see through the door is
// the other side, with everything in it.
const portalTarget = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
const portalMat = new THREE.ShaderMaterial({
  uniforms: { tex: { value: portalTarget.texture }, res: { value: new THREE.Vector2(2, 2) } },
  vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: [
    'uniform sampler2D tex; uniform vec2 res;',
    'void main() {',
    '  gl_FragColor = texture2D(tex, gl_FragCoord.xy / res);',
    '  #include <tonemapping_fragment>',
    '  #include <colorspace_fragment>',
    '}',
  ].join('\n'),
  side: THREE.DoubleSide,
});
let frames = 0;
/** the other world is drawn at half size; the door and the windows are small on the screen */
const portalScale = 0.5;
let portalOn = false;
// on desktop the windows are live too: the same drawing of the garden serves every pane at once
const liveWindows = !lite;
const fwd = new THREE.Vector3();
/** whether a window could be in view: in a front room, facing the garden side */
const windowsInView = () => {
  if (!liveWindows || room !== 'den' || camera.position.z < -5.2) return false;
  camera.getWorldDirection(fwd);
  return fwd.z > -0.45;
};
const drawPortal = (other: World, dt: number) => {
  const hide = other.seenThroughHide ?? [];
  hide.forEach((o) => { o.visible = false; });
  other.seenThrough?.(true);
  other.update(dt, time, camera);
  // the other world's shadows are refreshed every third frame; the view through a window can take it
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = frames % 3 === 0;
  renderer.setRenderTarget(portalTarget);
  renderer.render(other.scene, camera);
  renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = true;
  other.seenThrough?.(false);
  hide.forEach((o) => { o.visible = true; });
};

const resize = () => {
  renderer.setSize(innerWidth, innerHeight, false);
  composer?.setSize(innerWidth, innerHeight);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  (portalMat.uniforms.res.value as THREE.Vector2).copy(size);
  portalTarget.setSize(Math.round(size.x * portalScale), Math.round(size.y * portalScale));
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
if (matchMedia('(pointer: coarse)').matches) {
  player.touch = true;
  document.body.classList.add('touching');
}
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
const den = new Den({ door: () => goThrough('garden'), sit: () => sit('desk'), say }, lite);
const garden = new Garden({ door: () => goThrough('den'), sit: () => sit('bench'), say }, lite ? 0.45 : 1);
const worlds: Record<Room, World> = { den, garden };
for (const w of Object.values(worlds)) if (w.doorView) w.doorView.material = portalMat;
if (liveWindows) den.windowViews.forEach((v) => { v.material = portalMat; });
garden.onFirework = () => audio.boom();
garden.onDragon = () => audio.roar();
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
  bloom.threshold = r === 'den' ? 1.6 : 1.0;
  bloom.strength = r === 'den' ? 0.18 : 0.25;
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
  // both doors swing, so the other side shows through the one you are at
  worlds[room].openDoor?.();
  worlds[to].openDoor?.();
  portalOn = true;
  setTimeout(() => fade.classList.add('on'), 700);
  setTimeout(() => {
    worlds[room].shutDoor?.();
    worlds[to].shutDoor?.();
    portalOn = false;
    enter(to);
    hud.setLook(null);
    setTimeout(() => {
      fade.classList.remove('on');
      busy = false;
      if (to === 'garden') say(settings.light === 'night' ? 'The Hill at night. Fireflies over the beds, lanterns in the Party Tree.' : 'The garden. Sit on the bench, or follow the path down to the gate.');
      else say('Home again. The parlour is on the left, the oak hall goes on into the Hill, and the study is at the far end of the west hall.');
    }, 650);
  }, 1350);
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
    say(player.touch ? 'Tap for a smoke ring. "Stand" gets you up.' : 'E blows a smoke ring. Esc stands you up.', 5000);
    document.getElementById('act')!.textContent = 'puff';
    (document.getElementById('act') as HTMLButtonElement).disabled = false;
    document.getElementById('get-up')!.hidden = false;
  }
};

const stand = () => {
  if (!seatedOn) return;
  seatedOn = null;
  reader.hide();
  document.getElementById('get-up')!.hidden = true;
  player.stand();
  if (!player.touch) player.lock();
};

reader.onClose = stand;
reader.onTurn = () => audio.page();

// the film's way in: a place and a date over the first view
const caption = () => {
  const el = document.getElementById('intro')!;
  el.hidden = false;
  el.classList.remove('gone');
  setTimeout(() => el.classList.add('gone'), 4200);
  setTimeout(() => (el.hidden = true), 6500);
};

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
    if (player.touch) document.getElementById('look-act')!.hidden = true;
    audio.chord();
    caption();
    if (settings.start === 'den') say('The parlour is through the round doorway on the left. Mind the chandelier.', 4500);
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
document.getElementById('get-up')!.addEventListener('pointerdown', (e) => { e.preventDefault(); stand(); });
player.onTap = use;
player.onLock = (locked) => hud.setAway(playing && !menuOpen && !locked && !player.touch && !seatedOn);
addEventListener('pointerdown', () => audio.start(), { once: true });
addEventListener('keydown', () => audio.start(), { once: true });

// ---------------------------------------------------------------- the loop

audio.setMuted(!settings.sound);
hud.setMuted(!settings.sound);
applyLight(settings.light);
syncMenu();
titleCamera.position.set(-2.4, 1.5, 9.5);
hud.setLook(null);

const timer = new THREE.Timer();
let time = 0;
let frozen = false;
const frame = () => {
  requestAnimationFrame(frame);
  timer.update();
  frames++;
  const dt = frozen ? 0 : Math.min(0.05, timer.getDelta());
  time += dt;
  const world = worlds[room];
  if (!playing) {
    // the title view: the door from the path, drifting a little
    // a slow push up the path toward the door
    // from the lane below the gate, a hobbit's eye above the ground, looking up the steps at the door
    // the menu card sits on the right, so the door and the steps are framed to the left of it
    const tx = -2.2 + Math.sin(time * 0.08) * 0.5, tz = 10.4 - Math.sin(time * 0.05) * 0.9;
    titleCamera.position.set(tx, groundAt(tx, tz) + 1.5 + Math.sin(time * 0.1) * 0.05, tz);
    titleCamera.lookAt(1.8, 0.9, -0.3);
    garden.update(dt, time, titleCamera);
    garden.updateExtra(dt, time);
    draw(garden.scene, titleCamera);
    return;
  }
  if (!menuOpen) player.update(dt, world);
  // a touch wider when you hurry
  const wantFov = player.hurrying ? 76 : 70;
  if (Math.abs(camera.fov - wantFov) > 0.05) {
    camera.fov += (wantFov - camera.fov) * (1 - Math.exp(-6 * dt));
    camera.updateProjectionMatrix();
  }
  world.update(dt, time, camera);
  if (room === 'garden') garden.updateExtra(dt, time);
  if (!seatedOn && !menuOpen) hud.setLook(interact.update(camera));
  if (portalOn || (windowsInView() && frames % 2 === 0)) drawPortal(worlds[room === 'den' ? 'garden' : 'den'], dt * (portalOn ? 1 : 2));
  draw(world.scene, camera);
};
frame();

// a hook for the tests and the demo recorder: place the player, change the light, sit, stand
const hook = {
  get freeze() { return frozen; },
  set freeze(v: boolean) { frozen = v; },
  player, enter, sit, stand, applyLight, closeMenu, openMenu, camera, interact, renderer,
  useDoor() { goThrough(room === 'den' ? 'garden' : 'den'); },
  /** holds both doors open with the other side showing through, or shuts them, without going through */
  /** the current world, for the walkability check in scripts/walk.mjs */
  get world() { return worlds[room]; },
  doorAjar(open: boolean) {
    for (const w of Object.values(worlds)) (open ? w.openDoor : w.shutDoor)?.call(w);
    portalOn = open;
  },
  get room() { return room; },
  get frames() { return frames; },
  get seated() { return seatedOn; },
  look(yaw: number, pitch: number) { player.yaw = yaw; player.pitch = pitch; },
  teleport(x: number, z: number, yaw: number, pitch = 0) { player.place(new THREE.Vector3(x, 0, z), yaw); player.pitch = pitch; },
};
(window as unknown as { bagEnd: unknown }).bagEnd = hook;
