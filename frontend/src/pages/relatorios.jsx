import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/caixa.css";

const EMPRESA = 1;

function dinheiro(v) {
  return (
    "R$ " +
    Number(v || 0)
      .toFixed(2)
      .replace(".", ",")
  );
}

function hoje() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + mes + "-" + dia;
}

export default function Relatorios() {
  const [data, setData] = useState(hoje());
  const [resumo, setResumo] = useState(null);
  const [maisVendidos, setMaisVendidos] = useState([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    buscar();
  }, []);

  async function buscar(e) {
    if (e) e.preventDefault();
    setErro("");
    setCarregando(true);
    try {
      const [v, m] = await Promise.all([
        api.get("/relatorios/vendas", { params: { empresaId: EMPRESA, data } }),
        api.get("/relatorios/mais-vendidos", {
          params: { empresaId: EMPRESA, data },
        }),
      ]);
      setResumo(v.data);
      setMaisVendidos(Array.isArray(m.data) ? m.data : []);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setCarregando(false);
    }
  }

  const formas =
    resumo && resumo.porFormaPagamento
      ? Object.entries(resumo.porFormaPagamento)
      : [];

  return (
    <div>
      <h2 className="app-titulo">Relatórios</h2>

      {erro && <div className="aviso aviso-erro">{erro}</div>}

      <form className="cartao" onSubmit={buscar}>
        <div className="cad-linha">
          <div className="campo">
            <label>Data</label>
            <input
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </div>
        </div>
        <div className="rodape-form">
          <button className="botao" type="submit" disabled={carregando}>
            {carregando ? "Buscando..." : "Buscar"}
          </button>
        </div>
      </form>

      {resumo && (
        <>
          <div className="cartao">
            <h3 className="cad-sub">Faturamento de {resumo.data}</h3>

            <div className="rel-numeros">
              <div className="rel-numero">
                <span>Faturamento</span>
                <strong>{dinheiro(resumo.faturamento)}</strong>
              </div>
              <div className="rel-numero">
                <span>Vendas</span>
                <strong>{resumo.quantidadeVendas}</strong>
              </div>
              <div className="rel-numero">
                <span>Ticket médio</span>
                <strong>{dinheiro(resumo.ticketMedio)}</strong>
              </div>
              <div className="rel-numero">
                <span>Troco devolvido</span>
                <strong>{dinheiro(resumo.trocoTotal)}</strong>
              </div>
            </div>
          </div>

          <div className="cartao">
            <h3 className="cad-sub">Por forma de pagamento</h3>
            <table className="tabela">
              <thead>
                <tr>
                  <th>Forma</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {formas.length === 0 && (
                  <tr>
                    <td colSpan="2" className="vazio">
                      Nenhum pagamento nesta data.
                    </td>
                  </tr>
                )}
                {formas.map(([forma, valor]) => (
                  <tr key={forma}>
                    <td>{forma}</td>
                    <td className="cad-dinheiro">{dinheiro(valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="cartao">
            <h3 className="cad-sub">Movimentação de caixa</h3>
            <table className="tabela">
              <tbody>
                <tr>
                  <td>Sangrias (−)</td>
                  <td>{dinheiro(resumo.sangrias)}</td>
                </tr>
                <tr>
                  <td>Suprimentos (+)</td>
                  <td>{dinheiro(resumo.suprimentos)}</td>
                </tr>
                <tr>
                  <td>Movimentações registradas</td>
                  <td>{resumo.movimentacoesCaixa}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="cartao">
        <h3 className="cad-sub">Produtos mais vendidos</h3>
        <table className="tabela">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Quantidade</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {maisVendidos.length === 0 && (
              <tr>
                <td colSpan="3" className="vazio">
                  Ainda não há vendas registradas.
                </td>
              </tr>
            )}
            {maisVendidos.map((p) => (
              <tr key={p.produtoId}>
                <td>
                  <strong>{p.produtoNome || "Produto " + p.produtoId}</strong>
                </td>
                <td>{p.quantidadeVendida}</td>
                <td className="cad-dinheiro">{dinheiro(p.valorTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
