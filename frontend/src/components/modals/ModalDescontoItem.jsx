import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function dinheiro(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function centavos(valor) {
  return Math.round(Number(valor || 0) * 100);
}

function interpretarValor(texto) {
  const normalizado = String(texto ?? "")
    .trim()
    .replace(",", ".");

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizado)) {
    return null;
  }

  const valor = Number(normalizado);

  return Number.isFinite(valor) ? valor : null;
}

export default function ModalDescontoItem({
  item,
  ocupado = false,
  aoFechar,
  aoConfirmar,
}) {
  const percentualInicial = Number(item?.descontoPercentual || 0);

  const descontoInicial = Number(item?.descontoValor || 0);

  const [tipo, setTipo] = useState(
    percentualInicial > 0 ? "PERCENTUAL" : "VALOR",
  );

  const [entrada, setEntrada] = useState(
    percentualInicial > 0
      ? String(percentualInicial).replace(".", ",")
      : String(descontoInicial).replace(".", ","),
  );

  const [erro, setErro] = useState("");
  const [processando, setProcessando] = useState(false);

  const bloqueioRef = useRef(false);
  const campoRef = useRef(null);

  const bloqueado = ocupado || processando;

  const quantidade = Number(item?.quantidade || 1);

  const precoUnitario = Number(item?.precoUnitario || 0);

  const brutoCentavos = centavos(precoUnitario) * quantidade;

  const valorBruto = brutoCentavos / 100;

  const valorDigitado = interpretarValor(entrada);

  // =====================================================
  // VALIDAÇÃO
  // =====================================================

  function validar() {
    if (
      !Number.isSafeInteger(quantidade) ||
      quantidade < 1 ||
      !Number.isSafeInteger(brutoCentavos) ||
      brutoCentavos < 0
    ) {
      return "Os valores do item são inválidos.";
    }

    if (valorDigitado === null) {
      return "Informe um valor válido com até duas casas decimais.";
    }

    if (valorDigitado < 0) {
      return "O desconto não pode ser negativo.";
    }

    if (tipo === "PERCENTUAL" && valorDigitado > 100) {
      return "O percentual não pode ultrapassar 100%.";
    }

    if (tipo === "VALOR" && centavos(valorDigitado) > brutoCentavos) {
      return "O desconto não pode superar o valor do item.";
    }

    return "";
  }

  const erroValidacao = validar();

  // =====================================================
  // SIMULAÇÃO FINANCEIRA
  // =====================================================

  let descontoCentavos = 0;

  if (!erroValidacao) {
    if (tipo === "PERCENTUAL") {
      descontoCentavos = Math.round(
        (brutoCentavos * centavos(valorDigitado)) / 10000,
      );
    } else {
      descontoCentavos = centavos(valorDigitado);
    }
  }

  const valorDesconto = descontoCentavos / 100;

  const valorLiquido = Math.max(0, brutoCentavos - descontoCentavos) / 100;

  // =====================================================
  // FOCO INICIAL
  // =====================================================

  useEffect(() => {
    campoRef.current?.focus();
    campoRef.current?.select();
  }, [tipo]);

  // =====================================================
  // FECHAR COM ESC
  // =====================================================

  useEffect(() => {
    function tratarTecla(evento) {
      if (evento.key === "Escape" && !bloqueado && !bloqueioRef.current) {
        evento.preventDefault();
        evento.stopPropagation();

        aoFechar?.();
      }
    }

    window.addEventListener("keydown", tratarTecla);

    return () => {
      window.removeEventListener("keydown", tratarTecla);
    };
  }, [bloqueado, aoFechar]);

  // =====================================================
  // ALTERAR MODALIDADE
  // =====================================================

  function selecionarTipo(novoTipo) {
    if (bloqueado) return;

    setTipo(novoTipo);
    setEntrada("0");
    setErro("");
  }

  // =====================================================
  // CONFIRMAR DESCONTO
  // =====================================================

  async function executar(tipoFinal, valorFinal) {
    if (bloqueado || bloqueioRef.current) {
      return;
    }

    bloqueioRef.current = true;

    setProcessando(true);
    setErro("");

    try {
      await aoConfirmar({
        tipo: tipoFinal,
        valor: valorFinal,
      });
    } catch (e) {
      setErro(
        e?.response?.data?.erro ||
          e?.response?.data?.message ||
          e?.message ||
          "Não foi possível aplicar o desconto.",
      );
    } finally {
      bloqueioRef.current = false;
      setProcessando(false);
    }
  }

  async function confirmar(evento) {
    evento.preventDefault();

    if (erroValidacao) {
      setErro(erroValidacao);
      return;
    }

    await executar(tipo, valorDigitado);
  }

  async function removerDesconto() {
    await executar("REMOVER", 0);
  }

  if (!item) return null;

  // =====================================================
  // INTERFACE
  // =====================================================

  return createPortal(
    <div className="pdv-desconto-overlay">
      <section
        className="pdv-desconto-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdv-desconto-titulo"
      >
        <header className="pdv-desconto-header">
          <div className="pdv-desconto-identidade">
            <div className="pdv-desconto-icone">%</div>

            <div>
              <h2 id="pdv-desconto-titulo">Desconto individual</h2>

              <p>Aplicar desconto ao produto</p>
            </div>
          </div>

          <button
            type="button"
            className="pdv-desconto-fechar"
            disabled={bloqueado}
            onClick={aoFechar}
            aria-label="Fechar desconto"
          >
            ×
          </button>
        </header>

        <form onSubmit={confirmar}>
          <div className="pdv-desconto-corpo">
            <div className="pdv-desconto-produto">
              <strong>{item.produto?.nome || "Produto"}</strong>

              {item.tamanho?.nome && <span>{item.tamanho.nome}</span>}

              <div className="pdv-desconto-produto-info">
                <span>Quantidade: {quantidade}</span>

                <span>Unitário: {dinheiro(precoUnitario)}</span>
              </div>
            </div>

            <div className="pdv-desconto-selecao">
              <span className="pdv-desconto-label">Tipo de desconto</span>

              <div className="pdv-desconto-tipos">
                <button
                  type="button"
                  disabled={bloqueado}
                  aria-pressed={tipo === "VALOR"}
                  className={
                    "pdv-desconto-tipo" + (tipo === "VALOR" ? " ativo" : "")
                  }
                  onClick={() => selecionarTipo("VALOR")}
                >
                  <strong>R$</strong>
                  <span>Valor fixo</span>
                </button>

                <button
                  type="button"
                  disabled={bloqueado}
                  aria-pressed={tipo === "PERCENTUAL"}
                  className={
                    "pdv-desconto-tipo" +
                    (tipo === "PERCENTUAL" ? " ativo" : "")
                  }
                  onClick={() => selecionarTipo("PERCENTUAL")}
                >
                  <strong>%</strong>
                  <span>Percentual</span>
                </button>
              </div>
            </div>

            <label className="pdv-desconto-campo">
              <span className="pdv-desconto-label">
                {tipo === "VALOR"
                  ? "Valor do desconto"
                  : "Percentual do desconto"}
              </span>

              <div className="pdv-desconto-input">
                <span>{tipo === "VALOR" ? "R$" : "%"}</span>

                <input
                  ref={campoRef}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={12}
                  placeholder="0,00"
                  value={entrada}
                  disabled={bloqueado}
                  onChange={(evento) => {
                    setEntrada(evento.target.value);
                    setErro("");
                  }}
                />
              </div>
            </label>

            {tipo === "PERCENTUAL" && (
              <div className="pdv-desconto-rapidos">
                {[5, 10, 15, 20, 50].map((valor) => (
                  <button
                    key={valor}
                    type="button"
                    disabled={bloqueado}
                    className={
                      "pdv-desconto-rapido" +
                      (valorDigitado === valor ? " ativo" : "")
                    }
                    onClick={() => {
                      setEntrada(String(valor));
                      setErro("");
                    }}
                  >
                    {valor}%
                  </button>
                ))}
              </div>
            )}

            <div className="pdv-desconto-resumo">
              <div className="pdv-desconto-linha">
                <span>Valor bruto</span>

                <strong>{dinheiro(valorBruto)}</strong>
              </div>

              <div className="pdv-desconto-linha desconto">
                <span>Desconto aplicado</span>

                <strong>− {dinheiro(valorDesconto)}</strong>
              </div>

              <div className="pdv-desconto-total">
                <span>VALOR FINAL DO ITEM</span>

                <strong>{dinheiro(valorLiquido)}</strong>
              </div>
            </div>

            {(erro || erroValidacao) && (
              <div className="pdv-desconto-erro" role="alert">
                {erro || erroValidacao}
              </div>
            )}
          </div>

          <footer className="pdv-desconto-footer">
            {(descontoInicial > 0 || percentualInicial > 0) && (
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
                onClick={aoFechar}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="pdv-desconto-confirmar"
                disabled={bloqueado || Boolean(erroValidacao)}
              >
                {bloqueado ? "Processando..." : "Aplicar desconto"}
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
}
