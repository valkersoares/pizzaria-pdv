import { forwardRef } from "react";

import { LoaderCircle } from "lucide-react";

// ==================================================
// PIZZARIA PDV PRO
// COMPONENTE COMPARTILHADO - BUTTON
// ETAPA 14.05.2.1
// ==================================================

const VARIANTES = ["primario", "secundario", "perigo", "sucesso", "discreto"];

const TAMANHOS = ["compacto", "normal", "grande"];

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

const Button = forwardRef(function Button(
  {
    children,
    variante = "primario",
    tamanho = "normal",
    icone: Icone,
    iconeDireita: IconeDireita,
    carregando = false,
    textoCarregando = "Processando...",
    disabled = false,
    larguraTotal = false,
    somenteIcone = false,
    type = "button",
    className = "",
    onClick,
    title,
    "aria-label": ariaLabel,
    ...props
  },
  ref,
) {
  // ==================================================
  // NORMALIZACAO DAS CONFIGURACOES
  // ==================================================

  const varianteValida = VARIANTES.includes(variante) ? variante : "primario";

  const tamanhoValido = TAMANHOS.includes(tamanho) ? tamanho : "normal";

  const bloqueado = disabled || carregando;

  const rotuloAcessivel = carregando ? textoCarregando : ariaLabel || title;

  // ==================================================
  // CLASSES DO COMPONENTE
  // ==================================================

  const classes = [
    "ui-button",
    `ui-button-${varianteValida}`,
    `ui-button-${tamanhoValido}`,
    larguraTotal ? "ui-button-largura-total" : "",
    somenteIcone ? "ui-button-somente-icone" : "",
    carregando ? "ui-button-carregando" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // ==================================================
  // CONTROLE DA ACAO
  // ==================================================

  function executarAcao(evento) {
    if (bloqueado) {
      evento.preventDefault();
      evento.stopPropagation();

      return;
    }

    onClick?.(evento);
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <button
      {...props}
      ref={ref}
      type={type}
      className={classes}
      disabled={bloqueado}
      aria-busy={carregando || undefined}
      aria-label={rotuloAcessivel}
      title={title}
      onClick={executarAcao}
    >
      {/* INDICADOR DE PROCESSAMENTO */}

      {carregando ? (
        <span className="ui-button-icone ui-button-spinner" aria-hidden="true">
          <LoaderCircle size={18} strokeWidth={2} />
        </span>
      ) : (
        Icone && (
          <span className="ui-button-icone" aria-hidden="true">
            <Icone size={18} strokeWidth={1.8} />
          </span>
        )
      )}

      {/* TEXTO DO BOTAO */}

      {!somenteIcone && (
        <span className="ui-button-texto">
          {carregando ? textoCarregando : children}
        </span>
      )}

      {/* ICONE SECUNDARIO */}

      {!carregando && IconeDireita && (
        <span className="ui-button-icone" aria-hidden="true">
          <IconeDireita size={18} strokeWidth={1.8} />
        </span>
      )}
    </button>
  );
});

export default Button;

// ==================================================
// FIM - COMPONENTE BUTTON
// ==================================================
