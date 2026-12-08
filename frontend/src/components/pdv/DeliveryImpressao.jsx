import { useEffect, useRef, useState } from "react";
import { Printer, X } from "lucide-react";
import api, { mensagemErro } from "../../services/api";
import "../../styles/pdv-delivery-impressao.css";

export default function DeliveryImpressao({
  pedidoId,
  tipo,
  somenteConsulta = false,
  aoFechar,
}) {
  const dialogo = useRef(null);
  const imprimindo = useRef(false);
  const [tentativa, setTentativa] = useState(0);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cozinha = tipo === "COZINHA";
  const titulo = `${cozinha ? "Via da cozinha" : "Cupom do pedido"} #${pedidoId}`;
  const consulta = `/impressora/${cozinha ? "cozinha" : "cupom"}/${pedidoId}`;
  const envio = `/impressora/${cozinha ? "cozinha" : "imprimir"}/${pedidoId}`;

  useEffect(() => {
    const janela = dialogo.current;
    janela.showModal();
    return () => janela.close();
  }, []);

  useEffect(() => {
    const conexao = new AbortController();
    async function consultar() {
      try {
        const { data } = await api.get(consulta, {
          responseType: "text",
          signal: conexao.signal,
        });
        if (typeof data !== "string" || !data.trim()) {
          throw new Error("A prévia deste pedido está vazia.");
        }
        if (!conexao.signal.aborted) setTexto(data.trimEnd());
      } catch (e) {
        if (!conexao.signal.aborted) setErro(mensagemErro(e));
      }
    }
    consultar();
    return () => conexao.abort();
  }, [consulta, tentativa]);

  async function imprimirDireto() {
    if (!texto || somenteConsulta || imprimindo.current) return;
    imprimindo.current = true;
    setEnviando(true);
    setResultado("");
    setErro("");
    try {
      const { data } = await api.post(envio);
      if (!data?.resultado)
        throw new Error("A impressora não retornou o resultado.");
      setResultado(data.resultado);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      imprimindo.current = false;
      setEnviando(false);
    }
  }

  function imprimirNoNavegador() {
    if (!texto || somenteConsulta || imprimindo.current) return;
    setErro("");
    const aba = window.open("", "_blank", "width=520,height=700");
    if (!aba) {
      setErro("Permita a abertura de janelas para imprimir pelo navegador.");
      return;
    }
    aba.opener = null;
    const doc = aba.document;
    doc.title = titulo;
    const css = doc.createElement("style");
    css.textContent =
      "@page{margin:3mm}body{margin:0;color:#000;background:#fff}pre{font:10px monospace;white-space:pre-wrap;overflow-wrap:anywhere;width:max-content;max-width:min(72mm,100%);margin:0 auto}";
    doc.head.appendChild(css);
    const folha = doc.createElement("pre");
    folha.textContent = texto;
    doc.body.appendChild(folha);
    aba.focus();
    aba.print();
  }

  return (
    <dialog
      className="dl-impressao"
      ref={dialogo}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        if (!imprimindo.current) aoFechar();
      }}
    >
      <header>
        <h2>{titulo}</h2>
        <button
          type="button"
          aria-label="Fechar prévia"
          disabled={enviando}
          onClick={aoFechar}
        >
          <X size={17} />
        </button>
      </header>
      <div className="dl-impressao-conteudo">
        {texto ? (
          <pre>{texto}</pre>
        ) : (
          !erro && <p role="status">Carregando prévia…</p>
        )}
        {erro && <p role="alert">{erro}</p>}
        {!texto && erro && (
          <button
            type="button"
            onClick={() => {
              setErro("");
              setTentativa((atual) => atual + 1);
            }}
          >
            Tentar novamente
          </button>
        )}
        {resultado && (
          <p role="status" className="dl-impressao-resultado">
            {resultado}
          </p>
        )}
      </div>
      {!somenteConsulta && (
        <footer>
          <button
            type="button"
            disabled={!texto || enviando}
            onClick={imprimirNoNavegador}
          >
            Navegador / PDF
          </button>
          <button
            type="button"
            className="dl-impressao-direta"
            disabled={!texto || enviando}
            onClick={imprimirDireto}
          >
            <Printer size={16} /> {enviando ? "Enviando…" : "Impressão direta"}
          </button>
        </footer>
      )}
    </dialog>
  );
}
