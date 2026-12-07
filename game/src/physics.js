// Golden Hour Derby — physics.js
// One job: how bodies move on the pitch — the ball, the players, and the
// tackles, passes and shots between them. No drawing, no sound, no input.

import { BALL, PITCH, PLAYER } from './config.js';

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

/** A body on the pitch: position, velocity and a radius. */
export function makeBody(x, y, radius) {
  return { x, y, vx: 0, vy: 0, radius };
}

/** Keep a player inside the pitch (goalkeepers may step into the goal mouth). */
export function clampPlayerToPitch(player, allowGoalMouth) {
  const pad = player.radius;
  const left = PITCH.x + pad;
  const right = PITCH.x + PITCH.width - pad;
  const top = PITCH.y + pad;
  const bottom = PITCH.y + PITCH.height - pad;
  player.x = clamp(player.x, left, right);
  player.y = clamp(player.y, top, bottom);
  if (!allowGoalMouth) return;
  // Goalkeepers are allowed a step into their own goal mouth.
  const goalTop = PITCH.centerY - PITCH.goalHeight / 2;
  const goalBottom = PITCH.centerY + PITCH.goalHeight / 2;
  if (player.y > goalTop && player.y < goalBottom) {
    if (player.home) player.x = clamp(player.x, PITCH.x - PITCH.goalDepth + pad, right);
    else player.x = clamp(player.x, left, PITCH.x + PITCH.width + PITCH.goalDepth - pad);
  }
}

/** Accelerate a player toward a direction, then apply friction. */
export function movePlayer(player, dx, dy, dt, sprinting) {
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    player.vx += (dx / len) * PLAYER.accel * dt;
    player.vy += (dy / len) * PLAYER.accel * dt;
  }
  const v = Math.hypot(player.vx, player.vy);
  if (v > speed) {
    player.vx = (player.vx / v) * speed;
    player.vy = (player.vy / v) * speed;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.vx *= PLAYER.friction;
  player.vy *= PLAYER.friction;
  clampPlayerToPitch(player, player.role === 'keeper');
}

/**
 * Step the ball one frame. Returns 'home-goal' | 'away-goal' | 'out' | null.
 * The ball bounces off the touchlines and the goal line everywhere except
 * inside a goal mouth, where it crosses the line and scores.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= BALL.friction;
  ball.vy *= BALL.friction;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Ball height (for shots that rise): gravity pulls it back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 1500 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const r = ball.radius;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const goalTop = PITCH.centerY - PITCH.goalHeight / 2;
  const goalBottom = PITCH.centerY + PITCH.goalHeight / 2;
  const inMouth = ball.y > goalTop + r && ball.y < goalBottom - r;

  if (ball.x - r < left) {
    if (inMouth) return 'away-goal'; // crossed the home goal line
    ball.x = left + r;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + r > right) {
    if (inMouth) return 'home-goal'; // crossed the away goal line
    ball.x = right - r;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - r < top) {
    ball.y = top + r;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + r > bottom) {
    ball.y = bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

/** Soft circle collision: push the ball away from a player it overlaps. */
export function collideBallWithPlayer(ball, player) {
  const d = distance(ball.x, ball.y, player.x, player.y);
  const min = ball.radius + player.radius;
  if (d >= min || d === 0) return false;
  const nx = (ball.x - player.x) / d;
  const ny = (ball.y - player.y) / d;
  ball.x = player.x + nx * min;
  ball.y = player.y + ny * min;
  const push = Math.hypot(player.vx, player.vy) * 0.9 + 40;
  ball.vx += nx * push;
  ball.vy += ny * push;
  return true;
}

/** The nearest player of a team to a point, optionally skipping one player. */
export function nearestPlayer(players, x, y, skip) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p === skip) continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** A pass: pick the teammate furthest upfield who is open, lead them slightly. */
export function choosePassTarget(passer, teammates) {
  const forward = passer.home ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer || mate.role === 'keeper') continue;
    const ahead = (mate.x - passer.x) * forward;
    const spread = Math.abs(mate.y - passer.y);
    const score = ahead * 1.6 - spread * 0.4 + Math.random() * 60;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best ?? teammates.find((t) => t !== passer) ?? passer;
}

/** Launch the ball toward a target point at a given speed, with a little rise. */
export function kickBall(ball, fromX, fromY, toX, toY, speed, rise) {
  const a = angleTo(fromX, fromY, toX, toY);
  ball.vx = Math.cos(a) * speed;
  ball.vy = Math.sin(a) * speed;
  ball.vz = rise;
  ball.z = Math.max(ball.z, 0);
}
