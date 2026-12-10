import {
  Plus,
  Minus,
  Trash2,
  Search,
  MoreHorizontal,
  Printer,
  Percent,
  Save,
  CreditCard,
  MessageSquare,
  X,
} from "lucide-react";
import { useEffect, useState, useMemo, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import api, {
  mensagemErro,
  pagamentosApi,
  caixaApi,
  podeEstornar,
  gerarChaveIdempotencia,
  usuarioLogado,
} from "../services/api";
import PdvRetirada from "../components/pdv/PdvRetirada";
import PdvDeliveryPedidos from "../components/pdv/PdvDeliveryPedidos";
import DeliveryImpressao from "../components/pdv/DeliveryImpressao";
import ConfiguradorProduto from "../components/modals/ConfiguradorProduto";
import ModalPagamento from "../components/modals/ModalPagamento";
import ModalDescontoPedido from "../components/modals/ModalDescontoPedido";
import ModalDescontoItem from "../components/modals/ModalDescontoItem";
import ModalEstorno from "../components/modals/ModalEstorno";
import "../styles/pdv.css";
import "../styles/pdv-balcao.css";
import "../styles/pdv-delivery.css";

const MOTIVOS_CANCELAMENTO = [
  "Cliente desistiu",
  "Lançado errado",
  "Item indisponível",
  "Outro",
];

function dinheiro(v) {
  const n = Number(v || 0);
  return "R$ " + n.toFixed(2).replace(".", ",");
}

function minutosDesde(iso) {
  if (!iso) return null;
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 0 ? 0 : m;
}

function tempoTexto(iso) {
  const m = minutosDesde(iso);
  if (m === null) return "";
  if (m < 60) return m + "min";
  return Math.floor(m / 60) + "h" + (m % 60);
}

// Preferências de navegação válidas durante a sessão desta aba.
function lerNavegacaoPDV(chave, permitidos, padrao) {
  try {
    const valor = sessionStorage.getItem(chave);
    return permitidos.includes(valor) ? valor : padrao;
  } catch {
    return padrao;
  }
}

export default function Pdv() {
  const contexto = useOutletContext();
  const integrado = typeof contexto?.selecionarModulo === "function";
  const moduloExterno = integrado ? contexto.moduloAtivo : null;
  // Referências para ações rápidas do PDV
  const buscaRef = useRef(null);
  const clienteRef = useRef(null);
  const [modalDescontoGeral, setModalDescontoGeral] = useState(false);

  const [mesas, setMesas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [disponibilidade, setDisponibilidade] = useState(null);
  const consultaEstoque = useRef(0);

  async function atualizarDisponibilidade() {
    const sequencia = ++consultaEstoque.current;
    try {
      const r = await api.get("/produtos/estoque/disponibilidade");
      if (!Array.isArray(r.data)) throw new Error("Disponibilidade inválida.");
      const mapa = new Map(r.data.map((d) => [Number(d.produtoId), d]));
      if (sequencia === consultaEstoque.current) setDisponibilidade(mapa);
      return mapa;
    } catch (e) {
      if (sequencia === consultaEstoque.current) setDisponibilidade(null);
      throw e;
    }
  }

  // Itens gravados já possuem reserva no servidor; contar apenas os novos.
  function saldoParaInclusao(produto, mapa = disponibilidade) {
    const cadastro =
      produtos.find((p) => Number(p.id) === Number(produto.id)) || produto;
    const dado = mapa?.get(Number(produto.id));
    if (cadastro.controlaEstoque === false && dado?.controlaEstoque !== true)
      return Infinity;
    if (!dado || dado.saldoInconsistente || dado.estoqueDisponivel == null)
      return null;
    if (dado.controlaEstoque === false && cadastro.controlaEstoque !== true)
      return Infinity;
    if (dado.controlaEstoque !== true) return null;
    const saldo = Number(dado.estoqueDisponivel);
    if (!Number.isFinite(saldo) || saldo < 0) return null;
    const pendentes = itens
      .filter(
        (i) => !i.jaGravado && Number(i.produto.id) === Number(produto.id),
      )
      .reduce((n, i) => n + Number(i.quantidade), 0);
    return Math.round(saldo * 1000) - Math.round(pendentes * 1000);
  }

  function validarInclusao(produto, quantidade = 1) {
    const saldo = saldoParaInclusao(produto);
    if (saldo === null || saldo < quantidade * 1000) {
      setErro(
        saldo === null
          ? "Disponibilidade não verificada: " + produto.nome
          : "Estoque disponível insuficiente: " + produto.nome,
      );
      return false;
    }
    return true;
  }

  async function conferirEstoqueAntesDeSalvar() {
    if (!itens.some((i) => !i.jaGravado)) return;
    const mapa = await atualizarDisponibilidade();
    for (const item of itens.filter((i) => !i.jaGravado)) {
      const saldo = saldoParaInclusao(item.produto, mapa);
      if (saldo === null || saldo < 0)
        throw new Error(
          "Confira a disponibilidade de " +
            item.produto.nome +
            " antes de salvar.",
        );
    }
  }
  const [tamanhos, setTamanhos] = useState([]);
  const [adicionais, setAdicionais] = useState([]);
  const [pedidosAbertos, setPedidosAbertos] = useState([]);
  const [filaBalcao, setFilaBalcao] = useState([]);
  const [abaDelivery, setAbaDelivery] = useState("NOVO");
  const [impressaoDelivery, setImpressaoDelivery] = useState(null);

  const [modo, setModo] = useState(
    () =>
      (moduloExterno === "RETIRADA" ? "BALCAO" : moduloExterno) ||
      lerNavegacaoPDV(
        "pizzaria.pdv.modo",
        ["MESA", "BALCAO", "DELIVERY"],
        "MESA",
      ),
  );
  const [abaBalcao, setAbaBalcao] = useState(() =>
    moduloExterno
      ? moduloExterno === "RETIRADA"
        ? "RETIRADA"
        : "ATENDER"
      : lerNavegacaoPDV(
          "pizzaria.pdv.abaBalcao",
          ["ATENDER", "RETIRADA"],
          "ATENDER",
        ),
  );

  useEffect(() => {
    try {
      sessionStorage.setItem("pizzaria.pdv.modo", modo);
      sessionStorage.setItem("pizzaria.pdv.abaBalcao", abaBalcao);
    } catch {
      // O PDV continua funcionando se o armazenamento estiver indisponível.
    }
  }, [modo, abaBalcao]);

  const [abaSalao, setAbaSalao] = useState("ATENDIMENTO");
  const [buscaConsumo, setBuscaConsumo] = useState("");
  const [detalharConsumo, setDetalharConsumo] = useState(false);
  const [filtroMesas, setFiltroMesas] = useState("TODAS");
  const [mesa, setMesa] = useState(null);
  const [painelAberto, setPainelAberto] = useState(false);

  const [cliente, definirCliente] = useState("");
  const [clienteId, setClienteId] = useState(null);
  const [pesquisaCliente, setPesquisaCliente] = useState(false);
  const [resultadosCliente, setResultadosCliente] = useState([]);
  const [estadoPesquisaCliente, setEstadoPesquisaCliente] = useState("");
  function setCliente(nome) {
    definirCliente(nome);
    setClienteId(null);
    setResultadosCliente([]);
    setPesquisaCliente(false);
  }
  useEffect(() => {
    if (!pesquisaCliente || clienteId !== null || cliente.trim().length < 2)
      return;
    let ativo = true;
    const controller = new AbortController();
    setEstadoPesquisaCliente("Buscando...");
    const timer = setTimeout(async () => {
      try {
        const r = await api.get("/clientes/pesquisa", {
          params: { termo: cliente.trim() },
          signal: controller.signal,
        });
        if (ativo) {
          setResultadosCliente(Array.isArray(r.data) ? r.data : []);
          setEstadoPesquisaCliente(
            r.data?.length ? "" : "Nenhum cadastro encontrado.",
          );
        }
      } catch {
        if (ativo)
          setEstadoPesquisaCliente("Não foi possível consultar clientes.");
      }
    }, 300);
    return () => {
      ativo = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [pesquisaCliente, cliente, clienteId]);
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [taxaEntrega, setTaxaEntrega] = useState(0);

  const [categoria, setCategoria] = useState(null);
  const [busca, setBusca] = useState("");
  const [pedido, setPedido] = useState(null);
  const [itens, setItens] = useState([]);

  const [desconto, setDesconto] = useState(0);
  const [servico, setServico] = useState(false);
  const [pessoas, setPessoas] = useState(1);

  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const [cupom, setCupom] = useState("");
  const [centralImpressao, setCentralImpressao] = useState(null);
  const [ultimoPedidoImpressao, setUltimoPedidoImpressao] = useState(null);
  const [senha, setSenha] = useState(null);

  const [modalAdicionais, setModalAdicionais] = useState(null);
  const [modalCancelar, setModalCancelar] = useState(null);
  const [modalDesconto, setModalDesconto] = useState(null);
  const descontoEmCurso = useRef(false);

  const [fechando, setFechando] = useState(false);
  const pagamentoEmCurso = useRef(false);
  const [resumoPagamento, setResumoPagamento] = useState(null);

  const usuarioFinanceiro = usuarioLogado();
  const chaveFinanceira = usuarioFinanceiro
    ? `pizzaria.pdv.recebimento.v1.${usuarioFinanceiro.empresaId}`
    : null;
  function lerOperacaoFinanceira() {
    if (!chaveFinanceira) throw new Error("Sessão indisponível.");
    const texto = localStorage.getItem(chaveFinanceira);
    if (!texto) return null;
    const op = JSON.parse(texto);
    if (
      !op ||
      op.empresaId !== usuarioFinanceiro.empresaId ||
      !Number.isSafeInteger(op.id) ||
      op.id <= 0 ||
      typeof op.chave !== "string" ||
      !op.chave ||
      typeof op.parcial !== "boolean" ||
      !Array.isArray(op.pagamentos) ||
      !op.pagamentos.length
    )
      throw new Error(
        "Registro financeiro local inválido. Solicite conferência gerencial.",
      );
    return op;
  }
  const [recuperacao, setRecuperacao] = useState(() => {
    try {
      return lerOperacaoFinanceira();
    } catch (e) {
      return { falha: e.message };
    }
  });
  const operacaoFinanceiraPendente = useRef(null);
  function persistirOperacao(op) {
    if (!chaveFinanceira) throw new Error("Sessão indisponível.");
    const anterior = lerOperacaoFinanceira();
    if (anterior && anterior.chave !== op.chave)
      throw new Error("Existe outro recebimento pendente neste navegador.");
    localStorage.setItem(chaveFinanceira, JSON.stringify(op));
    operacaoFinanceiraPendente.current = op;
    setRecuperacao(op);
  }
  function concluirOperacao(op) {
    if (lerOperacaoFinanceira()?.chave !== op.chave)
      throw new Error(
        "Registro financeiro local alterado. Confira a operação.",
      );
    localStorage.removeItem(chaveFinanceira);
    operacaoFinanceiraPendente.current = null;
    setRecuperacao(null);
  }
  useEffect(() => {
    function sincronizar(e) {
      if (e.key !== chaveFinanceira && e.key !== null) return;
      try {
        setRecuperacao(lerOperacaoFinanceira());
      } catch (erro) {
        setRecuperacao({ falha: erro.message });
      }
    }
    window.addEventListener("storage", sincronizar);
    return () => window.removeEventListener("storage", sincronizar);
  }, [chaveFinanceira]);
  async function recuperarRecebimento() {
    if (pagamentoEmCurso.current || ocupado) return;
    pagamentoEmCurso.current = true;
    setOcupado(true);
    setErro("");
    try {
      const op = lerOperacaoFinanceira();
      if (!op || op.operadorId !== usuarioLogado()?.id)
        throw new Error(
          "Entre com o operador original para recuperar o recebimento.",
        );
      if (!op.confirmado) {
        if (op.parcial)
          await pagamentosApi.registrarParcial(op.id, op.pagamentos, op.chave);
        else await pagamentosApi.quitar(op.id, op.pagamentos, op.chave);
        op.confirmado = true;
        persistirOperacao(op);
      }
      const resumo = await pagamentosApi.resumo(op.id);
      if (
        Number(resumo.pedidoId) !== op.id ||
        resumo.saldoInconsistente ||
        resumo.saldoPendente == null ||
        !Number.isFinite(Number(resumo.saldoPendente))
      )
        throw new Error("Não foi possível conciliar o recebimento.");
      if (
        !op.parcial &&
        (resumo.status !== "FINALIZADO" ||
          !resumo.quitado ||
          Number(resumo.saldoPendente) !== 0)
      )
        throw new Error(
          "Quitação ainda não conciliada. Solicite conferência gerencial.",
        );
      if (op.parcial && !["ABERTO", "FINALIZADO"].includes(resumo.status))
        throw new Error(
          "Situação do pedido alterada. Solicite conferência gerencial.",
        );
      concluirOperacao(op);
      setUltimoPedidoImpressao(op.id);
      trocarModo(modo);
      setResumoPagamento(null);
      setAviso(
        "Recebimento do pedido nº " +
          op.id +
          " confirmado. Saldo atual: " +
          dinheiro(resumo.saldoPendente),
      );
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      pagamentoEmCurso.current = false;
      setOcupado(false);
    }
  }
  const estornoEmCurso = useRef(false);
  const [modalEstorno, setModalEstorno] = useState(null);
  const [numeroEstorno, setNumeroEstorno] = useState("");
  const [consultarEstorno, setConsultarEstorno] = useState(false);
  const listaItensRef = useRef(null);
  const [modalObservacao, setModalObservacao] = useState(null);
  const [mostrarCupom, setMostrarCupom] = useState(false);
  const [mostrarOperacoes, setMostrarOperacoes] = useState(false);
  const quantidadeAnterior = useRef(0);
  useEffect(() => {
    if (itens.length > quantidadeAnterior.current && listaItensRef.current) {
      listaItensRef.current.scrollTop = listaItensRef.current.scrollHeight;
    }
    quantidadeAnterior.current = itens.length;
  }, [itens.length]);
  useEffect(() => {
    setMostrarCupom(false);
    setMostrarOperacoes(false);
  }, [modo, abaBalcao]);
  useEffect(() => {
    if (!modalObservacao) return;
    const fechar = (e) => {
      if (e.key === "Escape") setModalObservacao(null);
    };
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [modalObservacao]);
  useEffect(() => {
    if (!aviso) return;
    const timer = setTimeout(() => setAviso(""), 3500);
    return () => clearTimeout(timer);
  }, [aviso, itens.length]);

  useEffect(() => {
    carregar();
    const t = setInterval(() => {
      carregarFila();
      atualizarDisponibilidade().catch(() => {});
    }, 30000);
    return () => {
      clearInterval(t);
      consultaEstoque.current++;
    };
  }, []);

  async function carregar() {
    await carregarFila();
    await atualizarDisponibilidade().catch(() => {});
    try {
      const [m, c, p, t, ab] = await Promise.all([
        api.get("/mesas"),
        api.get("/categorias"),
        api.get("/produtos"),
        api.get("/tamanhos"),
        api.get("/pedidos", { params: { status: "ABERTO" } }),
      ]);
      setMesas(asLista(m.data));
      setCategorias(asLista(c.data));
      setProdutos(asLista(p.data));
      setTamanhos(asLista(t.data));
      setPedidosAbertos(asLista(ab.data));
      try {
        const ad = await api.get("/adicionais");
        setAdicionais(asLista(ad.data));
      } catch {
        // segue sem adicionais
      }
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  // Fila do balcao: pedidos pagos que ainda nao foram entregues
  async function carregarFila() {
    try {
      const r = await api.get("/resumo/retirada");
      const lista = Array.isArray(r.data) ? r.data : [];
      setFilaBalcao(lista);
    } catch (e) {
      setErro(
        "Não foi possível atualizar a fila de retirada: " + mensagemErro(e),
      );
    }
  }

  function asLista(d) {
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.content)) return d.content;
    if (d && Array.isArray(d.data)) return d.data;
    return [];
  }

  function categoriaDoProduto(p) {
    return categorias.find((c) => Number(c.id) === Number(p.categoriaId));
  }

  function produtoUsaTamanho(p) {
    const c = categoriaDoProduto(p);
    return !!(c && c.temTamanho);
  }

  function pedidoDaMesa(m) {
    return pedidosAbertos.find((p) => Number(p.mesaId) === Number(m.id));
  }

  function situacaoMesa(m) {
    return pedidoDaMesa(m)
      ? "OCUPADA"
      : String(m.status || "INDEFINIDA").toUpperCase();
  }

  function consumoDaMesa(m) {
    return pedidosAbertos
      .filter((p) => Number(p.mesaId) === Number(m.id))
      .reduce((s, p) => s + Number(p.total || 0), 0);
  }

  function normalizarItens(lista) {
    return (lista || []).map((i) => ({
      id: i.id,
      produto: {
        id: i.produtoId,
        nome:
          i.produtoNome ||
          produtos.find((p) => Number(p.id) === Number(i.produtoId))?.nome ||
          "Item " + i.produtoId,
      },
      tamanho: i.tamanhoId
        ? { id: i.tamanhoId, nome: i.tamanhoNome || "" }
        : null,
      adicionais: (i.adicionais || []).map((a) => ({
        id: a.adicionalId,
        nome: a.adicionalNome || "Adicional " + a.adicionalId,
        preco: Number(a.preco || 0),
      })),
      quantidade: i.quantidade,
      precoUnitario: Number(i.precoUnitario || 0),
      total: Number(i.total || 0),
      descontoValor: Number(i.descontoValor || 0),
      descontoPercentual: Number(i.descontoPercentual || 0),
      observacao: i.observacao || "",
      jaGravado: true,
    }));
  }

  const pendente =
    itens.some((i) => !i.jaGravado) ||
    Number(desconto || 0) !== Number(pedido?.desconto || 0) ||
    Number(taxaEntrega || 0) !== Number(pedido?.taxaEntrega || 0) ||
    Boolean(
      servico ||
      (modo === "DELIVERY" &&
        (telefone.trim() !== (pedido?.clienteTelefone || "") ||
          endereco.trim() !== (pedido?.enderecoEntrega || ""))) ||
      cupom ||
      Number(pessoas) !== 1 ||
      cliente !== (pedido?.clienteNome || "") ||
      (modo !== "MESA" && clienteId !== (pedido?.clienteId ?? null)),
    );
  const bloqueado = Boolean(
    ocupado ||
    recuperacao ||
    fechando ||
    modalAdicionais ||
    modalCancelar ||
    modalEstorno ||
    modalDesconto ||
    modalDescontoGeral ||
    consultarEstorno ||
    modalObservacao ||
    centralImpressao,
  );
  const informarPendente = contexto?.setPedidoPendente;
  const informarBloqueio = contexto?.setOperacaoBloqueada;
  const informarFila = contexto?.setQuantidadeRetirada;
  useEffect(() => {
    informarPendente?.(pendente);
  }, [informarPendente, pendente]);
  useEffect(() => {
    informarBloqueio?.(bloqueado);
  }, [informarBloqueio, bloqueado]);
  useEffect(() => {
    informarFila?.(filaBalcao.length);
  }, [informarFila, filaBalcao.length]);
  useEffect(
    () => () => {
      informarPendente?.(false);
      informarBloqueio?.(false);
    },
    [informarPendente, informarBloqueio],
  );
  useEffect(() => {
    if (!integrado || !moduloExterno || moduloExterno === "CAIXA") return;
    const destino = moduloExterno === "RETIRADA" ? "BALCAO" : moduloExterno;
    trocarModo(destino);
    setAbaBalcao(moduloExterno === "RETIRADA" ? "RETIRADA" : "ATENDER");
  }, [integrado, moduloExterno]);
  const versao = contexto?.versaoAtualizacao;
  useEffect(() => {
    if (versao > 0) carregar();
  }, [versao]);

  function confirmarDescarte() {
    return (
      !bloqueado &&
      (!pendente ||
        window.confirm("Descartar alterações não salvas do pedido?"))
    );
  }

  function trocarModo(novo) {
    setModo(novo);
    setAbaDelivery("NOVO");
    setImpressaoDelivery(null);
    setMesa(null);
    setItens([]);
    setPedido(null);
    setCupom("");
    setSenha(null);
    setCliente("");
    setTelefone("");
    setEndereco("");
    setTaxaEntrega(0);
    setDesconto(0);
    setServico(false);
    setPessoas(1);
    setFechando(false);

    setErro("");
    setAviso("");
    setAbaBalcao("ATENDER");
    setPainelAberto(novo !== "MESA");
  }

  function fecharPainel() {
    if (!confirmarDescarte()) return;
    setPainelAberto(false);
    setMesa(null);
    setItens([]);
    setPedido(null);
    setCupom("");
    setSenha(null);
    setCliente("");
    setTelefone("");
    setEndereco("");
    setTaxaEntrega(0);
    setDesconto(0);
    setServico(false);
    setFechando(false);

    setErro("");
    carregar();
  }

  async function recuperarDelivery(id) {
    if (!confirmarDescarte()) return;
    setOcupado(true);
    setErro("");
    try {
      const { data: atual } = await api.get("/pedidos/" + id);
      if (atual.tipo !== "DELIVERY" || atual.status !== "ABERTO") {
        throw new Error("Este pedido não está mais aberto para edição.");
      }
      const itensRecuperados = normalizarItens(atual.itens).map((item) => ({
        ...item,
        tamanho: item.tamanho
          ? {
              ...item.tamanho,
              nome:
                item.tamanho.nome ||
                tamanhos.find((t) => Number(t.id) === Number(item.tamanho.id))
                  ?.nome ||
                "",
            }
          : null,
        adicionais: item.adicionais.map((a) => ({
          ...a,
          nome:
            adicionais.find((x) => Number(x.id) === Number(a.id))?.nome ||
            a.nome,
        })),
      }));
      trocarModo("DELIVERY");
      definirCliente(atual.clienteNome || "");
      setClienteId(atual.clienteId ?? null);
      setTelefone(atual.clienteTelefone || "");
      setEndereco(atual.enderecoEntrega || "");
      setTaxaEntrega(Number(atual.taxaEntrega || 0));
      setDesconto(Number(atual.desconto || 0));
      setPedido(atual);
      setItens(itensRecuperados);
      setResumoPagamento(null);
      setMostrarCupom(false);
      setMostrarOperacoes(false);
      setAviso("Pedido nº " + id + " recuperado.");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function escolherMesa(m) {
    if (!confirmarDescarte()) return;
    setOcupado(true);
    setCliente("");
    setPessoas(1);
    setErro("");
    setAviso("");
    setCupom("");
    setSenha(null);
    setFechando(false);

    setAbaSalao("ATENDIMENTO");
    setBuscaConsumo("");
    setDetalharConsumo(false);
    setMostrarCupom(false);
    setMostrarOperacoes(false);
    setMesa(m);
    setDesconto(0);
    setServico(false);
    setPainelAberto(true);

    const aberto = pedidoDaMesa(m);
    if (!aberto) {
      setPedido(null);
      setItens([]);
      setOcupado(false);
      return;
    }

    try {
      const r = await api.get("/pedidos/" + aberto.id);
      const cheio = r.data;
      setPedido(cheio);
      setItens(normalizarItens(cheio.itens));
      setDesconto(Number(cheio.desconto || 0));
    } catch (e) {
      setErro(mensagemErro(e));
      setPedido(null);
      setItens([]);
    } finally {
      setOcupado(false);
    }
  }

  function adicionar(produto, tamanho, adics, observacao = "") {
    if (modo === "MESA" && !mesa) {
      setErro("Escolha uma mesa antes de lançar o item.");
      return false;
    }
    if (!validarInclusao(produto)) return false;
    setErro("");

    const base =
      Number(produto.preco || 0) * Number(tamanho ? tamanho.multiplicador : 1);
    const somaAd = (adics || []).reduce((s, a) => s + Number(a.preco || 0), 0);
    const preco = Math.round((base + somaAd + Number.EPSILON) * 100) / 100;

    // Agrupar somente itens locais, sem descontos, com configuração idêntica.
    // Itens gravados mantêm sua identidade e reserva no servidor.
    const novo = {
      produto,
      tamanho: tamanho || null,
      adicionais: adics || [],
      quantidade: 1,
      precoUnitario: preco,
      total: preco,
      descontoValor: 0,
      descontoPercentual: 0,
      observacao: observacao.slice(0, 250),
      jaGravado: false,
    };
    const chave = (i) =>
      JSON.stringify([
        Number(i.produto.id),
        i.tamanho?.id == null ? null : Number(i.tamanho.id),
        (i.adicionais || [])
          .map((a) =>
            JSON.stringify([Number(a.id), Number(a.preco || 0), a.nome || ""]),
          )
          .sort(),
        Math.round(Number(i.precoUnitario) * 100),
        i.observacao || "",
      ]);
    const indice =
      modo === "BALCAO" || modo === "DELIVERY"
        ? itens.findIndex(
            (i) =>
              !i.jaGravado &&
              !Number(i.descontoValor || 0) &&
              !Number(i.descontoPercentual || 0) &&
              chave(i) === chave(novo),
          )
        : -1;
    if (indice >= 0) {
      try {
        const item = itens[indice];
        const atualizado = calcularItem(
          { ...item, quantidade: Number(item.quantidade) + 1 },
          "VALOR",
          0,
        );
        setItens(itens.map((i, n) => (n === indice ? atualizado : i)));
      } catch (e) {
        setErro(e.message);
        return false;
      }
    } else {
      setItens([...itens, novo]);
    }
    if (modo === "MESA") setAbaSalao("ATENDIMENTO");
    if (modo !== "DELIVERY") setAviso("Item adicionado: " + produto.nome);
    return true;
  }

  // Pizza = categoria com temTamanho, ou categoria cujo nome fala em pizza
  function produtoEhPizza(produto) {
    const cat = categorias.find(
      (c) =>
        Number(c.id) === Number(produto.categoriaId ?? produto.categoria?.id),
    );
    if (!cat) return false;
    if (cat.temTamanho === true) return true;
    return (cat.nome || "").toLowerCase().includes("pizza");
  }

  // So pizza (categoria com temTamanho) abre a tela de adicionais

  // So pizza (categoria com temTamanho) abre a tela de adicionais

  // So pizza (categoria com temTamanho) abre a tela de adicionais

  function abrirAdicionais(produto) {
    if (bloqueado) return;
    if (!validarInclusao(produto)) return;
    if (!produtoEhPizza(produto)) {
      adicionar(produto, null, []);
      return;
    }
    setModalAdicionais({
      produto,
      tamanhoId: tamanhos.length > 0 ? tamanhos[0].id : "",
      escolhidos: [],
      observacao: "",
    });
  }

  function mudarQuantidade(indice, delta) {
    alterarQtd(indice, delta);
  }

  function brutoItem(item) {
    return (
      Math.round(Number(item.precoUnitario) * 100) * Number(item.quantidade)
    );
  }

  function calcularItem(item, tipo, valor) {
    const bruto = brutoItem(item);
    const unidades = Math.round(Number(valor) * 100);
    if (
      !Number.isSafeInteger(bruto) ||
      bruto < 0 ||
      bruto > 9999999999 ||
      !Number.isSafeInteger(unidades) ||
      unidades < 0 ||
      (tipo === "PERCENTUAL" && unidades > 10000)
    ) {
      throw new Error("Valor de desconto inválido.");
    }
    const abatimento =
      tipo === "PERCENTUAL"
        ? Math.round((bruto * unidades) / 10000)
        : tipo === "REMOVER"
          ? 0
          : unidades;
    if (abatimento > bruto)
      throw new Error("Desconto superior ao valor do item.");
    return {
      ...item,
      descontoValor: abatimento / 100,
      descontoPercentual: tipo === "PERCENTUAL" ? unidades / 100 : 0,
      total: (bruto - abatimento) / 100,
    };
  }

  function abrirDesconto(indice) {
    if (bloqueado || !itens[indice]) return;
    setModalDesconto({ indice, item: itens[indice] });
  }

  async function confirmarDesconto({ tipo, valor }) {
    if (ocupado || descontoEmCurso.current || !modalDesconto) return;
    const { indice, item } = modalDesconto;
    if (itens[indice] !== item)
      throw new Error("O item mudou. Abra o desconto novamente.");
    const atualizado = calcularItem(item, tipo, valor);
    const limite = Math.round((subtotal - item.total + atualizado.total) * 100);
    if (Math.round(Number(desconto || 0) * 100) > limite)
      throw new Error(
        "Reduza o desconto geral antes de aplicar este desconto.",
      );
    descontoEmCurso.current = true;
    setOcupado(true);
    try {
      if (item.jaGravado) {
        if (!pedido?.id || !item.id)
          throw new Error("Atualize a comanda primeiro.");
        const r = await api.patch(
          `/pedidos/${pedido.id}/itens/${item.id}/desconto`,
          { tipo, valor },
        );
        setPedido(r.data);
        setItens((lista) => [
          ...normalizarItens(r.data.itens),
          ...lista.filter((i) => !i.jaGravado),
        ]);
      } else {
        setItens((lista) =>
          lista.map((i, n) => (n === indice ? atualizado : i)),
        );
      }
      setModalDesconto(null);
      setAviso("Desconto atualizado.");
    } finally {
      descontoEmCurso.current = false;
      setOcupado(false);
    }
  }

  function mudarObservacao(indice, texto) {
    if (ocupado) return;
    setItens((lista) =>
      lista.map((item, i) =>
        i === indice && !item.jaGravado
          ? { ...item, observacao: texto.slice(0, 250) }
          : item,
      ),
    );
  }

  function remover(indice) {
    setItens(itens.filter((_, i) => i !== indice));
  }

  const subtotalBruto = itens.reduce((s, i) => s + brutoItem(i), 0) / 100;
  const descontoItens =
    itens.reduce(
      (s, i) => s + Math.round(Number(i.descontoValor || 0) * 100),
      0,
    ) / 100;
  const subtotal =
    itens.reduce((s, i) => s + Math.round(Number(i.total || 0) * 100), 0) / 100;
  const valorServico = servico ? subtotal * 0.1 : 0;
  const total = Math.max(
    0,
    subtotal + valorServico + Number(taxaEntrega || 0) - Number(desconto || 0),
  );
  const novos = itens.filter((i) => !i.jaGravado);

  function abrirDescontoGeral() {
    if (bloqueado || !itens.length || (modo === "MESA" && !painelAberto))
      return;
    if (servico)
      return setErro(
        "Desmarque a taxa de serviço antes de aplicar o desconto.",
      );
    setErro("");
    setModalDescontoGeral(true);
  }

  function confirmarDescontoGeral({ descontoValor }) {
    if (ocupado || !modalDescontoGeral)
      throw new Error("Operação indisponível.");
    const valor = Math.round(Number(descontoValor) * 100);
    if (
      !Number.isSafeInteger(valor) ||
      valor < 0 ||
      valor > Math.round(subtotal * 100)
    ) {
      throw new Error("Desconto superior ao subtotal líquido ou inválido.");
    }
    setDesconto(valor / 100);
    setModalDescontoGeral(false);
    setAviso(
      valor ? "Desconto geral aplicado à comanda." : "Desconto geral removido.",
    );
  }

  function descontoGeralValido() {
    const valor = Number(desconto);
    return (
      Number.isFinite(valor) &&
      valor >= 0 &&
      Math.round(valor * 100) <= Math.round(subtotal * 100)
    );
  }

  function corpoDoPedido() {
    const b = modo === "BALCAO";
    const d = modo === "DELIVERY";
    return {
      mesaId: modo === "MESA" ? mesa.id : null,
      tipo: b ? "BALCAO" : d ? "DELIVERY" : "MESA",
      clienteNome: b || d ? cliente.trim() : null,
      clienteId: b || d ? clienteId : null,
      clienteTelefone: d ? telefone.trim() : null,
      enderecoEntrega: d ? endereco.trim() : null,
      status: "ABERTO",
      subtotal,
      desconto: Number(desconto || 0),
      taxaEntrega: d ? Number(taxaEntrega || 0) : 0,
      total,
      itens: itens.map((i) => ({
        produtoId: i.produto.id,
        tamanhoId: i.tamanho ? i.tamanho.id : null,
        quantidade: i.quantidade,
        precoUnitario: i.precoUnitario,
        total: i.total,
        descontoValor:
          i.descontoPercentual > 0 ? 0 : Number(i.descontoValor || 0),
        descontoPercentual: Number(i.descontoPercentual || 0),
        observacao: i.observacao || null,
        adicionais: (i.adicionais || []).map((a) => ({
          adicionalId: a.id,
          quantidade: 1,
        })),
      })),
    };
  }

  async function mandarNovos(idPedido) {
    for (const i of novos) {
      await api.post("/pedidos/" + idPedido + "/itens", {
        produtoId: i.produto.id,
        tamanhoId: i.tamanho ? i.tamanho.id : null,
        quantidade: i.quantidade,
        precoUnitario: i.precoUnitario,
        total: i.total,
        descontoValor:
          i.descontoPercentual > 0 ? 0 : Number(i.descontoValor || 0),
        descontoPercentual: Number(i.descontoPercentual || 0),
        observacao: i.observacao || null,
        adicionais: (i.adicionais || []).map((a) => ({
          adicionalId: a.id,
          quantidade: 1,
        })),
      });
    }
  }

  function validarDadosDelivery(recebimento) {
    const taxa = Number(taxaEntrega || 0);
    if (!Number.isFinite(taxa) || taxa < 0 || taxa > 99999999.99) {
      return "Informe uma taxa de entrega válida.";
    }
    if (
      recebimento &&
      (!cliente.trim() ||
        telefone.replace(/[^0-9]/g, "").length < 8 ||
        !endereco.trim())
    ) {
      return "Preencha nome, telefone e endereço para receber o pedido.";
    }
    return "";
  }

  async function lancar() {
    if (bloqueado) return;
    if (modo === "MESA" && !mesa) return setErro("Escolha uma mesa.");
    if (itens.length === 0) return setErro("A comanda está vazia.");
    if (!descontoGeralValido())
      return setErro("Revise o desconto geral antes de salvar.");
    if (modo === "DELIVERY") {
      const erroDelivery = validarDadosDelivery(false);
      if (erroDelivery) return setErro(erroDelivery);
      setErro("");
      setOcupado(true);
      try {
        const salvo = await prepararPedidoParaPagamento();
        setAviso("Pedido nº " + salvo.id + " salvo.");
      } catch (e) {
        setErro(mensagemErro(e));
      } finally {
        setOcupado(false);
      }
      return;
    }
    setErro("");
    setOcupado(true);

    try {
      await conferirEstoqueAntesDeSalvar();
      if (!pedido) {
        const r = await api.post("/pedidos", corpoDoPedido());
        setPedido(r.data);
        setUltimoPedidoImpressao(r.data.id);
        setItens(normalizarItens(r.data.itens));
        setAviso("Pedido nº " + (r.data.id || "") + " aberto.");
      } else {
        if (novos.length > 0) await mandarNovos(pedido.id);
        await api.put("/pedidos/" + pedido.id, corpoDoPedido());
        const r = await api.get("/pedidos/" + pedido.id);
        setPedido(r.data);
        setItens(normalizarItens(r.data.itens));
        setAviso("Comanda do pedido nº " + pedido.id + " atualizada.");
      }
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }
  async function prepararPedidoParaPagamento() {
    await conferirEstoqueAntesDeSalvar();
    let alvo = pedido;

    if (!alvo) {
      const resposta = await api.post("/pedidos", corpoDoPedido());

      alvo = resposta.data;
      setUltimoPedidoImpressao(alvo.id);

      setPedido(alvo);
      setItens(normalizarItens(alvo.itens));
    } else {
      for (const item of novos) {
        const resposta = await api.post("/pedidos/" + alvo.id + "/itens", {
          produtoId: item.produto.id,
          tamanhoId: item.tamanho?.id ?? null,
          quantidade: item.quantidade,
          precoUnitario: item.precoUnitario,
          total: item.total,

          descontoValor:
            item.descontoPercentual > 0 ? 0 : Number(item.descontoValor || 0),

          descontoPercentual: Number(item.descontoPercentual || 0),

          observacao: item.observacao || null,

          adicionais: (item.adicionais || []).map((adicional) => ({
            adicionalId: adicional.id,
            quantidade: 1,
          })),
        });

        alvo = resposta.data;

        setPedido(alvo);
        const itensGravados = normalizarItens(alvo.itens);

        setItens((anteriores) => {
          const pendentes = anteriores.filter((i) => !i.jaGravado);

          return [...itensGravados, ...pendentes.slice(1)];
        });
      }

      if (
        novos.length > 0 ||
        Number(alvo.desconto || 0) !== Number(desconto || 0) ||
        Number(alvo.taxaEntrega || 0) !== Number(taxaEntrega || 0) ||
        (modo !== "MESA" && (alvo.clienteNome || "") !== cliente.trim()) ||
        (modo !== "MESA" && (alvo.clienteId ?? null) !== clienteId) ||
        (modo === "DELIVERY" &&
          ((alvo.clienteTelefone || "") !== telefone.trim() ||
            (alvo.enderecoEntrega || "") !== endereco.trim()))
      ) {
        const resposta = await api.put("/pedidos/" + alvo.id, corpoDoPedido());

        alvo = resposta.data;
      }
    }

    const resposta = await api.get("/pedidos/" + alvo.id);

    alvo = resposta.data;

    setPedido(alvo);
    setItens(normalizarItens(alvo.itens));

    if (alvo.status !== "ABERTO") {
      throw new Error("O pedido não está aberto para recebimento.");
    }

    const valorServidor = Number(alvo.total);

    if (
      !Number.isFinite(valorServidor) ||
      Math.abs(valorServidor - total) > 0.005
    ) {
      throw new Error(
        "O total do servidor difere da comanda. Confira os valores antes de receber.",
      );
    }

    return alvo;
  }

  async function abrirPagamento() {
    if (ocupado || fechando || pagamentoEmCurso.current || !itens.length) {
      return;
    }

    if (modo === "MESA" && !mesa) {
      return setErro("Escolha uma mesa.");
    }

    if (modo === "DELIVERY") {
      const erroDelivery = validarDadosDelivery(true);
      if (erroDelivery) return setErro(erroDelivery);
    }

    if (total <= 0) {
      return setErro("Pedidos com total zerado ainda não podem ser recebidos.");
    }

    if (!descontoGeralValido()) {
      return setErro("Desconto geral inválido.");
    }

    if (servico) {
      return setErro(
        "Desmarque a taxa de serviço: ainda não é registrada pelo servidor.",
      );
    }

    pagamentoEmCurso.current = true;

    setOcupado(true);
    setErro("");
    setResumoPagamento(null);

    try {
      // Verifica a disponibilidade do caixa.

      const turno = await caixaApi.turno();

      if (turno?.turnoAberto !== true) {
        throw new Error("Abra o caixa antes de receber pagamentos.");
      }

      // Impede a preparação de outro recebimento
      // enquanto existir uma operação pendente.

      if (lerOperacaoFinanceira() || operacaoFinanceiraPendente.current) {
        throw new Error(
          "Existe uma operação financeira pendente de confirmação.",
        );
      }

      // Prepara e confere o pedido.

      const alvo = await prepararPedidoParaPagamento();

      // Consulta o resumo financeiro no servidor.

      const resumo = await pagamentosApi.resumo(alvo.id);

      if (!resumo || Number(resumo.pedidoId) !== Number(alvo.id)) {
        throw new Error("Resumo financeiro do pedido indisponível.");
      }

      if (resumo.status !== "ABERTO") {
        throw new Error("O pedido não está aberto para recebimento.");
      }

      if (resumo.saldoInconsistente === true) {
        throw new Error("O pedido possui uma inconsistência financeira.");
      }

      const totalPedido = Number(resumo.total);
      const totalPago = Number(resumo.totalPago);
      const saldo = Number(resumo.saldoPendente);

      if (
        resumo.total == null ||
        resumo.totalPago == null ||
        resumo.saldoPendente == null ||
        !Number.isFinite(totalPedido) ||
        !Number.isFinite(totalPago) ||
        !Number.isFinite(saldo) ||
        totalPedido <= 0 ||
        totalPago < 0 ||
        saldo < 0
      ) {
        throw new Error("Os valores financeiros do pedido são inválidos.");
      }

      const totalCentavos = Math.round(totalPedido * 100);

      const pagoCentavos = Math.round(totalPago * 100);

      const saldoCentavos = Math.round(saldo * 100);

      if (
        totalCentavos !== Math.round(Number(alvo.total) * 100) ||
        pagoCentavos + saldoCentavos !== totalCentavos
      ) {
        throw new Error("Os valores financeiros do pedido não conferem.");
      }

      if (resumo.quitado === true || saldoCentavos <= 0) {
        throw new Error("O pedido não possui saldo pendente para recebimento.");
      }

      setResumoPagamento({
        ...resumo,
        total: totalCentavos / 100,
        totalPago: pagoCentavos / 100,
        saldoPendente: saldoCentavos / 100,
      });

      setFechando(true);
    } catch (e) {
      setResumoPagamento(null);
      setErro(mensagemErro(e));
    } finally {
      pagamentoEmCurso.current = false;
      setOcupado(false);
    }
  }

  async function receber(pagamentos, opcoes = {}) {
    if (pagamentoEmCurso.current || ocupado || !pedido?.id || !resumoPagamento)
      throw new Error("Operação indisponível.");
    const parcial = opcoes.parcial === true;
    if (parcial && modo !== "MESA")
      throw new Error("Parcial permitido apenas em mesas.");
    const id = pedido.id;
    const saldo = Math.round(Number(resumoPagamento.saldoPendente) * 100);
    const soma = pagamentos.reduce(
      (n, p) => n + Math.round(Number(p.valor) * 100),
      0,
    );
    if (
      !Number.isSafeInteger(soma) ||
      soma <= 0 ||
      (parcial ? soma >= saldo : soma !== saldo)
    )
      throw new Error("Valor incompatível com o saldo pendente.");
    const assinatura = JSON.stringify({ id, parcial, pagamentos });
    pagamentoEmCurso.current = true;
    setOcupado(true);
    setErro("");
    try {
      let operacao = lerOperacaoFinanceira();
      if (
        operacao &&
        (operacao.assinatura !== assinatura ||
          operacao.operadorId !== usuarioFinanceiro?.id)
      )
        throw new Error(
          "Recebimento pendente. Repita os mesmos valores e formas.",
        );
      if (!operacao) {
        const turno = await caixaApi.turno();
        if (turno?.turnoAberto !== true)
          throw new Error("O caixa está fechado.");
        const atual = await pagamentosApi.resumo(id);
        if (
          atual.status !== "ABERTO" ||
          atual.saldoInconsistente ||
          atual.quitado ||
          Math.round(Number(atual.saldoPendente) * 100) !== saldo ||
          Math.round(Number(atual.total) * 100) !==
            Math.round(Number(resumoPagamento.total) * 100)
        )
          throw new Error("Saldo alterado. Reabra o pagamento.");
        operacao = {
          assinatura,
          id: Number(id),
          parcial,
          pagamentos,
          empresaId: usuarioFinanceiro.empresaId,
          operadorId: usuarioFinanceiro.id,
          chave: gerarChaveIdempotencia(),
          confirmado: false,
        };
        persistirOperacao(operacao);
      }
      if (!operacao.confirmado) {
        if (parcial)
          await pagamentosApi.registrarParcial(id, pagamentos, operacao.chave);
        else await pagamentosApi.quitar(id, pagamentos, operacao.chave);
        operacao.confirmado = true;
        persistirOperacao(operacao);
      }
      const resumo = await pagamentosApi.resumo(id);
      if (
        Number(resumo.pedidoId) !== Number(id) ||
        resumo.saldoInconsistente ||
        resumo.saldoPendente == null
      )
        throw new Error("Não foi possível conciliar o recebimento.");
      if (parcial && resumo.status === "ABERTO" && !resumo.quitado) {
        const r = await api.get("/pedidos/" + id);
        setPedido(r.data);
        setItens(normalizarItens(r.data.itens));
        setResumoPagamento(resumo);
        concluirOperacao(operacao);
        setUltimoPedidoImpressao(id);
        setFechando(false);
        setAviso(
          "Recebimento parcial registrado. Saldo: " +
            dinheiro(resumo.saldoPendente),
        );
        await carregar();
        return;
      }
      if (
        resumo.status !== "FINALIZADO" ||
        resumo.quitado !== true ||
        Number(resumo.saldoPendente) !== 0
      )
        throw new Error("Recebimento ainda não conciliado.");
      concluirOperacao(operacao);
      setUltimoPedidoImpressao(id);
      setResumoPagamento(null);
      setItens([]);
      setPedido(null);
      setCupom("");
      setCliente("");
      setTelefone("");
      setEndereco("");
      setTaxaEntrega(0);
      setDesconto(0);
      setServico(false);
      setPessoas(1);
      setFechando(false);
      setSenha(id);
      const troco =
        pagamentos.reduce(
          (n, p) =>
            n +
            Math.round(
              (Number(p.valorRecebido ?? p.valor) - Number(p.valor)) * 100,
            ),
          0,
        ) / 100;
      setAviso(
        "Pedido nº " +
          id +
          " quitado." +
          (troco > 0 ? " Troco: " + dinheiro(troco) : ""),
      );
      if (modo === "MESA") {
        setPainelAberto(false);
        setMesa(null);
      }
      if (modo === "DELIVERY") {
        setPainelAberto(false);
        setAbaDelivery("EXPEDICAO");
      }
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
      throw e;
    } finally {
      pagamentoEmCurso.current = false;
      setOcupado(false);
    }
  }

  // Marca o pedido da fila como entregue (sai da fila)
  async function entregar(p) {
    setErro("");
    setOcupado(true);
    try {
      await api.patch("/pedidos/" + p.id + "/entrega");
      setFilaBalcao((lista) => lista.filter((item) => item.id !== p.id));
      setAviso("Pedido nº " + p.id + " entregue.");
      await carregarFila();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  function pedirCancelamento(indice) {
    const item = itens[indice];
    if (!item) return;
    if (!item.jaGravado) {
      remover(indice);
      return;
    }
    if (!item.id)
      return setErro("Atualize a comanda antes de cancelar este item.");
    setModalCancelar({ indice, item });
  }

  async function confirmarCancelamento(motivo) {
    const alvo = modalCancelar;
    if (!alvo) return;
    setModalCancelar(null);
    setErro("");

    setOcupado(true);
    try {
      await api.delete("/pedidos/" + pedido.id + "/itens/" + alvo.item.id, {
        params: { motivo },
      });
      const r = await api.get("/pedidos/" + pedido.id);
      setPedido(r.data);
      setItens((lista) => [
        ...normalizarItens(r.data.itens),
        ...lista.filter((i) => !i.jaGravado),
      ]);
      setDesconto(Number(r.data.desconto || 0));
      setAviso("Item cancelado: " + alvo.item.produto.nome);
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function transferirMesa(novaMesa) {
    if (!pedido || !mesa) return;
    if (Number(novaMesa.id) === Number(mesa.id)) return;
    setErro("");
    setOcupado(true);

    try {
      await api.patch("/pedidos/" + pedido.id + "/mesa", {
        mesaId: novaMesa.id,
      });
      setAviso("Comanda transferida para a mesa " + novaMesa.numero + ".");
      setMesa(novaMesa);
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  function abrirDocumentos(id, setor = null) {
    const numero = Number(id || pedido?.id || senha || ultimoPedidoImpressao);
    if (!Number.isSafeInteger(numero) || numero <= 0) {
      setErro("Salve o pedido antes de consultar os documentos.");
      return;
    }
    setCentralImpressao({ id: numero, setor });
  }

  function verCupom(id) {
    abrirDocumentos(id, "CAIXA");
  }
  function imprimirCupom(id) {
    abrirDocumentos(id, "CAIXA");
  }
  function imprimirCozinha() {
    abrirDocumentos(null, "COZINHA");
  }

  const listaProdutos = useMemo(() => {
    let lista = produtos.filter((p) => p.ativo !== false);
    if (categoria) {
      lista = lista.filter(
        (p) => Number(p.categoriaId) === Number(categoria.id),
      );
    }
    if (busca.trim()) {
      const t = busca.trim().toLowerCase();
      lista = lista.filter(
        (p) =>
          String(p.nome || "")
            .toLowerCase()
            .includes(t) ||
          String(p.codigo || "")
            .toLowerCase()
            .includes(t),
      );
    }

    return lista;
  }, [produtos, categoria, busca]);

  const balcao = modo === "BALCAO";
  const delivery = modo === "DELIVERY";
  const podeLancar = balcao || delivery || !!mesa;

  const medidorFila = abaBalcao === "ATENDER" ? filaBalcao.length : 0;

  // Icone e cor por tipo de categoria
  function iconeDaCategoria(nome) {
    const n = (nome || "").toLowerCase();
    if (n.includes("pizza")) return { icone: "🍕", classe: "pdv-cat-pizza" };
    if (n.includes("bebida") || n.includes("cerveja") || n.includes("refri"))
      return { icone: "🥤", classe: "pdv-cat-bebida" };
    if (n.includes("porç") || n.includes("porc"))
      return { icone: "🍟", classe: "pdv-cat-porcao" };
    if (n.includes("sobremesa"))
      return { icone: "🍰", classe: "pdv-cat-sobremesa" };
    if (n.includes("doce")) return { icone: "🍫", classe: "pdv-cat-doce" };
    if (n.includes("combo")) return { icone: "🎁", classe: "pdv-cat-combo" };
    return { icone: "🏷️", classe: "" };
  }

  function Cardapio() {
    return (
      <div className="pdv-catalogo pdv-cardapio-moderno pdv-cardapio-lista">
        <div className="pdv-busca-caixa">
          <span className="pdv-busca-icone">
            {
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
            }
          </span>

          <input
            ref={buscaRef}
            className="pdv-busca"
            type="text"
            placeholder="Buscar produto pelo nome ou código..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            autoComplete="off"
            aria-label="Buscar produtos"
          />

          {busca.length > 0 && (
            <button
              type="button"
              className="premium-busca-limpar"
              onClick={() => {
                setBusca("");
                buscaRef.current?.focus();
              }}
              title="Limpar pesquisa"
              aria-label="Limpar pesquisa"
            >
              ×
            </button>
          )}
        </div>

        <div
          className="pdv-categorias"
          role="group"
          aria-label="Categorias do cardápio"
        >
          <button
            type="button"
            aria-pressed={categoria === null}
            className={"pdv-cat" + (categoria === null ? " escolhida" : "")}
            onClick={() => setCategoria(null)}
          >
            Todos
          </button>

          {categorias.map((c) => {
            const { classe } = iconeDaCategoria(c.nome);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={categoria?.id === c.id}
                className={
                  "pdv-cat " +
                  classe +
                  (categoria && categoria.id === c.id ? " escolhida" : "")
                }
                onClick={() => setCategoria(c)}
              >
                {c.nome}
              </button>
            );
          })}
        </div>

        {!delivery && (
          <div className="pdv-cardapio-resultados" aria-live="polite">
            <strong>{categoria?.nome || "Todos os produtos"}</strong>
            <span>
              {listaProdutos.length}{" "}
              {listaProdutos.length === 1 ? "produto" : "produtos"}
            </span>
          </div>
        )}
        <div
          className="pdv-lista-produtos"
          tabIndex={0}
          aria-label="Produtos do cardápio"
        >
          {listaProdutos.length === 0 && (
            <div className="vazio pdv-cardapio-vazio">
              <strong>Nenhum produto encontrado.</strong>
              <p>Experimente outro termo ou categoria.</p>
              {(busca || categoria) && (
                <button
                  type="button"
                  className="botao botao-claro"
                  onClick={() => {
                    setBusca("");
                    setCategoria(null);
                  }}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          )}
          {listaProdutos.map((p) => (
            <ProdutoItem
              key={p.id}
              produto={p}
              configuravel={produtoEhPizza(p)}
              bloqueado={
                bloqueado ||
                saldoParaInclusao(p) === null ||
                saldoParaInclusao(p) < 1000
              }
              saldoEstoque={saldoParaInclusao(p)}
              categoriaNome={categoriaDoProduto(p)?.nome}
              onAdicionar={abrirAdicionais}
              premium
              icone={iconeDaCategoria(categoriaDoProduto(p)?.nome).icone}
            />
          ))}
        </div>
      </div>
    );
  }

  function alterarQtd(indice, delta) {
    if (bloqueado) return;
    const item = itens[indice];
    if (!item || item.jaGravado) return;
    try {
      const quantidade = Math.max(1, Number(item.quantidade) + delta);
      if (
        delta > 0 &&
        !validarInclusao(item.produto, quantidade - Number(item.quantidade))
      )
        return;
      const atualizado = calcularItem(
        { ...item, quantidade },
        item.descontoPercentual > 0 ? "PERCENTUAL" : "VALOR",
        item.descontoPercentual || item.descontoValor || 0,
      );
      setItens((lista) => lista.map((i, n) => (n === indice ? atualizado : i)));
    } catch (e) {
      setErro(e.message);
    }
  }

  function removerItem(indice) {
    setItens((lista) => lista.filter((_, i) => i !== indice));
  }

  function abrirCancelamento(i) {
    setModalCancelar({ indice: i, item: itens[i] });
  }

  async function abrirEstorno(id) {
    if (
      !podeEstornar() ||
      ocupado ||
      estornoEmCurso.current ||
      pagamentoEmCurso.current
    )
      return;
    const numero = Number(id);
    if (!Number.isSafeInteger(numero) || numero <= 0) {
      setErro("Informe um número de pedido válido.");
      return;
    }
    estornoEmCurso.current = true;
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      const [resposta, turno] = await Promise.all([
        api.get("/pedidos/" + numero),
        caixaApi.turno(),
      ]);
      if (resposta.data?.status !== "FINALIZADO") {
        throw new Error("Somente vendas finalizadas podem ser estornadas.");
      }
      setConsultarEstorno(false);
      setModalEstorno({
        pedido: resposta.data,
        caixaAberto: turno?.turnoAberto === true,
      });
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      estornoEmCurso.current = false;
      setOcupado(false);
    }
  }

  async function confirmarEstorno(id, motivo) {
    if (
      !podeEstornar() ||
      estornoEmCurso.current ||
      pagamentoEmCurso.current ||
      Number(modalEstorno?.pedido?.id) !== Number(id)
    ) {
      throw new Error("Operação indisponível.");
    }
    estornoEmCurso.current = true;
    setOcupado(true);
    try {
      await pagamentosApi.estornar(id, motivo);
      setFilaBalcao((lista) =>
        lista.filter((p) => Number(p.id) !== Number(id)),
      );
      setSenha((atual) => (Number(atual) === Number(id) ? null : atual));
      setNumeroEstorno("");
      setAviso("Estorno do pedido nº " + id + " registrado com sucesso.");
      setModalEstorno(null);
      await carregar();
    } finally {
      estornoEmCurso.current = false;
      setOcupado(false);
    }
  }

  function ConsumoSalao() {
    const grupos = new Map();
    itens.forEach((item, indice) => {
      const chave = JSON.stringify([
        item.produto.id,
        item.tamanho?.id,
        (item.adicionais || []).map((a) => [a.id, a.preco, a.nome]).sort(),
        item.precoUnitario,
        item.observacao,
        item.jaGravado,
        item.descontoPercentual,
        item.descontoValor,
        detalharConsumo ? indice : null,
      ]);
      const linha = grupos.get(chave) || {
        ...item,
        quantidade: 0,
        total: 0,
        descontoValor: 0,
      };
      linha.quantidade += Number(item.quantidade);
      linha.total += Math.round(Number(item.total) * 100);
      linha.descontoValor += Math.round(Number(item.descontoValor || 0) * 100);
      grupos.set(chave, linha);
    });
    const linhas = [...grupos.entries()].filter(([, i]) =>
      [
        i.produto.nome,
        i.tamanho?.nome,
        ...(i.adicionais || []).map((a) => a.nome),
        i.observacao,
      ]
        .join(" ")
        .toLowerCase()
        .includes(buscaConsumo.trim().toLowerCase()),
    );
    return (
      <section className="salao-consumo-painel">
        <h3>Consumo do atendimento atual</h3>
        <input
          className="pdv-busca"
          aria-label="Pesquisar consumo"
          placeholder="Pesquisar produto consumido"
          value={buscaConsumo}
          onChange={(e) => setBuscaConsumo(e.target.value)}
        />
        <button
          type="button"
          className="botao botao-claro"
          aria-pressed={detalharConsumo}
          onClick={() => setDetalharConsumo((v) => !v)}
        >
          {detalharConsumo ? "Consolidar" : "Detalhar lançamentos"}
        </button>
        <p>
          {itens.reduce((n, i) => n + Number(i.quantidade), 0)} unidades ·{" "}
          {novos.length} lançamentos não salvos
        </p>
        <div className="salao-consumo-lista">
          <table className="pdv-tabela-pedido">
            <thead>
              <tr>
                <th>Produto</th>
                <th>Qtd.</th>
                <th>Unitário</th>
                <th>Desconto</th>
                <th>Total</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map(([chave, i]) => (
                <tr key={chave}>
                  <td>
                    <strong>{i.produto.nome}</strong>
                    <small>{i.tamanho?.nome}</small>
                    <small>
                      {(i.adicionais || []).map((a) => a.nome).join(", ")}
                    </small>
                    <small>{i.observacao}</small>
                  </td>
                  <td>{i.quantidade}</td>
                  <td>{dinheiro(i.precoUnitario)}</td>
                  <td>{dinheiro(i.descontoValor / 100)}</td>
                  <td>{dinheiro(i.total / 100)}</td>
                  <td>{i.jaGravado ? "Registrado" : "Pendente"}</td>
                </tr>
              ))}
              {!linhas.length && (
                <tr>
                  <td colSpan={6}>Nenhum lançamento encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p>
          Subtotal líquido dos itens: <strong>{dinheiro(subtotal)}</strong>
        </p>
      </section>
    );
  }

  function Comanda() {
    return (
      <div
        className={"pdv-comanda" + (!balcao ? " pdv-comanda-unificada" : "")}
      >
        <div className="pdv-comanda-topo">
          <h3>
            {balcao
              ? "Balcão" + (cliente ? " — " + cliente : "")
              : delivery
                ? "Comanda"
                : mesa
                  ? "Mesa " + mesa.numero
                  : "Comanda"}
            {pedido && (
              <small className="pdv-numero"> · pedido nº {pedido.id}</small>
            )}
          </h3>
          {delivery && (
            <span className="dl-itens-contagem" aria-live="polite">
              {itens.reduce(
                (quantidade, item) => quantidade + Number(item.quantidade),
                0,
              )}{" "}
              un.
            </span>
          )}
          {delivery && (pedido || itens.length > 0) && (
            <button
              type="button"
              className="dl-botao"
              disabled={bloqueado}
              onClick={() => {
                if (confirmarDescarte()) trocarModo("DELIVERY");
              }}
            >
              {pedido && !pendente ? "Iniciar outro pedido" : "Limpar comanda"}
            </button>
          )}
          {modo === "MESA" && (
            <span className="salao-comanda-identificacao">
              {pessoas} pessoa(s) · {itens.length} lançamentos
            </span>
          )}
          {modo === "MESA" && (
            <button
              className="pdv-fechar-x"
              onClick={fecharPainel}
              title="Voltar para a grade"
            >
              ✕
            </button>
          )}
        </div>

        {modo === "MESA" && (
          <nav
            className="salao-comanda-abas"
            aria-label="Central de atendimento"
          >
            {[
              ["ATENDIMENTO", "Atendimento"],
              ["CONSUMO", "Consumo"],
              ["CONFERENCIA", "Conferência"],
              ["OPERACOES", "Operações"],
            ].map(([id, nome]) => (
              <button
                key={id}
                type="button"
                className="botao botao-claro"
                aria-pressed={abaSalao === id}
                disabled={bloqueado}
                onClick={() => {
                  setAbaSalao(id);
                  setMostrarCupom(false);
                  setMostrarOperacoes(false);
                }}
              >
                {nome}
              </button>
            ))}
          </nav>
        )}
        {modo === "MESA" && abaSalao === "CONSUMO" && ConsumoSalao()}
        {modo === "MESA" && abaSalao === "CONFERENCIA" && (
          <section className="salao-conferencia-painel">
            <h3>Conferência da conta</h3>
            <p>Subtotal bruto: {dinheiro(subtotalBruto)}</p>
            <p>Descontos dos itens: {dinheiro(descontoItens)}</p>
            <p>Desconto geral: {dinheiro(desconto)}</p>
            <p>
              Total: <strong>{dinheiro(total)}</strong>
            </p>
            <p>
              Estimativa por pessoa:{" "}
              {Number.isSafeInteger(Number(pessoas)) && Number(pessoas) > 0
                ? dinheiro(total / Number(pessoas))
                : "Informe uma quantidade válida"}
            </p>
            <small>
              Estimativa informativa; não registra pagamentos separados. Pessoas
              informadas nesta sessão.
            </small>
          </section>
        )}
        {balcao && (
          <label className="pdv-campo pdv-cliente-compacto">
            <span>Nome do cliente</span>
            <input
              ref={clienteRef}
              type="text"
              placeholder="Consumidor final"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
            />
          </label>
        )}

        {delivery && (
          <div className="dl-cliente">
            <div className="dl-cliente-nome">
              <label className="pdv-campo">
                <span>Nome do cliente</span>
                <input
                  ref={clienteRef}
                  type="text"
                  maxLength={120}
                  autoComplete="off"
                  placeholder="Nome ou telefone cadastrado"
                  value={cliente}
                  onChange={(e) => {
                    definirCliente(e.target.value);
                    setClienteId(null);
                    setResultadosCliente([]);
                    setEstadoPesquisaCliente("");
                    setPesquisaCliente(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setPesquisaCliente(false);
                  }}
                />
              </label>
              {pesquisaCliente &&
                !bloqueado &&
                clienteId === null &&
                cliente.trim().length >= 2 && (
                  <div className="dl-clientes-encontrados">
                    {estadoPesquisaCliente && (
                      <small role="status">{estadoPesquisaCliente}</small>
                    )}
                    {resultadosCliente.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => {
                          definirCliente(c.nome);
                          setClienteId(c.id);
                          setTelefone(c.telefone || "");
                          setEndereco(
                            [c.endereco, c.complemento, c.bairro]
                              .filter(Boolean)
                              .join(", ")
                              .slice(0, 500),
                          );
                          setPesquisaCliente(false);
                          setResultadosCliente([]);
                        }}
                      >
                        <span>{c.nome}</span> <small>{c.telefone}</small>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPesquisaCliente(false)}
                    >
                      Usar nome digitado
                    </button>
                  </div>
                )}
            </div>
            <label className="pdv-campo">
              <span>Telefone</span>
              <input
                type="tel"
                maxLength={30}
                placeholder="(00) 00000-0000"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </label>
            <label className="pdv-campo dl-endereco">
              <span>Endereço de entrega</span>
              <input
                type="text"
                maxLength={500}
                placeholder="Rua, número, bairro e complemento"
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
              />
            </label>
            <label className="pdv-campo">
              <span>Taxa (R$)</span>
              <input
                aria-label="Taxa de entrega em reais"
                type="number"
                min="0"
                max="99999999.99"
                step="0.01"
                value={taxaEntrega}
                onChange={(e) => setTaxaEntrega(e.target.value)}
              />
            </label>
          </div>
        )}
        {(modo !== "MESA" || abaSalao === "ATENDIMENTO") && (
          <div
            className="pdv-comanda-itens"
            ref={listaItensRef}
            tabIndex={0}
            aria-label="Itens do pedido"
          >
            {
              <table className="pdv-tabela-pedido">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Qtd.</th>
                    <th>Unitário</th>
                    <th>Desconto</th>
                    <th>Total</th>
                    <th>Ação</th>
                  </tr>
                </thead>

                <tbody>
                  {itens.length === 0 && (
                    <tr>
                      <td colSpan={6} className="pdv-tabela-vazia">
                        Nenhum produto lançado.
                      </td>
                    </tr>
                  )}

                  {itens.map((it, i) => {
                    return (
                      <tr key={it.id ?? i}>
                        <td>
                          <strong className="pdv-tabela-produto">
                            {it.produto.nome}
                          </strong>

                          {it.tamanho?.nome && <small>{it.tamanho.nome}</small>}

                          {it.adicionais?.length > 0 && (
                            <small>
                              + {it.adicionais.map((a) => a.nome).join(", ")}
                            </small>
                          )}
                          {modo !== "MESA" && (
                            <button
                              type="button"
                              className="pdv-observacao-atalho"
                              disabled={bloqueado}
                              title={it.observacao || "Adicionar observação"}
                              onClick={() =>
                                setModalObservacao({
                                  indice: i,
                                  item: it,
                                  texto: it.observacao || "",
                                })
                              }
                            >
                              {delivery
                                ? it.observacao
                                  ? "Ver obs."
                                  : "Obs."
                                : it.observacao
                                  ? "Ver observação"
                                  : "+ Obs."}
                            </button>
                          )}
                        </td>

                        <td>
                          {modo === "MESA" && it.jaGravado ? (
                            <strong>{it.quantidade}</strong>
                          ) : (
                            <div className="pdv-tabela-qtd">
                              <button
                                type="button"
                                disabled={
                                  it.jaGravado || (balcao ? bloqueado : ocupado)
                                }
                                onClick={() => alterarQtd(i, -1)}
                                aria-label="Diminuir quantidade"
                              >
                                −
                              </button>

                              <strong>{it.quantidade}</strong>

                              <button
                                type="button"
                                disabled={
                                  it.jaGravado || (balcao ? bloqueado : ocupado)
                                }
                                onClick={() => alterarQtd(i, 1)}
                                aria-label="Aumentar quantidade"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="pdv-tabela-unitario">
                          {dinheiro(it.precoUnitario)}
                        </td>

                        <td>
                          {modo === "MESA" ? (
                            <span>
                              {it.descontoValor > 0
                                ? dinheiro(it.descontoValor)
                                : "—"}
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="pdv-item-desconto"
                              disabled={bloqueado}
                              onClick={() => abrirDesconto(i)}
                              aria-label={`Desconto de ${it.produto.nome}`}
                            >
                              {it.descontoPercentual > 0
                                ? `${it.descontoPercentual}% · `
                                : ""}
                              {it.descontoValor > 0
                                ? dinheiro(it.descontoValor)
                                : delivery
                                  ? "%"
                                  : "Aplicar"}
                            </button>
                          )}
                        </td>
                        <td className="pdv-tabela-total">
                          {dinheiro(it.total)}
                        </td>

                        <td>
                          {modo === "MESA" ? (
                            <details className="salao-item-acoes">
                              <summary
                                aria-label={`Ações de ${it.produto.nome}`}
                              >
                                ⋮
                              </summary>
                              <div>
                                <button
                                  type="button"
                                  disabled={bloqueado}
                                  onClick={() =>
                                    setModalObservacao({
                                      indice: i,
                                      item: it,
                                      texto: it.observacao || "",
                                    })
                                  }
                                >
                                  Observação
                                </button>
                                <button
                                  type="button"
                                  disabled={bloqueado}
                                  onClick={() => abrirDesconto(i)}
                                >
                                  Desconto
                                </button>
                                <button
                                  type="button"
                                  disabled={bloqueado}
                                  onClick={() => pedirCancelamento(i)}
                                >
                                  {it.jaGravado ? "Cancelar" : "Remover"}
                                </button>
                              </div>
                            </details>
                          ) : (
                            <button
                              type="button"
                              className="pdv-tabela-remover"
                              disabled={balcao ? bloqueado : ocupado}
                              onClick={() => pedirCancelamento(i)}
                              title="Remover produto"
                              aria-label={`Remover ${it.produto.nome}`}
                            >
                              ×
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            }
          </div>
        )}

        {modo === "MESA" && abaSalao === "OPERACOES" && (
          <section
            className="salao-conferencia-painel salao-operacoes-painel"
            aria-label="Operações da mesa"
          >
            <h3>Operações da mesa</h3>
            <div
              className="salao-operacoes-grade"
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
                gap: 12,
                alignContent: "start",
              }}
            >
              <section className="pdv-campo">
                <h4>Atendimento</h4>
                <label className="pdv-campo">
                  <span>Pessoas na mesa</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={pessoas}
                    disabled={bloqueado}
                    onChange={(e) => setPessoas(e.target.value)}
                    onBlur={() => {
                      if (
                        !Number.isSafeInteger(Number(pessoas)) ||
                        Number(pessoas) < 1
                      )
                        setPessoas(1);
                    }}
                  />
                </label>
                <small>Quantidade informada nesta sessão.</small>
              </section>
              <section className="pdv-campo">
                <h4>Transferência</h4>
                <label className="pdv-campo">
                  <span>Mesa de destino</span>
                  <select
                    value=""
                    disabled={bloqueado || !pedido || !mesa}
                    onChange={(e) => {
                      const m = mesas.find(
                        (x) => Number(x.id) === Number(e.target.value),
                      );
                      if (
                        m &&
                        window.confirm(
                          `Transferir a comanda da mesa ${mesa.numero} para a mesa ${m.numero}?`,
                        )
                      )
                        transferirMesa(m);
                    }}
                  >
                    <option value="">Selecionar mesa</option>
                    {mesas
                      .filter(
                        (m) =>
                          Number(m.id) !== Number(mesa?.id) &&
                          situacaoMesa(m) === "LIVRE",
                      )
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          Mesa {m.numero}
                        </option>
                      ))}
                  </select>
                </label>
                <small>
                  {pedido
                    ? "Somente mesas livres são exibidas."
                    : "Salve a comanda antes de transferir."}
                </small>
              </section>
              <section className="pdv-campo">
                <h4>Financeiro</h4>
                <button
                  type="button"
                  className="botao botao-claro"
                  disabled={bloqueado || !itens.length}
                  onClick={abrirDescontoGeral}
                >
                  Desconto geral
                </button>
                <small>
                  Cupom de desconto e taxa de serviço: integração pendente.
                </small>
              </section>
              <section className="pdv-campo">
                <h4>Impressão</h4>
                <button
                  type="button"
                  className="botao botao-claro"
                  disabled={
                    bloqueado ||
                    !pedido ||
                    !!novos.length ||
                    Number(desconto) !== Number(pedido?.desconto || 0)
                  }
                  onClick={() => imprimirCupom(pedido.id)}
                >
                  Imprimir cupom
                </button>
                <small>
                  Impressão da comanda registrada. Salve alterações antes de
                  imprimir.
                </small>
              </section>
            </div>
          </section>
        )}
        {modo === "MESA" ? (
          <div className="salao-comanda-rodape">
            {abaSalao !== "OPERACOES" && (
              <div className="salao-comanda-operacoes">
                <button
                  type="button"
                  className="botao botao-claro"
                  disabled={bloqueado || !itens.length}
                  onClick={abrirDescontoGeral}
                >
                  Desconto
                </button>
                <button
                  type="button"
                  className="botao botao-claro"
                  disabled={bloqueado}
                  onClick={() => {
                    setMostrarCupom(false);
                    setMostrarOperacoes(false);
                    setAbaSalao("OPERACOES");
                  }}
                >
                  Mais operações
                </button>
              </div>
            )}
            <div className="salao-comanda-resumo">
              <span>
                Subtotal bruto <strong>{dinheiro(subtotalBruto)}</strong>
              </span>
              <span>
                Descontos dos itens <strong>{dinheiro(descontoItens)}</strong>
              </span>
              <span>
                Desconto geral <strong>{dinheiro(desconto)}</strong>
              </span>
              <div className="salao-comanda-total">
                <span>Total a pagar</span>
                <strong>{dinheiro(total)}</strong>
              </div>
            </div>
            <div className="salao-comanda-acoes">
              <button
                type="button"
                className="botao botao-claro"
                disabled={
                  bloqueado ||
                  !itens.length ||
                  (!!pedido &&
                    !novos.length &&
                    Number(desconto) === Number(pedido.desconto || 0))
                }
                onClick={lancar}
              >
                Salvar comanda
              </button>
              <button
                type="button"
                className="botao botao-claro"
                disabled={bloqueado || !pedido || !!novos.length}
                onClick={imprimirCozinha}
              >
                Enviar à cozinha
              </button>
              <button
                type="button"
                className="botao botao-verde"
                disabled={bloqueado || !itens.length}
                onClick={abrirPagamento}
              >
                Receber
              </button>
            </div>
          </div>
        ) : delivery ? (
          <footer className="dl-fechamento">
            <div className="dl-financeiro">
              <div className="dl-valores">
                <span>
                  Subtotal <strong>{dinheiro(subtotalBruto)}</strong>
                </span>
                <span>
                  Desc. itens <strong>{dinheiro(descontoItens)}</strong>
                </span>
                <span>
                  Desc. geral <strong>{dinheiro(desconto)}</strong>
                </span>
                <span>
                  Entrega <strong>{dinheiro(taxaEntrega)}</strong>
                </span>
              </div>
              <div className="dl-pagamento">
                <div>
                  <span>Total a pagar</span>
                  <strong>{dinheiro(total)}</strong>
                </div>
                <div className="dl-acoes-comanda">
                  <button
                    type="button"
                    className="dl-botao"
                    disabled={
                      bloqueado || !itens.length || (!!pedido && !pendente)
                    }
                    onClick={lancar}
                  >
                    <Save size={15} />{" "}
                    {pedido ? "Salvar alterações" : "Salvar em aberto"}
                  </button>
                  <button
                    type="button"
                    className="dl-botao"
                    disabled={bloqueado || !itens.length}
                    onClick={abrirDescontoGeral}
                  >
                    <Percent size={15} /> Desconto
                  </button>
                  {pedido && (
                    <>
                      <button
                        type="button"
                        className="dl-botao"
                        disabled={bloqueado || pendente}
                        title={
                          pendente
                            ? "Salve as alterações para imprimir"
                            : "Visualizar via da cozinha"
                        }
                        onClick={() =>
                          setImpressaoDelivery({
                            pedidoId: pedido.id,
                            tipo: "COZINHA",
                          })
                        }
                      >
                        <Printer size={15} /> Cozinha
                      </button>
                      <button
                        type="button"
                        className="dl-botao"
                        disabled={bloqueado || pendente}
                        title={
                          pendente
                            ? "Salve as alterações para imprimir"
                            : "Visualizar cupom"
                        }
                        onClick={() =>
                          setImpressaoDelivery({
                            pedidoId: pedido.id,
                            tipo: "CUPOM",
                          })
                        }
                      >
                        <Printer size={15} /> Cupom
                      </button>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  className="dl-botao dl-receber"
                  disabled={bloqueado || !itens.length}
                  onClick={abrirPagamento}
                >
                  <CreditCard size={16} /> Receber pagamento
                </button>
              </div>
            </div>
          </footer>
        ) : (
          <div className="pdv-comanda-corpo">
            {!balcao && !delivery && (
              <button
                type="button"
                className="botao botao-claro pdv-cupom-atalho"
                disabled={bloqueado}
                aria-expanded={mostrarCupom}
                onClick={() => setMostrarCupom((v) => !v)}
              >
                {mostrarCupom
                  ? "Ocultar cupom"
                  : cupom
                    ? "Editar cupom"
                    : "Cupom de desconto"}
              </button>
            )}
            {mostrarCupom && !delivery && (
              <label className="pdv-campo">
                <span>Cupom de desconto</span>
                <input
                  type="text"
                  placeholder="Código do cupom"
                  value={cupom}
                  onChange={(e) => setCupom(e.target.value)}
                />
              </label>
            )}
            <div className="pdv-linha-dupla">
              <div className="pdv-campo">
                <span>{balcao ? "Desconto do pedido" : "Desconto geral"}</span>
                <button
                  type="button"
                  className="botao botao-claro pdv-item-desconto"
                  disabled={bloqueado || !itens.length}
                  onClick={abrirDescontoGeral}
                >
                  {Number(desconto) > 0
                    ? dinheiro(desconto) + " · Editar"
                    : "Aplicar desconto"}
                </button>
              </div>

              {modo === "MESA" && (
                <label className="pdv-campo">
                  <span>Pessoas na mesa</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={pessoas}
                    onChange={(e) => setPessoas(e.target.value)}
                  />
                </label>
              )}
            </div>

            {modo === "MESA" && (
              <label className="pdv-servico">
                <input
                  type="checkbox"
                  checked={servico}
                  disabled
                  onChange={(e) => setServico(e.target.checked)}
                />
                <span>
                  Taxa de serviço (aguardando integração com o servidor)
                </span>
              </label>
            )}

            {
              <div className="premium-resumo-financeiro">
                <div className="premium-resumo-titulo">RESUMO FINANCEIRO</div>

                <div className="premium-resumo-valores">
                  <div className="premium-resumo-linha">
                    <span>Subtotal bruto</span>
                    <strong>{dinheiro(subtotalBruto)}</strong>
                  </div>
                  <div className="premium-resumo-linha premium-resumo-desconto">
                    <span>Descontos dos itens</span>
                    <strong>− {dinheiro(descontoItens)}</strong>
                  </div>

                  <div className="premium-resumo-linha">
                    <span>Subtotal líquido</span>
                    <strong>{dinheiro(subtotal)}</strong>
                  </div>
                  {valorServico > 0 && (
                    <div className="premium-resumo-linha">
                      <span>Taxa de serviço</span>
                      <strong>{dinheiro(valorServico)}</strong>
                    </div>
                  )}

                  {Number(taxaEntrega || 0) > 0 && (
                    <div className="premium-resumo-linha">
                      <span>Taxa de entrega</span>
                      <strong>{dinheiro(Number(taxaEntrega || 0))}</strong>
                    </div>
                  )}

                  <div className="premium-resumo-linha premium-resumo-desconto">
                    <span>Desconto geral</span>
                    <strong>
                      {Number(desconto || 0) > 0 ? "- " : ""}
                      {dinheiro(Number(desconto || 0))}
                    </strong>
                  </div>
                </div>

                <div className="premium-total-area">
                  <span className="premium-total-label">TOTAL A PAGAR</span>

                  <strong className="premium-total-valor">
                    {dinheiro(total)}
                  </strong>
                </div>
                <button
                  type="button"
                  className="premium-finalizar"
                  disabled={
                    itens.length === 0 || (balcao ? bloqueado : ocupado)
                  }
                  onClick={abrirPagamento}
                >
                  <span className="premium-finalizar-icone">✓</span>

                  <span>
                    {ocupado
                      ? "Processando..."
                      : balcao || delivery
                        ? "Receber pagamento"
                        : "Finalizar pedido"}
                  </span>
                </button>
              </div>
            }

            {!pedido && !balcao && (
              <button
                className="botao botao-claro botao-largo"
                disabled={bloqueado || !itens.length}
                onClick={lancar}
              >
                {delivery ? "Salvar em aberto" : "Salvar pedido sem receber"}
              </button>
            )}
            {pedido && (
              <>
                <button
                  className={
                    balcao
                      ? "botao botao-claro botao-largo pdv-finalizar"
                      : "botao botao-verde botao-largo pdv-finalizar"
                  }
                  disabled={
                    bloqueado ||
                    (delivery
                      ? !pendente
                      : !novos.length &&
                        Number(desconto) === Number(pedido.desconto || 0))
                  }
                  onClick={lancar}
                >
                  {novos.length
                    ? "➕ Enviar novos itens"
                    : delivery
                      ? "Salvar alterações"
                      : "Salvar desconto geral"}
                </button>

                {modo === "MESA" && mesa && (
                  <select
                    className="pdv-campo"
                    defaultValue=""
                    onChange={(e) => {
                      const m = mesas.find(
                        (x) => Number(x.id) === Number(e.target.value),
                      );
                      if (m) transferirMesa(m);
                    }}
                  >
                    <option value="">🔄 Transferir para outra mesa...</option>
                    {mesas
                      .filter((m) => Number(m.id) !== Number(mesa.id))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          Mesa {m.numero}
                        </option>
                      ))}
                  </select>
                )}

                <div className="pdv-acoes">
                  <button
                    className="botao botao-claro"
                    onClick={() => imprimirCozinha()}
                  >
                    🍳 Cozinha
                  </button>
                  <button
                    className="botao botao-claro"
                    onClick={() => imprimirCupom(pedido.id)}
                  >
                    🧾 Cupom
                  </button>
                </div>
              </>
            )}

            {balcao && !integrado && (
              <button
                className="botao botao-claro botao-largo"
                onClick={() =>
                  setAbaBalcao(abaBalcao === "ATENDER" ? "RETIRADA" : "ATENDER")
                }
              >
                {abaBalcao === "ATENDER"
                  ? "📋 Ver fila de retirada"
                  : "🛒 Voltar para atender"}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (recuperacao)
    return (
      <div className="pdv">
        <section className="aviso aviso-erro" role="alert">
          <h2>Recebimento pendente de confirmação</h2>
          {recuperacao.falha ? (
            <p>{recuperacao.falha}</p>
          ) : (
            <>
              <p>
                Pedido nº {recuperacao.id} ·{" "}
                {recuperacao.parcial ? "Parcial" : "Quitação"}
              </p>
              <p>
                Valor:{" "}
                {dinheiro(
                  recuperacao.pagamentos.reduce(
                    (n, p) => n + Number(p.valor),
                    0,
                  ),
                )}
              </p>
              <p>
                Não cobre novamente o cliente. A recuperação utiliza a chave
                original.
              </p>
              <button
                type="button"
                className="botao"
                disabled={
                  ocupado || recuperacao.operadorId !== usuarioFinanceiro?.id
                }
                onClick={recuperarRecebimento}
              >
                {ocupado ? "Conferindo..." : "Recuperar recebimento"}
              </button>
              {recuperacao.operadorId !== usuarioFinanceiro?.id && (
                <p>Entre com o operador original.</p>
              )}
            </>
          )}
          {erro && <p>{erro}</p>}
        </section>
      </div>
    );

  return (
    <div
      className={`pdv${balcao ? " pdv-balcao-premium" + (abaBalcao === "ATENDER" ? " bc-active" : "") : delivery ? " pdv-delivery" : ""}`}
    >
      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && (
        <div
          role="status"
          className={
            delivery ? "dl-notificacao" : "aviso aviso-ok pdv-notificacao"
          }
          style={
            balcao
              ? {
                  position: "fixed",
                  right: 20,
                  bottom: 48,
                  zIndex: 100,
                  maxWidth: 420,
                  pointerEvents: "none",
                }
              : undefined
          }
        >
          {aviso}
        </div>
      )}

      {!integrado && (
        <div className={balcao ? "premium-header" : "pdv-header-original"}>
          {balcao && (
            <div className="premium-header-identidade">
              <div className="premium-header-icone">🛒</div>

              <div className="premium-header-titulos">
                <h1>PDV — Balcão</h1>
                <span>Ponto de venda</span>
              </div>
            </div>
          )}

          <div className="pdv-modo">
            {[
              { k: "MESA", txt: "🍽️ Mesa" },
              { k: "BALCAO", txt: "🥡 Balcão" },
              { k: "DELIVERY", txt: "🛵 Delivery" },
            ].map((o) => (
              <button
                key={o.k}
                className={
                  "pdv-modo-botao" + (modo === o.k ? " escolhido" : "")
                }
                onClick={() => {
                  if (confirmarDescarte()) trocarModo(o.k);
                }}
              >
                {o.txt}
              </button>
            ))}
          </div>

          {balcao && (
            <div className="premium-header-status">
              <span className="premium-status-ponto"></span>
              Atendimento Balcão
            </div>
          )}
        </div>
      )}

      {podeEstornar() && modo === "MESA" && painelAberto && (
        <button
          className="botao botao-claro"
          disabled={bloqueado}
          onClick={() => {
            setErro("");
            setConsultarEstorno(true);
          }}
        >
          Estornar venda
        </button>
      )}
      {podeEstornar() && consultarEstorno && (
        <div
          className="pdv-janela-fundo"
          onClick={() => !ocupado && setConsultarEstorno(false)}
        >
          <form
            className="cartao pdv-consulta-estorno"
            role="dialog"
            aria-modal="true"
            aria-label="Consultar venda para estorno"
            onClick={(e) => e.stopPropagation()}
            style={{ width: "min(440px, 90vw)", margin: "auto" }}
            onSubmit={(e) => {
              e.preventDefault();
              abrirEstorno(numeroEstorno);
            }}
          >
            <label className="pdv-campo">
              <span>Estornar venda finalizada — número do pedido</span>
              <input
                autoFocus
                type="number"
                min="1"
                step="1"
                required
                value={numeroEstorno}
                onChange={(e) => setNumeroEstorno(e.target.value)}
                disabled={ocupado}
              />
            </label>
            <button
              type="submit"
              className="botao botao-vermelho"
              disabled={ocupado || !numeroEstorno}
            >
              Consultar venda para estorno
            </button>
            <button
              type="button"
              className="botao botao-claro"
              disabled={ocupado}
              onClick={() => setConsultarEstorno(false)}
            >
              Voltar
            </button>
            {erro && <p role="alert">{erro}</p>}
          </form>
        </div>
      )}

      {modo === "MESA" && !painelAberto && (
        <section className="pdv-salao">
          <div className="pdv-salao-barra">
            <div
              className="pdv-salao-filtros"
              role="group"
              aria-label="Situação das mesas"
            >
              {[
                ["TODAS", "Todas"],
                ["LIVRE", "Livres"],
                ["OCUPADA", "Ocupadas"],
                ["RESERVADA", "Reservadas"],
              ].map(([status, rotulo]) => (
                <button
                  key={status}
                  type="button"
                  className={
                    "botao botao-claro" +
                    (filtroMesas === status ? " pdv-salao-filtro-ativo" : "")
                  }
                  aria-pressed={filtroMesas === status}
                  onClick={() => setFiltroMesas(status)}
                >
                  {rotulo} (
                  {status === "TODAS"
                    ? mesas.length
                    : mesas.filter((m) => situacaoMesa(m) === status).length}
                  )
                </button>
              ))}
            </div>
            <button
              type="button"
              className="botao botao-claro"
              disabled={bloqueado}
              onClick={carregar}
            >
              Atualizar
            </button>
            {podeEstornar() && (
              <button
                type="button"
                className="botao botao-claro"
                disabled={bloqueado}
                onClick={() => {
                  setErro("");
                  setConsultarEstorno(true);
                }}
              >
                Estornar venda
              </button>
            )}
          </div>
          <div className="pdv-salao-resumo">
            <span>
              Ocupação:{" "}
              <strong>
                {mesas.length
                  ? (
                      (100 *
                        mesas.filter((m) => situacaoMesa(m) === "OCUPADA")
                          .length) /
                      mesas.length
                    ).toLocaleString("pt-BR", { maximumFractionDigits: 1 })
                  : 0}
                %
              </strong>
            </span>
            <span>
              Consumo em aberto:{" "}
              <strong>
                {dinheiro(mesas.reduce((s, m) => s + consumoDaMesa(m), 0))}
              </strong>
            </span>
          </div>
          <div className="pdv-grade-cheia pdv-salao-grade">
            {mesas
              .filter(
                (m) =>
                  filtroMesas === "TODAS" || situacaoMesa(m) === filtroMesas,
              )
              .slice()
              .sort((a, b) =>
                String(a.numero).localeCompare(String(b.numero), "pt-BR", {
                  numeric: true,
                }),
              )
              .map((m) => {
                const status = situacaoMesa(m);
                const pedidosMesa = pedidosAbertos.filter(
                  (p) => Number(p.mesaId) === Number(m.id),
                );
                const aberto = pedidoDaMesa(m);
                const quantidade = pedidosMesa.every((p) =>
                  Array.isArray(p.itens),
                )
                  ? pedidosMesa.reduce(
                      (s, p) =>
                        s +
                        p.itens.reduce(
                          (n, i) => n + Number(i.quantidade || 0),
                          0,
                        ),
                      0,
                    )
                  : null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={bloqueado}
                    className={
                      "pdv-mesa-grande pdv-salao-mesa " +
                      (status === "OCUPADA"
                        ? "ocupada"
                        : status === "RESERVADA"
                          ? "reservada"
                          : "")
                    }
                    onClick={() => escolherMesa(m)}
                  >
                    <span className="pdv-mesa-titulo">Mesa {m.numero}</span>
                    <span className="pdv-mesa-linha">
                      {status === "OCUPADA"
                        ? "Ocupada"
                        : status === "LIVRE"
                          ? "Livre"
                          : status === "RESERVADA"
                            ? "Reservada"
                            : status}
                    </span>
                    <span className="pdv-mesa-tempo">
                      {aberto
                        ? tempoTexto(aberto.criadoEm) || "Comanda aberta"
                        : " "}
                    </span>
                    <span className="pdv-salao-itens">
                      {aberto
                        ? quantidade === null
                          ? "Consultar itens"
                          : `${quantidade} itens`
                        : status === "OCUPADA"
                          ? "Consultar comanda"
                          : "Atender"}
                    </span>
                    <span className="pdv-mesa-valor">
                      {aberto ? dinheiro(consumoDaMesa(m)) : " "}
                    </span>
                  </button>
                );
              })}
            {!mesas.some(
              (m) => filtroMesas === "TODAS" || situacaoMesa(m) === filtroMesas,
            ) && <p className="vazio">Nenhuma mesa nesta situação.</p>}
          </div>
        </section>
      )}

      {balcao && !integrado && (
        <div className="pdv-abas">
          <button
            className={"pdv-aba" + (abaBalcao === "ATENDER" ? " ativa" : "")}
            onClick={() => setAbaBalcao("ATENDER")}
          >
            Atender
          </button>
          <button
            className={"pdv-aba" + (abaBalcao === "RETIRADA" ? " ativa" : "")}
            onClick={() => setAbaBalcao("RETIRADA")}
          >
            Retirada
            {medidorFila > 0 && (
              <span className="pdv-aba-num">{medidorFila}</span>
            )}
          </button>
        </div>
      )}

      {balcao && abaBalcao === "RETIRADA" && (
        <PdvRetirada
          pedidos={filaBalcao}
          bloqueado={bloqueado}
          aoAtualizar={carregarFila}
          aoEntregar={entregar}
          aoImprimir={imprimirCupom}
          aoEstornar={podeEstornar() ? abrirEstorno : null}
          aoConsultarEstorno={
            podeEstornar()
              ? () => {
                  setErro("");
                  setConsultarEstorno(true);
                }
              : null
          }
        />
      )}

      {balcao && abaBalcao === "ATENDER" && (
        <div className="bc-workspace">
          <section className="bc-panel bc-order" aria-label="Pedido atual">
            <header className="bc-head">
              <strong>{pedido ? `Pedido #${pedido.id}` : "Novo pedido"}</strong>
              <span className="bc-muted">
                {itens.reduce((n, i) => n + Number(i.quantidade), 0)} un. ·{" "}
                {pendente ? "Não salvo" : pedido ? "Salvo" : "Em atendimento"}
              </span>
              <div className="bc-menu-wrap">
                <button
                  type="button"
                  className="bc-btn"
                  disabled={bloqueado}
                  aria-expanded={mostrarOperacoes}
                  onClick={() => setMostrarOperacoes((v) => !v)}
                >
                  <MoreHorizontal size={17} /> Operações
                </button>
                {mostrarOperacoes && (
                  <div className="bc-menu">
                    <button
                      className="bc-btn"
                      disabled={bloqueado}
                      onClick={() => {
                        setMostrarCupom((v) => !v);
                        setMostrarOperacoes(false);
                      }}
                    >
                      Cupom de desconto
                    </button>
                    {podeEstornar() && (
                      <button
                        className="bc-btn bc-danger"
                        disabled={bloqueado}
                        onClick={() => {
                          setMostrarOperacoes(false);
                          setErro("");
                          setConsultarEstorno(true);
                        }}
                      >
                        Estornar venda
                      </button>
                    )}
                    <button
                      className="bc-btn bc-danger"
                      disabled={bloqueado || !!pedido || !itens.length}
                      onClick={() => {
                        if (window.confirm("Limpar os itens deste pedido?")) {
                          setItens([]);
                          setDesconto(0);
                          setCliente("");
                          setCupom("");
                          setMostrarOperacoes(false);
                          setErro("");
                          setAviso("");
                        }
                      }}
                    >
                      Limpar pedido
                    </button>
                    <button
                      className="bc-btn"
                      disabled={bloqueado || !(pedido?.id || senha)}
                      onClick={() => {
                        setMostrarOperacoes(false);
                        verCupom();
                      }}
                    >
                      Consultar comprovante
                    </button>
                  </div>
                )}
              </div>
            </header>
            <div style={{ position: "relative", zIndex: 5 }}>
              <div className="bc-client">
                <span>Cliente</span>
                <input
                  aria-label="Nome ou telefone do cliente"
                  disabled={bloqueado}
                  maxLength={120}
                  value={cliente}
                  placeholder="Consumidor final — nome ou telefone"
                  onChange={(e) => {
                    setCliente(e.target.value);
                    setPesquisaCliente(true);
                  }}
                />
                <button
                  type="button"
                  className="bc-btn"
                  disabled={
                    bloqueado || clienteId !== null || cliente.trim().length < 2
                  }
                  aria-label="Pesquisar cliente"
                  onClick={() => setPesquisaCliente((v) => !v)}
                >
                  <Search size={16} />
                </button>
                <button
                  type="button"
                  className="bc-btn"
                  disabled={bloqueado || !cliente}
                  aria-label="Remover cliente"
                  onClick={() => setCliente("")}
                >
                  <X size={16} />
                </button>
              </div>
              {pesquisaCliente &&
                !bloqueado &&
                clienteId === null &&
                cliente.trim().length >= 2 && (
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      maxHeight: 220,
                      overflowY: "auto",
                      background: "#202227",
                      border: "1px solid #454850",
                      borderRadius: 8,
                      padding: 8,
                      boxShadow: "0 8px 20px #0008",
                    }}
                  >
                    {estadoPesquisaCliente && (
                      <div role="status" className="bc-muted">
                        {estadoPesquisaCliente}
                      </div>
                    )}
                    {resultadosCliente.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        className="bc-btn"
                        style={{
                          display: "flex",
                          width: "100%",
                          justifyContent: "space-between",
                          marginBottom: 4,
                        }}
                        onClick={() => {
                          definirCliente(c.nome);
                          setClienteId(c.id);
                          setPesquisaCliente(false);
                          setResultadosCliente([]);
                        }}
                      >
                        <span>{c.nome}</span>
                        <small>{c.telefone || ""}</small>
                      </button>
                    ))}
                    <button
                      type="button"
                      className="bc-btn"
                      style={{ width: "100%" }}
                      onClick={() => setPesquisaCliente(false)}
                    >
                      Usar nome avulso / fechar pesquisa
                    </button>
                  </div>
                )}
            </div>
            {mostrarCupom && (
              <label className="bc-client">
                <span>Cupom</span>
                <input
                  disabled={bloqueado}
                  value={cupom}
                  onChange={(e) => setCupom(e.target.value)}
                  placeholder="Código do cupom"
                />
                <button
                  className="bc-btn"
                  onClick={() => setMostrarCupom(false)}
                  aria-label="Ocultar cupom"
                >
                  <X size={16} />
                </button>
              </label>
            )}
            <div
              className="bc-scroll"
              ref={listaItensRef}
              tabIndex={0}
              aria-label="Itens do pedido"
            >
              <table className="bc-table">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Qtd.</th>
                    <th>Unitário</th>
                    <th>Total</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {!itens.length && (
                    <tr>
                      <td colSpan={5} className="bc-empty">
                        Selecione produtos no cardápio para iniciar.
                      </td>
                    </tr>
                  )}
                  {itens.map((it, i) => (
                    <tr key={it.id ? `saved-${it.id}` : `new-${i}`}>
                      <td>
                        <strong>{it.produto.nome}</strong>
                        {it.tamanho?.nome && <small>{it.tamanho.nome}</small>}
                        {it.adicionais?.length > 0 && (
                          <small>
                            {it.adicionais.map((a) => a.nome).join(", ")}
                          </small>
                        )}
                        {it.observacao && <small>{it.observacao}</small>}
                        {it.descontoValor > 0 && (
                          <small>Desconto: {dinheiro(it.descontoValor)}</small>
                        )}
                        <small>{it.jaGravado ? "Salvo" : "Novo"}</small>
                      </td>
                      <td>
                        <div className="bc-qty">
                          <button
                            className="bc-btn"
                            disabled={
                              bloqueado || it.jaGravado || it.quantidade <= 1
                            }
                            onClick={() => alterarQtd(i, -1)}
                            aria-label="Diminuir quantidade"
                          >
                            <Minus size={14} />
                          </button>
                          <b>{it.quantidade}</b>
                          <button
                            className="bc-btn"
                            disabled={
                              bloqueado ||
                              it.jaGravado ||
                              saldoParaInclusao(it.produto) === null ||
                              saldoParaInclusao(it.produto) < 1000
                            }
                            onClick={() => alterarQtd(i, 1)}
                            aria-label="Aumentar quantidade"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </td>
                      <td>{dinheiro(it.precoUnitario)}</td>
                      <td>
                        <strong>{dinheiro(it.total)}</strong>
                      </td>
                      <td>
                        <div className="bc-row-actions">
                          <button
                            className="bc-btn"
                            disabled={bloqueado}
                            title="Observação"
                            aria-label="Observação"
                            onClick={() =>
                              setModalObservacao({
                                indice: i,
                                item: it,
                                texto: it.observacao || "",
                              })
                            }
                          >
                            <MessageSquare size={15} />
                          </button>
                          <button
                            className="bc-btn"
                            disabled={bloqueado}
                            title="Desconto do item"
                            aria-label="Desconto do item"
                            onClick={() => abrirDesconto(i)}
                          >
                            <Percent size={15} />
                          </button>
                          <button
                            className="bc-btn bc-danger"
                            disabled={bloqueado}
                            title="Remover item"
                            aria-label="Remover item"
                            onClick={() => pedirCancelamento(i)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bc-toolbar">
              <button
                className="bc-btn"
                disabled={bloqueado || !itens.length || (!!pedido && !pendente)}
                onClick={lancar}
              >
                <Save size={16} /> Salvar
              </button>
              <button
                className="bc-btn"
                disabled={bloqueado || !itens.length}
                onClick={abrirDescontoGeral}
              >
                <Percent size={16} /> Desconto
              </button>
              <button
                className="bc-btn"
                disabled={bloqueado || !pedido?.id}
                onClick={imprimirCozinha}
              >
                <Printer size={16} /> Cozinha
              </button>
              <button
                className="bc-btn"
                disabled={bloqueado || !(pedido?.id || senha)}
                onClick={() => imprimirCupom()}
              >
                <Printer size={16} /> Cupom
              </button>
            </div>
            <footer className="bc-finance">
              <div className="bc-values">
                <span>
                  Subtotal <b>{dinheiro(subtotalBruto)}</b>
                </span>
                <span>
                  Desc. itens <b>{dinheiro(descontoItens)}</b>
                </span>
                <span>
                  Desc. geral <b>{dinheiro(desconto)}</b>
                </span>
              </div>
              <div className="bc-checkout">
                <div>
                  <small>TOTAL A PAGAR</small>
                  <strong>{dinheiro(total)}</strong>
                </div>
                <button
                  className="bc-btn bc-pay"
                  disabled={bloqueado || !itens.length || total <= 0}
                  onClick={abrirPagamento}
                >
                  <CreditCard size={20} />
                  {ocupado ? "Processando..." : "Receber pagamento"}
                </button>
              </div>
            </footer>
          </section>
          <section className="bc-panel bc-catalog" aria-label="Cardápio">
            <header className="bc-head">
              <strong>Cardápio</strong>
              <span className="bc-muted">{listaProdutos.length} produtos</span>
            </header>
            <label className="bc-search">
              <Search size={18} />
              <input
                aria-label="Pesquisar produto"
                placeholder="Nome ou código do produto"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
              {busca && (
                <button
                  className="bc-btn"
                  aria-label="Limpar pesquisa"
                  onClick={() => setBusca("")}
                >
                  <X size={16} />
                </button>
              )}
            </label>
            <div className="bc-categories" aria-label="Categorias">
              <button
                className="bc-btn"
                aria-pressed={!categoria}
                onClick={() => setCategoria(null)}
              >
                Todos
              </button>
              {categorias.map((c) => (
                <button
                  key={c.id}
                  className="bc-btn"
                  aria-pressed={categoria?.id === c.id}
                  onClick={() => setCategoria(c)}
                >
                  {c.nome}
                </button>
              ))}
            </div>
            <div
              className="bc-scroll bc-products"
              tabIndex={0}
              aria-label="Produtos"
            >
              {!listaProdutos.length && (
                <p className="bc-empty">Nenhum produto encontrado.</p>
              )}
              {listaProdutos.map((prod) => {
                const saldo = saldoParaInclusao(prod);
                const indisponivel = saldo === null || saldo < 1000;
                return (
                  <button
                    key={prod.id}
                    type="button"
                    className="bc-product"
                    disabled={bloqueado || indisponivel}
                    onClick={() => abrirAdicionais(prod)}
                  >
                    <span>
                      <strong>{prod.nome}</strong>
                      <small>
                        {[
                          categoriaDoProduto(prod)?.nome,
                          prod.codigo ? `#${prod.codigo}` : null,
                          saldo === null
                            ? "Estoque não verificado"
                            : saldo < 1000
                              ? "Indisponível"
                              : saldo !== Infinity
                                ? `Disponível: ${saldo / 1000}`
                                : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </span>
                    <span className="bc-price">
                      {produtoEhPizza(prod) && <small>Preço base</small>}
                      {dinheiro(prod.preco)}
                    </span>
                    <span className="bc-add">
                      <Plus size={18} />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {delivery && (
        <section className="dl-central">
          <header className="dl-toolbar">
            <nav aria-label="Central de Delivery">
              {[
                ["NOVO", pedido ? `Pedido #${pedido.id}` : "Novo pedido"],
                ["ABERTOS", "Em aberto"],
                ["EXPEDICAO", "Despacho e entregas"],
                ["HISTORICO", "Histórico"],
              ].map(([id, rotulo]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={abaDelivery === id}
                  disabled={bloqueado}
                  onClick={() => setAbaDelivery(id)}
                >
                  {rotulo}
                </button>
              ))}
            </nav>
            {podeEstornar() && (
              <button
                type="button"
                className="dl-estorno"
                disabled={bloqueado}
                onClick={() => {
                  setErro("");
                  setConsultarEstorno(true);
                }}
              >
                Consultar estorno
              </button>
            )}
          </header>
          {abaDelivery !== "NOVO" ? (
            <PdvDeliveryPedidos
              key={abaDelivery}
              aba={abaDelivery}
              bloqueado={bloqueado}
              aoEditar={recuperarDelivery}
              aoCancelar={async (id) => {
                if (pedido?.id === id && !confirmarDescarte()) return false;
                await api.delete("/pedidos/" + id);
                if (pedido?.id === id) {
                  trocarModo("DELIVERY");
                  setAbaDelivery("ABERTOS");
                }
                return true;
              }}
              versao={versao}
              gerencia={["ADMIN", "GERENTE"].includes(
                usuarioFinanceiro?.perfil,
              )}
            />
          ) : (
            <div className="dl-workspace">
              <nav className="dl-atalhos" aria-label="Atalhos do pedido">
                <a href="#delivery-comanda">Comanda e pagamento</a>
                <a href="#delivery-cardapio">Cardápio</a>
              </nav>
              <section
                className="dl-comanda"
                id="delivery-comanda"
                tabIndex={-1}
              >
                {Comanda()}
              </section>
              <section
                className="dl-catalogo"
                id="delivery-cardapio"
                tabIndex={-1}
              >
                <h3>
                  Cardápio{" "}
                  <small aria-live="polite">
                    {listaProdutos.length}{" "}
                    {listaProdutos.length === 1 ? "produto" : "produtos"}
                  </small>
                </h3>
                {Cardapio()}
              </section>
            </div>
          )}
        </section>
      )}

      {ultimoPedidoImpressao && !centralImpressao && !bloqueado && (
        <button
          type="button"
          className="bc-btn"
          style={{
            position: "fixed",
            right: 20,
            bottom: 12,
            zIndex: 90,
            padding: "6px 10px",
            background: "#b91c1c",
            color: "white",
            border: "1px solid #991b1b",
            borderRadius: 5,
            display: "flex",
            gap: 6,
            alignItems: "center",
          }}
          onClick={() => abrirDocumentos(ultimoPedidoImpressao)}
        >
          <Printer size={15} /> Documentos #{ultimoPedidoImpressao}
        </button>
      )}
      {centralImpressao && (
        <DeliveryImpressao
          key={`${centralImpressao.id}:${centralImpressao.setor || "TODOS"}`}
          pedidoId={centralImpressao.id}
          tipo={centralImpressao.setor === "COZINHA" ? "COZINHA" : "CUPOM"}
          aoFechar={() => setCentralImpressao(null)}
        />
      )}

      {delivery && impressaoDelivery && (
        <DeliveryImpressao
          {...impressaoDelivery}
          aoFechar={() => setImpressaoDelivery(null)}
        />
      )}

      {modo === "MESA" && painelAberto && mesa && (
        <div className="pdv-janela-fundo" onClick={fecharPainel}>
          <div
            className="pdv-janela salao-comanda-janela"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pdv-janela-cardapio">
              <h3 className="pdv-janela-titulo">Cardápio</h3>
              {Cardapio()}
            </div>
            <div className="pdv-janela-comanda">{Comanda()}</div>
          </div>
        </div>
      )}

      {modalObservacao && (
        <div
          className="pdv-modal-fundo"
          onClick={() => setModalObservacao(null)}
        >
          <form
            className="pdv-modal pdv-observacao-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Observação do item"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (
                !modalObservacao.item.jaGravado &&
                itens[modalObservacao.indice] === modalObservacao.item
              )
                mudarObservacao(modalObservacao.indice, modalObservacao.texto);
              setModalObservacao(null);
            }}
          >
            <h3>Observação — {modalObservacao.item.produto.nome}</h3>
            <textarea
              autoFocus
              rows={4}
              maxLength={250}
              aria-label="Observação"
              readOnly={modalObservacao.item.jaGravado}
              value={modalObservacao.texto}
              onChange={(e) =>
                setModalObservacao((v) => ({ ...v, texto: e.target.value }))
              }
            />
            <div className="modal-botoes">
              {!modalObservacao.item.jaGravado && (
                <button type="submit" className="botao botao-verde">
                  Salvar observação
                </button>
              )}
              <button
                type="button"
                className="botao botao-claro"
                onClick={() => setModalObservacao(null)}
              >
                Fechar
              </button>
            </div>
          </form>
        </div>
      )}
      {modalAdicionais && (
        <ConfiguradorProduto
          dados={modalAdicionais}
          tamanhos={tamanhos}
          adicionais={adicionais}
          modo={modo}
          ocupado={Boolean(
            ocupado ||
            recuperacao ||
            fechando ||
            modalCancelar ||
            modalEstorno ||
            modalDesconto ||
            modalDescontoGeral ||
            consultarEstorno ||
            modalObservacao,
          )}
          aoAlterar={setModalAdicionais}
          aoFechar={() => setModalAdicionais(null)}
          aoConfirmar={(tam) => {
            if (
              adicionar(
                modalAdicionais.produto,
                tam,
                modalAdicionais.escolhidos,
                modalAdicionais.observacao,
              )
            ) {
              setModalAdicionais(null);
            }
          }}
        />
      )}

      {modalDescontoGeral && (
        <ModalDescontoPedido
          subtotalBruto={subtotalBruto}
          descontoItens={descontoItens}
          subtotal={subtotal}
          taxaEntrega={modo === "DELIVERY" ? taxaEntrega : 0}
          descontoAtual={desconto}
          ocupado={ocupado}
          aoFechar={() => setModalDescontoGeral(false)}
          aoConfirmar={confirmarDescontoGeral}
        />
      )}
      {modalDesconto && (
        <ModalDescontoItem
          item={modalDesconto.item}
          ocupado={ocupado}
          aoFechar={() => {
            if (!descontoEmCurso.current) setModalDesconto(null);
          }}
          aoConfirmar={confirmarDesconto}
        />
      )}
      {modalEstorno && (
        <ModalEstorno
          key={modalEstorno.pedido.id}
          pedido={modalEstorno.pedido}
          caixaAberto={modalEstorno.caixaAberto}
          aoFechar={() => {
            if (estornoEmCurso.current) return;
            setModalEstorno(null);
            carregar();
          }}
          aoConfirmar={confirmarEstorno}
        />
      )}

      {fechando && resumoPagamento && (
        <ModalPagamento
          total={resumoPagamento.total}
          totalPagoAnterior={resumoPagamento.totalPago}
          saldoPendente={resumoPagamento.saldoPendente}
          permitirParcial={modo === "MESA"}
          pedidoId={pedido?.id ?? null}
          modalidade={modo}
          ocupado={ocupado}
          erro={erro}
          aoFechar={() => {
            if (pagamentoEmCurso.current) return;
            if (operacaoFinanceiraPendente.current) {
              setErro(
                "Recebimento pendente. Repita a confirmação com os mesmos valores.",
              );
              return;
            }
            setResumoPagamento(null);
            setFechando(false);
            setErro("");
          }}
          aoConfirmar={receber}
        />
      )}

      {modalCancelar && (
        <div className="pdv-modal-fundo" onClick={() => setModalCancelar(null)}>
          <div className="pdv-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Cancelar item</h3>
            <p className="pdv-dica">
              {modalCancelar.item.produto.nome} —{" "}
              {dinheiro(modalCancelar.item.total)}
            </p>
            <p className="pdv-rotulo">Motivo</p>
            <div className="pdv-modal-lista">
              {MOTIVOS_CANCELAMENTO.map((m) => (
                <button
                  key={m}
                  className="botao botao-claro botao-largo"
                  onClick={() => confirmarCancelamento(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function ProdutoItem({
  produto,
  onAdicionar,
  premium = false,
  icone = "📦",
  configuravel = false,
  bloqueado = false,
  categoriaNome,
  saldoEstoque = Infinity,
}) {
  if (premium) {
    return (
      <div className="premium-produto pdv-produto-linha">
        <div className="premium-produto-visual" aria-hidden="true">
          <span className="premium-produto-icone">{icone}</span>
        </div>
        <div className="premium-produto-info">
          <h3 className="premium-produto-nome">{produto.nome}</h3>
          {saldoEstoque !== Infinity && (
            <small className="premium-produto-categoria">
              {saldoEstoque === null
                ? "Estoque não verificado"
                : saldoEstoque < 1000
                  ? "Indisponível"
                  : `Disponível: ${(saldoEstoque / 1000).toLocaleString("pt-BR")}`}
            </small>
          )}
          {(categoriaNome || produto.codigo) && (
            <small className="premium-produto-categoria">
              {[categoriaNome, produto.codigo ? `#${produto.codigo}` : null]
                .filter(Boolean)
                .join(" · ")}
            </small>
          )}
        </div>
        <div className="premium-produto-rodape">
          <strong className="premium-produto-preco">
            {configuravel && (
              <small className="premium-produto-preco-base">Preço base</small>
            )}
            {dinheiro(produto.preco)}
          </strong>
          <button
            type="button"
            className="premium-produto-adicionar"
            disabled={bloqueado}
            title={
              configuravel
                ? "Escolher tamanho e adicionais"
                : "Adicionar ao pedido"
            }
            aria-label={`Adicionar ${produto.nome}`}
            onClick={() => onAdicionar(produto)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pdv-produto">
      <div className="pdv-produto-topo">
        <span className="pdv-produto-nome">{produto.nome}</span>

        <button
          type="button"
          disabled={bloqueado}
          className="pdv-produto-mais"
          title="Adicionar"
          onClick={() => onAdicionar(produto)}
        >
          +
        </button>
      </div>

      <span className="pdv-preco">{dinheiro(produto.preco)}</span>
    </div>
  );
}
