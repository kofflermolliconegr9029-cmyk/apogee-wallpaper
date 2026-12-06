# Starts the Windows collector without keeping a console open. No Node required.
param([ValidateRange(1024,65535)][int]$Port = 8771)
$ErrorActionPreference = 'Stop'
$monitorPath = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'monitor.ps1')).Path
function Read-Monitor {
    try { Invoke-RestMethod -Uri "http://127.0.0.1:$Port/metrics" -TimeoutSec 2 } catch { $null }
}
$existing = Read-Monitor
if ($existing) {
    if ($existing.collector -eq 'apogee-windows') { Write-Host 'APOGEE collector is already running.'; exit 0 }
    throw "Port $Port is occupied. Stop the old collector before starting this one."
}
$arguments = '--headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + $monitorPath + '" -Port ' + $Port
Start-Process -FilePath "$env:SystemRoot\System32\conhost.exe" -ArgumentList $arguments -WindowStyle Hidden
for ($attempt = 0; $attempt -lt 8; $attempt++) {
    Start-Sleep -Milliseconds 500
    $result = Read-Monitor
    if ($result -and $result.collector -eq 'apogee-windows') { Write-Host "APOGEE collector running on 127.0.0.1:$Port."; exit 0 }
}
throw 'Collector did not start. Run monitor.ps1 in PowerShell to inspect the error.'
