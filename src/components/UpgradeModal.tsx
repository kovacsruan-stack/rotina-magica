import React, { useState } from 'react';
import { X, Check, Sparkles, Shield, Star, Users, CheckCircle2 } from 'lucide-react';
import { api } from '../api.ts';
import { PLAN_CONFIGS, SupportedCurrency } from '../domain/types.ts';
import { formatCurrencyPrice } from '../domain/rules.ts';
import { useI18n, useCurrency, detectDeviceCurrency } from '../i18n/index.ts';

export { detectDeviceCurrency };

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTier: 'free' | 'premium';
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose, currentTier }) => {
  const { lang, t } = useI18n();
  const { currency, setCurrency } = useCurrency();

  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState(false);
  const [stripeNotice, setStripeNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCheckout = async () => {
    setLoading(true);
    setStripeNotice(null);
    try {
      const res = await api.getCheckoutSession(cycle, currency);
      if (res.configured && res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        setStripeNotice(
          res.error ||
            (lang === 'en-US'
              ? 'Stripe production keys are awaiting configuration in this environment. On the free plan, your full core access remains 100% active!'
              : 'As chaves de produção do Stripe ainda não foram configuradas no ambiente. No plano gratuito, seu uso permanece 100% ativo com todos os recursos essenciais!')
        );
      }
    } catch (err) {
      setStripeNotice(err instanceof Error ? err.message : 'Erro ao iniciar checkout.');
    } finally {
      setLoading(false);
    }
  };

  const currentPrices = PLAN_CONFIGS.premium.prices[currency];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in"
    >
      <div className="relative w-full max-w-xl rounded-3xl bg-white p-5 sm:p-7 md:p-8 shadow-2xl border border-slate-100 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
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
          <h2 id="upgrade-modal-title" className="text-xl sm:text-2xl font-black text-slate-800 font-heading">
            {t('upgradeModalTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto text-balance">
            {t('upgradeModalSubtitle')}
          </p>

          {/* Regional Currency Switcher */}
          <div className="mt-3 flex items-center justify-center gap-2">
            <span className="text-[11px] font-bold text-slate-500">{t('currencySelectorLabel')}</span>
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
              {(['BRL', 'USD', 'EUR'] as SupportedCurrency[]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition min-h-[32px] ${
                    currency === cur
                      ? 'bg-white text-slate-800 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>

          {/* Billing cycle selector */}
          <div className="mt-3 flex flex-col sm:flex-row w-full max-w-md mx-auto rounded-2xl bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`min-h-[44px] flex-1 py-2 px-3 text-xs font-bold rounded-xl transition flex items-center justify-center text-center ${
                cycle === 'monthly' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>{t('monthlyCycle')} ({formatCurrencyPrice(currentPrices.monthly, currency)}/{t('perMonth')})</span>
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`min-h-[44px] flex-1 py-2 px-3 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 text-center ${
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
          <div className="mb-4 rounded-2xl bg-amber-50 p-4 border border-amber-200 text-xs text-amber-900 leading-relaxed">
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

        <p className="mt-2.5 text-center text-[11px] text-slate-400 leading-relaxed">
          {t('currencyDisclaimer')}
        </p>
        <p className="mt-1 text-center text-xs text-slate-400">
          {t('cancelAnytimeNote')}
        </p>
      </div>
    </div>
  );
};
