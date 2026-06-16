# Запуск Servio на Windows. Обычно запускается через start.bat (двойной клик).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "=== Servio - автоматический запуск ===" -ForegroundColor Cyan

# 1. Проверяем Docker
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Host "Docker не установлен." -ForegroundColor Red
  Write-Host "Установите Docker Desktop: https://www.docker.com/products/docker-desktop/"
  Write-Host "Затем запустите этот файл снова."
  exit 1
}
try { docker info | Out-Null } catch {
  Write-Host "Docker установлен, но не запущен. Откройте Docker Desktop и подождите, затем повторите." -ForegroundColor Red
  exit 1
}

# 2. Создаём .env с секретами (если ещё нет)
function New-Secret { -join ((1..64) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) }) }

if (-not (Test-Path ".env")) {
  Write-Host "-> Создаю .env и генерирую секреты..."
  Copy-Item ".env.example" ".env"
  $content = Get-Content ".env"
  foreach ($key in @("JWT_ACCESS_SECRET", "COOKIE_SECRET", "TFA_ENC_KEY")) {
    $secret = New-Secret
    $content = $content -replace "^$key=.*", "$key=$secret"
  }
  Set-Content ".env" $content
  Write-Host ".env готов (секреты сгенерированы)." -ForegroundColor Green
} else {
  Write-Host "-> .env уже есть - использую его."
}

# 3. Запуск
Write-Host "-> Собираю и запускаю (первый раз это несколько минут)..."
docker compose up -d --build

Write-Host ""
Write-Host "Готово!" -ForegroundColor Green
Write-Host "   Сайт:  http://localhost:3000"
Write-Host "   API:   http://localhost:4000/api/docs"
Write-Host "   Админ: admin@marketplace.local  /  Admin12345"
Write-Host ""
Write-Host "   Логи:        docker compose logs -f backend"
Write-Host "   Остановить:  docker compose down"
