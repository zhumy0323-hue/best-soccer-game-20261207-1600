// Golden Hour Derby — match.js
// One job: the match itself — its phases (menu, kickoff, play, goal,
// full time), the clock, the score, stamina, and every pass, shot and
// tackle. It owns the players and the ball; render.js only paints them.

import { BALL, FORMATION, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import {
  choosePassTarget,
  clamp,
  collideBallWithPlayer,
  distance,
  kickBall,
  movePlayer,
  nearestPlayer,
  stepBall,
} from './physics.js';
import { decideAiCarrier, decideAiMove, dribbleDirection } from './ai.js';
import { SoundBank } from './audio.js';

export const PHASES = ['menu', 'kickoff', 'play', 'goal', 'fulltime'];

function makePlayer(teamKey, slot) {
  const spot = FORMATION[slot];
  const home = teamKey === 'home';
  const x = PITCH.x + (home ? spot.x : 1 - spot.x) * PITCH.width;
  const y = PITCH.y + spot.y * PITCH.height;
  return {
    home, slot, role: spot.role,
    number: slot === 0 ? 1 : slot + 4,
    x, y, vx: 0, vy: 0,
    radius: PLAYER.radius,
    stamina: MATCH.staminaMax,
    tackleAt: 0,
    aiDecisionAt: 0,
    aiChoice: null,
  };
}

export class Match {
  constructor() {
    this.sounds = new SoundBank();
    this.phase = 'menu';
    this.score = { home: 0, away: 0 };
    this.clockSeconds = MATCH.durationSeconds;
    this.kickoffLabel = 'KICK OFF';
    this.lastGoal = null;
    this.excitement = 0;
    this.ball = { x: PITCH.centerX, y: PITCH.centerY, z: 0, vx: 0, vy: 0, vz: 0, radius: BALL.radius };
    this.homePlayers = [];
    this.awayPlayers = [];
    this.controlled = null;
    this.carrier = null;
    this.phaseAt = 0;
    this.keys = new Set();
    this.demo = null; // 'play' | 'goal' | 'fulltime' | null — staged states for screenshots
    this.autoPilot = false;
    this._resetTeams();
  }

  _resetTeams() {
    this.homePlayers = FORMATION.map((_, i) => makePlayer('home', i));
    this.awayPlayers = FORMATION.map((_, i) => makePlayer('away', i));
    this.ball = { x: PITCH.centerX, y: PITCH.centerY, z: 0, vx: 0, vy: 0, vz: 0, radius: BALL.radius };
    this.carrier = null;
    this.controlled = this.homePlayers[3];
  }

  _toPhase(phase, now) {
    this.phase = phase;
    this.phaseAt = now;
  }

  startMatch(now) {
    this.score = { home: 0, away: 0 };
    this.clockSeconds = MATCH.durationSeconds;
    this.lastGoal = null;
    this._resetTeams();
    this.kickoffLabel = 'KICK OFF';
    this._toPhase('kickoff', now);
    this.sounds.whistle(false);
  }

  _kickoffPositions(kickingOffHome) {
    this._resetTeams();
    // The team kicking off puts its striker on the ball.
    const striker = (kickingOffHome ? this.homePlayers : this.awayPlayers)[4];
    striker.x = PITCH.centerX - (kickingOffHome ? 30 : -30);
    striker.y = PITCH.centerY;
    this.ball.x = PITCH.centerX;
    this.ball.y = PITCH.centerY;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
    this.carrier = striker;
    this.controlled = this.homePlayers[3];
  }

  _onGoal(scoringTeam, now) {
    this.score[scoringTeam] += 1;
    this.lastGoal = scoringTeam;
    this.excitement = 1;
    this.sounds.cheer();
    this._toPhase('goal', now);
  }

  _endMatch(now) {
    this._toPhase('fulltime', now);
    this.sounds.whistle(true);
  }

  /** Switch control to the teammate nearest the ball. */
  _switchPlayer() {
    const best = nearestPlayer(this.homePlayers, this.ball.x, this.ball.y, null);
    if (best && best !== this.controlled) this.controlled = best;
  }

  _tryPass(now) {
    if (!this.carrier || this.carrier !== this.controlled) return;
    const target = choosePassTarget(this.carrier, this.homePlayers);
    if (!target) return;
    const leadX = target.x + target.vx * 0.25;
    const leadY = target.y + target.vy * 0.25;
    kickBall(this.ball, this.ball.x, this.ball.y, leadX, leadY, BALL.passSpeed, 60);
    this.sounds.pass();
    this.carrier = null;
    this.controlled = target;
  }

  _tryShoot(now) {
    if (!this.carrier || this.carrier !== this.controlled) return;
    const goalX = PITCH.x + PITCH.width;
    const aimY = PITCH.centerY + (Math.random() * 70 - 35);
    const dist = distance(this.ball.x, this.ball.y, goalX, aimY);
    const power = clamp(0.65 + dist / 900, 0.65, 1);
    kickBall(this.ball, this.ball.x, this.ball.y, goalX, aimY, BALL.maxShotSpeed * power, 260);
    this.sounds.kick(power);
    this.carrier = null;
  }

  _tryTackle(now) {
    if (!this.controlled || now - this.controlled.tackleAt < PLAYER.tackleCooldownMs) return;
    this.controlled.tackleAt = now;
    const foe = nearestPlayer(this.awayPlayers, this.controlled.x, this.controlled.y, null);
    if (!foe) return;
    const d = distance(this.controlled.x, this.controlled.y, foe.x, foe.y);
    if (d < PLAYER.tackleRange + 14) {
      // Win the ball back: knock it loose toward our half.
      const dir = this.controlled.home ? 1 : -1;
      kickBall(this.ball, foe.x, foe.y, foe.x + dir * 120, foe.y + (Math.random() * 120 - 60), 300, 40);
      this.carrier = null;
      this.sounds.tackle();
    }
  }

  handleKeyDown(code, now) {
    this.sounds.unlock();
    if (code === 'KeyM') {
      this.sounds.toggleMute();
      return;
    }
    if (this.phase === 'menu' && (code === 'Enter' || code === 'Space')) {
      this.startMatch(now);
      return;
    }
    if (this.phase === 'fulltime' && (code === 'KeyR' || code === 'Enter' || code === 'Space')) {
      this.startMatch(now);
      return;
    }
    if (this.phase !== 'play') return;
    this.keys.add(code);
    if (code === 'KeyX' || code === 'Space') this._tryPass(now);
    if (code === 'KeyZ' || code === 'KeyK') this._tryShoot(now);
    if (code === 'KeyJ') this._tryTackle(now);
    if (code === 'Tab' || code === 'KeyC') this._switchPlayer();
    if (code === 'KeyR') this.startMatch(now);
  }

  handleKeyUp(code) {
    this.keys.delete(code);
  }

  handleClick(mx, my, now) {
    this.sounds.unlock();
    if (this.phase === 'menu') {
      // The KICK OFF button.
      if (mx >= 540 && mx <= 740 && my >= 410 && my <= 466) {
        this.sounds.click();
        this.startMatch(now);
      }
      return;
    }
    if (this.phase === 'fulltime') {
      this.startMatch(now);
    }
  }

  /** Read the movement keys into a unit direction. */
  _readInputDirection() {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    const len = Math.hypot(dx, dy);
    return len > 0 ? { dx: dx / len, dy: dy / len } : { dx: 0, dy: 0 };
  }

  _updateCarrier(now) {
    // Whoever stands on the ball owns it, unless it is flying.
    const speed = Math.hypot(this.ball.vx, this.ball.vy);
    if (speed > 140 || this.ball.z > 12) {
      if (this.carrier) this.carrier = null;
      return;
    }
    const all = [...this.homePlayers, ...this.awayPlayers];
    const near = nearestPlayer(all, this.ball.x, this.ball.y, null);
    if (near && distance(near.x, near.y, this.ball.x, this.ball.y) < 26) {
      this.carrier = near;
      // The ball sticks to the carrier's feet, a step ahead of them.
      const dir = Math.hypot(near.vx, near.vy) > 20
        ? Math.atan2(near.vy, near.vx)
        : (near.home ? 0 : Math.PI);
      this.ball.x = near.x + Math.cos(dir) * BALL.dribbleOffset;
      this.ball.y = near.y + Math.sin(dir) * BALL.dribbleOffset;
      this.ball.vx = near.vx;
      this.ball.vy = near.vy;
    } else if (this.carrier) {
      this.carrier = null;
    }
  }

  _updatePlayer(player, dt, now, isControlled) {
    // Stamina: sprinting drains it, resting restores it.
    const sprintKey = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    if (isControlled) {
      const dir = this._readInputDirection();
      const sprinting = sprintKey && player.stamina > 5 && (dir.dx !== 0 || dir.dy !== 0);
      if (sprinting) player.stamina = Math.max(0, player.stamina - MATCH.sprintDrainPerSecond * dt);
      else player.stamina = Math.min(100, player.stamina + MATCH.staminaRegenPerSecond * dt);
      movePlayer(player, dir.dx, dir.dy, dt, sprinting);
      return;
    }
    // AI brains, throttled to a decision every 180 ms per player.
    if (now - player.aiDecisionAt > 180) {
      player.aiDecisionAt = now;
      player.aiChoice = null;
      if (this.carrier === player) {
        const ctx = {
          ball: this.ball,
          foes: player.home ? this.awayPlayers : this.homePlayers,
        };
        player.aiChoice = decideAiCarrier(player, ctx);
      }
    }
    if (player.aiChoice === 'shoot') {
      const goalX = player.home ? PITCH.x + PITCH.width : PITCH.x;
      const aimY = PITCH.centerY + (Math.random() * 80 - 40);
      kickBall(this.ball, this.ball.x, this.ball.y, goalX, aimY, BALL.maxShotSpeed * 0.9, 240);
      this.sounds.kick(0.9);
      this.carrier = null;
      player.aiChoice = null;
      return;
    }
    if (player.aiChoice === 'pass') {
      const mates = player.home ? this.homePlayers : this.awayPlayers;
      const target = choosePassTarget(player, mates);
      kickBall(this.ball, this.ball.x, this.ball.y, target.x, target.y, BALL.passSpeed, 50);
      this.sounds.pass();
      this.carrier = null;
      player.aiChoice = null;
      return;
    }
    const ctx = {
      ball: this.ball,
      carrier: this.carrier,
      team: player.home ? this.homePlayers : this.awayPlayers,
      foes: player.home ? this.awayPlayers : this.homePlayers,
      controlled: this.controlled,
    };
    if (this.carrier === player) {
      const dir = dribbleDirection(player, ctx);
      movePlayer(player, dir.dx, dir.dy, dt, false);
      return;
    }
    const move = decideAiMove(player, ctx);
    movePlayer(player, move.dx, move.dy, dt, move.sprint);
  }

  update(dt, now) {
    if (this.phase === 'menu' || this.phase === 'fulltime') return;
    if (this.phase === 'kickoff') {
      if (now - this.phaseAt > MATCH.kickoffCountdownMs) this._toPhase('play', now);
      return;
    }
    if (this.phase === 'goal') {
      this.excitement = Math.max(0, this.excitement - dt * 0.4);
      if (now - this.phaseAt > MATCH.goalBannerMs) {
        this._kickoffPositions(this.lastGoal !== 'home');
        this.kickoffLabel = 'KICK OFF';
        this._toPhase('kickoff', now);
      }
      // Freeze the ball where it crossed the line while the banner shows:
      // stepping it further would re-trigger the goal test every frame.
      return;
    }
    // Phase 'play': the clock runs.
    this.clockSeconds -= dt;
    if (this.clockSeconds <= 0) {
      this.clockSeconds = 0;
      this._endMatch(now);
      return;
    }
    this.excitement = Math.max(0, this.excitement - dt * 0.25);

    const controlled = this.autoPilot ? null : this.controlled;
    for (const p of this.homePlayers) this._updatePlayer(p, dt, now, p === controlled);
    for (const p of this.awayPlayers) this._updatePlayer(p, dt, now, false);

    // Ball physics and contact with every player.
    const result = stepBall(this.ball, dt);
    if (result === 'home-goal') {
      this._onGoal('home', now);
      return;
    }
    if (result === 'away-goal') {
      this._onGoal('away', now);
      return;
    }
    for (const p of [...this.homePlayers, ...this.awayPlayers]) {
      if (p !== this.carrier) collideBallWithPlayer(this.ball, p);
    }
    this._updateCarrier(now);

    // Auto-switch control to the teammate closest to the ball when defending.
    if (!this.autoPilot && this.controlled && this.carrier && !this.carrier.home) {
      const best = nearestPlayer(this.homePlayers, this.ball.x, this.ball.y, null);
      if (best && distance(best.x, best.y, this.ball.x, this.ball.y) < 120) {
        this.controlled = best;
      }
    }
  }

  /** Staged states for the maker's own screenshots: the same panels real play reaches. */
  applyDemo(demo) {
    this.demo = demo;
    if (demo === 'play') {
      this.autoPilot = true;
      this.startMatch(performance.now());
      this._toPhase('play', performance.now());
      // A lively mid-match frame: ball already with the home striker, pushed upfield.
      this.ball.x = 820;
      this.ball.y = 330;
      this.carrier = this.homePlayers[4];
      this.homePlayers[4].x = 800;
      this.homePlayers[4].y = 330;
      this.clockSeconds = 74;
      this.score = { home: 1, away: 1 };
    } else if (demo === 'goal') {
      this.startMatch(performance.now());
      this._toPhase('play', performance.now());
      this.score = { home: 2, away: 1 };
      this.clockSeconds = 41;
      this._onGoal('home', performance.now());
    } else if (demo === 'fulltime') {
      this.startMatch(performance.now());
      this.score = { home: 3, away: 2 };
      this.clockSeconds = 0;
      this._endMatch(performance.now());
    }
  }

  /** The snapshot render.js paints. */
  snapshot() {
    return {
      phase: this.phase,
      score: this.score,
      clockSeconds: Math.max(0, this.clockSeconds),
      kickoffLabel: this.kickoffLabel,
      lastGoal: this.lastGoal,
      excitement: this.excitement,
      ball: this.ball,
      homePlayers: this.homePlayers,
      awayPlayers: this.awayPlayers,
      controlled: this.autoPilot ? null : this.controlled,
    };
  }
}
