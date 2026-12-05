import { useEffect, useId, useRef } from "react";

import { X } from "lucide-react";

import Button from "./Button";

// ==================================================
// PIZZARIA PDV PRO
// COMPONENTE COMPARTILHADO - MODAL
// ETAPA 14.05.7.1
// ==================================================

const TAMANHOS_VALIDOS = ["pequeno", "medio", "grande", "extra-grande"];

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function Modal({
  aberto = false,

  titulo = "Janela",
  descricao,

  icone: Icone,

  tamanho = "medio",

  aoFechar,

  children,
  rodape,

  carregando = false,
  bloquearFechamento = false,

  fecharAoClicarFora = false,
  fecharComEscape = true,

  mostrarBotaoFechar = true,

  focoInicialRef,

  className = "",
  classNameConteudo = "",
}) {
  const idBase = useId();

  const idTitulo = `${idBase}-titulo`;
  const idDescricao = `${idBase}-descricao`;

  const dialogRef = useRef(null);
  const painelRef = useRef(null);
  const elementoAnteriorRef = useRef(null);
  const cliqueExternoRef = useRef(false);

  const tamanhoAtual = TAMANHOS_VALIDOS.includes(tamanho) ? tamanho : "medio";

  const fechamentoBloqueado = carregando || bloquearFechamento;

  const podeFechar = !fechamentoBloqueado && typeof aoFechar === "function";

  // ==================================================
  // CLASSES
  // ==================================================

  const classes = [
    "ui-modal",

    `ui-modal-${tamanhoAtual}`,

    carregando ? "ui-modal-carregando" : "",

    fechamentoBloqueado ? "ui-modal-bloqueado" : "",

    className,
  ]
    .filter(Boolean)
    .join(" ");

  const classesConteudo = ["ui-modal-conteudo", classNameConteudo]
    .filter(Boolean)
    .join(" ");

  // ==================================================
  // ABERTURA, FECHAMENTO E CONTROLE DE FOCO
  // ==================================================

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    let quadroFoco;

    if (aberto) {
      if (!dialog.open) {
        elementoAnteriorRef.current = document.activeElement;

        dialog.showModal();
      }

      quadroFoco = requestAnimationFrame(() => {
        if (!dialog.open) {
          return;
        }

        const focoInformado = focoInicialRef?.current;

        if (
          focoInformado instanceof HTMLElement &&
          dialog.contains(focoInformado) &&
          !focoInformado.matches(":disabled")
        ) {
          focoInformado.focus({
            preventScroll: true,
          });

          return;
        }

        const primeiroCampo = dialog.querySelector(
          [
            "[data-modal-foco-inicial]:not(:disabled)",
            "input:not([type='hidden']):not(:disabled)",
            "select:not(:disabled)",
            "textarea:not(:disabled)",
          ].join(", "),
        );

        if (primeiroCampo instanceof HTMLElement) {
          primeiroCampo.focus({
            preventScroll: true,
          });
        } else {
          painelRef.current?.focus({
            preventScroll: true,
          });
        }
      });
    } else if (dialog.open) {
      dialog.close();

      restaurarFoco();
    }

    return () => {
      if (quadroFoco !== undefined) {
        cancelAnimationFrame(quadroFoco);
      }
    };
  }, [aberto, focoInicialRef]);

  // ==================================================
  // LIMPEZA AO DESMONTAR
  // ==================================================

  useEffect(() => {
    const dialog = dialogRef.current;

    return () => {
      if (dialog?.open) {
        dialog.close();
      }

      restaurarFoco();
    };
  }, []);

  // ==================================================
  // RESTAURACAO DO FOCO
  // ==================================================

  function restaurarFoco() {
    const elementoAnterior = elementoAnteriorRef.current;

    elementoAnteriorRef.current = null;

    if (
      elementoAnterior instanceof HTMLElement &&
      elementoAnterior.isConnected &&
      !elementoAnterior.matches(":disabled")
    ) {
      elementoAnterior.focus({
        preventScroll: true,
      });
    }
  }

  // ==================================================
  // SOLICITACAO DE FECHAMENTO
  // ==================================================

  function solicitarFechamento(motivo) {
    if (!podeFechar) {
      return;
    }

    aoFechar(motivo);
  }

  // ==================================================
  // CONTROLE DA TECLA ESCAPE
  // ==================================================

  function tratarCancelamento(evento) {
    evento.preventDefault();

    if (!fecharComEscape) {
      return;
    }

    solicitarFechamento("escape");
  }

  // ==================================================
  // CONTROLE DE CLIQUE EXTERNO
  // ==================================================

  function tratarInicioClique(evento) {
    cliqueExternoRef.current = evento.target === evento.currentTarget;
  }

  function tratarCliqueExterno(evento) {
    const iniciouFora = cliqueExternoRef.current;

    cliqueExternoRef.current = false;

    if (!fecharAoClicarFora) {
      return;
    }

    if (iniciouFora && evento.target === evento.currentTarget) {
      solicitarFechamento("externo");
    }
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <dialog
      ref={dialogRef}
      className={classes}
      aria-modal="true"
      aria-labelledby={idTitulo}
      aria-describedby={descricao ? idDescricao : undefined}
      aria-busy={carregando}
      onCancel={tratarCancelamento}
      onPointerDown={tratarInicioClique}
      onPointerCancel={() => {
        cliqueExternoRef.current = false;
      }}
      onClick={tratarCliqueExterno}
    >
      <div ref={painelRef} className="ui-modal-painel" tabIndex={-1}>
        {/* CABECALHO */}

        <header className="ui-modal-cabecalho">
          <div className="ui-modal-identidade">
            {Icone && (
              <div className="ui-modal-icone" aria-hidden="true">
                <Icone size={22} strokeWidth={1.8} />
              </div>
            )}

            <div className="ui-modal-textos">
              <h2 id={idTitulo} className="ui-modal-titulo">
                {titulo}
              </h2>

              {descricao && (
                <p id={idDescricao} className="ui-modal-descricao">
                  {descricao}
                </p>
              )}
            </div>
          </div>

          {mostrarBotaoFechar && (
            <Button
              variante="discreto"
              tamanho="compacto"
              somenteIcone
              icone={X}
              title="Fechar janela"
              aria-label="Fechar janela"
              disabled={!podeFechar}
              onClick={() => solicitarFechamento("botao")}
            />
          )}
        </header>

        {/* CONTEUDO COM ROLAGEM INDEPENDENTE */}

        <div className={classesConteudo}>{children}</div>

        {/* RODAPE COM ACOES */}

        {rodape != null && (
          <footer className="ui-modal-rodape">{rodape}</footer>
        )}
      </div>
    </dialog>
  );
}

// ==================================================
// FIM - COMPONENTE MODAL
// ==================================================
