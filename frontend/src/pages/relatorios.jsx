import { useEffect, useState, useRef, useCallback } from "react";

import {
  BarChart3,
  CalendarDays,
  TrendingUp,
  Wallet,
  ShoppingCart,
  RotateCcw,
  ReceiptText,
  Banknote,
  CreditCard,
  QrCode,
  Ticket,
  Download,
  Printer,
  RefreshCw,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Trophy,
  ShieldAlert,
  Search,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";

import {
  relatoriosApi,
  resumoApi,
  mensagemErro,
  podeVisualizarRelatorios,
} from "../services/api";

import "../styles/relatorios.css";

// ==================================================
// CONFIGURACOES
// ==================================================

const FORMAS = [
  {
    chave: "DINHEIRO",
    nome: "Dinheiro",
    cor: "#22c55e",
    icone: Banknote,
  },
  {
    chave: "PIX",
    nome: "Pix",
    cor: "#2dd4bf",
    icone: QrCode,
  },
  {
    chave: "DEBITO",
    nome: "Débito",
    cor: "#3b82f6",
    icone: CreditCard,
  },
  {
    chave: "CREDITO",
    nome: "Crédito",
    cor: "#a855f7",
    icone: CreditCard,
  },
  {
    chave: "VOUCHER",
    nome: "Voucher",
    cor: "#fbbf24",
    icone: Ticket,
  },
];

// ==================================================
// FUNCOES AUXILIARES
// ==================================================

function dinheiro(valor) {
  if (
    valor === null ||
    valor === undefined ||
    valor === "" ||
    !Number.isFinite(Number(valor))
  ) {
    return "—";
  }

  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function numero(valor) {
  if (
    valor === null ||
    valor === undefined ||
    valor === "" ||
    !Number.isFinite(Number(valor))
  ) {
    return "—";
  }

  return Number(valor).toLocaleString("pt-BR", {
    maximumFractionDigits: 3,
  });
}

function dataLocal(data = new Date()) {
  const ano = data.getFullYear();

  const mes = String(data.getMonth() + 1).padStart(2, "0");

  const dia = String(data.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

function hoje() {
  return dataLocal();
}

function ontem() {
  const data = new Date();

  data.setDate(data.getDate() - 1);

  return dataLocal(data);
}

function dataBrasil(valor) {
  if (!valor) return "—";

  const partes = String(valor).slice(0, 10).split("-");

  if (partes.length !== 3) {
    return "—";
  }

  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function dataValida(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }

  const data = new Date(`${valor}T12:00:00`);

  return (
    !Number.isNaN(data.getTime()) &&
    dataLocal(data) === valor &&
    valor <= hoje()
  );
}

function valorNumerico(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return null;
  }

  const convertido = Number(valor);

  return Number.isFinite(convertido) ? convertido : null;
}

function asLista(dados) {
  if (Array.isArray(dados)) {
    return dados;
  }

  if (Array.isArray(dados?.content)) {
    return dados.content;
  }

  throw new Error("O servidor retornou uma lista inválida.");
}

// ==================================================
// EXPORTACAO CSV
// ==================================================

function campoCSV(valor) {
  let texto = String(valor ?? "");

  // Protecao contra formulas em planilhas.
  if (typeof valor === "string" && /^[\s]*[=+\-@]/.test(texto)) {
    texto = "'" + texto;
  }

  return `"${texto.replace(/"/g, '""')}"`;
}

function decimalCSV(valor) {
  const convertido = valorNumerico(valor);

  if (convertido === null) {
    return "";
  }

  return convertido.toFixed(2).replace(".", ",");
}

function baixarCSV(nome, linhas) {
  const conteudo =
    "\uFEFF" +
    linhas.map((linha) => linha.map(campoCSV).join(";")).join("\r\n");

  const arquivo = new Blob([conteudo], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(arquivo);

  const link = document.createElement("a");

  link.href = url;
  link.download = nome;

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

// ==================================================
// COMPONENTES AUXILIARES
// ==================================================

function Indicador({ titulo, valor, descricao, icone: Icone, cor = "neutro" }) {
  return (
    <div className={`rel-indicador rel-cor-${cor}`}>
      <div className="rel-indicador-topo">
        <span>{titulo}</span>

        {Icone && (
          <div className="rel-indicador-icone">
            <Icone size={21} />
          </div>
        )}
      </div>

      <strong>{valor}</strong>

      {descricao && <small>{descricao}</small>}
    </div>
  );
}

function TituloPainel({ icone: Icone, titulo, descricao }) {
  return (
    <div className="rel-painel-titulo">
      {Icone && <Icone size={22} />}

      <div>
        <h2>{titulo}</h2>

        {descricao && <p>{descricao}</p>}
      </div>
    </div>
  );
}

function LinhaFinanceira({ titulo, valor, destaque = false }) {
  return (
    <div
      className={
        "rel-linha-financeira" + (destaque ? " rel-linha-destaque" : "")
      }
    >
      <span>{titulo}</span>

      <strong>{valor}</strong>
    </div>
  );
}

function TooltipFinanceiro({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rel-tooltip">
      <strong>{label}</strong>

      <span>{dinheiro(payload[0].value)}</span>
    </div>
  );
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function Relatorios() {
  const autorizado = podeVisualizarRelatorios();

  const [data, setData] = useState(hoje());
  const [aba, setAba] = useState("GERAL");

  const [dataConsultada, setDataConsultada] = useState(null);

  const [resumo, setResumo] = useState(null);

  const [modalidades, setModalidades] = useState(null);

  const [maisVendidos, setMaisVendidos] = useState([]);

  const [erro, setErro] = useState("");

  const [aviso, setAviso] = useState("");

  const [carregando, setCarregando] = useState(false);

  const [buscaProduto, setBuscaProduto] = useState("");

  const [ordenacao, setOrdenacao] = useState("QUANTIDADE");

  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null);

  const consultaId = useRef(0);

  const montado = useRef(false);

  // ==================================================
  // CONSULTA DOS RELATORIOS
  // ==================================================

  const buscar = useCallback(
    async (dataSelecionada) => {
      if (!autorizado) return;

      if (!dataValida(dataSelecionada)) {
        setErro("Selecione uma data válida, não futura.");
        return;
      }

      const idConsulta = ++consultaId.current;

      setCarregando(true);
      setErro("");
      setAviso("");

      setResumo(null);
      setModalidades(null);
      setMaisVendidos([]);
      setDataConsultada(null);
      setUltimaAtualizacao(null);

      try {
        const resultados = await Promise.allSettled([
          relatoriosApi.vendas(dataSelecionada),

          relatoriosApi.maisVendidos(dataSelecionada),

          resumoApi.dia(dataSelecionada),
        ]);

        if (!montado.current || consultaId.current !== idConsulta) {
          return;
        }

        const [vendas, ranking, operacional] = resultados;

        const falhas = [];

        if (
          vendas.status === "fulfilled" &&
          vendas.value &&
          typeof vendas.value === "object" &&
          !Array.isArray(vendas.value)
        ) {
          setResumo(vendas.value);
        } else {
          falhas.push("Não foi possível consultar o relatório financeiro.");
        }

        if (ranking.status === "fulfilled") {
          try {
            setMaisVendidos(asLista(ranking.value));
          } catch (e) {
            falhas.push(mensagemErro(e));
          }
        } else {
          falhas.push("Ranking de produtos indisponível.");
        }

        if (operacional.status === "fulfilled") {
          setModalidades(operacional.value);
        } else {
          falhas.push("Vendas por modalidade indisponíveis.");
        }

        setDataConsultada(dataSelecionada);

        setUltimaAtualizacao(new Date());

        if (falhas.length > 0) {
          setAviso(falhas.join(" "));
        }
      } catch (e) {
        if (montado.current && consultaId.current === idConsulta) {
          setErro(mensagemErro(e));
        }
      } finally {
        if (montado.current && consultaId.current === idConsulta) {
          setCarregando(false);
        }
      }
    },
    [autorizado],
  );

  useEffect(() => {
    montado.current = true;

    if (autorizado) {
      buscar(hoje());
    }

    return () => {
      montado.current = false;

      consultaId.current++;
    };
  }, [autorizado, buscar]);

  function selecionarData(valor) {
    setData(valor);

    buscar(valor);
  }

  function consultar(evento) {
    evento.preventDefault();

    buscar(data);
  }

  // ==================================================
  // INDICADORES FINANCEIROS
  // ==================================================

  const faturamentoBruto = resumo?.faturamentoBruto ?? null;

  const faturamentoLiquido =
    resumo?.faturamentoLiquido ?? resumo?.faturamento ?? null;

  const totalEstornos = resumo?.totalEstornos ?? null;

  const quantidadeVendas = resumo?.quantidadeVendas ?? null;

  const ticketMedio = resumo?.ticketMedio ?? null;

  const quantidadeEstornados = resumo?.quantidadePedidosEstornados ?? null;

  const porForma = resumo?.porFormaPagamento ?? resumo?.porForma ?? {};

  const formasPagamento = FORMAS.map((forma) => ({
    ...forma,

    valor: valorNumerico(porForma[forma.chave]),
  }));

  const dadosGraficoPagamento = formasPagamento.filter(
    (forma) => forma.valor !== null,
  );

  const dadosModalidades = [
    {
      nome: "Balcão",
      valor: valorNumerico(modalidades?.totalBalcao),
      cor: "#3b82f6",
    },

    {
      nome: "Mesas",
      valor: valorNumerico(modalidades?.totalMesa),
      cor: "#22c55e",
    },

    {
      nome: "Delivery",
      valor: valorNumerico(modalidades?.totalDelivery),
      cor: "#f59e0b",
    },
  ];

  const dadosGraficoModalidades = dadosModalidades.filter(
    (item) => item.valor !== null,
  );

  // ==================================================
  // RANKING DE PRODUTOS
  // ==================================================

  const rankingCompleto = maisVendidos
    .map((produto) => ({
      ...produto,

      nome:
        produto.produtoNome || produto.nome || `Produto ${produto.produtoId}`,

      quantidade: valorNumerico(
        produto.quantidadeVendida ?? produto.quantidade,
      ),

      valor: valorNumerico(produto.valorTotal ?? produto.total),
    }))
    .sort((a, b) => {
      if (ordenacao === "VALOR") {
        return (b.valor ?? 0) - (a.valor ?? 0);
      }

      return (b.quantidade ?? 0) - (a.quantidade ?? 0);
    })
    .map((produto, indice) => ({
      ...produto,

      posicao: indice + 1,
    }));

  const rankingFiltrado = rankingCompleto.filter((produto) =>
    produto.nome.toLowerCase().includes(buscaProduto.trim().toLowerCase()),
  );

  const dadosRanking = rankingCompleto
    .filter((produto) => {
      return ordenacao === "VALOR"
        ? produto.valor !== null
        : produto.quantidade !== null;
    })
    .slice(0, 10)
    .map((produto) => ({
      nome: produto.nome,

      valor: ordenacao === "VALOR" ? produto.valor : produto.quantidade,
    }));

  // ==================================================
  // EXPORTACAO DO RELATORIO
  // ==================================================

  const podeExportar =
    autorizado &&
    !carregando &&
    !!resumo &&
    !!dataConsultada &&
    data === dataConsultada;

  function exportarRelatorio() {
    if (!podeExportar) return;

    const linhas = [
      ["PIZZARIA PDV PRO"],

      ["Relatório financeiro diário"],

      ["Data", dataBrasil(dataConsultada)],

      ["Regime financeiro", "Caixa"],

      [],

      ["INDICADORES FINANCEIROS"],

      ["Indicador", "Valor"],

      ["Faturamento bruto", decimalCSV(faturamentoBruto)],

      ["Estornos", decimalCSV(totalEstornos)],

      ["Faturamento líquido", decimalCSV(faturamentoLiquido)],

      ["Quantidade de vendas", quantidadeVendas ?? ""],

      ["Ticket médio", decimalCSV(ticketMedio)],

      ["Pedidos estornados", quantidadeEstornados ?? ""],

      ["Troco devolvido", decimalCSV(resumo.trocoTotal)],

      [],

      ["FORMAS DE PAGAMENTO"],

      ["Forma", "Valor líquido"],

      ...formasPagamento.map((forma) => [forma.nome, decimalCSV(forma.valor)]),

      [],

      ["VENDAS POR MODALIDADE"],

      ["Modalidade", "Valor"],

      ...dadosModalidades.map((item) => [item.nome, decimalCSV(item.valor)]),

      [],

      ["MOVIMENTACOES DE CAIXA"],

      ["Sangrias", decimalCSV(resumo.sangrias)],

      ["Suprimentos", decimalCSV(resumo.suprimentos)],

      ["Movimentações", resumo.movimentacoesCaixa ?? ""],

      [],

      ["RANKING DE PRODUTOS"],

      ["Posição", "Produto", "Quantidade", "Valor total"],

      ...rankingCompleto.map((produto) => [
        produto.posicao,

        produto.nome,

        produto.quantidade ?? "",

        decimalCSV(produto.valor),
      ]),
    ];

    if (aviso) {
      linhas.push([], ["Aviso", aviso]);
    }

    baixarCSV(`relatorio-${dataConsultada}.csv`, linhas);
  }

  function imprimirRelatorio() {
    if (!podeExportar) return;

    window.print();
  }

  // ==================================================
  // CONTROLE DE ACESSO
  // ==================================================

  if (!autorizado) {
    return (
      <div className="rel-premium">
        <div className="rel-acesso-negado">
          <ShieldAlert size={48} />

          <h2>Acesso restrito</h2>

          <p>
            Você não possui permissão para visualizar relatórios gerenciais.
          </p>
        </div>
      </div>
    );
  }

  // ==================================================
  // INTERFACE PRINCIPAL
  // ==================================================

  return (
    <div className="rel-premium">
      {/* CABECALHO */}

      <header className="rel-header">
        <div className="rel-identidade">
          <div className="rel-header-icone">
            <BarChart3 size={28} />
          </div>

          <div>
            <h1>Relatórios gerenciais</h1>

            <p>Desempenho comercial e controle financeiro da pizzaria</p>
          </div>
        </div>

        <div className="rel-header-acoes rel-nao-imprimir">
          <button
            type="button"
            className="rel-btn rel-btn-secundario"
            disabled={!podeExportar}
            onClick={imprimirRelatorio}
          >
            <Printer size={18} />
            Imprimir
          </button>

          <button
            type="button"
            className="rel-btn rel-btn-verde"
            disabled={!podeExportar}
            onClick={exportarRelatorio}
          >
            <Download size={18} />
            Exportar CSV
          </button>
        </div>
      </header>

      {/* FILTRO DE DATA */}

      <form className="rel-painel rel-nao-imprimir" onSubmit={consultar}>
        <TituloPainel
          icone={CalendarDays}
          titulo="Período de consulta"
          descricao="Selecione a data do movimento financeiro"
        />

        <div className="rel-filtros">
          <div className="rel-atalhos">
            <button
              type="button"
              className={
                "rel-btn rel-btn-secundario" +
                (data === hoje() ? " rel-btn-ativo" : "")
              }
              disabled={carregando}
              onClick={() => selecionarData(hoje())}
            >
              Hoje
            </button>

            <button
              type="button"
              className={
                "rel-btn rel-btn-secundario" +
                (data === ontem() ? " rel-btn-ativo" : "")
              }
              disabled={carregando}
              onClick={() => selecionarData(ontem())}
            >
              Ontem
            </button>
          </div>

          <label className="rel-campo">
            <span>Data do relatório</span>

            <input
              type="date"
              required
              max={hoje()}
              value={data}
              disabled={carregando}
              onChange={(e) => setData(e.target.value)}
            />
          </label>

          <button
            type="submit"
            className="rel-btn rel-btn-azul"
            disabled={carregando}
          >
            <RefreshCw size={18} className={carregando ? "rel-girando" : ""} />

            {carregando ? "Consultando..." : "Consultar"}
          </button>
        </div>
      </form>

      {/* MENSAGENS */}

      {erro && (
        <div className="rel-alerta rel-alerta-erro" role="alert">
          <AlertTriangle size={20} />

          <span>{erro}</span>
        </div>
      )}

      {aviso && (
        <div className="rel-alerta rel-alerta-atencao" role="status">
          <AlertTriangle size={20} />

          <span>{aviso}</span>
        </div>
      )}

      {dataConsultada && data !== dataConsultada && (
        <div className="rel-alerta rel-alerta-atencao">
          <AlertTriangle size={20} />

          <span>
            A data foi alterada. Clique em Consultar para atualizar o relatório.
          </span>
        </div>
      )}

      {carregando && (
        <div className="rel-carregamento" role="status">
          <RefreshCw size={28} className="rel-girando" />

          <span>Consultando informações financeiras...</span>
        </div>
      )}

      {/* IDENTIFICACAO DO RELATORIO */}

      {dataConsultada && (
        <div className="rel-periodo-info">
          <div>
            <CalendarDays size={17} />

            <strong>Movimento de {dataBrasil(dataConsultada)}</strong>
          </div>

          <span>
            {ultimaAtualizacao &&
              `Consultado às ${ultimaAtualizacao.toLocaleTimeString("pt-BR")}`}
          </span>
        </div>
      )}

      <style>{`
        @media screen {
          .rel-premium .rel-aba-inativa { display: none !important; }
          .rel-premium .rel-abas { display: flex; flex-wrap: wrap; gap: 6px; }
        }
        @media print {
          .rel-premium .rel-abas { display: none !important; }
        }
      `}</style>
      <nav
        className="rel-abas rel-nao-imprimir"
        aria-label="Seções dos relatórios"
      >
        {[
          ["GERAL", "Visão geral", BarChart3],
          ["FINANCEIRO", "Financeiro", Wallet],
          ["CAIXA", "Caixa", Banknote],
          ["PRODUTOS", "Produtos", Trophy],
        ].map(([id, titulo, Icone]) => (
          <button
            key={id}
            type="button"
            className={
              "rel-btn rel-btn-secundario" +
              (aba === id ? " rel-btn-ativo" : "")
            }
            aria-pressed={aba === id}
            onClick={() => setAba(id)}
          >
            <Icone size={16} /> {titulo}
          </button>
        ))}
      </nav>
      {!carregando && dataConsultada && !resumo && aba !== "PRODUTOS" && (
        <div className="rel-vazio">
          Relatório financeiro indisponível. Consulte novamente.
        </div>
      )}
      {/* INDICADORES */}

      {resumo && (
        <>
          <section
            className={
              "rel-indicadores" + (aba === "GERAL" ? "" : " rel-aba-inativa")
            }
          >
            <Indicador
              titulo="Faturamento bruto"
              valor={dinheiro(faturamentoBruto)}
              descricao="Recebimentos antes dos estornos"
              icone={TrendingUp}
              cor="verde"
            />

            <Indicador
              titulo="Estornos"
              valor={dinheiro(totalEstornos)}
              descricao="Valores estornados na data"
              icone={RotateCcw}
              cor="vermelho"
            />

            <Indicador
              titulo="Faturamento líquido"
              valor={dinheiro(faturamentoLiquido)}
              descricao="Recebimentos menos estornos"
              icone={Wallet}
              cor="azul"
            />

            <Indicador
              titulo="Vendas realizadas"
              valor={numero(quantidadeVendas)}
              descricao="Pedidos com recebimentos"
              icone={ShoppingCart}
            />

            <Indicador
              titulo="Ticket médio"
              valor={dinheiro(ticketMedio)}
              descricao="Média bruta por venda"
              icone={ReceiptText}
              cor="amarelo"
            />

            <Indicador
              titulo="Pedidos estornados"
              valor={numero(quantidadeEstornados)}
              descricao="Estornos registrados na data"
              icone={RotateCcw}
              cor="vermelho"
            />
          </section>

          {/* GRAFICOS FINANCEIROS */}

          <section
            className={
              "rel-graficos-grid" + (aba === "GERAL" ? "" : " rel-aba-inativa")
            }
          >
            <div className="rel-painel">
              <TituloPainel
                icone={CreditCard}
                titulo="Recebimentos por pagamento"
                descricao="Valores líquidos por forma de pagamento"
              />

              <div className="rel-grafico">
                {dadosGraficoPagamento.length > 0 ? (
                  <ResponsiveContainer width="100%" height={210}>
                    <BarChart
                      data={dadosGraficoPagamento}
                      margin={{
                        top: 15,
                        right: 10,
                        left: 5,
                        bottom: 5,
                      }}
                    >
                      <CartesianGrid
                        stroke="#30333a"
                        strokeDasharray="3 3"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="nome"
                        stroke="#9ca3af"
                        tick={{ fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />

                      <YAxis
                        stroke="#9ca3af"
                        tick={{ fontSize: 10 }}
                        width={85}
                        tickFormatter={dinheiro}
                        axisLine={false}
                        tickLine={false}
                      />

                      <Tooltip
                        content={<TooltipFinanceiro />}
                        cursor={{
                          fill: "rgba(255,255,255,0.04)",
                        }}
                      />

                      <Bar
                        dataKey="valor"
                        maxBarSize={48}
                        isAnimationActive={false}
                      >
                        {dadosGraficoPagamento.map((item) => (
                          <Cell
                            key={item.chave}
                            fill={item.valor < 0 ? "#ef4444" : item.cor}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="rel-vazio">
                    Dados financeiros indisponíveis.
                  </div>
                )}
              </div>
            </div>

            <div className="rel-painel">
              <TituloPainel
                icone={ShoppingCart}
                titulo="Vendas por modalidade"
                descricao="Balcão, mesas e delivery"
              />

              <div className="rel-grafico">
                {dadosGraficoModalidades.length > 0 ? (
                  <ResponsiveContainer width="100%" height={210}>
                    <BarChart
                      data={dadosGraficoModalidades}
                      margin={{
                        top: 15,
                        right: 10,
                        left: 5,
                        bottom: 5,
                      }}
                    >
                      <CartesianGrid
                        stroke="#30333a"
                        strokeDasharray="3 3"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="nome"
                        stroke="#9ca3af"
                        tick={{ fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />

                      <YAxis
                        stroke="#9ca3af"
                        width={85}
                        tick={{ fontSize: 10 }}
                        tickFormatter={dinheiro}
                        axisLine={false}
                        tickLine={false}
                      />

                      <Tooltip
                        content={<TooltipFinanceiro />}
                        cursor={{
                          fill: "rgba(255,255,255,0.04)",
                        }}
                      />

                      <Bar
                        dataKey="valor"
                        maxBarSize={65}
                        isAnimationActive={false}
                      >
                        {dadosGraficoModalidades.map((item) => (
                          <Cell
                            key={item.nome}
                            fill={item.valor < 0 ? "#ef4444" : item.cor}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="rel-vazio">Modalidades indisponíveis.</div>
                )}
              </div>
            </div>
          </section>

          {/* DETALHAMENTO POR PAGAMENTO */}

          <section
            className={
              "rel-painel" + (aba === "FINANCEIRO" ? "" : " rel-aba-inativa")
            }
          >
            <TituloPainel
              icone={CreditCard}
              titulo="Detalhamento dos recebimentos"
              descricao="Valores líquidos registrados no período"
            />

            <div className="rel-pagamentos-grid">
              {formasPagamento.map((forma) => {
                const Icone = forma.icone;

                return (
                  <div className="rel-pagamento-card" key={forma.chave}>
                    <div
                      className="rel-pagamento-icone"
                      style={{
                        color: forma.cor,
                      }}
                    >
                      <Icone size={24} />
                    </div>

                    <span>{forma.nome}</span>

                    <strong className={forma.valor < 0 ? "rel-negativo" : ""}>
                      {dinheiro(forma.valor)}
                    </strong>
                  </div>
                );
              })}
            </div>
          </section>

          {/* MOVIMENTACOES FINANCEIRAS */}

          <section
            className={
              "rel-painel" + (aba === "CAIXA" ? "" : " rel-aba-inativa")
            }
          >
            <TituloPainel
              icone={Wallet}
              titulo="Movimentações de caixa"
              descricao="Entradas e retiradas operacionais"
            />

            <div className="rel-movimentos-grid">
              <Indicador
                titulo="Sangrias"
                valor={dinheiro(resumo.sangrias)}
                descricao="Retiradas de dinheiro"
                icone={ArrowDownCircle}
                cor="vermelho"
              />

              <Indicador
                titulo="Suprimentos"
                valor={dinheiro(resumo.suprimentos)}
                descricao="Reforços de dinheiro"
                icone={ArrowUpCircle}
                cor="verde"
              />

              <Indicador
                titulo="Troco devolvido"
                valor={dinheiro(resumo.trocoTotal)}
                descricao="Trocos registrados nas vendas"
                icone={Banknote}
                cor="amarelo"
              />

              <Indicador
                titulo="Movimentações"
                valor={numero(resumo.movimentacoesCaixa)}
                descricao="Registros operacionais"
                icone={ReceiptText}
              />
            </div>
          </section>

          {/* RESUMO CONSOLIDADO */}

          <section
            className={
              "rel-painel" + (aba === "FINANCEIRO" ? "" : " rel-aba-inativa")
            }
          >
            <TituloPainel
              icone={ReceiptText}
              titulo="Resumo financeiro consolidado"
              descricao="Apuração diária pelo regime de caixa"
            />

            <div className="rel-financeiro-lista">
              <LinhaFinanceira
                titulo="Recebimentos brutos"
                valor={dinheiro(faturamentoBruto)}
              />

              <LinhaFinanceira
                titulo="Estornos registrados"
                valor={dinheiro(totalEstornos)}
              />

              <LinhaFinanceira
                titulo="Faturamento líquido"
                valor={dinheiro(faturamentoLiquido)}
                destaque
              />

              <LinhaFinanceira
                titulo="Quantidade de vendas"
                valor={numero(quantidadeVendas)}
              />

              <LinhaFinanceira
                titulo="Ticket médio bruto"
                valor={dinheiro(ticketMedio)}
              />

              <LinhaFinanceira
                titulo="Registros de pagamento"
                valor={numero(resumo.quantidadePagamentos)}
              />
            </div>

            <p className="rel-texto-secundario">
              Sangrias e suprimentos são movimentações de dinheiro e não compõem
              o faturamento de vendas.
            </p>
          </section>
        </>
      )}

      {/* RANKING DE PRODUTOS */}

      {dataConsultada && !carregando && (
        <section
          className={
            "rel-painel" + (aba === "PRODUTOS" ? "" : " rel-aba-inativa")
          }
        >
          <div className="rel-painel-cabecalho">
            <TituloPainel
              icone={Trophy}
              titulo="Produtos mais vendidos"
              descricao="Desempenho dos produtos na data consultada"
            />

            <select
              className="rel-select rel-nao-imprimir"
              aria-label="Ordenação do ranking"
              value={ordenacao}
              onChange={(e) => setOrdenacao(e.target.value)}
            >
              <option value="QUANTIDADE">Maior quantidade</option>

              <option value="VALOR">Maior valor</option>
            </select>
          </div>

          {dadosRanking.length > 0 && (
            <div className="rel-grafico-ranking">
              <ResponsiveContainer
                width="100%"
                height={Math.max(160, dadosRanking.length * 30 + 35)}
              >
                <BarChart
                  data={dadosRanking}
                  layout="vertical"
                  margin={{
                    top: 10,
                    right: 20,
                    bottom: 10,
                    left: 10,
                  }}
                >
                  <CartesianGrid
                    stroke="#30333a"
                    strokeDasharray="3 3"
                    horizontal={false}
                  />

                  <XAxis
                    type="number"
                    stroke="#9ca3af"
                    tick={{ fontSize: 11 }}
                    tickFormatter={ordenacao === "VALOR" ? dinheiro : numero}
                  />

                  <YAxis
                    type="category"
                    dataKey="nome"
                    width={115}
                    stroke="#9ca3af"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(nome) =>
                      nome.length > 18 ? nome.slice(0, 18) + "…" : nome
                    }
                  />

                  <Tooltip
                    formatter={(valor) => [
                      ordenacao === "VALOR" ? dinheiro(valor) : numero(valor),

                      ordenacao === "VALOR" ? "Valor total" : "Quantidade",
                    ]}
                    contentStyle={{
                      background: "#202227",
                      border: "1px solid #30333a",
                      borderRadius: 10,
                      color: "#f8fafc",
                    }}
                    itemStyle={{
                      color: "#f8fafc",
                    }}
                    cursor={{
                      fill: "rgba(255,255,255,0.04)",
                    }}
                  />

                  <Bar
                    dataKey="valor"
                    fill="#22c55e"
                    maxBarSize={25}
                    radius={[0, 5, 5, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="rel-busca rel-nao-imprimir">
            <Search size={18} />

            <input
              type="search"
              aria-label="Pesquisar produto"
              placeholder="Pesquisar produto..."
              value={buscaProduto}
              onChange={(e) => setBuscaProduto(e.target.value)}
            />
          </div>

          <div className="rel-tabela-scroll">
            <table className="rel-tabela">
              <thead>
                <tr>
                  <th>Posição</th>
                  <th>Produto</th>
                  <th>Quantidade vendida</th>
                  <th>Valor total</th>
                </tr>
              </thead>

              <tbody>
                {rankingFiltrado.length === 0 && (
                  <tr>
                    <td colSpan={4} className="rel-tabela-vazio">
                      Nenhum produto disponível para esta consulta.
                    </td>
                  </tr>
                )}

                {rankingFiltrado.map((produto) => (
                  <tr key={produto.produtoId}>
                    <td>
                      <span
                        className={
                          "rel-posicao" +
                          (produto.posicao <= 3 ? " rel-posicao-destaque" : "")
                        }
                      >
                        {produto.posicao}º
                      </span>
                    </td>

                    <td>
                      <strong>{produto.nome}</strong>
                    </td>

                    <td>{numero(produto.quantidade)}</td>

                    <td className="rel-valor-tabela">
                      {dinheiro(produto.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="rel-texto-secundario">
            O ranking apresenta os valores dos produtos conforme os critérios do
            servidor. Não representa necessariamente o faturamento líquido do
            período.
          </p>
        </section>
      )}

      {/* RODAPE */}

      <footer className="rel-rodape">
        <span>PIZZARIA PDV PRO</span>

        <span>Relatórios financeiros e gerenciais</span>
      </footer>
    </div>
  );
}
