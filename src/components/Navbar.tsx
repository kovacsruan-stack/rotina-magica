import React from 'react';
import {
  Sparkles,
  Lock,
  Star,
  LogOut,
  ChevronDown,
  Shield,
  Award
} from 'lucide-react';
import type { ChildProfile, FamilySnapshot } from '../domain/types.ts';
import { calculateChildStarBalance } from '../domain/rules.ts';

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
  const starBalance = activeChild
    ? calculateChildStarBalance(snapshot.transactions, activeChild.id, snapshot.family.id)
    : 0;

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-400 text-white shadow-md shadow-amber-300/30">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base md:text-lg tracking-tight text-slate-800 font-heading">
                Rotina Mágica
              </span>
              <button
                type="button"
                onClick={onOpenUpgrade}
                className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-black uppercase text-amber-700 border border-amber-200 hover:bg-amber-100 transition"
              >
                {snapshot.planConfig.tier === 'premium' ? '★ Premium' : 'Plano Grátis'}
              </button>
            </div>
            <p className="hidden md:block text-[11px] text-slate-400 -mt-0.5">
              {snapshot.family.familyName}
            </p>
          </div>
        </div>

        {/* Center / Right controls */}
        <div className="flex items-center gap-2.5">
          {mode === 'kid' && activeChild && (
            <>
              {/* Child selector if multiple children */}
              {snapshot.children.length > 1 ? (
                <div className="relative">
                  <select
                    value={activeChild.id}
                    onChange={(e) => {
                      const found = snapshot.children.find((c) => c.id === e.target.value);
                      if (found) onSelectChild(found);
                    }}
                    className="py-1.5 pl-3 pr-7 rounded-xl bg-slate-100 border-none text-xs font-bold text-slate-700 outline-hidden cursor-pointer"
                  >
                    {snapshot.children.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
                  <span>{activeChild.name}</span>
                </div>
              )}

              {/* Stars pill */}
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 font-black text-xs font-mono-numbers shadow-xs">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                <span>{starBalance}</span>
              </div>
            </>
          )}

          {/* Mode switch button */}
          {mode === 'kid' ? (
            <button
              type="button"
              onClick={onRequestParentMode}
              className="py-1.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Área dos Pais</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onReturnToKidMode}
              className="py-1.5 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
            >
              <Award className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Modo Criança</span>
            </button>
          )}

          {/* Logout */}
          <button
            type="button"
            onClick={onLogout}
            title="Sair da conta"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
