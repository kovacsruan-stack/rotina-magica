import React, { useState } from 'react';
import {
  Sparkles,
  Star,
  Check,
  Shield,
  Volume2,
  Award,
  Gift,
  ArrowRight,
  Clock,
  Heart,
  ChevronDown,
  Globe,
  Smile,
  CheckCircle2,
  Lock,
  Users,
  Menu,
  X
} from 'lucide-react';
import { LumiMascot } from './LumiMascot.tsx';
import { useI18n, useCurrency, Language } from '../i18n/index.ts';
import { speechManager } from '../utils/speech.ts';
import { AudioDiagnosticBadge } from './AudioDiagnosticBadge.tsx';
import { PLAN_CONFIGS, SupportedCurrency } from '../domain/types.ts';
import { formatCurrencyPrice } from '../domain/rules.ts';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth }) => {
  const { lang, changeLanguage } = useI18n();
  const { currency } = useCurrency();

  // Mobile menu drawer state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Interactive sample mission state in Hero
  const [sampleDone, setSampleDone] = useState(false);
  const [sampleStars, setSampleStars] = useState(25);
  const [sampleSpeaking, setSampleSpeaking] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleLanguage = () => {
    const nextLang: Language = lang === 'pt-BR' ? 'en-US' : 'pt-BR';
    changeLanguage(nextLang);
  };

  const isEn = lang === 'en-US';

  const handleTestSpeech = () => {
    if (sampleSpeaking) {
      speechManager.stop();
      setSampleSpeaking(false);
      return;
    }

    const sampleMission = {
      id: 'sample-interactive-mission',
      familyId: 'sample',
      childId: 'all',
      title: isEn ? 'Brush teeth and wash face' : 'Escovar os dentes e lavar o rosto',
      description: isEn
        ? 'Leave your smile shining like a magic star!'
        : 'Deixar o sorriso brilhando como uma estrela mágica!',
      category: 'Higiene' as const,
      icon: 'sparkles',
      starsReward: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6] as any,
      frequency: 'daily' as const,
      requiresApproval: false,
      status: 'active' as const,
      createdAt: ''
    };

    setSampleSpeaking(true);
    speechManager.speakMission(
      sampleMission,
      lang,
      () => setSampleSpeaking(true),
      () => setSampleSpeaking(false),
      () => setSampleSpeaking(false)
    );
  };

  const handleSampleComplete = () => {
    if (sampleDone) return;
    setSampleDone(true);
    setSampleStars((prev) => prev + 5);
    speechManager.stop();
    setSampleSpeaking(false);
  };

  const faqs = [
    {
      q: isEn ? 'What ages is Magic Routine recommended for?' : 'Para qual faixa de idade a Rotina Mágica é indicada?',
      a: isEn
        ? 'It is designed for children aged 3 to 12. For pre-readers (3-6 years), the audio read-aloud button and visual cues allow them to understand tasks completely independently!'
        : 'É indicada para crianças de 3 a 12 anos. Para as que ainda não sabem ler (3 a 6 anos), o botão "Ouvir tarefa" e a raposinha Lumi permitem que a criança compreenda suas responsabilidades de forma 100% autônoma!'
    },
    {
      q: isEn ? 'Is the Free Plan really free forever?' : 'O Plano Gratuito é realmente grátis para sempre?',
      a: isEn
        ? 'Yes! You can manage 1 child profile and up to 10 daily active missions with rewards and audio without paying anything and without entering a credit card.'
        : 'Sim! Você pode cadastrar 1 perfil infantil e até 10 missões ativas diárias com recompensas e leitura por voz sem pagar nada e sem precisar cadastrar cartão de crédito.'
    },
    {
      q: isEn ? 'How does the Parental PIN work?' : 'Como funciona a proteção por PIN dos Pais?',
      a: isEn
        ? 'When creating your account, you define a 4-digit PIN. Children only see Kid Mode; only parents can access approvals, create missions, and edit rewards using the PIN.'
        : 'Ao criar sua conta, você escolhe um PIN de 4 dígitos. As crianças interagem apenas com a tela mágica infantil; somente os responsáveis com o PIN conseguem aprovar tarefas, criar novas missões e gerenciar a família.'
    },
    {
      q: isEn ? 'Are child photos and data safe (LGPD)?' : 'As fotos e dados das crianças estão protegidos (LGPD)?',
      a: isEn
        ? 'Yes, strict privacy by design! Profile photos are optional, compressed locally in your browser, never indexed publicly, and you have complete data export and account elimination rights.'
        : 'Totalmente! Seguimos o Art. 14 da LGPD com rigor. O envio de fotos é opcional, comprimido de forma privada no seu próprio navegador e protegido com isolamento familiar estrito. Você pode exportar seus dados em JSON ou apagar a conta quando desejar.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col selection:bg-amber-200">
      {/* 1. TOP NAVBAR FOR VISITORS */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 md:h-18 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 md:h-11 md:w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-400 text-white shadow-md shadow-amber-300/30">
              <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base md:text-xl tracking-tight text-slate-800 font-heading">
                Rotina Mágica
              </span>
              <span className="hidden md:inline-block ml-2 text-[10px] uppercase font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                {isEn ? 'Happy Families' : 'Famílias Felizes'}
              </span>
            </div>
          </div>

          {/* Navigation Links for Desktop */}
          <nav className="hidden lg:flex items-center gap-6 text-xs font-bold text-slate-600">
            <a href="#como-funciona" className="hover:text-amber-600 transition">
              {isEn ? 'How It Works' : 'Como Funciona'}
            </a>
            <a href="#vantagens" className="hover:text-amber-600 transition">
              {isEn ? 'Features' : 'Vantagens'}
            </a>
            <a href="#mascote-lumi" className="hover:text-amber-600 transition">
              {isEn ? 'Lumi Mascot' : 'Mascote Lumi'}
            </a>
            <a href="#planos" className="hover:text-amber-600 transition">
              {isEn ? 'Plans' : 'Planos'}
            </a>
            <a href="#duvidas" className="hover:text-amber-600 transition">
              {isEn ? 'FAQ' : 'Dúvidas'}
            </a>
          </nav>

          {/* Actions & Mobile Menu Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Language Switcher */}
            <button
              type="button"
              onClick={toggleLanguage}
              title={isEn ? 'Switch to Portuguese' : 'Mudar para Português'}
              aria-label={isEn ? 'Switch to Portuguese' : 'Mudar para Português'}
              className="h-8 px-2 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100/90 border border-slate-200/80 transition-colors flex items-center gap-1 shrink-0"
            >
              <Globe className="h-3 w-3 text-slate-400" />
              <span>{isEn ? 'EN' : 'PT'}</span>
            </button>

            {/* Desktop / Tablet Buttons (>= 640px) */}
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="min-h-[40px] px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 transition whitespace-nowrap"
              >
                {isEn ? 'Sign In' : 'Entrar'}
              </button>

              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="min-h-[40px] py-2 px-3.5 sm:px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs shadow-md shadow-amber-300/40 active:scale-95 transition flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{isEn ? 'Create Free Account' : 'Criar Conta Gratuita'}</span>
              </button>
            </div>

            {/* Mobile quick Entrar button (< 640px) */}
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="sm:hidden h-8 px-2.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-100 transition whitespace-nowrap"
            >
              {isEn ? 'Sign In' : 'Entrar'}
            </button>

            {/* Hamburger Button for Mobile / Tablet (< 1024px) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
              className={`lg:hidden h-8.5 w-8.5 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all active:scale-95 ${
                mobileMenuOpen
                  ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-300'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer Dropdown */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 top-16 md:top-18 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden animate-in fade-in duration-200"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="bg-white border-b border-slate-200 shadow-2xl px-4 py-5 max-h-[calc(100vh-4.5rem)] overflow-y-auto animate-in slide-in-from-top-2 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  {isEn ? 'Navigation' : 'Navegação do Aplicativo'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  aria-label={isEn ? 'Close menu' : 'Fechar menu'}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Navigation Items */}
              <div className="space-y-1.5">
                <a
                  href="#como-funciona"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-2xl hover:bg-amber-50/70 text-slate-700 hover:text-amber-800 transition active:scale-[0.99] group border border-transparent hover:border-amber-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white transition">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold leading-tight">
                        {isEn ? 'How It Works' : 'Como Funciona'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isEn ? 'The playful routine method' : 'O método lúdico em 3 passos'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition" />
                </a>

                <a
                  href="#vantagens"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-2xl hover:bg-amber-50/70 text-slate-700 hover:text-amber-800 transition active:scale-[0.99] group border border-transparent hover:border-amber-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white transition">
                      <Star className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold leading-tight">
                        {isEn ? 'Features & Benefits' : 'Vantagens & Autonomia'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isEn ? 'Habits without shouting or tears' : 'Sem brigas, rotinas com alegria'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition" />
                </a>

                <a
                  href="#mascote-lumi"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-2xl hover:bg-amber-50/70 text-slate-700 hover:text-amber-800 transition active:scale-[0.99] group border border-transparent hover:border-amber-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white transition">
                      <Smile className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold leading-tight">
                        {isEn ? 'Lumi Mascot' : 'Mascote Lumi'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isEn ? 'The friendly guide fox' : 'A raposinha mágica que incentiva'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition" />
                </a>

                <a
                  href="#planos"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-2xl hover:bg-amber-50/70 text-slate-700 hover:text-amber-800 transition active:scale-[0.99] group border border-transparent hover:border-amber-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white transition">
                      <Award className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold leading-tight">
                        {isEn ? 'Plans & Pricing' : 'Planos & Valores'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isEn ? 'Free Plan and Premium options' : 'Plano Gratuito e Premium Familiar'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition" />
                </a>

                <a
                  href="#duvidas"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-2xl hover:bg-amber-50/70 text-slate-700 hover:text-amber-800 transition active:scale-[0.99] group border border-transparent hover:border-amber-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white transition">
                      <Users className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold leading-tight">
                        {isEn ? 'FAQ' : 'Dúvidas Frequentes'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isEn ? 'Questions answered for parents' : 'Perguntas e respostas para os pais'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition" />
                </a>
              </div>

              {/* Mobile Actions in Drawer */}
              <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('register');
                  }}
                  className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-sm shadow-md shadow-amber-300/40 active:scale-95 transition flex items-center justify-center gap-2 text-center"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{isEn ? 'Create Free Account' : 'Criar Conta Gratuita'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('login');
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center justify-center gap-2 text-center"
                >
                  <span>{isEn ? 'Sign In to Guardian Area' : 'Acesso dos Responsáveis (Entrar)'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative overflow-hidden pt-10 pb-16 md:py-20 bg-gradient-to-b from-amber-50/70 via-white to-slate-50 border-b border-slate-200/60">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Column */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-100/80 px-3.5 py-1.5 text-xs font-bold text-amber-800 border border-amber-200 shadow-xs">
                <Sparkles className="h-4 w-4 text-amber-600" />
                <span>{isEn ? 'The Playful Routine & Habit Method' : 'O Método Lúdico de Rotinas e Hábitos Positivos'}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight font-heading leading-tight md:leading-tight text-balance">
                {isEn ? 'Routines without tears or shouting.' : 'Rotinas sem birras ou gritos.'}{' '}
                <span className="inline sm:block lg:inline text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-orange-500">
                  {isEn ? 'Healthy habits with autonomy.' : 'Hábitos saudáveis com autonomia.'}
                </span>
              </h1>

              <p className="text-sm sm:text-base md:text-lg text-slate-600 leading-relaxed text-balance max-w-2xl mx-auto lg:mx-0">
                {isEn
                  ? 'The platform where kids complete everyday missions, earn auditable magic stars with Lumi the Fox, and redeem family rewards.'
                  : 'A plataforma onde crianças cumprem tarefas do dia a dia, conquistam estrelas mágicas auditáveis com a ajuda da raposinha Lumi e trocam por recompensas combinadas em família.'}
              </p>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full sm:w-auto min-h-[48px] py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-sm shadow-xl shadow-amber-300/40 active:scale-95 transition flex items-center justify-center gap-2 text-center"
                >
                  <span>{isEn ? 'Create Free Family Account' : 'Criar Minha Conta Familiar Gratuita'}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>

                <a
                  href="#vantagens"
                  className="w-full sm:w-auto min-h-[48px] py-3.5 px-6 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-sm shadow-xs transition flex items-center justify-center gap-2 text-center"
                >
                  <span>{isEn ? 'Explore Features' : 'Conhecer as Vantagens'}</span>
                </a>
              </div>

              {/* Trust highlights */}
              <div className="pt-3 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 text-xs sm:text-sm font-semibold text-slate-500">
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  {isEn ? '100% Free Forever Tier' : 'Plano 100% Gratuito'}
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  {isEn ? 'No credit card required' : 'Sem cartão de crédito'}
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <Shield className="h-4 w-4 text-amber-500 shrink-0" />
                  {isEn ? 'LGPD & Privacy Compliant' : 'Conforme LGPD (Art. 14)'}
                </span>
              </div>
            </div>

            {/* Right Column: Live Interactive Demo Box with Lumi */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <LumiMascot expression={sampleDone ? 'all-done' : 'happy'} size="sm" />
                    <div>
                      <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">
                        {isEn ? 'Kid Mode Demo' : 'Demonstração Modo Criança'}
                      </span>
                      <h4 className="text-sm font-bold text-slate-800">
                        {isEn ? 'Try It Right Now!' : 'Teste Agora Mesmo!'}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 font-mono-numbers text-xs font-black text-amber-600 border border-amber-200">
                    <Star className="h-3.5 w-3.5 fill-amber-500" />
                    <span>{sampleStars}</span>
                  </div>
                </div>

                {/* Sample Mission Card */}
                <div
                  className={`p-4 rounded-2xl border transition ${
                    sampleDone
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-2 py-0.5 rounded-md">
                        {isEn ? 'Hygiene' : 'Higiene'}
                      </span>
                      <h5 className="text-sm font-bold text-slate-800">
                        {isEn ? 'Brush teeth and wash face' : 'Escovar os dentes e lavar o rosto'}
                      </h5>
                      <p className="text-xs text-slate-500">
                        {isEn
                          ? 'Leave your smile shining like a magic star!'
                          : 'Deixar o sorriso brilhando como uma estrela mágica!'}
                      </p>
                    </div>

                    <span className="font-mono-numbers font-black text-amber-600 text-xs shrink-0">
                      +5 ★
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTestSpeech}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                          sampleSpeaking
                            ? 'bg-amber-500 text-white animate-pulse'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{sampleSpeaking ? (isEn ? 'Speaking...' : 'Ouvindo...') : (isEn ? 'Listen task' : 'Ouvir tarefa')}</span>
                      </button>
                      <AudioDiagnosticBadge />
                    </div>

                    <button
                      type="button"
                      disabled={sampleDone}
                      onClick={handleSampleComplete}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                        sampleDone
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 shadow-sm'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{sampleDone ? (isEn ? 'Done! +5 ★' : 'Feita! +5 ★') : (isEn ? 'Mark done' : 'Marcar como feita')}</span>
                    </button>
                  </div>
                </div>

                {sampleDone && (
                  <p className="text-[11px] text-center text-emerald-700 font-semibold animate-in fade-in">
                    {isEn ? '🎉 Mission completed! Stars credited to child balance!' : '🎉 Missão concluída! Estrelas adicionadas à conta da criança!'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS (COMO FUNCIONA) - DEDICATED STEP-BY-STEP WORKFLOW */}
      <section id="como-funciona" className="py-16 md:py-24 bg-slate-50 border-b border-slate-200/60">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              {isEn ? 'Step-by-Step Guide' : 'Passo a Passo Descomplicado'}
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 font-heading mt-3 text-balance">
              {isEn ? 'How Magic Routine Works in Practice' : 'Como Funciona o Rotina Mágica na Prática'}
            </h2>
            <p className="text-sm md:text-base text-slate-500 mt-2 text-balance">
              {isEn
                ? 'From creating your family account to celebrating healthy habits, see how simple daily routines become with Lumi.'
                : 'Da criação da conta até a comemoração das conquistas, veja como a rotina familiar se torna leve e divertida com a Lumi.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Step 1 */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 bg-amber-100/70 px-2.5 py-1 rounded-lg">
                    {isEn ? 'Step 1' : 'Passo 1'}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                    <Lock className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {isEn ? 'Family Account & Security PIN' : 'Conta Familiar e PIN Seguro'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-2">
                  {isEn
                    ? 'Parents sign up in under a minute and define a 4-digit parental PIN. This protects mission creation, reward rules, and star approvals.'
                    : 'O responsável cria a conta gratuita em menos de 1 minuto e define seu PIN de 4 dígitos. Esse código protege regras, novas missões e aprovação de estrelas.'}
                </p>
              </div>
              <div className="pt-2 text-[11px] font-semibold text-amber-700">
                {isEn ? '✓ Safe isolation between parents and kids' : '✓ Isolamento seguro entre pais e crianças'}
              </div>
            </div>

            {/* Step 2 */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-sky-700 bg-sky-100/70 px-2.5 py-1 rounded-lg">
                    {isEn ? 'Step 2' : 'Passo 2'}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
                    <Users className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {isEn ? 'Child Profiles & Avatars' : 'Perfis Infantis Personalizados'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-2">
                  {isEn
                    ? 'Add child profiles with name, age, and choose a cheerful avatar or optional secure photo (locally compressed with strict LGPD Art. 14 privacy).'
                    : 'Cadastre cada filho(a) com nome, idade e escolha um avatar acolhedor ou foto segura (com compressão local privada e total conformidade com a LGPD).'}
                </p>
              </div>
              <div className="pt-2 text-[11px] font-semibold text-sky-700">
                {isEn ? '✓ Custom space for each sibling' : '✓ Espaço exclusivo para cada irmão(ã)'}
              </div>
            </div>

            {/* Step 3 */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 bg-indigo-100/70 px-2.5 py-1 rounded-lg">
                    {isEn ? 'Step 3' : 'Passo 3'}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                    <Clock className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {isEn ? 'Missions, Schedule & Days' : 'Configuração de Missões e Horários'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-2">
                  {isEn
                    ? 'Create daily habits (brushing teeth, tidying toys, reading, homework) selecting days of the week, suggested hours, and star reward amounts.'
                    : 'Crie hábitos do dia a dia (escovar os dentes, guardar brinquedos, lição, banho) escolhendo dias da semana, horário sugerido e o valor em estrelas.'}
                </p>
              </div>
              <div className="pt-2 text-[11px] font-semibold text-indigo-700">
                {isEn ? '✓ Instant or parental approval options' : '✓ Aprovação parental ou imediata'}
              </div>
            </div>

            {/* Step 4 */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-100/70 px-2.5 py-1 rounded-lg">
                    {isEn ? 'Step 4' : 'Passo 4'}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                    <Volume2 className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {isEn ? 'Kid Mode & Lumi Audio Read-Aloud' : 'Modo Criança e Leitura por Voz'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-2">
                  {isEn
                    ? 'Children view their daily missions independently. Pre-readers (3-6 yrs) can tap the voice button to hear Lumi read instructions, then mark tasks done!'
                    : 'A criança acessa seu espaço autônomo. Quem ainda não sabe ler pode tocar no botão de voz para a Lumi ler a tarefa, marcando a conclusão com orgulho!'}
                </p>
              </div>
              <div className="pt-2 text-[11px] font-semibold text-emerald-700">
                {isEn ? '✓ Real autonomy for ages 3 to 12' : '✓ Autonomia real dos 3 aos 12 anos'}
              </div>
            </div>

            {/* Step 5 */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-purple-700 bg-purple-100/70 px-2.5 py-1 rounded-lg">
                    {isEn ? 'Step 5' : 'Passo 5'}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-purple-100 text-purple-700">
                    <Heart className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {isEn ? 'Parental Review & Encouragement Notes' : 'Aprovação dos Pais e Recados com Afeto'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-2">
                  {isEn
                    ? 'Parents unlock the approvals tab with their PIN, check finished tasks, approve stars, and send positive feedback notes directly to the child\'s screen.'
                    : 'Os pais entram com o PIN, conferem as missões concluídas, aprovam as estrelas e podem deixar bilhetinhos de carinho e incentivo positivo na tela da criança.'}
                </p>
              </div>
              <div className="pt-2 text-[11px] font-semibold text-purple-700">
                {isEn ? '✓ Constructive guidance without friction' : '✓ Reforço afetivo e sem discussões'}
              </div>
            </div>

            {/* Step 6 */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 bg-amber-100/70 px-2.5 py-1 rounded-lg">
                    {isEn ? 'Step 6' : 'Passo 6'}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                    <Gift className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {isEn ? 'Reward Redemption & Auditable Ledger' : 'Resgate de Recompensas e Extrato de Estrelas'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-2">
                  {isEn
                    ? 'Kids exchange their hard-earned stars in the Family Reward Store for combined real-world prizes (movie night, park trip), with every transaction auditable.'
                    : 'As crianças trocam suas estrelas na Loja Mágica por experiências combinadas em família (sessão de pipoca, parquinho, gibi novo), com extrato auditável completo.'}
                </p>
              </div>
              <div className="pt-2 text-[11px] font-semibold text-amber-700">
                {isEn ? '✓ Meaningful non-monetary rewards' : '✓ Recompensas afetivas e saudáveis'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. BENEFITS SECTION (VANTAGENS) - INDEPENDENT VALUE PILLARS */}
      <section id="vantagens" className="py-16 md:py-24 bg-white border-b border-slate-200/60">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              {isEn ? 'Why Magic Routine' : 'Vantagens Exclusivas'}
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 font-heading mt-3 text-balance">
              {isEn ? 'Transforming Routine Into Healthy Family Connection' : 'Benefícios Reais para a Vida e o Futuro dos Seus Filhos'}
            </h2>
            <p className="text-sm md:text-base text-slate-500 mt-2 text-balance">
              {isEn
                ? 'Discover why thousands of guardians choose Magic Routine over traditional sticker charts or stressful reminders.'
                : 'Entenda por que o Rotina Mágica substitui quadros de adesivos cansativos e acaba com o desgaste emocional das ordens repetitivas.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Pillar 1 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-slate-900 shadow-md">
                <Smile className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {isEn ? 'Child Autonomy & Independence' : 'Autonomia e Independência Infantil'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isEn
                  ? 'Children learn to manage their daily commitments without parents nagging. The visual cards and read-aloud voice give them confidence and pride.'
                  : 'A criança assume o controle das próprias tarefas diárias sem depender de cobrança constante. O estímulo visual e a voz da Lumi geram orgulho e autoconfiança.'}
              </p>
            </div>

            {/* Pillar 2 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-400 text-slate-900 shadow-md">
                <Heart className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {isEn ? 'Family Harmony Without Shouting' : 'Harmonia Familiar sem Birras ou Gritaria'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isEn
                  ? 'Replace daily negotiations and evening friction with clear, agreed-upon expectations that children eagerly anticipate completing.'
                  : 'Substitua discussões desgastantes e o estresse do final do dia por combinados claros que as crianças cumprem com entusiasmo e motivação natural.'}
              </p>
            </div>

            {/* Pillar 3 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-400 text-slate-900 shadow-md">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {isEn ? 'Positive Reinforcement & Healthy Gamification' : 'Incentivo Positivo e Gamificação Saudável'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isEn
                  ? 'Educational psychology proven: acknowledging effort through stars and shared experiences builds long-lasting habits rather than entitlement.'
                  : 'Fundamentado em psicologia do desenvolvimento: o reconhecimento pelo esforço com estrelas e afeto constrói hábitos sólidos para toda a vida.'}
              </p>
            </div>

            {/* Pillar 4 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-400 text-slate-900 shadow-md">
                <Shield className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {isEn ? '4-Digit Parental Security & Guardian Center' : 'Proteção Parental com PIN de 4 Dígitos'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isEn
                  ? 'Children cannot alter rules, give themselves stars, or access adult settings. The 4-digit PIN ensures complete parental oversight.'
                  : 'A criança nunca tem acesso a alterar regras, inflacionar saldos ou mudar configurações familiares. O PIN numérico garante total controle aos pais.'}
              </p>
            </div>

            {/* Pillar 5 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-400 text-slate-900 shadow-md">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {isEn ? 'Privacy by Design (LGPD Art. 14 / GDPR)' : 'Privacidade e LGPD por Padrão'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isEn
                  ? 'No commercial ads, no public profile indexes, client-side photo compression, and complete 1-click JSON export and account deletion rights.'
                  : 'Sem propagandas invasivas, sem rastreadores comerciais. Fotos processadas localmente, isolamento rigoroso por família e direito de exclusão total.'}
              </p>
            </div>

            {/* Pillar 6 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-400 text-slate-900 shadow-md">
                <Clock className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {isEn ? 'Time Savings & Daily Peace of Mind' : 'Economia de Tempo e Rotinas Flexíveis'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isEn
                  ? 'Set it up once, schedule days of the week, and save hours every single week. More quality family time for play, storytelling, and smiles.'
                  : 'Configure uma única vez por dias da semana e economize horas preciosas de desgaste. Mais tempo de qualidade em família para brincar, conversar e sorrir.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. LUMI MASCOT SPOTLIGHT */}
      <section id="mascote-lumi" className="py-16 md:py-24 bg-white overflow-hidden">
        <div className="max-w-6xl mx-auto px-4">
          <div className="rounded-3xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 p-8 md:p-12 text-white shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-4 max-w-xl text-center md:text-left">
              <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider">
                {isEn ? 'Friend & Companion' : 'Amiga e Companheira'}
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black font-heading leading-tight">
                {isEn
                  ? 'Meet Lumi, the magic fox who turns daily habits into fun!'
                  : 'Conheça a Lumi, a raposinha mágica que transforma hábitos em diversão!'}
              </h2>
              <p className="text-amber-100 text-sm md:text-base leading-relaxed">
                {isEn
                  ? 'Designed with love to be your child\'s companion. Lumi reacts with cheerful expressions, celebrations, and encouragement.'
                  : 'Desenhada com carinho para ser a parceira diária dos pequenos. A Lumi reage às conquistas da criança com expressões alegres, encorajadoras e acolhedoras.'}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full sm:w-auto min-h-[48px] py-3.5 px-6 rounded-2xl bg-white text-slate-900 font-bold text-xs sm:text-sm shadow-lg hover:bg-amber-50 active:scale-95 transition inline-flex items-center justify-center gap-2 text-center"
                >
                  <span>{isEn ? 'Start the Journey with Lumi' : 'Começar a Jornada com a Lumi'}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center p-4 bg-white/20 rounded-3xl backdrop-blur-sm border border-white/30 shrink-0">
              <LumiMascot
                expression="celebrating"
                size="hero"
                speechBubble={isEn ? "Let's earn lots of stars together today!" : "Vamos conquistar muitas estrelas juntos hoje!"}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. TRANSPARENT PRICING SECTION WITH MULTI-CURRENCY SELECTOR */}
      <section id="planos" className="py-16 md:py-24 bg-slate-50 border-t border-slate-200/60">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              {isEn ? 'Transparent Pricing' : 'Planos Transparentes'}
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 font-heading mt-3 text-balance">
              {isEn ? 'Start 100% free. Upgrade as your family grows.' : 'Comece 100% grátis. Evolua quando sua família crescer.'}
            </h2>
            <p className="text-sm md:text-base text-slate-500 mt-2 text-balance">
              {isEn
                ? 'No hidden fees, no automatic surprises, and no card needed for the free tier.'
                : 'Sem pegadinhas, sem cobranças automáticas invisíveis e sem necessidade de cartão no plano grátis.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Free Plan Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {isEn ? 'To Get Started' : 'Para Começar'}
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-1 font-heading">
                  {PLAN_CONFIGS.free.name}
                </h3>
                <div className="mt-3 text-3xl sm:text-4xl font-black text-slate-900 font-mono-numbers">
                  {formatCurrencyPrice(0, currency)}
                  <span className="text-xs font-medium text-slate-400"> {isEn ? '/ forever' : '/ para sempre'}</span>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  {isEn
                    ? 'Everything you need to organize your child routine with zero costs.'
                    : 'Tudo o que você precisa para organizar a rotina do seu filho sem custos.'}
                </p>

                <ul className="mt-6 space-y-3 text-xs sm:text-sm text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span><strong>1 {isEn ? 'active child profile' : 'perfil infantil ativo'}</strong></span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>{isEn ? 'Up to 10 active missions' : 'Até 10 missões ativas simultâneas'}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>{isEn ? 'Audio read-aloud for kids' : 'Leitura de tarefas em voz alta'}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>{isEn ? 'Lumi mascot with celebrations' : 'Mascote Lumi com reações mágicas'}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>{isEn ? 'Custom reward catalog' : 'Catálogo de recompensas combinadas'}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>{isEn ? 'Parental Center with 4-digit PIN' : 'Área Parental com PIN de 4 dígitos'}</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center justify-center text-center"
                >
                  {isEn ? 'Create Free Account Now' : 'Criar Conta Gratuita Agora'}
                </button>
              </div>
            </div>

            {/* Premium Plan Card */}
            <div className="rounded-3xl border-2 border-amber-400 bg-amber-50/50 p-6 sm:p-7 shadow-xl flex flex-col justify-between relative">
              <span className="absolute -top-3.5 right-6 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-1 text-[11px] font-black uppercase text-white shadow-md">
                {isEn ? 'Most Popular' : 'Mais Popular'}
              </span>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  {isEn ? 'For The Whole Family' : 'Para Toda a Família'}
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-1 font-heading">
                  {PLAN_CONFIGS.premium.name}
                </h3>
                <div className="mt-3 text-3xl sm:text-4xl font-black text-amber-700 font-mono-numbers">
                  {formatCurrencyPrice(PLAN_CONFIGS.premium.prices[currency].monthly, currency)}
                  <span className="text-xs font-medium text-slate-500"> {isEn ? '/ month' : '/ mês'}</span>
                </div>
                <p className="text-xs font-bold text-emerald-700 mt-1">
                  {isEn
                    ? `or ${formatCurrencyPrice(PLAN_CONFIGS.premium.prices[currency].yearly, currency)} / year (33% OFF)`
                    : `ou ${formatCurrencyPrice(PLAN_CONFIGS.premium.prices[currency].yearly, currency)} no plano anual (33% OFF)`}
                </p>

                <ul className="mt-6 space-y-3 text-xs sm:text-sm text-slate-800">
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{isEn ? 'Up to 10 active child profiles' : 'Até 10 perfis de crianças ativos'}</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{isEn ? 'Up to 100 simultaneous active missions' : 'Até 100 missões ativas simultâneas'}</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{isEn ? 'Full auditable star transactions ledger' : 'Histórico e extrato completo auditável de estrelas'}</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{isEn ? 'All categories and custom scheduled times' : 'Todas as categorias e horários programados'}</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{isEn ? 'Data export (JSON) for doctors or educators' : 'Exportação de relatórios para psicólogos ou pedagogos'}</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{isEn ? 'Priority family support' : 'Suporte prioritário à família'}</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-amber-200">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center justify-center text-center"
                >
                  {isEn ? 'Try Premium Family' : 'Experimentar Família Premium'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ */}
      <section id="duvidas" className="py-16 md:py-24 bg-white">
        <div className="max-w-4xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              {isEn ? 'Help & Q&A' : 'Tira-Dúvidas'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-heading mt-3 text-balance">
              {isEn ? 'Frequently Asked Questions' : 'Perguntas Frequentes'}
            </h2>
          </div>

          <div className="space-y-3.5">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden transition"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full min-h-[48px] p-4 sm:p-5 text-left font-bold text-sm sm:text-base text-slate-800 flex items-start sm:items-center justify-between gap-3"
                >
                  <span className="leading-snug">{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 shrink-0 mt-0.5 sm:mt-0 transition-transform ${
                      openFaq === i ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-4 sm:px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 text-pretty">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FOOTER */}
      <footer className="mt-auto bg-slate-900 text-slate-400 py-12 border-t border-slate-800 text-xs">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-8 border-b border-slate-800 text-center md:text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400 text-slate-900 font-bold">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <span className="text-base font-bold text-white font-heading">
                  Rotina Mágica
                </span>
                <p className="text-[11px] text-slate-400">
                  {isEn
                    ? 'Kids habits with missions, stars, and safe parental monitoring.'
                    : 'Hábitos infantis com missões, estrelas e acompanhamento seguro.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 font-medium text-slate-300">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="hover:text-amber-400 transition"
              >
                {isEn ? 'Guardian Access' : 'Acesso dos Responsáveis'}
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="hover:text-amber-400 transition"
              >
                {isEn ? 'Free Registration' : 'Cadastro Gratuito'}
              </button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-500 text-[11px]">
            <p>© {new Date().getFullYear()} Rotina Mágica. {isEn ? 'All rights reserved.' : 'Todos os direitos reservados.'}</p>
            <p className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-emerald-500" />
              <span>{isEn ? 'Compliance with Brazilian General Data Protection Law (LGPD Art. 14)' : 'Conformidade com a LGPD (Lei nº 13.709/2018, Art. 14 - Dados de Crianças e Adolescentes)'}</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
