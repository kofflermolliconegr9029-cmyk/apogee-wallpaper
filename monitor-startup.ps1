# Explicit opt-in per-user login startup. Does not require administrator rights.
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$name = 'APOGEE Monitor'
if ($Remove) {
    Remove-ItemProperty -LiteralPath $key -Name $name -ErrorAction SilentlyContinue
    Write-Host 'APOGEE login startup disabled. The current collector is unchanged.'
    exit 0
}
$script = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'start-monitor.ps1')).Path
$command = '"' + $env:SystemRoot + '\System32\conhost.exe" --headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + $script + '"'
if (-not (Test-Path -LiteralPath $key)) { New-Item -Path $key -Force | Out-Null }
New-ItemProperty -LiteralPath $key -Name $name -Value $command -PropertyType String -Force | Out-Null
Write-Host 'APOGEE login startup enabled for this user. Keep this project folder in place.'
