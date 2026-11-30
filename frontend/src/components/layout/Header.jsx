import {
  Menu,
  CalendarDays,
  Clock3,
  Wallet,
} from "lucide-react";

import {
  dataBrasil,
  horaBrasil,
} from "../../utils/formatadores";

// ==================================================
// PIZZARIA PDV PRO - HEADER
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
    caixaAberto === null
      ? "indefinido"
      : caixaAberto
        ? "on"
        : "off";

  const textoCaixa =
    caixaAberto === null
      ? "Caixa indisponível"
      : caixaAberto
        ? "Caixa aberto"
        : "Caixa fechado";

  return (
    <header className="app-topo">

      {/* IDENTIFICACAO DA PAGINA */}

      <div className="app-topo-principal">

        <button
          type="button"
          className="app-menu-toggle"
          onClick={aoAbrirMenu}
          aria-label="Abrir menu lateral"
          aria-controls="menu-lateral"
          aria-expanded={menuAberto}
        >
          <Menu size={24} />
        </button>

        <div className="app-topo-titulo">

          <div className="app-topo-empresa">
            {nomeEmpresa}
          </div>

          <h1 className="app-nome-empresa">
            {titulo}
          </h1>

          {descricao && (
            <small>{descricao}</small>
          )}

        </div>

      </div>

      {/* INFORMACOES OPERACIONAIS */}

      <div className="app-topo-lado">

        <div className="app-data">

          <div className="app-data-linha">
            <CalendarDays size={16} />

            <span>
              {dataBrasil(agora)}
            </span>
          </div>

          <div className="app-hora-linha">
            <Clock3 size={14} />

            <small>
              {horaBrasil(agora)}
            </small>
          </div>

        </div>

        <div
          className={`app-selo ${statusCaixa}`}
          role="status"
        >
          <Wallet size={17} />

          <i aria-hidden="true" />

          <span>{textoCaixa}</span>

        </div>

      </div>

    </header>
  );
}