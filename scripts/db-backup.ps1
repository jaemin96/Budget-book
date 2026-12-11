<#
.SYNOPSIS
  Back up the Budget Book Postgres DB (public schema) to backups/<target>-<timestamp>.dump

.DESCRIPTION
  - Reads DIRECT_URL (falls back to DATABASE_URL) from apps/bbserver env files
      dev  -> apps/bbserver/.env
      prod -> apps/bbserver/.env.production.local
  - Uses local pg_dump (PATH or C:\Program Files\PostgreSQL\<ver>\bin) when its major
    version is >= 17; otherwise runs pg_dump inside Docker (postgres:17).
  - Format: -Fc (compressed custom), --no-owner --no-privileges, -n public
  - The password is passed via PGPASSWORD, never on the command line.
  - After dumping, checks the file is non-empty and lists the tables in the archive.

.EXAMPLE
  pnpm db:backup              # dev
  pnpm db:backup:prod         # prod
  ./scripts/db-backup.ps1 -Target prod -Engine docker
#>
param(
  [ValidateSet('dev', 'prod')]
  [string]$Target = 'dev',

  [ValidateSet('auto', 'local', 'docker')]
  [string]$Engine = 'auto',

  [string]$DockerImage = 'postgres:17'
)

$ErrorActionPreference = 'Stop'
$MinPgMajor = 17

$repoRoot = Split-Path -Parent $PSScriptRoot
$serverDir = Join-Path $repoRoot 'apps/bbserver'
$envFile = if ($Target -eq 'prod') { Join-Path $serverDir '.env.production.local' } else { Join-Path $serverDir '.env' }
$backupDir = Join-Path $repoRoot 'backups'

function Read-EnvValue([string]$path, [string]$key) {
  if (-not (Test-Path $path)) { return $null }
  foreach ($line in Get-Content -LiteralPath $path) {
    if ($line -match "^\s*$key\s*=\s*(.*)\s*$") {
      return $Matches[1].Trim().Trim('"').Trim("'")
    }
  }
  return $null
}

function Get-PgMajor([string]$exe) {
  $out = & $exe --version 2>$null
  if ($out -match '(\d+)(\.\d+)?') { return [int]$Matches[1] }
  return 0
}

function Find-LocalPgDump {
  $candidates = @()
  $cmd = Get-Command pg_dump -ErrorAction SilentlyContinue
  if ($cmd) { $candidates += $cmd.Source }
  $pgRoot = 'C:\Program Files\PostgreSQL'
  if (Test-Path $pgRoot) {
    $candidates += Get-ChildItem $pgRoot -Directory |
      Sort-Object { [int]($_.Name -replace '\D', '') } -Descending |
      ForEach-Object { Join-Path $_.FullName 'bin\pg_dump.exe' } |
      Where-Object { Test-Path $_ }
  }
  foreach ($exe in $candidates) {
    if ((Get-PgMajor $exe) -ge $MinPgMajor) { return $exe }
  }
  return $null
}

# --- 1. connection info -------------------------------------------------------
$url = Read-EnvValue $envFile 'DIRECT_URL'
$urlKey = 'DIRECT_URL'
if (-not $url) {
  $url = Read-EnvValue $envFile 'DATABASE_URL'
  $urlKey = 'DATABASE_URL'
}
if (-not $url) { throw "No DIRECT_URL / DATABASE_URL in $envFile" }

if ($url -notmatch '^postgres(?:ql)?://(?<user>[^:]+):(?<pass>[^@]*)@(?<host>[^:/?]+)(?::(?<port>\d+))?/(?<db>[^?]+)') {
  throw "Could not parse $urlKey in $envFile"
}
$pgUser = [uri]::UnescapeDataString($Matches.user)
$pgPass = [uri]::UnescapeDataString($Matches.pass)
$pgHost = $Matches.host
$pgPort = if ($Matches.port) { $Matches.port } else { '5432' }
$pgDb = $Matches.db

if ($pgPort -eq '6543') {
  Write-Warning "$urlKey points at the transaction pooler (6543). pg_dump works best on the session pooler / direct port (5432)."
}

# --- 2. output path -----------------------------------------------------------
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$fileName = "$Target-$stamp.dump"
$outFile = Join-Path $backupDir $fileName

# --- 3. choose engine ---------------------------------------------------------
$localPgDump = $null
if ($Engine -ne 'docker') { $localPgDump = Find-LocalPgDump }
if ($Engine -eq 'local' -and -not $localPgDump) {
  throw "No local pg_dump >= $MinPgMajor found. Install PostgreSQL $MinPgMajor+ client tools or use -Engine docker."
}
$useDocker = -not $localPgDump

Write-Host ""
Write-Host "Target : $Target ($envFile -> $urlKey)"
Write-Host "Server : $pgHost`:$pgPort / $pgDb (user $pgUser)"
Write-Host "Output : $outFile"
Write-Host ("Engine : " + $(if ($useDocker) { "docker ($DockerImage)" } else { $localPgDump }))
Write-Host ""

$dumpArgs = @(
  '--host', $pgHost, '--port', $pgPort, '--username', $pgUser, '--dbname', $pgDb,
  '--format=custom', '--no-owner', '--no-privileges', '--schema=public', '--verbose'
)

# --- 4. dump ------------------------------------------------------------------
$started = Get-Date
$env:PGPASSWORD = $pgPass
$env:PGSSLMODE = 'require'
try {
  if ($useDocker) {
    & docker info *> $null
    if ($LASTEXITCODE -ne 0) { throw "Docker is not running. Start Docker Desktop or install PostgreSQL $MinPgMajor+ client tools." }
    & docker run --rm -e PGPASSWORD -e PGSSLMODE -v "${backupDir}:/backups" $DockerImage `
      pg_dump @dumpArgs --file "/backups/$fileName"
  }
  else {
    & $localPgDump @dumpArgs --file $outFile
  }
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed (exit $LASTEXITCODE)" }
}
finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:PGSSLMODE -ErrorAction SilentlyContinue
}

# --- 5. verify ----------------------------------------------------------------
if (-not (Test-Path $outFile)) { throw "Dump file was not created: $outFile" }
$size = (Get-Item $outFile).Length
if ($size -le 0) { throw "Dump file is empty: $outFile" }

$tables = @()
$pgRestore = if ($localPgDump) { Join-Path (Split-Path $localPgDump) 'pg_restore.exe' } else { $null }
if ($pgRestore -and (Test-Path $pgRestore)) {
  $tables = & $pgRestore --list $outFile | Where-Object { $_ -match ' TABLE DATA ' } |
    ForEach-Object { ($_ -split '\s+')[-2] }
}
elseif ($useDocker) {
  $tables = & docker run --rm -v "${backupDir}:/backups" $DockerImage pg_restore --list "/backups/$fileName" |
    Where-Object { $_ -match ' TABLE DATA ' } | ForEach-Object { ($_ -split '\s+')[-2] }
}

$elapsed = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
Write-Host ""
Write-Host "Backup OK" -ForegroundColor Green
Write-Host ("  file   : {0}" -f $outFile)
Write-Host ("  size   : {0:N1} KB" -f ($size / 1KB))
Write-Host ("  tables : {0}" -f (($tables | Sort-Object) -join ', '))
Write-Host ("  time   : {0}s" -f $elapsed)
