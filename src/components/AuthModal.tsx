import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  Mail,
  Lock,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  User,
  Users,
  Eye,
  EyeOff,
  Globe
} from 'lucide-react';
import { api } from '../api.ts';
import type { FamilySnapshot } from '../domain/types.ts';
import { useI18n, Language } from '../i18n/index.ts';
import { LumiMascot } from './LumiMascot.tsx';

interface AuthModalProps {
  onSuccess: (snapshot: FamilySnapshot) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onSuccess }) => {
  const { lang, changeLanguage, t } = useI18n();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [familyName, setFamilyName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [parentPin, setParentPin] = useState('');
  const [lgpdConsent, setLgpdConsent] = useState(false); // MUST be false initially

  // Forgot password states
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devTokenNotice, setDevTokenNotice] = useState<string | null>(null);

  const toggleLanguage = () => {
    const nextLang: Language = lang === 'pt-BR' ? 'en-US' : 'pt-BR';
    changeLanguage(nextLang);
  };

  const handleDemoLogin = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.demoSession();
      onSuccess(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao entrar como visitante.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(email, password);
      onSuccess(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-mail ou senha incorretos.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);

    if (!lgpdConsent) {
      setError('É obrigatório assinalar o consentimento expresso para o tratamento dos dados infantis (LGPD, Art. 14).');
      setLoading(false);
      return;
    }

    if (!/^\d{4}$/.test(parentPin.trim())) {
      setError('O PIN parental deve conter exatamente 4 dígitos numéricos.');
      setLoading(false);
      return;
    }

    try {
      const res = await api.register({
        familyName,
        guardianName,
        email,
        password,
        parentPin: parentPin.trim(),
        lgpdConsent,
        lgpdNoticeVersion: '2026-v1'
      });
      onSuccess(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao cadastrar família.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.requestPasswordReset(email);
      setSuccessMsg(res.message);
      if (res.devResetToken) {
        setDevTokenNotice(res.devResetToken);
        setResetToken(res.devResetToken);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao solicitar redefinição.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.resetPassword(resetToken, newPassword);
      setSuccessMsg(res.message);
      setMode('login');
      setPassword('');
      setDevTokenNotice(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar nova senha.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 via-slate-50 to-sky-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-xl border border-slate-100">
        {/* Top Header with Language Switcher */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <LumiMascot expression="happy" size="sm" />
            <span className="font-extrabold text-slate-800 text-sm font-heading">
              {t('appName')}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleLanguage}
            className="px-2.5 py-1 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition flex items-center gap-1 min-h-[36px]"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang === 'pt-BR' ? 'Português' : 'English'}</span>
          </button>
        </div>

        {/* Brand & Purpose Title */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-slate-800 tracking-tight font-heading">
            {t('loginTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            {t('loginSubtitle')}
          </p>
        </div>

        {/* Single Highlighted Demo Access Action */}
        <div className="mb-6">
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs sm:text-sm shadow-md hover:from-amber-600 hover:to-orange-600 active:scale-98 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{t('demoBtn')}</span>
          </button>

          {/* Clean Single-line Divider */}
          <div className="relative my-4 flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-[11px] uppercase tracking-wider text-slate-400 font-bold whitespace-nowrap">
              {t('orUseAccount')}
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="flex rounded-2xl bg-slate-100 p-1 mb-5">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(null); setSuccessMsg(null); }}
            className={`flex-1 min-h-[40px] py-2 text-xs font-bold rounded-xl transition ${
              mode === 'login' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t('tabLogin')}
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(null); setSuccessMsg(null); }}
            className={`flex-1 min-h-[40px] py-2 text-xs font-bold rounded-xl transition ${
              mode === 'register' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t('tabRegister')}
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-rose-50 p-3.5 text-xs text-rose-700 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-emerald-50 p-3.5 text-xs text-emerald-700 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* LOGIN FORM */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {t('emailLabel')}
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder={t('emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-hidden transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  {t('passwordLabel')}
                </label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(null); setSuccessMsg(null); }}
                  className="text-xs text-amber-600 hover:underline font-medium"
                >
                  {t('forgotPassword')}
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder={t('passwordPlaceholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-12 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-hidden transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-1"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 rounded-xl bg-slate-800 text-white font-bold text-sm hover:bg-slate-900 active:scale-98 transition shadow-md disabled:opacity-50"
            >
              {loading ? '...' : t('loginSubmit')}
            </button>
          </form>
        )}

        {/* REGISTER FORM */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                {t('familyNameLabel')}
              </label>
              <div className="relative">
                <Users className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder={t('familyNamePlaceholder')}
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-hidden transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                {t('guardianNameLabel')}
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder={t('guardianNamePlaceholder')}
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-hidden transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                {t('emailLabel')}
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder={t('emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-hidden transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                {t('passwordLabel')}
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder={t('passwordPlaceholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-12 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-hidden transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-1"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                {t('pinLabel')}
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  maxLength={4}
                  required
                  placeholder={t('pinPlaceholder')}
                  value={parentPin}
                  onChange={(e) => setParentPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm font-mono tracking-widest focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-hidden transition"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {t('pinHint')}
              </p>
            </div>

            {/* LGPD Affirmative Checkbox without defaultChecked */}
            <div className="pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lgpdConsent}
                  onChange={(e) => setLgpdConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded-md border-slate-300 text-amber-500 focus:ring-amber-400"
                />
                <span className="text-xs text-slate-600 leading-relaxed">
                  {t('lgpdConsentLabel')}
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-3 min-h-[48px] py-3 rounded-xl bg-amber-500 text-white font-bold text-sm hover:bg-amber-600 active:scale-98 transition shadow-md disabled:opacity-50"
            >
              {loading ? '...' : t('registerSubmit')}
            </button>
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {mode === 'forgot' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              {t('forgotSubtitle')}
            </p>

            <form onSubmit={handleRequestReset} className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {t('emailLabel')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder={t('emailPlaceholder')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-hidden transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-800 text-white font-bold text-xs hover:bg-slate-900 transition"
              >
                {loading ? '...' : t('forgotSubmit')}
              </button>
            </form>

            {devTokenNotice && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <span className="font-bold">Token de Desenvolvimento Gerado:</span>
                <p className="font-mono text-[10px] break-all mt-1 bg-white p-1.5 rounded-lg border border-amber-200">
                  {devTokenNotice}
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                {t('resetTitle')}
              </h4>
              <form onSubmit={handleConfirmReset} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder={t('tokenLabel')}
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:border-amber-500 outline-hidden"
                />
                <input
                  type="password"
                  required
                  placeholder={t('newPasswordLabel')}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-amber-500 outline-hidden"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 transition"
                >
                  {t('resetSubmit')}
                </button>
              </form>
            </div>

            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); }}
              className="w-full min-h-[40px] text-center text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              {t('backToLogin')}
            </button>
          </div>
        )}

        {/* Security footnote */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>{t('securityBadge')}</span>
        </div>
      </div>
    </div>
  );
};
