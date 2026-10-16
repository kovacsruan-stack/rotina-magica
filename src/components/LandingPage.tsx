import React, { useEffect, useState } from 'react';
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
  Users
} from 'lucide-react';
import { LumiMascot } from './LumiMascot.tsx';
import { useI18n, Language } from '../i18n/index.ts';
import { speechManager } from '../utils/speech.ts';
import { PLAN_CONFIGS } from '../domain/types.ts';
import type { SupportedCurrency } from '../domain/types.ts';
import { formatCurrencyPrice } from '../domain/rules.ts';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth }) => {
  const { lang, changeLanguage } = useI18n();

  // Interactive sample mission state in Hero
  const [currency, setCurrency] = useState<SupportedCurrency>('BRL');
  const [sampleDone, setSampleDone] = useState(false);
  const [sampleStars, setSampleStars] = useState(25);
  const [sampleSpeaking, setSampleSpeaking] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let isMounted = true;

    fetch('/api/geo-currency')
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { currency?: string } | null) => {
        if (
          isMounted &&
          data &&
          (data.currency === 'BRL' || data.currency === 'USD' || data.currency === 'EUR')
        ) {
          setCurrency(data.currency);
        }
      })
      .catch(() => {
        // BRL is the explicit fallback when trusted regional data is unavailable.
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const toggleLanguage = () => {
    const nextLang: Language = lang === 'pt-BR' ? 'en-US' : 'pt-BR';
    changeLanguage(nextLang);
  };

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
      title: lang === 'en-US' ? 'Brush teeth and wash face' : 'Escovar os dentes e lavar o rosto',
      description: lang === 'en-US' ? 'Leave your smile shining like a magic star!' : 'Deixar o sorriso brilhando como uma estrela mágica!',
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
      q: lang === 'en-US' ? 'What ages is Magic Routine recommended for?' : 'Para qual faixa de idade a Rotina Mágica é indicada?',
      a: lang === 'en-US'
        ? 'It is designed for children aged 3 to 12. For pre-readers (3-6 years), the audio read-aloud button and visual cues allow them to understand tasks completely independently!'
        : 'É indicada para crianças de 3 a 12 anos. Para as que ainda não sabem ler (3 a 6 anos), o botão "Ouvir tarefa" e a raposinha Lumi permitem que a criança compreenda suas responsabilidades de forma 100% autônoma!'
    },
    {
      q: lang === 'en-US' ? 'Is the Free Plan really free forever?' : 'O Plano Gratuito é realmente grátis para sempre?',
      a: lang === 'en-US'
        ? 'Yes! You can manage 1 child profile and up to 10 daily active missions with rewards and audio without paying anything and without entering a credit card.'
        : 'Sim! Você pode cadastrar 1 perfil infantil e até 10 missões ativas diárias com recompensas e leitura por voz sem pagar nada e sem precisar cadastrar cartão de crédito.'
    },
    {
      q: lang === 'en-US' ? 'How does the Parental PIN work?' : 'Como funciona a proteção por PIN dos Pais?',
      a: lang === 'en-US'
        ? 'When creating your account, you define a 4-digit PIN. Children only see Kid Mode; only parents can access approvals, create missions, and edit rewards using the PIN.'
        : 'Ao criar sua conta, você escolhe um PIN de 4 dígitos. As crianças interagem apenas com a tela mágica infantil; somente os responsáveis com o PIN conseguem aprovar tarefas, criar novas missões e gerenciar a família.'
    },
    {
      q: lang === 'en-US' ? 'Are child photos and data safe (LGPD)?' : 'As fotos e dados das crianças estão protegidos (LGPD)?',
      a: lang === 'en-US'
        ? 'Yes, strict privacy by design! Profile photos are optional, compressed locally in your browser, never indexed publicly, and you have complete data export and account elimination rights.'
        : 'Totalmente! Seguimos o Art. 14 da LGPD com rigor. O envio de fotos é opcional, comprimido de forma privada no seu próprio navegador e protegido com isolamento familiar estrito. Você pode exportar seus dados em JSON ou apagar a conta quando desejar.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col selection:bg-amber-200">
      {/* 1. TOP NAVBAR FOR VISITORS */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 h-16 md:h-18 flex items-center justify-between gap-2 sm:gap-4">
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
                Famílias Felizes
              </span>
            </div>
          </div>

          {/* Navigation Links (Desktop/Tablet) */}
          <nav className="hidden lg:flex items-center gap-6 text-xs font-bold text-slate-600">
            <a href="#como-funciona" className="hover:text-amber-600 transition">
              Como Funciona
            </a>
            <a href="#vantagens" className="hover:text-amber-600 transition">
              Vantagens
            </a>
            <a href="#mascote-lumi" className="hover:text-amber-600 transition">
              Mascote Lumi
            </a>
            <a href="#planos" className="hover:text-amber-600 transition">
              Planos
            </a>
            <a href="#duvidas" className="hover:text-amber-600 transition">
              Dúvidas
            </a>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              title="Trocar Idioma"
              className="min-h-[40px] sm:min-h-[44px] px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition flex items-center gap-1"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang === 'pt-BR' ? 'PT' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 transition whitespace-nowrap"
            >
              Entrar
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="min-h-[40px] sm:min-h-[44px] py-2 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs shadow-md shadow-amber-300/40 active:scale-95 transition flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Criar Conta Gratuita</span>
              <span className="sm:hidden">Começar</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative overflow-hidden pt-10 pb-16 md:py-20 bg-gradient-to-b from-amber-50/70 via-white to-slate-50 border-b border-slate-200/60">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Column: Copy & CTAs */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-100/80 px-3.5 py-1.5 text-xs font-bold text-amber-800 border border-amber-200 shadow-xs">
                <Sparkles className="h-4 w-4 text-amber-600" />
                <span>O Método Lúdico de Rotinas e Hábitos Positivos</span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight font-heading leading-tight md:leading-tight text-balance">
                Rotinas sem birras ou gritos.{' '}
                <span className="inline sm:block lg:inline text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-orange-500">
                  Hábitos saudáveis com autonomia.
                </span>
              </h1>

              <p className="text-sm sm:text-base md:text-lg text-slate-600 leading-relaxed text-balance max-w-2xl mx-auto lg:mx-0">
                A plataforma onde crianças cumprem tarefas do dia a dia, conquistam estrelas mágicas auditáveis com a ajuda da raposinha Lumi e trocam por recompensas combinadas em família.
              </p>

              {/* CTAs with generous touch targets and adaptive labels */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full sm:w-auto min-h-[48px] py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-sm shadow-xl shadow-amber-300/40 active:scale-95 transition flex items-center justify-center gap-2 text-center"
                >
                  <span className="sm:hidden">Criar Conta Familiar Grátis</span>
                  <span className="hidden sm:inline">Criar Minha Conta Familiar Gratuita</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>

                <a
                  href="#vantagens"
                  className="w-full sm:w-auto min-h-[48px] py-3.5 px-6 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-sm shadow-xs transition flex items-center justify-center gap-2 text-center"
                >
                  <span>Conhecer as Vantagens</span>
                </a>
              </div>

              {/* Trust highlights */}
              <div className="pt-3 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 text-xs sm:text-sm font-semibold text-slate-500">
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  Plano 100% Gratuito
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  Sem cartão de crédito
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <Shield className="h-4 w-4 text-amber-500 shrink-0" />
                  Conforme LGPD (Art. 14)
                </span>
              </div>
            </div>

            {/* Right Column: Live Interactive Demo Box with Lumi */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200/80 space-y-4">
                {/* Floating pill badge */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <LumiMascot expression={sampleDone ? 'all-done' : 'happy'} size="sm" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        Experimente Agora
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Simulação ao vivo
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 rounded-xl bg-amber-100 px-3 py-1 font-mono-numbers font-black text-amber-800 text-xs">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                    <span>{sampleStars} estrelas</span>
                  </div>
                </div>

                {/* Interactive Mission Card */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  sampleDone
                    ? 'bg-emerald-50/80 border-emerald-300'
                    : 'bg-amber-50/40 border-amber-200'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-md">
                      Higiene
                    </span>
                    <button
                      type="button"
                      onClick={handleTestSpeech}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                        sampleSpeaking
                          ? 'bg-amber-500 text-white animate-pulse'
                          : 'bg-white border border-amber-200 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      <Volume2 className="h-3 w-3" />
                      <span>{sampleSpeaking ? 'Ouvindo...' : 'Ouvir tarefa'}</span>
                    </button>
                  </div>

                  <h4 className="text-sm font-bold text-slate-800">
                    Escovar os dentes e lavar o rosto
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Deixar o sorriso brilhando como uma estrela mágica!
                  </p>

                  <div className="mt-4 pt-3 border-t border-amber-200/60 flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-amber-600">
                      +5 estrelas
                    </span>

                    {sampleDone ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1.5 rounded-xl">
                        <Check className="h-3.5 w-3.5" />
                        Missão Concluída!
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSampleComplete}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs active:scale-95 transition"
                      >
                        Concluir Missão!
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-center pt-1">
                  <p className="text-[11px] text-slate-400">
                    Clique em <span className="font-bold text-slate-600">"Ouvir tarefa"</span> ou <span className="font-bold text-slate-600">"Concluir"</span> para testar!
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. VANTAGENS / PILLARS */}
      <section id="vantagens" className="py-16 md:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-12 md:mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              Por que a Rotina Mágica Funciona?
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 font-heading mt-3">
              Construído com base em incentivo positivo, não em punições
            </h2>
            <p className="text-sm md:text-base text-slate-500 mt-2">
              Transformamos obrigações cansativas em um jogo familiar onde todos saem ganhando.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Card 1 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 hover:border-amber-200 hover:shadow-lg transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 mb-4 text-2xl">
                🌟
              </div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Autonomia sem Desgaste
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                A criança enxerga claramente o que precisa fazer no dia, eliminando a necessidade de os pais ficarem repetindo e cobrando ordens o tempo todo.
              </p>
            </div>

            {/* Card 2 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 hover:border-amber-200 hover:shadow-lg transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 mb-4 text-2xl">
                🔊
              </div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Leitura em Voz Alta Integrada
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Crianças de 3 a 6 anos que ainda não foram alfabetizadas podem tocar em "Ouvir tarefa" para escutar as instruções com voz acolhedora e amigável.
              </p>
            </div>

            {/* Card 3 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 hover:border-amber-200 hover:shadow-lg transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-600 mb-4 text-2xl">
                🦊
              </div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Lumi, a Raposinha Mágica
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Nossa mascote 2D comemora conquistas, incentiva tarefas inacabadas e cria um laço emocional positivo e afetuoso com a criança.
              </p>
            </div>

            {/* Card 4 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 hover:border-amber-200 hover:shadow-lg transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 mb-4 text-2xl">
                🔒
              </div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Área dos Pais com PIN
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Aprovação parental em tempo real com PIN de 4 dígitos e proteção contra força bruta. Apenas o responsável libera estrelas e prêmios.
              </p>
            </div>

            {/* Card 5 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 hover:border-amber-200 hover:shadow-lg transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-600 mb-4 text-2xl">
                🎁
              </div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Loja de Recompensas Saudáveis
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Troca de estrelas por momentos em família: noite da pizza, piquenique, escolha do filme de sexta ou um brinquedo combinado.
              </p>
            </div>

            {/* Card 6 */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 hover:border-amber-200 hover:shadow-lg transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 mb-4 text-2xl">
                🛡️
              </div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Conformidade com a LGPD (Art. 14)
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Privacidade integral para dados infantis. Fotos opcionais com compressão no seu dispositivo, consentimento expresso e exportação aberta de dados.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. COMO FUNCIONA */}
      <section id="como-funciona" className="py-16 md:py-24 bg-gradient-to-b from-slate-50 to-amber-50/40 border-y border-slate-200/60">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              Passo a Passo
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 font-heading mt-3">
              Como a Rotina Mágica funciona na prática?
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs relative">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white font-black text-sm mb-4">
                1
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                Os pais definem as missões
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Escolha tarefas como escovar os dentes, guardar brinquedos, dever de casa e hora de dormir, definindo os dias e o valor em estrelas.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs relative">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white font-black text-sm mb-4">
                2
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                A criança cumpre e marca feita
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                No Modo Criança, ela pode ouvir cada missão em voz alta e tocar para concluir, recebendo celebrações mágicas da Lumi!
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs relative">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-white font-black text-sm mb-4">
                3
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                Aprovação e Recompensas
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Os pais conferem o cumprimento na Área Parental com PIN e aprovam. As estrelas são acumuladas para trocar por prêmios combinados.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. MASCOTE LUMI SPOTLIGHT */}
      <section id="mascote-lumi" className="py-16 md:py-24 bg-white overflow-hidden">
        <div className="max-w-6xl mx-auto px-4">
          <div className="rounded-3xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 p-8 md:p-12 text-white shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-4 max-w-xl text-center md:text-left">
              <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider">
                Amiga e Companheira
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black font-heading leading-tight">
                Conheça a Lumi, a raposinha mágica que transforma hábitos em diversão!
              </h2>
              <p className="text-amber-100 text-sm md:text-base leading-relaxed">
                Desenhada com carinho para ser a parceira diária dos pequenos. A Lumi reage às conquistas da criança com expressões alegres, encorajadoras e acolhedoras.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full sm:w-auto min-h-[48px] py-3.5 px-6 rounded-2xl bg-white text-slate-900 font-bold text-xs sm:text-sm shadow-lg hover:bg-amber-50 active:scale-95 transition inline-flex items-center justify-center gap-2 text-center"
                >
                  <span>Começar a Jornada com a Lumi</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center p-4 bg-white/20 rounded-3xl backdrop-blur-sm border border-white/30 shrink-0">
              <LumiMascot expression="celebrating" size="hero" speechBubble="Vamos conquistar muitas estrelas juntos hoje!" />
            </div>
          </div>
        </div>
      </section>

      {/* 6. TABELA DE PLANOS TRANSPARENTE */}
      <section id="planos" className="py-16 md:py-24 bg-slate-50 border-t border-slate-200/60">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              Planos Transparentes
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 font-heading mt-3 text-balance">
              Comece 100% grátis. Evolua quando sua família crescer.
            </h2>
            <p className="text-sm md:text-base text-slate-500 mt-2 text-balance">
              Sem pegadinhas, sem cobranças automáticas invisíveis e sem necessidade de cartão no plano grátis.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Free Plan Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Para Começar
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-1 font-heading">
                  {PLAN_CONFIGS.free.name}
                </h3>
                <div className="mt-3 text-3xl sm:text-4xl font-black text-slate-900 font-mono-numbers">
                  R$ 0
                  <span className="text-xs font-medium text-slate-400"> / para sempre</span>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Tudo o que você precisa para organizar a rotina do seu filho sem custos.
                </p>

                <ul className="mt-6 space-y-3 text-xs sm:text-sm text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span><strong>1 perfil infantil</strong> ativo</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Até <strong>10 missões ativas</strong> simultâneas</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Leitura de tarefas em voz alta para crianças</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Mascote Lumi com reações e comemorações</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Catálogo de recompensas combinadas</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Área Parental com PIN de 4 dígitos</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center justify-center text-center"
                >
                  Criar Conta Gratuita Agora
                </button>
              </div>
            </div>

            {/* Premium Plan Card */}
            <div className="rounded-3xl border-2 border-amber-400 bg-amber-50/50 p-6 sm:p-7 shadow-xl flex flex-col justify-between relative">
              <span className="absolute -top-3.5 right-6 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-1 text-[11px] font-black uppercase text-white shadow-md">
                Mais Popular
              </span>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Para Toda a Família
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-1 font-heading">
                  {PLAN_CONFIGS.premium.name}
                </h3>
                <div className="mt-3 text-3xl sm:text-4xl font-black text-amber-700 font-mono-numbers">
                  {formatCurrencyPrice(PLAN_CONFIGS.premium.prices[currency].monthly, currency)}
                  <span className="text-xs font-medium text-slate-500">
                    {lang === 'en-US' ? ' / month' : ' / mês'}
                  </span>
                </div>
                <p className="text-xs font-bold text-emerald-700 mt-1">
                  {lang === 'en-US'
                    ? `or ${formatCurrencyPrice(PLAN_CONFIGS.premium.prices[currency].yearly, currency)} per year (33% OFF)`
                    : `ou ${formatCurrencyPrice(PLAN_CONFIGS.premium.prices[currency].yearly, currency)} no plano anual (33% OFF)`}
                </p>

                <ul className="mt-6 space-y-3 text-xs sm:text-sm text-slate-800">
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Até <strong>10 perfis de crianças</strong> ativos</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Até <strong>100 missões ativas</strong> simultâneas</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Histórico e extrato completo auditável de estrelas</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Todas as categorias e missões personalizadas</span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      {lang === 'en-US'
                        ? 'Ready-made task and reward template library'
                        : 'Biblioteca de modelos prontos de missões e recompensas'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      {lang === 'en-US'
                        ? 'Routine templates by time of day and category'
                        : 'Modelos de rotina por período do dia e categoria'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      {lang === 'en-US'
                        ? 'Ready-made family rewards to customize'
                        : 'Modelos de recompensas familiares para personalizar'}
                    </span>
                  </li>

                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      {lang === 'en-US'
                        ? 'Seven-day family progress report with CSV export'
                        : 'Relatório familiar de 7 dias com exportação CSV'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      {lang === 'en-US'
                        ? 'Secure access for up to two additional guardians'
                        : 'Acesso seguro para até dois responsáveis adicionais'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-amber-200">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center justify-center text-center"
                >
                  Experimentar Família Premium
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section id="duvidas" className="py-16 md:py-24 bg-white">
        <div className="max-w-4xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              Tira-Dúvidas
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-heading mt-3 text-balance">
              Perguntas Frequentes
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

      {/* 8. FOOTER */}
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
                  Hábitos infantis com missões, estrelas e acompanhamento seguro.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 font-medium text-slate-300">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="hover:text-amber-400 transition"
              >
                Acesso dos Responsáveis
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="hover:text-amber-400 transition"
              >
                Cadastro Gratuito
              </button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-500 text-[11px]">
            <p>© {new Date().getFullYear()} Rotina Mágica. Todos os direitos reservados.</p>
            <p className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-emerald-500" />
              <span>Conformidade com a LGPD (Lei nº 13.709/2018, Art. 14 - Dados de Crianças e Adolescentes)</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
