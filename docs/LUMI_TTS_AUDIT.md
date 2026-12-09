# Auditoria técnica da voz da Lumi — 2026-10-20

## Escopo e segurança

Auditoria realizada somente na cópia isolada `D:\GitHub\rotina-magica-apk-sentinel`. Nenhum código de produto foi alterado nesta etapa; não foi feito commit/push e nenhum APK foi reconstruído. O diretório `android/` permanece intencionalmente não rastreado.

## Estado observado no projeto

- `src/utils/speech.ts` usa Kokoro remoto na web e usa o TTS nativo do Android como caminho principal quando `Capacitor.isNativePlatform()` é verdadeiro.
- A camada web tem fallback e cache em memória, e testes unitários simulam a reprodução/erros do Kokoro.
- `tts-kokoro/` contém scripts e documentação de configuração, mas não contém os pesos do modelo dentro da cópia auditada.
- O serviço de produção `https://rotina-magica-api.onrender.com/api/health` respondeu `ok` em 2026-10-20.
- Teste real curto de `POST /api/tts/synthesize` com `pt-BR` e frase de teste retornou HTTP 503 em ~713 ms. Portanto, a API está de pé, mas a síntese Kokoro não estava disponível no teste. Não foi gerado áudio real.
- `npm test`: 94/94 testes passaram.

## Projetos e licenças (triagem, não parecer jurídico)

### Kokoro-82M — manter como referência de qualidade

- Projeto: https://github.com/hexgrad/Kokoro-82M
- O projeto do modelo declara licença Apache-2.0; validar separadamente as licenças dos pesos/vozes e dependências distribuídas.
- A voz `pf_dora` já faz parte da estratégia atual de voz em pt-BR. Um fork comunitário com servidor Docker é https://github.com/alexlivre/kokoro-82m-tts, mas não deve ser adotado automaticamente: auditar Dockerfile, imagem base, secrets, proveniência e licença antes de confiar nele.
- Maior obstáculo atual é operacional: a API de síntese de produção retornou 503.

### sherpa-onnx — motor offline candidato, não integração pronta

- Projeto: https://github.com/k2-fsa/sherpa-onnx
- Código sob Apache-2.0; oferece TTS offline e suporte a Android/Kotlin.
- A documentação do Kokoro no sherpa-onnx lista os pacotes `kokoro-en-v0_19` e `kokoro-multi-lang-v1_0` como inglês ou chinês+inglês; não encontrei comprovação oficial de que o pacote Kokoro integrado ofereça a voz brasileira `pf_dora`. Portanto, não considerar Kokoro + sherpa-onnx em pt-BR validado até confirmar modelo/idioma compatíveis.
- A integração Android exigiria camada nativa e distribuição de bibliotecas/modelos; normalmente demanda novo APK e aumenta o tamanho instalado.

### Piper — alternativa offline em pt-BR

- Projeto original: https://github.com/rhasspy/piper (repositório arquivado em 2025); motor sob MIT.
- Catálogo de vozes inclui pt-BR `cadu`, `edresson`, `faber` e `jeff`: https://github.com/rhasspy/piper/blob/master/VOICES.md
- A licença do motor não substitui a licença de cada voz/modelo. A discussão pública sobre as vozes Cadu/Faber mostra que é necessário confirmar a licença dos pesos específicos antes de uso comercial: https://huggingface.co/rhasspy/piper-voices/discussions/111
- O timbre pode ser menos infantil/expressivo do que Kokoro; só decidir após ouvir amostras com as mesmas frases.

### Coqui XTTS-v2 — não recomendado para produto comercial

- https://github.com/coqui-ai/TTS
- O modelo XTTS-v2 usa CPML, que restringe o uso do modelo/saídas a fins não comerciais, conforme a discussão pública do projeto: https://github.com/idiap/coqui-ai-TTS/discussions/216
- Excluir da rota de produção comercial do Rotina Mágica, salvo autorização/licença válida comprovada.

## Recomendação

1. Não substituir a voz atual nem instalar dependências nativas agora.
2. Priorizar corrigir/diagnosticar o 503 no serviço Kokoro e testar o áudio real em pt-BR.
3. Em paralelo, avaliar Piper `pt_BR` como protótipo offline de baixo custo, verificando a licença do peso específico e comparando amostras.
4. Só avançar com sherpa-onnx quando houver um modelo pt-BR compatível confirmado e um teste de memória/latência em aparelho Android real.
5. Para manter a regra “instalar uma vez”: alterações de voz servidas pela web podem atualizar remotamente; inclusão de motor nativo/modelo no APK requer nova instalação pelo menos uma vez. Se modelo for baixado depois da instalação, ainda será necessário distribuir a camada nativa que o carrega.

## Critérios do próximo teste A/B

Usar exatamente as mesmas frases, com autorização e licença verificadas:

1. “Oi! Eu sou a Lumi. Vamos completar sua rotina de hoje?”
2. “Muito bem! Você ganhou estrelas por escovar os dentes.”
3. “Agora é hora de guardar os brinquedos e preparar a mochila.”
4. “Você consegue! Vamos fazer uma tarefa de cada vez.”

Registrar para cada voz: naturalidade infantil (1–5), pronúncia pt-BR (1–5), clareza (1–5), tempo até o primeiro áudio, duração/bytes, tamanho do modelo, memória e funcionamento offline. Testar no mínimo um Android de entrada e um intermediário. Nenhuma nota subjetiva deve ser preenchida sem ouvir os áudios.

## Requisito adicional: compatibilidade iOS

O produto futuro deve suportar web, Android e iOS sem criar uma implementação de voz separada na lógica de negócio.

- A dependência atual `@capacitor-community/text-to-speech` é um plugin Capacitor para TTS nativo e tem suporte a Android/iOS conforme a versão/plataforma; validar o comportamento real no iPhone e as opções disponíveis de idioma/voz. Não assumir que a voz instalada em cada sistema é igual.
- `@capacitor/ios` não está instalado na cópia auditada e não há app iOS validado. Logo, compatibilidade iOS ainda não está testada nem pronta para publicação.
- Manter uma interface comum `LumiVoice`/`SpeechManager`, com estratégia por plataforma: áudio Kokoro remoto quando acessível; TTS nativo iOS/Android como fallback; Web Speech API para navegador quando disponível.
- Em iOS, testar permissões e interação do usuário para iniciar áudio, interrupções por chamadas/áudio de outras apps, pausa/retomada, cancelamento, saída por Bluetooth, VoiceOver e idiomas pt-BR/en-US. Testar Safari PWA e app Capacitor separadamente.
- Não tornar Sherpa-ONNX/Piper uma dependência obrigatória de primeira versão: isso aumenta tamanho e complexidade nativa. Primeiro comparar o áudio remoto consistente com o fallback nativo iOS. Uma voz neural offline comum para iOS/Android pode ser fase posterior, após confirmar modelo, licença, tamanho e desempenho nos dois sistemas.
- Mudanças exclusivamente no serviço remoto podem atualizar sem reinstalação. Adicionar `@capacitor/ios`, plugin nativo ou bibliotecas/modelos locais exige construir e distribuir um novo pacote iOS; no iOS, a publicação/atualização é feita pelo canal de distribuição do app, não por substituir o binário remotamente.
