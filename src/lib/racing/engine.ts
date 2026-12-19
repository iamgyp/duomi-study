import { RacerAudioController } from './audio';

export type RacerMode = 'start' | 'playing' | 'paused' | 'gameover';
export type PointerControlKey = 'left' | 'right' | 'gas' | 'brake' | 'boost';
export type PickupKind =
  | 'coin'
  | 'nitro'
  | 'bomb'
  | 'shield'
  | 'magnet'
  | 'repair'
  | 'double'
  | 'slowmo'
  | 'ghost'
  | 'rush';

export type LaneAlertDirection = 'left' | 'right' | 'both' | null;

export interface RacerHudSnapshot {
  mode: RacerMode;
  score: number;
  bestScore: number;
  speedKmh: number;
  hp: number;
  nitro: number;
  shield: boolean;
  magnetSeconds: number;
  doubleSeconds: number;
  slowmoSeconds: number;
  ghostSeconds: number;
  rushSeconds: number;
  laneAlert: LaneAlertDirection;
}

export interface RacerFinalStats {
  score: number;
  distance: number;
  topSpeedKmh: number;
  nearMissCount: number;
  isNewRecord: boolean;
}

interface TrafficCar {
  lane: number;
  targetLane: number;
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  color: string;
  nearMissed: boolean;
  phased: boolean;
  tilt: number;
  laneChangeDelay: number;
  signalTimer: number;
}

interface BlastedCar {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  vx: number;
  vy: number;
  angle: number;
  vr: number;
  life: number;
  maxLife: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface PickupItem {
  x: number;
  y: number;
  r: number;
  kind: PickupKind;
  pulse: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface PopupText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const CANVAS_W = 480;
const CANVAS_H = 720;
const ROAD_X = 70;
const ROAD_W = CANVAS_W - ROAD_X * 2;
const LANE_COUNT = 4;
const LANE_W = ROAD_W / LANE_COUNT;
const BEST_KEY = 'duomi_neon_racer_best_v1';

const TRAFFIC_TYPES = [
  { w: 46, h: 70, minSpeed: 120, maxSpeed: 210, colors: ['#60a5fa', '#34d399', '#fb923c', '#e2e8f0'] },
  { w: 44, h: 72, minSpeed: 170, maxSpeed: 260, colors: ['#f472b6', '#22d3ee', '#facc15'] },
  { w: 52, h: 100, minSpeed: 90, maxSpeed: 150, colors: ['#94a3b8', '#f87171', '#fbbf24'] },
] as const;

const PICKUP_DEFS: Record<PickupKind, { color: string; label: string; weight: number; attractable: boolean }> = {
  coin: { color: '#facc15', label: '$', weight: 10, attractable: true },
  nitro: { color: '#38bdf8', label: 'N', weight: 10, attractable: true },
  bomb: { color: '#f97316', label: 'B', weight: 9, attractable: false },
  shield: { color: '#34d399', label: 'S', weight: 7, attractable: false },
  magnet: { color: '#c084fc', label: 'M', weight: 7, attractable: false },
  repair: { color: '#4ade80', label: '+', weight: 5, attractable: false },
  double: { color: '#f59e0b', label: '2X', weight: 7, attractable: true },
  slowmo: { color: '#06b6d4', label: 'T', weight: 6, attractable: false },
  ghost: { color: '#e879f9', label: 'G', weight: 6, attractable: false },
  rush: { color: '#fb7185', label: 'R', weight: 65, attractable: false },
};

function readBestScore(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const val = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(val: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BEST_KEY, String(Math.floor(val)));
  } catch {
    // Ignore storage restrictions
  }
}

function laneCenter(laneIdx: number): number {
  return ROAD_X + LANE_W * (laneIdx + 0.5);
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill = true): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  if (fill) c.fill();
}

export interface NeonRacerCallbacks {
  onHudChange: (hud: RacerHudSnapshot) => void;
  onGameOver: (stats: RacerFinalStats) => void;
  onToggleBgmShortcut: () => void;
}

