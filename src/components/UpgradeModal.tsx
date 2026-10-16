import React, { useState } from 'react';
import { X, Check, Sparkles, Shield, Star, Users, CheckCircle2 } from 'lucide-react';
import { api } from '../api.ts';
import { PLAN_CONFIGS } from '../domain/types.ts';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTier: 'free' | 'premium';
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose, currentTier }) => {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState(false);
  const [stripeNotice, setStripeNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCheckout = async () => {
    setLoading(true);
    setStripeNotice(null);
    try {
      const res = await api.getCheckoutSession(cycle);
      if (res.configured && res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        setStripeNotice(
          res.error ||
            'Em ambiente de demonstração, as transações reais do Stripe aguardam chaves de produção. O aplicativo permanece 100% utilizável!'
        );
      }
    } catch (err) {
      setStripeNotice(err instanceof Error ? err.message : 'Erro ao iniciar checkout.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="relative w-full max-w-xl rounded-3xl bg-white p-6 md:p-8 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center mb-6">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 mb-3">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-black text-slate-800 font-heading">
            Evolua para o Plano Família Premium
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Mais incentivo positivo, autonomia e flexibilidade para todas as crianças da família.
          </p>

          {/* Billing selector */}
          <div className="mt-5 inline-flex rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`py-2 px-5 text-xs font-bold rounded-xl transition ${
                cycle === 'monthly' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Mensal (R$ {PLAN_CONFIGS.premium.monthlyPriceBrl?.toFixed(2)}/mês)
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`py-2 px-5 text-xs font-bold rounded-xl transition flex items-center gap-1.5 ${
                cycle === 'yearly' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>Anual (R$ {PLAN_CONFIGS.premium.yearlyPriceBrl?.toFixed(2)}/ano)</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-black uppercase">
                33% OFF
              </span>
            </button>
          </div>
        </div>

        {/* Feature comparison table */}
        <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 text-sm mb-6">
          <div className="p-3.5 bg-slate-50/80 flex items-center justify-between font-bold text-xs uppercase tracking-wider text-slate-600">
            <span>Recurso da Plataforma</span>
            <div className="flex gap-8 pr-2">
              <span className="text-slate-500">Gratuito</span>
              <span className="text-amber-600">Premium</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-700 flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-400" />
              Perfis de Crianças Ativos
            </span>
            <div className="flex gap-14 pr-4 font-mono font-bold text-xs">
              <span className="text-slate-500">1</span>
              <span className="text-emerald-600 font-black">Até 10</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-700 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-slate-400" />
              Missões e Hábitos Ativos
            </span>
            <div className="flex gap-14 pr-4 font-mono font-bold text-xs">
              <span className="text-slate-500">10</span>
              <span className="text-emerald-600 font-black">Até 100</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-700 flex items-center gap-2">
              <Star className="h-4 w-4 text-slate-400" />
              Histórico e Extrato de Estrelas
            </span>
            <div className="flex gap-12 pr-4 text-xs font-medium">
              <span className="text-slate-500">Básico</span>
              <span className="text-emerald-600 font-bold">Completo & Auditável</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-700 flex items-center gap-2">
              <Shield className="h-4 w-4 text-slate-400" />
              Portabilidade LGPD e Backups
            </span>
            <div className="flex gap-12 pr-4 text-xs font-medium">
              <Check className="h-4 w-4 text-emerald-500 ml-2" />
              <Check className="h-4 w-4 text-emerald-500 ml-6" />
            </div>
          </div>
        </div>

        {stripeNotice && (
          <div className="mb-4 rounded-2xl bg-amber-50 p-4 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <span className="font-bold block mb-1">Aviso do Provedor de Pagamentos:</span>
            {stripeNotice}
          </div>
        )}

        <button
          type="button"
          onClick={handleCheckout}
          disabled={loading || currentTier === 'premium'}
          className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-sm shadow-lg hover:from-amber-600 hover:to-orange-600 active:scale-98 transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {currentTier === 'premium'
            ? 'Você já é assinante Família Premium!'
            : loading
            ? 'Processando...'
            : cycle === 'yearly'
            ? 'Assinar Plano Anual (R$ 119,90/ano)'
            : 'Assinar Plano Mensal (R$ 14,90/mês)'}
        </button>

        <p className="mt-3 text-center text-xs text-slate-400">
          Cancele a qualquer momento direto pelo painel de configurações.
        </p>
      </div>
    </div>
  );
};
