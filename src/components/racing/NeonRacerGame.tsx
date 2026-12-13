'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  NeonRacerEngine,
  type PointerControlKey,
  type RacerFinalStats,
  type RacerHudSnapshot,
} from '@/lib/racing/engine';

interface NeonRacerGameProps {
  locale: 'zh' | 'en';
}

const CAR_COLORS = [
  { hex: '#ef4444', zh: '烈焰红', en: 'Blaze Red' },
  { hex: '#38bdf8', zh: '极光蓝', en: 'Aurora Cyan' },
  { hex: '#facc15', zh: '闪电黄', en: 'Bolt Yellow' },
  { hex: '#a855f7', zh: '幻影紫', en: 'Phantom Violet' },
] as const;

const INITIAL_HUD: RacerHudSnapshot = {
  mode: 'start',
  score: 0,
  bestScore: 0,
  speedKmh: 0,
  hp: 3,
  nitro: 60,
  shield: false,
  magnetSeconds: 0,
};

export function NeonRacerGame({ locale }: NeonRacerGameProps) {
  const isEn = locale === 'en';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NeonRacerEngine | null>(null);

  const [carColor, setCarColor] = useState<string>('#ef4444');
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(true);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [hud, setHud] = useState<RacerHudSnapshot>(INITIAL_HUD);
  const [finalStats, setFinalStats] = useState<RacerFinalStats | null>(null);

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
  }, [carColor]);

  useEffect(() => {
    engineRef.current?.setBgmEnabled(bgmEnabled);
  }, [bgmEnabled]);

  useEffect(() => {
    engineRef.current?.setSfxEnabled(sfxEnabled);
  }, [sfxEnabled]);

  const handleStart = () => {
    setFinalStats(null);
    engineRef.current?.start();
  };

  const handlePauseToggle = () => {
    engineRef.current?.togglePause();
  };

  const holdHandlers = (key: PointerControlKey) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      engineRef.current?.setPointerHold(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      engineRef.current?.setPointerHold(key, false);
    },
    onPointerCancel: () => engineRef.current?.setPointerHold(key, false),
    onPointerLeave: () => engineRef.current?.setPointerHold(key, false),
  });

  const touchButtons: { key: PointerControlKey; label: string; isBoost?: boolean }[] = [
    { key: 'left', label: isEn ? '◀ Left' : '◀ 左转' },
    { key: 'brake', label: isEn ? 'Brake' : '刹车' },
    { key: 'boost', label: isEn ? '⚡ Nitro' : '⚡ 氮气', isBoost: true },
    { key: 'right', label: isEn ? 'Right ▶' : '右转 ▶' },
  ];

  return (
    <div className="flex flex-col items-center gap-2.5 w-full select-none font-sans">
      <div className="relative w-full max-w-[440px] aspect-[2/3] max-h-[74vh] rounded-2xl overflow-hidden border-4 border-black bg-[#111827] shadow-[8px_8px_0_rgba(0,0,0,0.85)]">
        <canvas ref={canvasRef} width={480} height={720} className="block w-full h-full" />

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

            {(hud.shield || hud.magnetSeconds > 0) && (
              <div className="flex flex-wrap justify-end gap-1 max-w-28">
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
              </div>
            )}
          </div>
        </div>

        {/* Start Overlay */}
        {hud.mode === 'start' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#090d18]/80 backdrop-blur-sm">
            <h2 className="text-3xl font-black tracking-wide mb-1.5 bg-gradient-to-br from-sky-400 via-slate-50 to-rose-500 bg-clip-text text-transparent">
              {isEn ? 'NEON RACER' : '极速漂移'}
            </h2>
            <p className="text-slate-400 text-xs sm:text-sm mb-4">
              {isEn
                ? 'Dodge traffic · Near-miss boost · Instant power-ups'
                : '躲避车流 · 极限超车 · 撞击道具即时生效'}
            </p>

            <div className="flex gap-2.5 mb-4">
              {CAR_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setCarColor(c.hex)}
                  aria-label={isEn ? c.en : c.zh}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                    carColor === c.hex
                      ? 'border-white scale-[1.14] shadow-[0_0_14px_rgba(255,255,255,0.5)]'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>

            <div className="w-full max-w-[300px] bg-slate-900/85 border border-slate-400/20 rounded-xl px-3.5 py-3 mb-4 text-xs text-slate-300 text-left leading-relaxed space-y-1">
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
                  W/S
                </kbd>{' '}
                {isEn ? 'Gas/Brake' : '加速/刹车'}
              </div>
              <div>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-700 border border-slate-400/35 text-[11px] font-mono text-white">
                  Space
                </kbd>{' '}
                {isEn ? 'Nitro' : '氮气'} ·{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-700 border border-slate-400/35 text-[11px] font-mono text-white">
                  P
                </kbd>{' '}
                {isEn ? 'Pause' : '暂停'} ·{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-700 border border-slate-400/35 text-[11px] font-mono text-white">
                  M
                </kbd>{' '}
                {isEn ? 'Music' : '音乐'}
              </div>
              <div className="text-sky-300">
                {isEn
                  ? 'Items: Bomb blast · Shield · Magnet · Repair'
                  : '道具：炸弹炸飞前车 · 护盾免伤 · 吸铁石 · 维修包'}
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

      {/* Touch / Pointer Controls */}
      <div className="flex w-full max-w-[440px] gap-2">
        {touchButtons.map((btn) => (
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
    </div>
  );
}
