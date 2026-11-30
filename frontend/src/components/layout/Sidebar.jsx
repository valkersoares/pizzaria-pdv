import { NavLink } from "react-router-dom";

import { Pizza, LogOut, X } from "lucide-react";

import { obterMenuPorPerfil, normalizarPerfil } from "./menuConfig";

// ==================================================
// PIZZARIA PDV PRO - SIDEBAR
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
        className={`app-lateral ${aberto ? "aberto" : ""}`}
      >
        {/* IDENTIDADE VISUAL */}

        <div className="app-lateral-marca">
          <div className="app-lateral-logo">
            <Pizza size={28} strokeWidth={2} />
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
            <X size={20} />
          </button>
        </div>

        {/* NAVEGACAO POR PERFIL */}

        <nav className="app-lateral-menu" aria-label="Menu principal">
          {menuPermitido.map((secao) => (
            <div className="app-menu-grupo" key={secao.titulo}>
              <p className="app-secao">{secao.titulo}</p>

              {secao.itens.map((item) => {
                const Icone = item.icone;

                return (
                  <NavLink
                    key={item.para}
                    to={item.para}
                    onClick={aoFechar}
                    title={item.descricao}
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
          <div className="app-usuario-caixa">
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
          >
            <LogOut size={18} />

            <span>{saindo ? "Encerrando sessão..." : "Sair do sistema"}</span>
          </button>

          <div className="app-versao">PIZZARIA PDV PRO</div>
        </div>
      </aside>
    </>
  );
}
