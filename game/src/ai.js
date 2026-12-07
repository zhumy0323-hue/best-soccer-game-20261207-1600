// Golden Hour Derby — ai.js
// One job: the brains of everyone the player is not controlling — the
// teammates who make runs, the opponents who press, and both goalkeepers.
// Each function returns the direction a player should run this frame.

import { FORMATION, PITCH } from './config.js';
import { angleTo, clamp, distance, nearestPlayer } from './physics.js';

/** Where a player stands when their team has the ball: their formation spot, shifted upfield. */
export function supportSpot(player, hasBall) {
  const spot = FORMATION[player.slot];
  const forward = player.home ? 1 : -1;
  const shift = hasBall ? 90 : 0;
  return {
    x: PITCH.x + (spot.x + (forward * shift) / PITCH.width) * PITCH.width,
    y: PITCH.y + spot.y * PITCH.height,
  };
}

/** Where a player stands when the other team has the ball: goal-side of it. */
export function defendSpot(player, ball) {
  const spot = FORMATION[player.slot];
  const ownGoalX = player.home ? PITCH.x : PITCH.x + PITCH.width;
  const t = 0.45;
  return {
    x: ownGoalX + (ball.x - ownGoalX) * t + (spot.x - 0.5) * 60,
    y: PITCH.centerY + (ball.y - PITCH.centerY) * t + (spot.y - 0.5) * 120,
  };
}

/**
 * Decide one AI player's movement for this frame.
 * Returns { dx, dy, sprint } in pitch space. The keeper stays on his line
 * and shuffles with the ball; the nearest outfield opponent presses the
 * carrier; everyone else holds their shape.
 */
export function decideAiMove(player, ctx) {
  const { ball, carrier, team, foes } = ctx;
  const goalX = player.home ? PITCH.x + 14 : PITCH.x + PITCH.width - 14;

  if (player.role === 'keeper') {
    // Shuffle along the line to cut the angle, never stray far from goal.
    const targetY = clamp(ball.y, PITCH.centerY - 52, PITCH.centerY + 52);
    const targetX = goalX + (player.home ? 6 : -6);
    // Rush out only when the ball is loose and very close.
    const loose = !carrier && distance(ball.x, ball.y, player.x, player.y) < 150;
    if (loose) return moveToward(player, ball.x, ball.y, true);
    return moveToward(player, targetX, targetY, false);
  }

  const myTeamHasBall = carrier && carrier.home === player.home;
  if (myTeamHasBall) {
    // Carrier's teammates: spread out and offer a passing lane.
    const spot = supportSpot(player, true);
    return moveToward(player, spot.x, spot.y, false);
  }

  // Opponent has it (or it is loose): nearest outfielder presses the ball.
  const outfield = team.filter((p) => p.role !== 'keeper' && p !== ctx.controlled);
  const presser = nearestPlayer(outfield, ball.x, ball.y, null);
  if (presser === player) {
    const sprint = distance(player.x, player.y, ball.x, ball.y) > 130;
    return moveToward(player, ball.x, ball.y, sprint);
  }

  // The rest fall back goal-side and watch the passing lanes.
  const spot = defendSpot(player, ball);
  return moveToward(player, spot.x, spot.y, false);
}

/** A unit step toward a target, stopping once close. */
export function moveToward(player, tx, ty, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { dx: 0, dy: 0, sprint: false };
  return { dx: dx / d, dy: dy / d, sprint };
}

/**
 * The AI carrier's decision, checked a few times a second: shoot when close
 * and central, pass when pressed, otherwise dribble upfield.
 * Returns 'shoot' | 'pass' | null.
 */
export function decideAiCarrier(carrier, ctx) {
  const { ball, foes } = ctx;
  const goalX = carrier.home ? PITCH.x + PITCH.width : PITCH.x;
  const goalDist = distance(ball.x, ball.y, goalX, PITCH.centerY);
  const central = Math.abs(ball.y - PITCH.centerY) < 120;
  const nearestFoe = nearestPlayer(foes, ball.x, ball.y, null);
  const pressed = nearestFoe && distance(nearestFoe.x, nearestFoe.y, ball.x, ball.y) < 46;

  if (goalDist < 260 && central && Math.random() < 0.55) return 'shoot';
  if (pressed && Math.random() < 0.6) return 'pass';
  if (goalDist < 200 && Math.random() < 0.25) return 'shoot';
  return null;
}

/** Where the AI carrier dribbles: upfield, steering away from the nearest foe. */
export function dribbleDirection(carrier, ctx) {
  const forward = carrier.home ? 1 : -1;
  const foe = nearestPlayer(ctx.foes, carrier.x, carrier.y, null);
  let dy = 0;
  if (foe) {
    const away = carrier.y < foe.y ? -1 : 1;
    dy = away * 0.55;
  }
  const len = Math.hypot(forward, dy);
  return { dx: forward / len, dy: dy / len };
}
