import { useState } from "react";
import { Link } from "react-router-dom";

import {
  RefreshCw,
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
  ShieldAlert,
  RotateCcw,
  Banknote,
} from "lucide-react";

import useDashboard from "../hooks/useDashboard";

import { horaBrasil } from "../utils/formatadores";

import {
  calcularPeriodo,
  obterRotuloPeriodo,
  descreverPeriodo,
} from "../utils/periodosDashboard";

import { podeVisualizarRelatorios } from "../services/api";

import IndicadorCard from "../components/dashboard/IndicadorCard";
import GraficoFaturamento from "../components/dashboard/GraficoFaturamento";
import GraficoPagamentos from "../components/dashboard/GraficoPagamentos";
import GraficoModalidades from "../components/dashboard/GraficoModalidades";
import RankingProdutos from "../components/dashboard/RankingProdutos";
import OcupacaoMesas from "../components/dashboard/OcupacaoMesas";
import PedidosRecentes from "../components/dashboard/PedidosRecentes";
import FiltroPeriodo from "../components/dashboard/FiltroPeriodo";

import Button from "../components/ui/Button";

import "../styles/dashboard.css";

// =====================================================
// PIZZARIA PDV PRO
// DASHBOARD GERENCIAL E FINANCEIRO
// =====================================================

// =====================================================
// FORMATADORES
// =====================================================

function valorNumerico(valor) {
  if (
    valor === null ||
    valor === undefined ||
    valor === "" ||
    typeof valor === "boolean"
  ) {
    return null;
  }

  const convertido = Number(valor);

  return Number.isFinite(convertido) ? convertido : null;
}

function numero(valor) {
  const convertido = valorNumerico(valor);

  if (convertido === null) {
    return "—";
  }

  return convertido.toLocaleString("pt-BR", {
    maximumFractionDigits: 3,
  });
}

