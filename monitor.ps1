# APOGEE local CPU / RAM collector. Windows PowerShell 5.1+, no extra packages.
# Listens on 127.0.0.1 only. CPU is sampled when the wallpaper asks, so this
# process sleeps while the wallpaper is paused. Keep this file ASCII-only.
param([ValidateRange(1024, 65535)][int]$Port = 8771)
$ErrorActionPreference = 'Stop'
$invariant = [Globalization.CultureInfo]::InvariantCulture
$ascii = [Text.Encoding]::ASCII

# CPU busy-time percentage; Task Manager versions and sampling windows can differ.
function New-TotalCounter([string]$category) {
    try {
        $counter = New-Object System.Diagnostics.PerformanceCounter($category, '% Processor Time', '_Total', $true)
        $null = $counter.NextValue()
        return $counter
    } catch { return $null }
}
$cpuCounter = New-TotalCounter 'Processor Information'
if (-not $cpuCounter) { $cpuCounter = New-TotalCounter 'Processor' }
Add-Type -AssemblyName Microsoft.VisualBasic
$memory = New-Object Microsoft.VisualBasic.Devices.ComputerInfo
$clock = [Diagnostics.Stopwatch]::StartNew()
$sampledAt = $clock.ElapsedMilliseconds
$cpu = $null

function Read-Cpu {
    if (-not $script:cpuCounter) { return }
    # NextValue() averages over the time since the previous call.
    $gap = $script:clock.ElapsedMilliseconds - $script:sampledAt
    if ($gap -lt 900 -and $null -ne $script:cpu) { return }
    try {
        if ($gap -lt 900 -or $gap -gt 10000) {
            # Too short to be meaningful, or it spans a pause: take a fresh half-second window.
            $null = $script:cpuCounter.NextValue()
            Start-Sleep -Milliseconds 500
        }
        $value = [double]$script:cpuCounter.NextValue()
        if ([double]::IsNaN($value) -or [double]::IsInfinity($value)) { $script:cpu = $null }
        else { $script:cpu = [math]::Round([math]::Max(0.0, [math]::Min(100.0, $value)), 1) }
    } catch { $script:cpu = $null }
    $script:sampledAt = $script:clock.ElapsedMilliseconds
}

function Get-MetricsJson {
    Read-Cpu
    $total = [double]$script:memory.TotalPhysicalMemory
    $used = [math]::Max(0.0, [math]::Min($total, $total - [double]$script:memory.AvailablePhysicalMemory))
    $cpuText = if ($null -eq $script:cpu) { 'null' } else { $script:cpu.ToString('0.#', $script:invariant) }
    $memoryText = if ($total -gt 0) { [math]::Round($used / $total * 100, 1).ToString('0.#', $script:invariant) } else { 'null' }
    '{"collector":"apogee-windows","cpuMetric":"processor-time","cpuPercent":' + $cpuText + ',"memoryPercent":' + $memoryText +
        ',"memoryUsedBytes":' + $used.ToString('0', $script:invariant) +
        ',"memoryTotalBytes":' + $total.ToString('0', $script:invariant) +
        ',"timestamp":' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds().ToString($script:invariant) + '}'
}

function Send-Response($stream, [string]$status, [string[]]$headers, [string]$body) {
    $payload = $script:ascii.GetBytes($body)
    $lines = New-Object System.Collections.Generic.List[string]
    $lines.Add("HTTP/1.1 $status")
    $lines.Add('Cache-Control: no-store')
    $lines.Add('X-Content-Type-Options: nosniff')
    $lines.Add('Vary: Origin')
    $lines.Add('Connection: close')
    $lines.Add("Content-Length: $($payload.Length)")
    foreach ($header in $headers) { if ($header) { $lines.Add($header) } }
    $head = $script:ascii.GetBytes(($lines -join "`r`n") + "`r`n`r`n")
    $stream.Write($head, 0, $head.Length)
    if ($payload.Length) { $stream.Write($payload, 0, $payload.Length) }
    $stream.Flush()
}

function Invoke-Request($client) {
    $client.ReceiveTimeout = 2000
    $client.SendTimeout = 2000
    $stream = $client.GetStream()
    $reader = New-Object System.IO.StreamReader($stream, $script:ascii, $false, 4096, $true)
    $request = $reader.ReadLine()
    if (-not $request) { return }
    $fields = @{}
    for ($count = 0; $count -lt 64; $count++) {
        $line = $reader.ReadLine()
        if (-not $line) { break }
        $colon = $line.IndexOf(':')
        if ($colon -gt 0) { $fields[$line.Substring(0, $colon).Trim().ToLowerInvariant()] = $line.Substring($colon + 1).Trim() }
    }
    $parts = $request.Split(' ')
    $method = $parts[0]
    $route = if ($parts.Length -gt 1) { $parts[1].Split('?')[0] } else { '' }
    # Host and Origin checks keep remote pages (DNS rebinding included) away from the readings.
    if (@("127.0.0.1:$Port", "localhost:$Port") -notcontains $fields['host']) { Send-Response $stream '403 Forbidden' @() ''; return }
    $origin = $fields['origin']
    $cors = @()
    if ($origin) {
        if ($origin -ne 'null' -and $origin -ne 'file://' -and $origin -notmatch '^http://(localhost|127\.0\.0\.1)(:\d{1,5})?$') {
            Send-Response $stream '403 Forbidden' @() ''; return
        }
        $cors = @("Access-Control-Allow-Origin: $origin")
    }
    if ($method -eq 'OPTIONS') {
        Send-Response $stream '204 No Content' ($cors + @('Access-Control-Allow-Methods: GET, OPTIONS', 'Access-Control-Allow-Private-Network: true')) ''
    } elseif ($method -ne 'GET') {
        Send-Response $stream '405 Method Not Allowed' ($cors + @('Allow: GET, OPTIONS')) ''
    } elseif ($route -eq '/metrics') {
        Send-Response $stream '200 OK' ($cors + @('Content-Type: application/json; charset=utf-8')) (Get-MetricsJson)
    } else {
        Send-Response $stream '404 Not Found' $cors ''
    }
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.ExclusiveAddressUse = $true
try { $listener.Start() } catch {
    Write-Host "Port $Port is in use. Another APOGEE monitor may already be running: http://127.0.0.1:$Port/metrics"
    exit 2
}
Write-Host "APOGEE monitor: http://127.0.0.1:$Port/metrics  (local CPU / RAM only, Ctrl+C stops)"
try {
    while ($true) {
        $pending = $listener.AcceptTcpClientAsync()
        while (-not $pending.Wait(1000)) { }
        $client = $pending.Result
        try { Invoke-Request $client } catch { } finally { $client.Close() }
    }
} finally { $listener.Stop(); if ($cpuCounter) { $cpuCounter.Dispose() } }
