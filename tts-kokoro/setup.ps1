$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

Write-Host "Verificando instalação do Python 3.12..." -ForegroundColor Cyan
$versionOutput = (& py -0p 2>&1 | Out-String)
if ($versionOutput -match "-V:3\.12") {
    $version = "3.12"
} elseif ($versionOutput -match "-V:3\.11") {
    $version = "3.11"
} else {
    throw "O Kokoro requer Python 3.12 (ou 3.11). O Python 3.14 não é compatível com PyTorch/Kokoro. Instale Python 3.12 em paralelo e tente novamente."
}

if (-not (Test-Path ".\.venv\Scripts\python.exe")) {
    Write-Host "Criando ambiente virtual com Python $version..." -ForegroundColor Yellow
    & py "-$version" -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw "Não foi possível criar o ambiente virtual .venv." }
}

Write-Host "Atualizando pip..." -ForegroundColor Yellow
& .\.venv\Scripts\python.exe -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) { throw "Falha ao atualizar o pip." }

Write-Host "Instalando dependências do Kokoro TTS..." -ForegroundColor Yellow
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw "Falha ao instalar dependências do requirements.txt." }

Write-Host "Setup concluído com sucesso! Inicie o serviço com .\start.ps1" -ForegroundColor Green
