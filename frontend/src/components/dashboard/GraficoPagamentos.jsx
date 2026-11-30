import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

import {
  Wallet,
  Banknote,
  CreditCard,
  QrCode,
  Ticket,
  CircleDollarSign,
  CircleAlert,
} from "lucide-react";

import { dinheiro } from "../../utils/formatadores";

// =====================================================
// PIZZARIA PDV PRO - FORMAS DE PAGAMENTO
// =====================================================

const FORMAS = {
  PIX: {
    nome: "Pix",
    cor: "#2dd4bf",
    icone: QrCode,
  },

  DINHEIRO: {
    nome: "Dinheiro",
    cor: "#22c55e",
    icone: Banknote,
  },

  CREDITO: {
    nome: "Cartão de crédito",
    cor: "#3b82f6",
    icone: CreditCard,
  },

  DEBITO: {
    nome: "Cartão de débito",
    cor: "#a855f7",
    icone: CreditCard,
  },

  VOUCHER: {
    nome: "Voucher",
    cor: "#f59e0b",
    icone: Ticket,
  },
};

// =====================================================
// IDENTIFICACAO DA FORMA DE PAGAMENTO
// =====================================================

function obterForma(chave) {
  return (
    FORMAS[chave] || {
      nome: chave,
      cor: "#94a3b8",
      icone: Wallet,
    }
  );
}

// =====================================================
// FORMATACAO PERCENTUAL
// =====================================================

function formatarPercentual(valor) {
  return `${valor.toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
  })}%`;
}

// =====================================================
// TOOLTIP PERSONALIZADO
// =====================================================

