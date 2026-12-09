> Languages / Idiomas: [Português (Brasil)](README.pt-BR.md) · [English](README.en.md)

# Rotina Mágica ✨

Aplicação SaaS profissional para organização lúdica, autônoma e positiva de rotinas infantis com missões diárias, estrelas auditáveis, recompensas combinadas e monitoramento seguro pelos responsáveis.

---

## 1. Destaques e Experiência do Usuário

- **Mascote 2D Lumi & Voz Neural Kokoro**: A raposinha mágica vetorial desenhada em SVG puro com 9 expressões emocionais reativas ao progresso e interação infantil (`happy`, `surprised`, `curious`, `encouraging`, `celebrating`, `gentle-sad`, `all-done`, `guiding`, `idle`), presença visual ampliada de 330–360 px, aceno de patinha acolhedor, balões de diálogo contextuais e síntese de voz neural via **Kokoro TTS**, com perfil Lumi personalizado (pt-BR: 20% `pf_dora` + 50% `af_bella` + 30% `zf_xiaobei`; en-US: 60% `af_bella` + 40% `zf_xiaobei`), com fallback instantâneo e transparente para a Web Speech API caso o microsserviço local esteja desligado.
- **Ouvir Tarefas em Voz Alta**: Acessibilidade para crianças que ainda estão aprendendo a ler (3 a 6 anos) nos idiomas Português (`pt-BR`) e Inglês (`en-US`), com reprodução sequencial e cancelamento imediato sem sobreposição de áudios.
- **Área dos Pais Completa & Painel Familiar**:
  - Métricas e KPIs em tempo real (Total de Estrelas, Perfis Ativos vs Limite, Pendências e Missões de Hoje).
  - Avaliação de missões com opção de envio de mensagens de carinho ou orientação para a criança.
  - Gestão de resgates: aprovação, marcação como entregue e cancelamento com estorno automático de estrelas.
  - Cadastro, edição completa, arquivamento e exclusão de perfis infantis com fotos opcionais comprimidas localmente (< 250 KB).
  - Criação e edição de missões com dias da semana específicos, horários programados e aprovação parental opcional.
  - Catálogo de recompensas personalizadas com limites de resgate e destinação exclusiva por criança.
  - Extrato auditável de transações de estrelas com filtro por criança e lançamento de bônus ou correções manuais.
- **Segurança Parental Elevada no Servidor**: O middleware `requireGuardian` verifica a elevação da sessão no servidor (`guardianVerifiedUntil` ou cabeçalho `X-Parent-Pin`) antes de autorizar qualquer operação administrativa. Ao voltar ao Modo Criança, a sessão é trancada instantaneamente.
- **Design Responsivo & Acessibilidade**:
  - **Celulares (360px a 430px)**: Áreas de toque confortáveis (≥ 44px), sem rolagem horizontal indesejada e navegação fluida por abas.
  - **Tablets (768px a 820px)**: Distribuição otimizada em grade e botões adaptativos.
  - **Computadores**: Painel administrativo amplo e dashboard gerencial familiar.
  - **Redução de Movimento**: Suporte nativo a `prefers-reduced-motion` e botão de alternância manual nas configurações.
- **Internacionalização e Preços Regionais**: Módulo centralizado bilíngue (`pt-BR` e `en-US`), detecção geográfica automática de IP via `GET /api/region` e suporte às moedas Real (`BRL`), Dólar Americano (`USD`) e Euro (`EUR`).
- **Conformidade com a LGPD (Art. 14 e 18)**: Fotos armazenadas de forma segura e privada, exportação de dados em JSON com um clique e exclusão definitiva da conta.

---

## 2. Arquitetura e Tecnologias

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite.
- **Backend / API**: Servidor Express modularizado em `server.ts` na porta **3001** (mantendo Kovian isolado na porta 3000) com proteção CSRF, rate limiters por chave composta (`IP + E-mail`) e endpoint proxy de TTS.
- **Síntese Neural Local (Kokoro TTS)**: Microsserviço Python FastAPI em `tts-kokoro/` escutando em `127.0.0.1:8765`, executando o modelo Kokoro 82M com o perfil Lumi personalizado para português brasileiro e inglês.
- **Persistência local de protótipo**: `JsonDbStore` grava em arquivo JSON com fila de escrita e substituição atômica. É adequado apenas para desenvolvimento/testes em uma única instância; não oferece persistência distribuída, isolamento multi-instância nem é o backend de produção.
- **Criptografia**: Hashes de senha e PIN derivados via `scrypt` com salts individuais criptograficamente seguros de 16 bytes.
- **PWA Ready**: Manifesto web com ícones vetoriais da mascote Lumi e suporte offline básico via Service Worker.

