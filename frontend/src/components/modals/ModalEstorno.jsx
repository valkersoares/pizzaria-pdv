import { useEffect, useRef, useState } from "react";

import { createPortal } from "react-dom";

import {
  AlertTriangle,
  RotateCcw,
  ShieldAlert,
  ReceiptText,
  X,
  CheckCircle2,
  LockKeyhole,
  Package,
} from "lucide-react";

import {
  pagamentosApi,
  podeEstornar,
  mensagemErro,
  FORMAS_PAGAMENTO,
} from "../../services/api";

import "../../styles/modal-estorno.css";

// ==================================================
// FUNCOES AUXILIARES
// ==================================================

function dinheiro(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function centavos(valor) {
  if (valor === null || valor === undefined || typeof valor === "boolean") {
    return null;
  }

  const texto = String(valor).trim();

  if (!/^-?\d+(\.\d{1,2})?$/.test(texto)) {
    return null;
  }

  const resultado = Math.round(Number(texto) * 100);

  return Number.isSafeInteger(resultado) ? resultado : null;
}

function asLista(dados) {
  if (Array.isArray(dados)) {
    return dados;
  }

  if (Array.isArray(dados?.content)) {
    return dados.content;
  }

  throw new Error("Não foi possível identificar os pagamentos.");
}

function nomeForma(forma) {
  return FORMAS_PAGAMENTO.find((item) => item.valor === forma)?.nome || forma;
}

function nomeModalidade(tipo) {
  switch (tipo) {
    case "BALCAO":
      return "Balcão";

    case "MESA":
      return "Atendimento por mesa";

    case "DELIVERY":
      return "Delivery";

    default:
      return tipo || "Não informada";
  }
}

const MOTIVOS = [
  "Venda registrada incorretamente",
  "Desistência do cliente",
  "Pagamento registrado incorretamente",
  "Pedido duplicado",
  "Problema com o pedido",
  "Outros motivos",
];

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function ModalEstorno({
  pedido,
  caixaAberto = false,
  aoFechar,
  aoConfirmar,
}) {
  const [motivoSelecionado, setMotivoSelecionado] = useState("");

  const [observacao, setObservacao] = useState("");

  const [confirmado, setConfirmado] = useState(false);

  const [pagamentos, setPagamentos] = useState([]);

  const [carregando, setCarregando] = useState(true);

  const [processando, setProcessando] = useState(false);

  const [erro, setErro] = useState("");

  const [erroConsulta, setErroConsulta] = useState("");

  const [resultadoIncerto, setResultadoIncerto] = useState(false);

  const [concluido, setConcluido] = useState(false);

  const [versaoConsulta, setVersaoConsulta] = useState(0);

  const bloqueio = useRef(false);
  const dialogoRef = useRef(null);

  const pedidoId = pedido?.id;

  const autorizado = podeEstornar();

  const pedidoValido =
    Number.isSafeInteger(Number(pedidoId)) && Number(pedidoId) > 0;

  const pedidoFinalizado = pedido?.status === "FINALIZADO";

  const valoresValidos = pagamentos.every(
    (pagamento) => centavos(pagamento.valor) !== null,
  );

  const recebimentos = pagamentos.filter(
    (pagamento) => centavos(pagamento.valor) > 0,
  );

  const possuiEstorno = pagamentos.some(
    (pagamento) => centavos(pagamento.valor) < 0,
  );

  const totalRecebidoCentavos = recebimentos.reduce(
    (soma, pagamento) => soma + centavos(pagamento.valor),
    0,
  );

  const totalRecebido = totalRecebidoCentavos / 100;

  const valoresPorForma = recebimentos.reduce((resultado, pagamento) => {
    const forma = pagamento.forma;

    resultado[forma] = (resultado[forma] || 0) + centavos(pagamento.valor);

    return resultado;
  }, {});

  const possuiPagamentoExterno = recebimentos.some(
    (pagamento) => pagamento.forma !== "DINHEIRO",
  );

  const motivoFinal = [motivoSelecionado, observacao.trim()]
    .filter(Boolean)
    .join(" — ");

  const motivoValido =
    motivoSelecionado.trim().length > 0 &&
    motivoFinal.length <= 500 &&
    (motivoSelecionado !== "Outros motivos" || observacao.trim().length > 0);

  const podeConfirmar =
    autorizado &&
    caixaAberto === true &&
    pedidoValido &&
    pedidoFinalizado &&
    valoresValidos &&
    !possuiEstorno &&
    totalRecebidoCentavos > 0 &&
    motivoValido &&
    confirmado &&
    !carregando &&
    !processando &&
    !erroConsulta &&
    !resultadoIncerto &&
    !concluido;

  // ==================================================
  // CONSULTAR PAGAMENTOS REAIS DO PEDIDO
  // ==================================================

  useEffect(() => {
    let ativo = true;

    async function carregarPagamentos() {
      setCarregando(true);
      setErroConsulta("");
      setPagamentos([]);
      setConfirmado(false);

      if (!autorizado || !pedidoValido) {
        setCarregando(false);
        return;
      }

      try {
        const dados = await pagamentosApi.listar(pedidoId);

        if (ativo) {
          setPagamentos(asLista(dados));
        }
      } catch (e) {
        if (ativo) {
          setErroConsulta(mensagemErro(e));
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarPagamentos();

    return () => {
      ativo = false;
    };
  }, [pedidoId, autorizado, pedidoValido, versaoConsulta]);

  // ==================================================
  // ACESSIBILIDADE
  // ==================================================

  useEffect(() => {
    const elementoAnterior = document.activeElement;

    const overflowAnterior = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    dialogoRef.current?.focus();

    return () => {
      document.body.style.overflow = overflowAnterior;

      elementoAnterior?.focus?.();
    };
  }, []);

  useEffect(() => {
    function teclado(evento) {
      if (evento.key === "Escape" && !processando && !bloqueio.current) {
        aoFechar?.();
      }

      if (evento.key === "Tab") {
        const elementos = Array.from(
          dialogoRef.current?.querySelectorAll(
            "button:not([disabled]), " +
              "input:not([disabled]), " +
              "select:not([disabled]), " +
              "textarea:not([disabled])",
          ) || [],
        );

        if (elementos.length === 0) {
          evento.preventDefault();
          return;
        }

        const primeiro = elementos[0];

        const ultimo = elementos[elementos.length - 1];

        if (
          evento.shiftKey &&
          (document.activeElement === primeiro ||
            document.activeElement === dialogoRef.current)
        ) {
          evento.preventDefault();
          ultimo.focus();
        } else if (!evento.shiftKey && document.activeElement === ultimo) {
          evento.preventDefault();
          primeiro.focus();
        }
      }
    }

    document.addEventListener("keydown", teclado);

    return () => {
      document.removeEventListener("keydown", teclado);
    };
  }, [processando, aoFechar]);

  // ==================================================
  // CONFIRMAR ESTORNO
  // ==================================================

  async function confirmarEstorno() {
    if (!podeConfirmar || bloqueio.current) {
      return;
    }

    if (typeof aoConfirmar !== "function") {
      setErro("O modal ainda não está integrado ao PDV.");

      return;
    }

    bloqueio.current = true;

    setProcessando(true);
    setErro("");

    try {
      await aoConfirmar(pedidoId, motivoFinal, totalRecebido);

      setConcluido(true);
    } catch (e) {
      const status = e?.response?.status;

      if (!status || status >= 500 || status === 409) {
        setResultadoIncerto(true);

        setErro(
          "Não foi possível confirmar o resultado " +
            "do estorno. Feche esta janela e atualize " +
            "os dados do pedido antes de tentar novamente.",
        );
      } else {
        setErro(mensagemErro(e));
      }
    } finally {
      bloqueio.current = false;
      setProcessando(false);
    }
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return createPortal(
    <div className="me-fundo">
      <section
        ref={dialogoRef}
        tabIndex={-1}
        className="me-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="me-titulo"
      >
        {/* CABECALHO */}

        <header className="me-header">
          <div className="me-identidade">
            <div className="me-header-icone">
              <RotateCcw size={25} />
            </div>

            <div>
              <h2 id="me-titulo">Estornar venda</h2>

              <span>Operação financeira restrita</span>
            </div>
          </div>

          <button
            type="button"
            className="me-fechar"
            disabled={processando}
            onClick={aoFechar}
            aria-label="Fechar estorno"
          >
            <X size={22} />
          </button>
        </header>

        {/* CORPO */}

        <div className="me-corpo">
          <div className="me-alerta">
            <AlertTriangle size={23} />

            <div>
              <strong>Atenção: operação irreversível pela interface</strong>

              <p>
                O estorno integral cancela a venda e registra a movimentação
                financeira correspondente.
              </p>
            </div>
          </div>

          {/* DADOS DO PEDIDO */}

          <div className="me-pedido">
            <div className="me-secao-titulo">
              <ReceiptText size={19} />
              <h3>Dados da venda</h3>
            </div>

            <div className="me-pedido-grid">
              <div>
                <span>Pedido</span>
                <strong>#{pedidoId || "—"}</strong>
              </div>

              <div>
                <span>Cliente</span>
                <strong>{pedido?.clienteNome || "Consumidor final"}</strong>
              </div>

              <div>
                <span>Modalidade</span>
                <strong>{nomeModalidade(pedido?.tipo)}</strong>
              </div>

              <div>
                <span>Status</span>
                <strong>{pedido?.status || "—"}</strong>
              </div>
            </div>
          </div>

          {/* VALOR DO ESTORNO */}

          <div className="me-total">
            <span>VALOR TOTAL DO ESTORNO</span>

            <strong>
              {carregando || erroConsulta ? "—" : dinheiro(totalRecebido)}
            </strong>

            <small>Estorno integral dos recebimentos</small>
          </div>

          {/* FORMAS DE PAGAMENTO */}

          <div className="me-pagamentos">
            <h3>Recebimentos originais</h3>

            {carregando && (
              <p className="me-vazio">Consultando pagamentos...</p>
            )}

            {!carregando && !erroConsulta && recebimentos.length === 0 && (
              <p className="me-vazio">Nenhum recebimento encontrado.</p>
            )}

            {!carregando &&
              Object.entries(valoresPorForma).map(([forma, valor]) => (
                <div className="me-pagamento-item" key={forma}>
                  <span>{nomeForma(forma)}</span>

                  <strong>{dinheiro(valor / 100)}</strong>
                </div>
              ))}
          </div>

          {/* VALIDACOES */}

          {!autorizado && (
            <div className="me-erro" role="alert">
              <LockKeyhole size={18} />

              <span>
                Somente administradores e gerentes podem estornar vendas.
              </span>
            </div>
          )}

          {!caixaAberto && (
            <div className="me-erro" role="alert">
              <LockKeyhole size={18} />

              <span>O caixa precisa estar aberto para realizar o estorno.</span>
            </div>
          )}

          {!pedidoFinalizado && (
            <div className="me-erro" role="alert">
              <span>Somente pedidos finalizados podem ser estornados.</span>
            </div>
          )}

          {possuiEstorno && (
            <div className="me-erro" role="alert">
              <span>Este pedido já possui registro de estorno.</span>
            </div>
          )}

          {!valoresValidos && (
            <div className="me-erro" role="alert">
              <span>Foram encontrados valores financeiros inválidos.</span>
            </div>
          )}

          {erroConsulta && (
            <div className="me-erro" role="alert">
              <span>{erroConsulta}</span>

              <button
                type="button"
                disabled={processando}
                onClick={() => setVersaoConsulta((valor) => valor + 1)}
              >
                Consultar novamente
              </button>
            </div>
          )}

          {/* MOTIVO */}

          <div className="me-campo">
            <label htmlFor="me-motivo">Motivo do estorno *</label>

            <select
              id="me-motivo"
              value={motivoSelecionado}
              disabled={
                processando || concluido || resultadoIncerto || !autorizado
              }
              onChange={(e) => {
                setMotivoSelecionado(e.target.value);

                setConfirmado(false);
                setErro("");
              }}
            >
              <option value="">Selecione o motivo</option>

              {MOTIVOS.map((motivo) => (
                <option key={motivo} value={motivo}>
                  {motivo}
                </option>
              ))}
            </select>
          </div>

          <div className="me-campo">
            <label htmlFor="me-observacao">
              {motivoSelecionado === "Outros motivos"
                ? "Descreva o motivo *"
                : "Observações complementares"}
            </label>

            <textarea
              id="me-observacao"
              rows={4}
              maxLength={500}
              placeholder="Descreva o ocorrido..."
              value={observacao}
              disabled={
                processando || concluido || resultadoIncerto || !autorizado
              }
              onChange={(e) => {
                setObservacao(e.target.value);
                setConfirmado(false);
                setErro("");
              }}
            />

            <small className="me-contador">
              {motivoFinal.length}/500 caracteres
            </small>

            {motivoFinal.length > 500 && (
              <small className="me-texto-erro">
                O motivo completo não pode ultrapassar 500 caracteres.
              </small>
            )}
          </div>

          {/* INFORMACOES OPERACIONAIS */}

          <div className="me-informacao">
            <Package size={20} />

            <div>
              <strong>Movimentação de estoque</strong>

              <p>
                O backend poderá devolver ao estoque os produtos baixados nesta
                venda. Produtos consumidos ou descartados exigem conferência e
                ajuste físico.
              </p>
            </div>
          </div>

          {possuiPagamentoExterno && (
            <div className="me-informacao">
              <ShieldAlert size={20} />

              <div>
                <strong>Devolução financeira externa</strong>

                <p>
                  O estorno no sistema não realiza automaticamente a devolução
                  por Pix, cartão ou voucher. Confira a devolução no respectivo
                  meio de pagamento.
                </p>
              </div>
            </div>
          )}

          {/* CONFIRMACAO */}

          <label className="me-confirmacao">
            <input
              type="checkbox"
              checked={confirmado}
              disabled={
                processando ||
                carregando ||
                concluido ||
                resultadoIncerto ||
                !autorizado
              }
              onChange={(e) => setConfirmado(e.target.checked)}
            />

            <span>
              Confirmo que conferi os recebimentos originais e autorizo o
              estorno integral desta venda.
            </span>
          </label>

          {erro && (
            <div className="me-erro" role="alert">
              {erro}
            </div>
          )}

          {concluido && (
            <div className="me-sucesso" role="status">
              <CheckCircle2 size={20} />
              Estorno registrado com sucesso.
            </div>
          )}
        </div>

        {/* RODAPE */}

        <footer className="me-footer">
          <button
            type="button"
            className="me-cancelar"
            disabled={processando}
            onClick={aoFechar}
          >
            {concluido ? "Fechar" : "Cancelar"}
          </button>

          <button
            type="button"
            className="me-confirmar"
            disabled={!podeConfirmar}
            onClick={confirmarEstorno}
          >
            <RotateCcw size={20} />

            {processando
              ? "Processando estorno..."
              : concluido
                ? "Estorno concluído"
                : "Confirmar estorno"}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
