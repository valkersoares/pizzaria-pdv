import { useEffect, useState } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/impressora.css";

export default function Impressora() {
  const [config, setConfig] = useState({
    modo: "ARQUIVO",
    nome: "",
    ip: "",
    porta: 9100,
  });
  const [disponiveis, setDisponiveis] = useState([]);

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    carregarTudo();
  }, []);

  async function carregarTudo() {
    try {
      const [c, d] = await Promise.all([
        api.get("/impressora/config"),
        api.get("/impressora/disponiveis"),
      ]);
      setConfig({
        modo: (c.data.modo || "ARQUIVO").toUpperCase(),
        nome: c.data.nome || "",
        ip: c.data.ip || "",
        porta: c.data.porta || 9100,
      });
      setDisponiveis(
        Array.isArray(d.data.impressoras) ? d.data.impressoras : [],
      );
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setAviso("");
    setOcupado(true);
    try {
      await api.post("/impressora/config", config);
      setAviso("Configuração salva.");
      await carregarTudo();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function testar() {
    setErro("");
    setAviso("");
    setOcupado(true);
    try {
      const r = await api.get("/impressora/teste");
      setAviso(r.data.resultado || "Teste enviado.");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function recarregar() {
    setErro("");
    try {
      const d = await api.get("/impressora/disponiveis");
      setDisponiveis(
        Array.isArray(d.data.impressoras) ? d.data.impressoras : [],
      );
      setAviso("Lista atualizada.");
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  const classeSelo =
    config.modo === "USB" ? "usb" : config.modo === "REDE" ? "rede" : "arquivo";

  return (
    <div>
      <h2 className="app-titulo">Impressora</h2>

      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      <form className="imp-cartao" onSubmit={salvar}>
        <span className={"imp-selo " + classeSelo}>
          MODO ATUAL: {config.modo}
        </span>
        <h3 className="imp-titulo">Como imprimir</h3>

        <div className="imp-linha">
          <div className="campo grande">
            <label>Modo de impressão</label>
            <select
              value={config.modo}
              onChange={(e) => setConfig({ ...config, modo: e.target.value })}
            >
              <option value="USB">USB — impressora instalada no Windows</option>
              <option value="REDE">REDE — impressora de rede (por IP)</option>
              <option value="ARQUIVO">ARQUIVO — salvar o cupom em .txt</option>
            </select>
          </div>
        </div>

        {config.modo === "USB" && (
          <div className="imp-linha">
            <div className="campo grande">
              <label>Impressora</label>
              <select
                value={config.nome}
                onChange={(e) => setConfig({ ...config, nome: e.target.value })}
              >
                <option value="">— escolha uma impressora —</option>
                {disponiveis.map((nome) => (
                  <option key={nome} value={nome}>
                    {nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="campo">
              <label>&nbsp;</label>
              <button
                type="button"
                className="botao botao-claro"
                onClick={recarregar}
              >
                Recarregar lista
              </button>
            </div>
          </div>
        )}

        {config.modo === "REDE" && (
          <div className="imp-linha">
            <div className="campo">
              <label>IP da impressora</label>
              <input
                value={config.ip}
                onChange={(e) => setConfig({ ...config, ip: e.target.value })}
                placeholder="192.168.0.50"
              />
            </div>
            <div className="campo">
              <label>Porta</label>
              <input
                type="number"
                value={config.porta}
                onChange={(e) =>
                  setConfig({ ...config, porta: Number(e.target.value) })
                }
              />
            </div>
          </div>
        )}

        <div className="imp-rodape">
          <button className="botao" type="submit" disabled={ocupado}>
            Salvar
          </button>
          <button
            type="button"
            className="botao botao-verde"
            onClick={testar}
            disabled={ocupado}
          >
            Imprimir teste
          </button>
        </div>

        <p className="imp-dica">
          O teste manda um cupom curto para a impressora escolhida. Se ela não
          estiver ligada, o cupom é gravado em arquivo e o caixa continua
          funcionando.
        </p>
      </form>

      <div className="imp-cartao">
        <h3 className="imp-titulo">Impressoras encontradas no Windows</h3>

        {disponiveis.length === 0 ? (
          <p className="vazio">
            Nenhuma impressora encontrada. Impressora desligada ou sem cabo não
            aparece nesta lista.
          </p>
        ) : (
          <div className="imp-lista">
            {disponiveis.map((nome) => (
              <div
                key={nome}
                className={
                  "imp-item" + (nome === config.nome ? " escolhida" : "")
                }
              >
                <span>{nome}</span>
                {nome === config.nome && (
                  <span className="imp-marca">ESCOLHIDA</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
