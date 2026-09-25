Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$assetDir = Join-Path $root "assets"
New-Item -ItemType Directory -Force -Path $assetDir | Out-Null

function New-GradientBrush {
  param(
    [System.Drawing.Rectangle] $Bounds,
    [System.Drawing.Color] $Top,
    [System.Drawing.Color] $Bottom
  )

  New-Object System.Drawing.Drawing2D.LinearGradientBrush($Bounds, $Top, $Bottom, 45)
}

function Draw-PeefitBrand {
  param(
    [System.Drawing.Graphics] $Graphics,
    [int] $Size,
    [int] $CenterY,
    [double] $Scale = 1.0
  )

  $fontSize = [int]($Size * 0.18 * $Scale)
  $subFontSize = [int]($Size * 0.035 * $Scale)
  $font = New-Object System.Drawing.Font("Arial", $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $subFont = New-Object System.Drawing.Font("Arial", $subFontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $purple = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 143, 92, 255))
  $muted = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(210, 231, 224, 238))

  $fit = "Fit"
  $ai = "AI"
  $fitSize = $Graphics.MeasureString($fit, $font)
  $aiSize = $Graphics.MeasureString($ai, $font)
  $totalWidth = $fitSize.Width + $aiSize.Width - ($fontSize * 0.06)
  $startX = ($Size - $totalWidth) / 2
  $baselineY = $CenterY - ($fontSize * 0.56)
  $Graphics.DrawString($fit, $font, $white, $startX, $baselineY)
  $Graphics.DrawString($ai, $font, $purple, $startX + $fitSize.Width - ($fontSize * 0.06), $baselineY)

  $tagline = "HEALTH  FITNESS  AI"
  $taglineSize = $Graphics.MeasureString($tagline, $subFont)
  $Graphics.DrawString($tagline, $subFont, $muted, ($Size - $taglineSize.Width) / 2, $CenterY + ($fontSize * 0.42))
}

function Draw-Mark {
  param(
    [System.Drawing.Graphics] $Graphics,
    [int] $Size,
    [int] $CenterY
  )

  $penPurple = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 143, 92, 255), [Math]::Max(8, $Size * 0.022))
  $penBlue = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 71, 214, 255), [Math]::Max(5, $Size * 0.012))
  $penPurple.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $penPurple.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $penBlue.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $penBlue.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

  $radius = [int]($Size * 0.17)
  $x = [int](($Size - ($radius * 2)) / 2)
  $y = [int]($CenterY - ($radius * 1.95))
  $Graphics.DrawArc($penPurple, $x, $y, $radius * 2, $radius * 2, 210, 250)
  $Graphics.DrawArc($penBlue, $x + ($radius * 0.22), $y + ($radius * 0.22), $radius * 1.56, $radius * 1.56, 35, 210)

  $sparkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(245, 255, 255, 255))
  $dot = [int]($Size * 0.035)
  $Graphics.FillEllipse($sparkBrush, ($Size / 2) - ($dot / 2), $y + ($radius * 0.15), $dot, $dot)
}

function Save-Icon {
  param([string] $Path, [int] $Size)

  $bitmap = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $rect = New-Object System.Drawing.Rectangle(0, 0, $Size, $Size)
  $brush = New-GradientBrush $rect ([System.Drawing.Color]::FromArgb(255, 10, 10, 26)) ([System.Drawing.Color]::FromArgb(255, 82, 43, 184))
  $graphics.FillRectangle($brush, $rect)

  $glow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(42, 206, 189, 255))
  $graphics.FillEllipse($glow, -($Size * 0.12), -($Size * 0.04), $Size * 0.8, $Size * 0.8)
  $graphics.FillEllipse($glow, $Size * 0.46, $Size * 0.52, $Size * 0.7, $Size * 0.7)

  Draw-Mark $graphics $Size ([int]($Size * 0.52))
  Draw-PeefitBrand $graphics $Size ([int]($Size * 0.55)) 1.0
  $bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
}

function Save-AdaptiveForeground {
  param([string] $Path)

  $size = 1024
  $bitmap = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.Clear([System.Drawing.Color]::Transparent)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  Draw-Mark $graphics $size ([int]($size * 0.50))
  Draw-PeefitBrand $graphics $size ([int]($size * 0.54)) 0.92
  $bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
}

function Save-Splash {
  param([string] $Path)

  $width = 1242
  $height = 2688
  $bitmap = New-Object System.Drawing.Bitmap($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $rect = New-Object System.Drawing.Rectangle(0, 0, $width, $height)
  $brush = New-GradientBrush $rect ([System.Drawing.Color]::FromArgb(255, 10, 10, 26)) ([System.Drawing.Color]::FromArgb(255, 98, 49, 206))
  $graphics.FillRectangle($brush, $rect)

  $glow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(44, 206, 189, 255))
  $graphics.FillEllipse($glow, -260, 220, 720, 720)
  $graphics.FillEllipse($glow, 720, 1680, 680, 680)

  Draw-Mark $graphics $width ([int]($height * 0.48))
  Draw-PeefitBrand $graphics $width ([int]($height * 0.50)) 1.05
  $bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
}

Save-Icon (Join-Path $assetDir "icon-ios-1024.png") 1024
Save-Icon (Join-Path $assetDir "icon-android-512.png") 512
Save-AdaptiveForeground (Join-Path $assetDir "adaptive-icon-foreground.png")
Save-Icon (Join-Path $assetDir "adaptive-icon-background.png") 1024
Save-Splash (Join-Path $assetDir "splash.png")
