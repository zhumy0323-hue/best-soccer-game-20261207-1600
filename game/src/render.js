// Golden Hour Derby — render.js
// One job: everything the eye sees — the sunset pitch, the crowd, the
// players and the ball, the scoreboard and clock, and the match banners.
// It never changes game state; it only paints what match.js hands it.

import { CROWD_PER_ROW, CROWD_ROWS, PITCH, TEAMS, VIEW } from './config.js';

const TAU = Math.PI * 2;

/** Deterministic crowd: the same faces in the same seats every frame. */
function crowdSeed(row, i) {
  const n = Math.sin(row * 127.1 + i * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  // Mown stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379144';
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  // Sunset glow along the top touchline.
  const glow = ctx.createLinearGradient(0, y - 40, 0, y + 120);
  glow.addColorStop(0, 'rgba(255, 170, 60, 0.28)');
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y - 40, w, 160);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, TAU);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - 150;
    ctx.strokeRect(bx, y + h / 2 - 105, 150, 210);
    const sx = side === 0 ? x : x + w - 62;
    ctx.strokeRect(sx, y + h / 2 - 62, 62, 124);
    ctx.beginPath();
    ctx.arc(side === 0 ? x + 108 : x + w - 108, y + h / 2, 3, 0, TAU);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [x, y, 0], [x + w, y, Math.PI / 2],
    [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x, y, width: w, height: h, goalDepth, goalHeight } = PITCH;
  const top = y + h / 2 - goalHeight / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - goalDepth : x + w;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(gx, top, goalDepth, goalHeight);
    // Net mesh.
    ctx.strokeStyle = 'rgba(40, 60, 90, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, top + (goalHeight / 6) * i);
      ctx.lineTo(gx + goalDepth, top + (goalHeight / 6) * i);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (goalDepth / 4) * i, top);
      ctx.lineTo(gx + (goalDepth / 4) * i, top + goalHeight);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(side === 0 ? x - 4 : x + w, top - 3, 4, goalHeight + 6);
  }
}

function drawCrowd(ctx, excitement) {
  const rows = [
    { y: 34, scale: 1 }, { y: 62, scale: 1.08 }, { y: 90, scale: 1.16 },
  ];
  const palette = ['#ffd23e', '#ff7a1a', '#12b5a5', '#f472b6', '#e8fffb', '#a78bfa'];
  for (let r = 0; r < CROWD_ROWS; r++) {
    for (let i = 0; i < CROWD_PER_ROW; i++) {
      const s = crowdSeed(r, i);
      const cx = 70 + (i / (CROWD_PER_ROW - 1)) * 1140 + (s - 0.5) * 8;
      const jump = excitement > 0 ? Math.abs(Math.sin(s * 40 + performance.now() / 90)) * excitement * 14 : 0;
      const cy = rows[r].y - jump;
      ctx.fillStyle = palette[Math.floor(s * palette.length)];
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5 * rows[r].scale, 0, TAU);
      ctx.fill();
      // Little arms up when the crowd is roaring.
      if (excitement > 0.4) {
        ctx.strokeStyle = palette[Math.floor(s * palette.length)];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy + 2);
        ctx.lineTo(cx - 8, cy - 8);
        ctx.moveTo(cx + 5, cy + 2);
        ctx.lineTo(cx + 8, cy - 8);
        ctx.stroke();
      }
    }
    // A second stand along the bottom edge, smaller.
    for (let i = 0; i < CROWD_PER_ROW; i++) {
      const s = crowdSeed(r + 9, i);
      const cx = 70 + (i / (CROWD_PER_ROW - 1)) * 1140 + (s - 0.5) * 8;
      const cy = 700 - r * 10;
      ctx.fillStyle = palette[Math.floor(s * palette.length)];
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, TAU);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, player, controlled, now) {
  const team = TEAMS[player.home ? 'home' : 'away'];
  const bob = Math.hypot(player.vx, player.vy) > 30
    ? Math.sin(now / 90 + player.slot * 2) * 1.5
    : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 13, 14, 5, 0, 0, TAU);
  ctx.fill();
  // Controlled-player ring.
  if (controlled) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 7, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - player.radius - 16);
    ctx.lineTo(player.x - 6, player.y - player.radius - 26);
    ctx.lineTo(player.x + 6, player.y - player.radius - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle with trim ring and number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, player.radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, player.radius - 1.5, 0, TAU);
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob - 4, 6.5, 0, TAU);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + bob + 7);
  // Stamina bar under the controlled player.
  if (controlled && player.stamina < 99) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, player.x - 18, player.y + 22, 36, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = player.stamina > 30 ? '#7CFC9A' : '#ffb020';
    roundRect(ctx, player.x - 17, player.y + 23, 34 * (player.stamina / 100), 3, 1.5);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.55;
  const scale = 1 + ball.z / 260;
  // Shadow stays on the ground, shrinking as the ball rises.
  const shadowR = Math.max(4, 9 - ball.z / 22);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, shadowR + 2, shadowR * 0.45, 0, 0, TAU);
  ctx.fill();
  // Speed trail.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - lift - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x - lift * 0, ball.y - lift);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, ball.radius * scale, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, ball.radius * scale, 0, TAU);
  ctx.stroke();
  // Pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, 3.2 * scale, 0, TAU);
  ctx.fill();
  for (const a of [0.4, 2.2, 4.0]) {
    ctx.beginPath();
    ctx.arc(
      ball.x + Math.cos(a) * 6 * scale,
      ball.y - lift + Math.sin(a) * 6 * scale,
      1.8 * scale, 0, TAU,
    );
    ctx.fill();
  }
}

