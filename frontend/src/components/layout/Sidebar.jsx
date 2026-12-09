import { NavLink } from "react-router-dom";

import { Pizza, LogOut, X, PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { obterMenuPorPerfil, normalizarPerfil } from "./menuConfig";

// ==================================================
// PIZZARIA PDV PRO - SIDEBAR
// ETAPA 14.04.4.1 - MENU RETRATIL
// ==================================================

const PERFIS = {
  ADMIN: "Administrador",
  GERENTE: "Gerente",
  ATENDENTE: "Atendente",
  COZINHA: "Cozinha",
};

export default function Sidebar({
  nomeEmpresa = "Pizzaria PDV Pro",
  usuario = {},
  aberto = false,
  recolhido = false,
  aoAlternarRecolhimento,
  aoFechar,
  aoSair,
  saindo = false,
  erroLogout = "",
}) {
  // ==================================================
  // IDENTIFICACAO DO USUARIO
  // ==================================================

  const nomeUsuario =
    usuario.nome || usuario.email || usuario.usuario || "Usuário";

  const perfilUsuario = normalizarPerfil(usuario.perfil);

  const perfil = PERFIS[perfilUsuario] || "Operador";

  const inicial = String(nomeUsuario).charAt(0).toUpperCase();

  // ==================================================
  // MENU PERSONALIZADO POR PERFIL
  // ==================================================

  const menuPermitido = obterMenuPorPerfil(perfilUsuario);

  // ==================================================
  // CONTROLE DO MENU RETRATIL
  // ==================================================

  const rotuloAlternancia = recolhido
    ? "Expandir menu lateral"
    : "Recolher menu lateral";

  const IconeAlternancia = recolhido ? PanelLeftOpen : PanelLeftClose;

  function alternarMenu() {
    if (saindo) {
      return;
    }

    aoAlternarRecolhimento?.();
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <>
      {/* SOBREPOSICAO MOBILE */}

      {aberto && (
        <button
          type="button"
          className="app-sidebar-overlay"
          onClick={aoFechar}
          aria-label="Fechar menu"
        />
      )}

      <aside
        id="menu-lateral"
        className={[
          "app-lateral",
          aberto ? "aberto" : "",
          recolhido ? "app-lateral-recolhido" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-label="Menu lateral administrativo"
      >
        {/* IDENTIDADE VISUAL */}

        <div className="app-lateral-marca">
          <div className="app-lateral-logo" title={nomeEmpresa}>
            <Pizza size={28} strokeWidth={2} aria-hidden="true" />
          </div>

          <div className="app-lateral-assinatura">
            <strong title={nomeEmpresa}>{nomeEmpresa}</strong>

            <small>GESTÃO COMERCIAL</small>
          </div>

          <button
            type="button"
            className="app-sidebar-fechar"
            onClick={aoFechar}
            aria-label="Fechar menu lateral"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* CONTROLE DE EXPANSAO E RECOLHIMENTO */}

        {typeof aoAlternarRecolhimento === "function" && (
          <div className="app-sidebar-controle">
            <button
              type="button"
              className="app-sidebar-retrair"
              onClick={alternarMenu}
              disabled={saindo}
              title={rotuloAlternancia}
              aria-label={rotuloAlternancia}
              aria-expanded={!recolhido}
              aria-controls="app-menu-principal"
            >
              <IconeAlternancia
                size={19}
                strokeWidth={1.8}
                aria-hidden="true"
              />

              <span className="app-sidebar-retrair-texto">
                {recolhido ? "Expandir menu" : "Recolher menu"}
              </span>
            </button>
          </div>
        )}

        {/* NAVEGACAO POR PERFIL */}

        <nav
          id="app-menu-principal"
          className="app-lateral-menu"
          aria-label="Menu principal"
        >
          {menuPermitido.map((secao) => (
            <div className="app-menu-grupo" key={secao.titulo}>
              <p className="app-secao">{secao.titulo}</p>

              {secao.itens.map((item) => {
                const Icone = item.icone;

                return (
                  <NavLink
                    key={item.para}
                    to={item.para}
                    onClick={(evento) => {
                      if (saindo) {
                        evento.preventDefault();
                        return;
                      }

                      aoFechar?.();
                    }}
                    title={`${item.rotulo} — ${item.descricao}`}
                    aria-label={item.rotulo}
                    aria-disabled={saindo || undefined}
                    tabIndex={saindo ? -1 : undefined}
                    className={({ isActive }) =>
                      "app-lateral-item" + (isActive ? " ativo" : "")
                    }
                  >
                    <span className="app-lateral-icone">
                      <Icone size={20} strokeWidth={1.8} aria-hidden="true" />
                    </span>

                    <span className="app-lateral-texto">{item.rotulo}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* USUARIO AUTENTICADO */}

        <div className="app-lateral-pe">
          <div
            className="app-usuario-caixa"
            title={`${nomeUsuario} — ${perfil}`}
          >
            <span className="app-usuario-inicial">{inicial}</span>

            <div className="app-usuario-dados">
              <strong title={nomeUsuario}>{nomeUsuario}</strong>

              <small>{perfil}</small>
            </div>

            <span className="app-usuario-online" title="Sessão ativa" />
          </div>

          {/* ERRO AO ENCERRAR SESSAO */}

          {erroLogout && (
            <div className="aviso aviso-erro" role="alert">
              {erroLogout}
            </div>
          )}

          {/* ENCERRAMENTO DA SESSAO */}

          <button
            type="button"
            className="app-botao-sair"
            onClick={aoSair}
            disabled={saindo}
            title={saindo ? "Encerrando sessão..." : "Sair do sistema"}
            aria-label={saindo ? "Encerrando sessão..." : "Sair do sistema"}
          >
            <LogOut size={18} aria-hidden="true" />

            <span>{saindo ? "Encerrando sessão..." : "Sair do sistema"}</span>
          </button>

          <div className="app-versao">PIZZARIA PDV PRO</div>
        </div>
      </aside>
    </>
  );
}

// ==================================================
// FIM - MENU LATERAL ADMINISTRATIVO
// ==================================================
