import { soundEngine } from '../audio/soundEngine';
import { sampleWallSpline } from '../utils/spline';
import {
  BallState,
  BoosterElement,
  FlipperElement,
  GameRuntime,
  PopBumperElement,
  PostElement,
  RolloverElement,
  SaucerElement,
  SlingshotElement,
  SoundLibraryItem,
  SpinnerElement,
  TableConfig,
  TableElement,
  TargetElement,
  WallElement,
} from '../types/pinball';

function playElementSound(
  el: TableElement,
  defaultFn: () => void,
  soundLibrary?: SoundLibraryItem[]
) {
  if (el.customSoundId && soundLibrary) {
    const custom = soundLibrary.find((s) => s.id === el.customSoundId);
    if (custom) {
      void soundEngine.playCustomSound(custom.src, defaultFn);
      return;
    }
  }
  defaultFn();
}


export const WORLD_WIDTH = 520;
export const WORLD_HEIGHT = 860;
export const SHOOTER_DIVIDER_X = 468;
export const CABINET_LEFT_X = 18;
export const CABINET_RIGHT_X = 502;
export const PLUNGER_REST_Y = 775;

const SUBSTEPS = 14;
const MAX_BALL_SPEED = 1450;

export interface CabinetSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  restitution: number;
  oneWay?: boolean;
  // For oneWay walls, blocks ball only if ball approaches from the side of blockNormal
  blockSide?: 'left' | 'right';
}

let cachedCabinetSegments: CabinetSegment[] | null = null;

export function getCabinetSegments(): CabinetSegment[] {
  if (cachedCabinetSegments) return cachedCabinetSegments;
  const segs: CabinetSegment[] = [];

  // Top sweeping arch from (18, 195) over (260, 20) to (502, 195)
  const cx = 260;
  const cy = 225;
  const rx = 242;
  const ry = 203;
  const arcSteps = 28;
  for (let i = 0; i < arcSteps; i++) {
    const a1 = Math.PI + (Math.PI * i) / arcSteps;
    const a2 = Math.PI + (Math.PI * (i + 1)) / arcSteps;
    segs.push({
      x1: cx + Math.cos(a1) * rx,
      y1: cy + Math.sin(a1) * ry,
      x2: cx + Math.cos(a2) * rx,
      y2: cy + Math.sin(a2) * ry,
      thickness: 6,
      restitution: 0.48,
    });
  }

  // Left outer cabinet wall
  segs.push({
    x1: CABINET_LEFT_X,
    y1: 225,
    x2: CABINET_LEFT_X,
    y2: 836,
    thickness: 6,
    restitution: 0.45,
  });

  // Right outer cabinet wall
  segs.push({
    x1: CABINET_RIGHT_X,
    y1: 225,
    x2: CABINET_RIGHT_X,
    y2: 836,
    thickness: 6,
    restitution: 0.45,
  });

  // Bottom-left and bottom-right corner drain deflectors (below y=836)
  segs.push({
    x1: CABINET_LEFT_X,
    y1: 836,
    x2: 140,
    y2: 862,
    thickness: 6,
    restitution: 0.3,
  });
  segs.push({
    x1: SHOOTER_DIVIDER_X,
    y1: 836,
    x2: 345,
    y2: 862,
    thickness: 6,
    restitution: 0.3,
  });

  cachedCabinetSegments = segs;
  return segs;
}

export function createInitialRuntime(
  table: TableConfig,
  highScore = 0,
  practiceMode = false
): GameRuntime {
  const flippers: GameRuntime['flippers'] = {};
  const spinners: GameRuntime['spinners'] = {};
  const targets: GameRuntime['targets'] = {};
  const rollovers: GameRuntime['rollovers'] = {};
  const saucers: GameRuntime['saucers'] = {};

  for (const el of table.elements) {
    if (el.type === 'flipper') {
      flippers[el.id] = {
        angle: (el.restAngle * Math.PI) / 180,
        angularVelocity: 0,
      };
    } else if (el.type === 'spinner') {
      spinners[el.id] = {
        spinAngle: 0,
        spinVelocity: 0,
        lastHalfTurn: 0,
      };
    } else if (el.type === 'target') {
      targets[el.id] = {
        dropped: false,
        flashTimer: 0,
        resetTimer: 0,
      };
    } else if (el.type === 'rollover') {
      rollovers[el.id] = {
        lit: false,
        cooldown: 0,
        revertTimer: 0,
      };
    } else if (el.type === 'saucer') {
      saucers[el.id] = { angle: 0 };
    }
  }

  return {
    balls: [spawnBallInShooter(table.physics.ballRadius)],
    score: 0,
    highScore,
    ballNumber: 1,
    maxBalls: 3,
    multiplier: 1,
    scoreMultiplierValue: 1,
    scoreMultiplierTimer: 0,
    comboCount: 0,
    comboTimer: 0,
    practiceMode,
    gameOver: false,
    tilted: false,
    tiltMeter: 0,
    nudgeOffset: { x: 0, y: 0 },
    plungerPull: 0,
    plungerCharging: false,
    leftFlipperPressed: false,
    rightFlipperPressed: false,
    flippers,
    spinners,
    targets,
    rollovers,
    saucers,
    flashes: {},
    popups: [],
    flashMessages: [],
    triggerCooldowns: {},
    particles: [],
    lastEventText: 'Pull plunger (Space) to launch',
  };
}

export function spawnBallInShooter(radius = 11): BallState {
  return {
    id: `ball-${Math.random().toString(36).slice(2, 9)}`,
    x: 485,
    y: PLUNGER_REST_Y - radius - 3,
    vx: 0,
    vy: 0,
    radius,
    trail: [],
    captureTimer: 0,
  };
}

export function spawnTestBallAt(x: number, y: number, radius = 11): BallState {
  return {
    id: `ball-${Math.random().toString(36).slice(2, 9)}`,
    x,
    y,
    vx: (Math.random() - 0.5) * 40,
    vy: 0,
    radius,
    trail: [],
    captureTimer: 0,
  };
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return { x: x1, y: y1, t: 0 };
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + t * dx, y: y1 + t * dy, t };
}

function addScorePopup(
  runtime: GameRuntime,
  x: number,
  y: number,
  text: string,
  color: string
) {
  if (runtime.popups.length > 24) runtime.popups.shift();
  runtime.popups.push({
    id: `pop-${Math.random().toString(36).slice(2, 8)}`,
    x,
    y,
    text,
    color,
    age: 0,
    maxAge: 0.75,
  });
}

