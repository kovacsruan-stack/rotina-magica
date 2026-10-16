import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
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
  const [regionalPricing, setRegionalPricing] = useState<{ country: string; currency: 'BRL' | 'EUR' | 'USD'; monthly: number; yearly: number }>(() => {
    const locale = (typeof navigator !== 'undefined' ? navigator.language : 'pt-BR').toLowerCase();
    if (locale.includes('-us') || locale.includes('-ca')) return { country: locale.endsWith('-ca') ? 'CA' : 'US', currency: 'USD', monthly: 4.99, yearly: 39.99 };
    if (/-(at|be|cy|de|ee|es|fi|fr|gr|hr|ie|it|lt|lu|lv|mt|nl|pt|sk|si)/.test(locale)) return { country: locale.slice(-2).toUpperCase(), currency: 'EUR', monthly: 4.99, yearly: 39.99 };
    return { country: 'BR', currency: 'BRL', monthly: 14.90, yearly: 119.90 };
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
        if (!localStorage.getItem('rotina_magica_language')) {
          const nextLanguage = country === 'BR' ? 'pt-BR' : 'en';
          setLanguage(nextLanguage);
          document.documentElement.lang = nextLanguage;
        }
      })
      .catch(() => {
        // Keep locale-based defaults if the hosting platform does not provide country headers.
      });
    return () => { active = false; };
  }, []);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'recover' | 'resetWithToken'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
        if (password.length < 8 || !/[\d!@#$%^&*(),.?":{}|<>_\-=+]/.test(password)) {
          setError(isEnglish ? 'Password must be at least 8 characters and include a number or special symbol.' : 'A senha deve conter no mínimo 8 caracteres e pelo menos um número ou símbolo especial.');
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
        if (newPassword.length < 8 || !/[\d!@#$%^&*(),.?":{}|<>_\-=+]/.test(newPassword)) {
          setError(isEnglish ? 'New password must be at least 8 characters and include a number or special symbol.' : 'A nova senha deve ter no mínimo 8 caracteres e conter pelo menos um número ou símbolo especial.');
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
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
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
            <select id="language-select" value={language} onChange={(e) => { const next = e.target.value === 'en' ? 'en' : 'pt-BR'; setLanguage(next); localStorage.setItem('rotina_magica_language', next); }} className="min-h-10 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700" aria-label="Language / Idioma"><option value="pt-BR">🇧🇷 Português</option><option value="en">🇺🇸 English</option></select>
            {demoEnabled && (
              <button
                type="button"
                onClick={() => {
                  void onEnterDemoFamily().catch((err) => {
                    setError(err instanceof Error ? err.message : 'Não foi possível abrir a demonstração.');
                  });
                }}
                className="min-h-11 px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="sm:hidden">Demonstração</span>
                <span className="hidden sm:inline">Acessar Conta Demonstração</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-12 space-y-10 sm:space-y-16">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 md:p-10">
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

            {demoEnabled && (
              <div className="pt-8 mt-8 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <MascotAvatar avatarId="fox" size="md" />
                  <MascotAvatar avatarId="owl" size="md" />
                  <div className="text-xs text-slate-600">
                    <p className="font-semibold text-slate-900">{isEnglish ? "Ready to try it now?" : "Pronto para testar agora?"}</p>
                    <p>{isEnglish ? "Try the preconfigured Oliveira Family or create your account." : "Entre com a Família Oliveira pré-configurada ou crie sua conta."}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void onEnterDemoFamily().catch((err) => {
                      setError(err instanceof Error ? err.message : 'Não foi possível abrir a demonstração.');
                    });
                  }}
                  className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs whitespace-nowrap cursor-pointer"
                >
                  <span className="sm:hidden">{isEnglish ? "Try the demo" : "Testar demonstração"}</span>
                  <span className="hidden sm:inline">{isEnglish ? "Try Oliveira Family (One Click)" : "Testar Família Oliveira (1 Clique)"}</span>
                </button>
              </div>
            )}
          </div>

          {/* Card de Autenticação */}
          <div className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 flex flex-col justify-between">
            <div className="space-y-6">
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
                  Criar Conta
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
                  Recuperar
                </button>
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900 font-display">
                  {authMode === 'login'
                    ? 'Acesso dos Responsáveis'
                    : authMode === 'register'
                    ? 'Cadastro da Família'
                    : authMode === 'recover'
                    ? 'Recuperar Senha por E-mail'
                    : 'Definir Nova Senha com Token'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {authMode === 'login'
                    ? 'Use sua conta familiar ou os dados de demonstração preenchidos.'
                    : authMode === 'register'
                    ? 'Crie um ambiente isolado com senhas e PIN com hash criptográfico.'
                    : authMode === 'recover'
                    ? 'Gere um link seguro de redefinição com token de uso único.'
                    : 'Insira o token seguro e a nova senha.'}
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
                        Nome da Família *
                      </label>
                      <input
                        id="auth-family-name"
                        type="text"
                        required
                        value={familyName}
                        onChange={(e) => setFamilyName(e.target.value)}
                        placeholder="Ex.: Família Silva"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-guardian-name"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Seu Nome (Responsável) *
                      </label>
                      <input
                        id="auth-guardian-name"
                        type="text"
                        required
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="Ex.: Ana Silva"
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
                      E-mail do Responsável *
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="responsavel@exemplo.com.br"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}

                {(authMode === 'login' || authMode === 'register') && (
                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      {authMode === 'register'
                        ? 'Senha (mínimo 8 caracteres com número/símbolo) *'
                        : 'Senha *'}
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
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
                    ? 'Processando...'
                    : authMode === 'login'
                    ? 'Entrar no Painel da Família'
                    : authMode === 'register'
                    ? 'Criar Conta Familiar Gratuita'
                    : authMode === 'recover'
                    ? 'Gerar Link Seguro de Redefinição'
                    : 'Atualizar Senha'}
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
