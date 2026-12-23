export type SurfaceTheme = 'slate' | 'mahogany' | 'steel' | 'emerald';

export type ElementType =
  | 'bumper'
  | 'slingshot'
  | 'flipper'
  | 'wall'
  | 'post'
  | 'spinner'
  | 'target'
  | 'rollover'
  | 'saucer'
  | 'booster';

export interface SoundLibraryItem {
  id: string;
  name: string;
  src: string;
}

export interface BaseElement {
  id: string;
  type: ElementType;
  label?: string;
  color: string;
  opacity?: number; // 0.0 to 1.0 (0 = hidden behind decals)
  customSoundId?: string;
  triggerId?: string; // Optional TriggerComponent ID called when activated/hit
}

export interface PopBumperElement extends BaseElement {
  type: 'bumper';
  x: number;
  y: number;
  radius: number;
  kickForce: number;
  points: number;
}

export interface SlingshotElement extends BaseElement {
  type: 'slingshot';
  // Triangle vertices; edge p1 -> p2 is the active kicking rubber face
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3: number;
  y3: number;
  kickForce: number;
  points: number;
}

export interface FlipperElement extends BaseElement {
  type: 'flipper';
  x: number; // pivot X
  y: number; // pivot Y
  side: 'left' | 'right';
  length: number;
  restAngle: number; // degrees relative to horizontal right (0)
  activeAngle: number; // degrees
  strength: number;
}

export interface SplinePoint {
  x: number;
  y: number;
}

export interface WallElement extends BaseElement {
  type: 'wall';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  controlPoints?: SplinePoint[];
  thickness: number;
  restitution: number;
  oneWay?: boolean; // blocks only when hitting from oneWaySide (default 'left')
  oneWaySide?: 'left' | 'right';
}

export interface PostElement extends BaseElement {
  type: 'post';
  x: number;
  y: number;
  radius: number;
  restitution: number;
}

export interface SpinnerElement extends BaseElement {
  type: 'spinner';
  x: number;
  y: number;
  width: number;
  angle: number; // degrees
  points: number;
}

export interface TargetElement extends BaseElement {
  type: 'target';
  x: number;
  y: number;
  width: number;
  angle: number; // degrees
  points: number;
  dropTarget: boolean;
  rearmDelay?: number; // seconds (default 5)
}

export type RolloverShape = 'circle' | 'square' | 'triangle' | 'diamond';

export interface RolloverElement extends BaseElement {
  type: 'rollover';
  x: number;
  y: number;
  radius: number;
  points: number;
  letter?: string;
  shape?: RolloverShape;
  angle?: number;
  startColor?: string; // 'none', hex color, or undefined (default dark slate)
  borderColor?: string; // 'none', hex color, or undefined (default auto)
  revertTimeout?: number; // seconds before reverting to start state (default 5, 0 = off)
  toggleOnDetect?: boolean; // toggle between start & finish on each detection
  group?: string;
  groupTriggerId?: string;
}

export interface SaucerElement extends BaseElement {
  type: 'saucer';
  x: number;
  y: number;
  radius: number;
  ejectAngle: number; // degrees (-90 = straight up, 90 = straight down)
  ejectSpeed: number;
  points: number;
  spinSpeed?: number; // degrees/sec rotation speed of eject angle
}

export interface BoosterElement extends BaseElement {
  type: 'booster';
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number; // direction of acceleration in degrees
  force: number;
  points: number;
}

export type TableElement =
  | PopBumperElement
  | SlingshotElement
  | FlipperElement
  | WallElement
  | PostElement
  | SpinnerElement
  | TargetElement
  | RolloverElement
  | SaucerElement
  | BoosterElement;

export interface PhysicsSettings {
  gravity: number; // px/s^2 (default ~780)
  ballRadius: number; // default 11
  flipperPower: number; // multiplier 0.6 - 1.5
  bumperElasticity: number; // multiplier 0.6 - 1.5
  friction: number; // air/surface drag 0.996 - 0.9998
  plungerStrength: number; // 700 - 1500
}

