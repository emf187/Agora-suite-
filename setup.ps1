# Setup script for Agora Office
$base = "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite\agora-office"

# Create all directories
$dirs = @(
    "src\components\documents",
    "src\components\sheets",
    "src\components\slides",
    "src\components\dashboard",
    "src\apis",
    "src\hooks",
    "src\types",
    "src\utils",
    "src\styles",
    "public"
)

foreach ($dir in $dirs) {
    $fullPath = Join-Path $base $dir
    if (-not (Test-Path $fullPath)) {
        New-Item -ItemType Directory -Path $fullPath | Out-Null
        Write-Host "Created: $fullPath"
    } else {
        Write-Host "Already exists: $fullPath"
    }
}

# Create package.json
$pkgPath = Join-Path $base "package.json"
if (-not (Test-Path $pkgPath)) {
    $pkg = @{
        name = "agora-office"
        version = "0.1.0"
        private = true
        scripts = @{
            "dev" = "vite dev"
            "build" = "vite build"
            "preview" = "vite preview"
        }
        dependencies = @{
            "react" = "^18.2.0"
            "react-dom" = "^18.2.0"
            "react-router-dom" = "^6.8.0"
            "typescript" = "^5.0.0"
            "@tailwindcss/vite" = "^4.0.0"
            "tailwindcss" = "^3.3.0"
            "autosuggest" = "^0.5.0"
        }
        devDependencies = @{
            "@types/react" = "^18.0.0"
            "@types/react-dom" = "^18.0.0"
            "eslint" = "^8.0.0"
            "eslint-plugin-react" = "^7.32.0"
            "vite" = "^4.2.0"
        }
    }
    $pkg | ConvertTo-Json -Depth 10 | Set-Content -Path $pkgPath -Encoding utf8
    Write-Host "Created: $pkgPath"
} else {
    Write-Host "Already exists: $pkgPath"
}

Write-Host "Setup complete!"
