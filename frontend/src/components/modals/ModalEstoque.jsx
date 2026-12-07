import { useEffect, useRef, useState } from "react";

import { createPortal } from "react-dom";

import {
  Package,
  ArrowDownCircle,
  ArrowUpCircle,
  SlidersHorizontal,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  X,
} from "lucide-react";

import {
  estoqueApi,
  mensagemErro,
  podeMovimentarEstoque,
} from "../../services/api";

import "../../styles/modal-estoque.css";

// =====================================================
// PIZZARIA PDV PRO
// MODAL PROFISSIONAL DE MOVIMENTACAO DE ESTOQUE
// =====================================================

const LIMITE_ESTOQUE = 9999999999;

const OPERACOES = {
  ENTRADA: {
    titulo: "Entrada de estoque",
    descricao: "Registrar reposição de mercadorias.",
    botao: "Confirmar entrada",
    icone: ArrowDownCircle,
    cor: "verde",
  },

  SAIDA: {
    titulo: "Saída de estoque",
    descricao: "Registrar perdas ou retiradas.",
    botao: "Confirmar saída",
    icone: ArrowUpCircle,
    cor: "vermelho",
  },

  AJUSTE: {
    titulo: "Ajuste de estoque",
    descricao: "Corrigir o saldo registrado no sistema.",
    botao: "Confirmar ajuste",
    icone: SlidersHorizontal,
    cor: "amarelo",
  },
};

const MOTIVOS = {
  ENTRADA: [
    "Compra de mercadorias",
    "Reposição de estoque",
    "Devolução ao estoque",
    "Transferência recebida",
    "Outros motivos",
  ],

  SAIDA: [
    "Produto vencido",
    "Produto danificado",
    "Perda de mercadoria",
    "Consumo interno",
    "Transferência enviada",
    "Outros motivos",
  ],

  AJUSTE: [
    "Conferência de inventário",
    "Divergência de estoque",
    "Correção de lançamento",
    "Contagem física",
    "Outros motivos",
  ],
};

// =====================================================
// FUNCOES AUXILIARES
// =====================================================

function paraMilesimos(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return null;
  }

  const texto = String(valor).trim().replace(",", ".");

  if (!/^\d+(\.\d{1,3})?$/.test(texto)) {
    return null;
  }

  const [inteiro, decimal = ""] = texto.split(".");

  const resultado = Number(inteiro) * 1000 + Number(decimal.padEnd(3, "0"));

  if (
    !Number.isSafeInteger(resultado) ||
    resultado < 0 ||
    resultado > LIMITE_ESTOQUE
  ) {
    return null;
  }

  return resultado;
}

