# Uso académico: asigna ADMINISTRADOR a una cuenta existente en biblioteca_db.
param([Parameter(Mandatory = $true)][string]$Username)

$ErrorActionPreference = 'Stop'
if ($Username -notmatch '^[a-zA-Z0-9._-]{4,30}$') {
  throw 'Username inválido.'
}

$raiz = Split-Path -Parent $PSScriptRoot
Push-Location $raiz
try {
  $sql = @"
INSERT INTO usuario_rol (id_usuario, id_rol)
SELECT u.id_usuario, r.id_rol
FROM usuario u
CROSS JOIN rol r
WHERE u.username = '$Username'
  AND r.nombre = 'ADMINISTRADOR'
ON CONFLICT (id_usuario, id_rol) DO NOTHING;
"@

  docker compose exec postgres psql `
    -U biblioteca -d biblioteca_db -v ON_ERROR_STOP=1 -c $sql
  if ($LASTEXITCODE -ne 0) { throw 'Falló la asignación del rol.' }

  Write-Host 'Rol ADMINISTRADOR asignado o ya existente.' -ForegroundColor Green
  Write-Host 'Vuelva a iniciar sesión y pruebe las rutas administrativas.'
} finally {
  Pop-Location
}
