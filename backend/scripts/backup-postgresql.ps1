# Windows PowerShell 5.1+; utilitarios PostgreSQL da mesma versao ou compativeis.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$PgBin,
    [Parameter(Mandatory=$true)][ValidatePattern('^[A-Za-z_][A-Za-z0-9_]{0,62}$')][string]$Banco,
    [Parameter(Mandatory=$true)][string]$Usuario,
    [Parameter(Mandatory=$true)][string]$Destino,
    [string]$Servidor = 'localhost',
    [ValidateRange(1,65535)][int]$Porta = 5432
)
$ErrorActionPreference = 'Stop'
$dump = Join-Path $PgBin 'pg_dump.exe'
$restore = Join-Path $PgBin 'pg_restore.exe'
foreach ($exe in @($dump,$restore)) { if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Executavel ausente: $exe" } }
$pasta = (New-Item -ItemType Directory -Path $Destino -Force).FullName
$nome = "$Banco-$(Get-Date -Format 'yyyyMMdd-HHmmss')-$([guid]::NewGuid().ToString('N').Substring(0,8)).dump"
$final = Join-Path $pasta $nome
$parcial = "$final.partial"
$hashFinal = "$final.sha256"
try {
    & $dump --host $Servidor --port $Porta --username $Usuario --dbname $Banco --format custom --file $parcial
    if ($LASTEXITCODE -ne 0) { throw "pg_dump falhou: $LASTEXITCODE" }
    & $restore --list $parcial | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Arquivo de backup invalido.' }
    $hash = (Get-FileHash -LiteralPath $parcial -Algorithm SHA256).Hash
    Move-Item -LiteralPath $parcial -Destination $final
    Set-Content -LiteralPath $hashFinal -Value $hash -Encoding ascii
    Write-Host "Backup criado: $final"
    Write-Host "SHA256: $hash"
    Write-Host 'A listagem e o hash nao substituem o teste de restauracao.'
} catch {
    if (Test-Path -LiteralPath $parcial) { Remove-Item -LiteralPath $parcial -Force }
    throw
}
