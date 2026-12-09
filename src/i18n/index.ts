import { useState, useEffect } from 'react';
import type { SupportedCurrency } from '../domain/types.ts';

export type Language = 'pt-BR' | 'en-US';

const LANG_KEY = 'rotina_magica_lang';
const USER_EXPLICIT_LANG_KEY = 'rotina_magica_user_language';
const CURRENCY_KEY = 'rotina_magica_currency';
const REGION_CACHE_KEY = 'rotina_magica_region_cache';
const REDUCED_MOTION_KEY = 'rotina_magica_reduced_motion';

export const translations = {
  'pt-BR': {
    appName: 'Rotina Mágica',
    appTagline: 'Hábitos infantis com missões, estrelas auditáveis e recompensas!',
    taglineGuardian: 'Acompanhamento seguro, desenvolvimento positivo e autonomia familiar.',
    loadingApp: 'Carregando a Rotina Mágica...',

    // Auth
    loginTitle: 'Acesso dos Responsáveis',
    loginSubtitle: 'Entre na sua conta familiar para acompanhar o progresso e gerenciar a rotina.',
    registerSubtitle: 'Comece gratuitamente com 1 perfil infantil e até 10 missões ativas!',
    tabLogin: 'Entrar',
    tabRegister: 'Cadastrar Família',
    freeBadgeShort: 'Grátis',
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
    firstChildNameLabel: 'Nome do Primeiro Filho(a) (opcional)',
    firstChildNamePlaceholder: 'Ex: Arthur, Sofia, Lucas...',
    firstChildNameHint: 'Criaremos missões diárias prontas para começar a rotina mágica!',
    pinLabel: 'PIN Parental (4 dígitos numéricos)',
    pinHint: 'Defina 4 dígitos que você usará para aprovar missões e acessar as configurações.',
    pinPlaceholder: 'Ex: 5821',
    lgpdConsentLabel: 'Declaro que sou o responsável legal e consinto expressamente com o tratamento dos dados infantis para fins de rotina e incentivo positivo (LGPD, Art. 14).',
    registerSubmit: 'Criar Conta Familiar Gratuita',
    forgotTitle: 'Recuperação Segura de Senha',
    forgotSubtitle: 'Informe seu e-mail cadastrado. Se a conta existir, enviaremos um código válido por 15 minutos.',
    forgotSubmit: 'Solicitar Redefinição',
    devTokenGenerated: 'Token de Desenvolvimento Gerado:',
    resetTitle: 'Salvar Nova Senha',
    tokenLabel: 'Token de Recuperação',
    newPasswordLabel: 'Nova Senha',
    resetSubmit: 'Salvar Nova Senha',
    backToLogin: 'Voltar ao login',
    securityBadge: 'Protegido com criptografia scrypt, isolamento familiar e conformidade com a LGPD',

    // Navbar
    kidMode: 'Modo Criança',
    kidModeShort: 'Criança',
    guardianMode: 'Área dos Pais',
    guardianModeShort: 'Pais',
    freePlan: 'Plano Grátis',
    premiumPlan: '★ Premium',
    stars: 'estrelas',
    logout: 'Sair da conta',
    changeLang: 'Idioma',

    // Kid View & Lumi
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
    tryAgainMission: 'Tentar novamente',
    parentFeedbackLabel: 'Recado dos pais:',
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
    noChildRegisteredTitle: 'Nenhum perfil de criança ativo!',
    noChildRegisteredDesc: 'Acesse a área dos pais para cadastrar ou ativar um perfil infantil.',
    accessParentsAreaBtn: 'Acessar Área dos Pais',
    lumiTapHint: 'Toque na Lumi para receber uma dica mágica!',
    lumiSays: '✨ Lumi diz:',
    nextMissionTitle: 'Próxima Missão',
    askLumiNextMission: '🐾 Falar próxima tarefa',
    listeningToLumi: '🐾 Ouvindo a Lumi...',
    allMissionsDoneCheer: 'Incrível! Você concluiu todas as missões de hoje!',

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
    tabApprovals: 'Aprovações & Resumo',
    tabMissions: 'Missões & Hábitos',
    tabRewards: 'Recompensas',
    tabChildren: 'Crianças',
    tabLedger: 'Extrato de Estrelas',
    tabPlans: 'Planos & Moedas',
    tabSettings: 'Configurações & LGPD',
    closeBtn: 'Fechar',

    // Family Overview Dashboard in Guardian View
    dashboardSummaryTitle: 'Resumo Familiar de Hoje',
    kpiActiveChildren: 'Perfis Ativos',
    kpiPendingApprovals: 'Aguardando Você',
    kpiCompletedToday: 'Concluídas Hoje',
    kpiTotalStarsBalance: 'Saldo Familiar',
    quickBonusBtn: 'Dar Estrelas / Ajuste',

    // Approvals & Redemptions
    pendingMissionsTitle: 'Missões Concluídas Aguardando Aprovação',
    pendingMissionsSubtitle: 'Confira as tarefas realizadas pelas crianças para liberar as estrelas no saldo.',
    promisedRewardLabel: 'Recompensa prometida:',
    optionalFeedbackPlaceholder: 'Mensagem de incentivo ou orientação (opcional)...',
    approveAndCredit: 'Aprovar & Creditar',
    reject: 'Recusar',
    noPendingApprovals: 'Nenhuma missão aguardando aprovação no momento! Tudo em dia.',
    pendingRedemptionsTitle: 'Solicitações e Entregas de Recompensas',
    pendingRedemptionsSubtitle: 'Aprove solicitações ou marque como entregue. Se recusado ou cancelado, as estrelas voltam automaticamente para a criança.',
    approveRedemptionBtn: 'Aprovar Pedido',
    markDelivered: 'Marcar como Entregue',
    refundStars: 'Recusar (Estornar Estrelas)',
    cancelAndRefundBtn: 'Cancelar & Estornar',
    noPendingRedemptions: 'Nenhum pedido de resgate pendente ou aguardando entrega.',
    statusApprovedPendingDelivery: 'Aprovado! Aguardando entrega',
    statusDeliveredBadge: 'Entregue! 🎉',
    statusRefundedBadge: 'Estrelas Devolvidas',
    costLabel: 'Custo:',

    // Children Management
    childrenSectionTitle: 'Perfis das Crianças da Família',
    childrenSectionLimit: 'Limite do plano',
    addChildBtn: 'Adicionar Criança',
    newChildTitle: 'Novo Perfil Infantil',
    editChildBtn: 'Editar',
    editChildTitle: 'Editar Perfil da Criança',
    archiveChildBtn: 'Arquivar',
    activateChildBtn: 'Reativar',
    deleteChildBtn: 'Excluir',
    confirmDeleteChild: 'Tem certeza que deseja excluir este perfil infantil e seu histórico?',
    childNameLabel: 'Nome ou Apelido',
    childNamePlaceholder: 'Ex: Lara',
    childAgeLabel: 'Idade (opcional)',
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
    themeColorLabel: 'Cor Tema Favorita',
    saveChild: 'Salvar Perfil',
    saveChanges: 'Salvar Alterações',
    cancel: 'Cancelar',
    activeProfileBadge: 'Perfil Ativo',
    archivedProfileBadge: 'Arquivado',
    createdOn: 'Criado em',

    // Missions Management
    missionsSectionTitle: 'Missões e Hábitos Cadastrados',
    newMissionBtn: 'Nova Missão',
    createMissionTitle: 'Criar Nova Missão',
    editMissionTitle: 'Editar Missão',
    missionTitleLabel: 'Título da Missão',
    missionTitlePlaceholder: 'Ex: Arrumar os sapatos',
    missionCategoryLabel: 'Categoria',
    missionDescLabel: 'Descrição ou Instruções',
    missionDescPlaceholder: 'Explique como a criança deve cumprir a tarefa...',
    missionStarsLabel: 'Estrelas de Recompensa',
    missionAssignedLabel: 'Destinado a',
    allChildrenOption: 'Todas as Crianças',
    missionTimeLabel: 'Horário Sugerido (opcional)',
    missionDaysLabel: 'Dias da Semana',
    requireApprovalCheckbox: 'Exigir Aprovação Parental',
    saveMissionBtn: 'Salvar Missão',
    requiresApprovalBadge: 'Requer aprovação',
    instantApprovalBadge: 'Aprovação imediata',
    statusActive: 'Ativa',
    statusPaused: 'Pausada',
    pauseBtn: 'Pausar',
    resumeBtn: 'Ativar',
    deleteMissionBtn: 'Excluir',
    confirmDeleteMission: 'Deseja realmente excluir esta missão?',

    // Rewards Management
    rewardsSectionTitle: 'Catálogo de Recompensas',
    rewardsSectionSubtitle: 'Prêmios que as crianças podem desbloquear com suas estrelas.',
    newRewardBtn: 'Nova Recompensa',
    createRewardTitle: 'Cadastrar Recompensa',
    editRewardTitle: 'Editar Recompensa',
    rewardTitleLabel: 'Nome da Recompensa',
    rewardTitlePlaceholder: 'Ex: Noite da Pizza',
    rewardCostLabel: 'Custo em Estrelas',
    rewardDescLabel: 'Detalhes / Combinados',
    rewardDescPlaceholder: 'Ex: Válido para o final de semana...',
    rewardLimitLabel: 'Limite de Resgates (opcional)',
    rewardLimitPlaceholder: 'Sem limite',
    saveRewardBtn: 'Salvar Recompensa',
    redemptionsCountLabel: 'Resgates realizados:',
    statusAvailable: 'Disponível',
    confirmDeleteReward: 'Deseja realmente excluir esta recompensa do catálogo?',

    // Ledger & Manual Star Adjustment
    ledgerSectionTitle: 'Extrato Auditável de Estrelas',
    ledgerSectionSubtitle: 'Registro histórico cronológico de cada estrela creditada, resgatada ou estornada.',
    manualAdjustTitle: 'Conceder Bônus ou Ajustar Estrelas',
    manualAdjustSubtitle: 'Adicione estrelas extras por um bom comportamento especial ou corrija o saldo.',
    selectChildLabel: 'Criança',
    adjustAmountLabel: 'Quantidade de Estrelas (ex: +10 ou -5)',
    adjustReasonLabel: 'Motivo do Bônus ou Ajuste',
    adjustReasonPlaceholder: 'Ex: Ajudou a cuidar do cachorrinho com carinho!',
    applyAdjustmentBtn: 'Registrar no Extrato',
    filterAllChildren: 'Todas as crianças',
    emptyTransactions: 'Nenhuma transação registrada ainda.',

    // Settings, Accessibility & LGPD
    settingsSectionTitle: 'Dados da Família & Segurança Parental',
    changePinTitle: 'Alterar PIN Parental (4 dígitos)',
    currentPinLabel: 'PIN Atual',
    newPinLabel: 'Novo PIN (4 dígitos)',
    changePasswordTitle: 'Alterar Senha da Conta (opcional)',
    currentPasswordLabel: 'Senha Atual',
    saveSettingsBtn: 'Salvar Configurações',
    accessibilitySectionTitle: 'Acessibilidade & Experiência',
    reducedMotionLabel: 'Reduzir animações visuais (Movimento Reduzido)',
    reducedMotionDesc: 'Suaviza efeitos de transição e animações da mascote Lumi para maior conforto visual.',
    privacySectionTitle: 'Privacidade & Portabilidade de Dados (LGPD Art. 14 e Art. 18)',
    privacySectionDesc: 'Você tem direito à portabilidade gratuita de todos os dados registrados da sua família em formato estruturado (.JSON) e à eliminação integral da conta quando desejar.',
    exportDataBtn: 'Exportar Dados da Família (JSON)',
    dangerZoneTitle: 'Exclusão de Conta e Eliminação de Dados (LGPD Art. 18, VI)',
    dangerZoneDesc: 'Esta ação apaga permanentemente a conta familiar, perfis infantis, fotos, missões e histórico de estrelas.',
    deleteAccountBtn: 'Excluir Conta Familiar Permanentemente',
    confirmDeleteAccountPrompt: 'Tem certeza absoluta? Todos os dados da família serão apagados permanentemente e esta ação não pode ser desfeita.',
    confirmDeleteYes: 'Sim, Excluir Permanentemente',

    // PIN Modal
    parentAccessTitle: 'Acesso Parental',
    parentAccessSubtitle: 'Digite seu PIN de 4 dígitos para gerenciar configurações e aprovações.',
    clearDigit: 'Apagar',
    pinModalHelp: 'Digite o PIN de 4 dígitos configurado pelo responsável.',

    // Upgrade Modal & Regional Pricing
    upgradeModalTitle: 'Evolua para o Plano Família Premium',
    upgradeModalSubtitle: 'Mais incentivo positivo, autonomia e flexibilidade para todas as crianças da família.',
    currencySelectorLabel: 'Moeda de exibição:',
    currencyDisclaimer: 'A moeda selecionada é uma referência regional. O valor final será processado com transparência na moeda oficial configurada no checkout.',
    monthlyCycle: 'Mensal',
    yearlyCycle: 'Anual',
    perMonth: 'mês',
    perYear: 'ano',
    foreverLabel: 'para sempre',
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
    loadingApp: 'Loading Magic Routine...',

    // Auth
    loginTitle: 'Parents & Guardians Access',
    loginSubtitle: 'Sign in to your family account to track progress and manage routines.',
    registerSubtitle: 'Start for free with 1 child profile and up to 10 active missions!',
    tabLogin: 'Sign In',
    tabRegister: 'Register Family',
    freeBadgeShort: 'Free',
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
    guardianNameLabel: 'Legal Guardian Name',
    guardianNamePlaceholder: 'e.g. Sarah Smith',
    firstChildNameLabel: 'First Child\'s Name (optional)',
    firstChildNamePlaceholder: 'e.g. Arthur, Sophia, Lucas...',
    firstChildNameHint: 'We will set up ready-to-use daily missions to start your magic routine!',
    pinLabel: 'Parental PIN (4 numeric digits)',
    pinHint: 'Set 4 digits you will use to approve missions and access parent settings.',
    pinPlaceholder: 'e.g. 5821',
    lgpdConsentLabel: 'I declare that I am the legal guardian and expressly consent to the processing of child routine data for positive reinforcement and development.',
    registerSubmit: 'Create Free Family Account',
    forgotTitle: 'Secure Password Reset',
    forgotSubtitle: 'Enter your registered email. If the account exists, we will send a code valid for 15 minutes.',
    forgotSubmit: 'Request Reset',
    devTokenGenerated: 'Development Reset Token Generated:',
    resetTitle: 'Set New Password',
    tokenLabel: 'Reset Token',
    newPasswordLabel: 'New Password',
    resetSubmit: 'Save New Password',
    backToLogin: 'Back to sign in',
    securityBadge: 'Protected with scrypt cryptography, family isolation, and privacy compliance',

    // Navbar
    kidMode: 'Kid Mode',
    kidModeShort: 'Kid',
    guardianMode: 'Parents Area',
    guardianModeShort: 'Parents',
    freePlan: 'Free Plan',
    premiumPlan: '★ Premium',
    stars: 'stars',
    logout: 'Log out',
    changeLang: 'Language',

    // Kid View & Lumi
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
    tryAgainMission: 'Try again',
    parentFeedbackLabel: 'Note from parents:',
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
    noChildRegisteredTitle: 'No active child profile!',
    noChildRegisteredDesc: 'Open the Parents Area to add or activate a child profile.',
    accessParentsAreaBtn: 'Open Parents Area',
    lumiTapHint: 'Tap Lumi for a magical encouragement!',
    lumiSays: '✨ Lumi says:',
    nextMissionTitle: 'Next Mission',
    askLumiNextMission: '🐾 Speak next task',
    listeningToLumi: '🐾 Listening to Lumi...',
    allMissionsDoneCheer: 'Amazing! All missions for today are completed!',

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
    tabApprovals: 'Approvals & Summary',
    tabMissions: 'Missions & Habits',
    tabRewards: 'Rewards',
    tabChildren: 'Children',
    tabLedger: 'Star Ledger',
    tabPlans: 'Plans & Currencies',
    tabSettings: 'Settings & Privacy',
    closeBtn: 'Close',

    // Family Overview Dashboard in Guardian View
    dashboardSummaryTitle: 'Today\'s Family Overview',
    kpiActiveChildren: 'Active Profiles',
    kpiPendingApprovals: 'Awaiting Review',
    kpiCompletedToday: 'Completed Today',
    kpiTotalStarsBalance: 'Family Star Balance',
    quickBonusBtn: 'Award Stars / Adjust',

    // Approvals & Redemptions
    pendingMissionsTitle: 'Completed Missions Awaiting Approval',
    pendingMissionsSubtitle: 'Review tasks completed by the children to release stars to their balance.',
    promisedRewardLabel: 'Promised reward:',
    optionalFeedbackPlaceholder: 'Encouragement note or feedback (optional)...',
    approveAndCredit: 'Approve & Credit',
    reject: 'Reject',
    noPendingApprovals: 'No missions awaiting approval right now! All caught up.',
    pendingRedemptionsTitle: 'Reward Redemption Requests & Deliveries',
    pendingRedemptionsSubtitle: 'Approve requests or mark them as delivered. If rejected or cancelled, stars are automatically refunded.',
    approveRedemptionBtn: 'Approve Request',
    markDelivered: 'Mark as Delivered',
    refundStars: 'Reject (Refund Stars)',
    cancelAndRefundBtn: 'Cancel & Refund',
    noPendingRedemptions: 'No pending redemption requests or deliveries.',
    statusApprovedPendingDelivery: 'Approved! Awaiting delivery',
    statusDeliveredBadge: 'Delivered! 🎉',
    statusRefundedBadge: 'Stars Refunded',
    costLabel: 'Cost:',

    // Children Management
    childrenSectionTitle: 'Family Children Profiles',
    childrenSectionLimit: 'Plan limit',
    addChildBtn: 'Add Child',
    newChildTitle: 'New Child Profile',
    editChildBtn: 'Edit',
    editChildTitle: 'Edit Child Profile',
    archiveChildBtn: 'Archive',
    activateChildBtn: 'Activate',
    deleteChildBtn: 'Delete',
    confirmDeleteChild: 'Are you sure you want to delete this child profile and its history?',
    childNameLabel: 'Name or Nickname',
    childNamePlaceholder: 'e.g. Lara',
    childAgeLabel: 'Age (optional)',
    childAgePlaceholder: 'e.g. 6',
    childAgeSuffix: 'yrs old',
    childAgeDisplay: 'Age',
    avatarLabel: 'Mascot / Avatar',
    photoLabel: 'Profile Photo (Optional)',
    photoHint: 'Max size 250 KB (JPEG, PNG, or WebP). The photo is private and optional.',
    selectPhotoDevice: 'Select photo from device',
    photoProcessing: 'Processing photo...',
    removePhoto: 'Remove photo',
    changePhoto: 'Change photo',
    themeColorLabel: 'Favorite Theme Color',
    saveChild: 'Save Profile',
    saveChanges: 'Save Changes',
    cancel: 'Cancel',
    activeProfileBadge: 'Active Profile',
    archivedProfileBadge: 'Archived',
    createdOn: 'Created on',

    // Missions Management
    missionsSectionTitle: 'Registered Missions & Habits',
    newMissionBtn: 'New Mission',
    createMissionTitle: 'Create New Mission',
    editMissionTitle: 'Edit Mission',
    missionTitleLabel: 'Mission Title',
    missionTitlePlaceholder: 'e.g. Put away shoes',
    missionCategoryLabel: 'Category',
    missionDescLabel: 'Description or Instructions',
    missionDescPlaceholder: 'Explain how the child should complete the task...',
    missionStarsLabel: 'Reward Stars',
    missionAssignedLabel: 'Assigned to',
    allChildrenOption: 'All Children',
    missionTimeLabel: 'Suggested Time (optional)',
    missionDaysLabel: 'Days of the Week',
    requireApprovalCheckbox: 'Require Parental Approval',
    saveMissionBtn: 'Save Mission',
    requiresApprovalBadge: 'Requires approval',
    instantApprovalBadge: 'Instant approval',
    statusActive: 'Active',
    statusPaused: 'Paused',
    pauseBtn: 'Pause',
    resumeBtn: 'Activate',
    deleteMissionBtn: 'Delete',
    confirmDeleteMission: 'Are you sure you want to delete this mission?',

    // Rewards Management
    rewardsSectionTitle: 'Rewards Catalog',
    rewardsSectionSubtitle: 'Prizes that children can unlock with their earned stars.',
    newRewardBtn: 'New Reward',
    createRewardTitle: 'Create Reward',
    editRewardTitle: 'Edit Reward',
    rewardTitleLabel: 'Reward Title',
    rewardTitlePlaceholder: 'e.g. Family Pizza Night',
    rewardCostLabel: 'Cost in Stars',
    rewardDescLabel: 'Details / Family Agreement',
    rewardDescPlaceholder: 'e.g. Valid on weekends...',
    rewardLimitLabel: 'Redemption Limit (optional)',
    rewardLimitPlaceholder: 'Unlimited',
    saveRewardBtn: 'Save Reward',
    redemptionsCountLabel: 'Redemptions:',
    statusAvailable: 'Available',
    confirmDeleteReward: 'Are you sure you want to delete this reward from the catalog?',

    // Ledger & Manual Star Adjustment
    ledgerSectionTitle: 'Auditable Star Ledger',
    ledgerSectionSubtitle: 'Chronological record of every star credited, redeemed, or refunded.',
    manualAdjustTitle: 'Award Bonus or Adjust Stars',
    manualAdjustSubtitle: 'Grant bonus stars for special positive behavior or adjust a child\'s balance.',
    selectChildLabel: 'Child',
    adjustAmountLabel: 'Star Amount (e.g. +10 or -5)',
    adjustReasonLabel: 'Reason for Bonus or Adjustment',
    adjustReasonPlaceholder: 'e.g. Helped take care of the puppy with kindness!',
    applyAdjustmentBtn: 'Record in Ledger',
    filterAllChildren: 'All children',
    emptyTransactions: 'No transactions recorded yet.',

    // Settings, Accessibility & LGPD
    settingsSectionTitle: 'Family Details & Parental Security',
    changePinTitle: 'Change Parental PIN (4 digits)',
    currentPinLabel: 'Current PIN',
    newPinLabel: 'New PIN (4 digits)',
    changePasswordTitle: 'Change Account Password (optional)',
    currentPasswordLabel: 'Current Password',
    saveSettingsBtn: 'Save Settings',
    accessibilitySectionTitle: 'Accessibility & Experience',
    reducedMotionLabel: 'Reduce visual animations (Reduced Motion)',
    reducedMotionDesc: 'Softens transition effects and Lumi mascot animations for visual comfort.',
    privacySectionTitle: 'Privacy & Data Portability (LGPD Art. 14 & Art. 18 / GDPR)',
    privacySectionDesc: 'You have the right to free portability of all your family\'s recorded data in open JSON format and full account elimination at any time.',
    exportDataBtn: 'Export Family Data (JSON)',
    dangerZoneTitle: 'Account Deletion & Data Elimination',
    dangerZoneDesc: 'This action permanently deletes your family account, child profiles, photos, missions, and star history.',
    deleteAccountBtn: 'Permanently Delete Family Account',
    confirmDeleteAccountPrompt: 'Are you absolutely sure? All family data will be permanently deleted and cannot be undone.',
    confirmDeleteYes: 'Yes, Permanently Delete',

    // PIN Modal
    parentAccessTitle: 'Parental Access',
    parentAccessSubtitle: 'Enter your 4-digit PIN to manage settings and approvals.',
    clearDigit: 'Clear',
    pinModalHelp: 'Enter the 4-digit PIN configured by the guardian.',

    // Upgrade Modal & Regional Pricing
    upgradeModalTitle: 'Upgrade to Family Premium Plan',
    upgradeModalSubtitle: 'More positive reinforcement, autonomy, and flexibility for all children.',
    currencySelectorLabel: 'Display currency:',
    currencyDisclaimer: 'Selected currency is a regional suggestion. Final billing uses the official server-configured currency at checkout.',
    monthlyCycle: 'Monthly',
    yearlyCycle: 'Yearly',
    perMonth: 'mo',
    perYear: 'yr',
    foreverLabel: 'forever',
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
const REGION_API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
const CURRENCY_CHANGE_EVENT = 'rotina_magica_currency_changed';
const MOTION_CHANGE_EVENT = 'rotina_magica_motion_changed';

export interface RegionalConfig {
  country?: string;
  commercialRegion?: 'BR' | 'US' | 'EU' | 'GLOBAL';
  currency?: SupportedCurrency;
  locale?: string;
  recommendedLanguage?: Language;
  source?: string;
}

let regionPromise: Promise<RegionalConfig | null> | null = null;

export function fetchRegionalConfig(): Promise<RegionalConfig | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!regionPromise) {
    regionPromise = fetch(`${REGION_API_BASE_URL}/api/region`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: RegionalConfig | null) => {
        if (data) {
          try {
            localStorage.setItem(REGION_CACHE_KEY, JSON.stringify(data));
          } catch {}
        }
        return data;
      })
      .catch(() => null);
  }
  return regionPromise;
}

