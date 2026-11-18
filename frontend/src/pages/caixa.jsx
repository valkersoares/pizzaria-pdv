import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/caixa.css";

const EMPRESA = 1;
const USUARIO = 1;

function dinheiro(v) {
  return (
    "R$ " +
    Number(v || 0)
      .toFixed(2)
      .replace(".", ",")
  );
}

export default function Caixa() {
  const [turno, setTurno] = useState(null);
  const [valorAbertura, setValorAbertura] = useState("200");
  const [valorMov, setValorMov] = useState("");
  const [descricao, setDescricao] = useState("");
  const [valorInformado, setValorInformado] = useState("");
  const [conferencia, setConferencia] = useState(null);

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    carregarTurno();
  }, []);

  async function carregarTurno() {
    try {
      const r = await api.get("/caixa/turno", {
        params: { empresaId: EMPRESA },
      });
      setTurno(r.data.turnoAberto ? r.data : null);
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  async function abrir(e) {
    e.preventDefault();
    setErro("");
    setAviso("");
    setConferencia(null);
    setOcupado(true);
    try {
      await api.post("/caixa/abrir", {
        empresaId: EMPRESA,
        usuarioId: USUARIO,
        valor: Number(valorAbertura || 0),
        descricao: descricao || "Abertura de caixa",
      });
      setAviso("Caixa aberto com " + dinheiro(valorAbertura));
      setDescricao("");
      await carregarTurno();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function lancar(tipo) {
    setErro("");
    setAviso("");
    if (!valorMov || Number(valorMov) <= 0) {
      setErro("Informe um valor maior que zero.");
      return;
    }
    setOcupado(true);
    try {
      await api.post("/caixa/" + tipo, {
        empresaId: EMPRESA,
        usuarioId: USUARIO,
        valor: Number(valorMov),
        descricao:
          descricao ||
          (tipo === "sangria" ? "Sangria (retirada)" : "Suprimento (reforço)"),
      });
      setAviso(
        (tipo === "sangria" ? "Sangria" : "Suprimento") +
          " de " +
          dinheiro(valorMov) +
          " registrado.",
      );
      setValorMov("");
      setDescricao("");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function fechar(e) {
    e.preventDefault();
    setErro("");
    setAviso("");
    if (!window.confirm("Fechar o turno agora?")) return;
    setOcupado(true);
    try {
      const r = await api.post("/caixa/fechar", {
        empresaId: EMPRESA,
        usuarioId: USUARIO,
        valorInformado: valorInformado ? Number(valorInformado) : null,
        descricao: descricao || "Fechamento de caixa",
      });
      setConferencia(r.data);
      setAviso("Turno fechado.");
      setValorInformado("");
      setDescricao("");
      await carregarTurno();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div>
      <h2 className="app-titulo">Caixa</h2>

      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      {/* ---------- SITUACAO DO TURNO ---------- */}
      <div className="cartao">
        <h3 className="cad-sub">Situação do turno</h3>
        {turno ? (
          <div className="cx-turno cx-aberto">
            <span className="cx-selo">TURNO ABERTO</span>
            <p>
              Aberto com <strong>{dinheiro(turno.valorAbertura)}</strong>
            </p>
            <p className="cx-pequeno">
              Início:{" "}
              {String(turno.inicio || "")
                .replace("T", " ")
                .slice(0, 19)}
            </p>
          </div>
        ) : (
          <div className="cx-turno cx-fechado">
            <span className="cx-selo">NENHUM TURNO ABERTO</span>
            <p className="cx-pequeno">
              Abra o caixa para começar o expediente.
            </p>
          </div>
        )}
      </div>

      {/* ---------- ABERTURA ---------- */}
      {!turno && (
        <form className="cartao" onSubmit={abrir}>
          <h3 className="cad-sub">Abrir caixa</h3>
          <div className="cad-linha">
            <div className="campo">
              <label>Valor inicial na gaveta (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={valorAbertura}
                onChange={(e) => setValorAbertura(e.target.value)}
              />
            </div>
            <div className="campo grande">
              <label>Observação (opcional)</label>
              <input
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
              />
            </div>
          </div>
          <div className="rodape-form">
            <button
              className="botao botao-verde"
              type="submit"
              disabled={ocupado}
            >
              Abrir caixa
            </button>
          </div>
        </form>
      )}

      {/* ---------- MOVIMENTACOES ---------- */}
      {turno && (
        <>
          <div className="cartao">
            <h3 className="cad-sub">Sangria e suprimento</h3>
            <div className="cad-linha">
              <div className="campo">
                <label>Valor (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={valorMov}
                  onChange={(e) => setValorMov(e.target.value)}
                />
              </div>
              <div className="campo grande">
                <label>Motivo</label>
                <input
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                />
              </div>
            </div>
            <div className="rodape-form">
              <button
                className="botao botao-perigo"
                onClick={() => lancar("sangria")}
                disabled={ocupado}
              >
                Sangria (retirar)
              </button>
              <button
                className="botao botao-azul"
                onClick={() => lancar("suprimento")}
                disabled={ocupado}
              >
                Suprimento (reforçar)
              </button>
            </div>
          </div>

          <form className="cartao" onSubmit={fechar}>
            <h3 className="cad-sub">Fechar caixa</h3>
            <div className="cad-linha">
              <div className="campo">
                <label>Quanto tem na gaveta? (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={valorInformado}
                  onChange={(e) => setValorInformado(e.target.value)}
                />
              </div>
            </div>
            <div className="rodape-form">
              <button className="botao" type="submit" disabled={ocupado}>
                Fechar turno
              </button>
            </div>
          </form>
        </>
      )}

      {/* ---------- CONFERENCIA ---------- */}
      {conferencia && (
        <div className="cartao">
          <h3 className="cad-sub">Conferência do turno</h3>

          <div
            className={
              "cx-resultado cx-" +
              String(conferencia.situacao || "").toLowerCase()
            }
          >
            <strong>{conferencia.situacao}</strong>
            <span>Diferença: {dinheiro(conferencia.diferenca)}</span>
          </div>

          <table className="tabela">
            <tbody>
              <tr>
                <td>Valor de abertura</td>
                <td className="cad-dinheiro">
                  {dinheiro(conferencia.valorAbertura)}
                </td>
              </tr>
              <tr>
                <td>Vendas do turno (todas as formas)</td>
                <td className="cad-dinheiro">
                  {dinheiro(conferencia.vendasTotal)}
                </td>
              </tr>
              <tr>
                <td>Vendas em dinheiro</td>
                <td className="cad-dinheiro">
                  {dinheiro(conferencia.vendasDinheiro)}
                </td>
              </tr>
              <tr>
                <td>Suprimentos (+)</td>
                <td className="cad-dinheiro">
                  {dinheiro(conferencia.suprimentos)}
                </td>
              </tr>
              <tr>
                <td>Sangrias (−)</td>
                <td className="cad-dinheiro">
                  {dinheiro(conferencia.sangrias)}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Esperado na gaveta</strong>
                </td>
                <td>
                  <strong>{dinheiro(conferencia.esperadoNaGaveta)}</strong>
                </td>
              </tr>
              <tr>
                <td>Valor informado</td>
                <td>{dinheiro(conferencia.valorInformado)}</td>
              </tr>
            </tbody>
          </table>

          <p className="cx-pequeno">
            Pagamentos contados no turno: {conferencia.quantidadePagamentos}
          </p>
        </div>
      )}
    </div>
  );
}
