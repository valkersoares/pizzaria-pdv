import { useEffect, useRef, useState } from "react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  Bot,
  X,
  Send,
  Trash2,
  LoaderCircle,
  MessageCircle,
  Sparkles,
  RefreshCw,
} from "lucide-react";

import "../../styles/AssistenteIA.css";

// ==================================================
// PIZZARIA PDV PRO
// ASSISTENTE INTELIGENTE - RAG
// ==================================================

const MENSAGEM_INICIAL = {
  tipo: "assistente",
  texto:
    "Olá! Sou o assistente inteligente do PIZZARIA PDV PRO. Como posso ajudar você hoje?",
};

const SUGESTOES = [
  "Como abrir o caixa?",
  "Quais formas de pagamento o sistema aceita?",
  "O que é sangria de caixa?",
  "Como funciona o atendimento por mesas?",
];

export default function AssistenteIA() {
  const [aberto, setAberto] = useState(false);
  const [online, setOnline] = useState(null);
  const [modelo, setModelo] = useState("");
  const [pergunta, setPergunta] = useState("");
  const [carregando, setCarregando] = useState(false);

  const [mensagens, setMensagens] = useState([MENSAGEM_INICIAL]);

  const finalConversa = useRef(null);
  const campoPergunta = useRef(null);
  const enviando = useRef(false);

  // ==================================================
  // STATUS DA INTELIGENCIA ARTIFICIAL
  // ==================================================

  async function verificarStatus() {
    setOnline(null);

    try {
      const resposta = await fetch("/api/ia/status", {
        signal: AbortSignal.timeout(10000),
      });

      if (!resposta.ok) {
        throw new Error("Serviço indisponível");
      }

      const dados = await resposta.json();

      setOnline(dados.online === true);
      setModelo(dados.modelo || "");
    } catch {
      setOnline(false);
      setModelo("");
    }
  }

  useEffect(() => {
    if (aberto) {
      verificarStatus();
    }
  }, [aberto]);

  // ==================================================
  // ROLAGEM AUTOMATICA
  // ==================================================

  useEffect(() => {
    if (aberto) {
      finalConversa.current?.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [mensagens, carregando, aberto]);

  // ==================================================
  // ENVIO DE PERGUNTAS
  // ==================================================

  async function enviarPergunta(texto = pergunta) {
    const mensagem = texto.trim();

    if (!mensagem || enviando.current || online !== true) {
      return;
    }

    enviando.current = true;

    setPergunta("");
    setCarregando(true);

    setMensagens((anteriores) => [
      ...anteriores,
      {
        tipo: "usuario",
        texto: mensagem,
      },
    ]);

    try {
      const resposta = await fetch("/api/ia/perguntar", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          pergunta: mensagem,
        }),

        signal: AbortSignal.timeout(60000),
      });

      if (!resposta.ok) {
        throw new Error(`Erro HTTP ${resposta.status}`);
      }

      const dados = await resposta.json();

      if (typeof dados.resposta !== "string" || !dados.resposta.trim()) {
        throw new Error("Resposta inválida");
      }

      setMensagens((anteriores) => [
        ...anteriores,
        {
          tipo: "assistente",
          texto: dados.resposta,
        },
      ]);

      setOnline(true);

      if (dados.modelo) {
        setModelo(dados.modelo);
      }
    } catch {
      setMensagens((anteriores) => [
        ...anteriores,
        {
          tipo: "erro",
          texto:
            "Não foi possível obter uma resposta. Verifique a disponibilidade do serviço de inteligência artificial e tente novamente.",
        },
      ]);
    } finally {
      enviando.current = false;

      setCarregando(false);

      campoPergunta.current?.focus();
    }
  }

  // ==================================================
  // LIMPEZA DA CONVERSA
  // ==================================================

  function limparConversa() {
    if (enviando.current) {
      return;
    }

    setMensagens([MENSAGEM_INICIAL]);
    setPergunta("");
  }

  function enviarFormulario(evento) {
    evento.preventDefault();
    enviarPergunta();
  }

  // ==================================================
  // INTERFACE DO ASSISTENTE
  // ==================================================

  return (
    <div className="assistente-ia">
      {/* BOTAO FLUTUANTE */}

      {!aberto && (
        <button
          type="button"
          className="ia-botao-flutuante"
          onClick={() => setAberto(true)}
          title="Assistente inteligente"
          aria-label="Abrir assistente inteligente"
        >
          <Bot size={27} />

          <span className="ia-botao-indicador" />
        </button>
      )}

      {/* JANELA PRINCIPAL */}

      {aberto && (
        <section className="ia-janela" aria-label="Assistente inteligente">
          {/* CABECALHO */}

          <header className="ia-cabecalho">
            <div className="ia-identidade">
              <div className="ia-avatar-principal">
                <Bot size={25} />
              </div>

              <div className="ia-identidade-texto">
                <h3>Assistente inteligente</h3>

                <div className="ia-status">
                  <span
                    className={`ia-status-ponto ${
                      online === true
                        ? "online"
                        : online === false
                          ? "offline"
                          : "verificando"
                    }`}
                  />

                  <span>
                    {online === true
                      ? "Disponível"
                      : online === false
                        ? "Indisponível"
                        : "Verificando conexão..."}
                  </span>
                </div>
              </div>
            </div>

            {/* ACOES DO CABECALHO */}

            <div className="ia-acoes-cabecalho">
              <button
                type="button"
                onClick={verificarStatus}
                title="Verificar conexão"
                aria-label="Verificar conexão"
              >
                <RefreshCw size={17} />
              </button>

              <button
                type="button"
                onClick={limparConversa}
                disabled={carregando}
                title="Limpar conversa"
                aria-label="Limpar conversa"
              >
                <Trash2 size={17} />
              </button>

              <button
                type="button"
                onClick={() => setAberto(false)}
                title="Fechar assistente"
                aria-label="Fechar assistente"
              >
                <X size={21} />
              </button>
            </div>
          </header>

          {/* IDENTIFICACAO */}

          <div className="ia-identificacao">
            <Sparkles size={14} />

            <span>PIZZARIA PDV PRO — Inteligência Artificial</span>
          </div>

          {/* AREA DE CONVERSA */}

          <div className="ia-conversa" role="log" aria-live="polite">
            {mensagens.map((mensagem, indice) => (
              <div key={indice} className={`ia-mensagem ia-${mensagem.tipo}`}>
                {mensagem.tipo !== "usuario" && (
                  <div className="ia-avatar-mensagem">
                    <Bot size={18} />
                  </div>
                )}

                <div className="ia-balao">
                  <span className="ia-autor">
                    {mensagem.tipo === "usuario" ? "Você" : "Assistente IA"}
                  </span>

                  {/* FORMATACAO MARKDOWN */}

                  <div className="ia-markdown">
                    {mensagem.tipo === "assistente" ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        skipHtml
                        disallowedElements={["img", "a"]}
                        unwrapDisallowed
                      >
                        {mensagem.texto}
                      </ReactMarkdown>
                    ) : (
                      <p>{mensagem.texto}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* PERGUNTAS SUGERIDAS */}

            {mensagens.length === 1 && !carregando && (
              <div className="ia-sugestoes">
                <div className="ia-sugestoes-titulo">
                  <MessageCircle size={15} />
                  Perguntas sugeridas
                </div>

                {SUGESTOES.map((sugestao) => (
                  <button
                    key={sugestao}
                    type="button"
                    onClick={() => enviarPergunta(sugestao)}
                    disabled={online !== true}
                  >
                    {sugestao}
                  </button>
                ))}
              </div>
            )}

            {/* INDICADOR DE PROCESSAMENTO */}

            {carregando && (
              <div className="ia-carregando">
                <LoaderCircle size={18} className="ia-spinner" />

                <span>Consultando base de conhecimento...</span>
              </div>
            )}

            <div ref={finalConversa} />
          </div>

          {/* FORMULARIO DE ENVIO */}

          <form className="ia-formulario" onSubmit={enviarFormulario}>
            <div className="ia-campo-container">
              <input
                ref={campoPergunta}
                type="text"
                value={pergunta}
                onChange={(evento) => setPergunta(evento.target.value)}
                placeholder="Digite sua pergunta..."
                aria-label="Digite sua pergunta"
                maxLength={1000}
                autoComplete="off"
                disabled={carregando}
              />

              <button
                type="submit"
                className="ia-enviar"
                disabled={carregando || !pergunta.trim() || online !== true}
                title="Enviar pergunta"
                aria-label="Enviar pergunta"
              >
                {carregando ? (
                  <LoaderCircle size={19} className="ia-spinner" />
                ) : (
                  <Send size={19} />
                )}
              </button>
            </div>

            {/* RODAPE */}

            <div className="ia-rodape">
              <span>Assistente de suporte operacional</span>

              <span>{modelo || "RAG"}</span>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

// ==================================================
// FIM - ASSISTENTE INTELIGENTE
// ==================================================