export function getCachedRegionConfig(): RegionalConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(REGION_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getStoredLanguage(): Language {
  if (typeof window === 'undefined') return 'pt-BR';
  // 1. Explicit user choice has highest priority
  const explicit = localStorage.getItem(USER_EXPLICIT_LANG_KEY);
  if (explicit === 'en-US' || explicit === 'pt-BR') return explicit;

  // 2. Fallback to cached region recommended language
  const cachedRegion = getCachedRegionConfig();
  if (cachedRegion?.recommendedLanguage === 'en-US' || cachedRegion?.recommendedLanguage === 'pt-BR') {
    return cachedRegion.recommendedLanguage;
  }

  // 3. Fallback to legacy stored lang
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === 'en-US' || saved === 'pt-BR') return saved;

  // 4. Fallback to browser language
  const browserLang = navigator.language || '';
  if (browserLang.startsWith('en')) return 'en-US';
  return 'pt-BR';
}

export function setStoredLanguage(lang: Language): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LANG_KEY, lang);
  localStorage.setItem(USER_EXPLICIT_LANG_KEY, lang);
}

export function detectDeviceCurrency(): SupportedCurrency {
  if (typeof window === 'undefined') return 'BRL';
  try {
    const cachedRegion = getCachedRegionConfig();
    if (cachedRegion?.currency === 'BRL' || cachedRegion?.currency === 'USD' || cachedRegion?.currency === 'EUR') {
      return cachedRegion.currency;
    }

    const saved = localStorage.getItem(CURRENCY_KEY);
    if (saved === 'BRL' || saved === 'USD' || saved === 'EUR') {
      return saved;
    }

    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const userLang = (navigator.language || '').toLowerCase();

    if (
      userLang === 'pt-br' ||
      userLang.startsWith('pt') ||
      timeZone.includes('Sao_Paulo') ||
      timeZone.includes('Fortaleza') ||
      timeZone.includes('Recife') ||
      timeZone.includes('Belem') ||
      timeZone.includes('Manaus') ||
      timeZone.includes('Cuiaba') ||
      timeZone.includes('Bahia') ||
      timeZone.includes('Maceio') ||
      timeZone.includes('Campo_Grande') ||
      timeZone.includes('Porto_Velho') ||
      timeZone.includes('Noronha')
    ) {
      return 'BRL';
    }

    if (
      timeZone.startsWith('Europe/') ||
      ['de', 'fr', 'es', 'it', 'nl', 'pt-pt'].some((l) => userLang.startsWith(l))
    ) {
      return 'EUR';
    }

    return 'USD';
  } catch {
    return 'BRL';
  }
}

