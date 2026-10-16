import { useState, useEffect } from 'react';
import { languageForCountry } from '../domain/region.ts';

export type Language = 'pt-BR' | 'en-US';

const LANG_KEY = 'rotina_magica_lang';

export const translations = {
  'pt-BR': {
    appName: 'Rotina Mágica',
    appTagline: 'Hábitos infantis com missões, estrelas auditáveis e recompensas!',
    taglineGuardian: 'Acompanhamento seguro, desenvolvimento positivo e autonomia familiar.',
    
    // Auth
    loginTitle: 'Acesso dos Responsáveis',
    loginSubtitle: 'Entre na sua conta familiar para acompanhar o progresso e gerenciar a rotina.',
    demoBtn: 'Entrar na Conta de Demonstração (Família Oliveira)',
    orUseAccount: 'OU USE SUA CONTA FAMILIAR',
    tabLogin: 'Entrar',
    tabRegister: 'Cadastrar Família',
    emailLabel: 'E-mail do Responsável',
    emailPlaceholder: 'seu@email.com',
    passwordLabel: 'Senha da Conta',
    passwordPlaceholder: 'Mínimo 8 caracteres com números ou símbolos',
    showPassword: 'Ver',
    hidePassword: 'Ocultar',
    forgotPassword: 'Esqueceu a senha?',
    loginSubmit: 'Entrar na Conta Familiar',
    familyNameLabel: 'Sobrenome ou Nome da Família',
    familyNamePlaceholder: 'Ex: Família Oliveira',
    guardianNameLabel: 'Nome do Responsável Legal',
    guardianNamePlaceholder: 'Ex: Mariana Oliveira',
    pinLabel: 'PIN Parental (4 dígitos numéricos)',
    pinHint: 'Defina 4 dígitos que você usará para aprovar missões e acessar as configurações.',
    pinPlaceholder: 'Ex: 5821',
    lgpdConsentLabel: 'Declaro que sou o responsável legal e consinto expressamente com o tratamento dos dados infantis para fins de rotina e incentivo positivo (LGPD, Art. 14).',
    registerSubmit: 'Criar Conta Familiar Gratuita',
    forgotTitle: 'Recuperação Segura de Senha',
    forgotSubtitle: 'Digite o e-mail cadastrado para gerar um link de recuperação com validade de 15 minutos.',
    forgotSubmit: 'Solicitar Redefinição',
    resetTitle: 'Salvar Nova Senha',
    tokenLabel: 'Token de Recuperação',
    newPasswordLabel: 'Nova Senha',
    resetSubmit: 'Salvar Nova Senha',
    backToLogin: 'Voltar ao login',
    securityBadge: 'Protegido com criptografia scrypt, isolamento familiar e conformidade com a LGPD',

    // Navbar
    kidMode: 'Modo Criança',
    guardianMode: 'Área dos Pais',
    freePlan: 'Plano Grátis',
    premiumPlan: '★ Premium',
    stars: 'estrelas',
    logout: 'Sair da conta',
    changeLang: 'Idioma',

    // Kid View
    hello: 'Olá',
    readyForMissions: 'Pronto para conquistar suas missões de hoje?',
    yourTreasure: 'Seu Tesouro',
    dayProgress: 'Progresso do Dia',
    missionsDone: 'missões concluídas',
    todaysMissions: 'Missões de Hoje',
    todaysMissionsDesc: 'Cumpra suas tarefas diárias para ganhar estrelas mágicas!',
    listenTask: 'Ouvir tarefa',
    stopListening: 'Parar áudio',
    completeMission: 'Concluir missão',
    completedBadge: 'Concluída!',
    awaitingApproval: 'Aguardando Pais',
    emptyMissionsCategory: 'Nenhuma missão nesta categoria para hoje!',
    emptyMissionsHint: 'Seus pais podem adicionar novas missões a qualquer momento na Área dos Pais.',
    rewardShop: 'Loja Mágica de Recompensas',
    rewardShopDesc: 'Troque suas estrelas conquistadas por prêmios combinados com a família!',
    redeemReward: 'Resgatar Recompensa',
    missingStars: 'Faltam',
    recentRedemptions: 'Seus Resgates Recentes',
    congratsTitle: 'PARABÉNS!',
    congratsSubtitle: 'Você concluiu a missão:',
    continueConquering: 'Continuar Conquistando!',
    allMissionsCompleted: 'Incrível! Você concluiu todas as suas missões de hoje!',
    noMissionsScheduledToday: 'Nenhuma missão programada para hoje. Aproveite para descansar ou brincar!',
    listenReward: 'Ouvir recompensa',
    stopListeningReward: 'Parar áudio',
    emptyRewards: 'Nenhuma recompensa ativa no momento na loja mágica.',
    rewardSoldOut: 'Esgotado',

    // Categories
    catAll: 'Todas',
    catHigiene: 'Higiene',
    catEstudos: 'Estudos',
    catOrganizacao: 'Organização',
    catSaude: 'Saúde',
    catAutonomia: 'Autonomia',
    catPersonalizadas: 'Personalizadas',

    // Guardian Area
    guardianCenterTitle: 'Área dos Pais & Responsáveis',
    guardianCenterSubtitle: 'Gerencie tarefas, valide conquistas e acompanhe a evolução positiva dos hábitos.',
    returnToKidMode: 'Voltar ao Modo Criança',
    upgradePremium: 'Upgrade Premium',
    tabApprovals: 'Aprovações',
    tabMissions: 'Missões & Hábitos',
    tabRewards: 'Recompensas',
    tabChildren: 'Crianças',
    tabLedger: 'Extrato de Estrelas',
    tabSettings: 'Configurações & LGPD',

    // Approvals
    pendingMissionsTitle: 'Missões Concluídas Aguardando Aprovação',
    pendingMissionsSubtitle: 'Confira as tarefas realizadas pelas crianças para liberar as estrelas no saldo.',
    approveAndCredit: 'Aprovar & Creditar',
    reject: 'Recusar',
    noPendingApprovals: 'Nenhuma missão aguardando aprovação no momento! Tudo em dia.',
    pendingRedemptionsTitle: 'Solicitações de Resgate de Recompensas',
    pendingRedemptionsSubtitle: 'Se rejeitado, as estrelas voltam automaticamente para o saldo da criança.',
    markDelivered: 'Marcar como Entregue',
    refundStars: 'Recusar (Estornar Estrelas)',
    noPendingRedemptions: 'Nenhum pedido de resgate pendente.',
    statusApprovedPendingDelivery: 'Aprovado! Em breve',
    statusDeliveredBadge: 'Entregue! 🎉',
    statusRefundedBadge: 'Estrelas Devolvidas',

    // Children Management
    childrenSectionTitle: 'Perfis das Crianças da Família',
    childrenSectionLimit: 'Limite do plano',
    addChildBtn: 'Adicionar Criança',
    newChildTitle: 'Novo Perfil Infantil',
    editChildBtn: 'Editar Perfil',
    editChildTitle: 'Editar Perfil da Criança',
    childNameLabel: 'Nome ou Apelido',
    childNamePlaceholder: 'Ex: Lara',
    childAgeLabel: 'Idade da Criança',
    childAgePlaceholder: 'Ex: 6',
    childAgeSuffix: 'anos',
    childAgeDisplay: 'Idade',
    avatarLabel: 'Mascote / Avatar',
    photoLabel: 'Foto de Perfil (Opcional)',
    photoHint: 'Tamanho máx. 250 KB (JPEG, PNG ou WebP). A foto é privada e opcional.',
    selectPhotoDevice: 'Selecionar foto do aparelho',
    photoProcessing: 'Processando foto...',
    removePhoto: 'Remover foto',
    changePhoto: 'Trocar foto',
    themeColorLabel: 'Cor Tema',
    saveChild: 'Salvar Perfil',
    saveChanges: 'Salvar Alterações',
    cancel: 'Cancelar',
    activeProfileBadge: 'Perfil Ativo',
    createdOn: 'Criado em',

    // Lumi & Rewards speech
    lumiSays: 'Lumi diz:',
    nextMissionTitle: 'Próxima Missão',
    askLumiNextMission: '🐾 Falar próxima tarefa',
    listeningToLumi: '🐾 Ouvindo a Lumi...',
    allMissionsDoneCheer: 'Incrível! Você concluiu todas as missões de hoje!',

    // PIN Modal
    parentAccessTitle: 'Acesso Parental',
    parentAccessSubtitle: 'Digite seu PIN de 4 dígitos para gerenciar configurações e aprovações.',
    clearDigit: 'Apagar',
    pinModalHelp: 'Digite o PIN de 4 dígitos configurado pelo responsável.',

    // Upgrade Modal
    upgradeModalTitle: 'Evolua para o Plano Família Premium',
    upgradeModalSubtitle: 'Mais incentivo positivo, autonomia e flexibilidade para todas as crianças da família.',
    monthlyCycle: 'Mensal',
    yearlyCycle: 'Anual',
    perMonth: 'mês',
    perYear: 'ano',
    offBadge: '33% OFF',
    featurePlatform: 'Recurso da Plataforma',
    featureActiveChildren: 'Perfis de Crianças Ativos',
    featureActiveMissions: 'Missões e Hábitos Ativos',
    featureLedger: 'Histórico e Extrato de Estrelas',
    featureLgpd: 'Portabilidade LGPD e Backups',
    unlimitedUpTo10: 'Até 10 crianças',
    unlimitedUpTo100: 'Até 100 missões',
    basicAudit: 'Básico',
    completeAudit: 'Completo & Auditável',
    included: 'Incluído',
    freeTierLabel: 'Gratuito',
    premiumTierLabel: 'Premium',
    subscribeBtn: 'Assinar Plano',
    alreadyPremium: 'Você já é assinante Família Premium!',
    processingCheckout: 'Processando...',
    paymentNoticeTitle: 'Aviso do Provedor de Pagamentos:',
    cancelAnytimeNote: 'Cancele a qualquer momento direto pelo painel de configurações.'
  },
  'en-US': {
    appName: 'Magic Routine',
    appTagline: 'Children habits with missions, auditable stars, and rewards!',
    taglineGuardian: 'Safe tracking, positive development, and family autonomy.',
    
    // Auth
    loginTitle: 'Parents & Guardians Access',
    loginSubtitle: 'Sign in to your family account to track progress and manage routines.',
    demoBtn: 'Enter Demo Account (Oliveira Family)',
    orUseAccount: 'OR USE YOUR FAMILY ACCOUNT',
    tabLogin: 'Sign In',
    tabRegister: 'Register Family',
    emailLabel: 'Guardian Email',
    emailPlaceholder: 'you@email.com',
    passwordLabel: 'Account Password',
    passwordPlaceholder: 'At least 8 chars with numbers or symbols',
    showPassword: 'Show',
    hidePassword: 'Hide',
    forgotPassword: 'Forgot password?',
    loginSubmit: 'Sign In to Family Account',
    familyNameLabel: 'Family Name or Surname',
    familyNamePlaceholder: 'e.g. Smith Family',
    guardianNameLabel: 'Guardian Name',
    guardianNamePlaceholder: 'e.g. Sarah Smith',
    pinLabel: 'Parental PIN (4 numeric digits)',
    pinHint: 'Set 4 digits you will use to approve missions and access parent settings.',
    pinPlaceholder: 'e.g. 5821',
    lgpdConsentLabel: 'I declare that I am the legal guardian and expressly consent to the processing of child routine data for positive reinforcement and development.',
    registerSubmit: 'Create Free Family Account',
    forgotTitle: 'Secure Password Reset',
    forgotSubtitle: 'Enter your registered email to generate a 15-minute reset token.',
    forgotSubmit: 'Request Reset',
    resetTitle: 'Set New Password',
    tokenLabel: 'Reset Token',
    newPasswordLabel: 'New Password',
    resetSubmit: 'Save New Password',
    backToLogin: 'Back to sign in',
    securityBadge: 'Protected with scrypt cryptography, family isolation, and privacy compliance',

    // Navbar
    kidMode: 'Kid Mode',
    guardianMode: 'Parents Area',
    freePlan: 'Free Plan',
    premiumPlan: '★ Premium',
    stars: 'stars',
    logout: 'Log out',
    changeLang: 'Language',

    // Kid View
    hello: 'Hello',
    readyForMissions: 'Ready to conquer today\'s missions?',
    yourTreasure: 'Your Treasure',
    dayProgress: 'Daily Progress',
    missionsDone: 'missions completed',
    todaysMissions: 'Today\'s Missions',
    todaysMissionsDesc: 'Complete your daily tasks to earn magical stars!',
    listenTask: 'Listen to task',
    stopListening: 'Stop audio',
    completeMission: 'Complete mission',
    completedBadge: 'Completed!',
    awaitingApproval: 'Awaiting Parents',
    emptyMissionsCategory: 'No missions in this category today!',
    emptyMissionsHint: 'Your parents can add new missions at any time in the Parents Area.',
    rewardShop: 'Magical Reward Store',
    rewardShopDesc: 'Trade your earned stars for prizes agreed with your family!',
    redeemReward: 'Redeem Reward',
    missingStars: 'Need',
    recentRedemptions: 'Your Recent Redemptions',
    congratsTitle: 'CONGRATULATIONS!',
    congratsSubtitle: 'You completed the mission:',
    continueConquering: 'Keep Conquering!',
    allMissionsCompleted: 'Amazing! You finished all your missions for today!',
    noMissionsScheduledToday: 'No missions scheduled for today. Time to rest or play!',
    listenReward: 'Listen to reward',
    stopListeningReward: 'Stop audio',
    emptyRewards: 'No active rewards in the magic store right now.',
    rewardSoldOut: 'Sold out',

    // Categories
    catAll: 'All',
    catHigiene: 'Hygiene',
    catEstudos: 'Studies',
    catOrganizacao: 'Organization',
    catSaude: 'Health',
    catAutonomia: 'Autonomy',
    catPersonalizadas: 'Custom',

    // Guardian Area
    guardianCenterTitle: 'Parents & Guardians Area',
    guardianCenterSubtitle: 'Manage tasks, review achievements, and track positive habit development.',
    returnToKidMode: 'Return to Kid Mode',
    upgradePremium: 'Upgrade Premium',
    tabApprovals: 'Approvals',
    tabMissions: 'Missions & Habits',
    tabRewards: 'Rewards',
    tabChildren: 'Children',
    tabLedger: 'Star Ledger',
    tabSettings: 'Settings & Privacy',

    // Approvals
    pendingMissionsTitle: 'Completed Missions Awaiting Approval',
    pendingMissionsSubtitle: 'Review tasks completed by the children to release stars to their balance.',
    approveAndCredit: 'Approve & Credit',
    reject: 'Reject',
    noPendingApprovals: 'No missions awaiting approval right now! All caught up.',
    pendingRedemptionsTitle: 'Reward Redemption Requests',
    pendingRedemptionsSubtitle: 'If rejected, stars are automatically refunded to the child\'s balance.',
    markDelivered: 'Mark as Delivered',
    refundStars: 'Reject (Refund Stars)',
    noPendingRedemptions: 'No pending redemption requests.',
    statusApprovedPendingDelivery: 'Approved! Coming soon',
    statusDeliveredBadge: 'Delivered! 🎉',
    statusRefundedBadge: 'Stars Refunded',

    // Children Management
    childrenSectionTitle: 'Family Children Profiles',
    childrenSectionLimit: 'Plan limit',
    addChildBtn: 'Add Child',
    newChildTitle: 'New Child Profile',
    editChildBtn: 'Edit Profile',
    editChildTitle: 'Edit Child Profile',
    childNameLabel: 'Name or Nickname',
    childNamePlaceholder: 'e.g. Lara',
    childAgeLabel: 'Child Age',
    childAgePlaceholder: 'e.g. 6',
    childAgeSuffix: 'years old',
    childAgeDisplay: 'Age',
    avatarLabel: 'Mascot / Avatar',
    photoLabel: 'Profile Photo (Optional)',
    photoHint: 'Max size 250 KB (JPEG, PNG, or WebP). The photo is private and optional.',
    selectPhotoDevice: 'Select photo from device',
    photoProcessing: 'Processing photo...',
    removePhoto: 'Remove photo',
    changePhoto: 'Change photo',
    themeColorLabel: 'Theme Color',
    saveChild: 'Save Profile',
    saveChanges: 'Save Changes',
    cancel: 'Cancel',
    activeProfileBadge: 'Active Profile',
    createdOn: 'Created on',

    // Lumi & Rewards speech
    lumiSays: 'Lumi says:',
    nextMissionTitle: 'Next Mission',
    askLumiNextMission: '🐾 Speak next task',
    listeningToLumi: '🐾 Listening to Lumi...',
    allMissionsDoneCheer: 'Amazing! All missions for today are completed!',

    // PIN Modal
    parentAccessTitle: 'Parental Access',
    parentAccessSubtitle: 'Enter your 4-digit PIN to manage settings and approvals.',
    clearDigit: 'Clear',
    pinModalHelp: 'Enter the 4-digit PIN configured by the guardian.',

    // Upgrade Modal
    upgradeModalTitle: 'Upgrade to Family Premium Plan',
    upgradeModalSubtitle: 'More positive reinforcement, autonomy, and flexibility for all children.',
    monthlyCycle: 'Monthly',
    yearlyCycle: 'Yearly',
    perMonth: 'mo',
    perYear: 'yr',
    offBadge: '33% OFF',
    featurePlatform: 'Platform Feature',
    featureActiveChildren: 'Active Child Profiles',
    featureActiveMissions: 'Active Habits & Missions',
    featureLedger: 'History & Auditable Ledger',
    featureLgpd: 'Privacy & Data Export',
    unlimitedUpTo10: 'Up to 10 children',
    unlimitedUpTo100: 'Up to 100 missions',
    basicAudit: 'Basic',
    completeAudit: 'Complete & Auditable',
    included: 'Included',
    freeTierLabel: 'Free',
    premiumTierLabel: 'Premium',
    subscribeBtn: 'Subscribe Plan',
    alreadyPremium: 'You are already a Family Premium subscriber!',
    processingCheckout: 'Processing...',
    paymentNoticeTitle: 'Payment Provider Notice:',
    cancelAnytimeNote: 'Cancel anytime directly from your settings panel.'
  }
};

