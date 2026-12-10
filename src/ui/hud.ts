import { Interactable } from '../world/types';

// The thin layer over the view: where you are, what you are looking at, a word now and then.

const MUTE_SVG = {
  on: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  off: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>',
};
const SHARE_SVG = '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';

export class Hud {
  private root = document.getElementById('hud')!;
  private place = document.getElementById('place')!;
  private look = document.getElementById('look')!;
  private lookName = document.getElementById('look-name')!;
  private lookLine = document.getElementById('look-line')!;
  private lookAct = document.getElementById('look-act')!;
  private toast = document.getElementById('toast')!;
  private toastTimer = 0;
  private muteBtn = document.getElementById('mute')!;
  private act = document.getElementById('act') as HTMLButtonElement;
  private away = document.getElementById('away')!;
  private shown: Interactable | null = null;

  constructor() {
    document.getElementById('share')!.innerHTML = SHARE_SVG;
    document.getElementById('share')!.addEventListener('click', () => this.share());
  }

  show(): void { this.root.hidden = false; }
  hide(): void { this.root.hidden = true; }

  setPlace(name: string): void { this.place.textContent = name; }

  setMuted(muted: boolean): void {
    this.muteBtn.innerHTML = muted ? MUTE_SVG.off : MUTE_SVG.on;
    this.muteBtn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  }

  setAway(away: boolean): void { this.away.hidden = !away; }

  setTouch(touch: boolean): void {
    document.getElementById('touch')!.hidden = !touch;
    document.getElementById('crosshair')!.hidden = !touch && false;
  }

  /** Shows the line about what is in the middle of the view. */
  setLook(item: Interactable | null): void {
    if (item === this.shown && item?.line instanceof Function === false) return;
    this.shown = item;
    if (!item) {
      this.look.hidden = true;
      this.act.disabled = true;
      return;
    }
    this.look.hidden = false;
    this.lookName.textContent = item.name;
    this.lookLine.textContent = typeof item.line === 'function' ? item.line() : item.line;
    this.lookAct.textContent = item.act ? `E · ${item.act}` : '';
    this.act.textContent = item.act ?? 'use';
    this.act.disabled = !item.onUse;
  }

  say(text: string, ms = 3200): void {
    this.toast.textContent = text;
    this.toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast.hidden = true), ms);
  }

  private async share(): Promise<void> {
    const data = { title: 'Bag End', text: 'A hobbit-hole you can walk through, for the Fellowship’s 25th anniversary.', url: location.href.split('#')[0] };
    if (navigator.share) {
      try { await navigator.share(data); } catch {}
      return;
    }
    try {
      await navigator.clipboard.writeText(data.url);
      this.say('Link copied.');
    } catch {
      this.say(data.url, 6000);
    }
  }
}
