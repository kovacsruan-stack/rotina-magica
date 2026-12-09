$ErrorActionPreference = 'Stop'
$base = 'https://rotina-magica-api.onrender.com'
$health = Invoke-RestMethod -Uri "$base/api/health" -TimeoutSec 20
Write-Output "HEALTH=$($health.status); ENV=$($health.environment)"
$body = @{ text = 'Oi! Eu sou a Lumi. Vamos completar sua rotina de hoje?'; lang = 'pt-BR' } | ConvertTo-Json -Compress
$watch = [System.Diagnostics.Stopwatch]::StartNew()
try {
  $response = Invoke-WebRequest -Uri "$base/api/tts/synthesize" -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 45 -UseBasicParsing
  $watch.Stop()
  $type = $response.Headers['Content-Type']
  Write-Output "TTS_STATUS=$($response.StatusCode); CONTENT_TYPE=$type; BYTES=$($response.RawContentLength); LATENCY_MS=$($watch.ElapsedMilliseconds)"
  if ($type -notlike 'audio/*' -or $response.RawContentLength -lt 1000) { throw 'Resposta de áudio não parece válida.' }
  Write-Output 'RESULT=PASS'
} catch {
  $watch.Stop()
  $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 'N/A' }
  Write-Output "TTS_STATUS=$status; LATENCY_MS=$($watch.ElapsedMilliseconds); ERROR=$($_.Exception.Message)"
  Write-Output 'RESULT=FAIL'
  exit 1
}
