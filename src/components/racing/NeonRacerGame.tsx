'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  NeonRacerEngine,
  type PointerControlKey,
  type RacerFinalStats,
  type RacerHudSnapshot,
} from '@/lib/racing/engine';
import { CAR_COLORS, getSavedCarColor, saveCarColor } from '@/lib/racing/car-colors';

interface NeonRacerGameProps {
  locale: 'zh' | 'en';
}

const INITIAL_HUD: RacerHudSnapshot = {
  mode: 'start',
  score: 0,
  bestScore: 0,
  speedKmh: 0,
  hp: 3,
  nitro: 60,
  shield: false,
  magnetSeconds: 0,
  doubleSeconds: 0,
  slowmoSeconds: 0,
  ghostSeconds: 0,
  rushSeconds: 0,
  laneAlert: null,
};

const TABLET_MODE_KEY = 'duomi_neon_racer_tablet_mode_v1';
const SWIPE_MODE_KEY = 'duomi_neon_racer_swipe_mode_v1';
const GYRO_INVERT_KEY = 'duomi_neon_racer_gyro_invert_v1';

function getInitialGyroInvert(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(GYRO_INVERT_KEY) === 'on';
  } catch {
    return false;
  }
}

function getInitialTabletMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(TABLET_MODE_KEY);
    if (saved === 'on') return true;
    if (saved === 'off') return false;
  } catch {
    // Ignore storage restrictions
  }
  return window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

function getInitialSwipeMode(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = localStorage.getItem(SWIPE_MODE_KEY);
    if (saved === 'off') return false;
  } catch {
    // Ignore storage restrictions
  }
  return true;
}

function readScreenTiltDegrees(e: DeviceOrientationEvent): number | null {
  if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return null;

  const rawScreenAngle =
    window.screen?.orientation?.angle ??
    (window as Window & { orientation?: number }).orientation ??
    0;
  const angle = ((Number(rawScreenAngle) % 360) + 360) % 360;
  const theta = (angle * Math.PI) / 180;

  const b = (e.beta * Math.PI) / 180;
  const g = (e.gamma * Math.PI) / 180;

  // Project world gravity onto the device's natural (x, y) plane to avoid Euler gimbal lock
  const gx = Math.cos(b) * Math.sin(g);
  const gy = -Math.sin(b);
  const gScreenRight = Math.max(-1, Math.min(1, gx * Math.cos(theta) - gy * Math.sin(theta)));

  return (Math.asin(gScreenRight) * 180) / Math.PI;
}

