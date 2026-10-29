param([int]$Port = 55439, [string]$HostName = '127.0.0.1', [string]$UserName = 'postgres')
$ErrorActionPreference = 'Stop'
# Use an isolated local test cluster, never a production connection.
if ($HostName -notin @('127.0.0.1', 'localhost')) { throw 'Only local test databases are supported.' }
$testDatabase = 'scased_test_' + [guid]::NewGuid().ToString('N')
& createdb -h $HostName -p $Port -U $UserName $testDatabase
if ($LASTEXITCODE -ne 0) { throw 'Could not create isolated test database.' }
Write-Output "Testing migrations in $testDatabase"
& psql -h $HostName -p $Port -U $UserName -d $testDatabase -q -v ON_ERROR_STOP=1 -f (Join-Path $PSScriptRoot 'test-db-bootstrap.sql')
if ($LASTEXITCODE -ne 0) { throw 'Bootstrap failed.' }
$migrationDirectory = Join-Path $PSScriptRoot '../supabase/migrations'
foreach ($migration in (Get-ChildItem -LiteralPath $migrationDirectory -Filter '*.sql' | Sort-Object Name)) {
  & psql -h $HostName -p $Port -U $UserName -d $testDatabase -q -v ON_ERROR_STOP=1 -f $migration.FullName
  if ($LASTEXITCODE -ne 0) { throw "Migration failed: $($migration.Name)" }
}
& psql -h $HostName -p $Port -U $UserName -d $testDatabase -q -v ON_ERROR_STOP=1 -f (Join-Path $PSScriptRoot 'test-db-isolation.sql')
if ($LASTEXITCODE -ne 0) { throw 'Isolation tests failed.' }
& psql -h $HostName -p $Port -U $UserName -d $testDatabase -q -v ON_ERROR_STOP=1 -f (Join-Path $PSScriptRoot 'test-institution-admin.sql')
if ($LASTEXITCODE -ne 0) { throw 'Institutional administration tests failed.' }
Write-Output 'All migration and institutional isolation checks passed. Test database retained in the isolated cluster.'
