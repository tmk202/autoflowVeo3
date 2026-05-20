# AutoFlow API - Quick Start

Write-Host "🚀 AutoFlow API Quick Start" -ForegroundColor Cyan
Write-Host ""

# Check if in correct directory
if (-not (Test-Path "package.json")) {
    Write-Host "❌ Error: Please run this script from the api-server directory" -ForegroundColor Red
    Write-Host "   cd api-server" -ForegroundColor Yellow
    Write-Host "   .\start.ps1" -ForegroundColor Yellow
    exit 1
}

# Check if node_modules exists
if (-not (Test-Path "node_modules")) {
    Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Failed to install dependencies" -ForegroundColor Red
        exit 1
    }
    Write-Host "✅ Dependencies installed" -ForegroundColor Green
    Write-Host ""
}

# Start server
Write-Host "🚀 Starting API server..." -ForegroundColor Cyan
Write-Host ""
Write-Host "📝 Important:" -ForegroundColor Yellow
Write-Host "   1. Make sure Chrome extension is installed and enabled" -ForegroundColor White
Write-Host "   2. Reload extension at chrome://extensions/ if needed" -ForegroundColor White
Write-Host "   3. Extension will auto-connect when server starts" -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Gray
Write-Host ""

npm start
