import * as THREE from 'three';

import { Collider, Seat, resolve } from './world/types';

// A hobbit's-eye view. On a desktop the mouse is locked and WASD walks; on a phone a thumb on the
// left stick walks and a drag anywhere else looks round. Sitting hands the camera to a seat and
// glides it there; standing glides it back.

const EYE = 1.12;
const RADIUS = 0.32;
const WALK = 2.1;
const HURRY = 3.6;

export type Move = { floorAt(x: number, z: number): number; clamp(p: THREE.Vector3): void; colliders: Collider[] };

export class Player {
  readonly position = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  /** true while the camera belongs to a seat */
  seated: Seat | null = null;
  locked = false;
  /** the page handles these */
  readonly keys = new Set<string>();
  stick = new THREE.Vector2();
  /** speed scale for the room: hobbit-holes are for strolling */
  pace = 1;
  private bob = 0;
  private velocity = new THREE.Vector3();
  private lookDrag: { id: number; x: number; y: number } | null = null;
  private from = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
  private glide = 1;
  private seatEye = new THREE.Vector3();
  private seatYaw = 0;
  private seatPitch = 0;
  private standTo: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;

  constructor(private camera: THREE.PerspectiveCamera, private canvas: HTMLCanvasElement) {
    this.bindMouse();
    this.bindTouch();
  }

  place(position: THREE.Vector3, yaw: number): void {
    this.position.copy(position);
    this.yaw = yaw;
    this.pitch = 0;
    this.velocity.set(0, 0, 0);
    this.seated = null;
    this.standTo = null;
    this.glide = 1;
  }

  /** Looks round by a mouse or finger movement, in pixels. */
  look(dx: number, dy: number, scale = 0.0022): void {
    if (this.seated) return;
    this.yaw -= dx * scale;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * scale, -1.35, 1.35);
  }

  sit(seat: Seat): void {
    if (this.seated) return;
    this.from.pos.copy(this.position);
    this.from.yaw = this.yaw;
    this.from.pitch = this.pitch;
    this.seated = seat;
    this.seatEye.copy(seat.eye);
    const d = seat.look.clone().sub(seat.eye);
    this.seatYaw = Math.atan2(-d.x, -d.z);
    this.seatPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    this.glide = 0;
  }

  stand(): void {
    if (!this.seated) return;
    this.seated = null;
    this.standTo = { pos: this.from.pos.clone(), yaw: this.from.yaw, pitch: this.from.pitch };
    this.glide = 0;
  }

  /** The direction the body faces on the ground. */
  forward(): THREE.Vector3 {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  update(dt: number, move: Move): void {
    const eyeNow = this.camera.position;
    if (this.seated) {
      this.glide = Math.min(1, this.glide + dt * 1.6);
      const k = this.ease(this.glide);
      const fromEye = this.from.pos.clone().setY(move.floorAt(this.from.pos.x, this.from.pos.z) + EYE);
      eyeNow.lerpVectors(fromEye, this.seatEye, k);
      const yaw = this.lerpAngle(this.from.yaw, this.seatYaw, k);
      const pitch = THREE.MathUtils.lerp(this.from.pitch, this.seatPitch, k);
      this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
      return;
    }
    if (this.standTo) {
      this.glide = Math.min(1, this.glide + dt * 1.8);
      const k = this.ease(this.glide);
      const to = this.standTo.pos.clone().setY(move.floorAt(this.standTo.pos.x, this.standTo.pos.z) + EYE);
      eyeNow.lerpVectors(this.seatEye, to, k);
      this.camera.rotation.set(THREE.MathUtils.lerp(this.seatPitch, this.standTo.pitch, k), this.lerpAngle(this.seatYaw, this.standTo.yaw, k), 0, 'YXZ');
      if (this.glide >= 1) {
        this.position.copy(this.standTo.pos);
        this.yaw = this.standTo.yaw;
        this.pitch = this.standTo.pitch;
        this.standTo = null;
      }
      return;
    }

    // walking
    const input = new THREE.Vector2(this.stick.x, this.stick.y);
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) input.y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) input.y -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) input.x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) input.x += 1;
    if (input.lengthSq() > 1) input.normalize();
    const hurry = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.hurrying = hurry && input.lengthSq() > 0;
    const speed = (hurry ? HURRY : WALK) * this.pace;
    const fwd = this.forward();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const want = fwd.multiplyScalar(input.y * speed).addScaledVector(right, input.x * speed);
    // ease in and out so a step feels like a step, not a slide
    const rate = want.lengthSq() > 0 ? 12 : 16;
    this.velocity.lerp(want, 1 - Math.exp(-rate * dt));
    this.position.addScaledVector(this.velocity, dt);
    resolve(this.position, RADIUS, move.colliders);
    move.clamp(this.position);

    const moving = this.velocity.length();
    this.bob += dt * moving * 4.2;
    const bobY = Math.sin(this.bob) * 0.018 * Math.min(1, moving / WALK);
    const floor = move.floorAt(this.position.x, this.position.z);
    this.position.y = THREE.MathUtils.lerp(this.position.y || floor, floor, 1 - Math.exp(-14 * dt));
    eyeNow.set(this.position.x, this.position.y + EYE + bobY, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private ease(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  private lerpAngle(a: number, b: number, k: number): number {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * k;
  }

  private bindMouse(): void {
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      this.onLock?.(this.locked);
    });
    this.canvas.addEventListener('mousemove', (e) => {
      if (this.locked) this.look(e.movementX, e.movementY);
    });
  }

  /** Asks for the mouse; the browser only allows it from a click. */
  lock(): void {
    if (this.locked || this.touch) return;
    try {
      (this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {});
    } catch {}
  }

  unlock(): void {
    if (this.locked) document.exitPointerLock();
  }

  onLock: ((locked: boolean) => void) | null = null;
  /** true once a finger has touched the page */
  touch = false;
  /** holding shift and moving */
  hurrying = false;

  private bindTouch(): void {
    const stick = document.getElementById('stick')!;
    const knob = document.getElementById('knob')!;
    let stickId: number | null = null;
    const centre = new THREE.Vector2();
    const R = 60;
    stick.addEventListener('pointerdown', (e) => {
      if (stickId !== null) return;
      stickId = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      const r = stick.getBoundingClientRect();
      centre.set(r.left + r.width / 2, r.top + r.height / 2);
      e.preventDefault();
    });
    const moveStick = (e: PointerEvent) => {
      if (e.pointerId !== stickId) return;
      const d = new THREE.Vector2(e.clientX - centre.x, e.clientY - centre.y);
      if (d.length() > R) d.setLength(R);
      knob.style.transform = `translate(${d.x}px, ${d.y}px)`;
      this.stick.set(d.x / R, -d.y / R);
    };
    const endStick = (e: PointerEvent) => {
      if (e.pointerId !== stickId) return;
      stickId = null;
      knob.style.transform = '';
      this.stick.set(0, 0);
    };
    stick.addEventListener('pointermove', moveStick);
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      this.touch = true;
      document.body.classList.add('touching');
      if (this.lookDrag) return;
      this.lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.lookDrag || e.pointerId !== this.lookDrag.id) return;
      this.look(e.clientX - this.lookDrag.x, e.clientY - this.lookDrag.y, 0.0045);
      this.lookDrag.x = e.clientX;
      this.lookDrag.y = e.clientY;
    });
    const endLook = (e: PointerEvent) => {
      if (this.lookDrag && e.pointerId === this.lookDrag.id) this.lookDrag = null;
    };
    this.canvas.addEventListener('pointerup', endLook);
    this.canvas.addEventListener('pointercancel', endLook);
  }
}
