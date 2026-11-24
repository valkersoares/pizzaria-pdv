import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/pdv.css";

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

  // "MESA" (salao) ou "BALCAO" (pedido rapido)
  const [modo, setModo] = useState("MESA");

  const [mesa, setMesa] = useState(null);
  const [cliente, setCliente] = useState("");
  const [categoria, setCategoria] = useState(null);
  const [pedido, setPedido] = useState(null);
  const [itens, setItens] = useState([]);

  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const [cupom, setCupom] = useState("");
  const [senha, setSenha] = useState(null);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    try {
      const [m, c, p, t] = await Promise.all([
        api.get("/mesas"),
        api.get("/categorias"),
        api.get("/produtos"),
        api.get("/tamanhos"),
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

  function trocarModo(novo) {
    setModo(novo);
    setMesa(null);
    setItens([]);
    setPedido(null);
    setCupom("");
    setSenha(null);
    setCliente("");
    setErro("");
    setAviso("");
  }

  function escolherMesa(m) {
    setErro("");
    setAviso("");
    setCupom("");
    setSenha(null);
    setMesa(m);
    setItens([]);
    setPedido(null);
  }

  function adicionar(produto, tamanho) {
    if (modo === "MESA" && !mesa) {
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

  function montarCorpo() {
    const balcao = modo === "BALCAO";
    return {
      mesaId: balcao ? null : mesa.id,
      tipo: balcao ? "BALCAO" : "MESA",
      clienteNome: balcao ? cliente : null,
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
  }

  async function salvarPedido() {
    if (modo === "MESA" && !mesa) {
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
      const r = await api.post("/pedidos", montarCorpo());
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

  // Balcao: cria o pedido e ja registra o pagamento na mesma acao
  async function receber(forma) {
    if (itens.length === 0) {
      setErro("A comanda está vazia.");
      return;
    }
    setErro("");
    setOcupado(true);

    try {
      let alvo = pedido;

      if (!alvo) {
        const r = await api.post("/pedidos", montarCorpo());
        alvo = r.data;
      }

      await api.post("/pagamentos", {
        pedidoId: alvo.id,
        forma,
        valor: total,
        troco: 0,
      });

      setSenha(alvo.id || null);
      setAviso(
        "Balcão nº " +
          (alvo.id || "") +
          " recebido em " +
          forma +
          ": " +
          dinheiro(total),
      );
      setItens([]);
      setPedido(null);
      setCupom("");
      setCliente("");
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

  async function verCupom(id) {
    const numero = id || (pedido && pedido.id);
    if (!numero) {
      setErro("Envie a comanda antes de ver o cupom.");
      return;
    }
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
    const numero = id || (pedido && pedido.id);
    if (!numero) {
      setErro("Envie a comanda antes de imprimir.");
      return;
    }
    setErro("");
    setOcupado(true);
    try {
      const r = await api.post("/impressora/imprimir/" + numero);
      const resultado =
        r.data && r.data.resultado ? r.data.resultado : "Cupom enviado.";
      setAviso(resultado);
      await verCupom(numero);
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

  const balcao = modo === "BALCAO";
  const podeLancar = balcao || !!mesa;

  return (
    <div className="pdv">
      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      <div className="pdv-modo cartao">
        <button
          className={"pdv-modo-botao" + (!balcao ? " escolhido" : "")}
          onClick={() => trocarModo("MESA")}
        >
          🍽️ Mesa
        </button>
        <button
          className={"pdv-modo-botao" + (balcao ? " escolhido" : "")}
          onClick={() => trocarModo("BALCAO")}
        >
          🥡 Balcão
        </button>
      </div>

      {!balcao && (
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
      )}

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
            {balcao
              ? "Balcão" + (cliente ? " — " + cliente : "")
              : mesa
                ? "Comanda — Mesa " + mesa.numero
                : "Comanda"}
          </h2>

          {balcao && (
            <div className="campo">
              <label>Nome do cliente (opcional)</label>
              <input
                type="text"
                value={cliente}
                placeholder="Ex.: João"
                onChange={(e) => setCliente(e.target.value)}
              />
            </div>
          )}

          {balcao && senha && (
            <div className="pdv-senha">
              <span className="pdv-senha-rotulo">Senha</span>
              <strong className="pdv-senha-numero">{senha}</strong>
              <button
                className="botao botao-verde"
                style={{ marginTop: 12 }}
                onClick={() => trocarModo("BALCAO")}
              >
                + Novo pedido
              </button>
            </div>
          )}

          {!podeLancar && (
            <p className="vazio">Escolha uma mesa para começar.</p>
          )}

          {podeLancar && itens.length === 0 && (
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

          {/* Balcao: fecha e recebe de uma vez */}
          {balcao && (
            <button
              className="botao botao-verde botao-largo"
              onClick={() => receber("DINHEIRO")}
              disabled={ocupado || itens.length === 0}
            >
              Finalizar e receber
            </button>
          )}

          {!balcao && (
            <button
              className="botao botao-largo"
              onClick={salvarPedido}
              disabled={ocupado || !mesa || itens.length === 0}
            >
              Enviar comanda
            </button>
          )}

          {(pedido || senha) && (
            <div className="pdv-impressao">
              <p className="pdv-rotulo">
                {balcao ? "Senha do pedido nº " : "Cupom do pedido nº "}
                {(pedido && pedido.id) || senha}
              </p>
              <div className="pdv-botoes-cupom">
                <button
                  className="botao botao-claro"
                  onClick={() => verCupom((pedido && pedido.id) || senha)}
                  disabled={ocupado}
                >
                  Ver cupom
                </button>
                <button
                  className="botao botao-azul"
                  onClick={() => imprimirCupom((pedido && pedido.id) || senha)}
                  disabled={ocupado}
                >
                  Imprimir senha
                </button>
              </div>

              {cupom && <pre className="pdv-cupom">{cupom}</pre>}
            </div>
          )}

          <div className="pdv-pagamento">
            <p className="pdv-rotulo">
              {balcao ? "Receber em" : "Forma de pagamento"}
            </p>
            <div className="pdv-formas">
              {FORMAS.map((f) => (
                <button
                  key={f}
                  className="botao botao-claro"
                  onClick={() => (balcao ? receber(f) : pagar(f))}
                  disabled={ocupado || (balcao ? itens.length === 0 : !pedido)}
                >
                  {f}
                </button>
              ))}
            </div>
            {!balcao && !pedido && (
              <p className="pdv-dica">
                Envie a comanda para liberar o pagamento.
              </p>
            )}
            {balcao && (
              <p className="pdv-dica">
                No balcão, escolher a forma de pagamento já cria o pedido e
                recebe.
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
