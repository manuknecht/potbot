# Builds dist\PotBot.html (single file), dist\PotBot.exe (launcher with the page embedded)
# and docs (installable web app, published by GitHub Pages).
# Needs only what Windows already contains.

$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'src'
$dist = Join-Path $PSScriptRoot 'dist'
$utf8 = New-Object System.Text.UTF8Encoding $false
New-Item -ItemType Directory -Force $dist | Out-Null

function Read-Source([string]$name) {
    [IO.File]::ReadAllText((Join-Path $source $name), $utf8)
}

# Put the style sheet and the scripts directly into the page.
$page = Read-Source 'index.html'
foreach ($match in [regex]::Matches($page, '<link rel="stylesheet" href="([^"]+)">')) {
    $page = $page.Replace($match.Value, "<style>`n" + (Read-Source $match.Groups[1].Value) + '</style>')
}
foreach ($match in [regex]::Matches($page, '<script src="([^"]+)"></script>')) {
    $page = $page.Replace($match.Value, "<script>`n" + (Read-Source $match.Groups[1].Value) + '</script>')
}
$html = Join-Path $dist 'PotBot.html'
[IO.File]::WriteAllText($html, $page, $utf8)

# Web app: the same page plus icon, manifest and offline support.
$web = Join-Path $PSScriptRoot 'web'
$webDist = Join-Path $PSScriptRoot 'docs'
New-Item -ItemType Directory -Force $webDist | Out-Null
$head = [IO.File]::ReadAllText((Join-Path $web 'head.html'), $utf8)
[IO.File]::WriteAllText((Join-Path $webDist 'index.html'), $page.Replace('</head>', $head + '</head>'), $utf8)
Copy-Item (Join-Path $web 'manifest.webmanifest'), (Join-Path $web 'icon-192.png'), (Join-Path $web 'icon-512.png') $webDist
$worker = [IO.File]::ReadAllText((Join-Path $web 'sw.js'), $utf8)
# The version changes whenever one of the files changes.
$hashes = 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png' |
    ForEach-Object { (Get-FileHash (Join-Path $webDist $_)).Hash.Substring(0, 6).ToLower() }
[IO.File]::WriteAllText((Join-Path $webDist 'sw.js'), $worker.Replace('__VERSION__', ($hashes -join '')), $utf8)

# Compile the launcher with the C# compiler of the .NET Framework.
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$exe = Join-Path $dist 'PotBot.exe'
& $compiler /nologo /target:winexe /optimize "/out:$exe" "/resource:$html,PotBot.html" `
    /reference:System.Windows.Forms.dll (Join-Path $PSScriptRoot 'launcher\PotBot.cs')
if ($LASTEXITCODE -ne 0) { throw 'Compiling PotBot.exe failed.' }

Get-Item $html, $exe | Select-Object Name, Length
