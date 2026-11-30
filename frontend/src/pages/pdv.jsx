import { useEffect, useState, useMemo, useRef } from "react";
import api, {
  mensagemErro,
  pagamentosApi,
  caixaApi,
  podeEstornar,
} from "../services/api";
import ModalPagamento from "../components/modals/ModalPagamento";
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
  // Referências para ações rápidas do PDV
  const buscaRef = useRef(null);
  const clienteRef = useRef(null);
  const descontoRef = useRef(null);

  const [mesas, setMesas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [tamanhos, setTamanhos] = useState([]);
  const [adicionais, setAdicionais] = useState([]);
  const [pedidosAbertos, setPedidosAbertos] = useState([]);
  const [filaBalcao, setFilaBalcao] = useState([]);

  const [modo, setModo] = useState(() =>
    lerNavegacaoPDV(
      "pizzaria.pdv.modo",
      ["MESA", "BALCAO", "DELIVERY"],
      "MESA",
    ),
  );
  const [abaBalcao, setAbaBalcao] = useState(() =>
    lerNavegacaoPDV(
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

  const [fechando, setFechando] = useState(false);
  const pagamentoEmCurso = useRef(false);
  const estornoEmCurso = useRef(false);
  const [modalEstorno, setModalEstorno] = useState(null);
  const [numeroEstorno, setNumeroEstorno] = useState("");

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
      observacao: i.observacao || "",
      jaGravado: true,
    }));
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
    setFechando(false);

    setErro("");
    setAviso("");
    setAbaBalcao("ATENDER");
    setPainelAberto(novo !== "MESA");
  }

  function fecharPainel() {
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
    setErro("");
    setAviso("");
    setCupom("");
    setSenha(null);
    setFechando(false);

    setMesa(m);
    setDesconto(0);
    setServico(false);
    setPainelAberto(true);

    const aberto = pedidoDaMesa(m);
    if (!aberto) {
      setPedido(null);
      setItens([]);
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
    }
  }

  function adicionar(produto, tamanho, adics) {
    if (modo === "MESA" && !mesa) {
      setErro("Escolha uma mesa antes de lançar o item.");
      return;
    }
    setErro("");

    const base =
      Number(produto.preco || 0) * Number(tamanho ? tamanho.multiplicador : 1);
    const somaAd = (adics || []).reduce((s, a) => s + Number(a.preco || 0), 0);
    const preco = base + somaAd;

    setItens([
      ...itens,
      {
        produto,
        tamanho: tamanho || null,
        adicionais: adics || [],
        quantidade: 1,
        precoUnitario: preco,
        total: preco,
        observacao: "",
        jaGravado: false,
      },
    ]);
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
    if (!produtoEhPizza(produto)) {
      adicionar(produto, null, []);
      return;
    }
    setModalAdicionais({
      produto,
      tamanhoId: tamanhos.length > 0 ? tamanhos[0].id : "",
      escolhidos: [],
    });
  }

  function mudarQuantidade(indice, delta) {
    setItens(
      itens.map((item, i) => {
        if (i !== indice) return item;
        const q = Math.max(1, item.quantidade + delta);
        return { ...item, quantidade: q, total: item.precoUnitario * q };
      }),
    );
  }

  function mudarObservacao(indice, texto) {
    setItens(
      itens.map((item, i) =>
        i === indice ? { ...item, observacao: texto } : item,
      ),
    );
  }

  function remover(indice) {
    setItens(itens.filter((_, i) => i !== indice));
  }

  const subtotal = itens.reduce((s, i) => s + Number(i.total || 0), 0);
  const valorServico = servico ? subtotal * 0.1 : 0;
  const total = Math.max(
    0,
    subtotal + valorServico + Number(taxaEntrega || 0) - Number(desconto || 0),
  );
  const novos = itens.filter((i) => !i.jaGravado);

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
    setErro("");
    setOcupado(true);

    try {
      if (!pedido) {
        const r = await api.post("/pedidos", corpoDoPedido());
        setPedido(r.data);
        setItens(itens.map((i) => ({ ...i, jaGravado: true })));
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
    } finally {
      pagamentoEmCurso.current = false;
      setOcupado(false);
    }
  }

  // Marca o pedido da fila como entregue (sai da fila)
  async function entregar(p) {
    setErro("");
    try {
      await api.patch("/pedidos/" + p.id + "/entrega");
      setFilaBalcao((lista) => lista.filter((item) => item.id !== p.id));
      setAviso("Pedido nº " + p.id + " entregue.");
      await carregarFila();
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  function pedirCancelamento(indice) {
    const item = itens[indice];
    if (!item) return;
    if (!item.jaGravado || !item.id) {
      remover(indice);
      return;
    }
    setModalCancelar({ indice, item });
  }

  async function confirmarCancelamento(motivo) {
    const alvo = modalCancelar;
    if (!alvo) return;
    setModalCancelar(null);
    setErro("");

    try {
      await api.delete("/pedidos/" + pedido.id + "/itens/" + alvo.item.id, {
        params: { motivo },
      });
      const r = await api.get("/pedidos/" + pedido.id);
      setPedido(r.data);
      setItens(normalizarItens(r.data.itens));
      setAviso("Item cancelado: " + alvo.item.produto.nome);
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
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
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return;
      const campos = { F2: buscaRef, F4: clienteRef, F6: descontoRef };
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
      <div className="pdv-catalogo">
        <div className="pdv-categorias">
          <button
            className={"pdv-cat" + (categoria === null ? " escolhida" : "")}
            onClick={() => setCategoria(null)}
          >
            <span className="pdv-cat-icone">📋</span>
            Todos
          </button>

          {categorias.map((c) => {
            const { icone, classe } = iconeDaCategoria(c.nome);
            return (
              <button
                key={c.id}
                className={
                  "pdv-cat " +
                  classe +
                  (categoria && categoria.id === c.id ? " escolhida" : "")
                }
                onClick={() => setCategoria(c)}
              >
                <span className="pdv-cat-icone">{icone}</span>
                {c.nome}
              </button>
            );
          })}
        </div>

        <div className="pdv-busca-caixa">
          <span className="pdv-busca-icone">
            {balcao ? (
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
            ) : (
              "🔍"
            )}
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

          {balcao && busca.length > 0 && (
            <button
              type="button"
              className="premium-busca-limpar"
              onClick={() => setBusca("")}
              title="Limpar pesquisa"
              aria-label="Limpar pesquisa"
            >
              ×
            </button>
          )}
        </div>

        <div className="pdv-lista-produtos">
          {listaProdutos.length === 0 && (
            <p className="vazio">Nenhum produto encontrado.</p>
          )}
          {listaProdutos.map((p) => (
            <ProdutoItem
              key={p.id}
              produto={p}
              tamanhos={tamanhos}
              usaTamanho={produtoUsaTamanho(p)}
              onAdicionar={abrirAdicionais}
              premium={balcao}
              icone={iconeDaCategoria(categoriaDoProduto(p)?.nome).icone}
            />
          ))}
        </div>
      </div>
    );
  }

  function alterarQtd(indice, delta) {
    setItens((lista) =>
      lista.map((it, i) => {
        if (i !== indice) return it;
        const nova = Math.max(1, Number(it.quantidade || 1) + delta);
        return {
          ...it,
          quantidade: nova,
          total: Number(it.precoUnitario || 0) * nova,
        };
      }),
    );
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

  function Comanda() {
    return (
      <div className="pdv-comanda">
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
            <button
              className="pdv-fechar-x"
              onClick={fecharPainel}
              title="Voltar para a grade"
            >
              ✕
            </button>
          )}
        </div>

        <div className="pdv-comanda-itens">
          {itens.length === 0 && (
            <p className="pdv-comanda-vazio">Nenhum item lançado.</p>
          )}

          {itens.map((it, i) => (
            <div className="pdv-item" key={i}>
              <div className="pdv-item-linha">
                <strong className="pdv-item-nome">
                  {Number(it.quantidade || 1)}x {it.produto.nome}
                </strong>
                <div className="pdv-item-botoes">
                  {pedido && (
                    <button
                      className="pdv-item-x"
                      title="Cancelar item"
                      onClick={() => abrirCancelamento(i)}
                    >
                      ⛔
                    </button>
                  )}
                  <button
                    className="pdv-item-x"
                    title="Remover item"
                    onClick={() => pedirCancelamento(i)}
                  >
                    ✕
                  </button>
                </div>
              </div>

              {it.tamanho && it.tamanho.nome && (
                <small className="pdv-item-det">{it.tamanho.nome}</small>
              )}

              {it.adicionais && it.adicionais.length > 0 && (
                <small className="pdv-item-det">
                  + {it.adicionais.map((a) => a.nome).join(", ")}
                </small>
              )}

              <div className="pdv-item-linha pdv-item-pe">
                <span className="pdv-item-qtd">
                  <button
                    disabled={it.jaGravado}
                    onClick={() => alterarQtd(i, -1)}
                  >
                    −
                  </button>
                  <b>{Number(it.quantidade || 1)}</b>
                  <button
                    disabled={it.jaGravado}
                    onClick={() => alterarQtd(i, 1)}
                  >
                    +
                  </button>
                </span>
                <strong className="pdv-item-total">{dinheiro(it.total)}</strong>
              </div>
            </div>
          ))}
        </div>

        <div className="pdv-comanda-corpo">
          {(balcao || delivery) && (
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
                  type="text"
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

          <label className="pdv-campo">
            <span>Cupom de desconto</span>
            <input
              type="text"
              placeholder="Código do cupom"
              value={cupom}
              onChange={(e) => setCupom(e.target.value)}
            />
          </label>

          <div className="pdv-linha-dupla">
            <label className="pdv-campo">
              <span>Desconto (R$)</span>
              <input
                ref={descontoRef}
                type="number"
                value={desconto}
                onChange={(e) => setDesconto(e.target.value)}
              />
            </label>

            {modo === "MESA" && (
              <label className="pdv-campo">
                <span>Pessoas na mesa</span>
                <input
                  type="number"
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
                onChange={(e) => setServico(e.target.checked)}
              />
              <span>
                Incluir taxa de serviço de 10% ({dinheiro(valorServico)})
              </span>
            </label>
          )}

          {balcao ? (
            <div className="premium-resumo-financeiro">
              <div className="premium-resumo-titulo">RESUMO FINANCEIRO</div>

              <div className="premium-resumo-valores">
                <div className="premium-resumo-linha">
                  <span>Subtotal</span>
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
                  <span>Desconto</span>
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
          ) : (
            <>
              <div className="pdv-total-linha">
                <span>Total</span>
                <strong className="pdv-total-valor">{dinheiro(total)}</strong>
              </div>

              <button
                className="botao botao-verde botao-largo pdv-finalizar"
                disabled={itens.length === 0 || ocupado}
                onClick={abrirPagamento}
              >
                ✅ Finalizar Pedido (F10)
              </button>
            </>
          )}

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
                disabled={ocupado || !novos.length}
                onClick={lancar}
              >
                ➕ Enviar novos itens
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

          {balcao && (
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
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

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
              className={"pdv-modo-botao" + (modo === o.k ? " escolhido" : "")}
              onClick={() => trocarModo(o.k)}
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

      {podeEstornar() && (
        <form
          className="cartao"
          onSubmit={(e) => {
            e.preventDefault();
            abrirEstorno(numeroEstorno);
          }}
        >
          <label className="pdv-campo">
            <span>Estornar venda finalizada — número do pedido</span>
            <input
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
        </form>
      )}

      {modo === "MESA" && (
        <div className="pdv-grade-cheia">
          {mesas.length === 0 && (
            <p className="vazio">Nenhuma mesa cadastrada.</p>
          )}
          {mesas.map((m) => {
            const consumo = consumoDaMesa(m);
            const aberta = !!pedidoDaMesa(m);
            return (
              <button
                key={m.id}
                className={
                  "pdv-mesa-grande" +
                  (aberta || m.status === "OCUPADA" ? " ocupada" : "")
                }
                onClick={() => escolherMesa(m)}
              >
                <span className="pdv-mesa-titulo">Mesa {m.numero}</span>
                <span className="pdv-mesa-linha">
                  {aberta ? "Em aberto" : m.status}
                </span>
                {consumo > 0 && (
                  <span className="pdv-mesa-valor">{dinheiro(consumo)}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {balcao && (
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
              <button
                className="pdv-carrinho-limpar"
                title="Limpar pedido"
                disabled={ocupado || !!pedido || !itens.length}
                onClick={() => {
                  if (!window.confirm("Limpar os itens deste pedido?")) return;
                  setDesconto(0);
                  setServico(false);
                  setItens([]);
                  setPedido(null);
                  setCliente("");
                  setErro("");
                  setAviso("");
                }}
              >
                🗑
              </button>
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
          <div className="pdv-janela" onClick={(e) => e.stopPropagation()}>
            <div className="pdv-janela-cardapio">
              <h3 className="pdv-janela-titulo">Cardápio</h3>
              {Cardapio()}
            </div>
            <div className="pdv-janela-comanda">{Comanda()}</div>
          </div>
        </div>
      )}

      {modalAdicionais && (
        <div className="modal-fundo" onClick={() => setModalAdicionais(null)}>
          <div className="modal-caixa" onClick={(e) => e.stopPropagation()}>
            <h3>{modalAdicionais.produto.nome}</h3>

            {modalAdicionais && (
              <div
                className="modal-fundo"
                onClick={() => setModalAdicionais(null)}
              >
                <div
                  className="modal-caixa"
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
                              (Number(t.id) ===
                              Number(modalAdicionais.tamanhoId)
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
                            {Number(t.multiplicador) !== 1 && (
                              <small>
                                x{Number(t.multiplicador).toFixed(2)}
                              </small>
                            )}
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

                  <div className="modal-botoes">
                    <button
                      className="botao botao-verde"
                      onClick={() => {
                        const tam = tamanhos.find(
                          (t) =>
                            Number(t.id) === Number(modalAdicionais.tamanhoId),
                        );
                        adicionar(
                          modalAdicionais.produto,
                          tam || null,
                          modalAdicionais.escolhidos,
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
function ProdutoItem({ produto, onAdicionar, premium = false, icone = "📦" }) {
  if (premium) {
    return (
      <div className="premium-produto">
        <div className="premium-produto-visual">
          <span className="premium-produto-icone">{icone}</span>

          {produto.codigo && (
            <span className="premium-produto-codigo">#{produto.codigo}</span>
          )}
        </div>

        <div className="premium-produto-info">
          <h3 className="premium-produto-nome">{produto.nome}</h3>
        </div>

        <div className="premium-produto-rodape">
          <strong className="premium-produto-preco">
            {dinheiro(produto.preco)}
          </strong>

          <button
            type="button"
            className="premium-produto-adicionar"
            title="Adicionar ao pedido"
            aria-label={`Adicionar ${produto.nome}`}
            onClick={() => onAdicionar(produto)}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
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
