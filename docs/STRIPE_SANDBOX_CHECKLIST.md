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

## 4.1. Regressões de Checkout e associação de eventos

- Confirmar que URLs de retorno inválidas são rejeitadas antes de qualquer criação/consulta de cliente Stripe.
- Simular erro temporário ao consultar um cliente já associado; o checkout deve falhar de forma controlada e não criar automaticamente um segundo cliente.
- Repetir uma tentativa de checkout com a mesma chave de idempotência e os mesmos parâmetros; o servidor não deve acrescentar valores aleatórios aos parâmetros da sessão entre tentativas.
- Enviar evento assinado com `metadata.familyId` conflitante com o cliente Stripe persistido; nenhum plano familiar deve ser atualizado.
- Conferir o resultado em sandbox e guardar o commit testado. Estes casos não estão aprovados apenas por revisão estática.

## 5. Critério de aprovação

Registrar a execução de `npm test`, `npm run lint` e `npm run build` no mesmo commit candidato, além dos resultados dos testes ponta a ponta acima. A CI atual deve terminar com etapas executadas e resultado real; um run que falha com `runner_id: 0` e sem etapas não comprova falha nem sucesso do código.

**Bloqueios antes de produção:** persistência transacional compartilhada, isolamento entre famílias, testes reais de API, e-mail/recuperação, backup e restauração, monitoramento, revisão LGPD e homologação mobile/acessibilidade.


## 6. Catálogo de teste criado em 16/10/2026

Produto: `Rotina Mágica` — `prod_VS5ClonrYxn5nM`.

| Região | Ciclo | Price ID de teste |
|---|---|---|
| Brasil | Mensal — R$ 14,90 | `price_1URB2aJKSqr8gbEa2RCsv6Ky` |
| Brasil | Anual — R$ 119,90 | `price_1URB2fJKSqr8gbEajTU6HwKe` |
| Europa | Mensal — € 4,99 | `price_1URB2lJKSqr8gbEacEhD7L36` |
| Europa | Anual — € 39,99 | `price_1URB2rJKSqr8gbEa19XC9dPh` |
| EUA/Canadá | Mensal — US$ 4,99 | `price_1URB2wJKSqr8gbEazLvfFLjz` |
| EUA/Canadá | Anual — US$ 39,99 | `price_1URB32JKSqr8gbEaCWclddUO` |

Os IDs acima são exclusivos do modo de teste. Copie-os para as variáveis de ambiente correspondentes apenas no ambiente de homologação. Ainda falta configurar credenciais de teste e webhook e executar os casos de teste da seção 4.


## 7. Catálogo Live criado em 16/10/2026

Produto live: `Rotina Mágica` — `prod_VS5FtibqdnWQzB`.

| Região | Ciclo | Price ID live |
|---|---|---|
| Brasil | Mensal — R$ 14,90 | `price_1URB5SJKSqr8gbEaaFNn6Pgn` |
| Brasil | Anual — R$ 119,90 | `price_1URB5XJKSqr8gbEa7xFqT2mM` |
| Europa | Mensal — € 4,99 | `price_1URB5dJKSqr8gbEaeszdU74N` |
| Europa | Anual — € 39,99 | `price_1URB5iJKSqr8gbEaYUi6VZ3R` |
| EUA/Canadá | Mensal — US$ 4,99 | `price_1URB5oJKSqr8gbEaZPKpWwOy` |
| EUA/Canadá | Anual — US$ 39,99 | `price_1URB5uJKSqr8gbEar5RVMOhG` |

**Importante:** estes são Price IDs de produção, não de teste. Eles podem gerar cobranças reais se usados por uma integração live. O runtime atual rejeita chaves live; não remova essa proteção até concluir a revisão de segurança, configurar o webhook live e homologar todo o ciclo de assinatura. Mantenha os IDs de teste e live em variáveis de ambiente separadas.
