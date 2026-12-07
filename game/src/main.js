// Golden Hour Derby — main.js
// One job: boot the game — size the canvas, run the loop, wire keyboard and
// mouse into the match, and expose the hooks the maker's screenshot script
// uses to stage the goal and full-time panels.

import { VIEW } from './config.js';
import { Match } from './match.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const match = new Match();
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
if (demo === 'play' || demo === 'goal' || demo === 'fulltime') {
  match.applyDemo(demo);
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

function announce() {
  const s = match.snapshot();
  const mm = String(Math.floor(s.clockSeconds / 60)).padStart(2, '0');
  const ss = String(Math.floor(s.clockSeconds % 60)).padStart(2, '0');
  status.textContent =
    `Golden Hour Derby, ${s.phase}. Foxes ${s.score.home}, Gulls ${s.score.away}, clock ${mm}:${ss}.`;
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  match.handleKeyDown(e.code, performance.now());
  announce();
});
window.addEventListener('keyup', (e) => match.handleKeyUp(e.code));
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * VIEW.width;
  const my = ((e.clientY - rect.top) / rect.height) * VIEW.height;
  match.handleClick(mx, my, performance.now());
  announce();
});
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Fixed-step loop: the match advances in 1/60 s slices so replays and
// screenshots see the same physics whatever the display does.
let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(100, now - last);
  last = now;
  acc += elapsed;
  while (acc >= 1000 / 60) {
    match.update(1 / 60, now);
    acc -= 1000 / 60;
  }
  render(ctx, match.snapshot(), now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for the maker's own screenshot staging (not part of play):
// window.__derby exposes the live match so a script can put it in the goal
// or full-time state and read the score back.
window.__derby = {
  match,
  phase: () => match.phase,
  score: () => ({ ...match.score }),
  clock: () => match.clockSeconds,
};