function spawnParticles(
  runtime: GameRuntime,
  x: number,
  y: number,
  color: string,
  count = 8,
  speed = 160
) {
  for (let i = 0; i < count; i++) {
    if (runtime.particles.length > 90) runtime.particles.shift();
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const spd = speed * (0.45 + Math.random() * 0.75);
    runtime.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      radius: 1.8 + Math.random() * 2,
      color,
      age: 0,
      maxAge: 0.25 + Math.random() * 0.25,
    });
  }
}

function addFlashMessage(
  runtime: GameRuntime,
  text: string,
  color: string,
  x = 243,
  y = 310,
  duration = 1.6
) {
  if (runtime.flashMessages.length > 10) runtime.flashMessages.shift();
  runtime.flashMessages.push({
    id: `fmsg-${Math.random().toString(36).slice(2, 8)}`,
    text,
    color,
    x,
    y,
    age: 0,
    maxAge: Math.max(0.5, Math.min(4, duration)),
  });
}

function executeTriggerById(
  runtime: GameRuntime,
  table: TableConfig,
  triggerId: string | undefined,
  soundLibrary?: SoundLibraryItem[]
) {
  if (!triggerId) return;
  if ((runtime.triggerCooldowns[triggerId] ?? 0) > 0) return;

  const trigger = (table.triggers ?? []).find((t) => t.id === triggerId);
  if (!trigger) return;

  runtime.triggerCooldowns[triggerId] = 0.12;

  for (const action of trigger.actions) {
    if (action.type === 'add_ball') {
      if (runtime.balls.length < 8) {
        const ball = spawnTestBallAt(action.x, action.y, table.physics.ballRadius);
        ball.vx = typeof action.vx === 'number' ? action.vx : (Math.random() - 0.5) * 60;
        ball.vy = typeof action.vy === 'number' ? action.vy : 40;
        runtime.balls.push(ball);
        spawnParticles(runtime, action.x, action.y, '#38BDF8', 10, 180);
        runtime.lastEventText = `${trigger.name}: Ball added!`;
      }
    } else if (action.type === 'add_extra_balls') {
      const inc = Math.max(1, Math.min(5, Math.round(action.amount || 1)));
      runtime.maxBalls += inc;
      runtime.lastEventText = `${trigger.name}: +${inc} Extra Ball${inc > 1 ? 's' : ''}!`;
    } else if (action.type === 'play_sound') {
      if (action.soundId && soundLibrary) {
        const custom = soundLibrary.find((s) => s.id === action.soundId);
        if (custom) {
          void soundEngine.playCustomSound(custom.src, () =>
            soundEngine.playTriggerSound(action.builtinSound ?? 'chime')
          );
          continue;
        }
      }
      soundEngine.playTriggerSound(action.builtinSound ?? 'chime');
    } else if (action.type === 'flash_message') {
      const msgText = action.text?.trim() || trigger.name;
      addFlashMessage(
        runtime,
        msgText,
        action.color || '#F59E0B',
        action.x ?? 243,
        action.y ?? 310,
        action.duration ?? 1.6
      );
      runtime.lastEventText = msgText;
    } else if (action.type === 'set_multiplier') {
      runtime.scoreMultiplierValue = action.multiplierValue ?? 2;
      runtime.scoreMultiplierTimer = action.duration ?? 10;
      runtime.lastEventText = `${trigger.name}: Score x${action.multiplierValue} for ${action.duration}s!`;
      addFlashMessage(runtime, `${action.multiplierValue}X SCORE MULTIPLIER!`, '#10B981', 243, 270, 2.0);
    }
  }
}

function awardPoints(
  runtime: GameRuntime,
  basePoints: number,
  x: number,
  y: number,
  color: string,
  label?: string
) {
  if (runtime.tilted) return 0;
  const scoreMult = runtime.scoreMultiplierTimer > 0 ? runtime.scoreMultiplierValue : 1;
  const pts = Math.round(basePoints * runtime.multiplier * scoreMult);
  runtime.score += pts;
  if (runtime.score > runtime.highScore) {
    runtime.highScore = runtime.score;
  }
  runtime.comboCount += 1;
  runtime.comboTimer = 2.4;
  const formatted = `+${pts.toLocaleString()}`;
  addScorePopup(runtime, x, y - 10, label ? `${label} ${formatted}` : formatted, color);
  return pts;
}

export function triggerNudge(
  runtime: GameRuntime,
  dirX: number,
  dirY: number
) {
  if (runtime.gameOver || runtime.tilted) return;
  runtime.tiltMeter = Math.min(100, runtime.tiltMeter + 34);
  runtime.nudgeOffset.x = dirX * 5;
  runtime.nudgeOffset.y = dirY * 5;
  soundEngine.playNudge();

  if (runtime.tiltMeter >= 98) {
    runtime.tilted = true;
    runtime.lastEventText = 'TILT! Flippers disabled until drain';
    addScorePopup(runtime, 240, 420, 'TILT!', '#EF4444');
    return;
  }

  for (const ball of runtime.balls) {
    if (!ball.capturedBy && ball.x < SHOOTER_DIVIDER_X) {
      ball.vx += dirX * 95;
      ball.vy += dirY * 115;
    }
  }
  if (runtime.tiltMeter >= 65) {
    runtime.lastEventText = 'DANGER — Easy on the cabinet!';
  }
}

export function releasePlunger(runtime: GameRuntime, table: TableConfig) {
  const pull = runtime.plungerPull;
  runtime.plungerCharging = false;
  runtime.plungerPull = 0;

  if (pull < 0.04) return;

  const plungerFloor = PLUNGER_REST_Y + pull * 55;
  let launched = false;

  for (const ball of runtime.balls) {
    if (
      ball.x > SHOOTER_DIVIDER_X - 2 &&
      ball.x < CABINET_RIGHT_X &&
      ball.y > PLUNGER_REST_Y - ball.radius * 3 &&
      ball.y <= plungerFloor + 12
    ) {
      const launchSpeed = (0.35 + pull * 0.65) * table.physics.plungerStrength;
      ball.vy = -launchSpeed;
      ball.vx += (Math.random() - 0.5) * 14;
      launched = true;
    }
  }

  if (launched) {
    soundEngine.playPlungerLaunch();
    runtime.lastEventText = 'Ball launched!';
  }
}