---

## 3. Comandos de Inicialização e Desenvolvimento

> **Status de produção:** o servidor recusa iniciar com `NODE_ENV=production` porque o adaptador Supabase ainda não está conectado ao armazenamento ativo. Configure o JSON store apenas em desenvolvimento/testes. Não utilize dados reais de crianças/famílias nem publique como serviço de produção até implementar e testar persistência durável, autorização por família e recuperação de backup.

### Inicialização Integrada (Recomendado)
Inicia o **Rotina Mágica** (porta 3001) e o **Kokoro TTS** (porta 8765) de forma conjunta e automática em um único comando no terminal:

```powershell
npm run dev
# Ou no PowerShell do Windows:
.\dev.ps1
```

- **Reutilização Inteligente**: Se o Kokoro TTS já estiver ativo em `http://127.0.0.1:8765`, ele é reaproveitado sem criar um segundo processo.
- **Encerramento Limpo**: Ao pressionar `Ctrl+C`, apenas os processos iniciados por esta sessão são finalizados. Outros serviços (como Kovian na porta 3000 ou instâncias preexistentes do Kokoro) permanecem intactos.

### Como Iniciar Somente o Rotina Mágica (Sem Kokoro)
Se você deseja executar apenas a aplicação web sem inicializar o serviço neural (utilizando a voz nativa Web Speech API):

```powershell
npm run dev:web
# Ou via flag:
npm run dev:no-tts
# Ou via variável de ambiente:
$env:NO_TTS="1"; npm run dev
```

### Como Iniciar Somente o Kokoro TTS (Para Diagnóstico)
Se precisar testar ou diagnosticar o serviço de voz neural isoladamente:

```powershell
cd tts-kokoro
.\start.ps1
```

O endpoint de diagnóstico e verificação de saúde estará disponível em:
- `GET http://127.0.0.1:8765/health`
- Sintetizar teste rápido:
  `POST http://127.0.0.1:8765/synthesize` com payload `{"text":"Olá!","lang":"pt-BR"}`

### Solução de Problemas (Troubleshooting)

1. **Erro de ambiente Python ausente (`.venv` não encontrado):**
   - Execute o script de configuração dedicado no diretório `tts-kokoro`:
     ```powershell
     cd tts-kokoro
     .\setup.ps1
     ```
   - O instalador detecta o Python 3.12 automaticamente e configura as dependências sem afetar o Python 3.14.

2. **Porta 8765 ocupada por outro processo não-saudável:**
   - Verifique o processo que está escutando na porta:
     ```powershell
     netstat -ano | findstr :8765
     ```
   - O orquestrador `npm run dev` valida se `/health` responde `ok`. Se responder com sucesso, ele reutiliza a instância; se a porta estiver travada, feche o processo em questão ou reinicie o terminal.

3. **Fallback transparente:**
   - Caso o serviço Kokoro falhe ou demore para responder, o Rotina Mágica continua iniciando normalmente na porta 3001 e a raposinha Lumi utilizará a Web Speech API nativa do navegador sem travar a experiência do usuário.

---

## 4. Validação e Testes Automatizados

```bash
# Executar suíte completa de testes (78 testes automatizados)
npm test

# Verificação estática de tipos TypeScript
npm run lint

# Compilação e empacotamento para produção
npm run build

# Execução local do servidor (Porta 3001)
npm start
```


### Smoke test visual em navegador

Com o servidor web iniciado em http://127.0.0.1:3001, execute:

    npm run test:browser-smoke

O teste abre Chromium em desktop (1440 px) e mobile (390 px), confirma que a página inicial responde, verifica título/H1, detecta overflow horizontal e falhas de console/JavaScript. Se o Chromium não estiver instalado, execute npx playwright install chromium. Para testar outra URL, defina a variável de ambiente SMOKE_BASE_URL.

## Índice da documentação

Consulte o [índice em português](docs/README.md) ou o [índice em inglês](docs/README.en.md) para navegar pela estrutura do projeto, desenvolvimento local, testes, Kokoro TTS, limites operacionais e orientações de privacidade.

## Instruções de desenvolvimento

Antes de contribuir, leia o [AGENTS.md](AGENTS.md) e o [índice da documentação](docs/README.md). As instruções registram comandos de validação, limites de segurança e critérios para reorganizar arquivos sem quebrar o projeto.
