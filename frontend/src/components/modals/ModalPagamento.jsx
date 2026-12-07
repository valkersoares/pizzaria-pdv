import { useEffect, useRef, useState } from "react";

import {
  Banknote,
  CreditCard,
  QrCode,
  Ticket,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Wallet,
  ShieldCheck,
} from "lucide-react";

import { createPortal } from "react-dom";

import { FORMAS_PAGAMENTO, mensagemErro } from "../../services/api";

import "../../styles/modal-pagamento.css";

// ==================================================
// FORMAS DE PAGAMENTO
// ==================================================

const ICONES = {
  DINHEIRO: Banknote,
  PIX: QrCode,
  DEBITO: CreditCard,
  CREDITO: CreditCard,
  VOUCHER: Ticket,
};

// ==================================================
// FUNCOES FINANCEIRAS
// ==================================================

function dinheiro(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function centavos(valor) {
  const texto = String(valor ?? "")
    .trim()
    .replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    return null;
  }

  const [inteiro, decimal = ""] = texto.split(".");

  const resultado = Number(inteiro) * 100 + Number(decimal.padEnd(2, "0"));

  if (
    !Number.isSafeInteger(resultado) ||
    resultado < 0 ||
    resultado > 9999999999
  ) {
    return null;
  }

  return resultado;
}

// ==================================================
// MODAL DE PAGAMENTO
// ==================================================

