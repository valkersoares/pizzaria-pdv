import {
  ReceiptText,
  ShoppingBag,
  UtensilsCrossed,
  Bike,
  Clock3,
  CircleCheck,
  CircleX,
  ChefHat,
  PackageCheck,
  ArrowRight,
  UserRound,
  CalendarDays,
} from "lucide-react";

import { Link } from "react-router-dom";

import { dinheiro } from "../../utils/formatadores";

// =====================================================
// PIZZARIA PDV PRO - PEDIDOS RECENTES
// =====================================================

const LIMITE_PEDIDOS = 10;

// =====================================================
// MODALIDADES DE ATENDIMENTO
// =====================================================

const MODALIDADES = {
  BALCAO: {
    nome: "Balcão",
    icone: ShoppingBag,
    cor: "#3b82f6",
  },

  MESA: {
    nome: "Mesa",
    icone: UtensilsCrossed,
    cor: "#a855f7",
  },

  DELIVERY: {
    nome: "Delivery",
    icone: Bike,
    cor: "#f59e0b",
  },
};

// =====================================================
// STATUS DOS PEDIDOS
// =====================================================

const STATUS = {
  ABERTO: {
    nome: "Aberto",
    classe: "azul",
    icone: Clock3,
  },

  EM_PREPARO: {
    nome: "Em preparo",
    classe: "amarelo",
    icone: ChefHat,
  },

  PRONTO: {
    nome: "Pronto",
    classe: "verde",
    icone: PackageCheck,
  },

  EM_ENTREGA: {
    nome: "Em entrega",
    classe: "laranja",
    icone: Bike,
  },

  FINALIZADO: {
    nome: "Finalizado",
    classe: "verde",
    icone: CircleCheck,
  },

  CANCELADO: {
    nome: "Cancelado",
    classe: "vermelho",
    icone: CircleX,
  },
};

// =====================================================
// FUNCOES AUXILIARES
// =====================================================

function numeroSeguro(valor) {
  const numero = Number(valor ?? 0);

  return Number.isFinite(numero) ? numero : 0;
}

function obterModalidade(tipo) {
  const chave = String(tipo || "")
    .trim()
    .toUpperCase();

  return (
    MODALIDADES[chave] || {
      nome: chave || "Não informado",
      icone: ShoppingBag,
      cor: "#94a3b8",
    }
  );
}

function obterStatus(status) {
  const chave = String(status || "")
    .trim()
    .toUpperCase();

  return (
    STATUS[chave] || {
      nome: chave || "Não informado",
      classe: "neutra",
      icone: Clock3,
    }
  );
}

function obterNomeCliente(nome) {
  return String(nome || "").trim() || "Não identificado";
}

// =====================================================
// TRATAMENTO DE DATAS
// =====================================================

