import { useEffect, useState, useMemo, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import api, {
  mensagemErro,
  pagamentosApi,
  caixaApi,
  podeEstornar,
} from "../services/api";
import ModalPagamento from "../components/modals/ModalPagamento";
import ModalDescontoPedido from "../components/modals/ModalDescontoPedido";
import ModalDescontoItem from "../components/modals/ModalDescontoItem";
import ModalEstorno from "../components/modals/ModalEstorno";
import "../styles/pdv.css";
import "../styles/pdv-balcao.css";

const MOTIVOS_CANCELAMENTO = [
  "Cliente desistiu",
  "Lançado errado",
  "Item indisponível",
  "Outro",
];
const MINUTOS_ALERTA = 15;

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
  const [tamanhos, setTamanhos] = useState([]);
  const [adicionais, setAdicionais] = useState([]);
  const [pedidosAbertos, setPedidosAbertos] = useState([]);
  const [filaBalcao, setFilaBalcao] = useState([]);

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

  const [cliente, setCliente] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [taxaEntrega, setTaxaEntrega] = useState(0);
  const [entregador, setEntregador] = useState("");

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
  const [senha, setSenha] = useState(null);

  const [modalAdicionais, setModalAdicionais] = useState(null);
  const [modalCancelar, setModalCancelar] = useState(null);
  const [modalDesconto, setModalDesconto] = useState(null);
  const descontoEmCurso = useRef(false);

  const [fechando, setFechando] = useState(false);
  const pagamentoEmCurso = useRef(false);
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
    const t = setInterval(() => carregarFila(), 30000);
    return () => clearInterval(t);
  }, []);

  async function carregar() {
    await carregarFila();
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
      telefone ||
      endereco ||
      entregador ||
      cupom ||
      Number(pessoas) !== 1 ||
      cliente !== (pedido?.clienteNome || ""),
    );
  const bloqueado = Boolean(
    ocupado ||
    fechando ||
    modalAdicionais ||
    modalCancelar ||
    modalEstorno ||
    modalDesconto ||
    modalDescontoGeral ||
    consultarEstorno ||
    modalObservacao,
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
    setMesa(null);
    setItens([]);
    setPedido(null);
    setCupom("");
    setSenha(null);
    setCliente("");
    setTelefone("");
    setEndereco("");
    setTaxaEntrega(0);
    setEntregador("");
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
    setEntregador("");
    setDesconto(0);
    setServico(false);
    setFechando(false);

    setErro("");
    carregar();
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
      return;
    }
    setErro("");

    const base =
      Number(produto.preco || 0) * Number(tamanho ? tamanho.multiplicador : 1);
    const somaAd = (adics || []).reduce((s, a) => s + Number(a.preco || 0), 0);
    const preco = Math.round((base + somaAd + Number.EPSILON) * 100) / 100;

    setItens([
      ...itens,
      {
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
      },
    ]);
    if (modo === "MESA") setAbaSalao("ATENDIMENTO");
    setAviso("Item adicionado: " + produto.nome);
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
      clienteNome: b || d ? cliente : null,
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

  async function lancar() {
    if (modo === "MESA" && !mesa) return setErro("Escolha uma mesa.");
    if (itens.length === 0) return setErro("A comanda está vazia.");
    if (!descontoGeralValido())
      return setErro("Revise o desconto geral antes de salvar.");
    setErro("");
    setOcupado(true);

    try {
      if (!pedido) {
        const r = await api.post("/pedidos", corpoDoPedido());
        setPedido(r.data);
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

  async function abrirPagamento() {
    if (ocupado || pagamentoEmCurso.current || !itens.length) return;
    if (modo === "MESA" && !mesa) return setErro("Escolha uma mesa.");
    if (total <= 0)
      return setErro("Pedidos com total zerado ainda não podem ser recebidos.");
    if (!descontoGeralValido()) return setErro("Desconto geral inválido.");
    if (servico)
      return setErro(
        "Desmarque a taxa de serviço: ainda não é registrada pelo servidor.",
      );
    pagamentoEmCurso.current = true;
    setOcupado(true);
    setErro("");
    try {
      const turno = await caixaApi.turno();
      if (turno?.turnoAberto !== true)
        throw new Error("Abra o caixa antes de receber pagamentos.");
      setFechando(true);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      pagamentoEmCurso.current = false;
      setOcupado(false);
    }
  }

  async function receber(pagamentos) {
    if (pagamentoEmCurso.current || ocupado || !itens.length) {
      throw new Error("Operação indisponível no momento.");
    }
    pagamentoEmCurso.current = true;
    setErro("");
    setOcupado(true);
    try {
      const turno = await caixaApi.turno();
      if (turno?.turnoAberto !== true) throw new Error("O caixa está fechado.");
      let alvo = pedido;
      if (!alvo) {
        const r = await api.post("/pedidos", corpoDoPedido());
        alvo = r.data;
        setPedido(alvo);
        setItens(normalizarItens(alvo.itens));
      } else {
        for (const i of novos) {
          const r = await api.post("/pedidos/" + alvo.id + "/itens", {
            produtoId: i.produto.id,
            tamanhoId: i.tamanho?.id ?? null,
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
          alvo = r.data;
          setPedido(alvo);
          setItens((prev) => {
            const pendentes = prev.filter((x) => !x.jaGravado);
            return [...normalizarItens(alvo.itens), ...pendentes.slice(1)];
          });
        }
        const r = await api.put("/pedidos/" + alvo.id, corpoDoPedido());
        alvo = r.data;
        setPedido(alvo);
        setItens(normalizarItens(alvo.itens));
      }
      const valor = Number(alvo.total);
      if (!Number.isFinite(valor) || Math.abs(valor - total) > 0.005) {
        throw new Error(
          "O total do servidor difere da comanda. Confira os valores antes de pagar.",
        );
      }
      const soma = pagamentos.reduce(
        (acc, p) => acc + Math.round(p.valor * 100),
        0,
      );
      if (soma !== Math.round(valor * 100)) {
        throw new Error("Os pagamentos não correspondem ao total do pedido.");
      }
      const resultado =
        pagamentos.length === 1
          ? await pagamentosApi.registrar(alvo.id, pagamentos[0])
          : await pagamentosApi.registrarCombinado(alvo.id, pagamentos);
      const forma = pagamentos.length === 1 ? pagamentos[0].forma : "COMBINADO";
      const troco = Number(resultado.troco || 0);

      const numero = alvo.id;

      setItens([]);
      setPedido(null);
      setCupom("");
      setCliente("");
      setTelefone("");
      setEndereco("");
      setTaxaEntrega(0);
      setEntregador("");
      setDesconto(0);
      setServico(false);
      setFechando(false);

      setSenha(numero);
      setAviso(
        "Pedido nº " +
          numero +
          " recebido em " +
          forma +
          ": " +
          dinheiro(valor) +
          (troco > 0 ? " — troco " + dinheiro(troco) : ""),
      );

      if (modo === "MESA") {
        setPainelAberto(false);
        setMesa(null);
      }
      if (modo === "DELIVERY") setPainelAberto(false);

      await carregar();
    } catch (e) {
      setErro(e.response ? mensagemErro(e) : e.message || mensagemErro(e));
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

  async function verCupom(id) {
    const numero = id || (pedido && pedido.id) || senha;
    if (!numero) return setErro("Lance a comanda antes de ver o cupom.");
    setErro("");
    try {
      const r = await api.get("/impressora/cupom/" + numero, {
        responseType: "text",
      });
      setCupom(String(r.data || ""));
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  async function imprimirCupom(id) {
    const numero = id || (pedido && pedido.id) || senha;
    if (!numero) return setErro("Lance a comanda antes de imprimir.");
    setErro("");
    setOcupado(true);
    try {
      const r = await api.post("/impressora/imprimir/" + numero);
      setAviso(
        r.data && r.data.resultado ? r.data.resultado : "Cupom enviado.",
      );
      await verCupom(numero);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function imprimirCozinha() {
    const numero = (pedido && pedido.id) || senha;
    if (!numero)
      return setErro("Lance a comanda antes de enviar para a cozinha.");
    setErro("");
    setOcupado(true);
    try {
      const r = await api.post("/impressora/cozinha/" + numero);
      setAviso(
        r.data && r.data.resultado
          ? r.data.resultado
          : "Via da cozinha enviada.",
      );
      const txt = await api.get("/impressora/cozinha/" + numero, {
        responseType: "text",
      });
      setCupom(String(txt.data || ""));
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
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

  const totalFila = filaBalcao.reduce((s, p) => s + Number(p.total || 0), 0);
  const medidorFila = abaBalcao === "ATENDER" ? filaBalcao.length : 0;

  useEffect(() => {
    function atalhos(e) {
      if (
        (balcao && abaBalcao !== "ATENDER") ||
        fechando ||
        modalAdicionais ||
        modalCancelar ||
        modalEstorno ||
        modalDesconto ||
        modalDescontoGeral ||
        consultarEstorno ||
        modalObservacao ||
        ocupado ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return;
      const campos = { F2: buscaRef, F4: clienteRef };
      if (e.key === "F6") {
        e.preventDefault();
        abrirDescontoGeral();
        return;
      }
      if (campos[e.key]) {
        e.preventDefault();
        campos[e.key].current?.focus();
      } else if (e.key === "F10") {
        e.preventDefault();
        if (itens.length && !ocupado) abrirPagamento();
      }
    }
    window.addEventListener("keydown", atalhos);
    return () => window.removeEventListener("keydown", atalhos);
  });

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

          {!busca && <kbd className="pdv-cardapio-atalho">F2</kbd>}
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

        <div className="pdv-cardapio-resultados" aria-live="polite">
          <strong>{categoria?.nome || "Todos os produtos"}</strong>
          <span>
            {listaProdutos.length}{" "}
            {listaProdutos.length === 1 ? "produto" : "produtos"}
          </span>
        </div>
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
              bloqueado={bloqueado}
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
                ? "Delivery" + (cliente ? " — " + cliente : "")
                : mesa
                  ? "Mesa " + mesa.numero
                  : "Comanda"}
            {pedido && (
              <small className="pdv-numero"> · pedido nº {pedido.id}</small>
            )}
          </h3>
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
              placeholder="Consumidor final (F4)"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
            />
          </label>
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
                              {it.observacao ? "Ver observação" : "+ Obs."}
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
                                disabled={it.jaGravado || ocupado}
                                onClick={() => alterarQtd(i, -1)}
                                aria-label="Diminuir quantidade"
                              >
                                −
                              </button>

                              <strong>{it.quantidade}</strong>

                              <button
                                type="button"
                                disabled={it.jaGravado || ocupado}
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
                              disabled={ocupado}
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
                  Desconto geral (F6)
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
                  Desconto (F6)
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
                Receber (F10)
              </button>
            </div>
          </div>
        ) : (
          <div className="pdv-comanda-corpo">
            {delivery && (
              <label className="pdv-campo">
                <span>Nome do cliente</span>
                <input
                  ref={clienteRef}
                  type="text"
                  placeholder="Ex.: João"
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                />
              </label>
            )}

            {delivery && (
              <>
                <label className="pdv-campo">
                  <span>Telefone</span>
                  <input
                    type="tel"
                    placeholder="(00) 00000-0000"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                  />
                </label>

                <label className="pdv-campo">
                  <span>Endereço de entrega</span>
                  <input
                    type="text"
                    placeholder="Rua, número, bairro"
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                  />
                </label>

                <div className="pdv-linha-dupla">
                  <label className="pdv-campo">
                    <span>Taxa de entrega (R$)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={taxaEntrega}
                      onChange={(e) => setTaxaEntrega(e.target.value)}
                    />
                  </label>

                  <label className="pdv-campo">
                    <span>Entregador</span>
                    <input
                      type="text"
                      placeholder="Nome"
                      value={entregador}
                      onChange={(e) => setEntregador(e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}

            {(balcao || delivery || modo === "MESA") && (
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
            {mostrarCupom && (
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
                <span>Desconto geral (F6)</span>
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
                  disabled={itens.length === 0 || ocupado}
                  onClick={abrirPagamento}
                >
                  <span className="premium-finalizar-icone">✓</span>

                  <span>{ocupado ? "Processando..." : "Finalizar pedido"}</span>

                  <kbd>F10</kbd>
                </button>
              </div>
            }

            {!pedido && !balcao && (
              <button
                className="botao botao-claro botao-largo"
                disabled={ocupado || !itens.length}
                onClick={lancar}
              >
                Salvar comanda sem receber
              </button>
            )}
            {pedido && (
              <>
                <button
                  className="botao botao-verde botao-largo pdv-finalizar"
                  disabled={
                    bloqueado ||
                    (!novos.length &&
                      Number(desconto) === Number(pedido.desconto || 0))
                  }
                  onClick={lancar}
                >
                  {novos.length
                    ? "➕ Enviar novos itens"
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

  function FilaRetirada() {
    return (
      <div>
        <div className="pdv-fila-cabecalho">
          <span className="pdv-fila-resumo">
            {filaBalcao.length === 0
              ? "Nenhum pedido aguardando retirada"
              : filaBalcao.length +
                " pedido(s) aguardando · " +
                dinheiro(totalFila)}
          </span>
          <button
            className="botao botao-claro"
            onClick={carregarFila}
            disabled={ocupado}
          >
            Atualizar
          </button>
        </div>

        {filaBalcao.length === 0 && (
          <p className="vazio">
            Quando um pedido de balcão for recebido, ele aparece aqui até ser
            entregue.
          </p>
        )}

        <div className="pdv-fila-lista">
          {filaBalcao.map((p) => {
            const m = minutosDesde(p.finalizadoEm || p.criadoEm);
            const atrasado = m !== null && m >= MINUTOS_ALERTA;
            return (
              <div
                key={p.id}
                className={"pdv-fila-item" + (atrasado ? " atrasado" : "")}
              >
                <div className="pdv-fila-senha">{p.id}</div>
                <div className="pdv-fila-dados">
                  <strong>{p.clienteNome || "Cliente"}</strong>
                  <span>{dinheiro(p.total)}</span>
                </div>
                <div
                  className={"pdv-fila-tempo" + (atrasado ? " atrasado" : "")}
                >
                  {tempoTexto(p.finalizadoEm || p.criadoEm)}
                </div>
                <button
                  className="botao botao-verde"
                  onClick={() => entregar(p)}
                  disabled={ocupado}
                >
                  Entregue
                </button>
                {podeEstornar() && (
                  <button
                    type="button"
                    className="botao botao-vermelho"
                    disabled={ocupado}
                    onClick={() => abrirEstorno(p.id)}
                  >
                    Estornar
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={`pdv${balcao ? " pdv-balcao-premium" : ""}`}>
      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && (
        <div
          role="status"
          className="aviso aviso-ok pdv-notificacao"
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

      {podeEstornar() &&
        !(modo === "MESA" && !painelAberto) &&
        !(balcao && abaBalcao === "ATENDER") && (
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
        <div className="cartao">
          <h2 className="app-titulo">Fila de retirada</h2>
          {FilaRetirada()}
        </div>
      )}

      {balcao && abaBalcao === "ATENDER" && (
        <div className="pdv-corpo">
          <div className="pdv-catalogo cartao">
            <h2 className="app-titulo">Cardápio</h2>
            {Cardapio()}
          </div>
          <div className="pdv-comanda cartao">
            <div className="pdv-carrinho-topo">
              <div className="premium-carrinho-identidade">
                <span className="premium-carrinho-icone">🛒</span>

                <div>
                  <h3>Pedido atual</h3>
                  <small>Atendimento balcão</small>
                </div>
              </div>
              <span className="premium-carrinho-contador">
                {itens.reduce(
                  (soma, item) => soma + Number(item.quantidade || 0),
                  0,
                )}{" "}
                itens
              </span>{" "}
              <div className="pdv-operacoes">
                <button
                  type="button"
                  className="botao botao-claro"
                  disabled={bloqueado}
                  aria-expanded={mostrarOperacoes}
                  onClick={() => setMostrarOperacoes((v) => !v)}
                >
                  Operações ▾
                </button>
                {mostrarOperacoes && (
                  <div className="pdv-operacoes-menu">
                    {podeEstornar() && (
                      <button
                        type="button"
                        className="botao botao-claro"
                        disabled={bloqueado}
                        onClick={() => {
                          setErro("");
                          setMostrarOperacoes(false);
                          setConsultarEstorno(true);
                        }}
                      >
                        Estornar venda
                      </button>
                    )}
                    <button
                      className="pdv-carrinho-limpar"
                      title="Limpar pedido"
                      disabled={ocupado || !!pedido || !itens.length}
                      onClick={() => {
                        if (!window.confirm("Limpar os itens deste pedido?"))
                          return;
                        setMostrarOperacoes(false);
                        setDesconto(0);
                        setServico(false);
                        setItens([]);
                        setPedido(null);
                        setCliente("");
                        setErro("");
                        setAviso("");
                      }}
                    >
                      Limpar pedido
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="pdv-carrinho-corpo">{Comanda()}</div>
          </div>
        </div>
      )}

      {delivery && (
        <div className="pdv-corpo">
          <div className="pdv-catalogo cartao">
            <h2 className="app-titulo">Cardápio</h2>
            {Cardapio()}
          </div>
          <div className="pdv-comanda cartao">{Comanda()}</div>
        </div>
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
        <div className="modal-fundo" onClick={() => setModalAdicionais(null)}>
          <div
            className="modal-caixa pdv-personalizacao"
            role="dialog"
            aria-modal="true"
            aria-label="Personalizar produto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>{modalAdicionais.produto.nome}</h3>

            {modalAdicionais.tamanhoId && (
              <>
                <p className="modal-rotulo">Escolha o tamanho</p>
                <div className="modal-tamanhos">
                  {tamanhos.map((t) => (
                    <button
                      key={t.id}
                      className={
                        "modal-tamanho" +
                        (Number(t.id) === Number(modalAdicionais.tamanhoId)
                          ? " escolhido"
                          : "")
                      }
                      onClick={() =>
                        setModalAdicionais({
                          ...modalAdicionais,
                          tamanhoId: t.id,
                        })
                      }
                    >
                      {t.nome}
                      <small>
                        {dinheiro(
                          Number(modalAdicionais.produto.preco || 0) *
                            Number(t.multiplicador),
                        )}
                      </small>
                    </button>
                  ))}
                </div>
              </>
            )}

            {adicionais.length > 0 && (
              <>
                <p className="modal-rotulo">Escolha os adicionais</p>
                <div className="modal-lista">
                  {adicionais.map((a) => {
                    const marcado = modalAdicionais.escolhidos.some(
                      (e) => Number(e.id) === Number(a.id),
                    );
                    return (
                      <label className="modal-item" key={a.id}>
                        <input
                          type="checkbox"
                          checked={marcado}
                          onChange={() =>
                            setModalAdicionais({
                              ...modalAdicionais,
                              escolhidos: marcado
                                ? modalAdicionais.escolhidos.filter(
                                    (e) => Number(e.id) !== Number(a.id),
                                  )
                                : [...modalAdicionais.escolhidos, a],
                            })
                          }
                        />
                        <span>{a.nome}</span>
                        <strong>{dinheiro(a.preco)}</strong>
                      </label>
                    );
                  })}
                </div>
              </>
            )}

            <label className="pdv-campo">
              <span>Observação do produto</span>
              <textarea
                rows={2}
                maxLength={250}
                value={modalAdicionais.observacao}
                onChange={(e) =>
                  setModalAdicionais((v) => ({
                    ...v,
                    observacao: e.target.value,
                  }))
                }
                placeholder="Ex.: sem cebola"
              />
            </label>
            <div className="pdv-personalizacao-total">
              <span>Total do produto</span>
              <strong>
                {dinheiro(
                  Math.round(
                    (Number(modalAdicionais.produto.preco || 0) *
                      Number(
                        tamanhos.find(
                          (t) =>
                            Number(t.id) === Number(modalAdicionais.tamanhoId),
                        )?.multiplicador ?? 1,
                      ) +
                      modalAdicionais.escolhidos.reduce(
                        (s, a) => s + Number(a.preco || 0),
                        0,
                      ) +
                      Number.EPSILON) *
                      100,
                  ) / 100,
                )}
              </strong>
            </div>
            <div className="modal-botoes">
              <button
                className="botao botao-verde"
                onClick={() => {
                  const tam = tamanhos.find(
                    (t) => Number(t.id) === Number(modalAdicionais.tamanhoId),
                  );
                  adicionar(
                    modalAdicionais.produto,
                    tam || null,
                    modalAdicionais.escolhidos,
                    modalAdicionais.observacao,
                  );
                  setModalAdicionais(null);
                }}
              >
                Adicionar à comanda
              </button>
              <button
                className="botao botao-claro"
                onClick={() => setModalAdicionais(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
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

      {fechando && (
        <ModalPagamento
          total={Number(total.toFixed(2))}
          pedidoId={pedido?.id ?? null}
          modalidade={modo}
          ocupado={ocupado}
          erro={erro}
          aoFechar={() => {
            if (pagamentoEmCurso.current) return;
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
}) {
  if (premium) {
    return (
      <div className="premium-produto pdv-produto-linha">
        <div className="premium-produto-visual" aria-hidden="true">
          <span className="premium-produto-icone">{icone}</span>
        </div>
        <div className="premium-produto-info">
          <h3 className="premium-produto-nome">{produto.nome}</h3>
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