export function useCurrency() {
  const [currency, setCurrencyState] = useState<SupportedCurrency>(detectDeviceCurrency);

  useEffect(() => {
    const handleSync = (e: Event) => {
      const customEvent = e as CustomEvent<SupportedCurrency>;
      if (customEvent && customEvent.detail) {
        setCurrencyState(customEvent.detail);
      } else {
        setCurrencyState(detectDeviceCurrency());
      }
    };

    window.addEventListener(CURRENCY_CHANGE_EVENT, handleSync);
    window.addEventListener('storage', handleSync);

    // Automatic regional currency resolution from backend IP service
    fetchRegionalConfig().then((region) => {
      if (region && (region.currency === 'BRL' || region.currency === 'USD' || region.currency === 'EUR')) {
        localStorage.setItem(CURRENCY_KEY, region.currency);
        setCurrencyState(region.currency);
      }
    });

    return () => {
      window.removeEventListener(CURRENCY_CHANGE_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const changeCurrency = (next: SupportedCurrency) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(CURRENCY_KEY, next);
      window.dispatchEvent(new CustomEvent(CURRENCY_CHANGE_EVENT, { detail: next }));
    }
    setCurrencyState(next);
  };

  return { currency, setCurrency: changeCurrency };
}

export function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  const saved = localStorage.getItem(REDUCED_MOTION_KEY);
  if (saved === 'true') return true;
  if (saved === 'false') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function useAccessibility() {
  const [reducedMotion, setReducedMotionState] = useState<boolean>(getInitialReducedMotion);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('reduce-motion', reducedMotion);
    }
  }, [reducedMotion]);

  useEffect(() => {
    const handleSync = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      if (customEvent && typeof customEvent.detail === 'boolean') {
        setReducedMotionState(customEvent.detail);
      } else {
        setReducedMotionState(getInitialReducedMotion());
      }
    };
    window.addEventListener(MOTION_CHANGE_EVENT, handleSync);
    return () => window.removeEventListener(MOTION_CHANGE_EVENT, handleSync);
  }, []);

  const setReducedMotion = (next: boolean) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(REDUCED_MOTION_KEY, String(next));
      window.dispatchEvent(new CustomEvent(MOTION_CHANGE_EVENT, { detail: next }));
    }
    setReducedMotionState(next);
  };

  return { reducedMotion, setReducedMotion };
}

export function useI18n() {
  const [lang, setLang] = useState<Language>(getStoredLanguage);

  useEffect(() => {
    // If the user has not explicitly set a language preference, adopt recommended region language
    const explicitUserLang = typeof window !== 'undefined' ? localStorage.getItem(USER_EXPLICIT_LANG_KEY) : null;
    if (!explicitUserLang) {
      fetchRegionalConfig().then((region) => {
        if (region && (region.recommendedLanguage === 'pt-BR' || region.recommendedLanguage === 'en-US')) {
          const stillNoExplicit = localStorage.getItem(USER_EXPLICIT_LANG_KEY);
          if (!stillNoExplicit) {
            setLang(region.recommendedLanguage);
            if (typeof document !== 'undefined') {
              document.documentElement.lang = region.recommendedLanguage;
            }
          }
        }
      });
    }
  }, []);

  useEffect(() => {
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
      window.removeEventListener(LANG_CHANGE_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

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