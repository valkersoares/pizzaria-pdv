import {
  Menu,
  Store,
  UserRound,
  CalendarDays,
  Clock3,
  Wallet,
  ShoppingCart,
  UtensilsCrossed,
  Bike,
  PackageCheck,
  Maximize,
  Minimize,
  RefreshCw,
  CircleAlert,
} from "lucide-react";

// ==================================================
// PIZZARIA PDV PRO
// CABECALHO OPERACIONAL
// ==================================================

const MODULOS = {
  BALCAO: {
    titulo: "Frente de caixa",
    descricao: "Atendimento balcão",
    icone: ShoppingCart,
  },

  MESA: {
    titulo: "Atendimento por mesas",
    descricao: "Gerenciamento de mesas e comandas",
    icone: UtensilsCrossed,
  },

  DELIVERY: {
    titulo: "Delivery",
    descricao: "Atendimento e pedidos para entrega",
    icone: Bike,
  },

  RETIRADA: {
    titulo: "Retirada de pedidos",
    descricao: "Pedidos aguardando retirada",
    icone: PackageCheck,
  },

  CAIXA: {
    titulo: "Operações de caixa",
    descricao: "Controle financeiro operacional",
    icone: Wallet,
  },
};

// ==================================================
// FORMATACAO DE DATA E HORA
// ==================================================

function formatarData(valor) {
  if (!valor) return "--/--/----";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "--/--/----";
  }

  return data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatarHora(valor) {
  if (!valor) return "--:--";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "--:--";
  }

  return data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function PdvHeader({
  nomeEmpresa = "Pizzaria PDV Pro",
  usuario = {},
  moduloAtivo = "BALCAO",
  agora = null,
  caixaAberto = null,
  telaCheia = false,
  suportaTelaCheia = false,
  menuAberto = false,
  atualizando = false,
  bloqueado = false,
  aoAbrirMenu,
  aoAlternarTelaCheia,
  aoAtualizar,
}) {
  // ==================================================
  // IDENTIFICACAO DO MODULO
  // ==================================================

  const modulo = MODULOS[moduloAtivo] || MODULOS.BALCAO;

  const IconeModulo = modulo.icone;

  // ==================================================
  // IDENTIFICACAO DO OPERADOR
  // ==================================================

  const nomeOperador =
    usuario?.nome || usuario?.email || usuario?.usuario || "Operador";

  // ==================================================
  // SITUACAO DO CAIXA
  // ==================================================

  const situacaoCaixa =
    caixaAberto === true
      ? {
          texto: "Caixa aberto",
          classe: "pdvo-caixa-aberto",
          icone: Wallet,
        }
      : caixaAberto === false
        ? {
            texto: "Caixa fechado",
            classe: "pdvo-caixa-fechado",
            icone: Wallet,
          }
        : {
            texto: "Caixa não verificado",
            classe: "pdvo-caixa-indefinido",
            icone: CircleAlert,
          };

  const IconeCaixa = situacaoCaixa.icone;

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <header className="pdvo-header">
      {/* IDENTIFICACAO DO MODULO */}

      <div className="pdvo-header-esquerda">
        <button
          type="button"
          className="pdvo-header-menu"
          title="Abrir menu operacional"
          aria-label="Abrir menu operacional"
          aria-expanded={menuAberto}
          disabled={bloqueado || typeof aoAbrirMenu !== "function"}
          onClick={aoAbrirMenu}
        >
          <Menu size={24} />
        </button>

        <div className="pdvo-header-modulo-icone">
          <IconeModulo size={27} strokeWidth={1.8} />
        </div>

        <div className="pdvo-header-titulos">
          <h1>{modulo.titulo}</h1>

          <span>{modulo.descricao}</span>
        </div>
      </div>

      {/* IDENTIFICACAO DA EMPRESA */}

      <div className="pdvo-header-empresa">
        <div className="pdvo-header-info-icone">
          <Store size={21} strokeWidth={1.8} />
        </div>

        <div className="pdvo-header-info-texto">
          <small>Estabelecimento</small>

          <strong title={nomeEmpresa}>{nomeEmpresa}</strong>
        </div>
      </div>

      {/* INFORMACOES OPERACIONAIS */}

      <div className="pdvo-header-direita">
        {/* OPERADOR */}

        <div className="pdvo-header-operador">
          <UserRound size={20} strokeWidth={1.8} />

          <div className="pdvo-header-info-texto">
            <small>Operador</small>

            <strong title={nomeOperador}>{nomeOperador}</strong>
          </div>
        </div>

        {/* DATA E HORA */}

        <div className="pdvo-header-relogio">
          <div className="pdvo-header-data">
            <CalendarDays size={15} />

            <span>{formatarData(agora)}</span>
          </div>

          <div className="pdvo-header-hora">
            <Clock3 size={16} />

            <strong>{formatarHora(agora)}</strong>
          </div>
        </div>

        {/* STATUS DO CAIXA */}

        <div
          className={"pdvo-header-caixa " + situacaoCaixa.classe}
          role="status"
          title={situacaoCaixa.texto}
        >
          <IconeCaixa size={19} strokeWidth={1.8} />

          <span className="pdvo-header-status-ponto" />

          <strong>{situacaoCaixa.texto}</strong>
        </div>

        {/* ACOES RAPIDAS */}

        <div className="pdvo-header-acoes">
          {/* ATUALIZAR */}

          <button
            type="button"
            className="pdvo-header-botao"
            title="Atualizar informações"
            aria-label="Atualizar informações"
            aria-busy={atualizando}
            disabled={
              bloqueado || atualizando || typeof aoAtualizar !== "function"
            }
            onClick={aoAtualizar}
          >
            <RefreshCw
              size={20}
              className={atualizando ? "pdvo-header-carregando" : ""}
            />
          </button>

          {/* TELA CHEIA */}

          {suportaTelaCheia && (
            <button
              type="button"
              className="pdvo-header-botao"
              title={telaCheia ? "Sair da tela cheia" : "Ativar tela cheia"}
              aria-label={
                telaCheia ? "Sair da tela cheia" : "Ativar tela cheia"
              }
              aria-pressed={telaCheia}
              disabled={bloqueado || typeof aoAlternarTelaCheia !== "function"}
              onClick={aoAlternarTelaCheia}
            >
              {telaCheia ? <Minimize size={21} /> : <Maximize size={21} />}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

// ==================================================
// FIM - CABECALHO OPERACIONAL
// ==================================================
