#Requires -Version 5.1
<#
.SYNOPSIS
  Build TabFlow Chrome extension and package a Chrome Web Store zip.

.DESCRIPTION
  1. npm install + tsc in extension/
  2. Generate PNG icons if missing
  3. Copy runtime files to dist/tabflow-store/
  4. Zip to ../dist/tabflow-v{version}.zip

.EXAMPLE
  .\package.ps1
  .\package.ps1 -Version 1.0.1
#>
param(
    [string]$Version = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$ExtDir = Join-Path $Root "extension"
$OutRoot = Join-Path $Root "dist"
$StageDir = Join-Path $OutRoot "tabflow-store"

function Ensure-Icons {
    param(
        [string]$IconsDir,
        [switch]$Force
    )
    if (-not (Test-Path $IconsDir)) {
        New-Item -ItemType Directory -Path $IconsDir | Out-Null
    }

    Add-Type -AssemblyName System.Drawing
    $sizes = @(16, 48, 128)
    foreach ($size in $sizes) {
        $path = Join-Path $IconsDir "icon$size.png"
        if ((Test-Path $path) -and -not $Force) { continue }

        $bmp = New-Object System.Drawing.Bitmap $size, $size
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.Clear([System.Drawing.Color]::FromArgb(255, 15, 23, 42))

        # Rounded-ish teal panel (tab stack motif)
        $accent = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 16, 185, 129))
        $accentDim = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 5, 150, 105))
        $ink = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 15, 23, 42))

        $m = [Math]::Max(1, [int]($size * 0.14))
        $w = $size - 2 * $m
        $h = [Math]::Max(2, [int]($w * 0.28))
        $gap = [Math]::Max(1, [int]($size * 0.06))
        $y0 = $m + [int](($size - 2 * $m - (3 * $h + 2 * $gap)) / 2)
        if ($y0 -lt $m) { $y0 = $m }

        for ($i = 0; $i -lt 3; $i++) {
            $y = $y0 + $i * ($h + $gap)
            $brush = if ($i -eq 2) { $accent } else { $accentDim }
            $rect = New-Object System.Drawing.Rectangle $m, $y, $w, $h
            $g.FillRectangle($brush, $rect)
            # Left “active tab” notch on top bar
            if ($i -eq 0 -and $size -ge 32) {
                $notchW = [Math]::Max(2, [int]($w * 0.35))
                $g.FillRectangle($ink, $m + $notchW, $y, [Math]::Max(1, $w - $notchW), [Math]::Max(1, [int]($h * 0.35)))
            }
        }

        $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
        $g.Dispose()
        $bmp.Dispose()
        $accent.Dispose()
        $accentDim.Dispose()
        $ink.Dispose()
        Write-Host "Generated $path"
    }
}

Push-Location $ExtDir
try {
    if (-not $Version) {
        $manifest = Get-Content "manifest.json" -Raw | ConvertFrom-Json
        $Version = $manifest.version
    }

    if (Get-Command npm -ErrorAction SilentlyContinue) {
        if (-not (Test-Path "node_modules")) {
            Write-Host "Running npm install..."
            npm install
        }
        Write-Host "Running npm run build..."
        npm run build
    } else {
        Write-Warning "npm not found - skipping install/build. Ensure extension/dist/ is up to date."
        if (-not (Test-Path "dist\background.js")) {
            throw "dist/ missing. Install Node.js and run: cd extension; npm install; npm run build"
        }
    }

    Ensure-Icons (Join-Path $ExtDir "icons") -Force

    if (Test-Path $StageDir) {
        Remove-Item $StageDir -Recurse -Force
    }
    New-Item -ItemType Directory -Path $StageDir | Out-Null

    $copyItems = @(
        "manifest.json",
        "popup.html",
        "popup.css",
        "options.html",
        "options.css",
        "icons",
        "dist"
    )
    foreach ($item in $copyItems) {
        Copy-Item -Path (Join-Path $ExtDir $item) -Destination (Join-Path $StageDir $item) -Recurse -Force
    }

    $iconsReadme = Join-Path $StageDir "icons\README.md"
    if (Test-Path $iconsReadme) {
        Remove-Item $iconsReadme -Force
    }

    if ($PSBoundParameters.ContainsKey("Version")) {
        $stageManifest = Join-Path $StageDir "manifest.json"
        $json = Get-Content $stageManifest -Raw | ConvertFrom-Json
        $json.version = $Version
        $json | ConvertTo-Json -Depth 10 | Set-Content $stageManifest -Encoding UTF8
    }

    if (-not (Test-Path $OutRoot)) {
        New-Item -ItemType Directory -Path $OutRoot | Out-Null
    }

    $zipPath = Join-Path $OutRoot "tabflow-v$Version.zip"
    if (Test-Path $zipPath) {
        Remove-Item $zipPath -Force
    }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory($StageDir, $zipPath)

    Write-Host ""
    Write-Host "Package ready: $zipPath" -ForegroundColor Green
    Write-Host "Share the repo on GitHub, or load the extension/ folder unpacked in Chrome."
}
finally {
    Pop-Location
}
