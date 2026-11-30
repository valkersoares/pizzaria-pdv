import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";

import {
  ShoppingBag,
  UtensilsCrossed,
  Bike,
  ChartBar,
  CircleAlert,
  Package,
} from "lucide-react";

import { dinheiro } from "../../utils/formatadores";

// =====================================================
// PIZZARIA PDV PRO - MODALIDADES DE ATENDIMENTO
// =====================================================

const MODALIDADES = [
  {
    chave: "BALCAO",
    nome: "Balcão",
    cor: "#3b82f6",
    icone: ShoppingBag,
  },
  {
    chave: "MESA",
    nome: "Mesas",
    cor: "#a855f7",
    icone: UtensilsCrossed,
  },
  {
    chave: "DELIVERY",
    nome: "Delivery",
    cor: "#f59e0b",
    icone: Bike,
  },
];

// =====================================================
// NORMALIZACAO NUMERICA
// =====================================================

function numeroSeguro(valor) {
  const numero = Number(valor ?? 0);

  return Number.isFinite(numero) ? numero : 0;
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
// FORMATACAO PERCENTUAL
// =====================================================

function formatarPercentual(valor) {
  if (valor === null || valor === undefined) {
    return "Indisponível";
  }

  return `${valor.toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
  })}%`;
}

// =====================================================
// TOOLTIP PERSONALIZADO
// =====================================================

function TooltipModalidade({ active, payload }) {
  if (!active || !payload?.length) {
    return null;
  }

  const item = payload[0].payload;

  return (
    <div className="dashboard-tooltip">
      <strong>{item.nome}</strong>

      <div className="dashboard-tooltip-linha">
        <span>Saldo financeiro</span>

        <strong>{dinheiro(item.valor)}</strong>
      </div>

      <div className="dashboard-tooltip-linha">
        <span>Participação</span>

        <strong>{formatarPercentual(item.percentual)}</strong>
      </div>
    </div>
  );
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

export default function GraficoModalidades({
  dados = {},
  carregando = false,
  periodo = "Hoje",
}) {
  // ===================================================
  // NORMALIZACAO DAS MODALIDADES
  // ===================================================

  const registros = MODALIDADES.map((modalidade) => ({
    ...modalidade,

    valor: numeroSeguro(dados?.[modalidade.chave]),
  }));

  // ===================================================
  // MODALIDADES ADICIONAIS
  // ===================================================

  const chavesConhecidas = new Set(MODALIDADES.map((item) => item.chave));

  Object.entries(dados || {}).forEach(([chave, valor]) => {
    if (chavesConhecidas.has(chave)) {
      return;
    }

    const valorNormalizado = numeroSeguro(valor);

    if (valorNormalizado === 0) {
      return;
    }

    registros.push({
      chave,

      nome: chave === "OUTROS" ? "Outros" : chave,

      cor: "#94a3b8",

      icone: Package,

      valor: valorNormalizado,
    });
  });

  // ===================================================
  // CONSOLIDACAO FINANCEIRA
  // ===================================================

  const total = registros.reduce((soma, item) => soma + item.valor, 0);

  const possuiValoresNegativos = registros.some((item) => item.valor < 0);

  const percentualDisponivel = total > 0 && !possuiValoresNegativos;

  const modalidades = registros.map((item) => ({
    ...item,

    percentual: percentualDisponivel ? (item.valor / total) * 100 : null,
  }));

  const possuiMovimento = modalidades.some((item) => item.valor !== 0);

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <section className="dashboard-painel dashboard-modalidades">
      {/* CABECALHO */}

      <div className="dashboard-painel-topo">
        <div className="dashboard-painel-identificacao">
          <div className="dashboard-painel-icone roxo">
            <ChartBar size={22} />
          </div>

          <div>
            <h2>Modalidades de atendimento</h2>

            <p>Desempenho financeiro por canal de venda</p>
          </div>
        </div>

        <span className="dashboard-periodo">{periodo}</span>
      </div>

      {/* CARREGAMENTO */}

      {carregando ? (
        <div className="dashboard-skeleton dashboard-skeleton-grafico" />
      ) : (
        <>
          {/* INDICADORES POR MODALIDADE */}

          <div className="dashboard-modalidades-resumo">
            {modalidades.map((item) => {
              const Icone = item.icone;

              return (
                <div className="dashboard-modalidade-card" key={item.chave}>
                  <div
                    className="dashboard-modalidade-icone"
                    style={{
                      color: item.cor,
                      backgroundColor: `${item.cor}20`,
                    }}
                  >
                    <Icone size={23} />
                  </div>

                  <span>{item.nome}</span>

                  <strong
                    style={{
                      color: item.valor < 0 ? "#ef4444" : undefined,
                    }}
                  >
                    {dinheiro(item.valor)}
                  </strong>

                  <small>
                    {item.percentual === null
                      ? "Participação indisponível"
                      : `${formatarPercentual(item.percentual)} do saldo total`}
                  </small>
                </div>
              );
            })}
          </div>

          {/* GRAFICO DE DESEMPENHO */}

          {!possuiMovimento ? (
            <div className="dashboard-estado-vazio">
              <ChartBar size={36} />

              <strong>Nenhum saldo registrado</strong>

              <p>
                Não existem valores diferentes de zero nas modalidades do
                período selecionado.
              </p>
            </div>
          ) : (
            <div
              className="dashboard-area-grafico"
              style={{
                width: "100%",
                height: 260,
                minWidth: 0,
              }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={modalidades}
                  margin={{
                    top: 20,
                    right: 15,
                    left: 5,
                    bottom: 5,
                  }}
                  barCategoryGap="35%"
                >
                  {/* GRADE */}

                  <CartesianGrid
                    stroke="#303b48"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  {/* EIXO DAS MODALIDADES */}

                  <XAxis
                    dataKey="nome"
                    axisLine={false}
                    tickLine={false}
                    tickMargin={12}
                    tick={{
                      fill: "#94a3b8",
                      fontSize: 12,
                    }}
                  />

                  {/* EIXO FINANCEIRO */}

                  <YAxis
                    tickFormatter={formatarEixo}
                    axisLine={false}
                    tickLine={false}
                    width={85}
                    domain={[
                      (minimo) => Math.min(0, minimo),
                      (maximo) => Math.max(0, maximo),
                    ]}
                    tick={{
                      fill: "#94a3b8",
                      fontSize: 12,
                    }}
                  />

                  {/* LINHA DE REFERENCIA */}

                  <ReferenceLine y={0} stroke="#64748b" strokeWidth={1} />

                  {/* TOOLTIP */}

                  <Tooltip
                    content={<TooltipModalidade />}
                    cursor={{
                      fill: "rgba(148, 163, 184, 0.08)",
                    }}
                  />

                  {/* BARRAS */}

                  <Bar
                    dataKey="valor"
                    name="Saldo financeiro"
                    maxBarSize={85}
                    animationDuration={800}
                  >
                    {modalidades.map((item) => (
                      <Cell
                        key={item.chave}
                        fill={item.valor < 0 ? "#ef4444" : item.cor}
                        radius={item.valor < 0 ? [0, 0, 8, 8] : [8, 8, 0, 0]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* AVISO FINANCEIRO */}

          {possuiValoresNegativos && (
            <div className="dashboard-modalidades-aviso">
              <CircleAlert size={18} />

              <span>
                Existem saldos negativos no período. A participação percentual
                foi desativada para evitar interpretações incorretas.
              </span>
            </div>
          )}

          {/* TOTAL CONSOLIDADO */}

          <div className="dashboard-modalidades-total">
            <span>Saldo líquido dos canais</span>

            <strong
              style={{
                color: total < 0 ? "#ef4444" : undefined,
              }}
            >
              {dinheiro(total)}
            </strong>
          </div>
        </>
      )}
    </section>
  );
}
