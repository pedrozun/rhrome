# Renders Rhrome's logo (assets/ui/shared/logo.svg) into the application icon:
# assets/icons/rhrome.png (256 px) and assets/icons/rhrome.ico (16–256 px, PNG entries).
# Uses Microsoft Edge in headless mode as the SVG renderer, so no image tools are needed.
#   powershell -ExecutionPolicy Bypass -File scripts/make-icons.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$svg = Join-Path $root 'assets\ui\shared\logo.svg'
$out = Join-Path $root 'assets\icons'
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
    Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge not found' }

$work = Join-Path ([System.IO.Path]::GetTempPath()) ('rhrome-icons-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
$svgUrl = ([System.Uri]$svg).AbsoluteUri

function Get-LogoPng([int]$size) {
    # Headless Edge keeps a minimum viewport width, so the icon is drawn at a fixed size in the
    # top-left corner and the screenshot is cropped to it.
    $html = Join-Path $work "logo-$size.html"
    $png = Join-Path $work "shot-$size.png"
    Set-Content -Path $html -Encoding UTF8 -Value @"
<!doctype html><html><head><style>html,body{margin:0;background:transparent;overflow:hidden}
img{position:absolute;left:0;top:0;width:${size}px;height:${size}px}</style></head>
<body><img src="$svgUrl"></body></html>
"@
    $profileDir = Join-Path $work "edge-$size"
    $edgeArgs = @('--headless', '--disable-gpu', '--no-first-run', "--user-data-dir=$profileDir", '--hide-scrollbars',
        '--force-device-scale-factor=1', '--default-background-color=00000000', '--allow-file-access-from-files',
        '--window-size=600,600', "--screenshot=$png", ([System.Uri]$html).AbsoluteUri)
    Start-Process $edge -ArgumentList $edgeArgs -Wait -WindowStyle Hidden
    Add-Type -AssemblyName System.Drawing
    $full = [System.Drawing.Bitmap]::FromFile($png)
    $crop = $full.Clone((New-Object System.Drawing.Rectangle 0, 0, $size, $size), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $ms = New-Object System.IO.MemoryStream
    $crop.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $full.Dispose(); $crop.Dispose()
    return , $ms.ToArray()
}

$sizes = 16, 20, 24, 32, 40, 48, 64, 96, 128, 256
$images = @{}
foreach ($z in $sizes) { $images[$z] = Get-LogoPng $z }
[System.IO.File]::WriteAllBytes((Join-Path $out 'rhrome.png'), $images[256])

# ICO: ICONDIR, one ICONDIRENTRY per size, then the PNG data.
$ms = New-Object System.IO.MemoryStream
$w = New-Object System.IO.BinaryWriter $ms
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
foreach ($z in $sizes) {
    $b = if ($z -ge 256) { 0 } else { $z }
    $w.Write([byte]$b); $w.Write([byte]$b); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([UInt16]1); $w.Write([UInt16]32)
    $w.Write([UInt32]$images[$z].Length); $w.Write([UInt32]$offset)
    $offset += $images[$z].Length
}
foreach ($z in $sizes) { $w.Write($images[$z]) }
$w.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $out 'rhrome.ico'), $ms.ToArray())
Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
"wrote rhrome.png and rhrome.ico ($($sizes.Count) sizes)"
