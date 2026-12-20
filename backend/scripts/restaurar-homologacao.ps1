# Restaura SOMENTE em novo banco de homologacao, sem DROP e sem --clean.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$PgBin,
    [Parameter(Mandatory=$true)][string]$Backup,
    [Parameter(Mandatory=$true)][ValidatePattern('^pdv_restore_[a-z0-9_]{1,45}$')][string]$BancoNovo,
    [Parameter(Mandatory=$true)][string]$Usuario,
    [string]$Servidor = 'localhost',
    [ValidateRange(1,65535)][int]$Porta = 5432
)
$ErrorActionPreference = 'Stop'
$restore = Join-Path $PgBin 'pg_restore.exe'
$createdb = Join-Path $PgBin 'createdb.exe'
$psql = Join-Path $PgBin 'psql.exe'
foreach ($exe in @($restore,$createdb,$psql)) { if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Executavel ausente: $exe" } }
$arquivo = (Get-Item -LiteralPath $Backup).FullName
if (!(Test-Path -LiteralPath "$arquivo.sha256" -PathType Leaf)) { throw 'Arquivo SHA256 ausente.' }
$esperado = (Get-Content -LiteralPath "$arquivo.sha256" -Raw).Trim()
if ($esperado -notmatch '^[A-Fa-f0-9]{64}$' -or (Get-FileHash -LiteralPath $arquivo -Algorithm SHA256).Hash -ne $esperado) { throw 'Hash SHA256 divergente.' }
& $restore --list $arquivo | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Backup ilegivel.' }
Write-Host "Servidor: ${Servidor}:$Porta; novo banco: $BancoNovo"
if ((Read-Host 'Digite o nome do novo banco para confirmar') -cne $BancoNovo) { throw 'Restauracao cancelada.' }
& $createdb --host $Servidor --port $Porta --username $Usuario --maintenance-db postgres --template template0 $BancoNovo
if ($LASTEXITCODE -ne 0) { throw 'Criacao falhou (inclusive se o banco ja existir). Nada sera restaurado.' }
& $restore --host $Servidor --port $Porta --username $Usuario --dbname $BancoNovo --no-owner --no-privileges --single-transaction --exit-on-error $arquivo
if ($LASTEXITCODE -ne 0) { throw 'Restauracao falhou. O banco novo permanece para diagnostico; nao reutilize seu nome.' }
& $psql --host $Servidor --port $Porta --username $Usuario --dbname $BancoNovo -X -v ON_ERROR_STOP=1 -c 'SELECT version, success FROM public.flyway_schema_history ORDER BY installed_rank;' -c 'SELECT count(*) AS empresas FROM public.empresas; SELECT count(*) AS pedidos FROM public.pedidos; SELECT count(*) AS pagamentos FROM public.pagamentos; SELECT count(*) AS movimentacoes_caixa FROM public.movimentacoes_caixa;'
if ($LASTEXITCODE -ne 0) { throw 'Restaurado, mas verificacao de estrutura falhou. Nao use esse banco.' }
Write-Host 'Restauracao de dados concluida. Valide totais, fluxos, permissoes e configuracoes antes de liberar.'
