import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const PERCENTUAIS_RAPIDOS = [5, 10, 15, 20, 50];

function dinheiro(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function centavos(valor) {
  return Math.round(Number(valor || 0) * 100);
}

function interpretarValor(valor) {
  const texto = String(valor).trim().replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    return null;
  }

  const numero = Number(texto);

  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}

export default function ModalDescontoPedido({
  subtotalBruto = 0,
  descontoItens = 0,
  subtotal = 0,
  taxaEntrega = 0,
  descontoAtual = 0,
  ocupado = false,
  aoFechar,
  aoConfirmar,
}) {
  const [tipo, setTipo] = useState("VALOR");

  const [entrada, setEntrada] = useState(
    Number(descontoAtual) > 0
      ? Number(descontoAtual).toFixed(2).replace(".", ",")
      : "",
  );

  const [erro, setErro] = useState("");
  const [processando, setProcessando] = useState(false);

  const entradaRef = useRef(null);
  const bloqueioRef = useRef(false);
  const modalRef = useRef(null);

  const bloqueado = ocupado || processando;

  const subtotalBrutoCentavos = Math.max(0, centavos(subtotalBruto));

  const descontoItensCentavos = Math.max(0, centavos(descontoItens));

  const subtotalCentavos = Math.max(0, centavos(subtotal));

  const taxaEntregaCentavos = Math.max(0, centavos(taxaEntrega));

  // O desconto geral incide sobre o subtotal líquido
  // dos produtos, sem descontar a taxa de entrega.

  const baseCentavos = subtotalCentavos;

  const valorInformado = interpretarValor(entrada);

  const descontoCalculadoCentavos =
    valorInformado === null
      ? 0
      : tipo === "PERCENTUAL"
        ? Math.round((baseCentavos * centavos(valorInformado)) / 10000)
        : centavos(valorInformado);

  const percentualInvalido =
    tipo === "PERCENTUAL" && valorInformado !== null && valorInformado > 100;

  const descontoExcedido = descontoCalculadoCentavos > baseCentavos;

  const valorValido =
    valorInformado !== null && !percentualInvalido && !descontoExcedido;

  const descontoVisualCentavos = valorValido ? descontoCalculadoCentavos : 0;

  const descontoTotalCentavos = descontoItensCentavos + descontoVisualCentavos;

  const totalFinalCentavos = Math.max(
    0,
    subtotalCentavos + taxaEntregaCentavos - descontoVisualCentavos,
  );

  const possuiDesconto = Number(descontoAtual) > 0;

  useEffect(() => {
    const elementoAnterior = document.activeElement;

    entradaRef.current?.focus();
    entradaRef.current?.select();

    return () => {
      if (elementoAnterior instanceof HTMLElement) {
        elementoAnterior.focus();
      }
    };
  }, []);

  useEffect(() => {
    function tratarTeclado(evento) {
      if (evento.key === "Escape") {
        evento.preventDefault();
        evento.stopPropagation();

        if (!bloqueado && !bloqueioRef.current) {
          aoFechar?.();
        }

        return;
      }

      if (evento.key !== "Tab") {
        return;
      }

      const elementos = Array.from(
        modalRef.current?.querySelectorAll(
          'button:not(:disabled), input:not(:disabled), [tabindex="0"]',
        ) || [],
      ).filter((elemento) => elemento.getClientRects().length > 0);

      if (!elementos.length) {
        evento.preventDefault();
        return;
      }

      const primeiro = elementos[0];
      const ultimo = elementos[elementos.length - 1];

      if (!modalRef.current?.contains(document.activeElement)) {
        evento.preventDefault();
        primeiro.focus();
      } else if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener("keydown", tratarTeclado, true);

    return () => {
      document.removeEventListener("keydown", tratarTeclado, true);
    };
  }, [bloqueado, aoFechar]);

  function alterarTipo(novoTipo) {
    if (bloqueado || tipo === novoTipo) {
      return;
    }

    setTipo(novoTipo);
    setEntrada("");
    setErro("");

    entradaRef.current?.focus();
  }

  function alterarEntrada(evento) {
    const valor = evento.target.value;

    if (!/^\d{0,10}([.,]\d{0,2})?$/.test(valor)) {
      return;
    }

    setEntrada(valor);
    setErro("");
  }

  function aplicarPercentualRapido(percentual) {
    if (bloqueado) {
      return;
    }

    setTipo("PERCENTUAL");
    setEntrada(String(percentual));
    setErro("");
  }

  function fechar() {
    if (bloqueado || bloqueioRef.current) {
      return;
    }

    aoFechar?.();
  }

  async function executarConfirmacao(dados) {
    if (bloqueado || bloqueioRef.current) {
      return;
    }

    bloqueioRef.current = true;

    setProcessando(true);
    setErro("");

    try {
      if (typeof aoConfirmar !== "function") {
        throw new Error("A confirmação do desconto não está configurada.");
      }

      await aoConfirmar(dados);
    } catch (falha) {
      const mensagemBackend = falha?.response?.data?.mensagem;

      setErro(
        typeof mensagemBackend === "string"
          ? mensagemBackend
          : falha?.message ||
              "Não foi possível atualizar o desconto do pedido.",
      );
    } finally {
      bloqueioRef.current = false;
      setProcessando(false);
    }
  }

  async function confirmar(evento) {
    evento.preventDefault();

    if (bloqueado || bloqueioRef.current) {
      return;
    }

    if (valorInformado === null) {
      setErro("Informe um valor de desconto válido.");
      entradaRef.current?.focus();
      return;
    }

    if (percentualInvalido) {
      setErro("O percentual não pode ultrapassar 100%.");
      entradaRef.current?.focus();
      return;
    }

    if (descontoExcedido) {
      setErro(
        `O desconto não pode ultrapassar ${dinheiro(baseCentavos / 100)}.`,
      );

      entradaRef.current?.focus();
      return;
    }

    if (valorInformado > 0 && descontoCalculadoCentavos === 0) {
      setErro("O desconto informado é inferior a um centavo.");
      return;
    }

    if (descontoCalculadoCentavos === 0) {
      await executarConfirmacao({
        tipo: "REMOVER",
        valor: 0,
        descontoValor: 0,
        descontoPercentual: 0,
      });

      return;
    }

    await executarConfirmacao({
      tipo,
      valor: valorInformado,
      descontoValor: descontoCalculadoCentavos / 100,
      descontoPercentual: tipo === "PERCENTUAL" ? valorInformado : 0,
    });
  }

  async function removerDesconto() {
    if (bloqueado || !possuiDesconto) {
      return;
    }

    await executarConfirmacao({
      tipo: "REMOVER",
      valor: 0,
      descontoValor: 0,
      descontoPercentual: 0,
    });
  }

  return createPortal(
    <div
      className="pdv-desconto-overlay"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) {
          fechar();
        }
      }}
    >
      <form
        ref={modalRef}
        className="pdv-desconto-modal pdv-desconto-pedido-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdv-desconto-pedido-titulo"
        aria-busy={bloqueado}
        onSubmit={confirmar}
      >
        {/* CABEÇALHO */}

        <header className="pdv-desconto-header">
          <div className="pdv-desconto-identidade">
            <div className="pdv-desconto-icone">%</div>

            <div>
              <h2 id="pdv-desconto-pedido-titulo">Desconto geral</h2>

              <p>Aplicar desconto sobre o pedido</p>
            </div>
          </div>

          <button
            type="button"
            className="pdv-desconto-fechar"
            aria-label="Fechar desconto geral"
            disabled={bloqueado}
            onClick={fechar}
          >
            ×
          </button>
        </header>

        {/* CORPO */}

        <div className="pdv-desconto-corpo">
          {/* BASE DE CÁLCULO */}

          <div className="pdv-desconto-produto">
            <div className="pdv-desconto-produto-info">
              <strong>Subtotal dos produtos</strong>

              <span>Valor após os descontos individuais</span>
            </div>

            <strong>{dinheiro(baseCentavos / 100)}</strong>
          </div>

          {/* TIPO DE DESCONTO */}

          <div className="pdv-desconto-selecao">
            <span className="pdv-desconto-label">Tipo de desconto</span>

            <div className="pdv-desconto-tipos">
              <button
                type="button"
                className={`pdv-desconto-tipo ${
                  tipo === "VALOR" ? "ativo" : ""
                }`}
                aria-pressed={tipo === "VALOR"}
                disabled={bloqueado}
                onClick={() => alterarTipo("VALOR")}
              >
                <strong>R$</strong>
                Valor em reais
              </button>

              <button
                type="button"
                className={`pdv-desconto-tipo ${
                  tipo === "PERCENTUAL" ? "ativo" : ""
                }`}
                aria-pressed={tipo === "PERCENTUAL"}
                disabled={bloqueado}
                onClick={() => alterarTipo("PERCENTUAL")}
              >
                <strong>%</strong>
                Percentual
              </button>
            </div>
          </div>

          {/* VALOR DO DESCONTO */}

          <div className="pdv-desconto-campo">
            <label
              className="pdv-desconto-label"
              htmlFor="pdv-desconto-pedido-valor"
            >
              {tipo === "VALOR"
                ? "Valor do desconto"
                : "Percentual de desconto"}
            </label>

            <div className="pdv-desconto-input">
              <span>{tipo === "VALOR" ? "R$" : "%"}</span>

              <input
                ref={entradaRef}
                id="pdv-desconto-pedido-valor"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={entrada}
                disabled={bloqueado}
                aria-invalid={
                  percentualInvalido || descontoExcedido || Boolean(erro)
                }
                onChange={alterarEntrada}
              />
            </div>

            <small>
              {tipo === "VALOR"
                ? `Desconto máximo: ${dinheiro(baseCentavos / 100)}`
                : "Informe um percentual entre 0 e 100%."}
            </small>
          </div>

          {/* PERCENTUAIS RÁPIDOS */}

          <div className="pdv-desconto-selecao">
            <span className="pdv-desconto-label">Descontos rápidos</span>

            <div className="pdv-desconto-rapidos">
              {PERCENTUAIS_RAPIDOS.map((percentual) => (
                <button
                  key={percentual}
                  type="button"
                  className={`pdv-desconto-rapido ${
                    tipo === "PERCENTUAL" && valorInformado === percentual
                      ? "ativo"
                      : ""
                  }`}
                  aria-pressed={
                    tipo === "PERCENTUAL" && valorInformado === percentual
                  }
                  disabled={bloqueado}
                  onClick={() => aplicarPercentualRapido(percentual)}
                >
                  {percentual}%
                </button>
              ))}
            </div>
          </div>

          {/* RESUMO FINANCEIRO */}

          <div className="pdv-desconto-resumo" aria-live="polite">
            <div className="pdv-desconto-linha">
              <span>Subtotal bruto</span>

              <strong>{dinheiro(subtotalBrutoCentavos / 100)}</strong>
            </div>

            <div className="pdv-desconto-linha desconto">
              <span>Descontos individuais</span>

              <strong>− {dinheiro(descontoItensCentavos / 100)}</strong>
            </div>

            <div className="pdv-desconto-linha">
              <span>Subtotal líquido</span>

              <strong>{dinheiro(subtotalCentavos / 100)}</strong>
            </div>

            {taxaEntregaCentavos > 0 && (
              <div className="pdv-desconto-linha">
                <span>Taxa de entrega</span>

                <strong>+ {dinheiro(taxaEntregaCentavos / 100)}</strong>
              </div>
            )}

            <div className="pdv-desconto-linha desconto">
              <span>Desconto geral</span>

              <strong>− {dinheiro(descontoVisualCentavos / 100)}</strong>
            </div>

            <div className="pdv-desconto-linha desconto">
              <span>Total de descontos</span>

              <strong>{dinheiro(descontoTotalCentavos / 100)}</strong>
            </div>

            <div className="pdv-desconto-total">
              <span>Total a pagar</span>

              <strong>{dinheiro(totalFinalCentavos / 100)}</strong>
            </div>
          </div>

          {/* VALIDAÇÕES */}

          {(erro || percentualInvalido || descontoExcedido) && (
            <div className="pdv-desconto-erro" role="alert">
              {erro ||
                (percentualInvalido
                  ? "O percentual não pode ultrapassar 100%."
                  : "O desconto ultrapassa o subtotal disponível.")}
            </div>
          )}
        </div>

        {/* RODAPÉ */}

        <footer className="pdv-desconto-footer">
          {possuiDesconto && (
            <button
              type="button"
              className="pdv-desconto-remover"
              disabled={bloqueado}
              onClick={removerDesconto}
            >
              Remover desconto
            </button>
          )}

          <div className="pdv-desconto-acoes">
            <button
              type="button"
              className="pdv-desconto-cancelar"
              disabled={bloqueado}
              onClick={fechar}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="pdv-desconto-confirmar"
              disabled={bloqueado || !valorValido || baseCentavos <= 0}
            >
              {bloqueado ? "Processando..." : "Aplicar desconto"}
            </button>
          </div>
        </footer>
      </form>
    </div>,
    document.body,
  );
}
