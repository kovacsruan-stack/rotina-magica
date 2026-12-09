$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

$Python = ".\.venv\Scripts\python.exe"
if (-not (Test-Path $Python)) {
    throw "Ambiente Python ausente em tts-kokoro\.venv. Execute .\setup.ps1 com Python 3.12 para configurar."
}

$env:PYTHONIOENCODING = "utf-8"
Write-Host "Iniciando Kokoro TTS em http://127.0.0.1:8765 ..." -ForegroundColor Cyan
& $Python -m uvicorn app:app --host 127.0.0.1 --port 8765
