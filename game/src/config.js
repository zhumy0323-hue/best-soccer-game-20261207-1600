// Golden Hour Derby — config.js
// One job: every tunable number, the pitch geometry and the two teams.
// Nothing here touches the canvas or the network.

export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  x: 90, y: 118, width: 1100, height: 484,
  goalDepth: 34, goalHeight: 132,
  centerX: 640, centerY: 360,
};

export const MATCH = {
  // A full match lasts two real minutes; the clock counts down from 02:00.
  durationSeconds: 120,
  teamSize: 5,
  kickoffCountdownMs: 900,
  goalBannerMs: 2600,
  staminaMax: 100,
  sprintDrainPerSecond: 34,
  staminaRegenPerSecond: 16,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#ff7a1a',
    kitTrim: '#ffd23e',
    socks: '#7a2d00',
    attackRight: true,
  },
  away: {
    key: 'away',
    name: 'Harbor Gulls',
    short: 'GUL',
    kit: '#12b5a5',
    kitTrim: '#e8fffb',
    socks: '#064f47',
    attackRight: false,
  },
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 205,
  sprintSpeed: 305,
  accel: 1500,
  friction: 0.86,
  tackleRange: 34,
  tackleCooldownMs: 650,
};

export const BALL = {
  radius: 9,
  friction: 0.985,
  stopSpeed: 6,
  maxShotSpeed: 760,
  passSpeed: 430,
  dribbleOffset: 24,
};

// Starting spots, in pitch coordinates (0..1 across, 0..1 down), for a 5-a-side
// shape: goalkeeper, two defenders, one midfielder, one striker.
export const FORMATION = [
  { x: 0.055, y: 0.5, role: 'keeper' },
  { x: 0.24, y: 0.24, role: 'defender' },
  { x: 0.24, y: 0.76, role: 'defender' },
  { x: 0.46, y: 0.5, role: 'midfielder' },
  { x: 0.68, y: 0.5, role: 'striker' },
];

export const CROWD_ROWS = 3;
export const CROWD_PER_ROW = 64;