export function stepPhysics(
  runtime: GameRuntime,
  table: TableConfig,
  rawDt: number,
  soundLibrary?: SoundLibraryItem[]
): void {
  if (runtime.gameOver) return;

  // Clamp delta time to avoid instability on tab switch or negative clock skew
  const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(rawDt, 0.033)) : 0;
  if (dt === 0) return;
  const subDt = dt / SUBSTEPS;

  // Decay visual & trigger cooldown timers
  for (const id of Object.keys(runtime.flashes)) {
    runtime.flashes[id] = Math.max(0, runtime.flashes[id] - dt * 5.5);
    if (runtime.flashes[id] <= 0) delete runtime.flashes[id];
  }
  for (const tid of Object.keys(runtime.triggerCooldowns)) {
    runtime.triggerCooldowns[tid] = Math.max(0, runtime.triggerCooldowns[tid] - dt);
    if (runtime.triggerCooldowns[tid] <= 0) delete runtime.triggerCooldowns[tid];
  }

  if (runtime.scoreMultiplierTimer > 0) {
    runtime.scoreMultiplierTimer = Math.max(0, runtime.scoreMultiplierTimer - dt);
    if (runtime.scoreMultiplierTimer <= 0) {
      runtime.scoreMultiplierValue = 1;
    }
  }

  for (const el of table.elements) {
    if (el.type === 'saucer') {
      if (!runtime.saucers[el.id]) {
        runtime.saucers[el.id] = { angle: 0 };
      }
      runtime.saucers[el.id].angle = (runtime.saucers[el.id].angle + (el.spinSpeed ?? 0) * dt) % 360;
    }
  }

  runtime.nudgeOffset.x *= Math.pow(0.001, dt);
  runtime.nudgeOffset.y *= Math.pow(0.001, dt);
  runtime.tiltMeter = Math.max(0, runtime.tiltMeter - dt * 14);

  if (runtime.comboTimer > 0) {
    runtime.comboTimer -= dt;
    if (runtime.comboTimer <= 0) {
      runtime.comboCount = 0;
    }
  }

  // Update popups
  for (let i = runtime.popups.length - 1; i >= 0; i--) {
    const p = runtime.popups[i];
    p.age += dt;
    p.y -= 28 * dt;
    if (p.age >= p.maxAge) runtime.popups.splice(i, 1);
  }

  // Update flash fading messages
  for (let i = runtime.flashMessages.length - 1; i >= 0; i--) {
    const fm = runtime.flashMessages[i];
    fm.age += dt;
    if (fm.age >= fm.maxAge) runtime.flashMessages.splice(i, 1);
  }

  // Update particles
  for (let i = runtime.particles.length - 1; i >= 0; i--) {
    const pt = runtime.particles[i];
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.94;
    pt.vy *= 0.94;
    if (pt.age >= pt.maxAge) runtime.particles.splice(i, 1);
  }

  // Charge plunger smoothly
  if (runtime.plungerCharging) {
    runtime.plungerPull = Math.min(1, runtime.plungerPull + dt * 1.45);
  }

  // Update target reset timers and rollover cooldowns
  const targetElements = table.elements.filter(
    (e): e is TargetElement => e.type === 'target'
  );
  for (const tEl of targetElements) {
    const rt = runtime.targets[tEl.id];
    if (!rt) {
      runtime.targets[tEl.id] = { dropped: false, flashTimer: 0, resetTimer: 0 };
      continue;
    }
    if (rt.flashTimer > 0) rt.flashTimer = Math.max(0, rt.flashTimer - dt);
    if (rt.dropped && rt.resetTimer > 0) {
      rt.resetTimer -= dt;
      if (rt.resetTimer <= 0) {
        rt.dropped = false;
      }
    }
  }

  for (const rEl of table.elements) {
    if (rEl.type === 'rollover') {
      let rt = runtime.rollovers[rEl.id];
      if (!rt) {
        rt = { lit: false, cooldown: 0, revertTimer: 0 };
        runtime.rollovers[rEl.id] = rt;
      }
      if (rt.cooldown > 0) {
        rt.cooldown = Math.max(0, rt.cooldown - dt);
      }
      if (rt.lit && rt.revertTimer > 0) {
        rt.revertTimer -= dt;
        if (rt.revertTimer <= 0) {
          rt.lit = false;
          rt.revertTimer = 0;
        }
      }
    }
  }

  // Update spinners
  for (const el of table.elements) {
    if (el.type === 'spinner') {
      let rt = runtime.spinners[el.id];
      if (!rt) {
        rt = { spinAngle: 0, spinVelocity: 0, lastHalfTurn: 0 };
        runtime.spinners[el.id] = rt;
      }
      if (Math.abs(rt.spinVelocity) > 0.2) {
        rt.spinAngle += rt.spinVelocity * dt;
        rt.spinVelocity *= Math.pow(0.28, dt);
        const halfTurns = Math.floor(Math.abs(rt.spinAngle) / Math.PI);
        if (halfTurns > rt.lastHalfTurn) {
          rt.lastHalfTurn = halfTurns;
          playElementSound(el, () => soundEngine.playSpinnerTick(), soundLibrary);
          awardPoints(runtime, el.points, el.x, el.y, el.color);
        }
      } else {
        rt.spinVelocity = 0;
      }
    }
  }

  // Group elements once per frame for fast substep iteration
  const flippers: FlipperElement[] = [];
  const bumpers: PopBumperElement[] = [];
  const slingshots: SlingshotElement[] = [];
  const walls: WallElement[] = [];
  const posts: PostElement[] = [];
  const spinners: SpinnerElement[] = [];
  const rollovers: RolloverElement[] = [];
  const saucers: SaucerElement[] = [];
  const boosters: BoosterElement[] = [];

  for (const el of table.elements) {
    switch (el.type) {
      case 'flipper':
        flippers.push(el);
        break;
      case 'bumper':
        bumpers.push(el);
        break;
      case 'slingshot':
        slingshots.push(el);
        break;
      case 'wall':
        walls.push(el);
        break;
      case 'post':
        posts.push(el);
        break;
      case 'spinner':
        spinners.push(el);
        break;
      case 'rollover':
        rollovers.push(el);
        break;
      case 'saucer':
        saucers.push(el);
        break;
      case 'booster':
        boosters.push(el);
        break;
    }
  }

  const cabinetSegs = getCabinetSegments();
  const plungerY = PLUNGER_REST_Y + runtime.plungerPull * 55;

  // Handle saucer captures at frame level
  for (const ball of runtime.balls) {
    if (ball.capturedBy) {
      const saucer = saucers.find((s) => s.id === ball.capturedBy);
      if (!saucer) {
        ball.capturedBy = undefined;
      } else {
        ball.x += (saucer.x - ball.x) * 0.25;
        ball.y += (saucer.y - ball.y) * 0.25;
        ball.vx = 0;
        ball.vy = 0;
        ball.captureTimer -= dt;
        if (ball.captureTimer <= 0) {
          const saucerRuntime = runtime.saucers[saucer.id];
          const spinOffset = saucerRuntime ? saucerRuntime.angle : 0;
          const rad = degToRad(saucer.ejectAngle + spinOffset);
          ball.x = saucer.x + Math.cos(rad) * (saucer.radius + ball.radius + 4);
          ball.y = saucer.y + Math.sin(rad) * (saucer.radius + ball.radius + 4);
          ball.vx = Math.cos(rad) * saucer.ejectSpeed;
          ball.vy = Math.sin(rad) * saucer.ejectSpeed;
          ball.capturedBy = undefined;
          runtime.flashes[saucer.id] = 1;
          soundEngine.playSaucerEject();
          spawnParticles(runtime, saucer.x, saucer.y, saucer.color, 12, 220);
        }
      }
    }
  }

  // Cooldown map to avoid double-triggering bumpers/slingshots inside same frame
  const hitCooldown = new Set<string>();

  // Run 14 physics substeps
  for (let step = 0; step < SUBSTEPS; step++) {
    // 1. Update flipper kinematics (record pre-step angle for anti-tunneling sweep check)
    const prevFlipperAngles: Record<string, number> = {};
    for (const fl of flippers) {
      let rt = runtime.flippers[fl.id];
      if (!rt) {
        rt = { angle: degToRad(fl.restAngle), angularVelocity: 0 };
        runtime.flippers[fl.id] = rt;
      }
      if (!Number.isFinite(rt.angle)) {
        rt.angle = degToRad(fl.restAngle);
        rt.angularVelocity = 0;
      }
      prevFlipperAngles[fl.id] = rt.angle;

      const isPressed =
        !runtime.tilted &&
        (fl.side === 'left' ? runtime.leftFlipperPressed : runtime.rightFlipperPressed);
      const targetAngle = degToRad(isPressed ? fl.activeAngle : fl.restAngle);
      const diff = targetAngle - rt.angle;

      const maxRate = (isPressed ? 24 : 15) * table.physics.flipperPower * fl.strength;
      const stepDelta = Math.sign(diff) * Math.min(Math.abs(diff), maxRate * subDt);
      rt.angularVelocity = subDt > 0 ? stepDelta / subDt : 0;
      rt.angle += stepDelta;
    }

    // 2. Step each active ball
    for (const ball of runtime.balls) {
      if (ball.capturedBy) continue;
      if (
        !Number.isFinite(ball.x) ||
        !Number.isFinite(ball.y) ||
        !Number.isFinite(ball.vx) ||
        !Number.isFinite(ball.vy)
      ) {
        ball.x = 243;
        ball.y = 320;
        ball.vx = 0;
        ball.vy = 0;
      }

      // Gravity & air drag
      ball.vy += table.physics.gravity * subDt;
      const drag = Math.pow(table.physics.friction, subDt * 60);
      ball.vx *= drag;
      ball.vy *= drag;

      // Clamp max velocity
      const spd = Math.hypot(ball.vx, ball.vy);
      if (spd > MAX_BALL_SPEED) {
        const scale = MAX_BALL_SPEED / spd;
        ball.vx *= scale;
        ball.vy *= scale;
      }

      // Integrate position
      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // Plunger floor collision inside shooter lane
      if (ball.x > SHOOTER_DIVIDER_X && ball.x < CABINET_RIGHT_X) {
        if (ball.y + ball.radius > plungerY) {
          ball.y = plungerY - ball.radius;
          if (ball.vy > 0) {
            ball.vy = -ball.vy * 0.25;
            if (Math.abs(ball.vy) < 12) ball.vy = 0;
          }
        }
      }

      // Cabinet structural segments
      for (const seg of cabinetSegs) {
        resolveSegmentCollision(ball, seg.x1, seg.y1, seg.x2, seg.y2, seg.thickness * 0.5, seg.restitution, seg.oneWay ? seg.blockSide : undefined);
      }

      // User walls (straight or curved Catmull-Rom splines)
      for (const w of walls) {
        const pts = sampleWallSpline(w, 12);
        let maxWallHit = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const hit = resolveSegmentCollision(
            ball,
            pts[i].x,
            pts[i].y,
            pts[i + 1].x,
            pts[i + 1].y,
            w.thickness * 0.5,
            w.restitution,
            w.oneWay ? (w.oneWaySide ?? 'left') : undefined
          );
          if (hit > maxWallHit) maxWallHit = hit;
        }
        if (maxWallHit > 120 && !hitCooldown.has(`${ball.id}:${w.id}`)) {
          hitCooldown.add(`${ball.id}:${w.id}`);
          runtime.flashes[w.id] = 0.6;
          playElementSound(w, () => soundEngine.playWallHit(maxWallHit), soundLibrary);
          executeTriggerById(runtime, table, w.triggerId, soundLibrary);
        }
      }

      // Rubber Posts
      for (const post of posts) {
        const hit = resolveCircleCollision(ball, post.x, post.y, post.radius, post.restitution);
        if (hit > 110 && !hitCooldown.has(`${ball.id}:${post.id}`)) {
          hitCooldown.add(`${ball.id}:${post.id}`);
          runtime.flashes[post.id] = 0.7;
          playElementSound(post, () => soundEngine.playWallHit(hit), soundLibrary);
          executeTriggerById(runtime, table, post.triggerId, soundLibrary);
        }
      }

      // Slingshots
      for (const sl of slingshots) {
        // Active edge: p1 -> p2
        const activeHit = resolveSegmentCollision(
          ball,
          sl.x1,
          sl.y1,
          sl.x2,
          sl.y2,
          3.5,
          0.85
        );
        if (activeHit > 0 && !runtime.tilted && !hitCooldown.has(`${ball.id}:${sl.id}`)) {
          // Outward normal of p1->p2 away from p3
          const ex = sl.x2 - sl.x1;
          const ey = sl.y2 - sl.y1;
          const len = Math.hypot(ex, ey) || 1;
          let nx = -ey / len;
          let ny = ex / len;
          // Ensure normal points away from third vertex (x3, y3)
          const toThirdX = sl.x3 - sl.x1;
          const toThirdY = sl.y3 - sl.y1;
          if (nx * toThirdX + ny * toThirdY > 0) {
            nx = -nx;
            ny = -ny;
          }
          const kick = sl.kickForce * table.physics.bumperElasticity;
          ball.vx = nx * kick + ball.vx * 0.35;
          ball.vy = ny * kick + ball.vy * 0.35;
          hitCooldown.add(`${ball.id}:${sl.id}`);
          runtime.flashes[sl.id] = 1;
          playElementSound(sl, () => soundEngine.playSlingshot(), soundLibrary);
          spawnParticles(runtime, ball.x, ball.y, sl.color, 7, 170);
          awardPoints(runtime, sl.points, (sl.x1 + sl.x2) / 2, (sl.y1 + sl.y2) / 2, sl.color);
          executeTriggerById(runtime, table, sl.triggerId, soundLibrary);
        }
        // Passive back edges of slingshot
        resolveSegmentCollision(ball, sl.x2, sl.y2, sl.x3, sl.y3, 3, 0.55);
        resolveSegmentCollision(ball, sl.x3, sl.y3, sl.x1, sl.y1, 3, 0.55);
      }

      // Pop Bumpers
      for (const b of bumpers) {
        const dx = ball.x - b.x;
        const dy = ball.y - b.y;
        const dist = Math.hypot(dx, dy);
        const minDist = ball.radius + b.radius;
        if (dist < minDist) {
          const nx = dist > 1e-4 ? dx / dist : 0;
          const ny = dist > 1e-4 ? dy / dist : -1;
          ball.x = b.x + nx * (minDist + 0.5);
          ball.y = b.y + ny * (minDist + 0.5);

          if (!runtime.tilted && !hitCooldown.has(`${ball.id}:${b.id}`)) {
            const kick = b.kickForce * table.physics.bumperElasticity;
            ball.vx = nx * kick;
            ball.vy = ny * kick;
            hitCooldown.add(`${ball.id}:${b.id}`);
            runtime.flashes[b.id] = 1;
            playElementSound(b, () => soundEngine.playBumper(runtime.comboCount + 1), soundLibrary);
            spawnParticles(runtime, b.x + nx * b.radius, b.y + ny * b.radius, b.color, 10, 210);
            awardPoints(runtime, b.points, b.x, b.y - b.radius, b.color);
            executeTriggerById(runtime, table, b.triggerId, soundLibrary);
          } else {
            const vn = ball.vx * nx + ball.vy * ny;
            if (vn < 0) {
              ball.vx -= 1.4 * vn * nx;
              ball.vy -= 1.4 * vn * ny;
            }
          }
        }
      }

      // Flippers (tapered capsule with angular velocity transfer & anti-tunneling sweep check)
      for (const fl of flippers) {
        const rt = runtime.flippers[fl.id];
        if (!rt) continue;
        const tipX = fl.x + Math.cos(rt.angle) * fl.length;
        const tipY = fl.y + Math.sin(rt.angle) * fl.length;
        const cp = closestPointOnSegment(ball.x, ball.y, fl.x, fl.y, tipX, tipY);
        const rPivot = 9;
        const rTip = 5;
        const capRadius = rPivot + (rTip - rPivot) * cp.t;
        const minDist = ball.radius + capRadius;
        const dx = ball.x - cp.x;
        const dy = ball.y - cp.y;
        const dist = Math.hypot(dx, dy);

        if (dist < minDist) {
          let nx = dist > 1e-4 ? dx / dist : 0;
          let ny = dist > 1e-4 ? dy / dist : -1;

          // Prevent a fast-swinging flipper from passing through the ball center and pinning it underneath
          const isActiveStrike = Math.abs(rt.angularVelocity) > 2;
          if (isActiveStrike) {
            const sweepSign = Math.sign(rt.angularVelocity);
            const sweepX = -sweepSign * Math.sin(rt.angle);
            const sweepY = sweepSign * Math.cos(rt.angle);
            const currSide = dx * sweepX + dy * sweepY;
            if (currSide < 0) {
              const prevAngle = prevFlipperAngles[fl.id] ?? rt.angle;
              const prevTipX = fl.x + Math.cos(prevAngle) * fl.length;
              const prevTipY = fl.y + Math.sin(prevAngle) * fl.length;
              const prevCp = closestPointOnSegment(
                ball.x,
                ball.y,
                fl.x,
                fl.y,
                prevTipX,
                prevTipY
              );
              const prevSweepX = -sweepSign * Math.sin(prevAngle);
              const prevSweepY = sweepSign * Math.cos(prevAngle);
              const prevSide =
                (ball.x - prevCp.x) * prevSweepX +
                (ball.y - prevCp.y) * prevSweepY;
              if (prevSide >= -capRadius * 0.7) {
                nx = sweepX;
                ny = sweepY;
              }
            }
          }

          ball.x = cp.x + nx * (minDist + 0.35);
          ball.y = cp.y + ny * (minDist + 0.35);

          // Linear velocity of flipper at contact point: v = omega x r
          const rx = cp.x - fl.x;
          const ry = cp.y - fl.y;
          const surfVx = -rt.angularVelocity * ry;
          const surfVy = rt.angularVelocity * rx;

          const relVx = ball.vx - surfVx;
          const relVy = ball.vy - surfVy;
          const relVn = relVx * nx + relVy * ny;

          if (relVn < 0) {
            const restitution = isActiveStrike ? 0.58 : 0.32;
            const j = -(1 + restitution) * relVn;
            ball.vx += j * nx;
            ball.vy += j * ny;

            // Add realistic surface grip impulse when flipper is swinging into ball
            if (isActiveStrike) {
              const surfVn = surfVx * nx + surfVy * ny;
              if (surfVn > 0) {
                ball.vx += surfVx * 0.22;
                ball.vy += surfVy * 0.22;
              }
            }
          }
          if (fl.triggerId && !hitCooldown.has(`${ball.id}:${fl.id}`)) {
            hitCooldown.add(`${ball.id}:${fl.id}`);
            executeTriggerById(runtime, table, fl.triggerId, soundLibrary);
          }
        }
      }

      // Standup & Drop Targets
      for (const tg of targetElements) {
        const rt = runtime.targets[tg.id];
        if (rt?.dropped) continue;

        const rad = degToRad(tg.angle);
        const half = tg.width / 2;
        const x1 = tg.x - Math.cos(rad) * half;
        const y1 = tg.y - Math.sin(rad) * half;
        const x2 = tg.x + Math.cos(rad) * half;
        const y2 = tg.y + Math.sin(rad) * half;

        const hit = resolveSegmentCollision(ball, x1, y1, x2, y2, 5, 0.72);
        if (hit > 0 && !hitCooldown.has(`${ball.id}:${tg.id}`)) {
          hitCooldown.add(`${ball.id}:${tg.id}`);
          runtime.flashes[tg.id] = 1;
          playElementSound(tg, () => soundEngine.playTarget(), soundLibrary);
          spawnParticles(runtime, tg.x, tg.y, tg.color, 8, 160);
          awardPoints(runtime, tg.points, tg.x, tg.y, tg.color);
          executeTriggerById(runtime, table, tg.triggerId, soundLibrary);
          if (tg.dropTarget && rt) {
            rt.dropped = true;
            rt.resetTimer = tg.rearmDelay ?? 5;
            // Check if all drop targets are down for a bank bonus
            const dropTargets = targetElements.filter((t) => t.dropTarget);
            if (
              dropTargets.length >= 2 &&
              dropTargets.every((t) => runtime.targets[t.id]?.dropped)
            ) {
              awardPoints(runtime, 2500, tg.x, tg.y - 24, '#F59E0B', 'BANK CLEAR!');
              runtime.lastEventText = 'Drop target bank cleared! +2,500';
              for (const dtEl of dropTargets) {
                if (runtime.targets[dtEl.id]) runtime.targets[dtEl.id].resetTimer = 1.6;
              }
            }
          }
        }
      }

      // Spinners
      for (const sp of spinners) {
        const rad = degToRad(sp.angle);
        const half = sp.width / 2;
        const x1 = sp.x - Math.cos(rad) * half;
        const y1 = sp.y - Math.sin(rad) * half;
        const x2 = sp.x + Math.cos(rad) * half;
        const y2 = sp.y + Math.sin(rad) * half;
        const cp = closestPointOnSegment(ball.x, ball.y, x1, y1, x2, y2);
        const dist = Math.hypot(ball.x - cp.x, ball.y - cp.y);
        if (dist < ball.radius + 3 && !hitCooldown.has(`${ball.id}:${sp.id}`)) {
          const speed = Math.hypot(ball.vx, ball.vy);
          if (speed > 60) {
            hitCooldown.add(`${ball.id}:${sp.id}`);
            const rt = runtime.spinners[sp.id];
            if (rt) {
              rt.spinVelocity = Math.min(48, Math.max(rt.spinVelocity, speed * 0.065));
              rt.lastHalfTurn = Math.floor(Math.abs(rt.spinAngle) / Math.PI);
              runtime.flashes[sp.id] = 0.8;
            }
            executeTriggerById(runtime, table, sp.triggerId, soundLibrary);
          }
        }
      }

      // Rollovers (sensor only, no collision deflection, supports shapes & grouping)
      for (const ro of rollovers) {
        const rt = runtime.rollovers[ro.id];
        if (!rt || rt.cooldown > 0) continue;
        if (isBallInRollover(ball, ro)) {
          rt.cooldown = 0.65;
          const nextLit = ro.toggleOnDetect ? !rt.lit : true;
          const timeout = ro.revertTimeout ?? 5;
          rt.lit = nextLit;
          rt.revertTimer = nextLit && timeout > 0 ? timeout : 0;
          runtime.flashes[ro.id] = 0.9;
          playElementSound(ro, () => soundEngine.playRollover(), soundLibrary);
          awardPoints(
            runtime,
            ro.points,
            ro.x,
            ro.y,
            nextLit ? ro.color : ro.startColor && ro.startColor !== 'none' ? ro.startColor : ro.color
          );
          executeTriggerById(runtime, table, ro.triggerId, soundLibrary);

          const groupKey = ro.group?.trim();
          if (groupKey) {
            const groupRollovers = rollovers.filter(
              (r) => (r.group?.trim() ?? '') === groupKey
            );
            if (
              groupRollovers.length >= 1 &&
              groupRollovers.every((r) => runtime.rollovers[r.id]?.lit)
            ) {
              const groupTriggerIds = new Set<string>();
              for (const r of groupRollovers) {
                if (r.groupTriggerId) groupTriggerIds.add(r.groupTriggerId);
                if (runtime.rollovers[r.id]) {
                  runtime.rollovers[r.id].lit = false;
                  runtime.rollovers[r.id].revertTimer = 0;
                }
                runtime.flashes[r.id] = 1;
              }
              if (groupRollovers.length >= 2) {
                runtime.multiplier = Math.min(8, runtime.multiplier + 1);
                addScorePopup(
                  runtime,
                  245,
                  160,
                  `${groupKey} ${runtime.multiplier}x!`,
                  '#10B981'
                );
              }
              runtime.lastEventText = `Group "${groupKey}" completed!`;
              for (const gTrigId of groupTriggerIds) {
                executeTriggerById(runtime, table, gTrigId, soundLibrary);
              }
            }
          } else {
            const ungrouped = rollovers.filter((r) => !(r.group?.trim()));
            if (
              ungrouped.length >= 2 &&
              ungrouped.every((r) => runtime.rollovers[r.id]?.lit)
            ) {
              runtime.multiplier = Math.min(8, runtime.multiplier + 1);
              runtime.lastEventText = `All lanes lit! ${runtime.multiplier}x Multiplier`;
              addScorePopup(runtime, 245, 160, `${runtime.multiplier}x MULTIPLIER!`, '#10B981');
              for (const r of ungrouped) {
                if (runtime.rollovers[r.id]) {
                  runtime.rollovers[r.id].lit = false;
                  runtime.rollovers[r.id].revertTimer = 0;
                }
              }
            }
          }
        }
      }

      // Kickout Saucers
      for (const sc of saucers) {
        const dist = Math.hypot(ball.x - sc.x, ball.y - sc.y);
        if (dist < sc.radius && !hitCooldown.has(`${ball.id}:${sc.id}`)) {
          const speed = Math.hypot(ball.vx, ball.vy);
          if (speed < 900) {
            ball.capturedBy = sc.id;
            ball.captureTimer = 0.5;
            ball.vx = 0;
            ball.vy = 0;
            hitCooldown.add(`${ball.id}:${sc.id}`);
            playElementSound(sc, () => soundEngine.playSaucerCapture(), soundLibrary);
            awardPoints(runtime, sc.points, sc.x, sc.y - sc.radius, sc.color, 'SAUCER');
            runtime.lastEventText = `Saucer Lock! +${(sc.points * runtime.multiplier).toLocaleString()}`;
            executeTriggerById(runtime, table, sc.triggerId, soundLibrary);
            break;
          }
        }
      }

      // Accelerators / Boost Pads
      for (const bs of boosters) {
        const dx = ball.x - bs.x;
        const dy = ball.y - bs.y;
        const rad = degToRad(bs.angle);
        const cos = Math.cos(-rad);
        const sin = Math.sin(-rad);
        const localX = dx * cos - dy * sin;
        const localY = dx * sin + dy * cos;
        if (
          Math.abs(localX) <= bs.width * 0.5 + ball.radius * 0.4 &&
          Math.abs(localY) <= bs.height * 0.5 + ball.radius * 0.4
        ) {
          const dirX = Math.cos(rad);
          const dirY = Math.sin(rad);
          ball.vx += dirX * bs.force * subDt;
          ball.vy += dirY * bs.force * subDt;
          if (!hitCooldown.has(`${ball.id}:${bs.id}`)) {
            hitCooldown.add(`${ball.id}:${bs.id}`);
            const canPlayBoosterSound = (runtime.flashes[bs.id] ?? 0) <= 0.25;
            runtime.flashes[bs.id] = 0.85;
            if (canPlayBoosterSound) {
              playElementSound(bs, () => soundEngine.playBooster(), soundLibrary);
              executeTriggerById(runtime, table, bs.triggerId, soundLibrary);
            }
            if (bs.points > 0 && Math.random() < 0.15) {
              awardPoints(runtime, bs.points, bs.x, bs.y, bs.color);
            }
          }
        }
      }
    }

    // 3. Ball-to-Ball collisions (multi-ball)
    for (let i = 0; i < runtime.balls.length; i++) {
      for (let j = i + 1; j < runtime.balls.length; j++) {
        const b1 = runtime.balls[i];
        const b2 = runtime.balls[j];
        if (b1.capturedBy || b2.capturedBy) continue;
        const dx = b2.x - b1.x;
        const dy = b2.y - b1.y;
        const dist = Math.hypot(dx, dy);
        const minDist = b1.radius + b2.radius;
        if (dist < minDist && dist > 1e-4) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          b1.x -= nx * overlap;
          b1.y -= ny * overlap;
          b2.x += nx * overlap;
          b2.y += ny * overlap;

          const rvx = b2.vx - b1.vx;
          const rvy = b2.vy - b1.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const impulse = -(1 + 0.88) * vn * 0.5;
            b1.vx -= impulse * nx;
            b1.vy -= impulse * ny;
            b2.vx += impulse * nx;
            b2.vy += impulse * ny;
            soundEngine.playWallHit(Math.abs(vn));
          }
        }
      }
    }
  }

  // Record short velocity trails for visual polish
  for (const ball of runtime.balls) {
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 8) ball.trail.shift();
  }

  // Handle drained balls (y > WORLD_HEIGHT + 16)
  for (let i = runtime.balls.length - 1; i >= 0; i--) {
    const ball = runtime.balls[i];
    if (ball.y - ball.radius > WORLD_HEIGHT + 12) {
      runtime.balls.splice(i, 1);
      if (runtime.balls.length === 0) {
        soundEngine.playDrain();
        runtime.tilted = false;
        runtime.tiltMeter = 0;
        runtime.multiplier = 1;
        runtime.comboCount = 0;

        if (runtime.practiceMode) {
          runtime.balls.push(spawnBallInShooter(table.physics.ballRadius));
          runtime.lastEventText = 'Practice ball ready in shooter lane';
        } else if (runtime.ballNumber < runtime.maxBalls) {
          runtime.ballNumber += 1;
          runtime.balls.push(spawnBallInShooter(table.physics.ballRadius));
          runtime.lastEventText = `Ball ${runtime.ballNumber} of ${runtime.maxBalls} ready`;
        } else {
          runtime.gameOver = true;
          runtime.lastEventText = `Game Over — Final Score ${runtime.score.toLocaleString()}`;
        }
      }
    }
  }
}

