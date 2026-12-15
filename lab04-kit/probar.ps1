# Ejecuta SOLO las pruebas en la base exclusiva de integración.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot

$env:DB_TEST_HOST = '127.0.0.1'
$env:DB_TEST_PORT = '5435'
$env:DB_TEST_USERNAME = 'biblioteca_test'
$env:DB_TEST_NAME = 'biblioteca_test_db'

if (-not $env:DB_TEST_PASSWORD) {
  $linea = Get-Content (Join-Path $raiz '.env') |
    Where-Object { $_ -like 'DB_TEST_PASSWORD=*' } |
    Select-Object -First 1
  if ($linea) {
    $env:DB_TEST_PASSWORD = $linea -replace '^DB_TEST_PASSWORD=', ''
  }
}

if (-not $env:DB_TEST_PASSWORD) {
  throw 'Falta DB_TEST_PASSWORD para la base exclusiva de pruebas.'
}

Push-Location (Join-Path $raiz 'backend')
try {
  npm test -- codigo.service.spec.ts --runInBand
  if ($LASTEXITCODE -ne 0) { throw 'Fallaron las pruebas unitarias OTP.' }

  npm run test:e2e:lab04
  if ($LASTEXITCODE -ne 0) { throw 'Fallaron las pruebas HTTP o de integración.' }

  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación.' }

  Write-Host 'Pruebas OTP, integración HTTP y build finalizados.' -ForegroundColor Green
} finally {
  Pop-Location
  foreach ($nombre in @(
    'DB_TEST_HOST',
    'DB_TEST_PORT',
    'DB_TEST_USERNAME',
    'DB_TEST_NAME',
    'DB_TEST_PASSWORD'
  )) {
    Remove-Item "Env:\$nombre" -ErrorAction SilentlyContinue
  }
}
