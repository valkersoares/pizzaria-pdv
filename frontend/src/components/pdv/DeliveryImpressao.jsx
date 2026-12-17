import { useEffect, useRef, useState } from "react";
import { Printer, X, RefreshCw, FileText, AlertCircle } from "lucide-react";

import api, { mensagemErro, usuarioLogado } from "../../services/api";
import "../../styles/pdv-delivery-impressao.css";

const TIPOS_DOCUMENTO = {
  COMANDA_COZINHA: "Comanda da cozinha",
  COMPROVANTE_PEDIDO: "Comprovante do pedido",
  COMPROVANTE_PAGAMENTO: "Comprovante de pagamento",
  COMPROVANTE_PARCIAL: "Comprovante parcial",
  COMPROVANTE_ESTORNO: "Comprovante de estorno",
  VIA_ENTREGA: "Via de entrega",
  CANCELAMENTO_ITEM: "Cancelamento de item",
  CANCELAMENTO_PEDIDO: "Cancelamento do pedido",
  TRANSFERENCIA_MESA: "Transferência de mesa",
};

const STATUS_IMPRESSAO = {
  PENDENTE: "Aguardando impressão",
  PROCESSANDO: "Processando",
  ENVIADO: "Enviado ao destino",
  FALHA: "Falha de impressão",
  INCERTO: "Envio não confirmado",
  CANCELADO: "Impressão cancelada",
};

function formatarData(valor) {
  if (!valor) return "—";

  const data = new Date(valor);

  return Number.isNaN(data.getTime()) ? "—" : data.toLocaleString("pt-BR");
}

function documentoPreferencial(lista, tipo) {
  const modo = String(tipo || "").toUpperCase();

  const preferencias = {
    COZINHA: ["COMANDA_COZINHA"],
    ENTREGA: ["VIA_ENTREGA"],
    VIA_ENTREGA: ["VIA_ENTREGA"],
    PARCIAL: ["COMPROVANTE_PARCIAL"],
    QUITACAO: ["COMPROVANTE_PAGAMENTO"],
    PAGAMENTO: ["COMPROVANTE_PAGAMENTO", "COMPROVANTE_PARCIAL"],
    ESTORNO: ["COMPROVANTE_ESTORNO"],
    CUPOM: [
      "COMPROVANTE_PAGAMENTO",
      "COMPROVANTE_PEDIDO",
      "COMPROVANTE_PARCIAL",
    ],
  };

  const tipos = preferencias[modo] || preferencias.CUPOM;

  for (const documento of tipos) {
    const encontrado = lista.find(
      (item) =>
        item.tipoDocumento === documento &&
        !item.reimpressao &&
        item.status !== "CANCELADO",
    );

    if (encontrado) return encontrado;
  }

  return null;
}

