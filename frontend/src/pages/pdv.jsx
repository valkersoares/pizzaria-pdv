import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/pdv.css";

const EMPRESA = 1;

const FORMAS = ["DINHEIRO", "PIX", "DEBITO", "CREDITO", "VOUCHER"];

function dinheiro(v) {
  const n = Number(v || 0);
  return "R$ " + n.toFixed(2).replace(".", ",");
}

export default function Pdv() {
  const [mesas, setMesas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [tamanhos, setTamanhos] = useState([]);

  const [mesa, setMesa] = useState(null);
  const [categoria, setCategoria] = useState(null);
  const [pedido, setPedido] = useState(null);
  const [itens, setItens] = useState([]);

  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const [cupom, setCupom] = useState("");

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    try {
      const [m, c, p, t] = await Promise.all([
        api.get("/mesas", { params: { empresaId: EMPRESA } }),
        api.get("/categorias", { params: { empresaId: EMPRESA } }),
        api.get("/produtos", { params: { empresaId: EMPRESA } }),
        api.get("/tamanhos", { params: { empresaId: EMPRESA } }),
      ]);
      setMesas(asLista(m.data));
      setCategorias(asLista(c.data));
      setProdutos(asLista(p.data));
      setTamanhos(asLista(t.data));
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  function asLista(d) {
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.content)) return d.content;
    if (d && Array.isArray(d.data)) return d.data;
    return [];
  }

  function escolherMesa(m) {
    setErro("");
    setAviso("");
    setCupom("");
    setMesa(m);
    setItens([]);
    setPedido(null);
  }

  function adicionar(produto, tamanho) {
    if (!mesa) {
      setErro("Escolha uma mesa antes de lançar o item.");
      return;
    }
    setErro("");

    const preco =
      Number(produto.preco || 0) * Number(tamanho ? tamanho.multiplicador : 1);
    const novo = {
      produto,
      tamanho: tamanho || null,
      quantidade: 1,
      precoUnitario: preco,
      total: preco,
    };

    setItens([...itens, novo]);
    setAviso("Item adicionado: " + produto.nome);
  }

  function mudarQuantidade(indice, delta) {
    const lista = itens.map((item, i) => {
      if (i !== indice) return item;
      const q = Math.max(1, item.quantidade + delta);
      return { ...item, quantidade: q, total: item.precoUnitario * q };
    });
    setItens(lista);
  }

  function remover(indice) {
    setItens(itens.filter((_, i) => i !== indice));
  }

  const total = itens.reduce((s, i) => s + Number(i.total || 0), 0);

  async function salvarPedido() {
    if (!mesa) {
      setErro("Escolha uma mesa.");
      return;
    }
    if (itens.length === 0) {
      setErro("A comanda está vazia.");
      return;
    }
    setErro("");
    setOcupado(true);

    try {
      const corpo = {
        empresaId: EMPRESA,
        mesaId: mesa.id,
        tipo: "MESA",
        status: "ABERTO",
        subtotal: total,
        desconto: 0,
        taxaEntrega: 0,
        total: total,
        itens: itens.map((i) => ({
          produtoId: i.produto.id,
          tamanhoId: i.tamanho ? i.tamanho.id : null,
          quantidade: i.quantidade,
          precoUnitario: i.precoUnitario,
          total: i.total,
        })),
      };

      const r = await api.post("/pedidos", corpo);
      const criado = r.data;
      setPedido(criado);
      setAviso("Comanda enviada. Pedido nº " + (criado.id || "") + " criado.");
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function pagar(forma) {
    if (!pedido) {
      setErro("Envie a comanda antes de pagar.");
      return;
    }
    setErro("");
    setOcupado(true);

    try {
      await api.post("/pagamentos", {
        pedidoId: pedido.id,
        forma,
        valor: total,
        troco: 0,
      });
      setAviso("Pagamento em " + forma + " registrado: " + dinheiro(total));
      setItens([]);
      setPedido(null);
      setMesa(null);
      setCupom("");
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function verCupom() {
    if (!pedido) {
      setErro("Envie a comanda antes de ver o cupom.");
      return;
    }
    setErro("");
    try {
      const r = await api.get("/impressora/cupom/" + pedido.id, {
        responseType: "text",
      });
      setCupom(String(r.data || ""));
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  async function imprimirCupom() {
    if (!pedido) {
      setErro("Envie a comanda antes de imprimir.");
      return;
    }
    setErro("");
    setOcupado(true);
    try {
      const r = await api.post("/impressora/imprimir/" + pedido.id);
      const resultado =
        r.data && r.data.resultado ? r.data.resultado : "Cupom enviado.";
      setAviso(resultado);
      await verCupom();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  const produtosDaCategoria = categoria
    ? produtos.filter((p) => Number(p.categoriaId) === Number(categoria.id))
    : [];

  const listaProdutos =
    produtosDaCategoria.length > 0 ? produtosDaCategoria : produtos;

  return (
    <div className="pdv">
      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      <div className="pdv-mesas cartao">
        <h2 className="app-titulo">Mesas</h2>
        <div className="pdv-grade-mesas">
          {mesas.length === 0 && (
            <p className="vazio">Nenhuma mesa cadastrada.</p>
          )}
          {mesas.map((m) => (
            <button
              key={m.id}
              className={
                "pdv-mesa" +
                (mesa && mesa.id === m.id ? " escolhida" : "") +
                (m.status === "OCUPADA" ? " ocupada" : "")
              }
              onClick={() => escolherMesa(m)}
            >
              <strong>Mesa {m.numero}</strong>
              <span>{m.status}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="pdv-corpo">
        <div className="pdv-catalogo cartao">
          <h2 className="app-titulo">Cardápio</h2>

          <div className="pdv-categorias">
            <button
              className={"pdv-cat" + (categoria === null ? " escolhida" : "")}
              onClick={() => setCategoria(null)}
            >
              Todos
            </button>
            {categorias.map((c) => (
              <button
                key={c.id}
                className={
                  "pdv-cat" +
                  (categoria && categoria.id === c.id ? " escolhida" : "")
                }
                onClick={() => setCategoria(c)}
              >
                {c.nome}
              </button>
            ))}
          </div>

          <div className="pdv-lista-produtos">
            {listaProdutos.length === 0 && (
              <p className="vazio">Nenhum produto.</p>
            )}
            {listaProdutos.map((p) => (
              <ProdutoItem
                key={p.id}
                produto={p}
                tamanhos={tamanhos}
                onAdicionar={adicionar}
              />
            ))}
          </div>
        </div>

        <div className="pdv-comanda cartao">
          <h2 className="app-titulo">
            {mesa ? "Comanda — Mesa " + mesa.numero : "Comanda"}
          </h2>

          {!mesa && <p className="vazio">Escolha uma mesa para começar.</p>}

          {mesa && itens.length === 0 && (
            <p className="vazio">Nenhum item lançado.</p>
          )}

          {itens.length > 0 && (
            <table className="tabela">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qtd</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {itens.map((i, indice) => (
                  <tr key={indice}>
                    <td>
                      {i.produto.nome}
                      {i.tamanho && <small> — {i.tamanho.nome}</small>}
                    </td>
                    <td>
                      <button
                        className="pdv-qtd"
                        onClick={() => mudarQuantidade(indice, -1)}
                      >
                        −
                      </button>
                      <span className="pdv-num">{i.quantidade}</span>
                      <button
                        className="pdv-qtd"
                        onClick={() => mudarQuantidade(indice, 1)}
                      >
                        +
                      </button>
                    </td>
                    <td>{dinheiro(i.total)}</td>
                    <td>
                      <button
                        className="pdv-remover"
                        onClick={() => remover(indice)}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="pdv-total">
            <span>Total</span>
            <strong>{dinheiro(total)}</strong>
          </div>

          <button
            className="botao botao-largo"
            onClick={salvarPedido}
            disabled={ocupado || !mesa || itens.length === 0}
          >
            Enviar comanda
          </button>

          {pedido && (
            <div className="pdv-impressao">
              <p className="pdv-rotulo">Cupom do pedido nº {pedido.id}</p>
              <div className="pdv-botoes-cupom">
                <button
                  className="botao botao-claro"
                  onClick={verCupom}
                  disabled={ocupado}
                >
                  Ver cupom
                </button>
                <button
                  className="botao botao-azul"
                  onClick={imprimirCupom}
                  disabled={ocupado}
                >
                  Imprimir
                </button>
              </div>

              {cupom && <pre className="pdv-cupom">{cupom}</pre>}
            </div>
          )}

          <div className="pdv-pagamento">
            <p className="pdv-rotulo">Forma de pagamento</p>
            <div className="pdv-formas">
              {FORMAS.map((f) => (
                <button
                  key={f}
                  className="botao botao-claro"
                  onClick={() => pagar(f)}
                  disabled={ocupado || !pedido}
                >
                  {f}
                </button>
              ))}
            </div>
            {!pedido && (
              <p className="pdv-dica">
                Envie a comanda para liberar o pagamento.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProdutoItem({ produto, tamanhos, onAdicionar }) {
  const [tamanhoId, setTamanhoId] = useState(
    tamanhos.length > 0 ? tamanhos[0].id : "",
  );

  const tamanho = tamanhos.find((t) => Number(t.id) === Number(tamanhoId));
  const preco =
    Number(produto.preco || 0) * Number(tamanho ? tamanho.multiplicador : 1);

  return (
    <div className="pdv-produto">
      <div className="pdv-produto-info">
        <strong>{produto.nome}</strong>
        <span className="pdv-preco">{dinheiro(preco)}</span>
      </div>

      <div className="pdv-produto-acao">
        {tamanhos.length > 0 && (
          <select
            value={tamanhoId}
            onChange={(e) => setTamanhoId(e.target.value)}
          >
            {tamanhos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        )}
        <button
          className="botao botao-verde"
          onClick={() => onAdicionar(produto, tamanho)}
        >
          + Adicionar
        </button>
      </div>
    </div>
  );
}
