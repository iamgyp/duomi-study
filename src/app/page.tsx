'use client';

import { useState } from 'react';
import Link from 'next/link';
import { DuomiSteve } from '@/components/DuomiSteve';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { AppModeControl } from '@/components/AppModeControl';
import { useTranslation } from '@/hooks/useTranslation';
import { CAR_COLORS, findCarColor, getSavedCarColor, saveCarColor } from '@/lib/racing/car-colors';

export default function Home() {
  const { t, locale, mounted } = useTranslation();
  const [racingColor, setRacingColor] = useState<string>(getSavedCarColor);
  const selectedCarColor = findCarColor(racingColor) ?? CAR_COLORS[0];

  if (!mounted) {
    return (
      <main className="min-h-screen bg-[#8BC34A] flex items-center justify-center">
        <div className="text-white text-2xl">Loading...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#8BC34A] bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] flex flex-col items-center justify-center p-4 sm:p-8 relative overflow-hidden font-[var(--font-pixel)]">
      
      {/* Background Decoration: Clouds */}
      <div className="absolute top-5 sm:top-10 left-5 sm:left-10 w-24 sm:w-32 h-8 sm:h-12 bg-white opacity-80" style={{ boxShadow: '8px 8px 0 rgba(0,0,0,0.1)' }}></div>
      <div className="absolute top-10 sm:top-20 right-5 sm:right-20 w-32 sm:w-48 h-10 sm:h-16 bg-white opacity-80" style={{ boxShadow: '8px 8px 0 rgba(0,0,0,0.1)' }}></div>

      {/* Language Switcher + Theme Switcher + App Mode - Top Right */}
      <div className="absolute top-4 right-4 z-50 flex items-center gap-2">
        <AppModeControl variant="header" />
        <ThemeSwitcher />
        <LanguageSwitcher />
      </div>

      {/* Header Container */}
      <div className="z-10 w-full max-w-4xl text-center mb-8 sm:mb-12">
        <div className="mc-card inline-block p-4 sm:p-8 bg-[#E2E8F0] transform -rotate-1">
          <div className="flex flex-col items-center gap-3 sm:gap-4">
             <div className="border-4 border-black p-1 bg-[#F0A57C]">
                <DuomiSteve className="w-16 h-16 sm:w-24 sm:h-24" />
             </div>
             <h1 className="text-3xl sm:text-5xl md:text-7xl font-bold tracking-tight text-[#333] drop-shadow-[4px_4px_0_rgba(255,255,255,1)]">
               {t('Home.title')}
             </h1>
             <p className="text-sm sm:text-xl text-[#555] font-mono mt-2 bg-white px-3 sm:px-4 py-1 sm:py-2 border-2 border-black -rotate-1 whitespace-pre-line">
               {t('Home.subtitle')}
             </p>
          </div>
        </div>
      </div>

      {/* ── 应用程序模式体验推荐横幅 ── */}
      <div className="w-full max-w-7xl z-10 mb-6">
        <AppModeControl variant="banner" />
      </div>

      {/* Main Menu Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-8 w-full max-w-7xl z-10">
        
        {/* Math Block */}
        <Link href="/math" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#EF4444] hover:bg-[#DC2626] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">🧮</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.mathTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.mathDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.mathBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* Chinese Block */}
        <Link href="/chinese" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#F59E0B] hover:bg-[#D97706] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">📝</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.chineseTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.chineseDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.chineseBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* English Block */}
        <Link href="/english" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#3B82F6] hover:bg-[#2563EB] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">🔤</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.englishTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.englishDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.englishBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* History Block */}
        <Link href="/history" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#10B981] hover:bg-[#059669] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">📊</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.historyTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.historyDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.historyBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* Achievements Block */}
        <Link href="/achievements" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#9C27B0] hover:bg-[#7B1FA2] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">🏆</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.achievementTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.achievementDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.achievementBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* Wrong Answers Block */}
        <Link href="/wrong-answers" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#EF4444] hover:bg-[#DC2626] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">📕</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.wrongAnswerTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.wrongAnswerDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.wrongAnswerBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* Leaderboard Block */}
        <Link href="/leaderboard" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#FF9800] hover:bg-[#F57C00] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">🏅</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.leaderboardTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.leaderboardDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.leaderboardBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* Daily Challenge Block */}
        <Link href="/daily-challenge" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#00BCD4] hover:bg-[#0097A7] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">📅</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.dailyChallengeTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.dailyChallengeDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.dailyChallengeBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* Typing Game Block */}
        <Link href="/typing" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#6366F1] hover:bg-[#4F46E5] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">⌨️</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.typingTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.typingDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.typingBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* CAD Blueprint Studio Block */}
        <Link href="/cad" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#0284C7] hover:bg-[#0369A1] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">📐</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.cadTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.cadDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.cadBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* Memory Temple Block */}
        <Link href="/memory" className="group">
          <div className="mc-card h-full p-4 sm:p-6 bg-[#8B5CF6] hover:bg-[#7C3AED] transition-transform hover:-translate-y-2 relative overflow-hidden">
             <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12">🏛️</div>
             <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.memoryTitle')}</h2>
             <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
               {t('Home.memoryDesc')}
             </p>
             <div className="mt-4 sm:mt-6 inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
               {t('Home.memoryBtn')} &rarr;
             </div>
          </div>
        </Link>

        {/* Neon Racer Block */}
        <div className="group mc-card h-full p-4 sm:p-6 bg-[#F43F5E] hover:bg-[#E11D48] transition-transform hover:-translate-y-2 relative overflow-hidden flex flex-col justify-between">
          <Link
            href="/racing"
            aria-label={t('Home.racingTitle')}
            className="absolute inset-0 z-0"
          />
          <div className="absolute top-2 right-2 text-3xl sm:text-4xl opacity-50 rotate-12 pointer-events-none">🏎️</div>
          <div className="pointer-events-none">
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4 drop-shadow-md">{t('Home.racingTitle')}</h2>
            <p className="text-white/90 text-base sm:text-lg leading-relaxed font-sans whitespace-pre-line">
              {t('Home.racingDesc')}
            </p>
          </div>

          <div className="mt-4 sm:mt-5 flex flex-col gap-3">
            <div className="relative z-10 inline-flex flex-wrap items-center gap-2 bg-black/25 border-2 border-black/40 rounded-lg px-2.5 py-2 w-fit">
              <span className="text-xs font-sans font-bold text-white/95">
                {t('Home.racingColorLabel')}:
              </span>
              <div className="flex items-center gap-1.5">
                {CAR_COLORS.map((c) => {
                  const active = racingColor === c.hex;
                  const label = locale === 'en' ? c.en : c.zh;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => {
                        setRacingColor(c.hex);
                        saveCarColor(c.hex);
                      }}
                      title={label}
                      aria-label={label}
                      aria-pressed={active}
                      className={`w-6 h-6 rounded-full border-2 border-black cursor-pointer transition-transform ${
                        active
                          ? 'ring-2 ring-white scale-[1.15] shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                          : 'opacity-85 hover:opacity-100 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-sans font-bold text-yellow-200">
                {locale === 'en' ? selectedCarColor.en : selectedCarColor.zh}
              </span>
            </div>

            <div className="pointer-events-none">
              <div className="inline-block bg-black/20 px-3 sm:px-4 py-2 sm:py-2 text-sm sm:text-base text-white font-bold border-2 border-white/50 group-hover:bg-black/30">
                {t('Home.racingBtn')} &rarr;
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Footer Decoration */}
      <div className="absolute bottom-0 left-0 w-full h-12 sm:h-16 bg-[url('https://art.pixilart.com/sr2c2378d30e38a.png')] bg-repeat-x opacity-50 pointer-events-none"></div>
      
      <div className="mt-8 sm:mt-12 text-center text-white/80 font-bold text-xs sm:text-sm bg-black/30 px-4 py-2 rounded-full backdrop-blur-sm z-10">
        {t('Home.footer')}
      </div>
    </main>
  );
}
