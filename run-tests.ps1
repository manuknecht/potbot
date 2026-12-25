# Builds PotBot and runs tests\tests.js on the built page in an invisible Edge.
# Add -Details to list every single test, -NoBuild to test the last build. The exit code is 0 if all tests passed.

param([switch]$Details, [switch]$NoBuild)

$ErrorActionPreference = 'Stop'
if (-not $NoBuild) { & (Join-Path $PSScriptRoot 'build.ps1') | Out-Null }

$work = Join-Path ([IO.Path]::GetTempPath()) ('PotBotTest_' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $work | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding $false
$page = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'dist\PotBot.html'), $utf8)
$tests = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'tests\tests.js'), $utf8)
$testPage = Join-Path $work 'tests.html'
[IO.File]::WriteAllText($testPage, $page.Replace('</body>', "<script>`n$tests</script>`n</body>"), $utf8)

$edge = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe').'(default)'
$output = Join-Path $work 'output.html'
$arguments = '--headless', '--disable-gpu', '--no-first-run', "--user-data-dir=`"$work\profile`"",
    '--dump-dom', "`"$(([Uri]$testPage).AbsoluteUri)`""
$process = Start-Process $edge $arguments -PassThru -WindowStyle Hidden -RedirectStandardOutput $output `
    -RedirectStandardError (Join-Path $work 'errors.txt')
if (-not $process.WaitForExit(60000)) { $process.Kill(); throw 'Edge did not finish within 60 seconds.' }

# Helper processes of Edge can keep the output file open for a moment after the main
# process has ended. So read it in shared mode and wait until the results are there.
function Read-Shared([string]$path) {
    $stream = New-Object IO.FileStream $path, 'Open', 'Read', 'ReadWrite, Delete'
    $reader = New-Object IO.StreamReader $stream, $utf8
    try { $reader.ReadToEnd() } finally { $reader.Dispose() }
}
$deadline = (Get-Date).AddSeconds(30)
do {
    $match = [regex]::Match((Read-Shared $output), '(?s)<pre id="testResults">(.*?)</pre>')
    if (-not $match.Success) { Start-Sleep -Milliseconds 200 }
} until ($match.Success -or (Get-Date) -gt $deadline)
if (-not $match.Success) { throw "No test results found. See $work" }
$lines = [Net.WebUtility]::HtmlDecode($match.Groups[1].Value) -split "`n"
$lines | Where-Object { $Details -or $_ -notlike 'ok *' }

try { Remove-Item $work -Recurse -Force } catch { Write-Verbose "Could not remove $work yet." }
if ($lines[-1] -notlike '*, 0 failed') { exit 1 }
exit 0
