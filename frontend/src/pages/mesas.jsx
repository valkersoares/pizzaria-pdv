import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/cadastros.css";

const STATUS = ["LIVRE", "OCUPADA", "RESERVADA"];

function dinheiro(v) {
  const n = Number(v || 0);
  return "R$ " + n.toFixed(2).replace(".", ",");
}

export default function Mesas() {
  const [mesas, setMesas] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [numero, setNumero] = useState("");
  const [capacidade, setCapacidade] = useState("4");
  const [status, setStatus] = useState("LIVRE");
  const [editando, setEditando] = useState(null);

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    try {
      const [m, p] = await Promise.all([
        api.get("/mesas"),
        api.get("/pedidos", { params: { status: "ABERTO" } }),
      ]);
      setMesas(asLista(m.data));
      setPedidos(asLista(p.data));
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  function asLista(d) {
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.content)) return d.content;
    return [];
  }

  // Junta todos os pedidos abertos de cada mesa (pode haver mais de um)
  function consumoDaMesa(mesa) {
    return pedidos
      .filter((p) => Number(p.mesaId) === Number(mesa.id))
      .reduce((soma, p) => soma + Number(p.total || 0), 0);
  }

  function pedidosDaMesa(mesa) {
    return pedidos.filter((p) => Number(p.mesaId) === Number(mesa.id));
  }

  function limparFormulario() {
    setNumero("");
    setCapacidade("4");
    setStatus("LIVRE");
    setEditando(null);
    setErro("");
  }

  function editar(m) {
    setEditando(m);
    setNumero(String(m.numero || ""));
    setCapacidade(String(m.capacidade || "4"));
    setStatus(m.status || "LIVRE");
    setErro("");
    setAviso("");
  }

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setAviso("");

    if (!numero) {
      setErro("Informe o número da mesa.");
      return;
    }

    setOcupado(true);
    const corpo = {
      numero: Number(numero),
      capacidade: Number(capacidade),
      status,
    };

    try {
      if (editando) {
        await api.put("/mesas/" + editando.id, corpo);
        setAviso("Mesa " + numero + " atualizada.");
      } else {
        await api.post("/mesas", corpo);
        setAviso("Mesa " + numero + " cadastrada.");
      }
      limparFormulario();
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function mudarStatus(m, novo) {
    setErro("");
    try {
      await api.put("/mesas/" + m.id, {
        numero: m.numero,
        capacidade: m.capacidade,
        status: novo,
      });
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  async function excluir(m) {
    if (!window.confirm("Excluir a mesa " + m.numero + "?")) return;
    setErro("");
    try {
      await api.delete("/mesas/" + m.id);
      setAviso("Mesa " + m.numero + " excluída.");
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  return (
    <div>
      <h2 className="app-titulo">Mesas</h2>

      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      <form className="cartao" onSubmit={salvar}>
        <h3 className="cad-sub">
          {editando ? "Editar mesa " + editando.numero : "Nova mesa"}
        </h3>

        <div className="cad-linha">
          <div className="campo">
            <label>Número</label>
            <input
              type="number"
              min="1"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
            />
          </div>

          <div className="campo">
            <label>Capacidade</label>
            <input
              type="number"
              min="1"
              value={capacidade}
              onChange={(e) => setCapacidade(e.target.value)}
            />
          </div>

          <div className="campo">
            <label>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rodape-form">
          <button className="botao" type="submit" disabled={ocupado}>
            {editando ? "Salvar alterações" : "Cadastrar mesa"}
          </button>
          {editando && (
            <button
              className="botao botao-claro"
              type="button"
              onClick={limparFormulario}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="cartao">
        <table className="tabela">
          <thead>
            <tr>
              <th>Número</th>
              <th>Capacidade</th>
              <th>Consumo</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {mesas.length === 0 && (
              <tr>
                <td colSpan="5" className="vazio">
                  Nenhuma mesa cadastrada.
                </td>
              </tr>
            )}
            {mesas.map((m) => {
              const consumo = consumoDaMesa(m);
              const abertos = pedidosDaMesa(m).length;
              return (
                <tr key={m.id}>
                  <td>
                    <strong>{m.numero}</strong>
                  </td>
                  <td>{m.capacidade} lugares</td>
                  <td>
                    {consumo > 0 ? (
                      <span className="mesa-consumo">
                        {dinheiro(consumo)}
                        <small>
                          {" "}
                          {abertos} pedido{abertos > 1 ? "s" : ""} em aberto
                        </small>
                      </span>
                    ) : (
                      <span className="vazio-celula">—</span>
                    )}
                  </td>
                  <td>
                    <select
                      value={m.status}
                      onChange={(e) => mudarStatus(m, e.target.value)}
                      className={
                        "cad-status " +
                        (m.status === "OCUPADA" ? "ocupada" : "")
                      }
                    >
                      {STATUS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <div className="cad-acoes">
                      <button
                        className="botao botao-claro"
                        onClick={() => editar(m)}
                      >
                        Editar
                      </button>
                      <button
                        className="botao botao-perigo"
                        onClick={() => excluir(m)}
                      >
                        Excluir
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
