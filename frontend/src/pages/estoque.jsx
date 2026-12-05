import { useCallback, useEffect, useRef, useState } from "react";

import { Link } from "react-router-dom";

import {
  Package,
  Boxes,
  AlertTriangle,
  PackageX,
  CircleDollarSign,
  ArrowDownCircle,
  ArrowUpCircle,
  SlidersHorizontal,
  RefreshCw,
  Search,
  History,
  ClipboardList,
  ShieldAlert,
  CheckCircle2,
  Clock3,
  ArrowRight,
  RotateCcw,
} from "lucide-react";

import api, {
  estoqueApi,
  mensagemErro,
  podeMovimentarEstoque,
} from "../services/api";

import ModalEstoque from "../components/modals/ModalEstoque";

import "../styles/estoque.css";

// =====================================================
// PIZZARIA PDV PRO
// GESTAO PROFISSIONAL DE ESTOQUE
// =====================================================

const INTERVALO_ATUALIZACAO = 30000;

const REGISTROS_POR_PAGINA = 20;

const TIPOS_MOVIMENTACAO = {
  ENTRADA: {
    nome: "Entrada",
    cor: "verde",
    icone: ArrowDownCircle,
  },

  SAIDA: {
    nome: "Saída",
    cor: "vermelho",
    icone: ArrowUpCircle,
  },

  AJUSTE: {
    nome: "Ajuste",
    cor: "amarelo",
    icone: SlidersHorizontal,
  },

  VENDA: {
    nome: "Venda",
    cor: "azul",
    icone: ArrowUpCircle,
  },

  ESTORNO: {
    nome: "Estorno",
    cor: "roxo",
    icone: RotateCcw,
  },
};

// =====================================================
// FUNCOES AUXILIARES
// =====================================================

function numero(valor) {
  if (
    valor === null ||
    valor === undefined ||
    typeof valor === "boolean" ||
    (typeof valor !== "number" && typeof valor !== "string") ||
    String(valor).trim() === ""
  ) {
    return null;
  }

  const resultado = Number(valor);

  return Number.isFinite(resultado) ? resultado : null;
}

function quantidade(valor) {
  const n = numero(valor);

  if (n === null) {
    return "—";
  }

  return n.toLocaleString("pt-BR", {
    maximumFractionDigits: 3,
  });
}

function dinheiro(valor) {
  const n = numero(valor);

  if (n === null) {
    return "—";
  }

  return n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function dataHora(valor) {
  if (!valor) {
    return "—";
  }

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "—";
  }

  return data.toLocaleString("pt-BR");
}

