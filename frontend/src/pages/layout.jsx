import { useEffect, useRef, useState } from "react";

import { Outlet, Navigate, useNavigate, useLocation } from "react-router-dom";

import {
  usuarioLogado,
  estaLogado,
  realizarLogout,
  mensagemErro,
} from "../services/api";

// ==================================================
// COMPONENTES DO LAYOUT
// ==================================================

import Sidebar from "../components/layout/Sidebar";
import Header from "../components/layout/Header";
import Footer from "../components/layout/Footer";

import AssistenteIA from "../components/AssistenteIA/AssistenteIA";

import { obterPaginaAtual } from "../components/layout/menuConfig";

// ==================================================
// HOOKS PERSONALIZADOS
// ==================================================

import useResumoOperacional from "../hooks/useResumoOperacional";
import useEmpresaAtual from "../hooks/useEmpresaAtual";
import useRelogio from "../hooks/useRelogio";

// ==================================================
// ESTILOS
// ==================================================

import "../styles/app.css";

// ==================================================
// CONFIGURACOES DA INTERFACE
// ==================================================

const CHAVE_MENU_RECOLHIDO = "pizzaria.interface.menuRecolhido";

function obterPreferenciaMenu() {
  try {
    return localStorage.getItem(CHAVE_MENU_RECOLHIDO) === "true";
  } catch {
    return false;
  }
}

// ==================================================
// PIZZARIA PDV PRO
// LAYOUT PRINCIPAL ADMINISTRATIVO
// INTEGRACAO DO ASSISTENTE INTELIGENTE
// ==================================================

