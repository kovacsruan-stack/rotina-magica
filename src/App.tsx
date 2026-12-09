import React, { useState, useEffect, Suspense, lazy } from 'react';
import { api, getStoredToken, GUARDIAN_PIN_REQUIRED_EVENT } from './api.ts';
import type { FamilySnapshot } from './domain/types.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { Navbar } from './components/Navbar.tsx';
const KidView = lazy(() => import('./components/KidView.tsx').then((module) => ({ default: module.KidView })));
const GuardianView = lazy(() => import('./components/GuardianView.tsx').then((module) => ({ default: module.GuardianView })));
import { PinModal } from './components/PinModal.tsx';
import { UpgradeModal } from './components/UpgradeModal.tsx';
import { useI18n, useAccessibility } from './i18n/index.ts';
import { Sparkles } from 'lucide-react';
import { ConnectivityBanner } from './components/ConnectivityBanner.tsx';

export const App: React.FC = () => {
  const { t } = useI18n();
  useAccessibility();

  const [snapshot, setSnapshot] = useState<FamilySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'kid' | 'guardian'>(() => {
    try {
      const saved = sessionStorage.getItem('rotina_magica_mode');
      return saved === 'guardian' ? 'guardian' : 'kid';
    } catch {
      return 'kid';
    }
  });
  const [activeChildId, setActiveChildId] = useState<string | null>(null);

  const changeMode = (newMode: 'kid' | 'guardian') => {
    setMode(newMode);
    try {
      sessionStorage.setItem('rotina_magica_mode', newMode);
    } catch {}
  };

  // Modals
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('register');

  useEffect(() => {
    const init = async () => {
      const token = getStoredToken();
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await api.getSnapshot();
        setSnapshot(res.snapshot);
        const firstActive = res.snapshot.children.find((c) => c.status === 'active') || res.snapshot.children[0];
        if (firstActive) {
          setActiveChildId(firstActive.id);
        }
      } catch (err) {
        console.warn('Sessão expirada:', err);
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  useEffect(() => {
    const handlePinRequired = () => {
      setIsPinModalOpen(true);
    };
    window.addEventListener(GUARDIAN_PIN_REQUIRED_EVENT, handlePinRequired);
    return () => window.removeEventListener(GUARDIAN_PIN_REQUIRED_EVENT, handlePinRequired);
  }, []);

  const handleAuthSuccess = (newSnapshot: FamilySnapshot) => {
    setSnapshot(newSnapshot);
    setIsAuthModalOpen(false);
    changeMode('kid');
    const firstActive = newSnapshot.children.find((c) => c.status === 'active') || newSnapshot.children[0];
    if (firstActive) {
      setActiveChildId(firstActive.id);
    }
  };

  const handleRefresh = (newSnapshot: FamilySnapshot) => {
    setSnapshot(newSnapshot);
    const activeChildren = newSnapshot.children.filter((c) => c.status === 'active');
    if (activeChildId && !activeChildren.some((c) => c.id === activeChildId)) {
      if (activeChildren.length > 0) {
        setActiveChildId(activeChildren[0].id);
      } else {
        setActiveChildId(null);
      }
    }
  };

  const handleReturnToKidMode = () => {
    api.lockGuardian().catch(() => {});
    changeMode('kid');
  };

  const handleLogout = async () => {
    await api.logout();
    setSnapshot(null);
    changeMode('kid');
    setActiveChildId(null);
  };

  const handleVerifyParentPin = async (pin: string) => {
    const res = await api.verifyPin(pin);
    if (res.snapshot) {
      setSnapshot(res.snapshot);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-400 text-white shadow-xl animate-bounce">
          <Sparkles className="h-8 w-8" />
        </div>
        <p className="mt-4 font-bold text-slate-600 text-sm font-heading">
          {t('loadingApp')}
        </p>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <>
        <ConnectivityBanner />
        <LandingPage
          onOpenAuth={(targetMode) => {
            setAuthModalMode(targetMode);
            setIsAuthModalOpen(true);
          }}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          initialMode={authModalMode}
          onClose={() => setIsAuthModalOpen(false)}
          onSuccess={handleAuthSuccess}
        />
      </>
    );
  }

  const activeChildren = snapshot.children.filter((c) => c.status === 'active');
  const activeChild =
    activeChildren.find((c) => c.id === activeChildId) ||
    activeChildren[0] ||
    null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
      <ConnectivityBanner />
      <Navbar
        snapshot={snapshot}
        activeChild={activeChild}
        onSelectChild={(child) => setActiveChildId(child.id)}
        mode={mode}
        onRequestParentMode={() => setIsPinModalOpen(true)}
        onReturnToKidMode={handleReturnToKidMode}
        onOpenUpgrade={() => setIsUpgradeModalOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 pt-6">
        <Suspense fallback={<div className="min-h-48 flex items-center justify-center text-sm font-semibold text-slate-500" role="status">{t('loadingApp')}</div>}>
        {mode === 'kid' && activeChild ? (
          <KidView
            snapshot={snapshot}
            activeChild={activeChild}
            onRefresh={handleRefresh}
            onRequestParentArea={() => setIsPinModalOpen(true)}
          />
        ) : mode === 'guardian' ? (
          <GuardianView
            snapshot={snapshot}
            onRefresh={handleRefresh}
            onReturnToKidMode={handleReturnToKidMode}
            onOpenUpgrade={() => setIsUpgradeModalOpen(true)}
            onAccountDeleted={() => {
              setSnapshot(null);
              setMode('kid');
              setActiveChildId(null);
            }}
          />
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <h3 className="text-lg font-bold text-slate-700">
              {t('noChildRegisteredTitle')}
            </h3>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              {t('noChildRegisteredDesc')}
            </p>
            <button
              type="button"
              onClick={() => setIsPinModalOpen(true)}
              className="min-h-[44px] py-2.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition"
            >
              {t('accessParentsAreaBtn')}
            </button>
          </div>
        )}
        </Suspense>
      </main>

      <PinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onVerify={handleVerifyParentPin}
        onSuccess={() => {
          setIsPinModalOpen(false);
          changeMode('guardian');
        }}
      />

      <UpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        currentTier={snapshot.planConfig.tier}
      />
    </div>
  );
};
export default App;
