<#
.SYNOPSIS
  Restore a backups/*.dump (made by db-backup.ps1) into a Budget Book Postgres DB.

.DESCRIPTION
  - Target connection: <UrlKey> (default DIRECT_URL) read from an env file
      dev  -> apps/bbserver/.env
      prod -> apps/bbserver/.env.production.local
      or any file/key via -EnvFile / -UrlKey (e.g. .env.local SEOUL_DIRECT_URL)
  - Default mode is data-only: the schema must already exist (prisma migrate deploy,
    or a previous -WithSchema run). Table data is restored in FK order
    (User -> Account -> Transaction -> _prisma_migrations -> others) followed by
    the sequence values, all in ONE transaction: on any error nothing is written.
  - -WithSchema restores schema + data (for an empty DB).
  - Uses local pg_restore >= 17 or falls back to Docker (postgres:17).
  - Asks you to type the target host's project ref before writing (skip with -Force).
  - The password is passed via PGPASSWORD and never printed.

.EXAMPLE
  pnpm db:restore -- -DryRun                                   # latest dump -> dev, show plan only
  pnpm db:restore -- -Dump ../../backups/prod-20261204-110656.dump
  ./scripts/db-restore.ps1 -EnvFile apps/bbserver/.env.local -UrlKey SEOUL_DIRECT_URL
#>
param(
  [string]$Dump,

  [ValidateSet('dev', 'prod')]
  [string]$Target = 'dev',

  [string]$EnvFile,
  [string]$UrlKey = 'DIRECT_URL',

  [switch]$WithSchema,
  [switch]$DryRun,
  [switch]$Force,

  [ValidateSet('auto', 'local', 'docker')]
  [string]$Engine = 'auto',
  [string]$DockerImage = 'postgres:17'
)

$ErrorActionPreference = 'Stop'
$MinPgMajor = 17
$FkOrder = @('User', 'Account', 'Transaction', '_prisma_migrations')

$repoRoot = Split-Path -Parent $PSScriptRoot
$serverDir = Join-Path $repoRoot 'apps/bbserver'
$backupDir = Join-Path $repoRoot 'backups'
if (-not $EnvFile) {
  $EnvFile = if ($Target -eq 'prod') { Join-Path $serverDir '.env.production.local' } else { Join-Path $serverDir '.env' }
}
elseif (-not [System.IO.Path]::IsPathRooted($EnvFile)) {
  $EnvFile = Join-Path $repoRoot $EnvFile
}

function Read-EnvValue([string]$path, [string]$key) {
  if (-not (Test-Path $path)) { return $null }
  foreach ($line in Get-Content -LiteralPath $path) {
    if ($line -match "^\s*$key\s*=\s*(.*)\s*$") {
      return $Matches[1].Trim().Trim('"').Trim("'").Trim([char]0xFEFF)
    }
  }
  return $null
}

function Get-PgMajor([string]$exe) {
  $out = & $exe --version 2>$null
  if ($out -match '(\d+)(\.\d+)?') { return [int]$Matches[1] }
  return 0
}

function Find-LocalPgRestore {
  $candidates = @()
  $cmd = Get-Command pg_restore -ErrorAction SilentlyContinue
  if ($cmd) { $candidates += $cmd.Source }
  $pgRoot = 'C:\Program Files\PostgreSQL'
  if (Test-Path $pgRoot) {
    $candidates += Get-ChildItem $pgRoot -Directory |
      Sort-Object { [int]($_.Name -replace '\D', '') } -Descending |
      ForEach-Object { Join-Path $_.FullName 'bin\pg_restore.exe' } |
      Where-Object { Test-Path $_ }
  }
  foreach ($exe in $candidates) {
    if ((Get-PgMajor $exe) -ge $MinPgMajor) { return $exe }
  }
  return $null
}

# Parses postgres://user:pass@host:port/db?... ; splits on the LAST '@' so an
# unencoded '@' in the password still works.
function ConvertFrom-PgUrl([string]$url) {
  $scheme = [regex]::Match($url, '^postgres(?:ql)?://')
  $at = $url.LastIndexOf('@')
  if (-not $scheme.Success -or $at -le $scheme.Length) { return $null }
  $creds = $url.Substring($scheme.Length, $at - $scheme.Length)
  $colon = $creds.IndexOf(':')
  $hm = [regex]::Match($url.Substring($at + 1), '^(?<host>[^:/?]+)(?::(?<port>\d+))?/(?<db>[^?]+)')
  if ($colon -lt 1 -or -not $hm.Success) { return $null }
  $rawPass = $creds.Substring($colon + 1)
  if ($rawPass -match '^\[.*\]$') { throw 'Password is still a [PLACEHOLDER] - put the real password (no brackets).' }
  [pscustomobject]@{
    User = [uri]::UnescapeDataString($creds.Substring(0, $colon))
    Pass = [uri]::UnescapeDataString($rawPass)
    Host = $hm.Groups['host'].Value
    Port = if ($hm.Groups['port'].Success) { $hm.Groups['port'].Value } else { '5432' }
    Db   = $hm.Groups['db'].Value
  }
}

# --- 1. dump file -------------------------------------------------------------
if (-not $Dump) {
  $latest = Get-ChildItem $backupDir -Filter '*.dump' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $latest) { throw "No -Dump given and no *.dump in $backupDir" }
  $Dump = $latest.FullName
}
$Dump = (Resolve-Path -LiteralPath $Dump).Path

# --- 2. connection info -------------------------------------------------------
$url = Read-EnvValue $EnvFile $UrlKey
if (-not $url) { throw "No $UrlKey in $EnvFile" }
$conn = ConvertFrom-PgUrl $url
if (-not $conn) { throw "Could not parse $UrlKey in $EnvFile (expected postgresql://user:pass@host:port/db)" }
if ($conn.Port -eq '6543') {
  Write-Warning "$UrlKey points at the transaction pooler (6543). Use the session pooler / direct port (5432)."
}
# Supabase pooler user is postgres.<project-ref>; direct host is db.<project-ref>.supabase.co
$projectRef = if ($conn.User -match '^postgres\.(.+)$') { $Matches[1] }
elseif ($conn.Host -match '^db\.([^.]+)\.') { $Matches[1] }
else { $conn.Host }

# --- 3. engine ----------------------------------------------------------------
$localPgRestore = $null
if ($Engine -ne 'docker') { $localPgRestore = Find-LocalPgRestore }
if ($Engine -eq 'local' -and -not $localPgRestore) {
  throw "No local pg_restore >= $MinPgMajor found. Install PostgreSQL $MinPgMajor+ client tools or use -Engine docker."
}
$useDocker = -not $localPgRestore
$dumpDir = Split-Path -Parent $Dump
$dumpName = Split-Path -Leaf $Dump

function Invoke-PgRestore([string[]]$pgArgs) {
  if ($useDocker) {
    & docker run --rm -e PGPASSWORD -e PGSSLMODE -v "${dumpDir}:/work" $DockerImage pg_restore @pgArgs
  }
  else { & $localPgRestore @pgArgs }
}
function Resolve-InEngine([string]$path) {
  if ($useDocker) { return '/work/' + (Split-Path -Leaf $path) } else { return $path }
}

if ($useDocker) {
  & docker info *> $null
  if ($LASTEXITCODE -ne 0) { throw "Docker is not running. Start Docker Desktop or install PostgreSQL $MinPgMajor+ client tools." }
}

# --- 4. restore list (FK order) -----------------------------------------------
$all = Invoke-PgRestore @('--list', (Resolve-InEngine $Dump))
if ($LASTEXITCODE -ne 0) { throw "pg_restore --list failed (exit $LASTEXITCODE)" }
$isData = { param($l) $l -match ' TABLE DATA public ' }
$tableOf = { param($l) ($l -split '\s+')[-2].Trim('"') }

$entries = @()
if ($WithSchema) {
  # schema (everything that is not data/sequence-set) first, in archive order
  # ('public' schema itself already exists on every Supabase DB -> skip it and its comment)
  $entries += $all | Where-Object {
    $_ -notmatch '^\s*;' -and $_.Trim() -and -not (& $isData $_) -and $_ -notmatch ' SEQUENCE SET ' -and
    $_ -notmatch ' SCHEMA - public ' -and $_ -notmatch ' COMMENT - SCHEMA public '
  }
}
foreach ($t in $FkOrder) { $entries += $all | Where-Object { (& $isData $_) -and (& $tableOf $_) -ceq $t } }
$entries += $all | Where-Object { (& $isData $_) -and $FkOrder -cnotcontains (& $tableOf $_) }
$entries += $all | Where-Object { $_ -match ' SEQUENCE SET ' }

$dataTables = $entries | Where-Object { & $isData $_ } | ForEach-Object { & $tableOf $_ }
if (-not $dataTables) { throw "No TABLE DATA entries in $Dump" }

$listFile = Join-Path $dumpDir ("restore-{0}.list" -f [guid]::NewGuid().ToString('N').Substring(0, 8))

Write-Host ""
Write-Host "Dump   : $Dump"
Write-Host "Target : $($conn.Host):$($conn.Port)/$($conn.Db) user=$($conn.User)  ($EnvFile -> $UrlKey)"
Write-Host ("Mode   : " + $(if ($WithSchema) { 'schema + data' } else { 'data only (schema must exist)' }))
Write-Host ("Engine : " + $(if ($useDocker) { "docker ($DockerImage)" } else { $localPgRestore }))
Write-Host "Order  : $($dataTables -join ' -> ') -> sequences"
Write-Host ""

if ($DryRun) {
  Write-Host '--- restore list ---'
  $entries | ForEach-Object { Write-Host $_ }
  Write-Host ""
  Write-Host "Dry run: nothing written." -ForegroundColor Yellow
  return
}

if (-not $Force) {
  Write-Warning "This writes into $($conn.Host) / $projectRef. Tables must be empty (duplicate keys abort the whole restore)."
  $answer = Read-Host "Type the target project ref ($projectRef) to continue"
  if ($answer -ne $projectRef) { throw 'Aborted: confirmation did not match.' }
}

# --- 5. restore ---------------------------------------------------------------
$restoreArgs = @(
  '--host', $conn.Host, '--port', $conn.Port, '--username', $conn.User, '--dbname', $conn.Db,
  '--no-owner', '--no-privileges', '--single-transaction', '--exit-on-error', '--verbose',
  '--use-list', (Resolve-InEngine $listFile), (Resolve-InEngine $Dump)
)
if (-not $WithSchema) { $restoreArgs = @('--data-only') + $restoreArgs }

$started = Get-Date
$entries | Set-Content -LiteralPath $listFile -Encoding ascii
$env:PGPASSWORD = $conn.Pass
$env:PGSSLMODE = 'require'
try {
  Invoke-PgRestore $restoreArgs
  if ($LASTEXITCODE -ne 0) { throw "pg_restore failed (exit $LASTEXITCODE) - transaction rolled back, nothing was written." }
}
finally {
  Remove-Item Env:PGPASSWORD, Env:PGSSLMODE -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $listFile -ErrorAction SilentlyContinue
}

$elapsed = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
Write-Host ""
Write-Host "Restore OK" -ForegroundColor Green
Write-Host ("  tables : {0}" -f ($dataTables -join ', '))
Write-Host ("  time   : {0}s" -f $elapsed)
Write-Host "  next   : compare row counts with the source, e.g. select count(*) from ""Transaction"";"
