import { Link } from "react-router-dom";

import {
  LayoutDashboard,
  RefreshCw,
  CalendarDays,
  CircleDollarSign,
  TrendingUp,
  ShoppingCart,
  ReceiptText,
  Wallet,
  UtensilsCrossed,
  Package,
  ChartNoAxesCombined,
  ArrowRight,
  CircleAlert,
  Clock3,
  ShieldAlert,
} from "lucide-react";

import useDashboard from "../hooks/useDashboard";

import { dinheiro, horaBrasil } from "../utils/formatadores";

import { usuarioLogado } from "../services/api";

import IndicadorCard from "../components/dashboard/IndicadorCard";
import GraficoFaturamento from "../components/dashboard/GraficoFaturamento";
import GraficoPagamentos from "../components/dashboard/GraficoPagamentos";
import GraficoModalidades from "../components/dashboard/GraficoModalidades";
import RankingProdutos from "../components/dashboard/RankingProdutos";
import OcupacaoMesas from "../components/dashboard/OcupacaoMesas";
import PedidosRecentes from "../components/dashboard/PedidosRecentes";

import "../styles/dashboard.css";

// =====================================================
// FORMATADORES
// =====================================================

function numero(valor) {
  const resultado = Number(valor ?? 0);

  return Number.isFinite(resultado) ? resultado.toLocaleString("pt-BR") : "—";
}

function formatarData(data) {
  if (!data) {
    return new Date().toLocaleDateString("pt-BR");
  }

  const partes = String(data).split("-");

  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  return data;
}

// =====================================================
// ATALHOS OPERACIONAIS
// =====================================================

const ATALHOS = [
  {
    titulo: "Nova venda",
    descricao: "Acessar ponto de venda",
    rota: "/pdv",
    icone: ShoppingCart,
    cor: "verde",
  },

  {
    titulo: "Gerenciar mesas",
    descricao: "Acompanhar o salão",
    rota: "/mesas",
    icone: UtensilsCrossed,
    cor: "laranja",
  },

  {
    titulo: "Controle de caixa",
    descricao: "Movimentações financeiras",
    rota: "/caixa",
    icone: Wallet,
    cor: "azul",
  },

  {
    titulo: "Produtos",
    descricao: "Cardápio e estoque",
    rota: "/produtos",
    icone: Package,
    cor: "roxo",
  },

  {
    titulo: "Relatórios",
    descricao: "Análise de vendas",
    rota: "/relatorios",
    icone: ChartNoAxesCombined,
    cor: "amarelo",
  },
];

// =====================================================
// DASHBOARD GERENCIAL
// =====================================================