export default function Layout() {
  const navegar = useNavigate();

  const local = useLocation();

  // ==================================================
  // SESSAO AUTENTICADA
  // ==================================================

  const usuario = usuarioLogado();

  const autenticado = Boolean(estaLogado() && usuario);

  // ==================================================
  // ESTADOS DA INTERFACE
  // ==================================================

  const [menuAberto, setMenuAberto] = useState(false);

  const [menuRecolhido, setMenuRecolhido] = useState(obterPreferenciaMenu);

  const [saindo, setSaindo] = useState(false);

  const [erroLogout, setErroLogout] = useState("");

  // ==================================================
  // REFERENCIAS E CONTROLES
  // ==================================================

  const bloqueioLogout = useRef(false);

  const componenteAtivo = useRef(true);

  const areaConteudoRef = useRef(null);

  // ==================================================
  // CONTROLE DO CICLO DE VIDA
  // ==================================================

  useEffect(() => {
    componenteAtivo.current = true;

    return () => {
      componenteAtivo.current = false;
    };
  }, []);

  // ==================================================
  // INFORMACOES DA PAGINA
  // ==================================================

  const paginaAtual = obterPaginaAtual(local.pathname);

  const rotasGestao = [
    "/dashboard",
    "/produtos",
    "/categorias",
    "/estoque",
    "/relatorios",
    "/empresa",
    "/impressora",
  ];

  const temaGestaoClaro = rotasGestao.some(
    (rota) => local.pathname === rota || local.pathname.startsWith(`${rota}/`),
  );

  // ==================================================
  // RELOGIO
  // ==================================================

  const agora = useRelogio(30000);

  // ==================================================
  // CONSULTAS OPERACIONAIS
  // ==================================================

  const consultasHabilitadas = autenticado && !saindo;

  // ==================================================
  // EMPRESA AUTENTICADA
  // ==================================================

  const { nomeEmpresa } = useEmpresaAtual({
    caminho: local.pathname,

    habilitado: consultasHabilitadas,
  });

  // ==================================================
  // RESUMO OPERACIONAL
  // ==================================================

  const { resumo, caixaAberto } = useResumoOperacional({
    caminho: local.pathname,

    habilitado: consultasHabilitadas,
  });

  // ==================================================
  // CONTROLE DO MENU LATERAL MOBILE
  // ==================================================

  function abrirMenu() {
    if (bloqueioLogout.current || !estaLogado()) {
      return;
    }

    setMenuAberto(true);
  }

  function fecharMenu() {
    setMenuAberto(false);
  }

  // ==================================================
  // CONTROLE DO MENU RETRATIL
  // ==================================================

  function alternarRecolhimentoMenu() {
    if (bloqueioLogout.current || !estaLogado()) {
      return;
    }

    setMenuRecolhido((estadoAtual) => !estadoAtual);
  }

  // ==================================================
  // PERSISTENCIA DA PREFERENCIA VISUAL
  // ==================================================

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_MENU_RECOLHIDO, String(menuRecolhido));
    } catch {
      // A indisponibilidade do armazenamento local
      // nao deve impedir a utilizacao do sistema.
    }
  }, [menuRecolhido]);

  // ==================================================
  // CONTROLE DE NAVEGACAO E ROLAGEM
  // ==================================================

  useEffect(() => {
    setMenuAberto(false);

    if (areaConteudoRef.current) {
      areaConteudoRef.current.scrollTop = 0;
      areaConteudoRef.current.scrollLeft = 0;
    }
  }, [local.pathname]);

  // ==================================================
  // CONTROLE DO TECLADO
  // ==================================================

  useEffect(() => {
    if (!menuAberto) {
      return;
    }

    function controlarTeclado(evento) {
      if (evento.key === "Escape") {
        setMenuAberto(false);
      }
    }

    window.addEventListener("keydown", controlarTeclado);

    return () => {
      window.removeEventListener("keydown", controlarTeclado);
    };
  }, [menuAberto]);

  // ==================================================
  // ENCERRAMENTO SEGURO DA SESSAO
  // ==================================================

  async function sair() {
    if (bloqueioLogout.current) {
      return;
    }

    bloqueioLogout.current = true;

    setErroLogout("");

    setSaindo(true);

    try {
      await realizarLogout();

      if (componenteAtivo.current) {
        navegar("/login", {
          replace: true,
        });
      }
    } catch (erro) {
      if (componenteAtivo.current) {
        setErroLogout(mensagemErro(erro));
      }
    } finally {
      bloqueioLogout.current = false;

      if (componenteAtivo.current) {
        setSaindo(false);
      }
    }
  }

  // ==================================================
  // PROTECAO DA INTERFACE
  // ==================================================

  if (!autenticado && !saindo) {
    return <Navigate to="/login" replace />;
  }

  // ==================================================
  // ESTRUTURA PRINCIPAL ADMINISTRATIVA
  // ==================================================

  return (
    <div
      data-tema={temaGestaoClaro ? "gestao-claro" : undefined}
      className={[
        "app-shell",
        "app-shell-administrativo",
        menuRecolhido ? "app-menu-recolhido" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* MENU LATERAL */}

      <Sidebar
        nomeEmpresa={nomeEmpresa}
        usuario={usuario || {}}
        aberto={menuAberto}
        recolhido={menuRecolhido}
        aoAlternarRecolhimento={alternarRecolhimentoMenu}
        aoFechar={fecharMenu}
        aoSair={sair}
        saindo={saindo}
        erroLogout={erroLogout}
      />

      {/* AREA PRINCIPAL */}

      <main
        className="app-conteudo"
        aria-busy={saindo}
        inert={saindo ? true : undefined}
      >
        {/* CABECALHO ADMINISTRATIVO */}

        <div className="app-cabecalho-fixo">
          <Header
            nomeEmpresa={nomeEmpresa}
            titulo={paginaAtual.rotulo}
            descricao={paginaAtual.descricao}
            agora={agora}
            caixaAberto={caixaAberto}
            menuAberto={menuAberto}
            aoAbrirMenu={abrirMenu}
          />
        </div>

        {/* AREA DE TRABALHO INDEPENDENTE */}

        <div
          id="app-area-trabalho"
          className="app-pagina app-area-trabalho"
          ref={areaConteudoRef}
          role="region"
          aria-label={paginaAtual.rotulo}
        >
          <Outlet />
        </div>

        {/* RODAPE OPERACIONAL */}

        <div className="app-rodape-fixo">
          <Footer
            usuario={usuario || {}}
            caixaAberto={caixaAberto}
            resumo={resumo}
          />
        </div>
      </main>

      {/* ============================================
          ASSISTENTE INTELIGENTE - RAG
      ============================================ */}

      {autenticado && !saindo && <AssistenteIA />}
    </div>
  );
}

// ==================================================
// FIM - LAYOUT PRINCIPAL ADMINISTRATIVO
// ==================================================