function formatarQuantidade(valor) {
  if (valor === null || valor === undefined) {
    return "—";
  }

  return (valor / 1000).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

// =====================================================
// COMPONENTE INTERNO
// =====================================================

function MovimentacaoEstoque({ produto, tipoInicial, aoFechar, aoConcluir }) {
  const [tipo, setTipo] = useState(
    OPERACOES[tipoInicial] ? tipoInicial : "ENTRADA",
  );

  const [quantidade, setQuantidade] = useState("");

  const [motivo, setMotivo] = useState("");

  const [observacao, setObservacao] = useState("");

  const [confirmado, setConfirmado] = useState(false);

  const [processando, setProcessando] = useState(false);

  const [concluido, setConcluido] = useState(false);

  const [resultadoIncerto, setResultadoIncerto] = useState(false);

  const [erro, setErro] = useState("");

  const bloqueio = useRef(false);

  const montado = useRef(false);

  const dialogo = useRef(null);

  const campoQuantidade = useRef(null);

  // ===================================================
  // INFORMACOES DO PRODUTO
  // ===================================================

  const autorizado = podeMovimentarEstoque();

  const produtoId = Number(produto?.id);

  const produtoValido = Number.isSafeInteger(produtoId) && produtoId > 0;

  const estoqueControlado = produto?.controlaEstoque === true;

  const produtoAtivo = produto?.ativo !== false;

  const saldoAtual = paraMilesimos(produto?.estoque);

  const saldoReservado = paraMilesimos(produto?.estoqueReservado);
  const saldoDisponivel = paraMilesimos(produto?.estoqueDisponivel);
  const saldosValidos =
    saldoAtual !== null &&
    saldoReservado !== null &&
    saldoDisponivel !== null &&
    saldoAtual - saldoReservado === saldoDisponivel;

  const saldoMinimo = paraMilesimos(produto?.estoqueMinimo);

  const quantidadeInformada = paraMilesimos(quantidade);

  const operacao = OPERACOES[tipo];

  const IconeOperacao = operacao.icone;

  // ===================================================
  // PREVISAO DO NOVO SALDO
  // ===================================================

  let novoSaldo = null;

  if (saldoAtual !== null && quantidadeInformada !== null) {
    switch (tipo) {
      case "ENTRADA":
        novoSaldo = saldoAtual + quantidadeInformada;
        break;

      case "SAIDA":
        novoSaldo = saldoAtual - quantidadeInformada;
        break;

      case "AJUSTE":
        novoSaldo = quantidadeInformada;
        break;

      default:
        novoSaldo = null;
    }
  }

  const saldoInsuficiente = novoSaldo !== null && novoSaldo < 0;

  const comprometeReservas =
    saldosValidos && novoSaldo !== null && novoSaldo < saldoReservado;
  const disponivelPrevisto =
    saldosValidos && novoSaldo !== null ? novoSaldo - saldoReservado : null;

  const saldoAcimaLimite = novoSaldo !== null && novoSaldo > LIMITE_ESTOQUE;

  const saldoSemAlteracao = novoSaldo !== null && novoSaldo === saldoAtual;

  const estoqueBaixo =
    disponivelPrevisto !== null &&
    saldoMinimo !== null &&
    disponivelPrevisto >= 0 &&
    disponivelPrevisto <= saldoMinimo;

  // ===================================================
  // VALIDACAO DO MOTIVO
  // ===================================================

  const observacaoLimpa = observacao.trim();

  const motivoFinal = [motivo, observacaoLimpa].filter(Boolean).join(" — ");

  const motivoValido =
    MOTIVOS[tipo].includes(motivo) &&
    motivoFinal.length <= 500 &&
    (motivo !== "Outros motivos" || observacaoLimpa.length > 0);

  // ===================================================
  // VALIDACAO DA OPERACAO
  // ===================================================

  const quantidadeValida =
    quantidadeInformada !== null &&
    (tipo === "AJUSTE" ? quantidadeInformada >= 0 : quantidadeInformada > 0);

  const podeConfirmar =
    autorizado &&
    produtoValido &&
    estoqueControlado &&
    produtoAtivo &&
    saldosValidos &&
    !comprometeReservas &&
    quantidadeValida &&
    motivoValido &&
    !saldoInsuficiente &&
    !saldoAcimaLimite &&
    !saldoSemAlteracao &&
    confirmado &&
    !processando &&
    !concluido &&
    !resultadoIncerto;

  // ===================================================
  // CICLO DE VIDA DO MODAL
  // ===================================================

  useEffect(() => {
    montado.current = true;

    const focoAnterior = document.activeElement;

    const overflowAnterior = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    dialogo.current?.focus();

    return () => {
      montado.current = false;

      document.body.style.overflow = overflowAnterior;

      if (focoAnterior?.isConnected) {
        focoAnterior.focus();
      }
    };
  }, []);

  // ===================================================
  // TECLADO E ACESSIBILIDADE
  // ===================================================

  useEffect(() => {
    function aoPressionar(evento) {
      if (evento.key === "Escape" && !bloqueio.current) {
        evento.preventDefault();

        aoFechar?.();

        return;
      }

      if (evento.key !== "Tab" || !dialogo.current) {
        return;
      }

      const elementos = Array.from(
        dialogo.current.querySelectorAll(
          "button:not(:disabled), " +
            "input:not(:disabled), " +
            "select:not(:disabled), " +
            "textarea:not(:disabled), " +
            "a[href]",
        ),
      ).filter((elemento) => elemento.getClientRects().length > 0);

      if (!elementos.length) {
        evento.preventDefault();

        return;
      }

      const primeiro = elementos[0];

      const ultimo = elementos[elementos.length - 1];

      const atual = document.activeElement;

      if (
        evento.shiftKey &&
        (atual === primeiro || !elementos.includes(atual))
      ) {
        evento.preventDefault();

        ultimo.focus();
      } else if (
        !evento.shiftKey &&
        (atual === ultimo || !elementos.includes(atual))
      ) {
        evento.preventDefault();

        primeiro.focus();
      }
    }

    document.addEventListener("keydown", aoPressionar);

    return () => {
      document.removeEventListener("keydown", aoPressionar);
    };
  }, [aoFechar]);

  // ===================================================
  // ALTERAR TIPO DE MOVIMENTACAO
  // ===================================================

  function alterarTipo(novoTipo) {
    if (
      bloqueio.current ||
      concluido ||
      resultadoIncerto ||
      !OPERACOES[novoTipo]
    ) {
      return;
    }

    setTipo(novoTipo);

    setQuantidade("");

    setMotivo("");

    setObservacao("");

    setConfirmado(false);

    setErro("");
  }

  function alterarQuantidade(valor) {
    setQuantidade(valor);

    setConfirmado(false);

    setErro("");
  }

  function fechar() {
    if (bloqueio.current) {
      return;
    }

    aoFechar?.();
  }

  // ===================================================
  // REGISTRAR MOVIMENTACAO
  // ===================================================

  async function registrar(evento) {
    evento.preventDefault();

    if (bloqueio.current || !podeConfirmar) {
      return;
    }

    if (!podeMovimentarEstoque()) {
      setErro("Você não possui autorização para movimentar estoque.");

      return;
    }

    bloqueio.current = true;

    setProcessando(true);

    setErro("");

    let resposta;

    try {
      const valor = quantidadeInformada / 1000;

      switch (tipo) {
        case "ENTRADA":
          resposta = await estoqueApi.entrada(produtoId, valor, motivoFinal);

          break;

        case "SAIDA":
          resposta = await estoqueApi.saida(produtoId, valor, motivoFinal);

          break;

        case "AJUSTE":
          resposta = await estoqueApi.ajuste(produtoId, valor, motivoFinal);

          break;

        default:
          throw new Error("Operação inválida.");
      }
    } catch (error) {
      if (montado.current) {
        const status = error?.response?.status;

        if (!status || status >= 500 || status === 409) {
          setResultadoIncerto(true);

          setErro(
            (status === 409 ? mensagemErro(error) + " " : "") +
              "Feche esta janela, atualize o estoque e consulte o histórico antes de tentar novamente.",
          );
        } else {
          setErro(
            mensagemErro(error) || "Não foi possível movimentar o estoque.",
          );

          setConfirmado(false);
        }

        setProcessando(false);
      }

      bloqueio.current = false;

      return;
    }

    // A movimentacao foi confirmada pelo servidor.

    if (montado.current) {
      setConcluido(true);

      setConfirmado(false);
    }

    // Atualiza a pagina sem repetir a movimentacao.

    try {
      await aoConcluir?.(resposta);
    } catch {
      if (montado.current) {
        setErro(
          "Movimentação registrada. Não foi possível atualizar a listagem automaticamente.",
        );
      }
    } finally {
      bloqueio.current = false;

      if (montado.current) {
        setProcessando(false);
      }
    }
  }

  const camposBloqueados =
    processando ||
    concluido ||
    resultadoIncerto ||
    !autorizado ||
    !produtoValido ||
    !estoqueControlado ||
    !produtoAtivo ||
    !saldosValidos;

  // ===================================================
  // INTERFACE
  // ===================================================

  return createPortal(
    <div className="meq-fundo">
      <section
        className="meq-modal"
        ref={dialogo}
        role="dialog"
        aria-modal="true"
        aria-labelledby="meq-titulo"
        tabIndex={-1}
      >
        {/* CABECALHO */}

        <header className="meq-header">
          <div className={`meq-header-icone ${operacao.cor}`}>
            <IconeOperacao size={28} />
          </div>

          <div className="meq-header-dados">
            <span>CONTROLE DE ESTOQUE</span>

            <h2 id="meq-titulo">{operacao.titulo}</h2>

            <p>{operacao.descricao}</p>
          </div>

          <button
            type="button"
            className="meq-fechar"
            aria-label="Fechar janela"
            disabled={processando}
            onClick={fechar}
          >
            <X size={23} />
          </button>
        </header>

        {/* FORMULARIO */}

        <form className="meq-form" onSubmit={registrar}>
          <div className="meq-corpo">
            {/* PRODUTO */}

            <div className="meq-produto">
              <div className="meq-produto-icone">
                <Package size={25} />
              </div>

              <div>
                <span>Produto selecionado</span>

                <strong>{produto?.nome || "—"}</strong>

                <small>Código: {produto?.id ?? "—"}</small>
              </div>
            </div>

            {/* VALIDACOES */}

            {!autorizado && (
              <div className="meq-alerta vermelho" role="alert">
                <ShieldAlert size={21} />
                Você não possui permissão para movimentar estoque.
              </div>
            )}

            {!produtoValido && (
              <div className="meq-alerta vermelho" role="alert">
                <AlertTriangle size={20} />
                Produto inválido.
              </div>
            )}

            {!estoqueControlado && (
              <div className="meq-alerta amarelo" role="alert">
                <AlertTriangle size={20} />
                Este produto não possui controle de estoque ativo.
              </div>
            )}

            {!produtoAtivo && (
              <div className="meq-alerta amarelo" role="alert">
                <AlertTriangle size={20} />
                Este produto está inativo.
              </div>
            )}

            {!saldosValidos && (
              <div className="meq-alerta vermelho" role="alert">
                <AlertTriangle size={20} />
                Saldos físico, reservado ou disponível inválidos. Feche e
                atualize o estoque.
              </div>
            )}

            {/* INDICADORES */}

            <div className="meq-indicadores">
              <div className="meq-indicador">
                <span>Estoque físico</span>

                <strong>{formatarQuantidade(saldoAtual)}</strong>
              </div>

              <div className="meq-indicador">
                <span>Reservado</span>

                <strong>{formatarQuantidade(saldoReservado)}</strong>
              </div>

              <div className="meq-indicador">
                <span>Disponível</span>

                <strong
                  className={
                    !saldosValidos || saldoDisponivel === 0
                      ? "vermelho"
                      : saldoMinimo !== null && saldoDisponivel <= saldoMinimo
                        ? "amarelo"
                        : "verde"
                  }
                >
                  {formatarQuantidade(saldoDisponivel)}
                </strong>
              </div>
            </div>

            {/* TIPOS DE OPERACAO */}

            <div className="meq-operacoes">
              {Object.entries(OPERACOES).map(([chave, item]) => {
                const Icone = item.icone;

                return (
                  <button
                    key={chave}
                    type="button"
                    className={`meq-operacao ${item.cor} ${
                      tipo === chave ? "ativo" : ""
                    }`}
                    aria-pressed={tipo === chave}
                    disabled={camposBloqueados}
                    onClick={() => alterarTipo(chave)}
                  >
                    <Icone size={23} />

                    {chave === "ENTRADA"
                      ? "Entrada"
                      : chave === "SAIDA"
                        ? "Saída"
                        : "Ajuste"}
                  </button>
                );
              })}
            </div>

            {/* CAMPOS */}

            <fieldset className="meq-campos" disabled={camposBloqueados}>
              <div className="meq-campo">
                <label htmlFor="meq-quantidade">
                  {tipo === "AJUSTE"
                    ? "Novo saldo do estoque"
                    : "Quantidade da movimentação"}
                </label>

                <input
                  id="meq-quantidade"
                  ref={campoQuantidade}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0,000"
                  value={quantidade}
                  maxLength={20}
                  required
                  onChange={(e) => alterarQuantidade(e.target.value)}
                />

                <small>
                  Utilize até três casas decimais.{" "}
                  {tipo === "SAIDA" &&
                    `Limite de saída: ${formatarQuantidade(saldoDisponivel)}.`}
                  {tipo === "AJUSTE" &&
                    `Saldo físico mínimo permitido: ${formatarQuantidade(saldoReservado)}.`}
                </small>
                <small>
                  Físico previsto: {formatarQuantidade(novoSaldo)} · Disponível
                  previsto: {formatarQuantidade(disponivelPrevisto)} · Estoque
                  mínimo: {formatarQuantidade(saldoMinimo)}
                </small>
              </div>

              {tipo === "AJUSTE" && (
                <div className="meq-alerta amarelo">
                  <AlertTriangle size={20} />O ajuste define o saldo final do
                  produto. Não informe apenas a diferença de quantidade.
                </div>
              )}

              {quantidade !== "" && !quantidadeValida && (
                <div className="meq-alerta vermelho">
                  Informe uma quantidade válida para esta operação.
                </div>
              )}

              {saldoInsuficiente && (
                <div className="meq-alerta vermelho">
                  <AlertTriangle size={20} />A quantidade informada é maior que
                  o saldo registrado.
                </div>
              )}

              {comprometeReservas && (
                <div className="meq-alerta vermelho" role="alert">
                  <AlertTriangle size={20} /> A operação comprometeria as
                  reservas de pedidos abertos. Preserve pelo menos{" "}
                  {formatarQuantidade(saldoReservado)} no estoque físico.
                </div>
              )}

              {saldoAcimaLimite && (
                <div className="meq-alerta vermelho">
                  O saldo ultrapassa o limite permitido pelo sistema.
                </div>
              )}

              {saldoSemAlteracao && quantidadeValida && (
                <div className="meq-alerta amarelo">
                  A operação não altera o saldo do produto.
                </div>
              )}

              {estoqueBaixo && !saldoSemAlteracao && quantidadeValida && (
                <div className="meq-alerta amarelo">
                  <AlertTriangle size={20} />O saldo disponível previsto ficará
                  no estoque mínimo ou abaixo.
                </div>
              )}

              {/* MOTIVO */}

              <div className="meq-campo">
                <label htmlFor="meq-motivo">Motivo da movimentação</label>

                <select
                  id="meq-motivo"
                  value={motivo}
                  required
                  onChange={(e) => {
                    setMotivo(e.target.value);

                    setConfirmado(false);
                  }}
                >
                  <option value="">Selecione o motivo</option>

                  {MOTIVOS[tipo].map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              {/* OBSERVACAO */}

              <div className="meq-campo">
                <label htmlFor="meq-observacao">
                  {motivo === "Outros motivos"
                    ? "Descreva o motivo"
                    : "Observação complementar"}
                </label>

                <textarea
                  id="meq-observacao"
                  rows={3}
                  maxLength={450}
                  required={motivo === "Outros motivos"}
                  placeholder="Informe detalhes da movimentação..."
                  value={observacao}
                  onChange={(e) => {
                    setObservacao(e.target.value);

                    setConfirmado(false);
                  }}
                />

                <small>{motivoFinal.length}/500 caracteres</small>
              </div>

              {/* CONFIRMACAO */}

              <label className="meq-confirmacao">
                <input
                  type="checkbox"
                  checked={confirmado}
                  onChange={(e) => setConfirmado(e.target.checked)}
                />

                <span>
                  Confirmo que conferi o produto, a quantidade e o motivo da
                  movimentação.
                </span>
              </label>
            </fieldset>

            <div className="meq-informacao">
              <Package size={18} />

              <p>
                O saldo apresentado é uma previsão. O servidor realizará a
                validação definitiva no momento do registro.
              </p>
            </div>

            {/* MENSAGENS */}

            {erro && (
              <div className="meq-alerta vermelho" role="alert">
                <AlertTriangle size={21} />

                {erro}
              </div>
            )}

            {concluido && (
              <div className="meq-alerta verde" role="status">
                <CheckCircle2 size={23} />

                <div>
                  <strong>Movimentação registrada!</strong>

                  <p>A operação foi confirmada pelo servidor.</p>
                </div>
              </div>
            )}
          </div>

          {/* RODAPE */}

          <footer className="meq-rodape">
            <button
              type="button"
              className="meq-botao-secundario"
              disabled={processando}
              onClick={fechar}
            >
              {concluido || resultadoIncerto ? "Fechar" : "Cancelar"}
            </button>

            {!concluido && !resultadoIncerto && (
              <button
                type="submit"
                className={`meq-botao-confirmar ${operacao.cor}`}
                disabled={!podeConfirmar}
              >
                <CheckCircle2 size={19} />

                {processando ? "Registrando..." : operacao.botao}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>,

    document.body,
  );
}

// =====================================================
// COMPONENTE EXPORTADO
// =====================================================

export default function ModalEstoque({
  produto = null,
  tipoInicial = "ENTRADA",
  aoFechar,
  aoConcluir,
}) {
  if (!produto) {
    return null;
  }

  return (
    <MovimentacaoEstoque
      key={`${produto.id}-${tipoInicial}`}
      produto={produto}
      tipoInicial={tipoInicial}
      aoFechar={aoFechar}
      aoConcluir={aoConcluir}
    />
  );
}
