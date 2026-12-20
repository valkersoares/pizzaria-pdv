# Gera uma distribuicao a partir do HEAD versionado, sem copiar configuracoes locais.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Destino,
    [string]$Repositorio = (Join-Path $PSScriptRoot '..\..'),
    [string]$PastaTemporaria = [System.IO.Path]::GetTempPath(),
    [string]$Maven
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$repo = (Resolve-Path -LiteralPath $Repositorio).Path
$dest = [System.IO.Path]::GetFullPath($Destino)
if (($dest + '\').StartsWith($repo.TrimEnd('\') + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Escolha um destino fora do repositorio.' }
if (Get-ChildItem Env: | Where-Object { $_.Name -like 'VITE_*' }) { throw 'Remova variaveis VITE_* da sessao de build; valores podem ser incorporados ao frontend.' }
$git = (Get-Command git.exe -ErrorAction Stop).Source
$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
if (!$Maven) {
    $cmd = Get-Command mvn.cmd -ErrorAction SilentlyContinue
    if ($cmd) { $Maven = $cmd.Source }
    else {
        $cache = Join-Path $env:USERPROFILE '.m2\wrapper\dists\apache-maven-3.9.14-bin'
        $cmd = Get-ChildItem -LiteralPath $cache -Filter mvn.cmd -Recurse -File -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($cmd) { $Maven = $cmd.FullName }
    }
}
if (!$Maven -or !(Test-Path -LiteralPath $Maven -PathType Leaf)) { throw 'Informe o caminho de mvn.cmd com -Maven.' }
$Maven = (Resolve-Path -LiteralPath $Maven).Path
$commit = (& $git -C $repo rev-parse HEAD)
if ($LASTEXITCODE -ne 0 -or $commit -notmatch '^[0-9a-f]{40}$') { throw 'HEAD invalido.' }
$id = [guid]::NewGuid().ToString('N')
$work = Join-Path (Resolve-Path -LiteralPath $PastaTemporaria).Path "pdv-build-$id"
$release = Join-Path $work 'release'
$arquivo = Join-Path $work 'fonte.zip'
$fontes = Join-Path $work 'fonte'
$nome = "PIZZARIA-PDV-$($commit.Substring(0,7))-$($id.Substring(0,8))"
$zip = Join-Path $dest "$nome.zip"
$parcial = "$zip.partial"
New-Item -ItemType Directory -Path $work,$release,$fontes,$dest -Force | Out-Null
try {
    & $git -C $repo archive --format=zip "--output=$arquivo" $commit backend frontend
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao exportar HEAD.' }
    [IO.Compression.ZipFile]::ExtractToDirectory($arquivo,$fontes)
    $backend = Join-Path $fontes 'backend'
    $frontend = Join-Path $fontes 'frontend'
    # Nao incluir configuracoes privadas rastreadas por engano.
    $proibidos = @(Get-ChildItem -LiteralPath $fontes -Recurse -File -Force | Where-Object {
        $_.Name -in @('application.properties','application-local.properties','.npmrc') -or
        ($_.Name -like '.env*' -and $_.Name -ne '.env.example') -or $_.Extension -in @('.dump','.backup','.bak','.p12','.pfx','.key','.pem')
    })
    if ($proibidos.Count -gt 0) { throw 'HEAD contem arquivo de configuracao privada ou backup. Revise antes de distribuir.' }
    if (!(Test-Path -LiteralPath (Join-Path $frontend 'package-lock.json') -PathType Leaf)) { throw 'package-lock.json ausente.' }
    Push-Location $frontend
    try {
        & $npm ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci falhou.' }
        & $npm run build
        if ($LASTEXITCODE -ne 0) { throw 'Build frontend falhou.' }
    } finally { Pop-Location }
    $dist = Join-Path $frontend 'dist'
    if (!(Test-Path -LiteralPath (Join-Path $dist 'index.html') -PathType Leaf)) { throw 'Frontend nao gerou index.html.' }
    $static = Join-Path $backend 'src\main\resources\static'
    if (Test-Path -LiteralPath $static) { throw 'Recursos staticos ja existem no HEAD; revise para nao misturar builds.' }
    New-Item -ItemType Directory -Path $static | Out-Null
    Copy-Item -Path (Join-Path $dist '*') -Destination $static -Recurse -Force
    # A suite com banco real deve ser aprovada ANTES de gerar a distribuicao.
    & $Maven -f (Join-Path $backend 'pom.xml') clean package '-DskipTests'
    if ($LASTEXITCODE -ne 0) { throw 'Empacotamento Maven falhou.' }
    $jars = @(Get-ChildItem -LiteralPath (Join-Path $backend 'target') -File -Filter '*.jar' | Where-Object { $_.Name -notmatch '-(sources|javadoc|tests)\.jar$' })
    if ($jars.Count -ne 1) { throw 'Esperado exatamente um JAR executavel.' }
    $jar = $jars[0].FullName
    $inspecao = [IO.Compression.ZipFile]::OpenRead($jar)
    try {
        foreach ($entrada in @('BOOT-INF/classes/static/index.html','BOOT-INF/classes/application-prod.properties','org/springframework/boot/loader/launch/JarLauncher.class')) {
            if (!$inspecao.GetEntry($entrada)) { throw "JAR incompleto: $entrada" }
        }
        if ($inspecao.GetEntry('BOOT-INF/classes/application.properties') -or $inspecao.GetEntry('BOOT-INF/classes/application-local.properties')) { throw 'JAR contem configuracao local.' }
    } finally { $inspecao.Dispose() }
    Copy-Item -LiteralPath $jar -Destination (Join-Path $release 'pdv.jar')
    Copy-Item -LiteralPath (Join-Path $backend 'docs') -Destination $release -Recurse
    $scripts = Join-Path $release 'scripts'
    New-Item -ItemType Directory -Path $scripts | Out-Null
    foreach ($script in @('iniciar-pdv.ps1','verificar-instalacao.ps1','medir-prontidao.ps1','backup-postgresql.ps1','restaurar-homologacao.ps1')) {
        Copy-Item -LiteralPath (Join-Path $backend "scripts\$script") -Destination $scripts
    }
    $hash = (Get-FileHash -LiteralPath (Join-Path $release 'pdv.jar') -Algorithm SHA256).Hash
    Set-Content -LiteralPath (Join-Path $release 'pdv.jar.sha256') -Value $hash -Encoding ascii
    Set-Content -LiteralPath (Join-Path $release 'VERSAO.txt') -Value @("commit=$commit","gerado_utc=$([DateTime]::UtcNow.ToString('o'))") -Encoding ascii
    [IO.Compression.ZipFile]::CreateFromDirectory($release,$parcial)
    Move-Item -LiteralPath $parcial -Destination $zip
    Set-Content -LiteralPath "$zip.sha256" -Value (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -Encoding ascii
    Write-Host "Distribuicao: $zip"
    Write-Host 'Nao e instalador de PostgreSQL, Java, proxy HTTPS ou servico Windows. Homologue antes de distribuir.'
} finally {
    if (Test-Path -LiteralPath $parcial) { Remove-Item -LiteralPath $parcial -Force }
    # Somente a pasta de build temporaria criada por este script.
    if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
}
