<#
.SYNOPSIS
    Inicia o Rotina Mágica e o Kokoro TTS integrados no Windows.
.DESCRIPTION
    Executa o orquestrador npm run dev, inicializando automaticamente o Kokoro TTS (porta 8765)
    e o servidor Express + Vite (porta 3001) em um único processo no terminal.
#>
[CmdletBinding()]
param(
    [switch]$NoTts
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

if ($NoTts) {
    Write-Host "Iniciando Rotina Mágica sem Kokoro TTS (Web Speech API)..." -ForegroundColor Yellow
    npm run dev:web
} else {
    Write-Host "Iniciando Rotina Mágica (porta 3001) + Kokoro TTS (porta 8765)..." -ForegroundColor Cyan
    npm run dev
}
