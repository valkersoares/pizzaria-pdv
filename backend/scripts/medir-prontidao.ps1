# Carga limitada, SOMENTE no endpoint local de prontidao e em homologacao.
[CmdletBinding()]
param(
    [ValidateRange(1,65535)][int]$Porta = 8080,
    [ValidateRange(1,16)][int]$Concorrencia = 4,
    [ValidateRange(1,200)][int]$RequisicoesPorOperador = 25,
    [switch]$ConfirmarHomologacao
)
$ErrorActionPreference = 'Stop'
if (!$ConfirmarHomologacao) { throw 'Use somente em homologacao e informe -ConfirmarHomologacao.' }
$uri = "http://127.0.0.1:$Porta/api/health/ready"
$jobs = @()
try {
    for ($i = 0; $i -lt $Concorrencia; $i++) {
        $jobs += Start-Job -ArgumentList $uri,$RequisicoesPorOperador -ScriptBlock {
            param($url,$n)
            $ErrorActionPreference = 'Stop'
            for ($j=0; $j -lt $n; $j++) {
                $sw = [Diagnostics.Stopwatch]::StartNew()
                $ok = $false
                try {
                    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10 -MaximumRedirection 0
                    $ok = ($r.StatusCode -eq 200 -and ($r.Content | ConvertFrom-Json).status -ceq 'pronto')
                } catch { $ok = $false }
                $sw.Stop()
                [pscustomobject]@{ Ok=$ok; Ms=$sw.Elapsed.TotalMilliseconds }
            }
        }
    }
    $jobs | Wait-Job -Timeout (30 + 12*$RequisicoesPorOperador) | Out-Null
    if (@($jobs | Where-Object { $_.State -ne 'Completed' }).Count -gt 0) { throw 'Um ou mais workers nao concluiram.' }
    $resultados = @($jobs | Receive-Job)
    $total = $Concorrencia*$RequisicoesPorOperador
    if ($resultados.Count -ne $total) { throw 'Quantidade de amostras divergente.' }
    $tempos = @($resultados | ForEach-Object {[double]$_.Ms} | Sort-Object)
    $erros = @($resultados | Where-Object { !$_.Ok }).Count
    $p95 = $tempos[[int]([Math]::Ceiling(0.95*$total)-1)]
    [pscustomobject]@{ Requisicoes=$total; Falhas=$erros; MediaMs=[Math]::Round(($tempos | Measure-Object -Average).Average,1); P95Ms=[Math]::Round($p95,1); MaxMs=[Math]::Round($tempos[-1],1) }
    if ($erros -gt 0) { throw 'Falhas durante sondagem de carga.' }
} finally {
    if ($jobs.Count -gt 0) { $jobs | Stop-Job -ErrorAction SilentlyContinue; $jobs | Remove-Job -Force -ErrorAction SilentlyContinue }
}
