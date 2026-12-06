param([ValidateRange(1024,65535)][int]$Port = 8771)
$ErrorActionPreference = 'Stop'
$collectorPath = Join-Path $PSScriptRoot 'monitor.ps1'
$legacyPath = Join-Path $PSScriptRoot 'monitor.cjs'
$quoted = [regex]::Escape($collectorPath)
$fileMatch = '(?i)(?:^|\s)-File\s+(?:"' + $quoted + '"|' + $quoted + '(?=\s|$))'
$portMatch = '(?i)(?:^|\s)-Port\s+' + $Port + '(?=\s|$)'
$processes = Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='node.exe'"
foreach ($process in $processes) {
    $cmd = $process.CommandLine
    if (-not $cmd) { continue }
    $sameCollector = $process.Name -eq 'powershell.exe' -and $cmd -match $fileMatch -and
        ($cmd -match $portMatch -or ($Port -eq 8771 -and $cmd -notmatch '(?i)(?:^|\s)-Port\s'))
    $sameLegacy = $Port -eq 8771 -and $process.Name -eq 'node.exe' -and
        $cmd -match ('(?:^|\s)(?:"' + [regex]::Escape($legacyPath) + '"|' + [regex]::Escape($legacyPath) + ')(?=\s|$)')
    if ($sameCollector -or $sameLegacy) { Stop-Process -Id $process.ProcessId }
}
Write-Host 'APOGEE collector stopped for this directory and port. System readings will hide.'
