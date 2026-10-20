import React from 'react';
import {
  Sparkles,
  Lock,
  Star,
  LogOut,
  Award,
  Globe
} from 'lucide-react';
import type { ChildProfile, FamilySnapshot } from '../domain/types.ts';
import { calculateChildStarBalance } from '../domain/rules.ts';
import { useI18n, Language } from '../i18n/index.ts';

interface NavbarProps {
  snapshot: FamilySnapshot;
  activeChild: ChildProfile | null;
  onSelectChild: (child: ChildProfile) => void;
  mode: 'kid' | 'guardian';
  onRequestParentMode: () => void;
  onReturnToKidMode: () => void;
  onOpenUpgrade: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  snapshot,
  activeChild,
  onSelectChild,
  mode,
  onRequestParentMode,
  onReturnToKidMode,
  onOpenUpgrade,
  onLogout
}) => {
  const { lang, changeLanguage, t } = useI18n();

  const activeChildren = snapshot.children.filter((c) => c.status === 'active');

  const starBalance = activeChild
    ? calculateChildStarBalance(snapshot.transactions, activeChild.id, snapshot.family.id)
    : 0;

  const toggleLanguage = () => {
    const nextLang: Language = lang === 'pt-BR' ? 'en-US' : 'pt-BR';
    changeLanguage(nextLang);
  };

  const getAvatarEmoji = (avatarId: string) => {
    switch (avatarId) {
      case 'fox': return '🦊';
      case 'bear': return '🐻';
      case 'lion': return '🦁';
      case 'rabbit': return '🐰';
      case 'panda': return '🐼';
      case 'cat': return '🐱';
      case 'dog': return '🐶';
      case 'star': return '⭐';
      case 'rocket': return '🚀';
      case 'unicorn': return '🦄';
      default: return '🦊';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 md:h-18 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="flex h-9 w-9 sm:h-10 sm:w-10 md:h-11 md:w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-400 text-white shadow-md shadow-amber-300/30">
            <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-extrabold text-xs sm:text-base md:text-lg tracking-tight text-slate-800 font-heading truncate max-w-[100px] xs:max-w-none">
                {t('appName')}
              </span>
              <button
                type="button"
                onClick={onOpenUpgrade}
                className="hidden md:inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-black uppercase text-amber-700 border border-amber-200 hover:bg-amber-100 transition"
              >
                {snapshot.planConfig.tier === 'premium' ? t('premiumPlan') : t('freePlan')}
              </button>
            </div>
            <p className="hidden md:block text-[11px] text-slate-400 -mt-0.5">
              {snapshot.family.familyName}
            </p>
          </div>
        </div>

        {/* Center / Right controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {mode === 'kid' && activeChild && (
            <>
              {/* Child selector if multiple active children */}
              {activeChildren.length > 1 ? (
                <div className="relative">
                  <select
                    aria-label={t('selectChildLabel')}
                    value={activeChild.id}
                    onChange={(e) => {
                      const found = activeChildren.find((c) => c.id === e.target.value);
                      if (found) onSelectChild(found);
                    }}
                    className="min-h-[44px] py-1 pl-2.5 pr-6 rounded-xl bg-slate-100 border-none text-xs font-bold text-slate-700 outline-hidden cursor-pointer max-w-[110px] sm:max-w-none truncate"
                  >
                    {activeChildren.map((c) => (
                      <option key={c.id} value={c.id}>{getAvatarEmoji(c.avatarId)} {c.name}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 min-h-[44px]">
                  {activeChild.photoUrl ? (
                    <img
                      src={activeChild.photoUrl}
                      alt={activeChild.name}
                      className="h-5 w-5 sm:h-6 sm:w-6 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="text-sm">{getAvatarEmoji(activeChild.avatarId)}</span>
                  )}
                  <span className="hidden xs:inline max-w-[70px] sm:max-w-none truncate">{activeChild.name}</span>
                </div>
              )}

              {/* Stars pill */}
              <div className="flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-amber-100 text-amber-900 font-black text-xs font-mono-numbers shadow-xs min-h-[44px] shrink-0">
                <Star className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-amber-500 text-amber-500" />
                <span>{starBalance}</span>
              </div>
            </>
          )}

          {/* Language Switcher */}
          <button
            type="button"
            onClick={toggleLanguage}
            title={t('changeLang')}
            aria-label={t('changeLang')}
            className="h-8 px-2 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100/90 border border-slate-200/80 transition-colors flex items-center gap-1 shrink-0"
          >
            <Globe className="h-3 w-3 text-slate-400" />
            <span>{lang === 'pt-BR' ? 'PT' : 'EN'}</span>
          </button>

          {/* Mode switch button */}
          {mode === 'kid' ? (
            <button
              type="button"
              onClick={onRequestParentMode}
              className="min-h-[44px] py-1.5 px-2.5 sm:px-3.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('guardianMode')}</span>
              <span className="sm:hidden text-[11px]">{t('guardianModeShort')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onReturnToKidMode}
              className="min-h-[44px] py-1.5 px-2.5 sm:px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 shrink-0"
            >
              <Award className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('kidMode')}</span>
              <span className="sm:hidden text-[11px]">{t('kidModeShort')}</span>
            </button>
          )}

          {/* Logout */}
          <button
            type="button"
            onClick={onLogout}
            title={t('logout')}
            aria-label={t('logout')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