function resolveSegmentCollision(
  ball: BallState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfThickness: number,
  restitution: number,
  oneWayBlockSide?: 'left' | 'right'
): number {
  const cp = closestPointOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  const dx = ball.x - cp.x;
  const dy = ball.y - cp.y;
  const dist = Math.hypot(dx, dy);
  const minDist = ball.radius + halfThickness;

  if (dist >= minDist || dist < 1e-6) return 0;

  const nx = dx / dist;
  const ny = dy / dist;

  if (oneWayBlockSide) {
    const segDx = x2 - x1;
    const segDy = y2 - y1;
    // Left-hand normal of segment vector (segDx, segDy) is (-segDy, segDx)
    const sideDot = nx * -segDy + ny * segDx;
    if (oneWayBlockSide === 'left' && sideDot <= 0) return 0;
    if (oneWayBlockSide === 'right' && sideDot >= 0) return 0;
  }

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn >= 0) {
    // Ball is already moving away from surface, just push gently out of overlap
    ball.x = cp.x + nx * minDist;
    ball.y = cp.y + ny * minDist;
    return 0;
  }

  ball.x = cp.x + nx * minDist;
  ball.y = cp.y + ny * minDist;

  const impactSpeed = -vn;
  ball.vx -= (1 + restitution) * vn * nx;
  ball.vy -= (1 + restitution) * vn * ny;
  return impactSpeed;
}

