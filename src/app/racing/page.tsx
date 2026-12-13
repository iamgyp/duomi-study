'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { AppModeControl } from '@/components/AppModeControl';
import { useTranslation } from '@/hooks/useTranslation';
import { NeonRacerGame } from '@/components/racing/NeonRacerGame';

export default function RacingPage() {
  const { t, locale, mounted } = useTranslation();

  if (!mounted) {
    return (
      <main className="min-h-screen bg-[#141820] flex items-center justify-center text-white font-[var(--font-pixel)]">
        <div className="text-2xl">Loading...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#141820] bg-[radial-gradient(#252e3d_1px,transparent_1px)] [background-size:16px_16px] text-white flex flex-col items-center p-3 sm:p-5 font-[var(--font-pixel)]">
      {/* Top Navbar */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 mb-3 bg-[#1F2530] border-3 border-black p-3 rounded-xl shadow-[4px_4px_0_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="px-3 py-1.5 bg-[#374151] hover:bg-[#4B5563] text-white text-xs sm:text-sm font-bold border-2 border-black rounded shadow-[2px_2px_0_rgba(0,0,0,1)] active:translate-y-0.5 active:shadow-none flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Common.backToHome')}</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="text-xl sm:text-2xl">🏎️</span>
            <div>
              <h1 className="text-base sm:text-lg font-black text-sky-300 drop-shadow-[1px_1px_0_rgba(0,0,0,1)]">
                {t('Home.racingTitle')}
              </h1>
              <p className="hidden sm:block text-[11px] text-gray-400 font-sans">
                {locale === 'en'
                  ? 'Casual arcade racer · Tablet split pads, swipe & gyro · Bomb & power-ups'
                  : '课间休闲赛车 · 支持平板分侧/划屏/重力感应 · 炸弹与多种道具'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <AppModeControl variant="header" />
          <ThemeSwitcher />
          <LanguageSwitcher />
        </div>
      </div>

      {/* Racing Game Stage */}
      <div className="w-full flex-1 flex flex-col items-center">
        <NeonRacerGame locale={locale} />
      </div>
    </main>
  );
}
