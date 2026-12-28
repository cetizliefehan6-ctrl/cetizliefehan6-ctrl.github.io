// The opening film, shot with the game's own cars, motorcycles, roads and physics: starts, black smoke, wheelies, drifts, bends by the sea, Cappadocia and İstanbul, and at the end all forty-seven on the airfield. It runs from the first second, while the world loads, and stays behind the main menu.
// The picture element is in index.html, so that it starts before any of the game's code. If it cannot be shown, the menu falls back to the live view of the player's car.
import { G } from './materials.js';

export class Intro {
  constructor(game) { this.g = game; this.v = document.querySelector('#film'); this.on = !!this.v; this.want = true; if (this.v) { this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.touch = () => { if (this.want) this.play(); }; addEventListener('pointerdown', this.touch, { passive: true }); addEventListener('keydown', this.touch); document.addEventListener('visibilitychange', () => { if (!document.hidden && this.want) this.play(); }); } }
  // True while the film covers the whole picture, so that nothing has to be drawn under it.
  get cover() { return this.want && this.up && !this.fail; }
  // There is a picture: moving, or at least the first one.
  get up() { return document.documentElement.classList.contains('film'); }
  get fail() { return !this.v || this.v.dataset.bad === '1'; }
  play() { const v = this.v; if (!v || this.calm || !v.paused) return; v.play()?.catch?.(() => { /* power saving on a phone: the first picture stays, and the next touch starts it */ }); }
  // Called every frame with the state of the game: the film belongs to the menu.
  follow(state) { const w = state === 'loading' || state === 'menu' || state === 'exit' || state === 'lost'; if (w === this.want || !this.v) return; this.want = w; clearTimeout(this.t); if (w) { this.v.hidden = false; void this.v.offsetWidth; this.v.classList.remove('off'); this.play(); } else { this.v.classList.add('off'); this.t = setTimeout(() => { this.v.pause(); this.v.hidden = true; }, 650); } }
  // Under the film the live view is only drawn now and then, which keeps the game ready to start and the device cool.
  skip(frame) { return this.cover && frame % 30 !== 0 && G.uTime.value > 1; }
}