function DashboardGerencial() {
  const { dados, carregando, atualizando, erro, ultimaAtualizacao, atualizar } =
    useDashboard();

  const possuiDados = dados !== null;

  const caixaAberto =
    typeof dados?.caixaAberto === "boolean" ? dados.caixaAberto : null;

  const indicadores = [
    {
      titulo: "Faturamento de hoje",
      valor: possuiDados ? dinheiro(dados.faturamentoHoje) : "—",
      descricao: "Recebimentos do dia",
      icone: CircleDollarSign,
      cor: "verde",
    },

    {
      titulo: "Faturamento mensal",
      valor: possuiDados ? dinheiro(dados.faturamentoMes) : "—",
      descricao: "Acumulado do mês atual",
      icone: TrendingUp,
      cor: "azul",
    },

    {
      titulo: "Vendas de hoje",
      valor: possuiDados ? numero(dados.vendasHoje) : "—",
      descricao: possuiDados
        ? `${numero(dados.vendasMes)} pedidos pagos no mês`
        : "Pedidos com pagamentos",
      icone: ShoppingCart,
      cor: "roxo",
    },

    {
      titulo: "Ticket médio",
      valor: possuiDados ? dinheiro(dados.ticketMedioHoje) : "—",
      descricao: possuiDados
        ? `Média mensal: ${dinheiro(dados.ticketMedioMes)}`
        : "Valor médio por venda",
      icone: ReceiptText,
      cor: "amarelo",
    },

    {
      titulo: "Mesas ocupadas",
      valor: possuiDados
        ? `${numero(dados.mesas?.ocupadas)} / ${numero(dados.mesas?.total)}`
        : "—",
      descricao: possuiDados
        ? `${numero(dados.mesas?.livres)} mesas disponíveis`
        : "Ocupação do salão",
      icone: UtensilsCrossed,
      cor: "laranja",
    },

    {
      titulo: "Situação do caixa",
      valor: caixaAberto === null ? "—" : caixaAberto ? "Aberto" : "Fechado",
      descricao:
        caixaAberto === null
          ? "Situação indisponível"
          : caixaAberto
            ? "Operação financeira ativa"
            : "Nenhum turno em andamento",
      icone: Wallet,
      cor: caixaAberto === null ? "azul" : caixaAberto ? "verde" : "vermelho",
    },
  ];

  return (
    <div className="dashboard">
      {/* CABECALHO PRINCIPAL */}

      <header className="dashboard-header">
        <div className="dashboard-header-identificacao">
          <div className="dashboard-header-icone">
            <LayoutDashboard size={30} strokeWidth={1.8} />
          </div>

          <div>
            <span className="dashboard-header-etiqueta">
              INTELIGÊNCIA GERENCIAL
            </span>

            <h1>Visão geral do negócio</h1>

            <p>
              Acompanhe o desempenho financeiro e operacional da sua pizzaria.
            </p>
          </div>
        </div>

        <div className="dashboard-header-acoes">
          <div className="dashboard-data">
            <CalendarDays size={19} />

            <span>{formatarData(dados?.data)}</span>
          </div>

          <button
            type="button"
            className="dashboard-botao-atualizar"
            onClick={atualizar}
            disabled={atualizando}
          >
            <RefreshCw
              size={18}
              className={atualizando ? "dashboard-girando" : ""}
            />

            <span>{atualizando ? "Atualizando..." : "Atualizar dados"}</span>
          </button>
        </div>
      </header>

      {/* STATUS DA ATUALIZACAO */}

      <div className="dashboard-status-atualizacao">
        <span className="dashboard-status-online">
          <i
            className={
              erro
                ? "dashboard-ponto-erro"
                : atualizando
                  ? "dashboard-ponto-atualizando"
                  : possuiDados
                    ? "dashboard-ponto-online"
                    : "dashboard-ponto-atualizando"
            }
          />

          {erro
            ? "Falha na atualização"
            : atualizando
              ? "Sincronizando dados"
              : possuiDados
                ? "Monitoramento ativo"
                : "Aguardando dados"}
        </span>

        <span className="dashboard-ultima-atualizacao">
          <Clock3 size={15} />

          {ultimaAtualizacao
            ? `Última atualização às ${horaBrasil(ultimaAtualizacao)}`
            : "Aguardando primeira atualização"}
        </span>
      </div>

      {/* TRATAMENTO DE ERROS */}

      {erro && (
        <div className="dashboard-aviso-erro" role="alert">
          <CircleAlert size={23} />

          <div>
            <strong>Não foi possível atualizar o Dashboard</strong>

            <p>{erro}</p>

            {possuiDados && (
              <small>Exibindo os últimos dados carregados.</small>
            )}
          </div>

          <button type="button" onClick={atualizar} disabled={atualizando}>
            Tentar novamente
          </button>
        </div>
      )}

      {/* INDICADORES FINANCEIROS */}

      <section
        className="dashboard-indicadores"
        aria-label="Indicadores gerenciais"
      >
        {indicadores.map((indicador) => (
          <IndicadorCard
            key={indicador.titulo}
            {...indicador}
            carregando={carregando}
          />
        ))}
      </section>

      {/* ATALHOS OPERACIONAIS */}

      <section className="dashboard-atalhos">
        <div className="dashboard-secao-titulo">
          <div>
            <h2>Acesso rápido</h2>
            <p>Principais operações do estabelecimento</p>
          </div>
        </div>

        <div className="dashboard-atalhos-grid">
          {ATALHOS.map((atalho) => {
            const Icone = atalho.icone;

            return (
              <Link
                key={atalho.rota}
                to={atalho.rota}
                className="dashboard-atalho"
              >
                <div className={`dashboard-atalho-icone ${atalho.cor}`}>
                  <Icone size={24} />
                </div>

                <div className="dashboard-atalho-dados">
                  <strong>{atalho.titulo}</strong>

                  <span>{atalho.descricao}</span>
                </div>

                <ArrowRight size={18} className="dashboard-atalho-seta" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* PAINEIS GERENCIAIS */}

      {(possuiDados || carregando) && (
        <>
          {/* FATURAMENTO E PAGAMENTOS */}

          <div className="dashboard-grid dashboard-grid-financeiro">
            <GraficoFaturamento
              dados={dados?.evolucaoVendas}
              carregando={carregando}
            />

            <GraficoPagamentos
              dados={dados?.porFormaPagamento}
              carregando={carregando}
            />
          </div>

          {/* MODALIDADES E OCUPACAO */}

          <div className="dashboard-grid dashboard-grid-operacional">
            <GraficoModalidades
              dados={dados?.porModalidade}
              carregando={carregando}
            />

            <OcupacaoMesas dados={dados?.mesas} carregando={carregando} />
          </div>

          {/* RANKING E PEDIDOS RECENTES */}

          <div className="dashboard-grid dashboard-grid-desempenho">
            <RankingProdutos
              dados={dados?.maisVendidos}
              carregando={carregando}
            />

            <PedidosRecentes
              dados={dados?.pedidosRecentes}
              carregando={carregando}
            />
          </div>
        </>
      )}

      {/* RODAPE DO DASHBOARD */}

      <footer className="dashboard-rodape">
        <div>
          <LayoutDashboard size={17} />

          <span>PIZZARIA PDV PRO — Gestão inteligente</span>
        </div>

        <span>Atualização automática a cada 60 segundos</span>
      </footer>
    </div>
  );
}

// =====================================================
// CONTROLE DE ACESSO VISUAL
// =====================================================

export default function Dashboard() {
  const usuario = usuarioLogado() || {};

  const perfil = String(usuario.perfil || "")
    .trim()
    .toUpperCase();

  const autorizado = ["ADMIN", "GERENTE"].includes(perfil);

  if (!autorizado) {
    return (
      <div className="dashboard">
        <section className="dashboard-painel dashboard-acesso-negado">
          <ShieldAlert size={48} />

          <h2>Acesso restrito</h2>

          <p>
            O Dashboard gerencial está disponível exclusivamente para
            administradores e gerentes.
          </p>

          <Link to="/pdv" className="dashboard-link-operacional">
            <ShoppingCart size={18} />

            <span>Voltar ao PDV</span>

            <ArrowRight size={18} />
          </Link>
        </section>
      </div>
    );
  }

  return <DashboardGerencial />;
}