function resolveCircleCollision(
  ball: BallState,
  cx: number,
  cy: number,
  radius: number,
  restitution: number
): number {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy);
  const minDist = ball.radius + radius;
  if (dist >= minDist || dist < 1e-6) return 0;

  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const impactSpeed = -vn;
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    return impactSpeed;
  }
  return 0;
}

function isBallInRollover(ball: BallState, ro: RolloverElement): boolean {
  const shape = ro.shape ?? 'circle';
  const dx = ball.x - ro.x;
  const dy = ball.y - ro.y;
  if (shape === 'circle') {
    return Math.hypot(dx, dy) <= ball.radius * 0.85 + ro.radius;
  }

  const rad = -degToRad(ro.angle ?? 0);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  if (shape === 'square') {
    const r = ro.radius + ball.radius * 0.72;
    return Math.abs(lx) <= r && Math.abs(ly) <= r;
  }

  if (shape === 'diamond') {
    const r = ro.radius * 1.15 + ball.radius * 0.85;
    return Math.abs(lx) + Math.abs(ly) <= r;
  }

  // Triangle: vertices (0, -1.15r), (r, 0.85r), (-r, 0.85r)
  const r = ro.radius;
  const verts: Array<[number, number]> = [
    [0, -r * 1.15],
    [r, r * 0.85],
    [-r, r * 0.85],
  ];
  // Check point-in-triangle
  const sign = (p1: [number, number], p2: [number, number], p3: [number, number]) =>
    (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  const pt: [number, number] = [lx, ly];
  const d1 = sign(pt, verts[0], verts[1]);
  const d2 = sign(pt, verts[1], verts[2]);
  const d3 = sign(pt, verts[2], verts[0]);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  if (!(hasNeg && hasPos)) return true;

  // Or distance to triangle edges within ball radius * 0.75
  const pad = ball.radius * 0.75;
  for (let i = 0; i < 3; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % 3];
    const cp = closestPointOnSegment(lx, ly, a[0], a[1], b[0], b[1]);
    if (Math.hypot(lx - cp.x, ly - cp.y) <= pad) return true;
  }
  return false;
}