/** 4-lane arcade racing engine with trigger-on-pickup power-ups and synthwave audio. */
export class NeonRacerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: NeonRacerCallbacks;
  private audio: RacerAudioController;
  private locale: 'zh' | 'en' = 'zh';

  private rafId: number | null = null;
  private lastTime = 0;
  private destroyed = false;

  private keys: Record<string, boolean> = Object.create(null);
  private touchState: Record<PointerControlKey, boolean> = {
    left: false,
    right: false,
    gas: false,
    brake: false,
    boost: false,
  };
  private tiltSteer = 0;
  private dragDeltaX = 0;

  private playerColor = '#ef4444';
  private bestScore = readBestScore();

  private mode: RacerMode = 'start';
  private score = 0;
  private distance = 0;
  private speed = 280;
  private topSpeedKmh = 0;
  private nearMissCount = 0;
  private hp = 3;
  private invulnTimer = 0;
  private shield = false;
  private magnetTimer = 0;
  private doubleScoreTimer = 0;
  private slowmoTimer = 0;
  private ghostTimer = 0;
  private rushTimer = 0;
  private nitro = 60;
  private boosting = false;
  private roadScroll = 0;
  private spawnTimer = 0;
  private pickupTimer = 0.7;
  private shakeTimer = 0;

  private player = {
    x: laneCenter(1),
    y: CANVAS_H - 125,
    w: 46,
    h: 74,
    vx: 0,
    tilt: 0,
  };

  private traffic: TrafficCar[] = [];
  private blastedCars: BlastedCar[] = [];
  private shockwaves: Shockwave[] = [];
  private pickups: PickupItem[] = [];
  private particles: Particle[] = [];
  private popups: PopupText[] = [];

  private lastHudPush = 0;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;

  constructor(canvas: HTMLCanvasElement, callbacks: NeonRacerCallbacks, locale: 'zh' | 'en') {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D canvas context unavailable');
    }
    this.canvas = canvas;
    this.ctx = context;
    this.callbacks = callbacks;
    this.locale = locale;
    this.audio = new RacerAudioController(
      () => this.mode === 'playing',
      () => this.boosting || this.rushTimer > 0
    );

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => {
      this.keys[e.code] = false;
    };
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);

    this.pushHud(0, true);
    this.render();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  setLocale(locale: 'zh' | 'en'): void {
    this.locale = locale;
  }

  setCarColor(color: string): void {
    this.playerColor = color;
    this.render();
  }

  setPointerHold(key: PointerControlKey, pressed: boolean): void {
    this.touchState[key] = pressed;
  }

  setTiltSteer(value: number): void {
    this.tiltSteer = Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0));
  }

  steerDragDelta(deltaCanvasX: number): void {
    if (this.mode !== 'playing' || !Number.isFinite(deltaCanvasX)) return;
    this.dragDeltaX += deltaCanvasX;
  }

  private clearTouchInputs(): void {
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.gas = false;
    this.touchState.brake = false;
    this.touchState.boost = false;
    this.dragDeltaX = 0;
  }

  setSfxEnabled(enabled: boolean): void {
    this.audio.setSfxEnabled(enabled);
  }

  setBgmEnabled(enabled: boolean): void {
    this.audio.setBgmEnabled(enabled);
  }

  start(): void {
    this.mode = 'playing';
    this.score = 0;
    this.distance = 0;
    this.speed = 300;
    this.topSpeedKmh = 0;
    this.nearMissCount = 0;
    this.hp = 3;
    this.invulnTimer = 0;
    this.shield = false;
    this.magnetTimer = 0;
    this.doubleScoreTimer = 0;
    this.slowmoTimer = 0;
    this.ghostTimer = 0;
    this.rushTimer = 0;
    this.nitro = 60;
    this.boosting = false;
    this.roadScroll = 0;
    this.spawnTimer = 0.6;
    this.pickupTimer = 0.7;
    this.shakeTimer = 0;
    this.player.x = laneCenter(1);
    this.player.vx = 0;
    this.player.tilt = 0;
    this.traffic = [];
    this.blastedCars = [];
    this.shockwaves = [];
    this.pickups = [];
    this.particles = [];
    this.popups = [];
    this.clearTouchInputs();

    this.pushHud(Math.round(this.speed * 0.42), true);
    this.render();
    this.audio.ensureAudio();
    this.audio.startBgm(true);
    this.audio.playTone(330, 0.14, 'triangle', 0.08, 660);
  }

  togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.clearTouchInputs();
      this.audio.stopBgm();
      this.pushHud(Math.round(this.speed * 0.42), true);
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.lastTime = performance.now();
      this.audio.startBgm(false);
      this.pushHud(Math.round(this.speed * 0.42), true);
    }
  }

  destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    this.audio.destroy();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys[e.code] = true;

    if (e.code === 'KeyP' || e.code === 'Escape') {
      this.togglePause();
    } else if (e.code === 'KeyM') {
      this.callbacks.onToggleBgmShortcut();
    } else if ((e.code === 'Enter' || e.code === 'Space') && this.mode === 'start') {
      this.start();
    } else if ((e.code === 'Enter' || e.code === 'KeyR') && this.mode === 'gameover') {
      this.start();
    }
  }

  private loop(now: number): void {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt, now);
    this.render();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private addPopup(x: number, y: number, text: string, color = '#facc15'): void {
    this.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  private spawnParticles(x: number, y: number, color: string, count = 12, speedScale = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (40 + Math.random() * 160) * speedScale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 2 + Math.random() * 4,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  private spawnTraffic(): void {
    const difficulty = Math.min(1, this.distance / 2800);
    const blockedNearTop = new Set<number>();
    for (const car of this.traffic) {
      if (car.y < 190) {
        blockedNearTop.add(car.lane);
        blockedNearTop.add(car.targetLane);
      }
    }
    const freeLanes: number[] = [];
    for (let l = 0; l < LANE_COUNT; l++) {
      if (!blockedNearTop.has(l)) freeLanes.push(l);
    }
    if (freeLanes.length <= 1) return;

    const lane = freeLanes[Math.floor(Math.random() * freeLanes.length)];
    const typeIdx = Math.random() < 0.25 ? 2 : Math.random() < 0.55 ? 0 : 1;
    const spec = TRAFFIC_TYPES[typeIdx];
    const color = spec.colors[Math.floor(Math.random() * spec.colors.length)];
    const baseSpd = spec.minSpeed + Math.random() * (spec.maxSpeed - spec.minSpeed);
    const speed = baseSpd * (1 + difficulty * 0.35);
    const changeChance = 0.45 + difficulty * 0.25;
    const laneChangeDelay = Math.random() < changeChance ? 0.05 + Math.random() * 0.35 : Number.POSITIVE_INFINITY;

    this.traffic.push({
      lane,
      targetLane: lane,
      x: laneCenter(lane),
      y: -spec.h,
      w: spec.w,
      h: spec.h,
      speed,
      color,
      nearMissed: false,
      phased: false,
      tilt: 0,
      laneChangeDelay,
      signalTimer: 0,
    });
  }

  private addScore(points: number): number {
    const gained = points * (this.doubleScoreTimer > 0 ? 2 : 1);
    this.score += gained;
    return gained;
  }

  private tryStartLaneChange(car: TrafficCar): void {
    const candidates = [car.lane - 1, car.lane + 1].filter((l) => l >= 0 && l < LANE_COUNT);
    if (candidates.length === 0) return;
    if (candidates.length === 2 && Math.random() < 0.5) {
      candidates.reverse();
    }

    for (const nextLane of candidates) {
      let laneBusy = false;
      const bandLanes = new Set<number>([nextLane]);

      for (const other of this.traffic) {
        if (other === car) continue;
        const dy = Math.abs(other.y - car.y);
        if (dy < 125 && (other.lane === nextLane || other.targetLane === nextLane)) {
          laneBusy = true;
          break;
        }
        if (dy < 165) {
          bandLanes.add(other.lane);
          bandLanes.add(other.targetLane);
        }
      }

      // Never block all lanes in a vertical band so the player always has an escape route
      if (!laneBusy && bandLanes.size < LANE_COUNT) {
        const relSpeed = Math.max(180, this.speed - car.speed);
        car.targetLane = nextLane;
        car.signalTimer = Math.max(0.35, Math.min(0.85, 220 / relSpeed));
        car.laneChangeDelay = 1.4 + Math.random() * 1.4;
        if (car.y > -20 && car.y < this.player.y) {
          this.audio.playTone(880, 0.045, 'sine', 0.025, 660);
        }
        this.pushHud(Math.round(this.speed * 0.42), true);
        return;
      }
    }

    car.laneChangeDelay = 0.15;
  }

  private pickPickupKind(): PickupKind {
    const entries = (Object.entries(PICKUP_DEFS) as [PickupKind, (typeof PICKUP_DEFS)[PickupKind]][]).map(
      ([kind, def]) => [kind, kind === 'repair' && this.hp < 3 ? 10 : def.weight] as const
    );
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    let r = Math.random() * total;
    for (const [kind, w] of entries) {
      r -= w;
      if (r <= 0) return kind;
    }
    return 'coin';
  }

  private spawnPickup(): boolean {
    if (this.pickups.length >= 18) return false;

    const safeLanes: number[] = [];
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      const px = laneCenter(lane);
      const hasCar = this.traffic.some(
        (car) => (car.lane === lane || car.targetLane === lane) && car.y < 110
      );
      if (hasCar) continue;
      const hasPickup = this.pickups.some(
        (item) => Math.abs(item.x - px) < 20 && item.y < 55
      );
      if (!hasPickup) safeLanes.push(lane);
    }
    if (safeLanes.length === 0) return false;

    const lane = safeLanes[Math.floor(Math.random() * safeLanes.length)];
    this.pickups.push({
      x: laneCenter(lane),
      y: -30,
      r: 15,
      kind: this.pickPickupKind(),
      pulse: 0,
    });
    return true;
  }

  private blastTrafficCar(car: TrafficCar, originX: number): void {
    const side = car.x === originX ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(car.x - originX);
    this.blastedCars.push({
      x: car.x,
      y: car.y,
      w: car.w,
      h: car.h,
      color: car.color,
      vx: side * (220 + Math.random() * 200),
      vy: -(380 + Math.random() * 240),
      angle: 0,
      vr: side * (5 + Math.random() * 5),
      life: 0.65,
      maxLife: 0.65,
    });
    this.spawnParticles(car.x, car.y, '#f97316', 14, 1.3);
    this.spawnParticles(car.x, car.y, '#facc15', 8, 1.0);
  }

  private triggerBomb(x: number, y: number): void {
    const isEn = this.locale === 'en';
    this.shockwaves.push({ x, y, r: 18, maxR: 540, color: '#f97316', life: 0.42, maxLife: 0.42 });
    let blastedCount = 0;
    const cutoffY = this.player.y + this.player.h * 0.7;
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const car = this.traffic[i];
      if (car.y < cutoffY && car.y > -120) {
        this.blastTrafficCar(car, x);
        this.traffic.splice(i, 1);
        blastedCount += 1;
      }
    }
    const baseBonus = blastedCount > 0 ? blastedCount * 80 : 100;
    const bonus = this.addScore(baseBonus);
    this.shakeTimer = 0.35;
    const msg =
      blastedCount > 0
        ? isEn
          ? `BLAST x${blastedCount}! +${bonus}`
          : `炸飞 ${blastedCount} 辆! +${bonus}`
        : isEn
          ? `SHOCKWAVE! +${bonus}`
          : `冲击波! +${bonus}`;
    this.addPopup(x, y - 28, msg, '#fb923c');
    this.spawnParticles(x, y, '#fb923c', 22, 1.4);
    this.audio.playBombSfx();
  }

  private applyPickup(item: PickupItem): void {
    const isEn = this.locale === 'en';
    const { x, y, kind } = item;
    if (kind === 'coin') {
      const gained = this.addScore(100);
      this.addPopup(x, y - 20, `+${gained}`, '#facc15');
      this.spawnParticles(x, y, '#facc15', 10, 0.9);
      this.audio.playTone(740, 0.1, 'triangle', 0.07, 1040);
    } else if (kind === 'nitro') {
      this.nitro = Math.min(100, this.nitro + 35);
      this.addPopup(x, y - 20, '+35% NITRO', '#38bdf8');
      this.spawnParticles(x, y, '#38bdf8', 12, 1.0);
      this.audio.playTone(460, 0.14, 'sine', 0.07, 920);
    } else if (kind === 'bomb') {
      this.triggerBomb(x, y);
    } else if (kind === 'shield') {
      if (this.shield) {
        const gained = this.addScore(120);
        this.addPopup(x, y - 20, isEn ? `SHIELD +${gained}` : `护盾充能 +${gained}`, '#34d399');
      } else {
        this.shield = true;
        this.addPopup(x, y - 20, isEn ? 'SHIELD ON!' : '能量护盾!', '#34d399');
      }
      this.spawnParticles(x, y, '#34d399', 14, 1.0);
      this.audio.playTone(520, 0.16, 'triangle', 0.08, 780);
    } else if (kind === 'magnet') {
      this.magnetTimer = 7.0;
      this.addPopup(x, y - 20, isEn ? 'MAGNET 7s!' : '吸铁石 7s!', '#c084fc');
      this.spawnParticles(x, y, '#c084fc', 14, 1.0);
      this.audio.playTone(400, 0.16, 'sine', 0.07, 820);
    } else if (kind === 'repair') {
      if (this.hp < 3) {
        this.hp += 1;
        this.addPopup(x, y - 20, isEn ? '+1 HP!' : '+1 耐久修复!', '#4ade80');
      } else {
        const gained = this.addScore(150);
        this.addPopup(x, y - 20, isEn ? `FULL HP +${gained}` : `满血 +${gained}`, '#4ade80');
      }
      this.spawnParticles(x, y, '#4ade80', 14, 1.0);
      this.audio.playTone(620, 0.15, 'triangle', 0.08, 980);
    } else if (kind === 'double') {
      this.doubleScoreTimer = 8.0;
      this.addPopup(x, y - 20, isEn ? '2X SCORE 8s!' : '双倍积分 8s!', '#f59e0b');
      this.spawnParticles(x, y, '#f59e0b', 14, 1.0);
      this.audio.playTone(660, 0.18, 'triangle', 0.08, 1320);
    } else if (kind === 'slowmo') {
      this.slowmoTimer = 6.0;
      this.addPopup(x, y - 20, isEn ? 'SLOW-MO 6s!' : '子弹时间 6s!', '#06b6d4');
      this.spawnParticles(x, y, '#06b6d4', 14, 1.0);
      this.audio.playTone(720, 0.22, 'sine', 0.08, 320);
    } else if (kind === 'ghost') {
      this.ghostTimer = 5.0;
      this.addPopup(x, y - 20, isEn ? 'GHOST 5s!' : '幽灵穿透 5s!', '#e879f9');
      this.spawnParticles(x, y, '#e879f9', 14, 1.0);
      this.audio.playTone(540, 0.2, 'sine', 0.08, 860);
    } else if (kind === 'rush') {
      this.rushTimer = 4.5;
      this.nitro = Math.min(100, this.nitro + 25);
      this.addPopup(x, y - 20, isEn ? 'TURBO RUSH!' : '狂飙冲撞 4.5s!', '#fb7185');
      this.spawnParticles(x, y, '#fb7185', 16, 1.2);
      this.audio.playTone(360, 0.22, 'sawtooth', 0.08, 960);
    }
  }

  private triggerGameOver(): void {
    this.mode = 'gameover';
    this.clearTouchInputs();
    const finalScore = Math.floor(this.score);
    let isNewRecord = false;
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      writeBestScore(this.bestScore);
      isNewRecord = true;
    }
    this.audio.stopBgm();
    this.audio.playTone(180, 0.38, 'sawtooth', 0.1, 55);
    this.pushHud(Math.round(this.speed * 0.42), true);
    this.callbacks.onGameOver({
      score: finalScore,
      distance: Math.floor(this.distance),
      topSpeedKmh: Math.floor(this.topSpeedKmh),
      nearMissCount: this.nearMissCount,
      isNewRecord,
    });
  }

  private update(dt: number, now: number): void {
    if (this.mode !== 'playing') return;

    const isEn = this.locale === 'en';
    const left = Boolean(this.keys.ArrowLeft || this.keys.KeyA || this.touchState.left);
    const right = Boolean(this.keys.ArrowRight || this.keys.KeyD || this.touchState.right);
    const up = Boolean(this.keys.ArrowUp || this.keys.KeyW || this.touchState.gas);
    const down = Boolean(this.keys.ArrowDown || this.keys.KeyS || this.touchState.brake);
    const wantBoost = Boolean(this.keys.Space || this.touchState.boost);

    const difficulty = Math.min(1, this.distance / 3200);
    const cruiseSpeed = 340 + difficulty * 230;
    const maxNormalSpeed = 480 + difficulty * 260;
    const minSpeed = 170;

    if (wantBoost && this.nitro > (this.boosting ? 1 : 30)) {
      this.boosting = true;
    } else if (!wantBoost || this.nitro <= 0) {
      this.boosting = false;
    }

    if (this.rushTimer > 0) {
      const targetRush = maxNormalSpeed + 310;
      this.speed += (targetRush - this.speed) * Math.min(1, dt * 7);
      if (Math.random() < 0.9) {
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 20,
          y: this.player.y + this.player.h / 2 + 4,
          vx: (Math.random() - 0.5) * 60,
          vy: 160 + Math.random() * 140,
          size: 4 + Math.random() * 4.5,
          color: Math.random() < 0.5 ? '#fb7185' : '#facc15',
          life: 0.24,
          maxLife: 0.24,
        });
      }
    } else if (this.boosting) {
      this.nitro = Math.max(0, this.nitro - 38 * dt);
      const targetBoost = maxNormalSpeed + 260;
      this.speed += (targetBoost - this.speed) * Math.min(1, dt * 6);
      if (Math.random() < 0.85) {
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 14,
          y: this.player.y + this.player.h / 2 + 4,
          vx: (Math.random() - 0.5) * 40,
          vy: 140 + Math.random() * 120,
          size: 4 + Math.random() * 4,
          color: Math.random() < 0.5 ? '#38bdf8' : '#f43f5e',
          life: 0.22,
          maxLife: 0.22,
        });
      }
    } else {
      this.nitro = Math.min(100, this.nitro + 3.5 * dt);
      if (up) {
        this.speed = Math.min(maxNormalSpeed, this.speed + 240 * dt);
      } else if (down) {
        this.speed = Math.max(minSpeed, this.speed - 420 * dt);
      } else {
        this.speed += (cruiseSpeed - this.speed) * Math.min(1, dt * 2.2);
      }
    }

    const p = this.player;
    const minX = ROAD_X + p.w / 2 + 4;
    const maxX = ROAD_X + ROAD_W - p.w / 2 - 4;
    const digitalSteer = (right ? 1 : 0) - (left ? 1 : 0);
    const steerInput = digitalSteer !== 0 ? digitalSteer : this.tiltSteer;
    const steerAccel = 1850;
    const maxSteerV = 340;

    if (Math.abs(this.dragDeltaX) > 0.01) {
      const clampedDelta = Math.max(-90, Math.min(90, this.dragDeltaX));
      this.dragDeltaX = 0;
      p.x += clampedDelta;
      p.vx = Math.max(-maxSteerV, Math.min(maxSteerV, clampedDelta / Math.max(dt, 0.016)));
    } else {
      this.dragDeltaX = 0;
      if (steerInput !== 0) {
        const targetVx = steerInput * maxSteerV;
        if (digitalSteer !== 0) {
          p.vx += digitalSteer * steerAccel * dt;
          p.vx = Math.max(-maxSteerV, Math.min(maxSteerV, p.vx));
        } else {
          p.vx += (targetVx - p.vx) * Math.min(1, dt * 12);
        }
      } else {
        p.vx *= Math.pow(0.001, dt);
        if (Math.abs(p.vx) < 4) p.vx = 0;
      }
      p.x += p.vx * dt;
    }

    if (p.x < minX) {
      p.x = minX;
      p.vx = 0;
      this.speed = Math.max(minSpeed, this.speed - 140 * dt);
    } else if (p.x > maxX) {
      p.x = maxX;
      p.vx = 0;
      this.speed = Math.max(minSpeed, this.speed - 140 * dt);
    }
    p.tilt = (p.vx / maxSteerV) * 0.14;

    const distDelta = (this.speed * dt) / 14;
    this.distance += distDelta;
    this.addScore(distDelta * (this.boosting || this.rushTimer > 0 ? 2.2 : 1.0));
    this.roadScroll = (this.roadScroll + this.speed * dt) % 60;

    const speedKmh = Math.round(this.speed * 0.42);
    if (speedKmh > this.topSpeedKmh) this.topSpeedKmh = speedKmh;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.doubleScoreTimer > 0) this.doubleScoreTimer = Math.max(0, this.doubleScoreTimer - dt);
    if (this.slowmoTimer > 0) this.slowmoTimer = Math.max(0, this.slowmoTimer - dt);
    if (this.ghostTimer > 0) this.ghostTimer = Math.max(0, this.ghostTimer - dt);
    if (this.rushTimer > 0) this.rushTimer = Math.max(0, this.rushTimer - dt);

    const trafficTimeScale = this.slowmoTimer > 0 ? 0.5 : 1;

    this.spawnTimer -= dt * trafficTimeScale;
    if (this.spawnTimer <= 0) {
      this.spawnTraffic();
      const minInterval = Math.max(0.32, 0.95 - difficulty * 0.52);
      this.spawnTimer = minInterval + Math.random() * 0.35;
    }

    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) {
      const spawned = this.spawnPickup();
      this.pickupTimer = spawned ? 1.0 + Math.random() * 0.8 : 0.2;
    }

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const car = this.traffic[i];
      car.y += (this.speed - car.speed) * trafficTimeScale * dt;

      if (car.targetLane === car.lane) {
        if (car.laneChangeDelay !== Number.POSITIVE_INFINITY) {
          car.laneChangeDelay -= dt * trafficTimeScale;
          if (car.laneChangeDelay <= 0 && car.y > 0 && car.y < p.y - 160) {
            this.tryStartLaneChange(car);
          }
        }
      } else if (car.signalTimer > 0) {
        car.signalTimer = Math.max(0, car.signalTimer - dt * trafficTimeScale);
      } else {
        const targetX = laneCenter(car.targetLane);
        const dxTarget = targetX - car.x;
        const slideSpeed = (160 + difficulty * 65) * trafficTimeScale;
        const step = Math.sign(dxTarget) * Math.min(Math.abs(dxTarget), slideSpeed * dt);
        car.x += step;
        car.tilt = Math.sign(dxTarget) * 0.1;
        if (Math.abs(targetX - car.x) < 0.5) {
          car.x = targetX;
          car.lane = car.targetLane;
          car.tilt = 0;
          this.pushHud(speedKmh, true);
        }
      }

      const hitW = (p.w + car.w) * 0.48;
      const hitH = (p.h + car.h) * 0.45;
      const dx = Math.abs(p.x - car.x);
      const dy = Math.abs(p.y - car.y);

      if (dx < hitW && dy < hitH) {
        if (this.rushTimer > 0) {
          this.shakeTimer = 0.14;
          this.blastTrafficCar(car, p.x);
          this.traffic.splice(i, 1);
          const gained = this.addScore(60);
          this.addPopup(p.x, p.y - 40, isEn ? `SMASH! +${gained}` : `撞飞! +${gained}`, '#fb7185');
          this.audio.playTone(220, 0.14, 'sawtooth', 0.08, 420);
          this.pushHud(speedKmh, true);
          continue;
        }
        if (this.ghostTimer > 0 || car.phased) {
          if (!car.phased) {
            car.phased = true;
            car.nearMissed = true;
            const gained = this.addScore(30);
            this.addPopup(p.x, p.y - 40, isEn ? `PHASE! +${gained}` : `穿透! +${gained}`, '#e879f9');
            this.audio.playTone(680, 0.08, 'sine', 0.05, 960);
          }
          continue;
        }
        if (this.shield) {
          this.shield = false;
          this.invulnTimer = 0.9;
          this.shakeTimer = 0.18;
          this.blastTrafficCar(car, p.x);
          this.traffic.splice(i, 1);
          this.addPopup(p.x, p.y - 40, isEn ? 'SHIELD BLOCK!' : '护盾抵消!', '#34d399');
          this.audio.playTone(320, 0.18, 'triangle', 0.09, 160);
          continue;
        }
        if (this.invulnTimer <= 0) {
          this.hp -= 1;
          this.invulnTimer = 1.4;
          this.shakeTimer = 0.28;
          this.speed = Math.max(180, this.speed * 0.55);
          this.boosting = false;
          this.spawnParticles((p.x + car.x) / 2, (p.y + car.y) / 2, '#f97316', 20, 1.3);
          this.audio.playTone(130, 0.22, 'sawtooth', 0.1, 60);
          this.traffic.splice(i, 1);

          if (this.hp <= 0) {
            this.triggerGameOver();
            return;
          }
          this.pushHud(speedKmh, true);
          continue;
        }
      } else if (!car.nearMissed && car.y > p.y + p.h * 0.35) {
        if (dx < (p.w + car.w) * 0.5 + 24 && dy < (p.h + car.h) * 0.75) {
          car.nearMissed = true;
          this.nearMissCount += 1;
          const gained = this.addScore(50);
          this.nitro = Math.min(100, this.nitro + 15);
          this.addPopup(p.x, p.y - 46, isEn ? `+${gained} NEAR MISS!` : `+${gained} 极限超车!`, '#38bdf8');
          this.audio.playTone(580, 0.09, 'sine', 0.06, 880);
        } else {
          car.nearMissed = true;
        }
      }

      if (car.y > CANVAS_H + 160 || car.y < -320) {
        this.traffic.splice(i, 1);
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.y += this.speed * 0.88 * dt;
      item.pulse += dt * 6;

      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const distSq = dx * dx + dy * dy;

      if (this.magnetTimer > 0 && PICKUP_DEFS[item.kind].attractable && distSq < 250 * 250 && distSq > 1) {
        const dist = Math.sqrt(distSq);
        item.x += (dx / dist) * 480 * dt;
        item.y += (dy / dist) * 480 * dt;
      }

      const hitDx = p.x - item.x;
      const hitDy = p.y - item.y;
      if (hitDx * hitDx + hitDy * hitDy < Math.pow(item.r + p.w * 0.45, 2)) {
        this.applyPickup(item);
        this.pickups.splice(i, 1);
        this.pushHud(speedKmh, true);
        continue;
      }

      if (item.y > CANVAS_H + 60) {
        this.pickups.splice(i, 1);
      }
    }

    for (let i = this.blastedCars.length - 1; i >= 0; i--) {
      const bc = this.blastedCars[i];
      bc.x += bc.vx * dt;
      bc.y += bc.vy * dt;
      bc.angle += bc.vr * dt;
      bc.life -= dt;
      if (bc.life <= 0) this.blastedCars.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      } else {
        const prog = 1 - sw.life / sw.maxLife;
        sw.r = 18 + (sw.maxR - 18) * prog;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 45 * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    if (now - this.lastHudPush >= 65) {
      this.pushHud(speedKmh, false, now);
    }
  }

  private getLaneAlert(): LaneAlertDirection {
    if (this.mode !== 'playing') return null;
    let hasLeft = false;
    let hasRight = false;
    for (const car of this.traffic) {
      if (car.targetLane === car.lane) continue;
      if (car.y < -car.h || car.y > this.player.y + 40) continue;
      if (car.targetLane < car.lane) hasLeft = true;
      else hasRight = true;
    }
    if (hasLeft && hasRight) return 'both';
    if (hasLeft) return 'left';
    if (hasRight) return 'right';
    return null;
  }

  private pushHud(speedKmh: number, force = false, now = performance.now()): void {
    if (!force && now - this.lastHudPush < 65) return;
    this.lastHudPush = now;
    this.callbacks.onHudChange({
      mode: this.mode,
      score: Math.floor(this.score),
      bestScore: this.bestScore,
      speedKmh,
      hp: this.hp,
      nitro: Math.round(this.nitro),
      shield: this.shield,
      magnetSeconds: this.magnetTimer,
      doubleSeconds: this.doubleScoreTimer,
      slowmoSeconds: this.slowmoTimer,
      ghostSeconds: this.ghostTimer,
      rushSeconds: this.rushTimer,
      laneAlert: this.getLaneAlert(),
    });
  }

  private drawCar(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    tilt = 0,
    isPlayer = false,
    braking = false,
    turnSignal: -1 | 0 | 1 = 0
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    roundRect(ctx, -w / 2 + 3, -h / 2 + 5, w, h, 8, true);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-w / 2 - 3, -h / 2 + 10, 4, 14);
    ctx.fillRect(w / 2 - 1, -h / 2 + 10, 4, 14);
    ctx.fillRect(-w / 2 - 3, h / 2 - 24, 4, 14);
    ctx.fillRect(w / 2 - 1, h / 2 - 24, 4, 14);

    ctx.fillStyle = color;
    roundRect(ctx, -w / 2, -h / 2, w, h, 8, true);

    if (isPlayer) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(-4, -h / 2 + 3, 8, h - 6);
    }

    ctx.fillStyle = '#0f172a';
    roundRect(ctx, -w * 0.34, -h * 0.24, w * 0.68, h * 0.42, 5, true);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    roundRect(ctx, -w * 0.28, -h * 0.14, w * 0.56, h * 0.22, 3, true);

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-w * 0.35, -h / 2 + 2, 7, 4);
    ctx.fillRect(w * 0.35 - 7, -h / 2 + 2, 7, 4);

    if (isPlayer) {
      const grad = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - 80);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.26)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.35, -h / 2);
      ctx.lineTo(-w * 0.75, -h / 2 - 80);
      ctx.lineTo(w * 0.75, -h / 2 - 80);
      ctx.lineTo(w * 0.35, -h / 2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = braking ? '#ff1f4b' : '#be123c';
    ctx.fillRect(-w * 0.36, h / 2 - 5, 8, 4);
    ctx.fillRect(w * 0.36 - 8, h / 2 - 5, 8, 4);

    if (turnSignal !== 0 && Math.floor(performance.now() / 110) % 2 === 0) {
      const sigX = turnSignal < 0 ? -w / 2 - 4 : w / 2 - 3;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.beginPath();
      ctx.arc(sigX + 3.5, -h / 2 + 7, 10, 0, Math.PI * 2);
      ctx.arc(sigX + 3.5, h / 2 - 7, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sigX, -h / 2 + 2, 7, 10);
      ctx.fillRect(sigX, h / 2 - 12, 7, 10);
    }

    ctx.restore();
  }

  private drawPickup(item: PickupItem): void {
    const ctx = this.ctx;
    const def = PICKUP_DEFS[item.kind];
    const scale = 1 + Math.sin(item.pulse) * 0.1;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.arc(0, 0, item.r, 0, Math.PI * 2);
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = item.kind === 'bomb' ? '#fef08a' : '#ffffff';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (item.kind === 'bomb') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-1, 2, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(2, -3);
      ctx.lineTo(6, -7);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(7, -8, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'repair') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2.2, -7, 4.4, 14);
      ctx.fillRect(-7, -2.2, 14, 4.4);
    } else if (item.kind === 'shield') {
      ctx.fillStyle = '#0b0f1a';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, -4);
      ctx.lineTo(5, 3);
      ctx.lineTo(0, 8);
      ctx.lineTo(-5, 3);
      ctx.lineTo(-6, -4);
      ctx.closePath();
      ctx.fill();
    } else if (item.kind === 'magnet') {
      ctx.strokeStyle = '#0b0f1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -1, 5.5, 0, Math.PI, false);
      ctx.moveTo(-5.5, -1);
      ctx.lineTo(-5.5, -6);
      ctx.moveTo(5.5, -1);
      ctx.lineTo(5.5, -6);
      ctx.stroke();
    } else if (item.kind === 'slowmo') {
      ctx.strokeStyle = '#0b0f1a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -4.5);
      ctx.moveTo(0, 0);
      ctx.lineTo(3.8, 2);
      ctx.stroke();
    } else if (item.kind === 'ghost') {
      ctx.fillStyle = '#0b0f1a';
      ctx.beginPath();
      ctx.arc(0, -1.5, 5.5, Math.PI, 0, false);
      ctx.lineTo(5.5, 6.5);
      ctx.lineTo(2.8, 4.5);
      ctx.lineTo(0, 6.5);
      ctx.lineTo(-2.8, 4.5);
      ctx.lineTo(-5.5, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(-3, -2, 2, 2);
      ctx.fillRect(1, -2, 2, 2);
    } else if (item.kind === 'rush') {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(1.5, -8);
      ctx.lineTo(-5, 1);
      ctx.lineTo(-0.5, 1);
      ctx.lineTo(-2, 8);
      ctx.lineTo(5, -1);
      ctx.lineTo(0.5, -1);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#0b0f1a';
      ctx.font = item.kind === 'double' ? '900 11px sans-serif' : 'bold 12px sans-serif';
      ctx.fillText(def.label, 0, 1);
    }

    ctx.restore();
  }

  private drawLaneChangeGuide(car: TrafficCar, dir: -1 | 1, pulse: number): void {
    const ctx = this.ctx;
    const targetX = laneCenter(car.targetLane);
    const laneLeft = ROAD_X + car.targetLane * LANE_W + 5;
    const laneBoxW = LANE_W - 10;
    const boxTop = car.y - car.h * 0.65;
    const boxH = car.h * 1.65;

    ctx.save();
    ctx.fillStyle = `rgba(249, 115, 22, ${0.22 + pulse * 0.22})`;
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.75 + pulse * 0.25})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    roundRect(ctx, laneLeft, boxTop, laneBoxW, boxH, 10, true);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(254, 240, 138, ${0.8 + pulse * 0.2})`;
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚠', targetX, car.y + car.h * 0.52);

    const sweep = (performance.now() * 0.005) % 1;
    for (let k = 0; k < 2; k++) {
      const t = (sweep + k * 0.5) % 1;
      const cx = car.x + (targetX - car.x) * t;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.55 + (1 - t) * 0.45})`;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - dir * 7, car.y - 9);
      ctx.lineTo(cx + dir * 5, car.y);
      ctx.lineTo(cx - dir * 7, car.y + 9);
      ctx.stroke();
    }

    ctx.strokeStyle = `rgba(253, 224, 71, ${0.75 + pulse * 0.25})`;
    ctx.lineWidth = 4;
    roundRect(ctx, car.x - car.w / 2 - 6, car.y - car.h / 2 - 6, car.w + 12, car.h + 12, 11, false);
    ctx.stroke();
    ctx.restore();
  }

  private drawLaneChangeBadge(car: TrafficCar, dir: -1 | 1, pulse: number): void {
    if (car.y < -car.h * 0.5 || car.y > CANVAS_H - 20) return;
    const ctx = this.ctx;
    const isEn = this.locale === 'en';
    const label = dir < 0 ? (isEn ? '◀ LEFT TURN' : '◀ 要左转') : isEn ? 'RIGHT TURN ▶' : '要右转 ▶';

    ctx.save();
    ctx.font = '900 13px sans-serif';
    const textW = ctx.measureText(label).width;
    const pillW = textW + 18;
    const pillH = 26;
    const pillX = Math.max(ROAD_X + 4, Math.min(ROAD_X + ROAD_W - pillW - 4, car.x - pillW / 2));
    const preferredY = car.y < 142 ? car.y + car.h / 2 + 10 : car.y - car.h / 2 - pillH - 10;
    const pillY = Math.max(8, Math.min(CANVAS_H - pillH - 8, preferredY));

    ctx.fillStyle = pulse > 0.55 ? '#facc15' : '#fb923c';
    ctx.strokeStyle = '#090d18';
    ctx.lineWidth = 2.5;
    roundRect(ctx, pillX, pillY, pillW, pillH, 999, true);
    ctx.stroke();

    ctx.fillStyle = '#090d18';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    ctx.restore();
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTimer > 0) {
      const mag = this.shakeTimer * 24;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    ctx.fillStyle = '#0f2419';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const postOffset = this.roadScroll % 60;
    for (let y = -60 + postOffset; y < CANVAS_H + 60; y += 60) {
      ctx.fillStyle = '#163826';
      ctx.beginPath();
      ctx.arc(34, y, 14, 0, Math.PI * 2);
      ctx.arc(CANVAS_W - 34, y, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ROAD_X, 0, ROAD_W, CANVAS_H);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(ROAD_X + 8, 0, ROAD_W - 16, CANVAS_H);

    const blockH = 30;
    const curbOffset = this.roadScroll % (blockH * 2);
    for (let y = -blockH * 2 + curbOffset; y < CANVAS_H + blockH; y += blockH) {
      const idx = Math.floor((y - curbOffset) / blockH);
      ctx.fillStyle = idx % 2 === 0 ? '#ef4444' : '#f8fafc';
      ctx.fillRect(ROAD_X - 8, y, 8, blockH);
      ctx.fillRect(ROAD_X + ROAD_W, y, 8, blockH);
    }

    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    const dashOffset = this.roadScroll % 60;
    for (let l = 1; l < LANE_COUNT; l++) {
      const lx = ROAD_X + LANE_W * l - 2;
      for (let y = -60 + dashOffset; y < CANVAS_H + 60; y += 60) {
        ctx.fillRect(lx, y, 4, 30);
      }
    }

    for (const item of this.pickups) {
      this.drawPickup(item);
    }

    const alertPulse = 0.55 + 0.45 * Math.sin(performance.now() * 0.018);
    for (const car of this.traffic) {
      if (car.targetLane !== car.lane) {
        const dir: -1 | 1 = car.targetLane < car.lane ? -1 : 1;
        this.drawLaneChangeGuide(car, dir, alertPulse);
      }
    }

    for (const car of this.traffic) {
      const turnSignal: -1 | 0 | 1 =
        car.targetLane === car.lane ? 0 : car.targetLane < car.lane ? -1 : 1;
      this.drawCar(car.x, car.y, car.w, car.h, car.color, car.tilt, false, false, turnSignal);
    }

    for (const car of this.traffic) {
      if (car.targetLane !== car.lane) {
        const dir: -1 | 1 = car.targetLane < car.lane ? -1 : 1;
        this.drawLaneChangeBadge(car, dir, alertPulse);
      }
    }

    for (const bc of this.blastedCars) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, bc.life / bc.maxLife);
      const sc = 1 + (1 - bc.life / bc.maxLife) * 0.45;
      ctx.translate(bc.x, bc.y);
      ctx.scale(sc, sc);
      ctx.rotate(bc.angle);
      this.drawCar(0, 0, bc.w, bc.h, bc.color, 0, false, false);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    const blinkHide = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0;
    if (!blinkHide) {
      const braking = Boolean(this.keys.ArrowDown || this.keys.KeyS || this.touchState.brake);
      ctx.save();
      if (this.ghostTimer > 0) {
        ctx.globalAlpha = 0.52;
      }
      this.drawCar(
        this.player.x,
        this.player.y,
        this.player.w,
        this.player.h,
        this.playerColor,
        this.player.tilt,
        true,
        braking
      );
      ctx.restore();
    }

    if (this.ghostTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.8)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 44 + Math.sin(performance.now() * 0.012) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.rushTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
      ctx.fillStyle = 'rgba(251, 113, 133, 0.14)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.player.x, this.player.y - this.player.h * 0.68);
      ctx.lineTo(this.player.x + this.player.w * 0.72, this.player.y + this.player.h * 0.48);
      ctx.lineTo(this.player.x - this.player.w * 0.72, this.player.y + this.player.h * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (this.magnetTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 46 + Math.sin(performance.now() * 0.01) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.fillStyle = 'rgba(52, 211, 153, 0.12)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const pop of this.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    const vigColor =
      this.rushTimer > 0
        ? 'rgba(251, 113, 133, 0.24)'
        : this.slowmoTimer > 0
          ? 'rgba(6, 182, 212, 0.2)'
          : this.boosting
            ? 'rgba(56, 189, 248, 0.22)'
            : null;
    if (vigColor) {
      const vig = ctx.createRadialGradient(
        CANVAS_W / 2,
        CANVAS_H / 2,
        CANVAS_W * 0.3,
        CANVAS_W / 2,
        CANVAS_H / 2,
        CANVAS_W * 0.9
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, vigColor);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();
  }
}
