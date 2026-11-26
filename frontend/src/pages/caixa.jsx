import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/caixa.css";

function dinheiro(v) {
  return (
    "R$ " +
    Number(v || 0)
      .toFixed(2)
      .replace(".", ",")
  );
}

function hora(v) {
  if (!v) return "—";
  return String(v).replace("T", " ").slice(11, 16);
}

const MOTIVOS_ESTORNO = [
  "Cliente desistiu",
  "Pedido errado",
  "Cobrança indevida",
  "Outro",
];

export default function Caixa() {
  const [turno, setTurno] = useState(null);
  const [resumo, setResumo] = useState(null);
  const [fechadas, setFechadas] = useState([]);
  const [movimentos, setMovimentos] = useState([]);

  const [valorAbertura, setValorAbertura] = useState("200");
  const [valorMov, setValorMov] = useState("");
  const [descricao, setDescricao] = useState("");
  const [valorInformado, setValorInformado] = useState("");
  const [conferencia, setConferencia] = useState(null);
  const [estornando, setEstornando] = useState(null);

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    carregarTudo();
  }, []);

  async function carregarTudo() {
    await carregarTurno();
    await carregarMovimento();
  }

  async function carregarTurno() {
    try {
      const r = await api.get("/caixa/turno");
      setTurno(r.data.turnoAberto ? r.data : null);
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  async function carregarMovimento() {
    try {
      const [dia, fech, mov] = await Promise.all([
        api.get("/resumo/dia"),
        api.get("/resumo/fechadas"),
        api.get("/caixa"),
      ]);
      setResumo(dia.data);
      setFechadas(Array.isArray(fech.data) ? fech.data : []);
      setMovimentos(Array.isArray(mov.data) ? mov.data : []);
    } catch (e) {
      // se o resumo falhar, a tela do caixa continua funcionando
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
        valor: Number(valorAbertura || 0),
        descricao: descricao || "Abertura de caixa",
      });
      setAviso("Caixa aberto com " + dinheiro(valorAbertura));
      setDescricao("");
      await carregarTudo();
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
      await carregarTudo();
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
        valorInformado: valorInformado ? Number(valorInformado) : null,
        descricao: descricao || "Fechamento de caixa",
      });
      setConferencia(r.data);
      setAviso("Turno fechado.");
      setValorInformado("");
      setDescricao("");
      await carregarTudo();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function estornar(motivo) {
    const alvo = estornando;
    if (!alvo) return;
    setEstornando(null);
    setErro("");
    setAviso("");
    setOcupado(true);
    try {
      const r = await api.post("/pagamentos/" + alvo.id + "/estornar", {
        motivo,
      });
      const nomes = r.data && r.data.itensDevolvidosAoEstoque;
      setAviso(
        "Venda nº " +
          alvo.id +
          " estornada." +
          (nomes && nomes.length > 0
            ? " Devolvido ao estoque: " + nomes.join(", ")
            : ""),
      );
      await carregarTudo();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  const dinheiroRecebido =
    resumo && resumo.porForma ? resumo.porForma.DINHEIRO : 0;
  const sangrias = movimentos
    .filter((m) => m.tipo === "SANGRIA")
    .reduce((s, m) => s + Number(m.valor || 0), 0);
  const suprimentos = movimentos
    .filter((m) => m.tipo === "SUPRIMENTO")
    .reduce((s, m) => s + Number(m.valor || 0), 0);
  const esperado =
    Number(turno ? turno.valorAbertura : 0) +
    Number(dinheiroRecebido || 0) +
    suprimentos -
    sangrias;

  return (
    <div>
      <h2 className="app-titulo">Caixa</h2>

      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      {/* ---------------- RESUMO DO DIA ---------------- */}
      {resumo && (
        <div className="cartao">
          <h3 className="cad-sub">Movimento de hoje</h3>
          <div className="cx-placar">
            <div className="cx-placar-item">
              <span>Vendido hoje</span>
              <strong>{dinheiro(resumo.totalVendido)}</strong>
            </div>
            <div className="cx-placar-item">
              <span>Vendas</span>
              <strong>{resumo.quantidadeVendas}</strong>
            </div>
            <div className="cx-placar-item">
              <span>Em aberto no salão</span>
              <strong>{dinheiro(resumo.totalEmAberto)}</strong>
            </div>
            <div className="cx-placar-item">
              <span>Mesas ocupadas</span>
              <strong>{resumo.mesasOcupadas}</strong>
            </div>
          </div>

          <table className="tabela">
            <tbody>
              <tr>
                <td>Salão</td>
                <td className="cad-dinheiro">{dinheiro(resumo.totalMesa)}</td>
              </tr>
              <tr>
                <td>Balcão</td>
                <td className="cad-dinheiro">{dinheiro(resumo.totalBalcao)}</td>
              </tr>
              <tr>
                <td>Delivery</td>
                <td className="cad-dinheiro">
                  {dinheiro(resumo.totalDelivery)}
                </td>
              </tr>
              <tr>
                <td>Dinheiro</td>
                <td className="cad-dinheiro">
                  {dinheiro(resumo.porForma ? resumo.porForma.DINHEIRO : 0)}
                </td>
              </tr>
              <tr>
                <td>PIX</td>
                <td className="cad-dinheiro">
                  {dinheiro(resumo.porForma ? resumo.porForma.PIX : 0)}
                </td>
              </tr>
              <tr>
                <td>Débito</td>
                <td className="cad-dinheiro">
                  {dinheiro(resumo.porForma ? resumo.porForma.DEBITO : 0)}
                </td>
              </tr>
              <tr>
                <td>Crédito</td>
                <td className="cad-dinheiro">
                  {dinheiro(resumo.porForma ? resumo.porForma.CREDITO : 0)}
                </td>
              </tr>
              <tr>
                <td>Voucher</td>
                <td className="cad-dinheiro">
                  {dinheiro(resumo.porForma ? resumo.porForma.VOUCHER : 0)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* ---------------- SITUACAO DO TURNO ---------------- */}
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

      {turno && (
        <>
          <div className="cartao">
            <h3 className="cad-sub">Gaveta agora</h3>
            <table className="tabela">
              <tbody>
                <tr>
                  <td>Abertura</td>
                  <td className="cad-dinheiro">
                    {dinheiro(turno.valorAbertura)}
                  </td>
                </tr>
                <tr>
                  <td>Vendas em dinheiro</td>
                  <td className="cad-dinheiro">{dinheiro(dinheiroRecebido)}</td>
                </tr>
                <tr>
                  <td>Suprimentos (+)</td>
                  <td className="cad-dinheiro">{dinheiro(suprimentos)}</td>
                </tr>
                <tr>
                  <td>Sangrias (−)</td>
                  <td className="cad-dinheiro">{dinheiro(sangrias)}</td>
                </tr>
                <tr>
                  <td>
                    <strong>Deveria ter na gaveta</strong>
                  </td>
                  <td>
                    <strong>{dinheiro(esperado)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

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
            {valorInformado && (
              <p
                className={
                  "cx-pequeno " +
                  (Number(valorInformado) === esperado
                    ? "cx-certo"
                    : "cx-errado")
                }
              >
                Diferença: {dinheiro(Number(valorInformado) - esperado)}
              </p>
            )}
            <div className="rodape-form">
              <button className="botao" type="submit" disabled={ocupado}>
                Fechar turno
              </button>
            </div>
          </form>
        </>
      )}

      {/* ---------------- CONFERENCIA ---------------- */}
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

      {/* ---------------- COMANDAS FECHADAS ---------------- */}
      <div className="cartao">
        <h3 className="cad-sub">Comandas fechadas hoje ({fechadas.length})</h3>
        <table className="tabela">
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Hora</th>
              <th>Origem</th>
              <th>Itens</th>
              <th>Pagamento</th>
              <th>Total</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {fechadas.length === 0 && (
              <tr>
                <td colSpan="7" className="vazio">
                  Nenhuma comanda fechada hoje.
                </td>
              </tr>
            )}
            {fechadas.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>nº {p.id}</strong>
                </td>
                <td>{hora(p.finalizadoEm || p.criadoEm)}</td>
                <td>
                  {p.tipo === "BALCAO"
                    ? "Balcão"
                    : p.tipo === "DELIVERY"
                      ? "Delivery"
                      : "Mesa " + (p.mesaId || "—")}
                </td>
                <td>{p.itens}</td>
                <td>{(p.formas || []).join(", ") || "—"}</td>
                <td className="cad-dinheiro">{dinheiro(p.total)}</td>
                <td>
                  <button
                    className="botao botao-perigo"
                    onClick={() => setEstornando(p)}
                    disabled={ocupado}
                  >
                    Estornar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ---------------- MODAL DE ESTORNO ---------------- */}
      {estornando && (
        <div className="cx-modal-fundo" onClick={() => setEstornando(null)}>
          <div className="cx-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Estornar venda nº {estornando.id}</h3>
            <p className="cx-pequeno">
              Total {dinheiro(estornando.total)} — a venda será cancelada, a
              mesa liberada e os itens voltam ao estoque.
            </p>
            <p className="cx-rotulo">Motivo do estorno</p>
            <div className="cx-modal-lista">
              {MOTIVOS_ESTORNO.map((m) => (
                <button
                  key={m}
                  className="botao botao-claro botao-largo"
                  onClick={() => estornar(m)}
                  disabled={ocupado}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              className="botao botao-claro botao-largo"
              onClick={() => setEstornando(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
