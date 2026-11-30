import { useId } from "react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { TrendingUp, ChartNoAxesCombined } from "lucide-react";

import { dinheiro } from "../../utils/formatadores";

import {
  formatarDataPeriodo,
  descreverPeriodo,
} from "../../utils/periodosDashboard";

// =====================================================
// PIZZARIA PDV PRO - GRAFICO DE FATURAMENTO
// =====================================================

function numeroSeguro(valor) {
  const numero = Number(valor ?? 0);

  return Number.isFinite(numero) ? numero : 0;
}

// =====================================================
// FORMATACAO DAS DATAS
// =====================================================

function formatarDia(data) {
  if (!data) return "—";

  const partes = String(data).split("-");

  if (partes.length !== 3) return data;

  return `${partes[2]}/${partes[1]}`;
}

// =====================================================
// FORMATACAO DO EIXO FINANCEIRO
// =====================================================

function formatarEixo(valor) {
  const numero = numeroSeguro(valor);

  if (Math.abs(numero) >= 1000000) {
    return `R$ ${(numero / 1000000).toLocaleString("pt-BR", {
      maximumFractionDigits: 1,
    })} mi`;
  }

  if (Math.abs(numero) >= 1000) {
    return `R$ ${(numero / 1000).toLocaleString("pt-BR", {
      maximumFractionDigits: 1,
    })} mil`;
  }

  return `R$ ${numero.toLocaleString("pt-BR")}`;
}

// =====================================================
// TOOLTIP PERSONALIZADO
// =====================================================

function TooltipFaturamento({ active, payload }) {
  if (!active || !payload?.length) {
    return null;
  }

  const item = payload[0].payload;

  return (
    <div className="dashboard-tooltip">
      <strong>{formatarDataPeriodo(item.data)}</strong>

      <div className="dashboard-tooltip-linha">
        <span>Faturamento</span>

        <strong>{dinheiro(item.faturamento)}</strong>
      </div>

      <div className="dashboard-tooltip-linha">
        <span>Pedidos com pagamento</span>

        <strong>{item.vendas.toLocaleString("pt-BR")}</strong>
      </div>
    </div>
  );
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

export default function GraficoFaturamento({
  dados = [],
  carregando = false,
  periodo = "Hoje",
  dataInicial = "",
  dataFinal = "",
  totalVendas = null,
}) {
  const gradienteId = useId();

  // ===================================================
  // NORMALIZACAO DOS REGISTROS
  // ===================================================

  const registros = Array.isArray(dados)
    ? dados
        .map((item) => ({
          data: item.data,

          faturamento: numeroSeguro(item.faturamento),

          vendas: numeroSeguro(item.vendas),
        }))
        .sort((a, b) => String(a.data).localeCompare(String(b.data)))
    : [];

  // ===================================================
  // INDICADORES DO GRAFICO
  // ===================================================

  const total = registros.reduce((soma, item) => soma + item.faturamento, 0);

  const vendasConsolidadas =
    totalVendas === null || totalVendas === undefined
      ? null
      : numeroSeguro(totalVendas);

  const quantidadeDias = registros.length;

  const possuiMovimento = registros.some(
    (item) => item.faturamento !== 0 || item.vendas > 0,
  );

  const exibirPontos = quantidadeDias <= 31;

  const descricaoPeriodo =
    dataInicial && dataFinal
      ? descreverPeriodo(dataInicial, dataFinal)
      : periodo;

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <section className="dashboard-painel dashboard-grafico-faturamento">
      {/* CABECALHO */}

      <div className="dashboard-painel-topo">
        <div className="dashboard-painel-identificacao">
          <div className="dashboard-painel-icone verde">
            <TrendingUp size={22} />
          </div>

          <div>
            <h2>Evolução do faturamento</h2>

            <p>{descricaoPeriodo}</p>
          </div>
        </div>

        <span className="dashboard-periodo">{periodo}</span>
      </div>

      {/* RESUMO FINANCEIRO */}

      <div className="dashboard-grafico-resumo">
        <div>
          <span>Faturamento no período</span>

          <strong>{carregando ? "—" : dinheiro(total)}</strong>
        </div>

        <div>
          <span>Pedidos com pagamento</span>

          <strong>
            {carregando || vendasConsolidadas === null
              ? "—"
              : vendasConsolidadas.toLocaleString("pt-BR")}
          </strong>
        </div>
      </div>

      {/* CARREGAMENTO */}

      {carregando ? (
        <div className="dashboard-skeleton dashboard-skeleton-grafico" />
      ) : registros.length === 0 ? (
        <div className="dashboard-estado-vazio">
          <ChartNoAxesCombined size={36} />

          <strong>Nenhum dado disponível</strong>

          <p>Não existem informações para o período selecionado.</p>
        </div>
      ) : !possuiMovimento ? (
        <div className="dashboard-estado-vazio">
          <ChartNoAxesCombined size={36} />

          <strong>Nenhuma movimentação financeira</strong>

          <p>Não foram registrados recebimentos no período selecionado.</p>
        </div>
      ) : (
        <div
          className="dashboard-area-grafico"
          style={{
            width: "100%",
            height: 300,
            minWidth: 0,
          }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={registros}
              margin={{
                top: 15,
                right: 20,
                left: 5,
                bottom: 10,
              }}
            >
              {/* GRADIENTE */}

              <defs>
                <linearGradient id={gradienteId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.35} />

                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0.01} />
                </linearGradient>
              </defs>

              {/* GRADE */}

              <CartesianGrid
                strokeDasharray="4 4"
                stroke="#303b48"
                vertical={false}
              />

              {/* EIXO DE DATAS */}

              <XAxis
                dataKey="data"
                tickFormatter={formatarDia}
                tick={{
                  fill: "#94a3b8",
                  fontSize: 12,
                }}
                axisLine={false}
                tickLine={false}
                tickMargin={12}
                minTickGap={25}
                interval="preserveStartEnd"
                padding={{
                  left: 12,
                  right: 12,
                }}
              />

              {/* EIXO FINANCEIRO */}

              <YAxis
                tickFormatter={formatarEixo}
                tick={{
                  fill: "#94a3b8",
                  fontSize: 12,
                }}
                axisLine={false}
                tickLine={false}
                width={85}
              />

              {/* TOOLTIP */}

              <Tooltip
                content={<TooltipFaturamento />}
                cursor={{
                  stroke: "#64748b",
                  strokeDasharray: "4 4",
                }}
              />

              {/* AREA DE FATURAMENTO */}

              <Area
                type="linear"
                dataKey="faturamento"
                name="Faturamento"
                stroke="#22c55e"
                strokeWidth={3}
                fill={`url(#${gradienteId})`}
                dot={
                  exibirPontos
                    ? {
                        r: quantidadeDias === 1 ? 6 : 4,
                        fill: "#22c55e",
                        stroke: "#16202b",
                        strokeWidth: 2,
                      }
                    : false
                }
                activeDot={{
                  r: 6,
                  fill: "#22c55e",
                  stroke: "#ffffff",
                  strokeWidth: 2,
                }}
                isAnimationActive={quantidadeDias <= 90}
                animationDuration={800}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