export function NeonRacerGame({ locale }: NeonRacerGameProps) {
  const isEn = locale === 'en';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NeonRacerEngine | null>(null);

  const [carColor, setCarColor] = useState<string>(getSavedCarColor);
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(true);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [tabletMode, setTabletMode] = useState<boolean>(getInitialTabletMode);
  const [swipeEnabled, setSwipeEnabled] = useState<boolean>(getInitialSwipeMode);
  const [gyroEnabled, setGyroEnabled] = useState<boolean>(false);
  const [gyroInvert, setGyroInvert] = useState<boolean>(getInitialGyroInvert);
  const [gyroHint, setGyroHint] = useState<string>('');
  const [tiltIndicator, setTiltIndicator] = useState<number>(0);

  const [hud, setHud] = useState<RacerHudSnapshot>(INITIAL_HUD);
  const [finalStats, setFinalStats] = useState<RacerFinalStats | null>(null);

  const dragRef = useRef<{ pointerId: number | null; lastX: number }>({
    pointerId: null,
    lastX: 0,
  });
  const gyroZeroRef = useRef<number | null>(0);
  const gyroSmoothRef = useRef<number>(0);
  const gyroInvertRef = useRef<boolean>(gyroInvert);
  const gyroSignalReceivedRef = useRef<boolean>(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new NeonRacerEngine(
      canvas,
      {
        onHudChange: (snapshot) => setHud(snapshot),
        onGameOver: (stats) => setFinalStats(stats),
        onToggleBgmShortcut: () => setBgmEnabled((prev) => !prev),
      },
      'zh'
    );
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setLocale(locale);
  }, [locale]);

  useEffect(() => {
    engineRef.current?.setCarColor(carColor);
    saveCarColor(carColor);
  }, [carColor]);

  useEffect(() => {
    engineRef.current?.setBgmEnabled(bgmEnabled);
  }, [bgmEnabled]);

  useEffect(() => {
    engineRef.current?.setSfxEnabled(sfxEnabled);
  }, [sfxEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(TABLET_MODE_KEY, tabletMode ? 'on' : 'off');
    } catch {
      // Ignore storage restrictions
    }
  }, [tabletMode]);

  useEffect(() => {
    try {
      localStorage.setItem(SWIPE_MODE_KEY, swipeEnabled ? 'on' : 'off');
    } catch {
      // Ignore storage restrictions
    }
  }, [swipeEnabled]);

  useEffect(() => {
    gyroInvertRef.current = gyroInvert;
    try {
      localStorage.setItem(GYRO_INVERT_KEY, gyroInvert ? 'on' : 'off');
    } catch {
      // Ignore storage restrictions
    }
  }, [gyroInvert]);

  useEffect(() => {
    if (!gyroEnabled) {
      gyroSmoothRef.current = 0;
      engineRef.current?.setTiltSteer(0);
      return;
    }

    gyroZeroRef.current = 0;
    gyroSmoothRef.current = 0;
    gyroSignalReceivedRef.current = false;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      const raw = readScreenTiltDegrees(e);
      if (raw === null || Number.isNaN(raw)) return;

      if (!gyroSignalReceivedRef.current) {
        gyroSignalReceivedRef.current = true;
        setGyroHint('');
      }

      if (gyroZeroRef.current === null) {
        gyroZeroRef.current = raw;
      }

      const delta = raw - gyroZeroRef.current;
      const deadzone = 2.5;
      const maxTilt = 18;
      let targetSteer = 0;
      if (Math.abs(delta) >= deadzone) {
        const norm = Math.min(1, (Math.abs(delta) - deadzone) / (maxTilt - deadzone));
        targetSteer = Math.sign(delta) * norm;
      }
      if (gyroInvertRef.current) {
        targetSteer = -targetSteer;
      }

      const smoothed = gyroSmoothRef.current * 0.45 + targetSteer * 0.55;
      const finalSteer = Math.abs(smoothed) < 0.02 && targetSteer === 0 ? 0 : smoothed;
      gyroSmoothRef.current = finalSteer;

      engineRef.current?.setTiltSteer(finalSteer);
      setTiltIndicator(finalSteer);
    };

    const handleScreenRotate = () => {
      gyroZeroRef.current = 0;
      gyroSmoothRef.current = 0;
    };

    const screenOrientation = window.screen?.orientation;
    window.addEventListener('deviceorientation', handleOrientation);
    window.addEventListener('orientationchange', handleScreenRotate);
    screenOrientation?.addEventListener?.('change', handleScreenRotate);

    const noSignalTimer = setTimeout(() => {
      if (!gyroSignalReceivedRef.current) {
        setGyroHint(isEn ? 'No gyro sensor signal detected' : '未检测到陀螺仪信号');
      }
    }, 1500);

    return () => {
      clearTimeout(noSignalTimer);
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('orientationchange', handleScreenRotate);
      screenOrientation?.removeEventListener?.('change', handleScreenRotate);
      engineRef.current?.setTiltSteer(0);
    };
  }, [gyroEnabled, isEn]);

  const handleToggleGyro = useCallback(async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      setGyroHint('');
      setTiltIndicator(0);
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setGyroHint(isEn ? 'Gyro unsupported on this device' : '当前设备不支持重力感应');
      return;
    }

    const OrientationApi = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof OrientationApi.requestPermission === 'function') {
      try {
        const result = await OrientationApi.requestPermission();
        if (result !== 'granted') {
          setGyroHint(isEn ? 'Gyro permission denied' : '未获得陀螺仪授权');
          return;
        }
      } catch {
        setGyroHint(isEn ? 'Gyro permission request failed' : '陀螺仪授权失败');
        return;
      }
    }

    setGyroHint('');
    setGyroEnabled(true);
  }, [gyroEnabled, isEn]);

  const handleCalibrateGyro = () => {
    gyroZeroRef.current = null;
    gyroSmoothRef.current = 0;
    setTiltIndicator(0);
    engineRef.current?.setTiltSteer(0);
  };

  const handleStart = () => {
    dragRef.current.pointerId = null;
    setFinalStats(null);
    engineRef.current?.start();
  };

  const handlePauseToggle = () => {
    dragRef.current.pointerId = null;
    engineRef.current?.togglePause();
  };

  const holdHandlers = (key: PointerControlKey) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
      engineRef.current?.setPointerHold(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      engineRef.current?.setPointerHold(key, false);
    },
    onPointerCancel: () => engineRef.current?.setPointerHold(key, false),
    onLostPointerCapture: () => engineRef.current?.setPointerHold(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const playAreaSwipeHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!swipeEnabled || hud.mode !== 'playing') return;
      if (dragRef.current.pointerId !== null) return;
      if ((e.target as HTMLElement | null)?.closest('button, a, input, textarea, select')) return;

      e.preventDefault();
      dragRef.current = { pointerId: e.pointerId, lastX: e.clientX };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!swipeEnabled || hud.mode !== 'playing') return;
      if (dragRef.current.pointerId !== e.pointerId) return;
      const canvasRect = canvasRef.current?.getBoundingClientRect();
      const scaleX = canvasRect && canvasRect.width > 0 ? 480 / canvasRect.width : 1;
      const dx = (e.clientX - dragRef.current.lastX) * scaleX;
      dragRef.current.lastX = e.clientX;
      engineRef.current?.steerDragDelta(dx);
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragRef.current.pointerId === e.pointerId) {
        dragRef.current.pointerId = null;
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragRef.current.pointerId === e.pointerId) {
        dragRef.current.pointerId = null;
      }
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragRef.current.pointerId === e.pointerId) {
        dragRef.current.pointerId = null;
      }
    },
  };

  const compactTouchButtons: { key: PointerControlKey; label: string; isBoost?: boolean }[] = [
    { key: 'left', label: isEn ? '◀ Left' : '◀ 左转' },
    { key: 'brake', label: isEn ? 'Brake' : '刹车' },
    { key: 'boost', label: isEn ? '⚡ Nitro' : '⚡ 氮气', isBoost: true },
    { key: 'right', label: isEn ? 'Right ▶' : '右转 ▶' },
  ];

  const modeChipClass = (active: boolean) =>
    `px-2.5 py-1 rounded-lg text-xs font-bold border-2 border-black cursor-pointer transition-all shadow-[2px_2px_0_rgba(0,0,0,0.85)] active:translate-y-0.5 ${
      active
        ? 'bg-sky-500 text-slate-950'
        : 'bg-[#1F2530] text-slate-200 hover:bg-[#2A3342]'
    }`;

  return (
    <div className="flex flex-col items-center gap-2.5 w-full flex-1 select-none font-sans">
      {/* Control Mode Toolbar (Tablet split-pad, Canvas swipe, Gyro tilt) */}
      <div className="w-full max-w-4xl flex flex-wrap items-center justify-center gap-2 bg-[#1A202B] border-2 border-black rounded-xl px-3 py-2 shadow-[4px_4px_0_rgba(0,0,0,0.65)]">
        <button
          type="button"
          onClick={() => setTabletMode((v) => !v)}
          className={modeChipClass(tabletMode)}
        >
          {isEn
            ? `Tablet Pads: ${tabletMode ? 'ON' : 'OFF'}`
            : `平板双手模式: ${tabletMode ? '开' : '关'}`}
        </button>

        <button
          type="button"
          onClick={() => setSwipeEnabled((v) => !v)}
          className={modeChipClass(swipeEnabled)}
        >
          {isEn
            ? `Swipe Steer: ${swipeEnabled ? 'ON' : 'OFF'}`
            : `划屏控向: ${swipeEnabled ? '开' : '关'}`}
        </button>

        <button
          type="button"
          onClick={handleToggleGyro}
          className={modeChipClass(gyroEnabled)}
        >
          {isEn
            ? `Gyro Tilt: ${gyroEnabled ? 'ON' : 'OFF'}`
            : `重力感应: ${gyroEnabled ? '开' : '关'}`}
        </button>

        {gyroEnabled && (
          <>
            <button
              type="button"
              onClick={handleCalibrateGyro}
              className="px-2.5 py-1 rounded-lg text-xs font-bold border-2 border-black bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow-[2px_2px_0_rgba(0,0,0,0.85)] active:translate-y-0.5"
            >
              {isEn ? 'Calibrate' : '校准中心'}
            </button>
            <button
              type="button"
              onClick={() => setGyroInvert((v) => !v)}
              className={modeChipClass(gyroInvert)}
            >
              {isEn
                ? `Invert: ${gyroInvert ? 'ON' : 'OFF'}`
                : `方向反转: ${gyroInvert ? '开' : '关'}`}
            </button>
            <div
              className="relative w-20 h-3 rounded-full bg-slate-800 border border-slate-600 overflow-hidden"
              title={isEn ? 'Tilt indicator' : '倾斜方向指示'}
            >
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-500" />
              <div
                className="absolute top-0.5 bottom-0.5 w-2.5 -translate-x-1/2 rounded-full bg-sky-400 transition-[left] duration-75"
                style={{ left: `${50 + tiltIndicator * 42}%` }}
              />
            </div>
          </>
        )}

        {gyroHint && <span className="text-xs font-bold text-amber-300">{gyroHint}</span>}
      </div>

      {/* Main Play Area: Split Left/Right Tablet Pads + Stage + Side Swipe Margins */}
      <div
        {...playAreaSwipeHandlers}
        className={`${
          tabletMode
            ? 'flex flex-wrap md:flex-nowrap items-center justify-center gap-3 w-full flex-1'
            : 'flex flex-col items-center justify-center gap-2.5 w-full flex-1'
        } ${swipeEnabled && hud.mode === 'playing' ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}
      >
        {/* Left Hand Tablet Pad: Steering */}
        {tabletMode && (
          <div className="order-2 md:order-1 flex-1 md:flex-none md:w-36 lg:w-40 flex flex-col gap-2">
            <div className="text-[11px] font-bold text-slate-400 text-center hidden md:block">
              {isEn ? 'LEFT HAND · STEER' : '左手 · 方向控制'}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                {...holdHandlers('left')}
                className="flex-1 h-16 md:h-28 rounded-2xl border-2 border-black bg-[#1F2530] hover:bg-[#2A3342] active:bg-sky-600 text-white font-extrabold text-base md:text-lg cursor-pointer touch-none shadow-[4px_4px_0_rgba(0,0,0,0.85)] active:translate-y-0.5 flex flex-col items-center justify-center"
              >
                <span>◀</span>
                <span className="text-xs mt-0.5">{isEn ? 'LEFT' : '左转'}</span>
              </button>
              <button
                type="button"
                {...holdHandlers('right')}
                className="flex-1 h-16 md:h-28 rounded-2xl border-2 border-black bg-[#1F2530] hover:bg-[#2A3342] active:bg-sky-600 text-white font-extrabold text-base md:text-lg cursor-pointer touch-none shadow-[4px_4px_0_rgba(0,0,0,0.85)] active:translate-y-0.5 flex flex-col items-center justify-center"
              >
                <span>▶</span>
                <span className="text-xs mt-0.5">{isEn ? 'RIGHT' : '右转'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Center Racing Stage */}
        <div className={tabletMode ? 'order-1 md:order-2 basis-full md:basis-auto flex justify-center' : 'w-full flex justify-center'}>
          <div className="relative w-full max-w-[min(420px,calc(70vh*2/3))] aspect-[2/3] rounded-2xl overflow-hidden border-4 border-black bg-[#111827] shadow-[8px_8px_0_rgba(0,0,0,0.85)]">
            <canvas
              ref={canvasRef}
              width={480}
              height={720}
              className="block w-full h-full"
            />

            {/* HUD */}
            <div className="absolute inset-x-3 top-3 flex justify-between items-start gap-2 pointer-events-none">
              <div className="bg-[#0b0f1a]/80 backdrop-blur-md border border-slate-400/25 rounded-lg px-2.5 py-1.5 tabular-nums text-slate-50">
                <div className="text-[10px] tracking-wider uppercase text-slate-400">SCORE</div>
                <div className="text-lg font-extrabold leading-tight">{hud.score}</div>
                <div className="text-[10px] tracking-wider uppercase text-slate-400 mt-0.5">
                  BEST: {hud.bestScore}
                </div>
              </div>

              <div className="bg-[#0b0f1a]/80 backdrop-blur-md border border-slate-400/25 rounded-lg px-2.5 py-1.5 tabular-nums text-center text-slate-50">
                <div className="text-[10px] tracking-wider uppercase text-slate-400">SPEED</div>
                <div className="text-lg font-extrabold leading-tight">
                  {hud.speedKmh} <span className="text-[11px] font-semibold text-slate-400">km/h</span>
                </div>
                <div className="flex justify-center gap-1 mt-1">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className={`w-3.5 h-2.5 rounded-sm transition-opacity ${
                        idx < hud.hp
                          ? 'bg-emerald-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]'
                          : 'bg-slate-700 opacity-45'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                <div className="flex gap-1 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setBgmEnabled((v) => !v)}
                    className="bg-[#0b0f1a]/85 hover:bg-sky-500/20 border border-slate-400/35 hover:border-sky-400 text-slate-100 rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors"
                    title={isEn ? 'Toggle Music (M)' : '背景音乐开关 (M)'}
                  >
                    {isEn ? (bgmEnabled ? 'BGM: On' : 'BGM: Off') : bgmEnabled ? '音乐: 开' : '音乐: 关'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSfxEnabled((v) => !v)}
                    className="bg-[#0b0f1a]/85 hover:bg-sky-500/20 border border-slate-400/35 hover:border-sky-400 text-slate-100 rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors"
                    title={isEn ? 'Toggle SFX' : '音效开关'}
                  >
                    {isEn ? (sfxEnabled ? 'SFX: On' : 'SFX: Off') : sfxEnabled ? '音效: 开' : '音效: 关'}
                  </button>
                  <button
                    type="button"
                    onClick={handlePauseToggle}
                    className="bg-[#0b0f1a]/85 hover:bg-sky-500/20 border border-slate-400/35 hover:border-sky-400 text-slate-100 rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors"
                    title={isEn ? 'Pause (P)' : '暂停 (P)'}
                  >
                    {isEn ? 'Pause' : '暂停'}
                  </button>
                </div>

                <div className="bg-[#0b0f1a]/80 backdrop-blur-md border border-slate-400/25 rounded-lg px-2.5 py-1.5 text-slate-50">
                  <div className="text-[10px] tracking-wider uppercase text-slate-400">NITRO (SPACE)</div>
                  <div className="w-28 h-2 rounded-full bg-slate-400/20 overflow-hidden mt-1">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-400 to-rose-500 transition-[width] duration-75"
                      style={{ width: `${hud.nitro}%` }}
                    />
                  </div>
                </div>

                {(hud.shield ||
                  hud.magnetSeconds > 0 ||
                  hud.doubleSeconds > 0 ||
                  hud.slowmoSeconds > 0 ||
                  hud.ghostSeconds > 0 ||
                  hud.rushSeconds > 0) && (
                  <div className="flex flex-wrap justify-end gap-1 max-w-36">
                    {hud.shield && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-emerald-400 text-emerald-400 bg-[#0b0f1a]/85">
                        {isEn ? 'Shield' : '护盾'}
                      </span>
                    )}
                    {hud.magnetSeconds > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-purple-400 text-purple-300 bg-[#0b0f1a]/85">
                        {isEn ? `Magnet ${hud.magnetSeconds.toFixed(1)}s` : `磁铁 ${hud.magnetSeconds.toFixed(1)}s`}
                      </span>
                    )}
                    {hud.doubleSeconds > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-amber-400 text-amber-300 bg-[#0b0f1a]/85">
                        {isEn ? `2x Score ${hud.doubleSeconds.toFixed(1)}s` : `双倍 ${hud.doubleSeconds.toFixed(1)}s`}
                      </span>
                    )}
                    {hud.slowmoSeconds > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-cyan-400 text-cyan-300 bg-[#0b0f1a]/85">
                        {isEn ? `Slow ${hud.slowmoSeconds.toFixed(1)}s` : `缓速 ${hud.slowmoSeconds.toFixed(1)}s`}
                      </span>
                    )}
                    {hud.ghostSeconds > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-fuchsia-400 text-fuchsia-300 bg-[#0b0f1a]/85">
                        {isEn ? `Ghost ${hud.ghostSeconds.toFixed(1)}s` : `幽灵 ${hud.ghostSeconds.toFixed(1)}s`}
                      </span>
                    )}
                    {hud.rushSeconds > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-rose-400 text-rose-300 bg-[#0b0f1a]/85">
                        {isEn ? `Rush ${hud.rushSeconds.toFixed(1)}s` : `狂飙 ${hud.rushSeconds.toFixed(1)}s`}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Lane Change Screen Reminder */}
            {hud.mode === 'playing' && hud.laneAlert && (
              <div className="absolute inset-x-0 top-[94px] flex justify-center pointer-events-none px-3">
                <div className="px-4 py-1.5 rounded-full bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-400 border-2 border-black text-slate-950 text-sm font-black tracking-wide shadow-[0_6px_18px_rgba(250,204,21,0.65)] animate-pulse">
                  {hud.laneAlert === 'left'
                    ? isEn
                      ? '⚠ CAR TURNING LEFT ◀'
                      : '⚠ 前方车辆左转变道 ◀'
                    : hud.laneAlert === 'right'
                      ? isEn
                        ? '⚠ CAR TURNING RIGHT ▶'
                        : '⚠ 前方车辆右转变道 ▶'
                      : isEn
                        ? '⚠ CARS CHANGING LANES ◀▶'
                        : '⚠ 前方多车转弯变道 ◀▶'}
                </div>
              </div>
            )}

            {/* Start Overlay */}
            {hud.mode === 'start' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center bg-[#090d18]/80 backdrop-blur-sm">
                <h2 className="text-3xl font-black tracking-wide mb-1.5 bg-gradient-to-br from-sky-400 via-slate-50 to-rose-500 bg-clip-text text-transparent">
                  {isEn ? 'NEON RACER' : '极速漂移'}
                </h2>
                <p className="text-slate-400 text-xs sm:text-sm mb-3.5">
                  {isEn
                    ? 'Dodge traffic · Near-miss boost · Instant power-ups'
                    : '躲避车流 · 极限超车 · 撞击道具即时生效'}
                </p>

                <div className="flex flex-wrap justify-center gap-2.5 mb-3.5">
                  {CAR_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setCarColor(c.hex)}
                      title={isEn ? c.en : c.zh}
                      aria-label={isEn ? c.en : c.zh}
                      aria-pressed={carColor === c.hex}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                        carColor === c.hex
                          ? 'border-slate-900 ring-2 ring-white scale-[1.14] shadow-[0_0_14px_rgba(255,255,255,0.5)]'
                          : 'border-slate-800/70 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>

                <div className="w-full max-w-[300px] bg-slate-900/85 border border-slate-400/20 rounded-xl px-3.5 py-2.5 mb-4 text-xs text-slate-300 text-left leading-relaxed space-y-1">
                  <div>
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-700 border border-slate-400/35 text-[11px] font-mono text-white">
                      A/D
                    </kbd>{' '}
                    /{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-700 border border-slate-400/35 text-[11px] font-mono text-white">
                      ←/→
                    </kbd>{' '}
                    {isEn ? 'Steer' : '左右转向'} ·{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-700 border border-slate-400/35 text-[11px] font-mono text-white">
                      Space
                    </kbd>{' '}
                    {isEn ? 'Nitro' : '氮气'}
                  </div>
                  <div className="text-emerald-300">
                    {isEn
                      ? 'Tablet: Split pads · Screen/side swipe · Gyro tilt'
                      : '平板操控：分侧按键 · 画面/两侧空白划屏 · 重力感应'}
                  </div>
                  <div className="text-sky-300">
                    {isEn
                      ? 'Items: Bomb · Shield · Magnet · Repair · 2x · Slow · Ghost · Rush'
                      : '道具：炸弹 · 护盾 · 磁铁 · 维修 · 双倍 · 子弹时间 · 幽灵 · 狂飙'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleStart}
                  className="border-none rounded-xl px-7 py-3 text-base font-extrabold tracking-wide text-[#0b0f1a] bg-gradient-to-br from-sky-400 to-blue-400 cursor-pointer shadow-[0_10px_28px_rgba(56,189,248,0.35)] hover:-translate-y-0.5 active:translate-y-0 transition-transform"
                >
                  {isEn ? 'Start Race' : '开始比赛'}
                </button>
              </div>
            )}

            {/* Pause Overlay */}
            {hud.mode === 'paused' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#090d18]/80 backdrop-blur-sm">
                <h2 className="text-3xl font-black mb-1.5 text-white">{isEn ? 'PAUSED' : '比赛暂停'}</h2>
                <p className="text-slate-400 text-xs sm:text-sm mb-5">
                  {isEn ? 'Press P or click Resume' : '按 P 或点击下方按钮继续'}
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handlePauseToggle}
                    className="border-none rounded-xl px-6 py-2.5 text-sm font-extrabold text-[#0b0f1a] bg-gradient-to-br from-sky-400 to-blue-400 cursor-pointer"
                  >
                    {isEn ? 'Resume' : '继续'}
                  </button>
                  <button
                    type="button"
                    onClick={handleStart}
                    className="rounded-xl px-5 py-2.5 text-sm font-bold text-slate-100 bg-slate-800 border border-slate-400/35 hover:border-sky-400 cursor-pointer"
                  >
                    {isEn ? 'Restart' : '重新开始'}
                  </button>
                </div>
              </div>
            )}

            {/* Game Over Overlay */}
            {hud.mode === 'gameover' && finalStats && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#090d18]/85 backdrop-blur-sm">
                {finalStats.isNewRecord && (
                  <div className="px-3 py-1 mb-2.5 rounded-full bg-yellow-400/20 border border-yellow-400/60 text-yellow-300 text-xs font-bold">
                    {isEn ? 'NEW RECORD!' : '新纪录！'}
                  </div>
                )}
                <h2 className="text-3xl font-black mb-4 text-white">{isEn ? 'RACE OVER' : '比赛结束'}</h2>

                <div className="grid grid-cols-2 gap-2.5 w-full max-w-[300px] mb-5">
                  <div className="bg-slate-900/85 border border-slate-400/20 rounded-xl p-2.5 text-white">
                    <div className="text-[10px] text-slate-400 uppercase">{isEn ? 'Score' : '最终得分'}</div>
                    <strong className="block text-xl text-sky-400 mt-0.5">{finalStats.score}</strong>
                  </div>
                  <div className="bg-slate-900/85 border border-slate-400/20 rounded-xl p-2.5 text-white">
                    <div className="text-[10px] text-slate-400 uppercase">{isEn ? 'Distance' : '行驶距离'}</div>
                    <strong className="block text-xl text-sky-400 mt-0.5">{finalStats.distance} m</strong>
                  </div>
                  <div className="bg-slate-900/85 border border-slate-400/20 rounded-xl p-2.5 text-white">
                    <div className="text-[10px] text-slate-400 uppercase">{isEn ? 'Top Speed' : '最高时速'}</div>
                    <strong className="block text-xl text-sky-400 mt-0.5">{finalStats.topSpeedKmh} km/h</strong>
                  </div>
                  <div className="bg-slate-900/85 border border-slate-400/20 rounded-xl p-2.5 text-white">
                    <div className="text-[10px] text-slate-400 uppercase">{isEn ? 'Near Misses' : '极限超车'}</div>
                    <strong className="block text-xl text-sky-400 mt-0.5">
                      {isEn ? finalStats.nearMissCount : `${finalStats.nearMissCount} 次`}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleStart}
                  className="border-none rounded-xl px-7 py-3 text-base font-extrabold text-[#0b0f1a] bg-gradient-to-br from-sky-400 to-blue-400 cursor-pointer shadow-[0_10px_28px_rgba(56,189,248,0.35)]"
                >
                  {isEn ? 'Play Again' : '再来一局'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Hand Tablet Pad: Boost / Gas / Brake */}
        {tabletMode && (
          <div className="order-3 md:order-3 flex-1 md:flex-none md:w-36 lg:w-40 flex flex-col gap-2">
            <div className="text-[11px] font-bold text-slate-400 text-center hidden md:block">
              {isEn ? 'RIGHT HAND · SPEED' : '右手 · 加速与氮气'}
            </div>
            <button
              type="button"
              {...holdHandlers('boost')}
              className="w-full h-14 md:h-16 rounded-2xl border-2 border-black bg-rose-600 hover:bg-rose-500 active:bg-rose-400 text-white font-extrabold text-sm md:text-base cursor-pointer touch-none shadow-[4px_4px_0_rgba(0,0,0,0.85)] active:translate-y-0.5"
            >
              {isEn ? '⚡ NITRO' : '⚡ 氮气冲刺'}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                {...holdHandlers('gas')}
                className="flex-1 h-12 md:h-14 rounded-xl border-2 border-black bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-500 text-white font-bold text-xs md:text-sm cursor-pointer touch-none shadow-[3px_3px_0_rgba(0,0,0,0.85)] active:translate-y-0.5"
              >
                {isEn ? '▲ GAS' : '▲ 加速'}
              </button>
              <button
                type="button"
                {...holdHandlers('brake')}
                className="flex-1 h-12 md:h-14 rounded-xl border-2 border-black bg-[#1F2530] hover:bg-[#2A3342] active:bg-amber-600 text-white font-bold text-xs md:text-sm cursor-pointer touch-none shadow-[3px_3px_0_rgba(0,0,0,0.85)] active:translate-y-0.5"
              >
                {isEn ? '▼ BRAKE' : '▼ 刹车'}
              </button>
            </div>
          </div>
        )}

        {/* Classic Bottom Controls (when Tablet Mode is OFF) */}
        {!tabletMode && (
          <div className="flex w-full max-w-[min(420px,calc(70vh*2/3))] gap-2">
            {compactTouchButtons.map((btn) => (
              <button
                key={btn.key}
                type="button"
                {...holdHandlers(btn.key)}
                className={`flex-1 h-11 rounded-xl border-2 border-black font-bold text-sm text-white cursor-pointer touch-none active:translate-y-0.5 shadow-[3px_3px_0_rgba(0,0,0,0.85)] ${
                  btn.isBoost
                    ? 'bg-rose-600 hover:bg-rose-500 active:bg-rose-400'
                    : 'bg-[#1F2530] hover:bg-[#2A3342] active:bg-sky-600'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
