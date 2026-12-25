# Tests the web app in docs (run build.ps1 first): Can it be installed? Does it work offline?
# Serves the folder locally, opens it in an invisible Edge, then stops the server and reloads.
# Needs Python for the local web server.

$ErrorActionPreference = 'Stop'
$port = 8765
$debugPort = 9333
$folder = Join-Path (Split-Path $PSScriptRoot) 'docs'
$work = Join-Path ([IO.Path]::GetTempPath()) ('PotBotWeb_' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $work | Out-Null
$edgePath = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe').'(default)'
$none = [Threading.CancellationToken]::None
$script:failures = 0
$script:lastId = 0

function Test-Result([string]$name, [bool]$passed, $details) {
    if ($passed) { "ok   $name" } else { $script:failures++; "FAIL $name $details" }
}

# Sends a command to Edge (Chrome DevTools Protocol) and returns its result.
function Invoke-Edge([string]$method, [hashtable]$parameters = @{}) {
    $script:lastId++
    $json = @{ id = $script:lastId; method = $method; params = $parameters } | ConvertTo-Json -Depth 5 -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($json)
    $socket.SendAsync((New-Object ArraySegment[byte] (, $bytes)), 'Text', $true, $none).GetAwaiter().GetResult() | Out-Null
    while ($true) {
        $message = New-Object IO.MemoryStream
        do {
            $buffer = New-Object byte[] 65536
            $receive = $socket.ReceiveAsync((New-Object ArraySegment[byte] (, $buffer)), $none)
            if (-not $receive.Wait(20000)) { throw "Edge did not answer $method." }
            $message.Write($buffer, 0, $receive.Result.Count)
        } until ($receive.Result.EndOfMessage)
        $answer = [Text.Encoding]::UTF8.GetString($message.ToArray()) | ConvertFrom-Json
        if ($answer.id -eq $script:lastId) { return $answer.result }
    }
}

function Get-PageValue([string]$expression) {
    (Invoke-Edge 'Runtime.evaluate' @{ expression = $expression; awaitPromise = $true; returnByValue = $true }).result.value
}

$server = $null
$edge = $null
try {
    $server = Start-Process python "`"$PSScriptRoot\serve.py`" `"$folder`" $port" -PassThru -WindowStyle Hidden
    Start-Sleep 2
    $edge = Start-Process $edgePath ('--headless --disable-gpu --no-first-run ' +
        "--remote-debugging-port=$debugPort --user-data-dir=`"$work\profile`" http://localhost:$port/") -PassThru -WindowStyle Hidden
    $target = $null
    $deadline = (Get-Date).AddSeconds(20)
    while (-not $target -and (Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 500
        try {
            $target = (Invoke-RestMethod "http://127.0.0.1:$debugPort/json/list") |
                Where-Object { $_.type -eq 'page' -and $_.url -like "http://localhost:$port/*" } | Select-Object -First 1
        } catch { Write-Verbose 'Edge is not ready yet.' }
    }
    if (-not $target) { throw 'Edge did not open the page.' }
    $socket = New-Object Net.WebSockets.ClientWebSocket
    $socket.ConnectAsync([Uri]$target.webSocketDebuggerUrl, $none).GetAwaiter().GetResult() | Out-Null

    $volume = 'document.getElementById("volumeBrim").textContent'
    $value = Get-PageValue $volume
    Test-Result 'page works online' ($value -eq '3,35') $value
    $ready = Get-PageValue 'Promise.race([navigator.serviceWorker.ready.then(() => "ready"), new Promise((r) => setTimeout(() => r("timeout"), 10000))])'
    Test-Result 'offline support is installed' ($ready -eq 'ready') $ready
    $installErrors = @((Invoke-Edge 'Page.getInstallabilityErrors').installabilityErrors)
    # An invisible Edge may count as private browsing, which never allows installing.
    $installErrors = @($installErrors | Where-Object { $_ -and $_.errorId -ne 'in-incognito' })
    Test-Result 'app can be installed' ($installErrors.Count -eq 0) ($installErrors.errorId -join ', ')
    $manifest = Invoke-Edge 'Page.getAppManifest'
    Test-Result 'manifest is valid' ($manifest.data -and @($manifest.errors | Where-Object { $_ }).Count -eq 0) ($manifest.errors | ConvertTo-Json -Compress)

    Stop-Process -Id $server.Id -Force
    $server.WaitForExit()
    $reachable = $true
    try { Invoke-WebRequest "http://localhost:$port/" -UseBasicParsing -TimeoutSec 3 | Out-Null } catch { $reachable = $false }
    Test-Result 'server is really off' (-not $reachable) ''
    [void](Get-PageValue 'window.beforeReload = true')
    Invoke-Edge 'Page.reload' @{ ignoreCache = $false } | Out-Null
    Start-Sleep 3
    $value = Get-PageValue "window.beforeReload ? 'not reloaded' : $volume"
    Test-Result 'page works offline' ($value -eq '3,35') $value
    $icon = Get-PageValue 'fetch("icon-512.png").then((r) => r.status, () => "failed")'
    Test-Result 'icon is stored offline' ($icon -eq 200) $icon
} finally {
    if ($edge -and -not $edge.HasExited) { Stop-Process -Id $edge.Id -Force }
    if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force }
    Start-Sleep 1
    try { Remove-Item $work -Recurse -Force } catch { Write-Verbose "Could not remove $work yet." }
}
"RESULT: $script:failures failed"
exit [int]($script:failures -gt 0)
