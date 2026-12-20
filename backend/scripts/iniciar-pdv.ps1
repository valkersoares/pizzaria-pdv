# Executa o JAR distribuido em primeiro plano, com dados fora da pasta de release.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$PastaDados,
    [string]$Java = 'java.exe'
)
$ErrorActionPreference = 'Stop'
$release = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$jar = Join-Path $release 'pdv.jar'
if (!(Test-Path -LiteralPath $jar -PathType Leaf) -or !(Test-Path -LiteralPath "$jar.sha256" -PathType Leaf)) { throw 'Distribuicao incompleta.' }
$esperado = (Get-Content -LiteralPath "$jar.sha256" -Raw).Trim()
if ($esperado -notmatch '^[a-fA-F0-9]{64}$' -or (Get-FileHash -LiteralPath $jar -Algorithm SHA256).Hash -ne $esperado) { throw 'JAR com hash divergente.' }
foreach ($chave in @('PDV_DB_URL','PDV_DB_USERNAME','PDV_DB_PASSWORD')) {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($chave))) { throw "Variavel obrigatoria ausente: $chave" }
}
if ($env:PDV_DB_URL -notlike 'jdbc:postgresql:*' -or $env:PDV_DB_USERNAME -eq 'postgres') { throw 'Use credencial runtime restrita e URL PostgreSQL.' }
if ($env:SPRING_APPLICATION_JSON -or $env:SPRING_CONFIG_ADDITIONAL_LOCATION -or $env:SPRING_CONFIG_IMPORT) { throw 'Remova configuracoes extras da sessao de execucao.' }
$dados = [IO.Path]::GetFullPath($PastaDados)
if (($dados + '\').StartsWith($release.TrimEnd('\') + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'PastaDados deve ficar fora da release.' }
New-Item -ItemType Directory -Path $dados,(Join-Path $dados 'logs') -Force | Out-Null
$javaExe = (Get-Command $Java -ErrorAction Stop).Source
$log = Join-Path $dados 'logs\pdv.log'
Write-Host 'Inicializacao prod; proxy HTTPS e banco restrito devem estar previamente homologados.'
Write-Host "Logs: $log"
Push-Location $dados
try {
    & $javaExe -jar $jar '--spring.profiles.active=prod' '--spring.config.location=classpath:/' "--logging.file.name=$log"
    if ($LASTEXITCODE -ne 0) { throw "PDV encerrou com codigo $LASTEXITCODE. Consulte os logs locais." }
} finally { Pop-Location }