function obterTimestamp(valor) {
  if (!valor) {
    return Number.NEGATIVE_INFINITY;
  }

  const timestamp = Date.parse(valor);

  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

function formatarDataPagamento(valor) {
  if (!valor) {
    return "—";
  }

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "—";
  }

  return data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatarHoraPagamento(valor) {
  if (!valor) {
    return "—";
  }

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "—";
  }

  return data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

export default function PedidosRecentes({
  dados = [],
  carregando = false,
  periodo = "Hoje",
}) {
  // ===================================================
  // NORMALIZACAO E ORDENACAO
  // ===================================================

  const pedidos = Array.isArray(dados)
    ? dados

        .filter((pedido) => pedido && typeof pedido === "object")

        .map((pedido) => ({
          ...pedido,

          valorPago: numeroSeguro(pedido.valorPago),

          timestamp: obterTimestamp(pedido.pagoEm),
        }))

        .sort((a, b) => {
          if (a.timestamp !== b.timestamp) {
            return a.timestamp > b.timestamp ? -1 : 1;
          }

          return numeroSeguro(b.id) - numeroSeguro(a.id);
        })

        .slice(0, LIMITE_PEDIDOS)
    : [];

  // ===================================================
  // RESUMO FINANCEIRO
  // ===================================================

  const totalRecebido = pedidos.reduce(
    (soma, pedido) => soma + pedido.valorPago,
    0,
  );

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <section className="dashboard-painel dashboard-pedidos">
      {/* CABECALHO */}

      <div className="dashboard-painel-topo">
        <div className="dashboard-painel-identificacao">
          <div className="dashboard-painel-icone azul">
            <ReceiptText size={22} />
          </div>

          <div>
            <h2>Vendas recentes</h2>

            <p>Últimos 10 pedidos com pagamentos registrados</p>
          </div>
        </div>

        <span className="dashboard-periodo">{periodo}</span>
      </div>

      {/* CARREGAMENTO */}

      {carregando ? (
        <div className="dashboard-pedidos-skeleton">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="dashboard-skeleton dashboard-skeleton-pedido"
            />
          ))}
        </div>
      ) : pedidos.length === 0 ? (
        /* ESTADO VAZIO */

        <div className="dashboard-estado-vazio">
          <ReceiptText size={36} />

          <strong>Nenhum pedido com pagamento registrado</strong>

          <p>
            Não existem pedidos com pagamentos registrados no período
            selecionado.
          </p>
        </div>
      ) : (
        <>
          {/* TABELA DE PEDIDOS */}

          <div className="dashboard-tabela-container">
            <table
              className="dashboard-tabela"
              aria-label={`Pedidos com pagamentos no período: ${periodo}`}
            >
              <thead>
                <tr>
                  <th scope="col">Pedido</th>

                  <th scope="col">Cliente</th>

                  <th scope="col">Modalidade</th>

                  <th scope="col">Último pagamento</th>

                  <th scope="col">Status atual</th>

                  <th scope="col">Valor no período</th>
                </tr>
              </thead>

              <tbody>
                {pedidos.map((pedido, index) => {
                  const modalidade = obterModalidade(pedido.tipo);

                  const status = obterStatus(pedido.status);

                  const IconeModalidade = modalidade.icone;

                  const IconeStatus = status.icone;

                  return (
                    <tr key={pedido.id ?? `pedido-${index}`}>
                      {/* NUMERO DO PEDIDO */}

                      <td>
                        <div className="dashboard-pedido-numero">
                          <ReceiptText size={17} />

                          <strong>
                            {pedido.id != null ? `#${pedido.id}` : "—"}
                          </strong>
                        </div>
                      </td>

                      {/* CLIENTE */}

                      <td>
                        <div className="dashboard-pedido-cliente">
                          <UserRound size={17} />

                          <span>{obterNomeCliente(pedido.clienteNome)}</span>
                        </div>
                      </td>

                      {/* MODALIDADE */}

                      <td>
                        <span
                          className="dashboard-pedido-modalidade"
                          style={{
                            color: modalidade.cor,
                            backgroundColor: `${modalidade.cor}15`,
                          }}
                        >
                          <IconeModalidade size={16} />

                          {modalidade.nome}
                        </span>
                      </td>

                      {/* DATA E HORARIO */}

                      <td>
                        <div className="dashboard-pedido-datahora">
                          <div className="dashboard-pedido-data">
                            <CalendarDays size={15} />

                            <span>{formatarDataPagamento(pedido.pagoEm)}</span>
                          </div>

                          <div className="dashboard-pedido-horario">
                            <Clock3 size={15} />

                            <span>{formatarHoraPagamento(pedido.pagoEm)}</span>
                          </div>
                        </div>
                      </td>

                      {/* STATUS ATUAL */}

                      <td>
                        <span
                          className={`dashboard-pedido-status ${status.classe}`}
                        >
                          <IconeStatus size={15} />

                          {status.nome}
                        </span>
                      </td>

                      {/* VALOR NO PERIODO */}

                      <td>
                        <strong
                          className="dashboard-pedido-valor"
                          style={{
                            color: pedido.valorPago < 0 ? "#ef4444" : undefined,
                          }}
                        >
                          {dinheiro(pedido.valorPago)}
                        </strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* RESUMO DOS PEDIDOS EXIBIDOS */}

          <div className="dashboard-pedidos-resumo">
            <div>
              <span>Pedidos exibidos</span>

              <strong>{pedidos.length}</strong>
            </div>

            <div>
              <span>Saldo dos pedidos exibidos</span>

              <strong
                style={{
                  color: totalRecebido < 0 ? "#ef4444" : undefined,
                }}
              >
                {dinheiro(totalRecebido)}
              </strong>
            </div>
          </div>

          {/* INFORMACAO FINANCEIRA */}

          <div className="dashboard-pedidos-observacao">
            <span>
              São apresentados até 10 pedidos, ordenados pelo último pagamento
              registrado no período selecionado. O saldo exibido corresponde
              somente aos pedidos desta lista.
            </span>
          </div>
        </>
      )}

      {/* ACESSO AOS RELATORIOS */}

      {!carregando && (
        <Link to="/relatorios" className="dashboard-link-operacional">
          <ReceiptText size={18} />

          <span>Visualizar relatórios de vendas</span>

          <ArrowRight size={18} />
        </Link>
      )}
    </section>
  );
}
