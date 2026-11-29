<#
.SYNOPSIS
    Starts BrewForge (Litestar Backend + React/Vite Frontend) with a single command.
    Cleanly stops both processes when pressing Ctrl+C.
#>
param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 5173,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$Uvicorn = Join-Path $BackendDir ".venv\Scripts\uvicorn.exe"

if (-not (Test-Path $Uvicorn)) {
    Write-Host "Backend .venv missing - setting up environment..." -ForegroundColor Yellow
    python -m venv (Join-Path $BackendDir ".venv")
    & (Join-Path $BackendDir ".venv\Scripts\pip.exe") install -e "$BackendDir[dev]"
}

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "Frontend node_modules missing - installing packages..." -ForegroundColor Yellow
    npm --prefix $FrontendDir install
}

Write-Host ""
Write-Host "=== Starting BrewForge ===" -ForegroundColor Yellow
Write-Host "  Backend API : http://127.0.0.1:$BackendPort"
Write-Host "  Swagger UI  : http://127.0.0.1:$BackendPort/schema/swagger"
Write-Host "  Web Client  : http://localhost:$FrontendPort"
Write-Host "  Stop with   : Ctrl + C"
Write-Host ""

$backendProc = Start-Process `
    -FilePath $Uvicorn `
    -ArgumentList "brewforge.main:app", "--reload", "--host", "127.0.0.1", "--port", "$BackendPort" `
    -WorkingDirectory $BackendDir `
    -NoNewWindow `
    -PassThru

$frontendProc = Start-Process `
    -FilePath "cmd.exe" `
    -ArgumentList "/c", "npm run dev -- --port $FrontendPort" `
    -WorkingDirectory $FrontendDir `
    -NoNewWindow `
    -PassThru

try {
    # Wait briefly until servers are reachable
    Start-Sleep -Seconds 2
    if (-not $NoBrowser) {
        Start-Process "http://localhost:$FrontendPort"
    }

    while (-not $backendProc.HasExited -and -not $frontendProc.HasExited) {
        Start-Sleep -Milliseconds 500
    }
}
finally {
    Write-Host "`nStopping BrewForge services..." -ForegroundColor Yellow
    if ($backendProc -and -not $backendProc.HasExited) {
        taskkill /PID $backendProc.Id /T /F 2>$null | Out-Null
    }
    if ($frontendProc -and -not $frontendProc.HasExited) {
        taskkill /PID $frontendProc.Id /T /F 2>$null | Out-Null
    }
    Write-Host "All services stopped cleanly." -ForegroundColor Green
}
