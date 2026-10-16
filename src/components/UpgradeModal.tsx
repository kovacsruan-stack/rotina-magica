import React, { useState, useEffect } from 'react';
import { X, Check, Sparkles, Shield, Star, Users, CheckCircle2 } from 'lucide-react';
import { api } from '../api.ts';
import { PLAN_CONFIGS, SupportedCurrency } from '../domain/types.ts';
import { formatCurrencyPrice } from '../domain/rules.ts';
import { useI18n } from '../i18n/index.ts';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTier: 'free' | 'premium';
}

export function detectDeviceCurrency(): SupportedCurrency {
  if (typeof window === 'undefined') return 'BRL';
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const userLang = (navigator.language || '').toLowerCase();

    const brazilianTimeZone = [
      'Sao_Paulo', 'Fortaleza', 'Recife', 'Belem', 'Manaus', 'Cuiaba',
      'Bahia', 'Maceio', 'Campo_Grande', 'Porto_Velho', 'Noronha'
    ].some((zone) => timeZone.includes(zone));

    // Only pt-BR or a Brazilian timezone implies BRL. pt-PT should not be mistaken for Brazil.
    if (userLang.startsWith('pt-br') || brazilianTimeZone) {
      return 'BRL';
    }

    // Europe and Portuguese (Portugal) use EUR as a browser-only fallback.
    if (
      timeZone.startsWith('Europe/') ||
      ['de', 'fr', 'es', 'it', 'nl', 'pt-pt'].some((locale) => userLang.startsWith(locale))
    ) {
      return 'EUR';
    }

    return 'USD';
  } catch {
    return 'BRL';
  }
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose, currentTier }) => {
  const { lang, t } = useI18n();

  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [currency, setCurrency] = useState<SupportedCurrency>(detectDeviceCurrency);
  const [loading, setLoading] = useState(false);
  const [stripeNotice, setStripeNotice] = useState<string | null>(null);

  // Consulta automática da moeda por IP no backend ao abrir o modal
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    fetch('/api/geo-currency')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data && (data.currency === 'BRL' || data.currency === 'EUR' || data.currency === 'USD')) {
          setCurrency(data.currency);
        }
      })
      .catch(() => {
        // Fallback silencioso para detecção do navegador/fuso
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCheckout = async () => {
    setLoading(true);
    setStripeNotice(null);
    try {
      const res = await api.getCheckoutSession(cycle);
      if (res.configured && res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        const fallbackMessage = lang === 'en-US'
          ? 'Stripe is not fully configured in this environment. No payment was started; your Free plan remains active.'
          : 'O Stripe ainda não está totalmente configurado neste ambiente. Nenhuma cobrança foi iniciada e seu Plano Gratuito continua ativo.';
        const missingConfiguration = res.missingEnvVars?.length
          ? ` Configurar no servidor: ${res.missingEnvVars.join(', ')}.`
          : '';
        setStripeNotice(`${res.error || fallbackMessage}${missingConfiguration}`);
      }
    } catch (err) {
      setStripeNotice(err instanceof Error ? err.message : 'Erro ao iniciar checkout.');
    } finally {
      setLoading(false);
    }
  };

  const handleManageSubscription = async () => {
    setLoading(true);
    setStripeNotice(null);
    try {
      const result = await api.getBillingPortalSession();
      if (result.configured && result.portalUrl) {
        window.location.assign(result.portalUrl);
      } else {
        setStripeNotice(result.error || (lang === 'en-US'
          ? 'Subscription management is not available for this account yet.'
          : 'O gerenciamento da assinatura ainda não está disponível para esta conta.'));
      }
    } catch (error) {
      setStripeNotice(error instanceof Error
        ? error.message
        : lang === 'en-US'
          ? 'Could not open subscription management.'
          : 'Não foi possível abrir o gerenciamento da assinatura.');
    } finally {
      setLoading(false);
    }
  };

  const currentPrices = PLAN_CONFIGS.premium.prices[currency];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="relative w-full max-w-xl rounded-3xl bg-white p-5 sm:p-7 md:p-8 shadow-2xl border border-slate-100 max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label={t('cancel')}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center mb-5">
          <div className="inline-flex h-13 w-13 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 mb-2.5">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-800 font-heading">
            {t('upgradeModalTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto text-balance">
            {t('upgradeModalSubtitle')}
          </p>

          {/* Billing cycle selector */}
          <div className="mt-4 flex flex-col sm:flex-row w-full max-w-md mx-auto rounded-2xl bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`min-h-[42px] sm:min-h-[44px] flex-1 py-2 px-3 text-xs font-bold rounded-xl transition flex items-center justify-center text-center ${
                cycle === 'monthly' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>{t('monthlyCycle')} ({formatCurrencyPrice(currentPrices.monthly, currency)}/{t('perMonth')})</span>
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`min-h-[42px] sm:min-h-[44px] flex-1 py-2 px-3 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 text-center ${
                cycle === 'yearly' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>{t('yearlyCycle')} ({formatCurrencyPrice(currentPrices.yearly, currency)}/{t('perYear')})</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-black uppercase shrink-0">
                {t('offBadge')}
              </span>
            </button>
          </div>
        </div>

        {/* Feature comparison table */}
        <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs sm:text-sm mb-5">
          <div className="p-3 bg-slate-50/80 flex items-center justify-between font-bold text-[11px] uppercase tracking-wider text-slate-600">
            <span>{t('featurePlatform')}</span>
            <div className="flex gap-8 pr-2">
              <span className="text-slate-500">{t('freeTierLabel')}</span>
              <span className="text-amber-600">{t('premiumTierLabel')}</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-700 flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-400" />
              {t('featureActiveChildren')}
            </span>
            <div className="flex gap-14 pr-4 font-mono font-bold text-xs">
              <span className="text-slate-500">1</span>
              <span className="text-emerald-600 font-black">{t('unlimitedUpTo10')}</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-700 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-slate-400" />
              {t('featureActiveMissions')}
            </span>
            <div className="flex gap-14 pr-4 font-mono font-bold text-xs">
              <span className="text-slate-500">10</span>
              <span className="text-emerald-600 font-black">{t('unlimitedUpTo100')}</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between gap-3">
            <span className="text-slate-700 flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
              <span>{lang === 'en-US' ? 'Ready-made task and reward templates' : 'Modelos prontos de missões e recompensas'}</span>
            </span>
            <div className="flex gap-8 pr-2 text-xs font-medium shrink-0">
              <span className="text-slate-500">{lang === 'en-US' ? 'Manual' : 'Manual'}</span>
              <span className="text-emerald-600 font-bold">{lang === 'en-US' ? 'Full library' : 'Biblioteca completa'}</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between gap-3">
            <span className="text-slate-700 flex items-center gap-2 min-w-0">
              <Users className="h-4 w-4 text-sky-500 shrink-0" />
              <span>{lang === 'en-US' ? 'Additional guardian accounts' : 'Acesso de responsáveis adicionais'}</span>
            </span>
            <span className="text-emerald-600 font-bold text-xs shrink-0">
              {lang === 'en-US' ? 'Up to 2' : 'Até 2'}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between gap-3">
            <span className="text-slate-700 flex items-center gap-2 min-w-0">
              <CheckCircle2 className="h-4 w-4 text-violet-500 shrink-0" />
              <span>{lang === 'en-US' ? 'Weekly family report and CSV export' : 'Relatório semanal familiar e exportação CSV'}</span>
            </span>
            <span className="text-emerald-600 font-bold text-xs shrink-0">
              {lang === 'en-US' ? 'Included' : 'Incluído'}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-700 flex items-center gap-2">
              <Star className="h-4 w-4 text-slate-400" />
              {t('featureLedger')}
            </span>
            <div className="flex gap-10 pr-2 text-xs font-medium">
              <span className="text-slate-500">{t('basicAudit')}</span>
              <span className="text-emerald-600 font-bold">{t('completeAudit')}</span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-700 flex items-center gap-2">
              <Shield className="h-4 w-4 text-slate-400" />
              {t('featureLgpd')}
            </span>
            <div className="flex gap-12 pr-4 text-xs font-medium">
              <Check className="h-4 w-4 text-emerald-500 ml-2" />
              <Check className="h-4 w-4 text-emerald-500 ml-6" />
            </div>
          </div>
        </div>

        {stripeNotice && (
          <div role="alert" aria-live="polite" className="mb-4 rounded-2xl bg-amber-50 p-4 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <span className="font-bold block mb-1">{t('paymentNoticeTitle')}</span>
            {stripeNotice}
          </div>
        )}

        <button
          type="button"
          onClick={handleCheckout}
          disabled={loading || currentTier === 'premium'}
          className="w-full min-h-[48px] py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs sm:text-sm shadow-lg hover:from-amber-600 hover:to-orange-600 active:scale-98 transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {currentTier === 'premium'
            ? t('alreadyPremium')
            : loading
            ? t('processingCheckout')
            : cycle === 'yearly'
            ? `${t('subscribeBtn')} (${formatCurrencyPrice(currentPrices.yearly, currency)}/${t('perYear')})`
            : `${t('subscribeBtn')} (${formatCurrencyPrice(currentPrices.monthly, currency)}/${t('perMonth')})`}
        </button>

        {currentTier === 'premium' && (
          <button
            type="button"
            onClick={handleManageSubscription}
            disabled={loading}
            className="mt-3 w-full min-h-[44px] rounded-2xl border border-slate-200 bg-white px-5 py-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {loading
              ? t('processingCheckout')
              : lang === 'en-US'
                ? 'Manage or cancel subscription'
                : 'Gerenciar ou cancelar assinatura'}
          </button>
        )}

        <p className="mt-3 text-center text-xs text-slate-400">
          {t('cancelAnytimeNote')}
        </p>
      </div>
    </div>
  );
};