export type DecalMaskShape =
  | 'none'
  | 'rounded'
  | 'circle'
  | 'diamond'
  | 'triangle'
  | 'hexagon'
  | 'star'
  | 'capsule'
  | 'table';

export interface DecalLibraryItem {
  id: string;
  name: string;
  src: string;
  width: number;
  height: number;
  theme: string;
}

export interface PlayfieldDecal {
  id: string;
  name: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  opacity: number; // 0.1 to 1.0
  tintColor?: string;
  tintMode?: 'tint' | 'solid';
  maskShape?: DecalMaskShape;
  maskInverted?: boolean;
  layer?: 'under' | 'over';
  locked?: boolean;
}

export type TriggerBuiltinSound =
  | 'chime'
  | 'multiball'
  | 'saucer'
  | 'bumper'
  | 'target';

export type TriggerAction =
  | {
      id: string;
      type: 'add_ball';
      x: number;
      y: number;
      vx?: number;
      vy?: number;
    }
  | {
      id: string;
      type: 'add_extra_balls';
      amount: number;
    }
  | {
      id: string;
      type: 'play_sound';
      soundId?: string;
      builtinSound?: TriggerBuiltinSound;
    }
  | {
      id: string;
      type: 'flash_message';
      text: string;
      color: string;
      duration?: number;
      x?: number;
      y?: number;
    }
  | {
      id: string;
      type: 'set_multiplier';
      multiplierValue: number;
      duration: number;
    };

export interface TriggerComponent {
  id: string;
  name: string;
  actions: TriggerAction[];
}

export interface TableConfig {
  id: string;
  name: string;
  author: string;
  tagline?: string;
  category?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard' | 'Sandbox';
  theme: SurfaceTheme;
  width: number; // Logical world width (520)
  height: number; // Logical world height (860)
  physics: PhysicsSettings;
  elements: TableElement[];
  decals?: PlayfieldDecal[];
  triggers?: TriggerComponent[];
  shooterLaneEditable?: boolean;
}

export interface BallState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  trail: Array<{ x: number; y: number }>;
  capturedBy?: string; // saucer id
  captureTimer: number;
}

export interface FlipperRuntime {
  angle: number; // current angle in radians
  angularVelocity: number; // rad/s
}

export interface SpinnerRuntime {
  spinAngle: number; // visual/phase angle
  spinVelocity: number;
  lastHalfTurn: number;
}

export interface TargetRuntime {
  dropped: boolean;
  flashTimer: number;
  resetTimer: number;
}

export interface RolloverRuntime {
  lit: boolean;
  cooldown: number;
  revertTimer: number;
}

export interface ScorePopup {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  age: number;
  maxAge: number;
}

export interface HitFlash {
  elementId: string;
  intensity: number; // 0..1
}

export interface FlashMessage {
  id: string;
  text: string;
  color: string;
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

export interface GameRuntime {
  balls: BallState[];
  score: number;
  highScore: number;
  ballNumber: number;
  maxBalls: number;
  multiplier: number;
  scoreMultiplierValue: number;
  scoreMultiplierTimer: number;
  comboCount: number;
  comboTimer: number;
  practiceMode: boolean;
  gameOver: boolean;
  tilted: boolean;
  tiltMeter: number; // 0..100
  nudgeOffset: { x: number; y: number };
  plungerPull: number; // 0..1
  plungerCharging: boolean;
  leftFlipperPressed: boolean;
  rightFlipperPressed: boolean;
  flippers: Record<string, FlipperRuntime>;
  spinners: Record<string, SpinnerRuntime>;
  targets: Record<string, TargetRuntime>;
  rollovers: Record<string, RolloverRuntime>;
  saucers: Record<string, { angle: number }>;
  flashes: Record<string, number>;
  popups: ScorePopup[];
  flashMessages: FlashMessage[];
  triggerCooldowns: Record<string, number>;
  particles: Particle[];
  lastEventText: string;
}
