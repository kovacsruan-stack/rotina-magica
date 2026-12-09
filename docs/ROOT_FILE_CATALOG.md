# Catálogo de arquivos da raiz / Root file catalog

| Arquivo | Finalidade (PT-BR) | Purpose (EN) |
|---|---|---|
| `.env.example` | Lista variáveis de ambiente esperadas, sem credenciais reais. | Lists expected environment variables without real credentials. |
| `.gitignore` | Exclui dependências, builds, dados locais e arquivos temporários. | Excludes dependencies, builds, local data, and temporary files. |
| `AGENTS.md` | Orientações de escopo, segurança e manutenção para agentes. | Scope, security, and maintenance instructions for agents. |
| `PROJECT_STATUS.md` | Estado conhecido, limitações e bloqueios do projeto. | Known project status, limitations, and blockers. |
| `README.md` | Apresentação principal e instruções de navegação. | Main project introduction and navigation instructions. |
| `README.pt-BR.md` | Apresentação em português brasileiro. | Brazilian Portuguese introduction. |
| `README.en.md` | Apresentação em inglês. | English introduction. |
| `ROADMAP.md` | Planejamento e etapas futuras documentadas. | Documented roadmap and future work. |
| `SECURITY.md` | Política de segurança e reporte de vulnerabilidades. | Security policy and vulnerability reporting. |
| `dev.ps1` | Atalho/script PowerShell para desenvolvimento local. | PowerShell helper for local development. |
| `index.html` | Documento HTML de entrada do frontend. | Frontend HTML entry document. |
| `metadata.json` | Metadados auxiliares do projeto; verificar consumidores antes de alterar. | Auxiliary project metadata; check consumers before editing. |
| `package.json` | Scripts, dependências e requisitos da aplicação Node/Vite. | Node/Vite scripts, dependencies, and runtime requirements. |
| `server.ts` | Entrada de composição do servidor HTTP. | HTTP server composition entry point. |
| `tsconfig.json` | Configuração do compilador TypeScript. | TypeScript compiler configuration. |
| `vite.config.ts` | Configuração de build e desenvolvimento Vite. | Vite development and build configuration. |

## Cuidados / Notes
Não adicione um `package-lock.json` improvisado para contornar a pendência de instalação reproduzível. A issue de CI correspondente deve ser resolvida com a versão de npm/Node definida pelo projeto. Use apenas placeholders fictícios em arquivos de exemplo e não adicione dados reais de crianças ou famílias. / Do not improvise a `package-lock.json` to bypass the reproducible-install blocker. Resolve the related CI issue using the project's supported npm/Node versions. Use fictional placeholders only and never add real child or family data.
