import { PAPERS } from '../writings';

// The papers on the desk, one page at a time, over the view of the desk itself.

export class Reader {
  private root = document.getElementById('reader')!;
  private page = document.getElementById('page')!;
  private no = document.getElementById('page-no')!;
  private prev = document.getElementById('prev') as HTMLButtonElement;
  private next = document.getElementById('next') as HTMLButtonElement;
  private index = 0;
  open = false;
  onTurn: (() => void) | null = null;
  onClose: (() => void) | null = null;

  constructor() {
    this.prev.addEventListener('click', () => this.turn(-1));
    this.next.addEventListener('click', () => this.turn(1));
    document.getElementById('stand')!.addEventListener('click', () => this.onClose?.());
    this.page.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.classList.contains('answer')) t.classList.toggle('shown');
    });
    // a swipe turns the page on a phone
    let startX = 0, startY = 0, swiping = false;
    this.page.addEventListener('pointerdown', (e) => {
      startX = e.clientX; startY = e.clientY; swiping = e.pointerType === 'touch';
    });
    this.page.addEventListener('pointerup', (e) => {
      if (!swiping) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) this.turn(dx < 0 ? 1 : -1);
    });
    try {
      const saved = Number(localStorage.getItem('bag-end.page'));
      if (saved >= 0 && saved < PAPERS.length) this.index = saved;
    } catch {}
  }

  show(): void {
    this.open = true;
    this.root.hidden = false;
    this.render();
  }

  hide(): void {
    this.open = false;
    this.root.hidden = true;
  }

  turn(dir: number): void {
    const i = this.index + dir;
    if (i < 0 || i >= PAPERS.length) return;
    this.index = i;
    this.render();
    this.onTurn?.();
    try { localStorage.setItem('bag-end.page', String(i)); } catch {}
  }

  private render(): void {
    const paper = PAPERS[this.index];
    this.page.innerHTML = paper.html;
    this.page.scrollTop = 0;
    this.no.textContent = `${this.index + 1} of ${PAPERS.length} · ${paper.title}`;
    this.prev.disabled = this.index === 0;
    this.next.disabled = this.index === PAPERS.length - 1;
  }
}
