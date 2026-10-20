# Plano de Implementação — Loja da Lumi, Cenários, Efeitos Sonoros e Modelos Prontos de Rotinas & Recompensas

Com base nas suas preferências e no novo requisito estratégico, este plano consolida o próximo grande salto do **Rotina Mágica**:
1. **Loja de Itens e Cenários da Lumi**: figurinos, acessórios e ambientes personalizáveis para a mascote.
2. **Efeitos Sonoros Lúdicos Suaves**: síntese via Web Audio API para conquistas, estrelas e comemorações.
3. **Biblioteca de Modelos Prontos de Rotinas & Premiações**: pacotes temáticos em 1 clique para os pais ativarem missões e recompensas comprovadas, com diferenciação premium de alto valor.

---

## 1. Visão Geral da Entrega

### 1.1. Biblioteca de Modelos Prontos (Rotinas e Premiações)
- **Pacotes Prontos de Rotinas (Kits de Missões em 1 Clique)**:
  - *Rotina Matinal Sem Estresse* (Acordar no horário, Escovar os dentes, Trocar o pijama, Tomar café da manhã).
  - *Foco nos Estudos & Lição de Casa* (Mochila organizada, Lição do dia concluída, 20 minutos de leitura).
  - *Hora do Soninho Tranquilo* (Brinquedos guardados, Pijama colocado, Dentes escovados, Ouvir história na cama).
  - *Pequeno Ajudante da Casa* (Prato na pia, Roupas sujas no cesto, Ajudar a alimentar o pet).
  - *Alimentação Colorida & Hidratação* (Beber água durante o dia, Experimentar uma fruta ou vegetal novo).
- **Catálogo de Ideias de Recompensas Saudáveis**:
  - Recompensas afetivas e de convivência familiar: *Escolher o filme da família*, *Noite da pizza caseira*, *Passeio especial no parque*, *30 minutos de brincadeira/videogame extra*, *Dormir 30 min mais tarde na sexta*, *Escolher a sobremesa do fim de semana*.
- **Diferenciação por Plano**:
  - Kits essenciais disponíveis para todos.
  - Biblioteca completa de pacotes avançados + importação em lote com 1 clique exclusiva para o **Plano Família Premium**, acelerando o dia a dia dos pais e aumentando a conversão de assinatura.

### 1.2. Loja de Itens e Cenários da Mascote Lumi
- **Acessórios Cosméticos**:
  - *Cabeça/Chapéus*: Chapéu de Mago, Coroa de Estrelas, Boné Aventureiro, Tiara de Flores, Chapéu de Festa.
  - *Rosto/Óculos*: Óculos Estrela, Óculos Escuros Divertidos, Óculos de Leitura.
  - *Pescoço/Roupas*: Capa de Super-Herói, Cachecol Aconchegante, Emblema Dourado, Gravata Borboleta.
  - *Mão/Varinha*: Varinha Mágica de Estrelas, Lanterna Estelar.
- **Cenários do Quarto da Lumi**:
  - *Quarto Aconchegante* (iluminação acolhedora e detalhes caseiros).
  - *Floresta Encantada* (tons esmeralda, vaga-lumes brilhantes e plantas mágicas).
  - *Galáxia Estelar* (céu estrelado profundo, constelações e nebulosa lilás).
  - *Parque dos Sonhos* (nuvens fofas, arco-íris suave e sol radiante).
- **Guarda-Roupa da Criança**:
  - A criança gasta suas estrelas conquistadas para desbloquear os itens.
  - Pode equipar/desequipar quando quiser, vendo a Lumi reagir com poses e expressões em tempo real.

### 1.3. Motor de Efeitos Sonoros Lúdicos (Web Audio API)
- Síntese pura no navegador (sem arquivos pesados ou falhas de rede):
  - *Chime de Estrela*: acorde pentatônico suave para premiações.
  - *Fanfarra de Conquista*: melodia ascendente e alegre na comemoração.
  - *Som Mágico da Loja*: brilho de confirmação ao desbloquear itens.
  - *Interação com a Lumi*: pop amigável e fofo ao tocar na mascote.
- Botão de volume/mudo persistente para controle sensorial total.

---

## 2. Arquitetura e Modelagem de Dados

### 2.1. Novos Tipos de Domínio (`src/domain/types.ts`)
- `LumiAccessoryId`, `LumiSceneryId`, `LumiCustomization`.
- `RoutineTemplate`, `RewardTemplate`, `TemplatePack`:
  ```typescript
  export interface RoutineTemplatePack {
    id: string;
    title: string;
    description: string;
    icon: string;
    targetAgeRange: string;
    isPremiumOnly: boolean;
    missions: Array<Omit<Mission, 'id' | 'familyId' | 'childId' | 'createdAt'>>;
  }
  ```

### 2.2. Catálogo de Modelos (`src/domain/templates.ts`)
- Definição estruturada de pacotes de rotinas e listas de recompensas com suporte a i18n (PT-BR e EN-US).

### 2.3. Catálogo da Loja da Lumi (`src/domain/lumiShop.ts`)
- Lista de cosméticos e cenários com preços equilibrados em estrelas.

---

## 3. Fases de Execução

### Fase 1: Motor de Efeitos Sonoros Lúdicos (`src/utils/sfx.ts`)
- Síntese de frequências suaves e controle de mudo.
- Integração nas ações existentes de missões e comemorações.

### Fase 2: Atualização do `LumiMascot.tsx` com Acessórios Vetoriais
- Adição dos elementos SVG dos chapéus, óculos, capas e varinhas, perfeitamente integrados com as animações de cauda, piscada e aceno.

### Fase 3: Cenários e Integração no `KidView.tsx`
- Seletor de cenário de fundo com transição suave.
- Criação do modal `LumiShopModal.tsx` com catálogo e guarda-roupa da Lumi.

### Fase 4: Modelos Prontos no Painel dos Responsáveis (`GuardianView.tsx`)
- Nova seção e modal: "Modelos Prontos de Rotinas e Premiações".
- Visualização dos kits com filtros por idade ou objetivo.
- Botão "Adicionar à Rotina" (aplica as missões e recompensas para a criança selecionada com 1 clique).
- Badge "Premium" e bloqueio elegante direcionando ao `UpgradeModal` para planos gratuitos.

### Fase 5: Integração no Snapshot da Família e Persistência
- Salvar itens equipados e desbloqueados por criança no `store.ts` e no snapshot.
- Endpoints e validação no backend para aplicar templates com integridade referencial.

### Fase 6: Testes Automatizados e Compilação
- Testes unitários para regras de templates, desbloqueio de cosméticos e persistência.
- Execução de `compile_applet` e `lint_applet` para garantir zero erros.

---

## 4. Critérios de Aceitação
- [ ] Pais podem navegar pelos modelos prontos e importar um pacote inteiro de rotina com 1 clique.
- [ ] Pais podem escolher recompensas prontas sugeridas e ativá-las instantaneamente.
- [ ] Kits avançados respeitam o limite do plano e promovem o plano Premium com elegância.
- [ ] Crianças conseguem abrir a Lojinha da Lumi, comprar itens com estrelas e equipá-los no guarda-roupa.
- [ ] A Lumi exibe os acessórios e o cenário escolhido no `KidView`.
- [ ] Efeitos sonoros tocam com suavidade nas celebrações e podem ser mutados a qualquer momento.
- [ ] Build e validação estática 100% aprovados.
