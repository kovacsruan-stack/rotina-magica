import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { PLAN_CONFIGS } from '../domain/types';
import { MascotAvatar } from './MascotAvatar';

interface AuthAndLandingProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (data: {
    familyName: string;
    guardianName: string;
    email: string;
    password: string;
    parentPin: string;
    lgpdConsent: boolean;
    lgpdNoticeVersion: string;
  }) => Promise<void>;
  onRequestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string; devResetToken?: string }>;
  onResetPassword: (token: string, newPassword: string) => Promise<string>;
  onEnterDemoFamily: () => Promise<void>;
  demoEnabled?: boolean;
}

export function AuthAndLanding({
  onLogin,
  onRegister,
  onRequestPasswordReset,
  onResetPassword,
  onEnterDemoFamily,
  demoEnabled = false
}: AuthAndLandingProps) {
  const [language, setLanguage] = useState<'pt-BR' | 'en'>(() => {
    const saved = localStorage.getItem('rotina_magica_language');
    if (saved === 'en' || saved === 'pt-BR') return saved;
    return /^en(?:-|$)/i.test(navigator.language || '') ? 'en' : 'pt-BR';
  });
  // Prices must match server-side checkout's trusted geo result. Without a trusted
  // hosting country header, display the Brazil fallback rather than guessing from locale.
  const [regionalPricing, setRegionalPricing] = useState<{ country: string; currency: 'BRL' | 'EUR' | 'USD'; monthly: number; yearly: number }>({
    country: 'BR',
    currency: 'BRL',
    monthly: 14.90,
    yearly: 119.90
  });
  const isEnglish = language === 'en';
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    let active = true;
    fetch('/api/region', { headers: { Accept: 'application/json' } })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (!active || !result?.pricing) return;
        const country = typeof result.country === 'string' ? result.country : 'BR';
        const pricing = result.pricing;
        if (['BRL', 'EUR', 'USD'].includes(pricing.currency) && Number.isFinite(pricing.monthly) && Number.isFinite(pricing.yearly)) {
          setRegionalPricing({ country, currency: pricing.currency, monthly: pricing.monthly, yearly: pricing.yearly });
        }
      })
      .catch(() => {
        // Keep the safe Brazil pricing fallback when trusted country headers are unavailable.
      });
    return () => { active = false; };
  }, []);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'recover' | 'resetWithToken'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [familyName, setFamilyName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [parentPin, setParentPin] = useState('');
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      if (authMode === 'login') {
        await onLogin(email, password);
      } else if (authMode === 'register') {
        if (!/^\d{4}$/.test(parentPin.trim())) {
          setError(isEnglish ? 'Set your own parent PIN using exactly 4 digits.' : 'O PIN parental deve ser definido por você e conter exatamente 4 dígitos numéricos.');
          setLoading(false);
          return;
        }
        if (!lgpdConsent) {
          setError(isEnglish ? 'A parent or legal guardian must consent to processing child profile data.' : 'É obrigatório o consentimento afirmativo do responsável legal para tratamento dos dados conforme a LGPD.');
          setLoading(false);
          return;
        }
        if (password.length < 8 || password.length > 256 || !/[\d!@#$%^&*(),.?":{}|<>_\-=+]/.test(password)) {
          setError(isEnglish ? 'Password must be 8–256 characters and include a number or special symbol.' : 'A senha deve conter de 8 a 256 caracteres e pelo menos um número ou símbolo especial.');
          setLoading(false);
          return;
        }
        await onRegister({
          familyName,
          guardianName,
          email,
          password,
          parentPin: parentPin.trim(),
          lgpdConsent: true,
          lgpdNoticeVersion: '2026-v1'
        });
      } else if (authMode === 'recover') {
        const res = await onRequestPasswordReset(email);
        setSuccessMsg(res.message);
        if (res.devResetToken) {
          setResetToken(res.devResetToken);
          setAuthMode('resetWithToken');
        }
      } else if (authMode === 'resetWithToken') {
        if (newPassword.length < 8 || newPassword.length > 256 || !/[\d!@#$%^&*(),.?":{}|<>_\-=+]/.test(newPassword)) {
          setError(isEnglish ? 'New password must be 8–256 characters and include a number or special symbol.' : 'A nova senha deve ter de 8 a 256 caracteres e conter pelo menos um número ou símbolo especial.');
          setLoading(false);
          return;
        }
        const msg = await onResetPassword(resetToken, newPassword);
        setSuccessMsg(msg);
        setAuthMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocorreu um erro. Verifique os dados.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zonas */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 py-3 sm:py-4">
        <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            Rotina Mágica
          </a>

          <nav
            className="hidden xl:flex items-center gap-5 2xl:gap-6 text-sm font-medium text-slate-600"
            aria-label="Navegação Institucional"
          >
            <a
              href="#como-funciona"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Como Funciona
            </a>
            <a
              href="#experiencia-infantil"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Experiência Infantil
            </a>
            <a
              href="#planos"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Planos
            </a>
            <a
              href="#seguranca"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Privacidade
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <label className="sr-only" htmlFor="language-select">Language / Idioma</label>
            <select id="language-select" value={language} onChange={(e) => { const next = e.target.value === 'en' ? 'en' : 'pt-BR'; setLanguage(next); localStorage.setItem('rotina_magica_language', next); }} className="min-h-10 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700" aria-label="Language / Idioma"><option value="pt-BR">🇧🇷 PT</option><option value="en">🇺🇸 EN</option></select>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-12 space-y-10 sm:space-y-16">
        {/* Hero Split */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 xl:gap-10 items-stretch">
          <div className="order-2 xl:order-1 xl:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 md:p-10">
            <div className="space-y-6">
              <p className="text-xs font-semibold text-amber-700">
                Organização familiar lúdica, positiva e segura
              </p>
              <h1 className="text-3xl md:text-5xl font-bold text-slate-900 font-display leading-tight">
                Transforme os hábitos diários das crianças em conquistas cheias de estrelas.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                {isEnglish ? "With Rotina Mágica, parents organize schedules, missions and rewards in a PIN-protected dashboard while children enjoy a positive journey without distractions or punishment." : "Com o Rotina Mágica, os responsáveis organizam horários, missões e recompensas em um painel administrativo protegido por PIN, enquanto as crianças vivenciam uma jornada positiva, sem distrações ou punições."}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <p className="text-sm font-bold text-slate-900">{isEnglish ? "Visual Missions" : "Missões Visuais"}</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Higiene, estudos, sono e organização com horários claros.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <p className="text-sm font-bold text-slate-900">{isEnglish ? "Trackable Stars" : "Estrelas Auditáveis"}</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Saldo protegido contra duplicidades e com histórico completo.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <p className="text-sm font-bold text-slate-900">{isEnglish ? "PIN-protected Access" : "Separação por PIN"}</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Área infantil isolada das configurações e pagamentos dos pais.
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* Card de Autenticação */}
          <div className="order-1 xl:order-2 xl:col-span-5 min-w-0 bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 flex flex-col justify-between">
            <div className="space-y-6">
              {demoEnabled && authMode === 'login' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setError(null);
                      setSuccessMsg(null);
                      setLoading(true);
                      void onEnterDemoFamily()
                        .catch((err) => setError(err instanceof Error ? err.message : (isEnglish ? 'Unable to open the demo right now.' : 'Não foi possível abrir a demonstração agora.')))
                        .finally(() => setLoading(false));
                    }}
                    className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-3 text-center text-sm font-extrabold leading-snug text-slate-950 shadow-sm transition hover:from-amber-300 hover:to-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:cursor-wait disabled:opacity-60"
                  >
                    <MascotAvatar avatarId="fox" size="sm" />
                    <span>{isEnglish ? 'Enter the demo family' : 'Entrar com a conta de demonstração'}</span>
                  </button>
                  <div className="flex items-center gap-3 text-[11px] font-semibold tracking-wide text-slate-400" aria-hidden="true">
                    <span className="h-px min-w-0 flex-1 bg-slate-200" />
                    <span className="shrink-0 whitespace-nowrap">{isEnglish ? 'OR USE YOUR ACCOUNT' : 'OU USE SUA CONTA'}</span>
                    <span className="h-px min-w-0 flex-1 bg-slate-200" />
                  </div>
                </div>
              )}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    authMode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isEnglish ? "Log In" : "Entrar"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setError(null);
                    setSuccessMsg(null);
                    // Garante que o formulário de cadastro inicie 100% limpo sem valores padrão
                    setEmail('');
                    setPassword('');
                    setFamilyName('');
                    setGuardianName('');
                    setParentPin('');
                    setLgpdConsent(false);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    authMode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isEnglish ? 'Create account' : 'Criar conta'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('recover');
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    authMode === 'recover' || authMode === 'resetWithToken'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isEnglish ? 'Recover' : 'Recuperar'}
                </button>
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900 font-display">
                  {authMode === 'login'
                    ? (isEnglish ? 'Parent and Guardian Login' : 'Acesso dos Responsáveis')
                    : authMode === 'register'
                    ? (isEnglish ? 'Create a Family Account' : 'Cadastro da Família')
                    : authMode === 'recover'
                    ? (isEnglish ? 'Recover Password' : 'Recuperar Senha por E-mail')
                    : (isEnglish ? 'Set a New Password' : 'Definir Nova Senha com Token')}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {authMode === 'login'
                    ? (isEnglish ? 'Sign in to manage family routines and children’s profiles.' : 'Entre para gerenciar as rotinas da família e os perfis infantis.')
                    : authMode === 'register'
                    ? (isEnglish ? 'Create a private family workspace with protected credentials.' : 'Crie um ambiente familiar privado com credenciais protegidas.')
                    : authMode === 'recover'
                    ? (isEnglish ? 'Request a secure, single-use password reset.' : 'Solicite uma recuperação segura de uso único.')
                    : (isEnglish ? 'Enter your recovery token and choose a new password.' : 'Insira o token seguro e a nova senha.')}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-900"
                >
                  {error}
                </div>
              )}

              {successMsg && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900"
                >
                  {successMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {authMode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-family-name"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        {isEnglish ? 'Family name *' : 'Nome da família *'}
                      </label>
                      <input
                        id="auth-family-name"
                        type="text"
                        required
                        value={familyName}
                        onChange={(e) => setFamilyName(e.target.value)}
                        placeholder={isEnglish ? "e.g. Silva Family" : "Ex.: Família Silva"}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-guardian-name"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        {isEnglish ? 'Your name (parent/guardian) *' : 'Seu nome (responsável) *'}
                      </label>
                      <input
                        id="auth-guardian-name"
                        type="text"
                        required
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder={isEnglish ? "e.g. Ana Silva" : "Ex.: Ana Silva"}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </>
                )}

                {authMode !== 'resetWithToken' && (
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      {isEnglish ? 'Parent/guardian email *' : 'E-mail do responsável *'}
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isEnglish ? "you@example.com" : "responsavel@exemplo.com.br"}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}

                {(authMode === 'login' || authMode === 'register') && (
                  <div>
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                        {authMode === 'register'
                          ? (isEnglish ? 'Password (8+ characters with a number/symbol) *' : 'Senha (mínimo 8 caracteres com número/símbolo) *')
                          : (isEnglish ? 'Password *' : 'Senha *')}
                      </label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('recover');
                            setShowPassword(false);
                            setError(null);
                            setSuccessMsg(null);
                          }}
                          className="min-h-8 text-xs font-semibold text-amber-700 underline underline-offset-2 hover:text-amber-800"
                        >
                          {isEnglish ? 'Forgot password?' : 'Esqueceu a senha?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        maxLength={256}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isEnglish ? 'Enter your password' : 'Digite sua senha'}
                        autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-3 pr-12 text-base sm:text-sm focus:border-amber-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? (isEnglish ? 'Hide password' : 'Ocultar senha') : (isEnglish ? 'Show password' : 'Mostrar senha')}
                        aria-pressed={showPassword}
                        className="absolute inset-y-0 right-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                )}

                {authMode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-pin"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        PIN Parental de 4 dígitos (para proteger a área dos responsáveis) *
                      </label>
                      <input
                        id="auth-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        required
                        value={parentPin}
                        onChange={(e) => setParentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="••••"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums tracking-widest"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Defina um código numérico de 4 dígitos conhecido apenas pelos pais ou responsáveis.
                      </p>
                    </div>

                    <div className="flex items-start gap-2.5 pt-1">
                      <input
                        id="auth-lgpd-consent"
                        type="checkbox"
                        required
                        checked={lgpdConsent}
                        onChange={(e) => setLgpdConsent(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                      />
                      <label htmlFor="auth-lgpd-consent" className="text-[11px] text-slate-600 leading-tight cursor-pointer">
                        Declaro ser o responsável legal e autorizo expressamente o tratamento restrito dos dados dos perfis infantis nos termos da LGPD (Art. 14 da Lei 13.709/2018).
                      </label>
                    </div>
                  </>
                )}

                {authMode === 'resetWithToken' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-reset-token"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Token de Recuperação *
                      </label>
                      <input
                        id="auth-reset-token"
                        type="text"
                        required
                        value={resetToken}
                        onChange={(e) => setResetToken(e.target.value)}
                        placeholder="Cole o token recebido"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-new-password"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Nova Senha (mínimo 8 caracteres com número ou símbolo) *
                      </label>
                      <input
                        id="auth-new-password"
                        type="password"
                        maxLength={256}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading
                    ? (isEnglish ? 'Processing…' : 'Processando…')
                    : authMode === 'login'
                    ? (isEnglish ? 'Sign in to family dashboard' : 'Entrar no Painel da Família')
                    : authMode === 'register'
                    ? (isEnglish ? 'Create free family account' : 'Criar Conta Familiar Gratuita')
                    : authMode === 'recover'
                    ? (isEnglish ? 'Send secure reset instructions' : 'Gerar Link Seguro de Redefinição')
                    : (isEnglish ? 'Update password' : 'Atualizar Senha')}
                </button>
              </form>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 text-xs text-slate-500 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{isEnglish ? "Passwords protected with scrypt and independent random salts." : "Senhas protegidas com scrypt e salt aleatório independente."}</span>
            </div>
          </div>
        </section>

        {/* Planos */}
        <section id="planos" className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 font-display">
              Planos Simples para Cada Fase da Família
            </h2>
            <p className="text-sm text-slate-600">
              Comece gratuitamente com 1 perfil infantil e até 10 missões ativas.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900">{PLAN_CONFIGS.free.name}</h3>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">Grátis</p>
              <ul className="space-y-2 text-xs text-slate-600">
                {PLAN_CONFIGS.free.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900">{PLAN_CONFIGS.premium.name}</h3>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {new Intl.NumberFormat(isEnglish ? 'en-US' : 'pt-BR', { style: 'currency', currency: regionalPricing.currency }).format(regionalPricing.monthly)}{isEnglish ? '/month' : '/mês'}
                <span className="block text-xs font-normal text-slate-500">{isEnglish ? 'or' : 'ou'} {new Intl.NumberFormat(isEnglish ? 'en-US' : 'pt-BR', { style: 'currency', currency: regionalPricing.currency }).format(regionalPricing.yearly)}{isEnglish ? '/year' : '/ano'}</span>
              </p>
              <p className="text-[11px] text-slate-500">{isEnglish ? 'Prices shown for your region. Final billing availability depends on payment configuration.' : 'Preços exibidos para sua região. A cobrança depende da configuração do pagamento.'}</p>
              <ul className="space-y-2 text-xs text-slate-600">
                {PLAN_CONFIGS.premium.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