export function hitTestElement(
  el: TableElement,
  wx: number,
  wy: number
): { hit: boolean; handle?: 'move' | 'p1' | 'p2' | 'p3' | 'rotate' | 'cp'; controlPointIndex?: number } {
  const handleRadius = 11;

  if (el.type === 'wall') {
    if (Math.hypot(wx - el.x1, wy - el.y1) <= handleRadius) return { hit: true, handle: 'p1' };
    if (Math.hypot(wx - el.x2, wy - el.y2) <= handleRadius) return { hit: true, handle: 'p2' };
    if (el.controlPoints) {
      for (let i = 0; i < el.controlPoints.length; i++) {
        const cpPt = el.controlPoints[i];
        if (Math.hypot(wx - cpPt.x, wy - cpPt.y) <= handleRadius) {
          return { hit: true, handle: 'cp', controlPointIndex: i };
        }
      }
    }
    const pts = sampleWallSpline(el, 12);
    const hitRadius = Math.max(10, el.thickness * 0.6 + 5);
    for (let i = 0; i < pts.length - 1; i++) {
      const cp = closestPointOnSegment(wx, wy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      if (Math.hypot(wx - cp.x, wy - cp.y) <= hitRadius) {
        return { hit: true, handle: 'move' };
      }
    }
    return { hit: false };
  }

  if (el.type === 'slingshot') {
    if (Math.hypot(wx - el.x1, wy - el.y1) <= handleRadius) return { hit: true, handle: 'p1' };
    if (Math.hypot(wx - el.x2, wy - el.y2) <= handleRadius) return { hit: true, handle: 'p2' };
    if (Math.hypot(wx - el.x3, wy - el.y3) <= handleRadius) return { hit: true, handle: 'p3' };
    // Point in triangle check
    const area = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) =>
      Math.abs((ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)) / 2);
    const total = area(el.x1, el.y1, el.x2, el.y2, el.x3, el.y3);
    const a1 = area(wx, wy, el.x2, el.y2, el.x3, el.y3);
    const a2 = area(el.x1, el.y1, wx, wy, el.x3, el.y3);
    const a3 = area(el.x1, el.y1, el.x2, el.y2, wx, wy);
    if (Math.abs(total - (a1 + a2 + a3)) < 8) return { hit: true, handle: 'move' };
    return { hit: false };
  }

  if (el.type === 'flipper') {
    const rad = degToRad(el.restAngle);
    const tipX = el.x + Math.cos(rad) * el.length;
    const tipY = el.y + Math.sin(rad) * el.length;
    const cp = closestPointOnSegment(wx, wy, el.x, el.y, tipX, tipY);
    if (Math.hypot(wx - cp.x, wy - cp.y) <= 15) return { hit: true, handle: 'move' };
    return { hit: false };
  }

  if (el.type === 'bumper' || el.type === 'post' || el.type === 'rollover' || el.type === 'saucer') {
    if (el.type === 'saucer') {
      const rad = degToRad(el.ejectAngle);
      const handleX = el.x + Math.cos(rad) * (el.radius + 22);
      const handleY = el.y + Math.sin(rad) * (el.radius + 22);
      if (Math.hypot(wx - handleX, wy - handleY) <= handleRadius) {
        return { hit: true, handle: 'rotate' };
      }
    }
    if (Math.hypot(wx - el.x, wy - el.y) <= el.radius + 6) return { hit: true, handle: 'move' };
    return { hit: false };
  }

  if (el.type === 'spinner' || el.type === 'target') {
    const rad = degToRad(el.angle);
    const rotHandleX = el.x + Math.cos(rad) * (el.width * 0.5 + 18);
    const rotHandleY = el.y + Math.sin(rad) * (el.width * 0.5 + 18);
    if (Math.hypot(wx - rotHandleX, wy - rotHandleY) <= handleRadius) {
      return { hit: true, handle: 'rotate' };
    }
    const half = el.width / 2;
    const cp = closestPointOnSegment(
      wx,
      wy,
      el.x - Math.cos(rad) * half,
      el.y - Math.sin(rad) * half,
      el.x + Math.cos(rad) * half,
      el.y + Math.sin(rad) * half
    );
    if (Math.hypot(wx - cp.x, wy - cp.y) <= 13) return { hit: true, handle: 'move' };
    return { hit: false };
  }

  if (el.type === 'booster') {
    const rad = degToRad(el.angle);
    const rotHandleX = el.x + Math.cos(rad) * (el.width * 0.5 + 20);
    const rotHandleY = el.y + Math.sin(rad) * (el.width * 0.5 + 20);
    if (Math.hypot(wx - rotHandleX, wy - rotHandleY) <= handleRadius) {
      return { hit: true, handle: 'rotate' };
    }
    if (Math.hypot(wx - el.x, wy - el.y) <= Math.max(el.width, el.height) * 0.65) {
      return { hit: true, handle: 'move' };
    }
    return { hit: false };
  }

  return { hit: false };
}
