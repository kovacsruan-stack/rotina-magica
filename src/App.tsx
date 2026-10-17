import React, { useState, useEffect } from 'react';
import { api, getStoredToken } from './api.ts';
import type { ChildProfile, FamilySnapshot } from './domain/types.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { Navbar } from './components/Navbar.tsx';
import { KidView } from './components/KidView.tsx';
import { GuardianView } from './components/GuardianView.tsx';
import { PinModal } from './components/PinModal.tsx';
import { UpgradeModal } from './components/UpgradeModal.tsx';
import { Sparkles } from 'lucide-react';

export const App: React.FC = () => {
  const [snapshot, setSnapshot] = useState<FamilySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'kid' | 'guardian'>('kid');
  const [activeChildId, setActiveChildId] = useState<string | null>(null);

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
        if (res.snapshot.children.length > 0) {
          setActiveChildId(res.snapshot.children[0].id);
        }
      } catch (err) {
        console.warn('Sessão expirada:', err);
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  const handleAuthSuccess = (newSnapshot: FamilySnapshot) => {
    setSnapshot(newSnapshot);
    setIsAuthModalOpen(false);
    setMode('kid');
    if (newSnapshot.children.length > 0) {
      setActiveChildId(newSnapshot.children[0].id);
    }
  };

  const handleRefresh = (newSnapshot: FamilySnapshot) => {
    setSnapshot(newSnapshot);
    if (activeChildId && !newSnapshot.children.some((c) => c.id === activeChildId)) {
      if (newSnapshot.children.length > 0) {
        setActiveChildId(newSnapshot.children[0].id);
      }
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setSnapshot(null);
    setMode('kid');
    setActiveChildId(null);
  };

  const handleVerifyParentPin = async (pin: string) => {
    await api.verifyPin(pin);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-400 text-white shadow-xl animate-bounce">
          <Sparkles className="h-8 w-8" />
        </div>
        <p className="mt-4 font-bold text-slate-600 text-sm font-heading">
          Carregando a Rotina Mágica...
        </p>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <>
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

  const activeChild =
    snapshot.children.find((c) => c.id === activeChildId) ||
    snapshot.children[0] ||
    null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
      <Navbar
        snapshot={snapshot}
        activeChild={activeChild}
        onSelectChild={(child) => setActiveChildId(child.id)}
        mode={mode}
        onRequestParentMode={() => setIsPinModalOpen(true)}
        onReturnToKidMode={() => setMode('kid')}
        onOpenUpgrade={() => setIsUpgradeModalOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 pt-6">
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
            onReturnToKidMode={() => setMode('kid')}
            onOpenUpgrade={() => setIsUpgradeModalOpen(true)}
          />
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <h3 className="text-lg font-bold text-slate-700">
              Nenhum perfil de criança cadastrado!
            </h3>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              Acesse a área dos pais para cadastrar o primeiro perfil.
            </p>
            <button
              type="button"
              onClick={() => setIsPinModalOpen(true)}
              className="py-2.5 px-5 rounded-xl bg-amber-500 text-white font-bold text-xs"
            >
              Acessar Área dos Pais
            </button>
          </div>
        )}
      </main>

      <PinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onVerify={handleVerifyParentPin}
        onSuccess={() => {
          setIsPinModalOpen(false);
          setMode('guardian');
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
