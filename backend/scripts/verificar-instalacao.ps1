# Diagnostico local, somente leitura. Nao imprime variaveis de ambiente ou credenciais.
[CmdletBinding()]
param([ValidateRange(1,65535)][int]$Porta = 8080, [string]$PastaDados)
$ErrorActionPreference = 'Stop'
$base = "http://127.0.0.1:$Porta"
$falhas = 0
foreach ($alvo in @(@{Rota='/api/health'; Esperado='online'},@{Rota='/api/health/ready'; Esperado='pronto'})) {
    try {
        $r = Invoke-WebRequest -Uri ($base+$alvo.Rota) -UseBasicParsing -TimeoutSec 10 -MaximumRedirection 0
        $conteudo = $r.Content | ConvertFrom-Json
        if ($r.StatusCode -ne 200 -or $conteudo.status -cne $alvo.Esperado) { throw 'Resposta inesperada.' }
        Write-Host "OK $($alvo.Rota)"
    } catch {
        $falhas++
        Write-Warning "Falha $($alvo.Rota) - consulte os logs locais."
    }
}
if ($PastaDados) {
    $dados = Get-Item -LiteralPath $PastaDados -ErrorAction Stop
    $livre = $dados.PSDrive.Free
    if ($null -ne $livre) { Write-Host ('Espaco livre da unidade: {0:N1} MB' -f ($livre/1MB)) }
    $log = Join-Path $dados.FullName 'logs\pdv.log'
    if (Test-Path -LiteralPath $log -PathType Leaf) { Write-Host "Log local: $log" }
    else { Write-Warning 'Arquivo de log ainda nao encontrado.' }
}
if ($falhas -gt 0) { throw 'Diagnostico indisponivel. Nao liberar operacao.' }
Write-Host 'Sondagens OK; nao substituem homologacao de login, operacoes e impressao.'
