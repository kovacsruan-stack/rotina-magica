# Matriz de ambientes Stripe — Rotina Mágica

Atualizado em 16/10/2026. Este documento registra o catálogo criado e os limites atuais da integração. Não contém chaves secretas.

## Regra de segurança

- **Desenvolvimento/homologação:** usar exclusivamente uma chave `sk_test_...`, segredo de webhook de teste e Price IDs da tabela de teste.
- **Produção:** os Price IDs live abaixo existem, mas o runtime atual bloqueia intencionalmente chaves live. Não remova essa proteção nem conecte os IDs live antes de uma alteração revisada para suportar ambientes separados, configurar secrets no provedor de hospedagem e validar todo o ciclo de cobrança.
- Nunca colocar `sk_test_...`, `sk_live_...`, `whsec_...`, tokens ou arquivos `.env` no Git, em logs, issues ou mensagens.
- Um Price ID ativo não significa que checkout está habilitado. Nenhuma chave secreta foi criada ou armazenada por esta alteração.

## Catálogo de teste

Produto: `prod_VS5ClonrYxn5nM` (modo de teste).

| Região | Ciclo | Preço | Variável de ambiente | Price ID |
|---|---|---:|---|---|
| Brasil | Mensal | R$ 14,90 | `STRIPE_PRICE_BR_MONTHLY_ID` | `price_1URB2aJKSqr8gbEa2RCsv6Ky` |
| Brasil | Anual | R$ 119,90 | `STRIPE_PRICE_BR_YEARLY_ID` | `price_1URB2fJKSqr8gbEajTU6HwKe` |
| Europa | Mensal | € 4,99 | `STRIPE_PRICE_EUR_MONTHLY_ID` | `price_1URB2lJKSqr8gbEacEhD7L36` |
| Europa | Anual | € 39,99 | `STRIPE_PRICE_EUR_YEARLY_ID` | `price_1URB2rJKSqr8gbEa19XC9dPh` |
| EUA/Canadá | Mensal | US$ 4,99 | `STRIPE_PRICE_USD_MONTHLY_ID` | `price_1URB2wJKSqr8gbEazLvfFLjz` |
| EUA/Canadá | Anual | US$ 39,99 | `STRIPE_PRICE_USD_YEARLY_ID` | `price_1URB32JKSqr8gbEaCWclddUO` |

## Catálogo live

Produto: `prod_VS5FtibqdnWQzB` (modo live). Todos os Price IDs abaixo foram confirmados ativos em modo live.

| Região | Ciclo | Preço | Price ID live |
|---|---|---:|---|
| Brasil | Mensal | R$ 14,90 | `price_1URB5SJKSqr8gbEaaFNn6Pgn` |
| Brasil | Anual | R$ 119,90 | `price_1URB5XJKSqr8gbEa7xFqT2mM` |
| Europa | Mensal | € 4,99 | `price_1URB5dJKSqr8gbEaeszdU74N` |
| Europa | Anual | € 39,99 | `price_1URB5iJKSqr8gbEaYUi6VZ3R` |
| EUA/Canadá | Mensal | US$ 4,99 | `price_1URB5oJKSqr8gbEaZPKpWwOy` |
| EUA/Canadá | Anual | US$ 39,99 | `price_1URB5uJKSqr8gbEar5RVMOhG` |

## Variáveis esperadas em homologação

Definir no gerenciador de segredos do ambiente de teste, nunca no repositório:

- `NODE_ENV=development` (ou o ambiente de staging configurado pelo deploy)
- `APP_URL` com a origem pública exata da aplicação
- `STRIPE_SECRET_KEY` com chave de teste
- `STRIPE_WEBHOOK_SECRET` com o segredo do endpoint de webhook de teste
- Os seis Price IDs da tabela de teste nas variáveis regionais
- `STRIPE_SUCCESS_URL` e `STRIPE_CANCEL_URL` na mesma origem permitida
- `RESEND_API_KEY` e `EMAIL_FROM` somente após configurar remetente/domínio verificado

O webhook esperado é `/api/billing/webhook`. Configurar os eventos `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` e `invoice.payment_failed`.

## Critérios antes de ativar produção

- [ ] CI executou de fato os testes, TypeScript e build no commit candidato.
- [ ] Checkout mensal e anual testado para BRL, EUR e USD com cartões de teste.
- [ ] Webhook de teste com assinatura válida, inválida, repetida e eventos fora de ordem.
- [ ] Confirmado que o plano da família muda corretamente após pagamento, falha, cancelamento e renovação.
- [ ] Persistência transacional compartilhada e isolamento entre famílias implementados e testados.
- [ ] Segredos de produção configurados fora do Git e endpoint live de webhook verificado.
- [ ] Aprovação explícita de release após revisão de segurança, privacidade/LGPD, backup/restauração e QA mobile.

## Comandos de validação local

```bash
npm ci
npm test
npm run lint
npm run build
```

Estes comandos não substituem os testes de integração Stripe nem a homologação do deploy. A CI anterior apresentou falha de runner antes de iniciar etapas; repetir os comandos localmente não muda esse status.