export default function ModalPagamento({
  total = 0,
  totalPagoAnterior = 0,
  saldoPendente = null,
  permitirParcial = false,
  pedidoId = null,
  modalidade = "BALCAO",
  ocupado = false,
  erro = "",
  aoFechar,
  aoConfirmar,
}) {
  const [modo, setModo] = useState("SIMPLES");
  const [forma, setForma] = useState("PIX");
  const [recebido, setRecebido] = useState("");
  const [valorParcial, setValorParcial] = useState("");
  const [pagamentos, setPagamentos] = useState([]);
  const [erroLocal, setErroLocal] = useState("");
  const [processando, setProcessando] = useState(false);

  const bloqueio = useRef(false);
  const dialogoRef = useRef(null);
  const proximoId = useRef(1);

  const bloqueado = ocupado || processando;

  const parcialHabilitado = permitirParcial === true && modalidade === "MESA";

  // ==================================================
  // RESUMO FINANCEIRO
  // ==================================================

  const totalComandaCentavos = centavos(total);

  const pagoAnteriorCentavos = centavos(totalPagoAnterior);

  const totalCentavos = centavos(
    saldoPendente === null ? total : saldoPendente,
  );

  const totalValido =
    totalComandaCentavos !== null &&
    pagoAnteriorCentavos !== null &&
    totalCentavos !== null &&
    totalCentavos > 0 &&
    pagoAnteriorCentavos + totalCentavos === totalComandaCentavos;

  const totalPago = pagamentos.reduce(
    (soma, pagamento) => soma + pagamento.valor,
    0,
  );

  const restante = Math.max(0, (totalCentavos ?? 0) - totalPago);

  const valorAtual =
    modo === "SIMPLES" ? totalCentavos : centavos(valorParcial);

  const recebidoCentavos = centavos(recebido);

  const trocoAtual =
    forma === "DINHEIRO" && recebidoCentavos !== null && valorAtual !== null
      ? Math.max(0, recebidoCentavos - valorAtual)
      : 0;

  const trocoAcumulado = pagamentos.reduce(
    (soma, pagamento) => soma + pagamento.recebido - pagamento.valor,
    0,
  );

  const podeAdicionar =
    totalValido &&
    valorAtual !== null &&
    valorAtual > 0 &&
    valorAtual <= restante &&
    (forma !== "DINHEIRO" ||
      (recebidoCentavos !== null && recebidoCentavos >= valorAtual));

  const podeConfirmar =
    totalValido &&
    !bloqueado &&
    (modo === "COMBINADO"
      ? pagamentos.length > 0 && totalPago === totalCentavos
      : forma !== "DINHEIRO" ||
        (recebidoCentavos !== null && recebidoCentavos >= totalCentavos));

  const podeRegistrarParcial =
    parcialHabilitado &&
    totalValido &&
    !bloqueado &&
    modo === "COMBINADO" &&
    pagamentos.length > 0 &&
    totalPago > 0 &&
    totalPago < totalCentavos;

  // ==================================================
  // CONTROLE DO MODAL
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
      if (evento.key === "Escape" && !bloqueado && !bloqueio.current) {
        aoFechar?.();
      }

      if (evento.key === "Tab") {
        const elementos = Array.from(
          dialogoRef.current?.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]',
          ) || [],
        );

        if (!elementos.length) {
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

    return () => document.removeEventListener("keydown", teclado);
  }, [bloqueado, aoFechar]);

  // ==================================================
  // COMPOSICAO DOS PAGAMENTOS
  // ==================================================

  function trocarModo(novoModo) {
    if (bloqueado || novoModo === modo) return;

    if (
      pagamentos.length > 0 &&
      !window.confirm("Descartar a composição de pagamentos atual?")
    ) {
      return;
    }

    setModo(novoModo);
    setPagamentos([]);
    setRecebido("");
    setValorParcial("");
    setErroLocal("");
  }

  function escolherForma(novaForma) {
    if (bloqueado) return;

    setForma(novaForma);
    setRecebido("");
    setErroLocal("");
  }

  function adicionarPagamento() {
    if (bloqueado || !podeAdicionar) return;

    const pagamento = {
      id: proximoId.current++,
      forma,
      valor: valorAtual,
      recebido: forma === "DINHEIRO" ? recebidoCentavos : valorAtual,
    };

    setPagamentos((lista) => [...lista, pagamento]);

    setValorParcial("");
    setRecebido("");
    setErroLocal("");
  }

  function removerPagamento(id) {
    if (bloqueado) return;

    setPagamentos((lista) => lista.filter((pagamento) => pagamento.id !== id));

    setErroLocal("");
  }

  // ==================================================
  // CONFIRMACAO FINANCEIRA
  // ==================================================

  async function confirmar(parcial = false) {
    if (bloqueio.current || bloqueado) return;

    if (parcial && !podeRegistrarParcial) return;

    if (!parcial && !podeConfirmar) return;

    if (typeof aoConfirmar !== "function") {
      setErroLocal("Pagamento ainda não integrado.");
      return;
    }

    bloqueio.current = true;

    setProcessando(true);
    setErroLocal("");

    try {
      const lista =
        modo === "SIMPLES"
          ? [
              {
                forma,
                valor: totalCentavos / 100,
                valorRecebido:
                  forma === "DINHEIRO"
                    ? recebidoCentavos / 100
                    : totalCentavos / 100,
              },
            ]
          : pagamentos.map((pagamento) => ({
              forma: pagamento.forma,
              valor: pagamento.valor / 100,
              valorRecebido: pagamento.recebido / 100,
            }));

      await aoConfirmar(lista, {
        parcial,
      });
    } catch (e) {
      setErroLocal(mensagemErro(e));
    } finally {
      bloqueio.current = false;
      setProcessando(false);
    }
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return createPortal(
    <div className="mp-fundo">
      <section
        ref={dialogoRef}
        tabIndex={-1}
        className="mp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mp-titulo"
      >
        <header className="mp-header">
          <div className="mp-header-identidade">
            <div className="mp-header-icone">
              <Wallet size={25} />
            </div>

            <div>
              <h2 id="mp-titulo">Receber pagamento</h2>

              <span>
                {modalidade === "MESA"
                  ? "Atendimento por mesa"
                  : modalidade === "DELIVERY"
                    ? "Delivery"
                    : "Atendimento balcão"}

                {pedidoId ? ` · Pedido #${pedidoId}` : ""}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="mp-fechar"
            disabled={bloqueado}
            onClick={aoFechar}
            aria-label="Fechar pagamento"
          >
            <X size={22} />
          </button>
        </header>

        <div className="mp-corpo">
          {/* RESUMO FINANCEIRO */}

          {parcialHabilitado && (
            <div className="mp-resumo">
              <div>
                <span>Total da comanda</span>

                <strong>{dinheiro((totalComandaCentavos ?? 0) / 100)}</strong>
              </div>

              <div>
                <span>Já recebido</span>

                <strong>{dinheiro((pagoAnteriorCentavos ?? 0) / 100)}</strong>
              </div>
            </div>
          )}

          <div className="mp-total">
            <span>
              {parcialHabilitado ? "SALDO A RECEBER" : "TOTAL A RECEBER"}
            </span>

            <strong>{dinheiro((totalCentavos ?? 0) / 100)}</strong>
          </div>

          {/* MODALIDADES DE PAGAMENTO */}

          <div className="mp-modos">
            <button
              type="button"
              disabled={bloqueado}
              className={modo === "SIMPLES" ? "ativo" : ""}
              onClick={() => trocarModo("SIMPLES")}
            >
              Pagamento simples
            </button>

            <button
              type="button"
              disabled={bloqueado}
              className={modo === "COMBINADO" ? "ativo" : ""}
              onClick={() => trocarModo("COMBINADO")}
            >
              {parcialHabilitado
                ? "Combinado / Parcial"
                : "Pagamento combinado"}
            </button>
          </div>

          <h3 className="mp-rotulo">Forma de pagamento</h3>

          <div className="mp-formas">
            {FORMAS_PAGAMENTO.map((item) => {
              const Icone = ICONES[item.valor];

              return (
                <button
                  type="button"
                  key={item.valor}
                  disabled={bloqueado}
                  aria-pressed={forma === item.valor}
                  className={
                    "mp-forma" + (forma === item.valor ? " ativa" : "")
                  }
                  onClick={() => escolherForma(item.valor)}
                >
                  <Icone size={25} />

                  <span>{item.nome}</span>
                </button>
              );
            })}
          </div>

          {/* VALOR DO PAGAMENTO */}

          {modo === "COMBINADO" && (
            <div className="mp-campo">
              <label htmlFor="mp-parcial">Valor deste pagamento</label>

              <div className="mp-input-linha">
                <input
                  id="mp-parcial"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  disabled={bloqueado}
                  value={valorParcial}
                  onChange={(e) => setValorParcial(e.target.value)}
                />

                <button
                  type="button"
                  disabled={bloqueado || restante <= 0}
                  className="mp-secundario"
                  onClick={() => setValorParcial((restante / 100).toFixed(2))}
                >
                  Restante
                </button>
              </div>
            </div>
          )}

          {/* PAGAMENTO EM DINHEIRO */}

          {forma === "DINHEIRO" && (
            <div className="mp-dinheiro">
              <div className="mp-campo">
                <label htmlFor="mp-recebido">Valor recebido</label>

                <div className="mp-input-linha">
                  <input
                    id="mp-recebido"
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    disabled={bloqueado}
                    value={recebido}
                    onChange={(e) => setRecebido(e.target.value)}
                  />

                  <button
                    type="button"
                    className="mp-secundario"
                    disabled={
                      bloqueado || valorAtual === null || valorAtual <= 0
                    }
                    onClick={() => setRecebido((valorAtual / 100).toFixed(2))}
                  >
                    Valor exato
                  </button>
                </div>
              </div>

              <div className="mp-troco">
                <span>Troco</span>

                <strong>{dinheiro(trocoAtual / 100)}</strong>
              </div>
            </div>
          )}

          {/* PAGAMENTOS COMBINADOS E PARCIAIS */}

          {modo === "COMBINADO" && (
            <>
              <button
                type="button"
                className="mp-adicionar"
                disabled={bloqueado || !podeAdicionar}
                onClick={adicionarPagamento}
              >
                <Plus size={18} />
                Adicionar pagamento
              </button>

              <div className="mp-lista">
                {pagamentos.length === 0 && (
                  <p className="mp-vazio">Nenhum pagamento adicionado.</p>
                )}

                {pagamentos.map((pagamento) => (
                  <div className="mp-item" key={pagamento.id}>
                    <div>
                      <strong>
                        {
                          FORMAS_PAGAMENTO.find(
                            (f) => f.valor === pagamento.forma,
                          )?.nome
                        }
                      </strong>

                      {pagamento.recebido > pagamento.valor && (
                        <small>
                          Troco:{" "}
                          {dinheiro(
                            (pagamento.recebido - pagamento.valor) / 100,
                          )}
                        </small>
                      )}
                    </div>

                    <strong>{dinheiro(pagamento.valor / 100)}</strong>

                    <button
                      type="button"
                      className="mp-remover"
                      disabled={bloqueado}
                      onClick={() => removerPagamento(pagamento.id)}
                      aria-label="Remover pagamento"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mp-resumo">
                <div>
                  <span>Total informado</span>

                  <strong>{dinheiro(totalPago / 100)}</strong>
                </div>

                <div>
                  <span>Saldo restante</span>

                  <strong>{dinheiro(restante / 100)}</strong>
                </div>

                <div>
                  <span>Troco total</span>

                  <strong>{dinheiro(trocoAcumulado / 100)}</strong>
                </div>
              </div>

              {parcialHabilitado && totalPago > 0 && restante > 0 && (
                <div className="mp-seguranca">
                  <ShieldCheck size={19} />

                  <span>
                    O recebimento parcial mantém a comanda aberta com o saldo
                    restante.
                  </span>
                </div>
              )}
            </>
          )}

          {/* VALIDACOES E MENSAGENS */}

          {!totalValido && (
            <div className="mp-erro" role="alert">
              Os valores financeiros do pedido estão inválidos ou
              inconsistentes.
            </div>
          )}

          {(erroLocal || erro) && (
            <div className="mp-erro" role="alert">
              {erroLocal || erro}
            </div>
          )}

          <div className="mp-seguranca">
            <ShieldCheck size={19} />

            <span>
              Confirme somente após verificar o recebimento dos valores.
            </span>
          </div>
        </div>

        {/* ACOES FINANCEIRAS */}

        <footer className="mp-footer">
          <button
            type="button"
            className="mp-voltar"
            disabled={bloqueado}
            onClick={aoFechar}
          >
            Voltar
          </button>

          {parcialHabilitado && modo === "COMBINADO" && (
            <button
              type="button"
              className="mp-secundario"
              disabled={!podeRegistrarParcial}
              onClick={() => confirmar(true)}
            >
              Registrar parcial
            </button>
          )}

          <button
            type="button"
            className="mp-confirmar"
            disabled={!podeConfirmar}
            onClick={() => confirmar(false)}
          >
            <CheckCircle2 size={21} />

            {bloqueado
              ? "Processando pagamento..."
              : parcialHabilitado
                ? "Quitar comanda"
                : "Confirmar pagamento"}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
