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
// PIZZARIA PDV PRO
// LAYOUT PRINCIPAL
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

  const [saindo, setSaindo] = useState(false);

  const [erroLogout, setErroLogout] = useState("");

  const bloqueioLogout = useRef(false);

  const componenteAtivo = useRef(true);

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
  // CONTROLE DO MENU LATERAL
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
  // FECHAR MENU AO ALTERAR A ROTA
  // ==================================================

  useEffect(() => {
    setMenuAberto(false);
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
  // ESTRUTURA PRINCIPAL
  // ==================================================

  return (
    <div className="app-shell">
      {/* MENU LATERAL */}

      <Sidebar
        nomeEmpresa={nomeEmpresa}
        usuario={usuario || {}}
        aberto={menuAberto}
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
        {/* CABECALHO */}

        <Header
          nomeEmpresa={nomeEmpresa}
          titulo={paginaAtual.rotulo}
          descricao={paginaAtual.descricao}
          agora={agora}
          caixaAberto={caixaAberto}
          menuAberto={menuAberto}
          aoAbrirMenu={abrirMenu}
        />

        {/* CONTEUDO DAS PAGINAS */}

        <div className="app-pagina">
          <Outlet />
        </div>

        {/* RODAPE OPERACIONAL */}

        <Footer
          usuario={usuario || {}}
          caixaAberto={caixaAberto}
          resumo={resumo}
        />
      </main>
    </div>
  );
}

// ==================================================
// FIM - LAYOUT PRINCIPAL
// ==================================================