function drawScoreboard(ctx, state) {
  const home = TEAMS.home;
  const away = TEAMS.away;
  const t = state.clockSeconds;
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
  roundRect(ctx, 440, 8, 400, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, 440, 8, 400, 52, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = home.kit;
  ctx.fillText(`${home.short} ${state.score.home}`, 508, 30);
  ctx.fillStyle = away.kit;
  ctx.fillText(`${state.score.away} ${away.short}`, 772, 30);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${mm}:${ss}`, 640, 30);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('GOLDEN HOUR DERBY · 2:00 MATCH', 640, 52);
  ctx.restore();
}

function drawBanner(ctx, title, sub, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 28, 0.72)';
  ctx.fillRect(0, 250, VIEW.width, 150);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 250, VIEW.width, 5);
  ctx.fillRect(0, 395, VIEW.width, 5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 310);
  if (sub) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(sub, VIEW.width / 2, 362);
  }
  ctx.restore();
}

function drawMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 24, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GOLDEN HOUR DERBY', VIEW.width / 2, 210);
  ctx.fillStyle = '#fff';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Five-a-side street soccer at sunset — first to the final whistle wins.', VIEW.width / 2, 262);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Move  WASD / Arrows      Pass  X / Space      Shoot  Z / K      Sprint  Shift', VIEW.width / 2, 330);
  ctx.fillText('Switch player  Tab / C      Tackle  J      Mute  M      Restart  R', VIEW.width / 2, 362);
  ctx.fillStyle = '#ff7a1a';
  roundRect(ctx, 540, 410, 200, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('KICK OFF', VIEW.width / 2, 439);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('Ember Foxes (you, orange) vs Harbor Gulls (teal) · 2:00 · click or press Enter', VIEW.width / 2, 500);
  ctx.restore();
}

function drawFullTime(ctx, state) {
  const homeWon = state.score.home > state.score.away;
  const drawn = state.score.home === state.score.away;
  const title = drawn ? 'DRAW!' : homeWon ? 'FOXES WIN!' : 'GULLS WIN!';
  const accent = drawn ? '#ffd23e' : homeWon ? '#ff7a1a' : '#12b5a5';
  drawBanner(ctx, 'FULL TIME', `${TEAMS.home.short} ${state.score.home} – ${state.score.away} ${TEAMS.away.short}   ·   ${title}`, accent);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press R or click to play again', VIEW.width / 2, 440);
  ctx.restore();
}

/** Paint one frame. `state` is the whole match snapshot from match.js. */
export function render(ctx, state, now) {
  // Sunset sky behind the stands.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#2b1a4e');
  sky.addColorStop(0.45, '#c94b6d');
  sky.addColorStop(0.75, '#ff8c42');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Low sun.
  ctx.fillStyle = 'rgba(255, 214, 130, 0.9)';
  ctx.beginPath();
  ctx.arc(1080, 78, 34, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 130, 0.25)';
  ctx.beginPath();
  ctx.arc(1080, 78, 58, 0, TAU);
  ctx.fill();

  drawCrowd(ctx, state.excitement);
  drawPitch(ctx);
  drawGoals(ctx);

  const players = [...state.homePlayers, ...state.awayPlayers]
    .sort((a, b) => a.y - b.y);
  for (const p of players) {
    drawPlayer(ctx, p, p === state.controlled, now);
  }
  drawBall(ctx, state.ball);
  drawScoreboard(ctx, state);

  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'goal') {
    const scorer = state.lastGoal === 'home' ? TEAMS.home : TEAMS.away;
    drawBanner(ctx, 'GOAL!', `${scorer.name} score — ${state.score.home} : ${state.score.away}`, scorer.kit);
  }
  if (state.phase === 'kickoff') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(state.kickoffLabel, VIEW.width / 2, 200);
    ctx.restore();
  }
  if (state.phase === 'fulltime') drawFullTime(ctx, state);

  // Footer hint, always visible during play.
  if (state.phase === 'play' || state.phase === 'kickoff') {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('X pass · Z shoot · Shift sprint · Tab switch · M mute', 16, 706);
    ctx.textAlign = 'right';
    ctx.fillText('Golden Hour Derby — an original five-a-side game', 1264, 706);
    ctx.restore();
  }
}
