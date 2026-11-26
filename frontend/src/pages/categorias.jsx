import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/cadastros.css";

export default function Categorias() {
  const [categorias, setCategorias] = useState([]);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [temTamanho, setTemTamanho] = useState(false);
  const [ativo, setAtivo] = useState(true);
  const [editando, setEditando] = useState(null);

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    try {
      const r = await api.get("/categorias");
      setCategorias(asLista(r.data));
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  function asLista(d) {
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.content)) return d.content;
    return [];
  }

  function limpar() {
    setNome("");
    setDescricao("");
    setTemTamanho(false);
    setAtivo(true);
    setEditando(null);
    setErro("");
  }

  function editar(c) {
    setEditando(c);
    setNome(c.nome || "");
    setDescricao(c.descricao || "");
    setTemTamanho(c.temTamanho === true);
    setAtivo(c.ativo !== false);
    setErro("");
    setAviso("");
  }

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setAviso("");

    if (!nome) {
      setErro("Informe o nome da categoria.");
      return;
    }

    setOcupado(true);
    const corpo = { nome, descricao, temTamanho, ativo };

    try {
      if (editando) {
        await api.put("/categorias/" + editando.id, corpo);
        setAviso("Categoria atualizada.");
      } else {
        await api.post("/categorias", corpo);
        setAviso("Categoria cadastrada.");
      }
      limpar();
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function excluir(c) {
    if (!window.confirm("Desativar a categoria " + c.nome + "?")) return;
    setErro("");
    try {
      await api.delete("/categorias/" + c.id);
      setAviso("Categoria desativada.");
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  const SUGESTOES = [
    { nome: "Pizzas Salgadas", temTamanho: true },
    { nome: "Pizzas Doces", temTamanho: true },
    { nome: "Porções", temTamanho: false },
    { nome: "Bebidas", temTamanho: false },
    { nome: "Sobremesas", temTamanho: false },
    { nome: "Combos", temTamanho: false },
  ];

  async function criarSugeridas() {
    setErro("");
    setAviso("");
    setOcupado(true);
    let criadas = 0;
    try {
      for (const s of SUGESTOES) {
        const existe = categorias.some(
          (c) => (c.nome || "").toLowerCase() === s.nome.toLowerCase(),
        );
        if (existe) continue;
        await api.post("/categorias", {
          nome: s.nome,
          descricao: "",
          temTamanho: s.temTamanho,
          ativo: true,
        });
        criadas++;
      }
      setAviso(
        criadas > 0
          ? criadas + " categoria(s) criada(s)."
          : "Todas as categorias sugeridas já existem.",
      );
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div>
      <h2 className="app-titulo">Categorias</h2>

      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      <form className="cartao" onSubmit={salvar}>
        <h3 className="cad-sub">
          {editando ? "Editar categoria" : "Nova categoria"}
        </h3>

        <div className="cad-linha">
          <div className="campo grande">
            <label>Nome</label>
            <input value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>

          <div className="campo">
            <label>Tem tamanho?</label>
            <select
              value={String(temTamanho)}
              onChange={(e) => setTemTamanho(e.target.value === "true")}
            >
              <option value="false">Não</option>
              <option value="true">Sim (pizza)</option>
            </select>
          </div>

          <div className="campo">
            <label>Ativa</label>
            <select
              value={String(ativo)}
              onChange={(e) => setAtivo(e.target.value === "true")}
            >
              <option value="true">Sim</option>
              <option value="false">Não</option>
            </select>
          </div>
        </div>

        <div className="campo">
          <label>Descrição (opcional)</label>
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
          />
        </div>

        <p className="cad-dica">
          Marque <strong>Tem tamanho</strong> nas categorias de pizza: só nelas
          o PDV vai pedir Broto, Média ou Grande.
        </p>

        <div className="rodape-form">
          <button className="botao" type="submit" disabled={ocupado}>
            {editando ? "Salvar alterações" : "Cadastrar categoria"}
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
          <button
            className="botao botao-claro"
            type="button"
            onClick={criarSugeridas}
            disabled={ocupado}
          >
            Criar categorias sugeridas
          </button>
        </div>
      </form>

      <div className="cartao">
        <table className="tabela">
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Descrição</th>
              <th>Tem tamanho</th>
              <th>Ativa</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {categorias.length === 0 && (
              <tr>
                <td colSpan="5" className="vazio">
                  Nenhuma categoria cadastrada.
                </td>
              </tr>
            )}
            {categorias.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong>{c.nome}</strong>
                </td>
                <td>{c.descricao || "—"}</td>
                <td>{c.temTamanho === true ? "Sim" : "—"}</td>
                <td>
                  <span className="cad-etiqueta">
                    {c.ativo === false ? "NÃO" : "SIM"}
                  </span>
                </td>
                <td>
                  <div className="cad-acoes">
                    <button
                      className="botao botao-claro"
                      onClick={() => editar(c)}
                    >
                      Editar
                    </button>
                    <button
                      className="botao botao-perigo"
                      onClick={() => excluir(c)}
                    >
                      Desativar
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
