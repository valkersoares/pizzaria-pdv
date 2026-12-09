import { Menu, CalendarDays, Clock3, Wallet } from "lucide-react";

import { dataBrasil, horaBrasil } from "../../utils/formatadores";

// ==================================================
// PIZZARIA PDV PRO - HEADER GLOBAL COMPACTO
// ==================================================

export default function Header({
  nomeEmpresa = "Pizzaria PDV Pro",
  titulo = "Painel",
  descricao = "",
  agora = new Date(),
  caixaAberto = null,
  menuAberto = false,
  aoAbrirMenu,
}) {
  const statusCaixa =
    caixaAberto === null ? "indefinido" : caixaAberto ? "on" : "off";

  const textoCaixa =
    caixaAberto === null
      ? "Caixa indisponível"
      : caixaAberto
        ? "Caixa aberto"
        : "Caixa fechado";

  return (
    <header className="app-topo app-topo-compacto">
      {/* IDENTIFICAÇÃO DA PÁGINA */}

      <div className="app-topo-principal">
        <button
          type="button"
          className="app-menu-toggle"
          onClick={aoAbrirMenu}
          aria-label="Abrir menu lateral"
          aria-controls="menu-lateral"
          aria-expanded={menuAberto}
        >
          <Menu size={20} />
        </button>

        <div className="app-topo-titulo" title={descricao || nomeEmpresa}>
          <h1 className="app-nome-empresa">{titulo}</h1>
        </div>
      </div>

      {/* INFORMAÇÕES OPERACIONAIS */}

      <div className="app-topo-lado">
        <div className="app-data">
          <div className="app-data-linha">
            <CalendarDays size={15} />

            <span>{dataBrasil(agora)}</span>
          </div>

          <div className="app-hora-linha">
            <Clock3 size={15} />

            <span>{horaBrasil(agora)}</span>
          </div>
        </div>

        <div className={`app-selo ${statusCaixa}`} role="status">
          <Wallet size={16} />

          <i aria-hidden="true" />

          <span>{textoCaixa}</span>
        </div>
      </div>
    </header>
  );
}