const LANG_CHANGE_EVENT = 'rotina_magica_lang_changed';

export function getStoredLanguage(): Language {
  if (typeof window === 'undefined') return 'pt-BR';
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'en-US' || saved === 'pt-BR') return saved;
  } catch {
    // Browser language remains a safe fallback when storage is disabled.
  }
  const browserLang = navigator.language || '';
  if (browserLang.startsWith('en')) return 'en-US';
  return 'pt-BR';
}

export function setStoredLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Keep the language change in React state even when it cannot be persisted.
  }
}

export function useI18n() {
  const [lang, setLang] = useState<Language>(getStoredLanguage);

  useEffect(() => {
    let cancelled = false;

    // Respect an explicit user choice. Otherwise, use trusted edge country metadata when
    // configured, and retain browser-language detection as the fallback.
    const hasExplicitLanguage = () => {
      try {
        const saved = window.localStorage.getItem(LANG_KEY);
        return saved === 'en-US' || saved === 'pt-BR';
      } catch {
        return false;
      }
    };
    if (!hasExplicitLanguage()) {
      fetch('/api/geo-currency', { headers: { Accept: 'application/json' } })
        .then((response) => response.ok ? response.json() as Promise<{ country?: string | null }> : null)
        .then((result) => {
          if (cancelled || hasExplicitLanguage() || !result?.country) return;
          const regionalLanguage = languageForCountry(result.country);
          if (regionalLanguage) setLang(regionalLanguage);
        })
        .catch(() => {
          // Regional detection is optional; keep the browser-language fallback.
        });
    }

    const handleSync = (e: Event) => {
      const customEvent = e as CustomEvent<Language>;
      if (customEvent && customEvent.detail) {
        setLang(customEvent.detail);
      } else {
        setLang(getStoredLanguage());
      }
    };

    window.addEventListener(LANG_CHANGE_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      cancelled = true;
      window.removeEventListener(LANG_CHANGE_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const changeLanguage = (newLang: Language) => {
    setStoredLanguage(newLang);
    setLang(newLang);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LANG_CHANGE_EVENT, { detail: newLang }));
    }
  };

  const t = (key: keyof typeof translations['pt-BR']): string => {
    return translations[lang]?.[key] || translations['pt-BR'][key] || key;
  };

  return { lang, changeLanguage, t };
}
