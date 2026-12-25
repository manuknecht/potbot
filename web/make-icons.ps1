# Creates icon-512.png and icon-192.png from icon.svg.
# Only needed after changing icon.svg.

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$work = Join-Path ([IO.Path]::GetTempPath()) ('PotBotIcon_' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $work | Out-Null

# Edge draws the SVG file.
$edge = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe').'(default)'
$drawn = Join-Path $work 'drawn.png'
$address = ([Uri](Join-Path $PSScriptRoot 'icon.svg')).AbsoluteUri
$arguments = '--headless', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1',
    "--user-data-dir=`"$work\profile`"", '--window-size=512,512', "--screenshot=`"$drawn`"", "`"$address`""
$process = Start-Process $edge $arguments -PassThru -WindowStyle Hidden
[void]$process.WaitForExit(60000)
$deadline = (Get-Date).AddSeconds(15)
while (-not (Test-Path $drawn) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 200 }
Start-Sleep -Milliseconds 500

$image = [Drawing.Image]::FromFile($drawn)
foreach ($size in 512, 192) {
    $icon = New-Object Drawing.Bitmap $size, $size
    $graphics = [Drawing.Graphics]::FromImage($icon)
    $graphics.InterpolationMode = 'HighQualityBicubic'
    $graphics.PixelOffsetMode = 'HighQuality'
    $graphics.DrawImage($image, 0, 0, $size, $size)
    $icon.Save((Join-Path $PSScriptRoot "icon-$size.png"), [Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose()
    $icon.Dispose()
}
$image.Dispose()
try { Remove-Item $work -Recurse -Force } catch { Write-Verbose "Could not remove $work yet." }