export default function DeliveryImpressao({
  pedidoId,
  tipo,
  somenteConsulta = false,
  aoFechar,
}) {
  const dialogo = useRef(null);
  const imprimindo = useRef(false);
  const consultaEmCurso = useRef(false);
  const consultaAtual = useRef(null);

  const [documentos, setDocumentos] = useState([]);
  const [selecionadoId, setSelecionadoId] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState("");
  const [erroEnvio, setErroEnvio] = useState("");
  const [confirmacao, setConfirmacao] = useState(null);

  const documento = documentos.find(
    (item) => String(item.id) === String(selecionadoId),
  );

  const texto = documento?.conteudo || "";

  const titulo = `Documentos do pedido #${pedidoId}`;

  const copiaEmAberto = documentos.some(
    (item) =>
      String(item.impressaoOrigemId) === String(documento?.id) &&
      ["PENDENTE", "PROCESSANDO", "FALHA", "INCERTO"].includes(item.status),
  );
  const podeReimprimir =
    !somenteConsulta && !copiaEmAberto && !erro &&
    documento?.status === "ENVIADO" &&
    !enviando &&
    !carregando;
  const podeImprimirNavegador =
    podeReimprimir && !copiaEmAberto && !erroEnvio && Boolean(texto);

  useEffect(() => {
    const janela = dialogo.current;

    if (janela && !janela.open) {
      janela.showModal();
    }

    return () => {
      if (janela?.open) janela.close();
    };
  }, []);

  async function consultar({ silencioso = false, signal } = {}) {
    if (consultaEmCurso.current) return;

    consultaEmCurso.current = true;

    const controller = new AbortController();

    consultaAtual.current = controller;

    const cancelar = () => controller.abort();

    signal?.addEventListener("abort", cancelar, {
      once: true,
    });

    if (signal?.aborted) controller.abort();

    if (!silencioso) {
      setCarregando(true);
      setErro("");
    }

    try {
      const { data } = await api.get(`/impressora/fila/pedido/${pedidoId}`, {
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      const lista = Array.isArray(data)
        ? data
        : Array.isArray(data?.content)
          ? data.content
          : null;

      if (!lista) {
        throw new Error("Resposta inválida da fila de impressão.");
      }

      const empresa=usuarioLogado()?.empresaId;
      if(!empresa||lista.some(item=>!item?.id||Number(item.pedidoId)!==Number(pedidoId)||Number(item.empresaId)!==Number(empresa))){
        setDocumentos([]);
        setSelecionadoId(null);
        setConfirmacao(null);
        throw new Error("A fila retornou documentos incompatíveis com o pedido. Atualize a consulta.");
      }
      const ordenados = [...lista].sort((a, b) => Number(b.id) - Number(a.id));

      setDocumentos(ordenados);

      setSelecionadoId((anterior) => {
        if (
          anterior != null &&
          ordenados.some((item) => String(item.id) === String(anterior))
        ) {
          return anterior;
        }

        const preferencial = documentoPreferencial(ordenados, tipo);

        return preferencial?.id ?? null;
      });

      setErro("");
    } catch (e) {
      if (!controller.signal.aborted) {
        setErro(mensagemErro(e));
      }
    } finally {
      signal?.removeEventListener("abort", cancelar);

      if (consultaAtual.current === controller) {
        consultaAtual.current = null;
        consultaEmCurso.current = false;

        if (!controller.signal.aborted) {
          setCarregando(false);
        }
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    setDocumentos([]);
    setSelecionadoId(null);
    setResultado("");
    setErroEnvio("");
    setErro("");

    consultar({ signal: controller.signal });

    const intervalo = setInterval(() => {
      if (!imprimindo.current) {
        consultar({
          silencioso: true,
          signal: controller.signal,
        });
      }
    }, 3000);

    return () => {
      clearInterval(intervalo);
      controller.abort();
      consultaAtual.current?.abort();
      consultaAtual.current = null;
      consultaEmCurso.current = false;
    };
  }, [pedidoId, tipo]);

  async function reimprimir() {
    if (!podeReimprimir || !documento?.id || imprimindo.current) {
      return;
    }

    imprimindo.current = true;

    setEnviando(true);
    setErroEnvio("");
    setErro("");
    setResultado("");

    try {
      const { data } = await api.post(
        `/impressora/fila/${documento.id}/reimprimir`,
      );

      if (!data?.id)
        throw new Error("Resposta sem identificação da reimpressão.");
      setResultado(
        data?.id
          ? `Reimpressão #${data.id} adicionada à fila.`
          : "Reimpressão adicionada à fila.",
      );

      await consultar({ silencioso: true });
    } catch (e) {
      setErroEnvio(
        mensagemErro(e) +
          " Confira a fila e a saída na impressora antes de tentar novamente.",
      );
      await consultar({ silencioso: true });
    } finally {
      imprimindo.current = false;
      setEnviando(false);
    }
  }

  function imprimirNoNavegador() {
    if (!podeImprimirNavegador || imprimindo.current) {
      return;
    }

    setErro("");

    const aba = window.open("", "_blank", "width=520,height=720");

    if (!aba) {
      setErro("Permita a abertura de janelas para imprimir.");

      return;
    }

    aba.opener = null;

    const largura = Math.max(...texto.split("\n").map((linha) => linha.length));

    const bobina = largura <= 32 ? 58 : 80;

    const doc = aba.document;

    doc.title =
      `${TIPOS_DOCUMENTO[documento.tipoDocumento] || "Documento"}` +
      ` #${pedidoId}`;

    const css = doc.createElement("style");

    css.textContent = `
      @page {
        margin: 3mm;
      }

      body {
        margin: 0;
        background: white;
        color: black;
      }

      pre {
        width: ${bobina - 8}mm;
        max-width: 100%;
        margin: 0 auto;
        font-family: monospace;
        font-size: ${bobina === 58 ? 8 : 9}pt;
        line-height: 1.4;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
    `;

    doc.head.appendChild(css);

    const folha = doc.createElement("pre");

    folha.textContent = "VIA ADICIONAL - NAVEGADOR\n\n" + texto;

    doc.body.appendChild(folha);

    aba.focus();

    aba.setTimeout(() => {
      aba.print();
    }, 250);
  }

  function descricaoStatus(item) {
    if (!item) return "—";

    if (
      item.status === "ENVIADO" &&
      /\.txt$/i.test(item.impressoraDestino || "")
    ) {
      return "Arquivo gerado";
    }

    return STATUS_IMPRESSAO[item.status] || item.status;
  }

  function fechar() {
    if (confirmacao) {
      setConfirmacao(null);
      return;
    }
    if (!imprimindo.current) aoFechar?.();
  }

  return (
    <dialog
      className="dl-impressao"
      ref={dialogo}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
    >
      <header>
        <h2>
          <Printer size={18} />
          {titulo}
        </h2>

        <button
          type="button"
          aria-label="Fechar documentos"
          disabled={enviando}
          onClick={fechar}
        >
          <X size={18} />
        </button>
      </header>

      <div className="dl-impressao-ferramentas">
        <div className="dl-impressao-campo">
          <label htmlFor="dl-documento">Documento</label>

          <select
            id="dl-documento"
            value={selecionadoId ?? ""}
            disabled={carregando || enviando || Boolean(confirmacao)}
            onChange={(e) => {
              setSelecionadoId(e.target.value);
              setResultado("");
            }}
          >
            <option value="">Selecione um documento</option>

            {documentos.map((item) => (
              <option key={item.id} value={item.id}>
                #{item.id} —{" "}
                {TIPOS_DOCUMENTO[item.tipoDocumento] || item.tipoDocumento}
                {item.reimpressao ? " (Reimpressão)" : ""}
                {item.criadoEm ? " · "+formatarData(item.criadoEm) : ""}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          title="Atualizar documentos"
          aria-label="Atualizar documentos"
          disabled={carregando || enviando || Boolean(confirmacao)}
          onClick={() => consultar()}
        >
          <RefreshCw size={16} />
        </button>
      </div>

      {documento && (
        <div className="dl-impressao-informacoes">
          <div>
            <span>Situação</span>

            <strong
              className={
                "dl-impressao-status " +
                String(documento.status || "").toLowerCase()
              }
            >
              {descricaoStatus(documento)}
            </strong>
          </div>

          <div>
            <span>Setor</span>
            <strong>{documento.setor || "—"}</strong>
          </div>

          <div>
            <span>Vias</span>
            <strong>{documento.quantidadeVias ?? "—"}</strong>
          </div>

          <div>
            <span>Tentativas</span>
            <strong>{documento.tentativas ?? 0}</strong>
          </div>

          <div>
            <span>Registro</span>
            <strong>{formatarData(documento.criadoEm)}</strong>
          </div>
        </div>
      )}

      {erro && (
        <div className="dl-impressao-mensagem erro" role="alert">
          <AlertCircle size={15} />
          <span>{erro}</span>
        </div>
      )}

      {erroEnvio && (
        <div className="dl-impressao-mensagem erro" role="alert">
          <AlertCircle size={15} />
          <span>{erroEnvio}</span>
        </div>
      )}

      {copiaEmAberto && (
        <div className="dl-impressao-orientacao">
          Existe uma via em aberto. Consulte a fila antes de solicitar outra.
        </div>
      )}

      {resultado && (
        <div className="dl-impressao-mensagem sucesso" role="status">
          {resultado}
        </div>
      )}

      {documento?.ultimoErro && (
        <div className="dl-impressao-mensagem erro">
          <AlertCircle size={15} />

          <span>{documento.ultimoErro}</span>
        </div>
      )}

      <div className="dl-impressao-conteudo">
        {carregando ? (
          <p role="status">Consultando documentos…</p>
        ) : texto ? (
          <pre>{texto}</pre>
        ) : (
          <div className="dl-impressao-vazio">
            <FileText size={28} />

            <strong>
              {documentos.length
                ? "Selecione um documento"
                : "Nenhum documento registrado"}
            </strong>

            <p>
              {documentos.length
                ? "Escolha o documento para visualizar."
                : "Os documentos automáticos aparecerão aqui quando registrados pelo servidor."}
            </p>
          </div>
        )}
      </div>

      {documento?.status === "INCERTO" && (
        <div className="dl-impressao-orientacao">
          Confira a saída física do papel antes de solicitar recuperação na
          central de impressão.
        </div>
      )}

      {documento?.status === "FALHA" && (
        <div className="dl-impressao-orientacao">
          Acesse a central de impressão para recuperar este documento.
        </div>
      )}

      {documento?.status === "ENVIADO" && (
        <div className="dl-impressao-orientacao">
          O envio ao destino não confirma a saída física do papel.
        </div>
      )}

      {confirmacao && (
        <div role="alert" className="dl-impressao-orientacao">
          <strong>
            {confirmacao.acao === "fila"
              ? "Confirmar nova via"
              : "Imprimir ou salvar PDF"}
          </strong>
          <p>
            {confirmacao.acao === "fila"
              ? "Uma nova via será enviada ao destino configurado. No modo arquivo, será gerado outro arquivo."
              : "Uma via adicional será aberta na janela de impressão. Para salvar em PDF, selecione essa opção no navegador."}
          </p>
        </div>
      )}
      {confirmacao ? (
        <footer>
          <button type="button" onClick={() => setConfirmacao(null)}>
            Cancelar
          </button>
          <button
            type="button"
            className="dl-impressao-direta"
            disabled={
              String(documento?.id) !== confirmacao.id ||
              !(confirmacao.acao === "fila"
                ? podeReimprimir
                : podeImprimirNavegador)
            }
            onClick={() => {
              const acao = confirmacao.acao;
              setConfirmacao(null);
              if (acao === "fila") reimprimir();
              else imprimirNoNavegador();
            }}
          >
            Confirmar
          </button>
        </footer>
      ) : (
        <footer>
          <button type="button" disabled={enviando} onClick={fechar}>
            Fechar
          </button>

          {!somenteConsulta && (
            <>
              <button
                type="button"
                disabled={!podeImprimirNavegador}
                onClick={() =>
                  setConfirmacao({
                    acao: "navegador",
                    id: String(documento.id),
                  })
                }
              >
                <FileText size={15} />
                Imprimir / PDF
              </button>

              <button
                type="button"
                className="dl-impressao-direta"
                disabled={!podeReimprimir}
                onClick={() =>
                  setConfirmacao({ acao: "fila", id: String(documento.id) })
                }
              >
                <Printer size={16} />

                {enviando ? "Enviando…" : "Reimprimir"}
              </button>
            </>
          )}
        </footer>
      )}
    </dialog>
  );
}
