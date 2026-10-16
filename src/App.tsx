import React, { useState, useEffect } from 'react';
import { api, clearStoredToken, getStoredToken } from './api.ts';
import type { ChildProfile, FamilySnapshot } from './domain/types.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { isValidPasswordResetToken } from './domain/password-reset.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { Navbar } from './components/Navbar.tsx';
import { KidView } from './components/KidView.tsx';
import { GuardianView } from './components/GuardianView.tsx';
import { PinModal } from './components/PinModal.tsx';
import { UpgradeModal } from './components/UpgradeModal.tsx';
import { FamilyInvitePage } from './components/FamilyInvitePage.tsx';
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
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'forgot'>('register');
  const [initialResetToken, setInitialResetToken] = useState<string | null>(null);
  const [billingNotice, setBillingNotice] = useState<{
    kind: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  const [pendingCheckoutSessionId, setPendingCheckoutSessionId] = useState<string | null>(null);
  const [familyInviteToken, setFamilyInviteToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URL(window.location.href).searchParams.get('invite');
  });

  useEffect(() => {
    const init = async () => {
      const currentUrl = new URL(window.location.href);
      const hashResetParams = new URLSearchParams(currentUrl.hash.replace(/^#/, ''));
      const hasResetTokenParam = currentUrl.searchParams.has('resetToken') || hashResetParams.has('resetToken');
      const resetTokenParam = currentUrl.searchParams.get('resetToken') || hashResetParams.get('resetToken');
      if (hasResetTokenParam) {
        // Remove the one-time secret from both query and fragment before rendering the recovery form.
        currentUrl.searchParams.delete('resetToken');
        if (hashResetParams.has('resetToken')) {
          hashResetParams.delete('resetToken');
          currentUrl.hash = hashResetParams.toString() ? `#${hashResetParams.toString()}` : '';
        }
        if (isValidPasswordResetToken(resetTokenParam)) {
          clearStoredToken();
          setInitialResetToken(resetTokenParam);
          setAuthModalMode('forgot');
          setIsAuthModalOpen(true);
        }
      }

      const checkoutResult = currentUrl.searchParams.get('checkout');
      const checkoutSessionId = currentUrl.searchParams.get('session_id');

      // Remove billing parameters from the address bar after capturing them.
      if (checkoutResult) {
        currentUrl.searchParams.delete('checkout');
        currentUrl.searchParams.delete('session_id');
      }
      if (checkoutResult || hasResetTokenParam) {
        window.history.replaceState(
          {},
          document.title,
          `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`
        );
      }

      if (checkoutResult === 'cancelled') {
        setBillingNotice({
          kind: 'info',
          message: 'Checkout cancelado. Nenhuma assinatura foi ativada.'
        });
      }

      const token = getStoredToken();
      if (!token) {
        if (checkoutResult === 'success') {
          if (checkoutSessionId) setPendingCheckoutSessionId(checkoutSessionId);
          setBillingNotice({
            kind: 'info',
            message: 'Para confirmar sua assinatura, entre na mesma conta familiar utilizada no checkout.'
          });
        }
        setLoading(false);
        return;
      }

      try {
        const res = await api.getSnapshot();
        setSnapshot(res.snapshot);
        if (res.snapshot.children.length > 0) {
          setActiveChildId(res.snapshot.children[0].id);
        }

        if (checkoutResult === 'success') {
          if (!checkoutSessionId) {
            setBillingNotice({
              kind: 'error',
              message: 'O retorno do checkout não trouxe um identificador de sessão válido. A assinatura não foi ativada pela página.'
            });
          } else {
            try {
              const confirmation = await api.confirmCheckoutSession(checkoutSessionId);
              if (confirmation.snapshot) setSnapshot(confirmation.snapshot);
              setBillingNotice(confirmation.confirmed
                ? {
                    kind: 'success',
                    message: 'Assinatura Família Premium confirmada! Seus recursos Premium estão liberados.'
                  }
                : {
                    kind: 'info',
                    message: 'O retorno do pagamento foi recebido, mas a assinatura ainda não foi confirmada pelo Stripe. Aguarde alguns instantes e atualize a tela.'
                  });
            } catch {
              setBillingNotice({
                kind: 'info',
                message: 'Estamos aguardando a confirmação do Stripe. Nenhum recurso Premium será liberado antes da validação do pagamento.'
              });
            }
          }
        }
      } catch (err) {
        console.warn('Sessão expirada:', err);
        if (checkoutResult === 'success') {
          setBillingNotice({
            kind: 'info',
            message: 'O checkout retornou, mas não foi possível consultar esta conta. Entre novamente para conferir a assinatura.'
          });
        }
      } finally {
        setLoading(false);
      }
    };

    void init();
  }, []);

  useEffect(() => {
    if (!familyInviteToken) return;
    // Keep the single-use invite token in memory, not in browser history or subsequent same-origin referrers.
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
  }, [familyInviteToken]);

  const handleAuthSuccess = async (newSnapshot: FamilySnapshot) => {
    setSnapshot(newSnapshot);
    setIsAuthModalOpen(false);
    setInitialResetToken(null);
    setMode('kid');
    if (newSnapshot.children.length > 0) {
      setActiveChildId(newSnapshot.children[0].id);
    }

    // A checkout session can survive a login redirect, but only the authenticated family can confirm it.
    if (pendingCheckoutSessionId) {
      const sessionId = pendingCheckoutSessionId;
      setPendingCheckoutSessionId(null);
      try {
        const confirmation = await api.confirmCheckoutSession(sessionId);
        if (confirmation.snapshot) setSnapshot(confirmation.snapshot);
        setBillingNotice(confirmation.confirmed
          ? {
              kind: 'success',
              message: 'Assinatura Família Premium confirmada! Seus recursos Premium estão liberados.'
            }
          : {
              kind: 'info',
              message: 'O pagamento ainda não foi confirmado pelo Stripe. Nenhum recurso Premium foi liberado.'
            });
      } catch {
        setBillingNotice({
          kind: 'info',
          message: 'Não foi possível confirmar o checkout agora. Aguarde o webhook do Stripe e confira novamente o plano.'
        });
      }
    }
  };

  const clearFamilyInviteToken = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState(
      {},
      document.title,
      `${url.pathname}${url.search}${url.hash}`
    );
    setFamilyInviteToken(null);
  };

  const handleFamilyInviteAccepted = (newSnapshot: FamilySnapshot) => {
    setSnapshot(newSnapshot);
    setMode('kid');
    setIsAuthModalOpen(false);
    if (newSnapshot.children.length > 0) setActiveChildId(newSnapshot.children[0].id);
    clearFamilyInviteToken();
  };

  const handleFamilyInviteCancel = () => {
    clearFamilyInviteToken();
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

  if (familyInviteToken) {
    return (
      <FamilyInvitePage
        token={familyInviteToken}
        onAccepted={handleFamilyInviteAccepted}
        onCancel={handleFamilyInviteCancel}
      />
    );
  }

  if (!snapshot) {
    return (
      <>
        {billingNotice && (
            <div
              role="status"
              aria-live="polite"
              className={`mx-auto mt-4 mb-3 max-w-3xl rounded-2xl border p-4 text-sm ${
                billingNotice.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : billingNotice.kind === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <p>{billingNotice.message}</p>
                <button
                  type="button"
                  onClick={() => setBillingNotice(null)}
                  aria-label="Fechar aviso de cobrança"
                  className="min-h-[32px] min-w-[32px] rounded-lg px-2 text-current hover:bg-black/5"
                >
                  ×
                </button>
              </div>
            </div>
          )}
          <LandingPage
            onOpenAuth={(targetMode) => {
              setAuthModalMode(targetMode);
              setIsAuthModalOpen(true);
            }}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          initialMode={authModalMode}
          initialResetToken={initialResetToken}
          onClose={() => {
            setIsAuthModalOpen(false);
            setInitialResetToken(null);
          }}
          onResetComplete={() => {
            setInitialResetToken(null);
            setAuthModalMode('login');
          }}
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
      {billingNotice && (
        <div
          role="status"
          aria-live="polite"
          className={`mx-auto mt-4 w-full max-w-6xl px-4`}
        >
          <div className={`rounded-2xl border p-4 text-sm ${
            billingNotice.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : billingNotice.kind === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}>
            <div className="flex items-start justify-between gap-3">
              <p>{billingNotice.message}</p>
              <button
                type="button"
                onClick={() => setBillingNotice(null)}
                aria-label="Fechar aviso de cobrança"
                className="min-h-[32px] min-w-[32px] rounded-lg px-2 text-current hover:bg-black/5"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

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
