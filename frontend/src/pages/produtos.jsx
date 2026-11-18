import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/cadastros.css";

const EMPRESA = 1;

function dinheiro(v) {
  return (
    "R$ " +
    Number(v || 0)
      .toFixed(2)
      .replace(".", ",")
  );
}

export default function Produtos() {
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);

  const [nome, setNome] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [preco, setPreco] = useState("");
  const [custo, setCusto] = useState("");
  const [ativo, setAtivo] = useState(true);
  const [editando, setEditando] = useState(null);
  const [busca, setBusca] = useState("");

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    try {
      const [p, c] = await Promise.all([
        api.get("/produtos", { params: { empresaId: EMPRESA } }),
        api.get("/categorias", { params: { empresaId: EMPRESA } }),
      ]);
      const listaCategorias = asLista(c.data);
      setProdutos(asLista(p.data));
      setCategorias(listaCategorias);
      if (listaCategorias.length > 0) {
        setCategoriaId(String(listaCategorias[0].id));
      }
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  function asLista(d) {
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.content)) return d.content;
    return [];
  }

  function nomeCategoria(id) {
    const c = categorias.find((x) => Number(x.id) === Number(id));
    return c ? c.nome : "—";
  }

  function limpar() {
    setNome("");
    setPreco("");
    setCusto("");
    setAtivo(true);
    setEditando(null);
    setErro("");
  }

  function editar(p) {
    setEditando(p);
    setNome(p.nome || "");
    setCategoriaId(p.categoriaId ? String(p.categoriaId) : "");
    setPreco(String(p.preco || ""));
    setCusto(String(p.custo || ""));
    setAtivo(p.ativo !== false);
    setErro("");
    setAviso("");
  }

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setAviso("");

    if (!nome) {
      setErro("Informe o nome do produto.");
      return;
    }
    if (!preco) {
      setErro("Informe o preço de venda.");
      return;
    }

    setOcupado(true);
    const corpo = {
      empresaId: EMPRESA,
      categoriaId: categoriaId ? Number(categoriaId) : null,
      nome,
      preco: Number(preco),
      custo: custo ? Number(custo) : 0,
      ativo,
    };

    try {
      if (editando) {
        await api.put("/produtos/" + editando.id, corpo);
        setAviso("Produto atualizado.");
      } else {
        await api.post("/produtos", corpo);
        setAviso("Produto cadastrado.");
      }
      limpar();
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function excluir(p) {
    if (!window.confirm("Excluir o produto " + p.nome + "?")) return;
    setErro("");
    try {
      await api.delete("/produtos/" + p.id);
      setAviso("Produto excluído.");
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  const filtrados = produtos.filter((p) =>
    (p.nome || "").toLowerCase().includes(busca.toLowerCase()),
  );

  return (
    <div>
      <h2 className="app-titulo">Produtos</h2>

      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      <form className="cartao" onSubmit={salvar}>
        <h3 className="cad-sub">
          {editando ? "Editar produto" : "Novo produto"}
        </h3>

        <div className="cad-linha">
          <div className="campo grande">
            <label>Nome</label>
            <input value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>

          <div className="campo">
            <label>Categoria</label>
            <select
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
            >
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="cad-linha">
          <div className="campo">
            <label>Preço de venda (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
            />
          </div>

          <div className="campo">
            <label>Custo (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={custo}
              onChange={(e) => setCusto(e.target.value)}
            />
          </div>

          <div className="campo">
            <label>Ativo</label>
            <select
              value={String(ativo)}
              onChange={(e) => setAtivo(e.target.value === "true")}
            >
              <option value="true">Sim</option>
              <option value="false">Não</option>
            </select>
          </div>
        </div>

        <div className="rodape-form">
          <button className="botao" type="submit" disabled={ocupado}>
            {editando ? "Salvar alterações" : "Cadastrar produto"}
          </button>
          {editando && (
            <button
              className="botao botao-claro"
              type="button"
              onClick={limpar}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="cartao">
        <div className="cad-busca">
          <input
            placeholder="Buscar produto pelo nome..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <table className="tabela">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Categoria</th>
              <th>Preço</th>
              <th>Custo</th>
              <th>Ativo</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td colSpan="6" className="vazio">
                  Nenhum produto encontrado.
                </td>
              </tr>
            )}
            {filtrados.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.nome}</strong>
                </td>
                <td>{nomeCategoria(p.categoriaId)}</td>
                <td className="cad-dinheiro">{dinheiro(p.preco)}</td>
                <td>{dinheiro(p.custo)}</td>
                <td>
                  <span className="cad-etiqueta">
                    {p.ativo === false ? "NÃO" : "SIM"}
                  </span>
                </td>
                <td>
                  <div className="cad-acoes">
                    <button
                      className="botao botao-claro"
                      onClick={() => editar(p)}
                    >
                      Editar
                    </button>
                    <button
                      className="botao botao-perigo"
                      onClick={() => excluir(p)}
                    >
                      Excluir
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