function TooltipPagamento({ active, payload }) {
  if (!active || !payload?.length) {
    return null;
  }

  const item = payload[0].payload;

  return (
    <div className="dashboard-tooltip">
      <strong>{item.nome}</strong>

      <div className="dashboard-tooltip-linha">
        <span>Saldo da forma</span>

        <strong>{dinheiro(item.valor)}</strong>
      </div>

      <div className="dashboard-tooltip-linha">
        <span>Participação nos saldos positivos</span>

        <strong>{formatarPercentual(item.percentual)}</strong>
      </div>
    </div>
  );
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

export default function GraficoPagamentos({
  dados = {},
  carregando = false,
  periodo = "Hoje",
}) {
  // ===================================================
  // NORMALIZACAO DOS PAGAMENTOS
  // ===================================================

  const registros = Object.entries(dados || {})

    .map(([chave, valor]) => {
      const forma = obterForma(chave);

      return {
        chave,
        nome: forma.nome,
        cor: forma.cor,
        icone: forma.icone,
        valor: Number(valor ?? 0),
      };
    })

    .filter((item) => Number.isFinite(item.valor) && item.valor !== 0)

    .sort((a, b) => b.valor - a.valor);

  // ===================================================
  // SEPARACAO DOS SALDOS
  // ===================================================

  const positivos = registros.filter((item) => item.valor > 0);

  const negativos = registros.filter((item) => item.valor < 0);

  const totalPositivo = positivos.reduce((soma, item) => soma + item.valor, 0);

  const totalNegativo = negativos.reduce((soma, item) => soma + item.valor, 0);

  const totalLiquido = totalPositivo + totalNegativo;

  const possuiNegativos = negativos.length > 0;

  // ===================================================
  // DISTRIBUICAO PERCENTUAL
  // ===================================================

  const pagamentos = positivos.map((item) => ({
    ...item,

    percentual: totalPositivo > 0 ? (item.valor / totalPositivo) * 100 : 0,
  }));

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <section className="dashboard-painel dashboard-pagamentos">
      {/* CABECALHO */}

      <div className="dashboard-painel-topo">
        <div className="dashboard-painel-identificacao">
          <div className="dashboard-painel-icone azul">
            <Wallet size={22} />
          </div>

          <div>
            <h2>Formas de pagamento</h2>

            <p>Distribuição financeira por forma de pagamento</p>
          </div>
        </div>

        <span className="dashboard-periodo">{periodo}</span>
      </div>

      {/* CARREGAMENTO */}

      {carregando ? (
        <div className="dashboard-skeleton dashboard-skeleton-grafico" />
      ) : registros.length === 0 ? (
        <div className="dashboard-estado-vazio">
          <CircleDollarSign size={36} />

          <strong>Nenhum saldo registrado</strong>

          <p>Não existem valores diferentes de zero no período selecionado.</p>
        </div>
      ) : (
        <>
          {/* GRAFICO DE ROSCA */}

          {pagamentos.length > 0 ? (
            <div
              className="dashboard-grafico-rosca"
              style={{
                width: "100%",
                height: 240,
                minWidth: 0,
                position: "relative",
              }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pagamentos}
                    dataKey="valor"
                    nameKey="nome"
                    cx="50%"
                    cy="50%"
                    innerRadius="65%"
                    outerRadius="88%"
                    paddingAngle={pagamentos.length > 1 ? 3 : 0}
                    stroke="none"
                    animationDuration={800}
                  >
                    {pagamentos.map((item) => (
                      <Cell key={item.chave} fill={item.cor} />
                    ))}
                  </Pie>

                  <Tooltip content={<TooltipPagamento />} />
                </PieChart>
              </ResponsiveContainer>

              {/* TOTAL CENTRAL */}

              <div
                className="dashboard-rosca-centro"
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
              >
                <span>
                  {possuiNegativos ? "Saldos positivos" : "Saldo total"}
                </span>

                <strong>{dinheiro(totalPositivo)}</strong>
              </div>
            </div>
          ) : (
            <div className="dashboard-estado-vazio">
              <CircleAlert size={36} />

              <strong>Nenhum saldo positivo</strong>

              <p>
                O período apresenta somente saldos negativos por forma de
                pagamento.
              </p>
            </div>
          )}

          {/* LISTAGEM DOS SALDOS POSITIVOS */}

          {pagamentos.length > 0 && (
            <div className="dashboard-pagamentos-lista">
              {pagamentos.map((item) => {
                const Icone = item.icone;

                return (
                  <div className="dashboard-pagamento-item" key={item.chave}>
                    <div className="dashboard-pagamento-identificacao">
                      <div
                        className="dashboard-pagamento-icone"
                        style={{
                          color: item.cor,
                          backgroundColor: `${item.cor}20`,
                        }}
                      >
                        <Icone size={19} />
                      </div>

                      <div className="dashboard-pagamento-dados">
                        <strong>{item.nome}</strong>

                        <span>
                          {formatarPercentual(item.percentual)} dos saldos
                          positivos
                        </span>
                      </div>
                    </div>

                    <div className="dashboard-pagamento-valor">
                      <strong>{dinheiro(item.valor)}</strong>
                    </div>

                    <div className="dashboard-pagamento-barra">
                      <div
                        style={{
                          width: `${item.percentual}%`,
                          backgroundColor: item.cor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SALDOS NEGATIVOS */}

          {possuiNegativos && (
            <div className="dashboard-pagamentos-negativos">
              <div className="dashboard-pagamentos-negativos-titulo">
                <CircleAlert size={18} />

                <strong>Saldos negativos</strong>
              </div>

              {negativos.map((item) => {
                const Icone = item.icone;

                return (
                  <div className="dashboard-pagamento-item" key={item.chave}>
                    <div className="dashboard-pagamento-identificacao">
                      <div
                        className="dashboard-pagamento-icone"
                        style={{
                          color: "#ef4444",
                          backgroundColor: "#ef444420",
                        }}
                      >
                        <Icone size={19} />
                      </div>

                      <div className="dashboard-pagamento-dados">
                        <strong>{item.nome}</strong>

                        <span>Saldo negativo no período</span>
                      </div>
                    </div>

                    <div className="dashboard-pagamento-valor">
                      <strong
                        style={{
                          color: "#ef4444",
                        }}
                      >
                        {dinheiro(item.valor)}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* RESUMO FINANCEIRO */}

          <div className="dashboard-pagamentos-resumo">
            <div>
              <span>Saldos positivos</span>

              <strong>{dinheiro(totalPositivo)}</strong>
            </div>

            {possuiNegativos && (
              <div>
                <span>Saldos negativos</span>

                <strong
                  style={{
                    color: "#ef4444",
                  }}
                >
                  {dinheiro(totalNegativo)}
                </strong>
              </div>
            )}

            <div className="dashboard-pagamentos-total">
              <span>Saldo líquido do período</span>

              <strong
                style={{
                  color: totalLiquido < 0 ? "#ef4444" : "#22c55e",
                }}
              >
                {dinheiro(totalLiquido)}
              </strong>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