function hora(valor) {
  if (!valor) {
    return "—";
  }

  return valor.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function normalizarTexto(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function obterLista(resposta) {
  if (Array.isArray(resposta)) {
    return resposta;
  }

  if (Array.isArray(resposta?.content)) {
    return resposta.content;
  }

  throw new Error("O servidor retornou uma listagem inválida.");
}

function estoqueControlado(produto) {
  return produto?.controlaEstoque === true;
}

function produtoAtivo(produto) {
  return produto?.ativo === true;
}

function obterSituacao(produto) {
  if (!produtoAtivo(produto)) {
    return "INATIVO";
  }

  if (!estoqueControlado(produto)) {
    return "SEM_CONTROLE";
  }

  const saldo = numero(produto.estoque);

  const minimo = numero(produto.estoqueMinimo);

  if (saldo === null || minimo === null || saldo < 0 || minimo < 0) {
    return "INDISPONIVEL";
  }

  if (saldo === 0) {
    return "ZERADO";
  }

  if (saldo <= minimo) {
    return "BAIXO";
  }

  return "NORMAL";
}

const SITUACOES = {
  NORMAL: {
    nome: "Normal",
    cor: "verde",
  },

  BAIXO: {
    nome: "Estoque baixo",
    cor: "amarelo",
  },

  ZERADO: {
    nome: "Zerado",
    cor: "vermelho",
  },

  INATIVO: {
    nome: "Inativo",
    cor: "cinza",
  },

  SEM_CONTROLE: {
    nome: "Sem controle",
    cor: "cinza",
  },

  INDISPONIVEL: {
    nome: "Saldo indisponível",
    cor: "vermelho",
  },
};

function valorEstoqueProduto(produto) {
  const saldo = numero(produto.estoque);

  const custo = numero(produto.custo);

  if (saldo === null || custo === null || saldo < 0 || custo < 0) {
    return null;
  }

  return saldo * custo;
}

// =====================================================
// COMPONENTE DE INDICADOR
// =====================================================

function Indicador({
  titulo,
  valor,
  descricao,
  icone: Icone,
  cor = "azul",
  carregando = false,
  aoFiltrar,
  selecionado = false,
}) {
  const Tag = aoFiltrar ? "button" : "article";
  return (
    <Tag
      className={`est-indicador est-indicador-horizontal ${cor}`}
      title={descricao}
      aria-label={`${titulo}: ${carregando ? "Carregando" : valor}. ${descricao}`}
      {...(aoFiltrar
        ? {
            type: "button",
            onClick: aoFiltrar,
            disabled: carregando,
            "aria-pressed": selecionado,
            style: {
              textAlign: "left",
              cursor: "pointer",
              outline: selecionado ? "2px solid currentColor" : undefined,
              color: "var(--est-cor)",
            },
          }
        : {})}
    >
      <div className="est-indicador-topo">
        <span>{titulo}</span>

        <div className="est-indicador-icone">
          <Icone size={22} />
        </div>
      </div>

      <strong>{carregando ? "..." : valor}</strong>
    </Tag>
  );
}

// =====================================================
// PAGINA PRINCIPAL
// =====================================================

export default function Estoque() {
  const autorizado = podeMovimentarEstoque();

  // ===================================================
  // ESTADOS
  // ===================================================

  const [produtos, setProdutos] = useState([]);

  const [categorias, setCategorias] = useState([]);

  const [historico, setHistorico] = useState([]);

  const [produtosDisponiveis, setProdutosDisponiveis] = useState(false);

  const [historicoDisponivel, setHistoricoDisponivel] = useState(false);

  const [carregando, setCarregando] = useState(true);

  const [atualizando, setAtualizando] = useState(false);

  const [erro, setErro] = useState("");

  const [sucesso, setSucesso] = useState("");

  useEffect(() => {
    if (!sucesso) return;
    const timer = setTimeout(() => setSucesso(""), 3500);
    return () => clearTimeout(timer);
  }, [sucesso]);

  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null);

  const [aba, setAba] = useState("INVENTARIO");

  const [busca, setBusca] = useState("");

  const [categoriaFiltro, setCategoriaFiltro] = useState("");

  const [situacaoFiltro, setSituacaoFiltro] = useState("TODOS");

  const [buscaHistorico, setBuscaHistorico] = useState("");

  const [tipoHistorico, setTipoHistorico] = useState("TODOS");

  const [produtoHistorico, setProdutoHistorico] = useState("");

  const [dataInicial, setDataInicial] = useState("");

  const [dataFinal, setDataFinal] = useState("");

  const [paginaInventario, setPaginaInventario] = useState(1);

  const [paginaHistorico, setPaginaHistorico] = useState(1);

  const [modal, setModal] = useState(null);

  const montado = useRef(false);

  const requisicao = useRef(null);

  const sequencia = useRef(0);

  const modalAberto = useRef(false);

  // ===================================================
  // CARREGAMENTO DOS DADOS
  // ===================================================

  const carregarTudo = useCallback(async (forcar = false) => {
    if (!podeMovimentarEstoque()) {
      return false;
    }

    if (requisicao.current && !forcar) {
      return requisicao.current;
    }

    const id = ++sequencia.current;

    setAtualizando(true);

    const consulta = (async () => {
      const resultados = await Promise.allSettled([
        api.get("/produtos"),
        api.get("/categorias"),
        estoqueApi.historico(),
      ]);

      if (!montado.current || id !== sequencia.current) {
        return false;
      }

      const falhas = [];

      const [resultadoProdutos, resultadoCategorias, resultadoHistorico] =
        resultados;

      // PRODUTOS

      if (resultadoProdutos.status === "fulfilled") {
        try {
          setProdutos(obterLista(resultadoProdutos.value.data));

          setProdutosDisponiveis(true);

          setUltimaAtualizacao(new Date());
        } catch (error) {
          setProdutosDisponiveis(false);

          falhas.push("Produtos: " + mensagemErro(error));
        }
      } else {
        setProdutosDisponiveis(false);

        falhas.push("Produtos: " + mensagemErro(resultadoProdutos.reason));
      }

      // CATEGORIAS

      if (resultadoCategorias.status === "fulfilled") {
        try {
          setCategorias(obterLista(resultadoCategorias.value.data));
        } catch (error) {
          falhas.push("Categorias: " + mensagemErro(error));
        }
      } else {
        falhas.push("Categorias: " + mensagemErro(resultadoCategorias.reason));
      }

      // HISTORICO

      if (resultadoHistorico.status === "fulfilled") {
        try {
          setHistorico(obterLista(resultadoHistorico.value));

          setHistoricoDisponivel(true);
        } catch (error) {
          setHistoricoDisponivel(false);

          falhas.push("Histórico: " + mensagemErro(error));
        }
      } else {
        setHistoricoDisponivel(false);

        falhas.push("Histórico: " + mensagemErro(resultadoHistorico.reason));
      }

      setErro(falhas.join(" | "));

      return falhas.length === 0;
    })();

    requisicao.current = consulta;

    try {
      return await consulta;
    } finally {
      if (id === sequencia.current) {
        requisicao.current = null;

        if (montado.current) {
          setCarregando(false);

          setAtualizando(false);
        }
      }
    }
  }, []);

  // ===================================================
  // ATUALIZACAO AUTOMATICA
  // ===================================================

  useEffect(() => {
    montado.current = true;

    if (!autorizado) {
      setCarregando(false);

      return () => {
        montado.current = false;
      };
    }

    carregarTudo();

    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible" && !modalAberto.current) {
        carregarTudo();
      }
    }, INTERVALO_ATUALIZACAO);

    function aoVoltarPagina() {
      if (document.visibilityState === "visible" && !modalAberto.current) {
        carregarTudo();
      }
    }

    document.addEventListener("visibilitychange", aoVoltarPagina);

    return () => {
      montado.current = false;

      sequencia.current++;

      requisicao.current = null;

      clearInterval(intervalo);

      document.removeEventListener("visibilitychange", aoVoltarPagina);
    };
  }, [autorizado, carregarTudo]);

  // ===================================================
  // MAPAS AUXILIARES
  // ===================================================

  const mapaCategorias = new Map(
    categorias.map((categoria) => [String(categoria.id), categoria.nome]),
  );

  const mapaProdutos = new Map(
    produtos.map((produto) => [String(produto.id), produto.nome]),
  );

  function nomeCategoria(produto) {
    return (
      mapaCategorias.get(String(produto.categoriaId)) ||
      produto.categoria?.nome ||
      "Sem identificação"
    );
  }

  function nomeProduto(produtoId) {
    return (
      mapaProdutos.get(String(produtoId)) || `Produto #${produtoId ?? "—"}`
    );
  }

  // ===================================================
  // INDICADORES GERENCIAIS
  // ===================================================

  const produtosControlados = produtos.filter(
    (produto) => produtoAtivo(produto) && estoqueControlado(produto),
  );

  const produtosBaixos = produtosControlados.filter(
    (produto) => obterSituacao(produto) === "BAIXO",
  );

  const produtosZerados = produtosControlados.filter(
    (produto) => obterSituacao(produto) === "ZERADO",
  );

  const produtosNormais = produtosControlados.filter(
    (produto) => obterSituacao(produto) === "NORMAL",
  );

  const produtosComSaldoInvalido = produtosControlados.filter(
    (produto) => obterSituacao(produto) === "INDISPONIVEL",
  );

  const custosValidos = produtosControlados.every(
    (produto) => valorEstoqueProduto(produto) !== null,
  );

  const valorTotalEstoque = custosValidos
    ? produtosControlados.reduce(
        (total, produto) => total + valorEstoqueProduto(produto),
        0,
      )
    : null;

  const totalCriticos = produtosBaixos.length + produtosZerados.length;

  // ===================================================
  // FILTROS DO INVENTARIO
  // ===================================================

  const termoBusca = normalizarTexto(busca);

  const produtosFiltrados = produtos
    .filter((produto) => {
      const texto = normalizarTexto(
        [
          produto.id,
          produto.nome,
          produto.codigoInterno,
          produto.codigoBarras,
          nomeCategoria(produto),
        ].join(" "),
      );

      const correspondeBusca = !termoBusca || texto.includes(termoBusca);

      const correspondeCategoria =
        !categoriaFiltro || String(produto.categoriaId) === categoriaFiltro;

      const situacao = obterSituacao(produto);

      let correspondeSituacao = true;

      if (situacaoFiltro === "CRITICOS") {
        correspondeSituacao = situacao === "BAIXO" || situacao === "ZERADO";
      } else if (situacaoFiltro === "CONTROLADOS") {
        correspondeSituacao =
          produtoAtivo(produto) && estoqueControlado(produto);
      } else if (situacaoFiltro !== "TODOS") {
        correspondeSituacao = situacao === situacaoFiltro;
      }

      return correspondeBusca && correspondeCategoria && correspondeSituacao;
    })
    .sort((a, b) =>
      String(a.nome ?? "").localeCompare(String(b.nome ?? ""), "pt-BR"),
    );

  const totalPaginasInventario = Math.max(
    1,
    Math.ceil(produtosFiltrados.length / REGISTROS_POR_PAGINA),
  );

  const paginaAtualInventario = Math.min(
    paginaInventario,
    totalPaginasInventario,
  );

  const inventarioVisivel = produtosFiltrados.slice(
    (paginaAtualInventario - 1) * REGISTROS_POR_PAGINA,

    paginaAtualInventario * REGISTROS_POR_PAGINA,
  );

  // ===================================================
  // FILTROS DO HISTORICO
  // ===================================================

  const periodoInvalido = dataInicial && dataFinal && dataInicial > dataFinal;

  const termoHistorico = normalizarTexto(buscaHistorico);

  const historicoFiltrado = historico
    .filter((movimento) => {
      if (periodoInvalido) {
        return false;
      }

      const texto = normalizarTexto(
        [
          movimento.id,
          nomeProduto(movimento.produtoId),
          movimento.produtoId,
          movimento.pedidoId,
          movimento.motivo,
          TIPOS_MOVIMENTACAO[movimento.tipo]?.nome || movimento.tipo,
        ].join(" "),
      );

      const correspondeBusca =
        !termoHistorico || texto.includes(termoHistorico);

      const correspondeTipo =
        tipoHistorico === "TODOS" || movimento.tipo === tipoHistorico;

      const correspondeProduto =
        !produtoHistorico || String(movimento.produtoId) === produtoHistorico;

      const dataMovimento = String(movimento.criadoEm ?? "").slice(0, 10);

      const correspondeDataInicial =
        !dataInicial || (dataMovimento && dataMovimento >= dataInicial);

      const correspondeDataFinal =
        !dataFinal || (dataMovimento && dataMovimento <= dataFinal);

      return (
        correspondeBusca &&
        correspondeTipo &&
        correspondeProduto &&
        correspondeDataInicial &&
        correspondeDataFinal
      );
    })
    .sort((a, b) => {
      const dataA = new Date(a.criadoEm).getTime() || 0;

      const dataB = new Date(b.criadoEm).getTime() || 0;

      return dataB - dataA || Number(b.id ?? 0) - Number(a.id ?? 0);
    });

  const totalPaginasHistorico = Math.max(
    1,
    Math.ceil(historicoFiltrado.length / REGISTROS_POR_PAGINA),
  );

  const paginaAtualHistorico = Math.min(paginaHistorico, totalPaginasHistorico);

  const historicoVisivel = historicoFiltrado.slice(
    (paginaAtualHistorico - 1) * REGISTROS_POR_PAGINA,

    paginaAtualHistorico * REGISTROS_POR_PAGINA,
  );

  // ===================================================
  // CONTROLE DO MODAL
  // ===================================================

  async function abrirMovimentacao(produto, tipo) {
    if (
      modalAberto.current ||
      !produtosDisponiveis ||
      !podeMovimentarEstoque()
    ) {
      return;
    }

    modalAberto.current = true;

    setSucesso("");

    try {
      // Consulta o saldo mais recente antes de abrir.

      const resposta = await api.get(`/produtos/${produto.id}`);

      if (!montado.current) {
        return;
      }

      const atualizado = resposta.data;

      if (
        !atualizado ||
        String(atualizado.id) !== String(produto.id) ||
        !produtoAtivo(atualizado) ||
        !estoqueControlado(atualizado) ||
        numero(atualizado.estoque) === null ||
        numero(atualizado.estoque) < 0
      ) {
        throw new Error("Este produto não está disponível para movimentação.");
      }

      setModal({
        produto: atualizado,
        tipo,
      });
    } catch (error) {
      modalAberto.current = false;

      if (montado.current) {
        setErro(mensagemErro(error) || "Não foi possível consultar o produto.");
      }
    }
  }

  function fecharModal() {
    setModal(null);

    modalAberto.current = false;

    carregarTudo(true);
  }

  async function movimentacaoConcluida() {
    if (!montado.current) {
      return;
    }

    setSucesso("Movimentação de estoque registrada com sucesso.");

    const atualizado = await carregarTudo(true);

    if (!atualizado) {
      throw new Error("Não foi possível atualizar todas as informações.");
    }
  }

  // ===================================================
  // ACOES AUXILIARES
  // ===================================================

  function visualizarHistorico(produtoId) {
    setProdutoHistorico(String(produtoId));

    setTipoHistorico("TODOS");

    setBuscaHistorico("");

    setDataInicial("");

    setDataFinal("");

    setPaginaHistorico(1);

    setAba("HISTORICO");
  }

  function visualizarCriticos() {
    setBusca("");

    setCategoriaFiltro("");

    setSituacaoFiltro("CRITICOS");

    setPaginaInventario(1);

    setAba("INVENTARIO");
  }

  function limparFiltrosInventario() {
    setBusca("");

    setCategoriaFiltro("");

    setSituacaoFiltro("TODOS");

    setPaginaInventario(1);
  }

  function limparFiltrosHistorico() {
    setBuscaHistorico("");

    setTipoHistorico("TODOS");

    setProdutoHistorico("");

    setDataInicial("");

    setDataFinal("");

    setPaginaHistorico(1);
  }

  // ===================================================
  // CONTROLE DE ACESSO
  // ===================================================

  if (!autorizado) {
    return (
      <div className="estoque-premium">
        <div className="est-acesso-negado">
          <ShieldAlert size={48} />

          <h2>Acesso restrito</h2>

          <p>Você não possui autorização para acessar a gestão de estoque.</p>

          <Link to="/pdv" className="est-botao primario">
            Voltar ao PDV
          </Link>
        </div>
      </div>
    );
  }

  // ===================================================
  // INTERFACE PRINCIPAL
  // ===================================================

  return (
    <div className="estoque-premium estoque-alta-densidade">
      {/* CABECALHO */}

      <header className="est-header">
        <nav className="est-abas" aria-label="Seções do estoque">
          <button
            type="button"
            aria-pressed={aba === "INVENTARIO"}
            className={aba === "INVENTARIO" ? "ativo" : ""}
            onClick={() => setAba("INVENTARIO")}
          >
            <ClipboardList size={20} />
            Inventário
          </button>

          <button
            type="button"
            aria-pressed={aba === "HISTORICO"}
            className={aba === "HISTORICO" ? "ativo" : ""}
            onClick={() => setAba("HISTORICO")}
          >
            <History size={20} />
            Histórico de movimentações
          </button>
        </nav>

        <div className="est-header-acoes">
          <Link to="/produtos" className="est-botao secundario">
            <Package size={18} />
            Produtos
          </Link>

          <button
            type="button"
            className="est-botao primario"
            disabled={atualizando}
            onClick={() => carregarTudo(true)}
          >
            <RefreshCw size={18} className={atualizando ? "est-girando" : ""} />

            {atualizando ? "Atualizando..." : "Atualizar"}
          </button>
        </div>
      </header>

      {/* MENSAGENS */}

      {erro && (
        <div className="est-alerta vermelho" role="alert">
          <AlertTriangle size={22} />

          <div>
            <strong>Atenção às informações</strong>

            <p>{erro}</p>
          </div>
        </div>
      )}

      {sucesso && (
        <div
          className="est-alerta verde"
          role="status"
          style={{
            position: "fixed",
            right: 16,
            bottom: 64,
            zIndex: 900,
            maxWidth: "min(420px, calc(100vw - 32px))",
            background: "#173126",
          }}
        >
          <CheckCircle2 size={22} />

          <div>
            <strong>Operação concluída</strong>

            <p>{sucesso}</p>
          </div>
        </div>
      )}

      {/* INDICADORES */}

      {aba === "INVENTARIO" && (
        <section className="est-indicadores">
          <Indicador
            titulo="Monitorados"
            selecionado={situacaoFiltro === "CONTROLADOS"}
            aoFiltrar={() => {
              setSituacaoFiltro(
                situacaoFiltro === "CONTROLADOS" ? "TODOS" : "CONTROLADOS",
              );
              setPaginaInventario(1);
            }}
            valor={
              produtosDisponiveis ? quantidade(produtosControlados.length) : "—"
            }
            descricao="Produtos ativos com controle"
            icone={Boxes}
            cor="azul"
            carregando={carregando}
          />

          <Indicador
            titulo="Normal"
            selecionado={situacaoFiltro === "NORMAL"}
            aoFiltrar={() => {
              setSituacaoFiltro(
                situacaoFiltro === "NORMAL" ? "TODOS" : "NORMAL",
              );
              setPaginaInventario(1);
            }}
            valor={
              produtosDisponiveis ? quantidade(produtosNormais.length) : "—"
            }
            descricao="Acima do estoque mínimo"
            icone={CheckCircle2}
            cor="verde"
            carregando={carregando}
          />

          <Indicador
            titulo="Baixo"
            selecionado={situacaoFiltro === "BAIXO"}
            aoFiltrar={() => {
              setSituacaoFiltro(situacaoFiltro === "BAIXO" ? "TODOS" : "BAIXO");
              setPaginaInventario(1);
            }}
            valor={
              produtosDisponiveis ? quantidade(produtosBaixos.length) : "—"
            }
            descricao="Necessitam reposição"
            icone={AlertTriangle}
            cor="amarelo"
            carregando={carregando}
          />

          <Indicador
            titulo="Zerado"
            selecionado={situacaoFiltro === "ZERADO"}
            aoFiltrar={() => {
              setSituacaoFiltro(
                situacaoFiltro === "ZERADO" ? "TODOS" : "ZERADO",
              );
              setPaginaInventario(1);
            }}
            valor={
              produtosDisponiveis ? quantidade(produtosZerados.length) : "—"
            }
            descricao="Sem saldo disponível"
            icone={PackageX}
            cor="vermelho"
            carregando={carregando}
          />

          <Indicador
            titulo="Valor em estoque"
            valor={produtosDisponiveis ? dinheiro(valorTotalEstoque) : "—"}
            descricao="Estimativa pelo custo cadastrado"
            icone={CircleDollarSign}
            cor="roxo"
            carregando={carregando}
          />
        </section>
      )}

      {/* ALERTAS GERENCIAIS */}

      {produtosDisponiveis && totalCriticos > 0 && (
        <div className="est-alerta amarelo">
          <AlertTriangle size={26} />

          <div>
            <strong>{totalCriticos} produto(s) precisam de atenção</strong>

            <p>
              {produtosBaixos.length} com estoque baixo e{" "}
              {produtosZerados.length} sem saldo disponível.
            </p>
          </div>

          <button
            type="button"
            className="est-botao alerta"
            onClick={visualizarCriticos}
          >
            Ver produtos
            <ArrowRight size={17} />
          </button>
        </div>
      )}

      {produtosDisponiveis && produtosComSaldoInvalido.length > 0 && (
        <div className="est-alerta vermelho">
          <AlertTriangle size={22} />

          <div>
            <strong>Existem saldos inconsistentes</strong>

            <p>
              Confira os produtos com saldo indisponível antes de movimentá-los.
            </p>
          </div>
        </div>
      )}

      {produtosDisponiveis && !custosValidos && (
        <div className="est-alerta amarelo">
          <AlertTriangle size={22} />

          <div>
            <strong>Valor do estoque indisponível</strong>

            <p>
              Existem produtos com custo ou saldo inválido ou não informado.
            </p>
          </div>
        </div>
      )}

      {/* NAVEGACAO INTERNA */}

      {/* ================================================
          INVENTARIO
      ================================================ */}

      {aba === "INVENTARIO" && (
        <section className="est-painel" aria-label="Inventário de produtos">
          {/* FILTROS */}

          <div className="est-filtros">
            <div className="est-busca">
              <Search size={19} />

              <input
                type="search"
                aria-label="Pesquisar produtos"
                placeholder="Nome, SKU ou código de barras..."
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);

                  setPaginaInventario(1);
                }}
              />
            </div>

            <select
              aria-label="Filtrar por categoria"
              value={categoriaFiltro}
              onChange={(e) => {
                setCategoriaFiltro(e.target.value);

                setPaginaInventario(1);
              }}
            >
              <option value="">Todas as categorias</option>

              {categorias.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nome}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar situação do estoque"
              value={situacaoFiltro}
              onChange={(e) => {
                setSituacaoFiltro(e.target.value);

                setPaginaInventario(1);
              }}
            >
              <option value="TODOS">Todos os produtos</option>

              <option value="CONTROLADOS">Estoque monitorado</option>

              <option value="NORMAL">Estoque normal</option>

              <option value="BAIXO">Estoque baixo</option>

              <option value="ZERADO">Estoque zerado</option>

              <option value="CRITICOS">Produtos críticos</option>

              <option value="SEM_CONTROLE">Sem controle de estoque</option>

              <option value="INATIVO">Produtos inativos</option>

              <option value="INDISPONIVEL">Saldos inconsistentes</option>
            </select>

            <button
              type="button"
              className="est-botao secundario"
              onClick={limparFiltrosInventario}
            >
              Limpar filtros
            </button>
            <span className="est-contador" role="status">
              {produtosDisponiveis ? produtosFiltrados.length : "—"} registro(s)
            </span>
          </div>

          {/* TABELA */}

          <div className="est-tabela-scroll">
            <table className="est-tabela">
              <thead>
                <tr>
                  <th>Produto</th>

                  <th>Categoria</th>

                  <th>Saldo atual</th>

                  <th>Estoque mínimo</th>

                  <th>Custo unitário</th>

                  <th>Valor em estoque</th>

                  <th>Situação</th>

                  <th>Operações</th>
                </tr>
              </thead>

              <tbody>
                {carregando ? (
                  <tr>
                    <td colSpan={8} className="est-vazio">
                      Carregando inventário...
                    </td>
                  </tr>
                ) : !produtosDisponiveis ? (
                  <tr>
                    <td colSpan={8} className="est-vazio">
                      Inventário indisponível. Atualize a página.
                    </td>
                  </tr>
                ) : inventarioVisivel.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="est-vazio">
                      Nenhum produto encontrado.
                    </td>
                  </tr>
                ) : (
                  inventarioVisivel.map((produto) => {
                    const situacao = obterSituacao(produto);

                    const status = SITUACOES[situacao];

                    const controlado = estoqueControlado(produto);

                    const podeMovimentar =
                      produtoAtivo(produto) &&
                      controlado &&
                      situacao !== "INDISPONIVEL" &&
                      !atualizando;

                    return (
                      <tr
                        key={produto.id}
                        className={
                          situacao === "ZERADO"
                            ? "est-linha-critica"
                            : situacao === "BAIXO"
                              ? "est-linha-alerta"
                              : ""
                        }
                      >
                        <td>
                          <div className="est-produto">
                            <div>
                              <strong>{produto.nome}</strong>

                              <small>
                                {produto.codigoInterno || `#${produto.id}`} ·{" "}
                                {produto.unidadeMedida || "UN"}
                              </small>
                            </div>
                          </div>
                        </td>

                        <td>{nomeCategoria(produto)}</td>

                        <td>
                          <strong className={`est-quantidade ${status.cor}`}>
                            {controlado ? quantidade(produto.estoque) : "—"}
                          </strong>
                        </td>

                        <td>
                          {controlado ? quantidade(produto.estoqueMinimo) : "—"}
                        </td>

                        <td>{dinheiro(produto.custo)}</td>

                        <td>
                          {controlado
                            ? dinheiro(valorEstoqueProduto(produto))
                            : "—"}
                        </td>

                        <td>
                          <span className={`est-status ${status.cor}`}>
                            {status.nome}
                          </span>
                        </td>

                        <td>
                          <div className="est-acoes">
                            <button
                              type="button"
                              className="est-acao verde"
                              title="Registrar entrada"
                              aria-label={`Entrada de ${produto.nome}`}
                              disabled={!podeMovimentar}
                              onClick={() =>
                                abrirMovimentacao(produto, "ENTRADA")
                              }
                            >
                              <ArrowDownCircle size={18} />
                              Entrada
                            </button>

                            <button
                              type="button"
                              className="est-acao vermelho"
                              title="Registrar saída"
                              aria-label={`Saída de ${produto.nome}`}
                              disabled={
                                !podeMovimentar || numero(produto.estoque) <= 0
                              }
                              onClick={() =>
                                abrirMovimentacao(produto, "SAIDA")
                              }
                            >
                              <ArrowUpCircle size={18} />
                              Saída
                            </button>

                            <button
                              type="button"
                              className="est-acao amarelo"
                              title="Ajustar estoque"
                              aria-label={`Ajuste de ${produto.nome}`}
                              disabled={!podeMovimentar}
                              onClick={() =>
                                abrirMovimentacao(produto, "AJUSTE")
                              }
                            >
                              <SlidersHorizontal size={17} />
                              Ajuste
                            </button>

                            <button
                              type="button"
                              className="est-acao azul"
                              title="Consultar histórico"
                              aria-label={`Histórico de ${produto.nome}`}
                              onClick={() => visualizarHistorico(produto.id)}
                            >
                              <History size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINACAO */}

          {produtosDisponiveis && (
            <div className="est-paginacao">
              <span>
                Página {paginaAtualInventario}
                {" de "}
                {totalPaginasInventario}
              </span>

              <div>
                <button
                  type="button"
                  className="est-botao secundario"
                  disabled={paginaAtualInventario <= 1}
                  onClick={() => setPaginaInventario(paginaAtualInventario - 1)}
                >
                  Anterior
                </button>

                <button
                  type="button"
                  className="est-botao secundario"
                  disabled={paginaAtualInventario >= totalPaginasInventario}
                  onClick={() => setPaginaInventario(paginaAtualInventario + 1)}
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================================================
          HISTORICO DE MOVIMENTACOES
      ================================================ */}

      {aba === "HISTORICO" && (
        <section className="est-painel" aria-label="Histórico de movimentações">
          {/* FILTROS DO HISTORICO */}

          <div className="est-filtros">
            <div className="est-busca">
              <Search size={19} />

              <input
                type="search"
                aria-label="Pesquisar movimentações"
                placeholder="Produto, pedido ou motivo..."
                value={buscaHistorico}
                onChange={(e) => {
                  setBuscaHistorico(e.target.value);

                  setPaginaHistorico(1);
                }}
              />
            </div>

            <select
              aria-label="Tipo de movimentação"
              value={tipoHistorico}
              onChange={(e) => {
                setTipoHistorico(e.target.value);

                setPaginaHistorico(1);
              }}
            >
              <option value="TODOS">Todas as movimentações</option>

              {Object.entries(TIPOS_MOVIMENTACAO).map(([chave, item]) => (
                <option key={chave} value={chave}>
                  {item.nome}
                </option>
              ))}
            </select>

            <select
              aria-label="Produto do histórico"
              value={produtoHistorico}
              onChange={(e) => {
                setProdutoHistorico(e.target.value);

                setPaginaHistorico(1);
              }}
            >
              <option value="">Todos os produtos</option>

              {produtos.map((produto) => (
                <option key={produto.id} value={produto.id}>
                  {produto.nome}
                </option>
              ))}
            </select>

            <div className="est-campo">
              <label htmlFor="est-data-inicial">Data inicial</label>

              <input
                id="est-data-inicial"
                type="date"
                value={dataInicial}
                onChange={(e) => {
                  setDataInicial(e.target.value);

                  setPaginaHistorico(1);
                }}
              />
            </div>

            <div className="est-campo">
              <label htmlFor="est-data-final">Data final</label>

              <input
                id="est-data-final"
                type="date"
                value={dataFinal}
                onChange={(e) => {
                  setDataFinal(e.target.value);

                  setPaginaHistorico(1);
                }}
              />
            </div>

            <button
              type="button"
              className="est-botao secundario"
              onClick={limparFiltrosHistorico}
            >
              Limpar filtros
            </button>
            <span className="est-contador" role="status">
              {historicoDisponivel ? historicoFiltrado.length : "—"}{" "}
              movimentação(ões)
            </span>
          </div>

          {periodoInvalido && (
            <div className="est-alerta vermelho">
              <AlertTriangle size={20} />A data inicial não pode ser posterior à
              data final.
            </div>
          )}

          {/* TABELA DO HISTORICO */}

          <div className="est-tabela-scroll">
            <table className="est-tabela">
              <thead>
                <tr>
                  <th>Data e horário</th>

                  <th>Produto</th>

                  <th>Operação</th>

                  <th>Quantidade</th>

                  <th>Saldo anterior</th>

                  <th>Saldo posterior</th>

                  <th>Pedido</th>

                  <th>Motivo</th>
                </tr>
              </thead>

              <tbody>
                {carregando ? (
                  <tr>
                    <td colSpan={8} className="est-vazio">
                      Carregando movimentações...
                    </td>
                  </tr>
                ) : !historicoDisponivel ? (
                  <tr>
                    <td colSpan={8} className="est-vazio">
                      Histórico indisponível. Tente atualizar novamente.
                    </td>
                  </tr>
                ) : historicoVisivel.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="est-vazio">
                      Nenhuma movimentação encontrada.
                    </td>
                  </tr>
                ) : (
                  historicoVisivel.map((movimento) => {
                    const tipo = TIPOS_MOVIMENTACAO[movimento.tipo] || {
                      nome: movimento.tipo || "Desconhecido",
                      cor: "cinza",
                      icone: Package,
                    };

                    const Icone = tipo.icone;

                    const antes = numero(movimento.saldoAntes);

                    const depois = numero(movimento.saldoDepois);

                    const diferenca =
                      antes !== null && depois !== null
                        ? Math.round((depois - antes) * 1000) / 1000
                        : null;

                    const corQuantidade =
                      diferenca === null
                        ? "cinza"
                        : diferenca > 0
                          ? "verde"
                          : diferenca < 0
                            ? "vermelho"
                            : "cinza";

                    return (
                      <tr key={movimento.id}>
                        <td className="est-data">
                          {dataHora(movimento.criadoEm)}
                        </td>

                        <td>
                          <div className="est-produto">
                            <div>
                              <strong>
                                {nomeProduto(movimento.produtoId)}
                              </strong>

                              <small>
                                {produtos.find(
                                  (p) =>
                                    String(p.id) ===
                                    String(movimento.produtoId),
                                )?.codigoInterno || `#${movimento.produtoId}`}
                              </small>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className={`est-status ${tipo.cor}`}>
                            <Icone size={15} />

                            {tipo.nome}
                          </span>
                        </td>

                        <td>
                          <strong className={`est-quantidade ${corQuantidade}`}>
                            {diferenca > 0 ? "+" : ""}

                            {quantidade(diferenca)}
                          </strong>
                        </td>

                        <td>{quantidade(movimento.saldoAntes)}</td>

                        <td>{quantidade(movimento.saldoDepois)}</td>

                        <td>
                          {movimento.pedidoId != null
                            ? `#${movimento.pedidoId}`
                            : "—"}
                        </td>

                        <td className="est-motivo">
                          {movimento.motivo || "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINACAO DO HISTORICO */}

          {historicoDisponivel && (
            <div className="est-paginacao">
              <span>
                Página {paginaAtualHistorico}
                {" de "}
                {totalPaginasHistorico}
              </span>

              <div>
                <button
                  type="button"
                  className="est-botao secundario"
                  disabled={paginaAtualHistorico <= 1}
                  onClick={() => setPaginaHistorico(paginaAtualHistorico - 1)}
                >
                  Anterior
                </button>

                <button
                  type="button"
                  className="est-botao secundario"
                  disabled={paginaAtualHistorico >= totalPaginasHistorico}
                  onClick={() => setPaginaHistorico(paginaAtualHistorico + 1)}
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* RODAPE OPERACIONAL */}

      <footer className="est-rodape">
        <div>
          <Clock3 size={16} />
          Última atualização do inventário: {hora(ultimaAtualizacao)}
        </div>

        <div>
          <RefreshCw size={15} />
          Atualização automática a cada 30 segundos
        </div>

        <div>
          <span
            className={`est-conexao ${
              carregando || atualizando
                ? "atualizando"
                : erro
                  ? "erro"
                  : produtosDisponiveis && historicoDisponivel
                    ? "online"
                    : "erro"
            }`}
          />

          {carregando || atualizando
            ? "Consultando"
            : erro || !produtosDisponiveis || !historicoDisponivel
              ? "Verificar dados"
              : "Dados sincronizados"}
        </div>
      </footer>

      {/* MODAL DE MOVIMENTACAO */}

      {modal && (
        <ModalEstoque
          produto={modal.produto}
          tipoInicial={modal.tipo}
          aoFechar={fecharModal}
          aoConcluir={movimentacaoConcluida}
        />
      )}
    </div>
  );
}
