# Checklist de homologação Stripe — Rotina Mágica

> **Não habilite cobranças reais nesta etapa.** O runtime deve continuar aceitando apenas chaves Stripe de teste. Nunca coloque chaves, webhook secrets ou tokens neste repositório, em issues ou no chat.

## 1. Criar o catálogo de teste

No Dashboard Stripe, confirme que o modo de teste está ativo e crie o produto **Família Premium** com seis preços recorrentes separados:

| Região | Ciclo | Valor proposto | Variável |
|---|---|---:|---|
| Brasil | Mensal | R$ 14,90 | `STRIPE_PRICE_BR_MONTHLY_ID` |
| Brasil | Anual | R$ 119,90 | `STRIPE_PRICE_BR_YEARLY_ID` |
| Europa | Mensal | € 4,99 | `STRIPE_PRICE_EUR_MONTHLY_ID` |
| Europa | Anual | € 39,99 | `STRIPE_PRICE_EUR_YEARLY_ID` |
| EUA/Canadá | Mensal | US$ 4,99 | `STRIPE_PRICE_USD_MONTHLY_ID` |
| EUA/Canadá | Anual | US$ 39,99 | `STRIPE_PRICE_USD_YEARLY_ID` |

Use um Price ID distinto por combinação de moeda e ciclo. Copie apenas o ID `price_...` correspondente para as variáveis do ambiente de homologação. O Brasil também aceita as variáveis legadas `STRIPE_PRICE_MONTHLY_ID` e `STRIPE_PRICE_YEARLY_ID`, mas as variáveis `STRIPE_PRICE_BR_...` têm prioridade.

## 2. Configurar o ambiente

Configure no provedor de hospedagem de homologação, fora do Git:

- `APP_URL`: origem pública exata da aplicação.
- `STRIPE_SECRET_KEY`: chave de teste iniciada por `sk_test_`.
- `STRIPE_WEBHOOK_SECRET`: segredo do endpoint iniciado por `whsec_`.
- Os seis Price IDs regionais de teste.
- `STRIPE_SUCCESS_URL` e `STRIPE_CANCEL_URL` na mesma origem permitida pela configuração de segurança.

Não reutilize IDs ou segredos do modo live. Não envie credenciais por mensagens ou commits.

## 3. Webhook

Cadastre `/api/billing/webhook` no ambiente de teste e selecione os eventos usados pela implementação:

- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

Copie o signing secret específico desse endpoint para `STRIPE_WEBHOOK_SECRET`. Confirme que a aplicação recebe o corpo bruto sem transformação e valida a assinatura. Não considere suficiente uma resposta HTTP de sucesso se o plano da família não foi atualizado corretamente.

## 4. Casos de teste obrigatórios

- Checkout mensal e anual para BRL, EUR e USD.
- País reconhecido pelos cabeçalhos confiáveis do provedor; cabeçalho genérico enviado pelo cliente não deve mudar a moeda.
- Ausência de geolocalização: interface e checkout devem usar o fallback BRL.
- Price ID ausente, malformado ou de outra moeda: falhar fechado sem criar checkout.
- URL de retorno de origem diferente da aplicação: rejeitar.
- Webhook com assinatura inválida: rejeitar.
- Evento válido duplicado: não aplicar a atualização duas vezes.
- Pagamento aprovado, falha de pagamento, cancelamento e mudança de assinatura: confirmar o estado Premium e a expiração/revogação conforme a regra do produto.
- Conferir logs sem expor dados de pagamento, segredos ou informações pessoais desnecessárias.

## 5. Critério de aprovação

Registrar a execução de `npm test`, `npm run lint` e `npm run build` no mesmo commit candidato, além dos resultados dos testes ponta a ponta acima. A CI atual deve terminar com etapas executadas e resultado real; um run que falha com `runner_id: 0` e sem etapas não comprova falha nem sucesso do código.

**Bloqueios antes de produção:** persistência transacional compartilhada, isolamento entre famílias, testes reais de API, e-mail/recuperação, backup e restauração, monitoramento, revisão LGPD e homologação mobile/acessibilidade.
