import {conta, centavos, validarResumo, conferirRecebimento, executarExclusivo} from "../utils/atendimento188";
import "../styles/delivery186.css";
import ClienteDelivery from "../components/pdv/ClienteDelivery";
import "../styles/atendimento-avulso.css";
import ConsultaMesa from "../components/pdv/ConsultaMesa";
import MapaMesas from "../components/pdv/MapaMesas";
import AtendimentoMesa from "../components/pdv/AtendimentoMesa";
import { atualizarPedidoComAutorizacao, descontoItemComAutorizacao, nivelCancelamento, cancelarComAutorizacao, permissoesFinanceiras, permiteSolicitar, estornarComAutorizacao } from '../services/autorizacaoGerencial';
import {
  Search, Printer, X,
} from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import api, {
  mensagemErro,
  pagamentosApi,
  caixaApi,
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
import ModalEstornoParcial from "../components/modals/ModalEstornoParcial";
import ModalEstorno from "../components/modals/ModalEstorno";
import "../styles/pdv.css";
import "../styles/pdv-balcao.css";
import "../styles/pdv-delivery.css";
import "../styles/refinamento-operacional.css";
import "../styles/delivery-premium-147.css";
import "../styles/mesas-premium-147.css";
import "../styles/comanda-mesas-1474.css";
import "../styles/mesas-comercial-final.css";
import "../styles/operacao-unificada.css";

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
  return Math.floor(m / 60) + "h" + String(m % 60).padStart(2, "0");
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
  const [parcial,setParcial]=useState(false);
  const [niveisFinanceiros,setNiveisFinanceiros]=useState({});
  useEffect(()=>{let ativo=true; permissoesFinanceiras().then(v=>{if(ativo)setNiveisFinanceiros(v);}).catch(()=>{});return()=>{ativo=false;};},[]);
  const permiteEstorno=permiteSolicitar(niveisFinanceiros.ESTORNAR_PAGAMENTO) && permiteSolicitar(niveisFinanceiros.CANCELAR_PEDIDO);
  const contexto = useOutletContext();
  const configLoja=contexto?.preferenciasEmpresa;
  const integrado = typeof contexto?.selecionarModulo === "function";
  const moduloExterno = integrado ? contexto.moduloAtivo : null;
  // Referências para ações rápidas do PDV


  const [modalDescontoGeral, setModalDescontoGeral] = useState(false);

  const [consultaMesa, setConsultaMesa] = useState(null);
  const consultandoMesa = useRef(false);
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
  const consultasDelivery = useRef({});
  const [abaDelivery, setAbaDelivery] = useState("ABERTOS");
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

  const [buscaConsumo, setBuscaConsumo] = useState("");
  const [detalharConsumo, setDetalharConsumo] = useState(false);
  const [buscaMesa, setBuscaMesa] = useState("");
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
  const [nivelCancelar, setNivelCancelar] = useState("BLOQUEADO");
  useEffect(() => { let ativo=true; nivelCancelamento().then(n=>{if(ativo)setNivelCancelar(n);}).catch(()=>{}); return ()=>{ativo=false;}; }, []);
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
  function recuperarRecebimento() {
    return executarExclusivo(chaveFinanceira, recuperarComTrava).catch(e=>setErro(mensagemErro(e)));
  }
  async function recuperarComTrava() {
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
      conferirRecebimento(op,resumo);
      concluirOperacao(op);
      setUltimoPedidoImpressao(op.id);
      if (Number(pedido?.id)===Number(op.id)) {
        trocarModo(modo);
        setResumoPagamento(null);
      }
      setCentralImpressao({ id: op.id, setor: "CAIXA", tipo: op.parcial ? "PARCIAL" : "QUITACAO" });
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
  const quantidadeAnterior = useRef(0);
  useEffect(() => {
    if (itens.length > quantidadeAnterior.current && listaItensRef.current) {
      listaItensRef.current.scrollTop = listaItensRef.current.scrollHeight;
    }
    quantidadeAnterior.current = itens.length;
  }, [itens.length]);
  useEffect(() => {
    setMostrarCupom(false);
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

  async function pedidosAtivosDaMesa(mesaId) {
    const estados = ["ABERTO", "EM_PREPARO", "PRONTO"];
    const respostas = await Promise.all(estados.map(status =>
      api.get("/pedidos", { params: { tipo: "MESA", status, mesaId } })
    ));
    const unicos = new Map();
    for (const {data} of respostas) {
      if (![data, data?.content, data?.data].some(Array.isArray) || data?.last === false)
        throw new Error("Lista de comandas incompleta.");
      for (const item of asLista(data)) {
        if (!item?.id || !item.mesaId || !estados.includes(item.status))
          throw new Error("Comanda sem identificação ou situação válida.");
        if (mesaId == null || Number(item.mesaId) === Number(mesaId))
          unicos.set(Number(item.id),item);
      }
    }
    return [...unicos.values()];
  }

  async function carregar() {
    await carregarFila();
    await atualizarDisponibilidade().catch(() => {});
    try {
      const [m, c, p, t, ab] = await Promise.all([
        api.get("/mesas"),
        api.get("/categorias"),
        api.get("/produtos"),
        api.get("/tamanhos"),
        pedidosAtivosDaMesa().catch(e => {
          setErro("Falha ao atualizar as comandas do mapa. " + mensagemErro(e));
          return null;
        }),
      ]);
      setMesas(asLista(m.data));
      setCategorias(asLista(c.data));
      setProdutos(asLista(p.data));
      setTamanhos(asLista(t.data));
      if (ab) setPedidosAbertos(ab);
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
  const consultaFila = useRef(0);
  async function carregarFila() {
    const token = ++consultaFila.current;
    try {
      const r = await api.get("/resumo/retirada");
      if (token !== consultaFila.current) return;
      if (!Array.isArray(r.data)) throw new Error("Fila indisponível.");
      setFilaBalcao(r.data);
    } catch (e) {
      if (token !== consultaFila.current) return;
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

  function pedidoDaMesa(m) {
    return pedidosAbertos.find((p) => Number(p.mesaId) === Number(m.id));
  }

  function situacaoMesa(m) {
    return pedidoDaMesa(m)
      ? "OCUPADA"
      : String(m.status || "INDEFINIDA").toUpperCase();
  }

  function normalizarItens(lista, catalogo = produtos) {
    return (lista || []).map((i) => ({
      id: i.id,
      produto: {
        id: i.produtoId,
        nome:
          i.produtoNome ||
          catalogo.find((p) => Number(p.id) === Number(i.produtoId))?.nome ||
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
    parcial ||
    recuperacao ||
    fechando ||
    modalAdicionais ||
    modalCancelar ||
    modalEstorno ||
    modalDesconto ||
    modalDescontoGeral ||
    consultarEstorno ||
    modalObservacao || centralImpressao,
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
    if (destino === "DELIVERY") setAbaDelivery("ABERTOS");
    setAbaBalcao(moduloExterno === "RETIRADA" ? "RETIRADA" : "ATENDER");
  }, [integrado, moduloExterno]);
  useEffect(() => {
    if (!integrado || !["BALCAO", "MESA", "DELIVERY"].includes(moduloExterno)) return;
    let alvo;
    try {
      alvo = JSON.parse(sessionStorage.getItem("pizzaria.pdv.retomada") || "null");
      sessionStorage.removeItem("pizzaria.pdv.retomada");
    } catch { return; }
    if (!alvo || alvo.tipo !== moduloExterno || alvo.expira < Date.now() || !Number.isSafeInteger(Number(alvo.id))) return;
    setOcupado(true);
    (async () => {
      try {
        const { data: lista } = await api.get("/pedidos/pendencias");
        const linha = Array.isArray(lista) && lista.find(p => Number(p.id) === Number(alvo.id));
        if (!linha || linha.status !== "ABERTO" || linha.cancelamentoDireto !== true || linha.tipo !== alvo.tipo) throw new Error("Pedido não está disponível para retomada.");
        const { data: atual } = await api.get(`/pedidos/${alvo.id}`);
        if (atual.status !== "ABERTO" || atual.tipo !== alvo.tipo || (atual.pagamentos || []).length) throw new Error("Pedido alterado. Consulte novamente as pendências.");
        const { data: catalogoAtual } = await api.get("/produtos");
        const itensRetomados = normalizarItens(atual.itens, asLista(catalogoAtual));
        let mesaAtual = null;
        if (atual.tipo === "MESA") {
          const { data } = await api.get("/mesas");
          mesaAtual = asLista(data).find(m => Number(m.id) === Number(atual.mesaId));
          if (!mesaAtual) throw new Error("Mesa do pedido não encontrada.");
        }
        trocarModo(atual.tipo);
        setMesa(mesaAtual);
        setPainelAberto(true);
        definirCliente(atual.clienteNome || "");
        setClienteId(atual.clienteId ?? null);
        setTelefone(atual.clienteTelefone || "");
        setEndereco(atual.enderecoEntrega || "");
        setTaxaEntrega(Number(atual.taxaEntrega || 0));
        setDesconto(Number(atual.desconto || 0));
        setPedido(atual);
        setItens(itensRetomados);
        setResumoPagamento(null);
        setAviso(`Pedido nº ${atual.id} retomado.`);
      } catch (e) { setErro(mensagemErro(e)); }
      finally { setOcupado(false); }
    })();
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
    setClienteId(null);
    setPesquisaCliente(false);
    setResultadosCliente([]);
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
      if (Number(atual.id)!==Number(id) || atual.tipo !== "DELIVERY" || atual.status !== "ABERTO" || !Array.isArray(atual.itens)) {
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
      setAviso("Pedido nº " + id + " recuperado.");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function escolherMesa(m, repetir = false) {
    if (consultandoMesa.current || ocupado || (!repetir && !confirmarDescarte())) return;
    consultandoMesa.current = true;
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      const [{data: atual}, ativos] = await Promise.all([
        api.get("/mesas/" + m.id), pedidosAtivosDaMesa(m.id)
      ]);
      if (Number(atual?.id) !== Number(m.id)) throw new Error("Não foi possível confirmar a mesa.");
      if (ativos.length > 1) throw new Error("Há mais de uma comanda ativa. Confira os pedidos antes de continuar.");
      let pedidoAtual = null;
      let linhas = [];
      if (ativos.length) {
        const {data} = await api.get("/pedidos/" + ativos[0].id);
        if (Number(data?.id) !== Number(ativos[0].id) ||
            Number(data?.mesaId) !== Number(atual.id) ||
            data.tipo !== "MESA" || !["ABERTO","EM_PREPARO","PRONTO"].includes(data.status) ||
            !Array.isArray(data.itens) || !data.itens.length ||
            data.total == null || !Number.isFinite(Number(data.total)) ||
            data.itens.some(i => !i?.produtoId || i.total == null || !Number.isFinite(Number(i.total))))
          throw new Error("A comanda mudou ou veio incompleta. Consulte novamente.");
        pedidoAtual = data;
        linhas = normalizarItens(data.itens);
      } else if (atual.status !== "LIVRE") {
        throw new Error(atual.status === "RESERVADA" ? "Mesa reservada. Confirme a liberação antes de abrir a comanda." :
          "Mesa ocupada sem comanda confirmada. Atualize antes de lançar itens.");
      } else if (pedidoDaMesa(m) || m.status !== "LIVRE") {
        throw new Error("A situação da mesa mudou. Volte ao mapa e atualize antes de iniciar outro atendimento.");
      }
      setMesas(lista => lista.map(x => Number(x.id)===Number(atual.id) ? atual : x));
      setPedidosAbertos(lista => [...lista.filter(x => Number(x.mesaId)!==Number(atual.id)), ...(pedidoAtual ? [pedidoAtual] : [])]);
      if (pedidoAtual && pedidoAtual.status !== "ABERTO") {
        setConsultaMesa({mesa:atual, pedido:pedidoAtual, linhas});
        return;
      }
      setConsultaMesa(null);
      setCliente(pedidoAtual?.clienteNome || "");
      setPessoas(1);
      setCupom("");
      setSenha(null);
      setFechando(false);
      setBuscaConsumo("");
      setDetalharConsumo(false);
      setMostrarCupom(false);
      setMesa(atual);
      setDesconto(Number(pedidoAtual?.desconto || 0));
      setServico(false);
      setPedido(pedidoAtual);
      setItens(linhas);
      setPainelAberto(true);
    } catch (e) {
      setConsultaMesa({mesa:m, erro:mensagemErro(e)});
    } finally {
      consultandoMesa.current = false;
      setOcupado(false);
    }
  }

  function adicionar(produto, tamanho, adics, observacao = "", quantidade = 1) {
    if (modo === "MESA" && !mesa) {
      setErro("Escolha uma mesa antes de lançar o item.");
      return false;
    }
    if (!Number.isSafeInteger(quantidade) || quantidade < 1 || !validarInclusao(produto, quantidade)) return false;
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
      quantidade,
      precoUnitario: preco,
      total: Math.round(preco * 100) * quantidade / 100,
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
      modo === "BALCAO" || modo === "DELIVERY" || modo === "MESA"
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
          { ...item, quantidade: Number(item.quantidade) + quantidade },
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
    if (modo === "BALCAO") setAviso("");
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
    setErro("");
    setModalAdicionais({
      produto,
      tamanhoId: tamanhos.length > 0 ? tamanhos[0].id : "",
      escolhidos: [],
      observacao: "",
    });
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
    if (!permiteSolicitar(niveisFinanceiros.APLICAR_DESCONTO) || (!itens[indice].jaGravado && niveisFinanceiros.APLICAR_DESCONTO !== "PERMITIDO")) return setErro("Salve o item antes de solicitar desconto gerencial.");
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
        const r = await descontoItemComAutorizacao(pedido.id,item,tipo,valor);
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
    if (!permiteSolicitar(niveisFinanceiros.APLICAR_DESCONTO) || (!pedido?.id && niveisFinanceiros.APLICAR_DESCONTO !== "PERMITIDO")) return setErro("Salve o pedido antes de solicitar desconto gerencial.");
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

  function pendenciasEntrega(){
    return [
      !cliente.trim() && "nome",
      telefone.replace(/[^0-9]/g, "").length<8 && "telefone",
      !endereco.trim() && "endereço"
    ].filter(Boolean);
  }

  function validarDadosDelivery(recebimento) {
    const taxa = Number(taxaEntrega || 0);
    if (!Number.isFinite(taxa) || taxa < 0 || taxa > 99999999.99) {
      return "Informe uma taxa de entrega válida.";
    }
    if(recebimento && pendenciasEntrega().length)
      return "Para receber, confira " + pendenciasEntrega().join(", ") + ".";
    return "";
  }

  const salvandoPedido = useRef(false);
  async function lancar() {
    if (salvandoPedido.current) return;
    salvandoPedido.current=true;
    try { return await salvarComanda(); } finally { salvandoPedido.current=false; }
  }
  async function salvarComanda() {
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
        await atualizarPedidoComAutorizacao(pedido.id, corpoDoPedido());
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
        const resposta = await atualizarPedidoComAutorizacao(alvo.id, corpoDoPedido());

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
    return executarExclusivo(chaveFinanceira,()=>receberComTrava(pagamentos,opcoes));
  }
  async function receberComTrava(pagamentos, opcoes) {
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
        const {pago} = validarResumo(atual,id);
        if (pago!==centavos(resumoPagamento.totalPago)) throw new Error("Pagamentos alterados. Reabra a conta.");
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
          pagoAnterior: pago,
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
      conferirRecebimento(operacao,resumo);
      if (parcial && resumo.status === "ABERTO" && !resumo.quitado) {
        const r = await api.get("/pedidos/" + id);
        if (Number(r.data?.id)!==Number(id) || r.data.status!=="ABERTO" ||
            centavos(conta(r.data).pago)!==centavos(resumo.totalPago))
          throw new Error("Comanda ainda não atualizada. Confira o recebimento pendente.");
        setPedido(r.data);
        setItens(normalizarItens(r.data.itens));
        setResumoPagamento(resumo);
        concluirOperacao(operacao);
        setUltimoPedidoImpressao(id);
        setFechando(false);
        setCentralImpressao({ id, setor: "CAIXA", tipo: "PARCIAL" });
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
      setCentralImpressao({ id, setor: "CAIXA", tipo: "QUITACAO" });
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
        setClienteId(null);
        // Após a quitação, o pedido deve aparecer mesmo se a fila estava filtrada.
        consultasDelivery.current.EXPEDICAO={selecao:consultasDelivery.current.EXPEDICAO?.selecao||{}};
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
  const entregando = useRef(false);
  async function entregar(p) {
    if (entregando.current || ocupado) return;
    entregando.current=true;
    setErro("");
    setOcupado(true);
    try {
      const {data} = await api.get("/resumo/retirada");
      const atual = Array.isArray(data) && data.find(item=>Number(item.id)===Number(p.id));
      if (!atual || atual.entregueEm || centavos(atual.total)!==centavos(p.total))
        throw new Error("A fila mudou. Confira o pedido antes de entregar.");
      await api.patch("/pedidos/" + p.id + "/entrega");
      consultaFila.current++;
      setFilaBalcao((lista) => lista.filter((item) => item.id !== p.id));
      setAviso("Pedido nº " + p.id + " entregue.");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      await carregarFila();
      entregando.current=false;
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

  function documentosRecentes() {
    if (!ultimoPedidoImpressao) return null;
    return <button type="button" disabled={bloqueado}
      onClick={()=>abrirDocumentos(ultimoPedidoImpressao)}>
      <Printer size={15}/> Documentos #{ultimoPedidoImpressao}
    </button>;
  }

  function abrirDocumentos(id, setor = null) {
    const numero = Number(id || pedido?.id || senha || ultimoPedidoImpressao);
    if (!Number.isSafeInteger(numero) || numero <= 0) {
      setErro("Salve o pedido antes de consultar os documentos.");
      return;
    }
    setCentralImpressao({ id: numero, setor });
  }

  function verCupom(id) { abrirDocumentos(id, "CAIXA"); }
  function imprimirCupom(id) { abrirDocumentos(id, "CAIXA"); }
  function imprimirCozinha() { abrirDocumentos(null, "COZINHA"); }

  const balcao = modo === "BALCAO";
  const delivery = modo === "DELIVERY";


  const medidorFila = abaBalcao === "ATENDER" ? filaBalcao.length : 0;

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

  async function abrirEstorno(id) {
    if (
      !permiteEstorno ||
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
      !permiteEstorno ||
      estornoEmCurso.current ||
      pagamentoEmCurso.current ||
      Number(modalEstorno?.pedido?.id) !== Number(id)
    ) {
      throw new Error("Operação indisponível.");
    }
    estornoEmCurso.current = true;
    setOcupado(true);
    try {
      await estornarComAutorizacao(id, motivo);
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

  function atendimentoAvulso() {
    const operacoes = (
      <div className="mv-detail av-op">
        <h3>Operações do pedido</h3>
        <div className="av-botoes">
          {!delivery && documentosRecentes()}
          <button disabled={bloqueado || !itens.length} onClick={abrirDescontoGeral}>Desconto geral</button>
          {delivery ? <>
            <button disabled={bloqueado || !pedido || pendente}
              onClick={()=>setImpressaoDelivery({pedidoId:pedido.id,tipo:"CUPOM"})}>Cupom de entrega</button>
            {(pedido || itens.length>0) && <button disabled={bloqueado} onClick={()=>{
              if(confirmarDescarte()) trocarModo("DELIVERY");
            }}>{pedido && !pendente ? "Iniciar outro pedido" : "Limpar comanda"}</button>}
          </> : <>
                    <button
                      className="bc-btn"
                      disabled={bloqueado}
                      onClick={() => {
                        setMostrarCupom((v) => !v);
                      }}
                    >
                      Cupom de desconto
                    </button>
                    {permiteSolicitar(niveisFinanceiros.ESTORNAR_PAGAMENTO) && <button type="button" className="bc-btn bc-danger" disabled={bloqueado} onClick={() => { setParcial(true); }}>Estorno parcial</button>}
                    {permiteEstorno && (
                      <button
                        className="bc-btn bc-danger"
                        disabled={bloqueado}
                        onClick={() => {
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
                        verCupom();
                      }}
                    >
                      Consultar comprovante
                    </button>
          </>}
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

      </div>
    );
    return <AtendimentoMesa key={modo} canal={delivery?"Delivery":"Balcão"} pendenciasEntrega={delivery?pendenciasEntrega():[]}
      dadosCliente={<>
        {configLoja&&<OrientacoesEmpresa config={configLoja} delivery={delivery}
          valor={subtotal-Number(desconto||0)} aplicar={!pedido&&!bloqueado?setTaxaEntrega:null}/>}
        {delivery ? (
          <ClienteDelivery key={pedido?.id??"novo"} nome={cliente} id={clienteId}
            telefone={telefone} endereco={endereco} taxa={taxaEntrega} bloqueado={bloqueado}
            alterarNome={setCliente} alterarTelefone={setTelefone} alterarEndereco={setEndereco}
            alterarTaxa={setTaxaEntrega}
            substituir={(id,nome,fone,local)=>{
              setCliente(nome);setClienteId(id);setTelefone(fone);setEndereco(local);
            }}/>
      ) : (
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
                      background: "#fff",
                      border: "1px solid #d1d5db",
                      borderRadius: 8,
                      padding: 8,
                      boxShadow: "0 8px 20px #121c301a",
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

      )}</>}
      identificacao={cliente} endereco={delivery?endereco:""} telefone={delivery?telefone:""}
      operacoes={operacoes} listaRef={listaItensRef} taxa={delivery ? Number(taxaEntrega || 0) : null}
      salvar={lancar} receber={abrirPagamento} impedirPagamento={balcao && total<=0}
      cozinha={delivery ? ()=>setImpressaoDelivery({pedidoId:pedido.id,tipo:"COZINHA"}) : imprimirCozinha}
      impedirCozinha={delivery && pendente}
 pedido={pedido} itens={itens} novos={novos} pendente={pendente} bloqueado={bloqueado} produtos={produtos} categorias={categorias} categoriaProduto={categoriaDoProduto} saldo={saldoParaInclusao} configuravel={produtoEhPizza} adicionar={abrirAdicionais} dinheiro={dinheiro} qtd={alterarQtd} observacao={(i,it)=>setModalObservacao({indice:i,item:it,texto:it.observacao||""})} descontoItem={abrirDesconto} cancelar={pedirCancelamento} consumo={ConsumoSalao()} subtotal={subtotalBruto} descontos={Number(descontoItens)} desconto={Number(desconto)} total={total}
    />;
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
      className={`pdv${balcao ? " pdv-balcao-premium" + (abaBalcao === "ATENDER" ? " av-balcao" : "") : delivery ? " pdv-delivery" : ""}`}
    >
      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && !(modo === "MESA" && /^Item adicionado:/i.test(aviso)) && (
        <div
          role="status"
          className={
            delivery ? "dl-notificacao" : modo === "MESA" ? "mesa-feedback" : "aviso aviso-ok pdv-notificacao"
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

      {parcial && <ModalEstornoParcial aoFechar={()=>setParcial(false)} aoConcluir={async()=>{setParcial(false); await carregar();}} />}
      {permiteEstorno && consultarEstorno && (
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

      {modo === "MESA" && consultaMesa && (
        <ConsultaMesa dados={consultaMesa} dinheiro={dinheiro} ocupado={ocupado}
          voltar={()=>setConsultaMesa(null)}
          atualizar={()=>escolherMesa(consultaMesa.mesa,true)} />
      )}
      {modo === "MESA" && !painelAberto && (
        <MapaMesas mesas={mesas} pedidos={pedidosAbertos} filtro={filtroMesas}
          filtrar={setFiltroMesas} busca={buscaMesa} buscar={setBuscaMesa}
          bloqueado={bloqueado} atualizar={carregar} abrir={escolherMesa}
          dinheiro={dinheiro} tempo={tempoTexto}>
            {documentosRecentes()}
            {(permiteSolicitar(niveisFinanceiros.ESTORNAR_PAGAMENTO) || permiteEstorno) && (
              <details className="mesa-financeiro">
                <summary className="botao botao-claro">Operações financeiras ▾</summary>
                <div className="mesa-financeiro-opcoes" onClick={(e) => { if (e.target.closest("button")) e.currentTarget.parentElement.open = false; }}>
            {permiteSolicitar(niveisFinanceiros.ESTORNAR_PAGAMENTO) && <button type="button" className="botao botao-claro" disabled={bloqueado} onClick={() => setParcial(true)}>Estorno parcial</button>}
            {permiteEstorno && (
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
              </details>
            )}
        </MapaMesas>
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
          aoEstornar={permiteEstorno ? abrirEstorno : null}
          aoConsultarEstorno={
            permiteEstorno
              ? () => {
                  setErro("");
                  setConsultarEstorno(true);
                }
              : null
          }
        />
      )}

      {balcao && abaBalcao === "ATENDER" && (
        atendimentoAvulso()
      )}

      {delivery && (
        <section className="dl-central d186">
          <header className="dl-toolbar">
            <nav aria-label="Central de Delivery">
              {[
                ["ABERTOS", "Pedidos ativos"],
                ["EXPEDICAO", "Despacho e entregas"],
                ["HISTORICO", "Histórico"],
                ["EQUIPE", "Entregadores"],
                ["NOVO", pedido ? `Pedido #${pedido.id}` : pendente ? "Rascunho" : "+ Novo pedido"],
              ].map(([id, rotulo]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={abaDelivery === id}
                  disabled={bloqueado}
                  onClick={() => setAbaDelivery(id)}
                >
                  {rotulo}
                  {id==="NOVO"&&itens.length>0&&<b className="d186-count">{itens.reduce((total,item)=>total+Number(item.quantidade),0)}</b>}
                </button>
              ))}
              {documentosRecentes()}
            </nav>
          </header>
          {abaDelivery !== "NOVO" ? (
            <PdvDeliveryPedidos
              key={abaDelivery}
              consultas={consultasDelivery}
              catalogo={{produtos,tamanhos,adicionais}}
              acoesFinanceiras={(abaDelivery==="ABERTOS" ? permiteSolicitar(niveisFinanceiros.ESTORNAR_PAGAMENTO) : permiteEstorno) && (
              <div className="pdv-acoes-financeiras">
                {abaDelivery === "ABERTOS" && permiteSolicitar(niveisFinanceiros.ESTORNAR_PAGAMENTO) && <button type="button" className="dl-estorno" disabled={bloqueado} onClick={() => setParcial(true)}>Estorno parcial</button>}
                {abaDelivery !== "ABERTOS" && permiteEstorno && <button type="button" className="dl-estorno" disabled={bloqueado} onClick={() => { setErro(""); setConsultarEstorno(true); }}>Estornar venda</button>}
              </div>
            )}
              aba={abaDelivery}
              bloqueado={bloqueado}
              aoEditar={recuperarDelivery}
              aoCancelar={async (id,motivo) => {
                if (pedido?.id === id && !confirmarDescarte()) return false;
                if (!motivo?.trim() || motivo.trim().length > 500) return false;
                if (!await cancelarComAutorizacao(id, motivo)) return false;
                if (pedido?.id === id) {
                  trocarModo("DELIVERY");
                  setAbaDelivery("ABERTOS");
                }
                return true;
              }}
              versao={versao}
              navegar={setAbaDelivery} rotuloNovo={pedido ? "Voltar ao pedido #"+pedido.id : pendente ? "Continuar rascunho" : "Novo pedido"}
            />
          ) : (
            atendimentoAvulso()
          )}
        </section>
      )}

      {centralImpressao && (
        <DeliveryImpressao
          key={`${centralImpressao.id}:${centralImpressao.setor || "TODOS"}`}
          pedidoId={centralImpressao.id}
          tipo={centralImpressao.tipo || (centralImpressao.setor === "COZINHA" ? "COZINHA" : "CUPOM")}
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
        <AtendimentoMesa key={mesa.id} mesa={mesa} pedido={pedido} itens={itens} novos={novos} pendente={pendente} bloqueado={bloqueado} voltar={fecharPainel} produtos={produtos} categorias={categorias} categoriaProduto={categoriaDoProduto} saldo={saldoParaInclusao} configuravel={produtoEhPizza} adicionar={abrirAdicionais} dinheiro={dinheiro} qtd={alterarQtd} observacao={(i,it)=>setModalObservacao({indice:i,item:it,texto:it.observacao||""})} descontoItem={abrirDesconto} cancelar={pedirCancelamento} consumo={ConsumoSalao()} subtotal={subtotalBruto} descontos={Number(descontoItens)} desconto={Number(desconto)} total={total} pessoas={pessoas} setPessoas={setPessoas} mesas={mesas} situacao={situacaoMesa} transferir={transferirMesa} descontoGeral={abrirDescontoGeral} cupom={()=>imprimirCupom(pedido.id)} estorno={permiteEstorno?()=>{setErro("");setConsultarEstorno(true)}:null} salvar={lancar} cozinha={imprimirCozinha} receber={abrirPagamento} />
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
          disponivel={Math.floor((saldoParaInclusao(modalAdicionais.produto) ?? 0) / 1000)}
          erro={erro}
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
          aoConfirmar={(tam, quantidade) => {
            if (
              adicionar(
                modalAdicionais.produto,
                tam,
                modalAdicionais.escolhidos,
                modalAdicionais.observacao,
                quantidade,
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

function OrientacoesEmpresa({config,delivery,valor,aplicar}){
  const {preparo,prazo,minimo,taxa}=config;
  if(!delivery&&!preparo)return null;
  if(delivery&&!prazo&&!minimo&&(taxa==null||!aplicar))return null;
  const brl=v=>v.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  return <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",fontSize:13,marginBottom:6}}>
    {delivery&&prazo&&<span>Entrega estimada em {prazo} min</span>}
    {!delivery&&preparo&&<span>Preparo estimado em {preparo} min</span>}
    {delivery&&minimo>0&&<span>Mínimo sugerido {brl(minimo)}{valor>0&&valor<minimo?" · Faltam "+brl(minimo-valor):""}</span>}
    {delivery&&taxa!=null&&aplicar&&<button type="button" className="bc-btn" onClick={()=>aplicar(taxa)}>Aplicar taxa de {brl(taxa)}</button>}
  </div>;
}
