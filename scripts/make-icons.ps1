# Draws Rhrome's logo (the same shape as assets/ui/shared/logo.svg) into the application icon:
# assets/icons/rhrome.png (256 px) and assets/icons/rhrome.ico (16–256 px, PNG entries).
#   powershell -ExecutionPolicy Bypass -File scripts/make-icons.ps1
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'assets\icons'

function New-LogoPng([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $s = $size / 64.0
    $from = New-Object System.Drawing.PointF ([single](0.15 * $size)), ([single](0.10 * $size))
    $to = New-Object System.Drawing.PointF ([single](0.85 * $size)), ([single](0.95 * $size))
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $from, $to, ([System.Drawing.ColorTranslator]::FromHtml('#ff8a4c')), ([System.Drawing.ColorTranslator]::FromHtml('#b8390c'))
    $g.FillEllipse($brush, [single](2.5 * $s), [single](2.5 * $s), [single](59 * $s), [single](59 * $s))
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), ([single](6 * $s))
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $p.AddLine([single](23 * $s), [single](46.5 * $s), [single](23 * $s), [single](17.5 * $s))
    $p.AddLine([single](23 * $s), [single](17.5 * $s), [single](32.5 * $s), [single](17.5 * $s))
    $p.AddArc([single](24.25 * $s), [single](17.5 * $s), [single](16.5 * $s), [single](16.5 * $s), -90, 180)
    $p.AddLine([single](32.5 * $s), [single](34 * $s), [single](23 * $s), [single](34 * $s))
    $g.DrawPath($pen, $p)
    $g.DrawLine($pen, [single](31.5 * $s), [single](34 * $s), [single](40 * $s), [single](46.5 * $s))
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose(); $pen.Dispose(); $brush.Dispose(); $p.Dispose()
    return , $ms.ToArray()
}

$sizes = 16, 20, 24, 32, 40, 48, 64, 96, 128, 256
$images = @{}
foreach ($z in $sizes) { $images[$z] = New-LogoPng $z }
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
"wrote rhrome.png and rhrome.ico ($($sizes.Count) sizes)"
