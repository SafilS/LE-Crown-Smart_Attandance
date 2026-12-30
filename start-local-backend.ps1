# Starts local MySQL, Express API (:8080), and a public HTTPS tunnel.
# Usage:
#   .\start-local-backend.ps1                    (default: localhost.run via built-in SSH)
#   .\start-local-backend.ps1 -Tunnel cloudflared

param(
  [ValidateSet('localhostrun', 'cloudflared')]
  [string]$Tunnel = 'localhostrun'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host '1/3 Checking MySQL on 127.0.0.1:3306...' -ForegroundColor Cyan
$mysqlUp = $false
try {
  $tcp = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 3306)
  $tcp.Close()
  $mysqlUp = $true
} catch {}

if (-not $mysqlUp) {
  if (Test-Path 'C:\mysql\bin\mysqld.exe') {
    Start-Process -FilePath 'C:\mysql\bin\mysqld.exe' -ArgumentList '--basedir=C:\mysql','--datadir=C:\mysql\data','--port=3306','--bind-address=127.0.0.1' -WindowStyle Minimized
    Start-Sleep -Seconds 3
    Write-Host '    Started local MySQL.' -ForegroundColor Green
  } else {
    Write-Warning 'MySQL is not listening on 127.0.0.1:3306. Please start your MySQL server.'
  }
} else {
  Write-Host '    MySQL is already running.' -ForegroundColor Green
}

Write-Host '2/3 Starting Express API on http://127.0.0.1:8080...' -ForegroundColor Cyan
$apiUp = $false
try {
  Invoke-RestMethod -Uri 'http://127.0.0.1:8080/api/health' -TimeoutSec 2 | Out-Null
  $apiUp = $true
} catch {}

if (-not $apiUp) {
  Start-Process -FilePath 'powershell.exe' -ArgumentList '-NoExit','-Command',"Set-Location '$root\server'; npm run dev"
  Start-Sleep -Seconds 3
  Write-Host '    Started Express API in a new window.' -ForegroundColor Green
} else {
  Write-Host '    Express API is already running.' -ForegroundColor Green
}

Write-Host ''
Write-Host 'Copy the public https:// URL printed below and set it as VITE_API_URL in Vercel,' -ForegroundColor Yellow
Write-Host 'OR open your Vercel app once with ?api=https://YOUR-TUNNEL-URL' -ForegroundColor Yellow
Write-Host ''

if ($Tunnel -eq 'cloudflared') {
  Write-Host '3/3 Starting Cloudflare Quick Tunnel -> http://127.0.0.1:8080...' -ForegroundColor Cyan
  $cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
  if (-not $cf -and (Test-Path 'C:\Program Files (x86)\cloudflared\cloudflared.exe')) {
    $cf = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
  }
  if (-not $cf -and (Test-Path 'C:\Program Files\cloudflared\cloudflared.exe')) {
    $cf = 'C:\Program Files\cloudflared\cloudflared.exe'
  }
  if (-not $cf) {
    throw 'cloudflared not found. Install with: winget install --id Cloudflare.cloudflared -e'
  }
  & $cf tunnel --url http://127.0.0.1:8080
} else {
  Write-Host '3/3 Starting localhost.run SSH HTTPS Tunnel -> http://127.0.0.1:8080...' -ForegroundColor Cyan
  ssh -o StrictHostKeyChecking=no -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -R 80:127.0.0.1:8080 nokey@localhost.run
}