function dinheiro(valor) {
  const convertido = valorNumerico(valor);

  if (convertido === null) {
    return "—";
  }

  return convertido.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function corFinanceira(valor, padrao = "verde") {
  const convertido = valorNumerico(valor);

  if (convertido === null) {
    return "azul";
  }

  return convertido < 0 ? "vermelho" : padrao;
}

function objetoValido(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

// =====================================================
// ATALHOS OPERACIONAIS
// =====================================================

const ATALHOS = [
  {
    rota: "/pdv",
    titulo: "Nova venda",
    descricao: "Abrir ponto de venda",
    icone: ShoppingCart,
    cor: "verde",
  },
  {
    rota: "/mesas",
    titulo: "Gerenciar mesas",
    descricao: "Controle do salão",
    icone: UtensilsCrossed,
    cor: "laranja",
  },
  {
    rota: "/caixa",
    titulo: "Controle de caixa",
    descricao: "Movimento financeiro",
    icone: Wallet,
    cor: "azul",
  },
  {
    rota: "/produtos",
    titulo: "Produtos",
    descricao: "Gerenciar cardápio",
    icone: Package,
    cor: "roxo",
  },
  {
    rota: "/relatorios",
    titulo: "Relatórios",
    descricao: "Análise de resultados",
    icone: ChartNoAxesCombined,
    cor: "amarelo",
  },
];

// =====================================================
// DASHBOARD PRINCIPAL
// =====================================================

function DashboardGerencial() {
  // ===================================================
  // PERIODO SELECIONADO
  // ===================================================

  const [filtro, setFiltro] = useState(() => ({
    periodo: "HOJE",
    ...calcularPeriodo("HOJE"),
  }));

  const [secao, setSecao] = useState("geral");
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  const rotuloPeriodo = obterRotuloPeriodo(filtro.periodo);

  const descricaoPeriodo = descreverPeriodo(
    filtro.dataInicial,
    filtro.dataFinal,
  );

  // ===================================================
  // CONSULTA AO BACKEND
  // ===================================================

  const {
    dados: resposta,
    carregando,
    atualizando,
    erro,
    ultimaAtualizacao,
    atualizar,
  } = useDashboard({
    dataInicial: filtro.dataInicial,
    dataFinal: filtro.dataFinal,
  });

  // Evita apresentar dados de um periodo anterior
  // enquanto uma nova consulta esta em andamento.

  const periodoCorrespondente =
    objetoValido(resposta) &&
    resposta.dataInicial === filtro.dataInicial &&
    resposta.dataFinal === filtro.dataFinal;

  const dados = periodoCorrespondente ? resposta : null;

  const possuiDados = dados !== null;

  const consultando = carregando || atualizando;

  const caixaAberto =
    typeof dados?.caixaAberto === "boolean" ? dados.caixaAberto : null;

  // ===================================================
  // INDICADORES FINANCEIROS DO PERIODO
  // ===================================================

  const faturamentoBruto = dados?.faturamentoBrutoPeriodo ?? null;

  const faturamentoLiquido =
    dados?.faturamentoLiquidoPeriodo ?? dados?.faturamentoPeriodo ?? null;

  const totalEstornos = dados?.totalEstornosPeriodo ?? null;

  const pedidosEstornados = dados?.quantidadePedidosEstornadosPeriodo ?? null;

  const vendasPeriodo = dados?.vendasPeriodo ?? null;

  const ticketMedio = dados?.ticketMedioPeriodo ?? null;

  const mediaDiaria = dados?.mediaDiaria ?? null;

  // ===================================================
  // INDICADORES FINANCEIROS ATUAIS
  // ===================================================

  const faturamentoHoje =
    dados?.faturamentoLiquidoHoje ?? dados?.faturamentoHoje ?? null;

  const faturamentoMes =
    dados?.faturamentoLiquidoMes ?? dados?.faturamentoMes ?? null;

  const vendasHoje = dados?.vendasHoje ?? null;

  const vendasMes = dados?.vendasMes ?? null;

  const estornosHoje = dados?.totalEstornosHoje ?? null;

  const estornosMes = dados?.totalEstornosMes ?? null;

  // ===================================================
  // INDICADORES OPERACIONAIS
  // ===================================================

  const mesasTotal = dados?.mesas?.total ?? null;

  const mesasOcupadas = dados?.mesas?.ocupadas ?? null;

  const mesasLivres = dados?.mesas?.livres ?? null;

  // ===================================================
  // CARDS GERENCIAIS
  // ===================================================

  const indicadores = [
    {
      titulo: "Faturamento bruto",

      valor: dinheiro(faturamentoBruto),

      descricao: `${rotuloPeriodo} · Antes dos estornos`,

      icone: CircleDollarSign,

      cor: corFinanceira(faturamentoBruto),
    },

    {
      titulo: "Faturamento líquido",

      valor: dinheiro(faturamentoLiquido),

      descricao: `${rotuloPeriodo} · Após os estornos`,

      icone: Wallet,

      cor: corFinanceira(faturamentoLiquido),
    },

    {
      titulo: "Estornos no período",

      valor: dinheiro(totalEstornos),

      descricao: "Valores devolvidos registrados",

      icone: RotateCcw,

      cor: "vermelho",
    },

    {
      titulo: "Vendas realizadas",

      valor: numero(vendasPeriodo),

      descricao: "Pedidos com recebimentos positivos",

      icone: ShoppingCart,

      cor: "azul",
    },

    {
      titulo: "Ticket médio",

      valor: dinheiro(ticketMedio),

      descricao: "Faturamento bruto por venda",

      icone: ReceiptText,

      cor: "roxo",
    },

    {
      titulo: "Média diária",

      valor: dinheiro(mediaDiaria),

      descricao: "Faturamento líquido médio por dia",

      icone: TrendingUp,

      cor: corFinanceira(mediaDiaria, "amarelo"),
    },

    {
      titulo: "Pedidos estornados",

      valor: numero(pedidosEstornados),

      descricao: "Pedidos com estorno no período",

      icone: RotateCcw,

      cor: "vermelho",
    },

    {
      titulo: "Faturamento líquido de hoje",

      valor: dinheiro(faturamentoHoje),

      descricao: possuiDados
        ? `${numero(vendasHoje)} vendas hoje`
        : "Movimento financeiro atual",

      icone: Banknote,

      cor: corFinanceira(faturamentoHoje),
    },

    {
      titulo: "Faturamento líquido mensal",

      valor: dinheiro(faturamentoMes),

      descricao: possuiDados
        ? `${numero(vendasMes)} vendas neste mês`
        : "Movimento do mês atual",

      icone: TrendingUp,

      cor: corFinanceira(faturamentoMes, "azul"),
    },

    {
      titulo: "Estornos de hoje",

      valor: dinheiro(estornosHoje),

      descricao: "Estornos registrados hoje",

      icone: RotateCcw,

      cor: "vermelho",
    },

    {
      titulo: "Estornos do mês",

      valor: dinheiro(estornosMes),

      descricao: "Estornos registrados no mês atual",

      icone: ReceiptText,

      cor: "vermelho",
    },

    {
      titulo: "Mesas ocupadas",

      valor:
        mesasOcupadas !== null && mesasTotal !== null
          ? `${numero(mesasOcupadas)} / ${numero(mesasTotal)}`
          : "—",

      descricao:
        mesasLivres !== null
          ? `${numero(mesasLivres)} mesas disponíveis agora`
          : "Situação atual do salão",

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
            : "Nenhum turno aberto",

      icone: Wallet,

      cor: caixaAberto === null ? "azul" : caixaAberto ? "verde" : "vermelho",
    },
  ];

  // ===================================================
  // DADOS DOS GRAFICOS
  // ===================================================

  const evolucaoVendas = Array.isArray(dados?.evolucaoVendas)
    ? dados.evolucaoVendas
    : null;

  const porFormaPagamento = objetoValido(dados?.porFormaPagamento)
    ? dados.porFormaPagamento
    : null;

  const porModalidade = objetoValido(dados?.porModalidade)
    ? dados.porModalidade
    : null;

  const rankingProdutos = Array.isArray(dados?.maisVendidos)
    ? dados.maisVendidos
    : null;

  const pedidosRecentes = Array.isArray(dados?.pedidosRecentes)
    ? dados.pedidosRecentes
    : null;

  const ocupacaoMesas = objetoValido(dados?.mesas) ? dados.mesas : null;

  const dadosIncompletos =
    possuiDados &&
    (faturamentoBruto === null ||
      faturamentoLiquido === null ||
      totalEstornos === null ||
      pedidosEstornados === null ||
      vendasPeriodo === null ||
      ticketMedio === null ||
      mediaDiaria === null ||
      faturamentoHoje === null ||
      faturamentoMes === null ||
      estornosHoje === null ||
      estornosMes === null ||
      caixaAberto === null ||
      evolucaoVendas === null ||
      porFormaPagamento === null ||
      porModalidade === null ||
      rankingProdutos === null ||
      pedidosRecentes === null ||
      ocupacaoMesas === null);

  // ===================================================
  // INTERFACE PRINCIPAL
  // ===================================================

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <nav
          className="dashboard-header-acoes"
          aria-label="Seções do Dashboard"
        >
          {[
            ["geral", "Visão geral"],
            ["financeiro", "Financeiro"],
            ["operacional", "Operacional"],
          ].map(([id, titulo]) => (
            <Button
              key={id}
              tamanho="compacto"
              variante={secao === id ? "primario" : "secundario"}
              aria-pressed={secao === id}
              onClick={() => setSecao(id)}
            >
              {titulo}
            </Button>
          ))}
        </nav>
        <div className="dashboard-header-acoes">
          <Button
            tamanho="compacto"
            variante="secundario"
            aria-expanded={filtrosAbertos}
            aria-controls="dashboard-filtros"
            onClick={() => setFiltrosAbertos((valor) => !valor)}
          >
            {rotuloPeriodo} · {descricaoPeriodo} ·{" "}
            {filtrosAbertos ? "Ocultar filtros" : "Alterar período"}
          </Button>
          <Button
            tamanho="compacto"
            variante="sucesso"
            icone={RefreshCw}
            carregando={consultando}
            textoCarregando="Atualizando..."
            onClick={atualizar}
          >
            Atualizar
          </Button>
        </div>
        <div className="dashboard-status-atualizacao" role="status">
          <span
            className={
              "dashboard-status-dot" +
              (erro
                ? " erro"
                : consultando
                  ? " atualizando"
                  : possuiDados
                    ? " online"
                    : "")
            }
          />

          <span>
            {erro
              ? "Falha na atualização"
              : consultando
                ? "Consultando informações..."
                : dadosIncompletos
                  ? "Informações parcialmente disponíveis"
                  : possuiDados
                    ? "Dados atualizados"
                    : "Aguardando informações"}
          </span>

          {possuiDados && ultimaAtualizacao && (
            <small>
              Atualizado às {horaBrasil(ultimaAtualizacao)} · Auto: 60 s
            </small>
          )}
        </div>
      </header>

      <div id="dashboard-filtros" hidden={!filtrosAbertos}>
        <FiltroPeriodo
          periodo={filtro.periodo}
          dataInicial={filtro.dataInicial}
          dataFinal={filtro.dataFinal}
          aoAlterar={setFiltro}
          carregando={carregando}
        />
      </div>

      {/* TRATAMENTO DE ERROS */}

      {erro && (
        <div className="dashboard-erro" role="alert">
          <CircleAlert size={24} />

          <div>
            <strong>Não foi possível atualizar o Dashboard.</strong>

            <p>{erro}</p>

            {possuiDados && (
              <small>
                Os dados exibidos correspondem à última consulta bem-sucedida
                deste período.
              </small>
            )}
          </div>

          <button type="button" onClick={atualizar} disabled={consultando}>
            Tentar novamente
          </button>
        </div>
      )}

      {/* DADOS INCOMPLETOS */}

      {dadosIncompletos && (
        <div className="dashboard-erro" role="status">
          <CircleAlert size={24} />

          <div>
            <strong>Algumas informações estão indisponíveis.</strong>

            <p>
              Os valores não retornados pelo servidor são apresentados com um
              traço, evitando informações financeiras incorretas.
            </p>
          </div>
        </div>
      )}

      {/* INDICADORES FINANCEIROS */}

      <section
        className="dashboard-indicadores"
        aria-label="Indicadores financeiros e operacionais"
      >
        {(secao === "geral"
          ? indicadores.slice(0, 5)
          : secao === "financeiro"
            ? indicadores.slice(0, 11)
            : indicadores.slice(11)
        ).map((indicador) => (
          <IndicadorCard
            key={indicador.titulo}
            titulo={indicador.titulo}
            valor={indicador.valor}
            descricao={indicador.descricao}
            icone={indicador.icone}
            cor={indicador.cor}
            carregando={carregando && !possuiDados}
          />
        ))}
      </section>

      {/* ACESSO RAPIDO */}

      {secao === "operacional" && (
        <section
          className="dashboard-atalhos"
          aria-label="Atalhos operacionais"
        >
          {ATALHOS.map((atalho) => {
            const Icone = atalho.icone;

            return (
              <Link
                key={atalho.rota}
                to={atalho.rota}
                className="dashboard-atalho"
              >
                <div className={`dashboard-atalho-icone ${atalho.cor}`}>
                  <Icone size={23} strokeWidth={1.8} />
                </div>

                <div className="dashboard-atalho-dados">
                  <strong>{atalho.titulo}</strong>

                  <span>{atalho.descricao}</span>
                </div>

                <ArrowRight size={18} className="dashboard-atalho-seta" />
              </Link>
            );
          })}
        </section>
      )}

      {/* PAINEIS GERENCIAIS */}

      {(possuiDados || carregando) && (
        <>
          {/* ANALISE FINANCEIRA */}

          {secao !== "operacional" && (
            <section className="dashboard-grid-financeiro">
              {(evolucaoVendas !== null || carregando) && (
                <GraficoFaturamento
                  dados={evolucaoVendas ?? []}
                  carregando={carregando && !possuiDados}
                  periodo={rotuloPeriodo}
                  dataInicial={filtro.dataInicial}
                  dataFinal={filtro.dataFinal}
                  totalVendas={vendasPeriodo}
                />
              )}

              {(porFormaPagamento !== null || carregando) && (
                <GraficoPagamentos
                  dados={porFormaPagamento ?? {}}
                  carregando={carregando && !possuiDados}
                  periodo={rotuloPeriodo}
                />
              )}
            </section>
          )}

          {/* ANALISE OPERACIONAL */}
          {secao === "operacional" && (
            <>
              <section className="dashboard-grid-operacional">
                {(porModalidade !== null || carregando) && (
                  <GraficoModalidades
                    dados={porModalidade ?? {}}
                    carregando={carregando && !possuiDados}
                    periodo={rotuloPeriodo}
                  />
                )}

                {(ocupacaoMesas !== null || carregando) && (
                  <OcupacaoMesas
                    dados={ocupacaoMesas ?? {}}
                    carregando={carregando && !possuiDados}
                  />
                )}
              </section>

              {/* ANALISE DE DESEMPENHO */}

              <section className="dashboard-grid-desempenho">
                {(rankingProdutos !== null || carregando) && (
                  <RankingProdutos
                    dados={rankingProdutos ?? []}
                    carregando={carregando && !possuiDados}
                    periodo={rotuloPeriodo}
                  />
                )}

                {(pedidosRecentes !== null || carregando) && (
                  <PedidosRecentes
                    dados={pedidosRecentes ?? []}
                    carregando={carregando && !possuiDados}
                    periodo={rotuloPeriodo}
                  />
                )}
              </section>
            </>
          )}
        </>
      )}

      {secao === "geral" && (
        <section
          className="dashboard-grid-operacional"
          aria-label="Resumo operacional atual"
        >
          {indicadores.slice(11).map((indicador) => (
            <IndicadorCard
              key={indicador.titulo}
              titulo={indicador.titulo}
              valor={indicador.valor}
              descricao={indicador.descricao}
              icone={indicador.icone}
              cor={indicador.cor}
              carregando={carregando && !possuiDados}
            />
          ))}
        </section>
      )}
    </div>
  );
}

// =====================================================
// CONTROLE DE ACESSO AO DASHBOARD
// =====================================================

export default function Dashboard() {
  const autorizado = podeVisualizarRelatorios();

  if (!autorizado) {
    return (
      <div className="dashboard">
        <section className="dashboard-acesso-restrito">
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
