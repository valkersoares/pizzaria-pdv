// ==================================================
// PIZZARIA PDV PRO
// COMPONENTE COMPARTILHADO - STATUS BADGE
// ETAPA 14.05.3.1
// ==================================================

const VARIANTES = [
  "neutro",
  "sucesso",
  "aviso",
  "perigo",
  "informacao",
  "roxo",
  "laranja",
  "ciano",
];

const TAMANHOS = ["compacto", "normal", "grande"];

// ==================================================
// CONFIGURACOES PADRONIZADAS DE STATUS
// ==================================================

const STATUS_CONFIG = {
  ATIVO: {
    rotulo: "Ativo",
    variante: "sucesso",
  },

  INATIVO: {
    rotulo: "Inativo",
    variante: "neutro",
  },

  ABERTO: {
    rotulo: "Aberto",
    variante: "sucesso",
  },

  FECHADO: {
    rotulo: "Fechado",
    variante: "neutro",
  },

  PENDENTE: {
    rotulo: "Pendente",
    variante: "aviso",
  },

  EM_PROCESSAMENTO: {
    rotulo: "Em processamento",
    variante: "informacao",
  },

  EM_PREPARO: {
    rotulo: "Em preparo",
    variante: "laranja",
  },

  PRONTO: {
    rotulo: "Pronto",
    variante: "sucesso",
  },

  EM_ENTREGA: {
    rotulo: "Em entrega",
    variante: "informacao",
  },

  FINALIZADO: {
    rotulo: "Finalizado",
    variante: "sucesso",
  },

  CANCELADO: {
    rotulo: "Cancelado",
    variante: "perigo",
  },

  LIVRE: {
    rotulo: "Livre",
    variante: "sucesso",
  },

  OCUPADA: {
    rotulo: "Ocupada",
    variante: "aviso",
  },

  RESERVADA: {
    rotulo: "Reservada",
    variante: "roxo",
  },

  BLOQUEADO: {
    rotulo: "Bloqueado",
    variante: "perigo",
  },

  DISPONIVEL: {
    rotulo: "Disponível",
    variante: "sucesso",
  },

  INDISPONIVEL: {
    rotulo: "Indisponível",
    variante: "perigo",
  },

  ESTOQUE_BAIXO: {
    rotulo: "Estoque baixo",
    variante: "aviso",
  },

  SEM_ESTOQUE: {
    rotulo: "Sem estoque",
    variante: "perigo",
  },

  PAGO: {
    rotulo: "Pago",
    variante: "sucesso",
  },

  PARCIAL: {
    rotulo: "Parcial",
    variante: "aviso",
  },

  ESTORNADO: {
    rotulo: "Estornado",
    variante: "perigo",
  },

  NAO_VERIFICADO: {
    rotulo: "Não verificado",
    variante: "neutro",
  },
};

// ==================================================
// NORMALIZACAO DO STATUS
// ==================================================

function normalizarStatus(status) {
  if (status === true) {
    return "ATIVO";
  }

  if (status === false) {
    return "INATIVO";
  }

  if (status === null || status === undefined) {
    return "NAO_VERIFICADO";
  }

  const valor = String(status)
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  return valor || "NAO_VERIFICADO";
}

// ==================================================
// FORMATACAO DE STATUS NAO MAPEADOS
// ==================================================

function formatarStatus(status) {
  const texto = status.replace(/_/g, " ").toLowerCase();

  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function StatusBadge({
  status,
  rotulo,
  variante,
  tamanho = "normal",
  icone: Icone,
  mostrarPonto = true,
  className = "",
  title,
  ...props
}) {
  // ==================================================
  // IDENTIFICACAO DO STATUS
  // ==================================================

  const statusNormalizado = normalizarStatus(status);

  const configuracao = Object.hasOwn(STATUS_CONFIG, statusNormalizado)
    ? STATUS_CONFIG[statusNormalizado]
    : {
        rotulo: formatarStatus(statusNormalizado),
        variante: "neutro",
      };

  // ==================================================
  // VALIDACAO DAS CONFIGURACOES
  // ==================================================

  const varianteSolicitada = variante || configuracao.variante;

  const varianteValida = VARIANTES.includes(varianteSolicitada)
    ? varianteSolicitada
    : configuracao.variante;

  const tamanhoValido = TAMANHOS.includes(tamanho) ? tamanho : "normal";

  const texto = rotulo ?? configuracao.rotulo;

  // ==================================================
  // CLASSES DO COMPONENTE
  // ==================================================

  const classes = [
    "ui-status-badge",
    `ui-status-badge-${varianteValida}`,
    `ui-status-badge-${tamanhoValido}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <span
      {...props}
      className={classes}
      title={title ?? texto}
      data-status={statusNormalizado}
    >
      {Icone ? (
        <span className="ui-status-badge-icone" aria-hidden="true">
          <Icone size={14} strokeWidth={2} />
        </span>
      ) : (
        mostrarPonto && (
          <span className="ui-status-badge-ponto" aria-hidden="true" />
        )
      )}

      <span className="ui-status-badge-texto">{texto}</span>
    </span>
  );
}

// ==================================================
// FIM - COMPONENTE STATUS BADGE
// ==================================================
