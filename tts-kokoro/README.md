# Kokoro Neural TTS — Rotina Mágica

Serviço local de síntese de voz neural de alta qualidade para a mascote **Lumi**, com suporte a **Português Brasileiro (pt-BR)** e **Inglês Americano (en-US)**.

---

## 1. Visão Geral da Arquitetura

- **Porta e Interface do Serviço:** `127.0.0.1:8765` (acessível exclusivamente via localhost).
- **Backend Bridge:** O servidor Express do Rotina Mágica (porta `3001`) expõe `POST /api/tts/synthesize`, fazendo proxy seguro para o serviço local em `8765`.
- **Frontend Fallback:** O mascote Lumi utiliza `src/utils/speech.ts`. Quando o Kokoro está ativo, reproduz o áudio neural WAV de 24kHz. Se o serviço estiver offline ou demorar, utiliza fallback automático para a Web Speech API do navegador, sem reprodução duplicada e com cancelamento limpo.
- **Vozes Utilizadas:**
  - **Português (`pt-BR`):** Voz neural feminina `pf_dora` do modelo `hexgrad/Kokoro-82M`.
  - **Inglês (`en-US`):** Voz neural feminina `af_heart` do modelo `hexgrad/Kokoro-82M`.

---

## 2. Requisitos de Instalação

> [!IMPORTANT]
> O PyTorch e o Kokoro **requerem Python 3.12 ou 3.11**. O Python 3.14 não possui compatibilidade com as compilações atuais do PyTorch/Kokoro para Windows.
> Se o seu sistema possuir Python 3.14 instalado como padrão, o script `setup.ps1` detecta automaticamente o Python 3.12 instalado em paralelo via `py -3.12`.

### Instalação no Windows PowerShell

Nesta pasta (`tts-kokoro/`):

```powershell
# 1. Configurar o ambiente virtual Python 3.12 e instalar dependências
.\setup.ps1

# 2. Iniciar o serviço local
.\start.ps1
```

---

## 3. Endpoints da API Local (`http://127.0.0.1:8765`)

### `GET /health`
Verifica a integridade do serviço e os idiomas suportados:
```json
{
  "status": "ok",
  "engine": "kokoro",
  "version": "0.7.16",
  "languages": ["pt-BR", "en-US"],
  "voices": {
    "pt-BR": "pf_dora",
    "en-US": "af_heart"
  }
}
```

### `POST /synthesize`
Sintetiza o texto fornecido em áudio WAV (`audio/wav`, 24.000 Hz, 1 canal, PCM 16-bit):
```json
{
  "text": "Oi! Eu sou a raposinha Lumi! Vamos cumprir as missões de hoje?",
  "lang": "pt-BR"
}
```

---

## 4. Diagnóstico e Testes

Para testar a síntese diretamente pelo terminal:

```powershell
# Teste de integridade:
Invoke-RestMethod -Uri "http://127.0.0.1:8765/health"

# Teste de síntese em português via Express (porta 3001):
Invoke-RestMethod -Uri "http://localhost:3001/api/tts/synthesize" -Method POST -ContentType "application/json" -Body '{"text":"Olá! Teste da voz da Lumi","lang":"pt-BR"}' -OutFile "teste_lumi.wav"
```

---

## 5. Resolução de Problemas

1. **Erro de versão do Python:**
   - Certifique-se de que o Python 3.12 está instalado (ex: `py -0p` deve listar `-V:3.12`).
2. **Download inicial lento:**
   - Na primeira execução, o Kokoro baixa os pesos do modelo (`Kokoro-82M` ~300 MB) e o modelo spaCy para o cache local do Hugging Face. As chamadas subsequentes utilizam o cache local e são muito mais rápidas.
3. **Serviço desligado:**
   - O aplicativo Rotina Mágica continua funcionando normalmente; o mascote Lumi utilizará a síntese padrão do navegador como alternativa transparente.
