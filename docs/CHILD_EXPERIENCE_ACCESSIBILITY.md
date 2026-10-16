# Experiência infantil, responsividade e acessibilidade

## Implementado no branch atual

- A experiência infantil agora mostra a personagem Lumi (mascote 2D SVG já existente) em um bloco visível e amigável, sem substituir o mascote escolhido para o perfil.
- Cada missão tem um botão separado para ouvir o título, a descrição e a recompensa usando Speech Synthesis do navegador. A voz usa PT-BR ou EN conforme o idioma selecionado e velocidade um pouco menor por padrão; a criança pode iniciar/parar a leitura.
- O botão de concluir foi simplificado para evitar que títulos longos deixem a ação principal quebrada em múltiplas linhas. O nome da missão permanece no cartão e no rótulo acessível.
- Perfis infantis aceitam foto opcional. O responsável pode escolher uma imagem JPG/PNG/WebP, que é redimensionada no navegador (até 360 px de dimensão máxima) e convertida para JPEG antes de ser enviada. É possível remover a foto e voltar ao mascote 2D.
- O backend valida o formato data URL e limita o payload da foto a aproximadamente 130 KB. SVG, URL externa e payloads acima do limite são rejeitados.
- A estrutura de perfil e os esquemas PostgreSQL de referência incluem o campo opcional para foto.
- O painel dos responsáveis ganhou um banner responsivo escuro com status do plano e ações para gerenciar assinatura ou abrir o modo criança. Em tablets, o menu administrativo usa uma grade adaptável em vez de abas cortadas; o menu infantil mantém as abas principais até o breakpoint desktop.
- A página inicial mostra o formulário de entrada primeiro em celular/tablet e usa a composição em duas colunas apenas em telas largas. O seletor de idioma foi encurtado para PT/EN para evitar overflow em telas pequenas.
- Os principais rótulos do modo criança passaram a seguir a preferência PT-BR/EN.
- Os controles de formulário e ações de perfil têm alvos de toque ampliados e respeitam preferências de movimento reduzido.

## Recomendações de produto e segurança

1. **Consentimento e privacidade:** instruir que a foto deve ser fornecida pelo responsável legal, com autorização para seu uso. Manter sempre a opção de não cadastrar foto. Para escala, preferir armazenamento privado de objetos com URL assinada e política de retenção em vez de manter Base64 dentro dos registros.
2. **Modo pré-leitor:** manter botões de áudio com ícone e texto, rótulos acessíveis, leitura lenta e controles de parar. A leitura depende da voz instalada no navegador/dispositivo; testar Chrome, Edge, Safari e Android/iOS em uso real.
3. **Navegação previsível:** no celular, priorizar um fluxo em coluna, uma ação principal por cartão e áreas de toque mínimas de 44 px. No tablet, permitir duas colunas somente quando houver espaço e nunca exigir rolagem horizontal da página inteira.
4. **Mascote com propósito:** Lumi deve orientar a tarefa, celebrar metas e dar feedback breve, mas não deve interromper a leitura de tela, tocar áudio automaticamente ou usar animação incessante.
5. **Privacidade por design:** não pedir nome completo ou foto como requisito, não expor idade/data de nascimento na tela infantil por padrão e permitir remover a foto sem perder o mascote selecionado.
6. **Teste com famílias:** validar com crianças que ainda não leem e responsáveis; confirmar se compreendem concluir, aguardando aprovação, saldo e resgatar recompensas sem ajuda.

## Validações pendentes

- Executar npm test, lint e build no HEAD atual.
- Testar larguras 320, 360, 390, 430, 768, 820, 1024, 1280 e 1440 px em navegadores reais.
- Conferir leitor de tela, foco, contraste, preferências de movimento reduzido e zoom do navegador.
- Testar fotos com formatos inválidos, arquivos grandes, remoção, exportação LGPD e exclusão da conta.
- Confirmar se o navegador tem voz PT-BR/EN instalada e apresentar feedback acessível quando a síntese de voz não estiver disponível.
