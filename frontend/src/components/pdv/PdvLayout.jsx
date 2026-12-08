import { useEffect, useCallback, useRef, useState } from "react";

import { Outlet, Navigate, useNavigate, useLocation } from "react-router-dom";

import {
  usuarioLogado,
  estaLogado,
  realizarLogout,
  mensagemErro,
  caixaApi,
} from "../../services/api";

import { podeAcessarRota } from "../layout/menuConfig";

import useEmpresaAtual from "../../hooks/useEmpresaAtual";
import useRelogio from "../../hooks/useRelogio";

import PdvSidebar from "./PdvSidebar";
import PdvHeader from "./PdvHeader";

import "../../styles/pdv-layout.css";

// ==================================================
// PIZZARIA PDV PRO
// LAYOUT OPERACIONAL
// ==================================================

const MODULOS_VALIDOS = ["BALCAO", "MESA", "DELIVERY", "RETIRADA"];

// ==================================================
// MODULO INICIAL
// ==================================================

function obterModuloInicial() {
  try {
    const modo = sessionStorage.getItem("pizzaria.pdv.modo");

    const aba = sessionStorage.getItem("pizzaria.pdv.abaBalcao");

    if (modo === "BALCAO" && aba === "RETIRADA") {
      return "RETIRADA";
    }

    if (MODULOS_VALIDOS.includes(modo)) {
      return modo;
    }
  } catch {
    // Continua com o modulo padrao.
  }

  return "BALCAO";
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function PdvLayout() {
  const navegar = useNavigate();
  const local = useLocation();

  // ==================================================
  // SESSAO
  // ==================================================

  const usuario = usuarioLogado();

  const autenticado = Boolean(estaLogado() && usuario);

  // ==================================================
  // ESTADOS OPERACIONAIS
  // ==================================================

  const [modulo, setModulo] = useState(obterModuloInicial);

  const [menuAberto, setMenuAberto] = useState(false);

  const [caixaAberto, setCaixaAberto] = useState(null);

  const [quantidadeRetirada, setQuantidadeRetirada] = useState(0);

  const [atualizando, setAtualizando] = useState(false);

  const [erroOperacional, setErroOperacional] = useState("");

  const [telaCheia, setTelaCheia] = useState(false);

  const [operacaoBloqueada, setOperacaoBloqueada] = useState(false);

  const [pedidoPendente, setPedidoPendente] = useState(false);

  const [saindo, setSaindo] = useState(false);

  const [erroLogout, setErroLogout] = useState("");

  const [versaoAtualizacao, setVersaoAtualizacao] = useState(0);

  // ==================================================
  // REFERENCIAS DE CONTROLE
  // ==================================================

  const componenteAtivo = useRef(true);

  const bloqueioLogout = useRef(false);

  const bloqueioAtualizacao = useRef(false);

  const shellRef = useRef(null);

  const consultaCaixaRef = useRef(0);

  // ==================================================
  // MODULO ATIVO
  // ==================================================

  const moduloAtivo = local.pathname === "/caixa" ? "CAIXA" : modulo;

  // ==================================================
  // CICLO DE VIDA
  // ==================================================

  useEffect(() => {
    componenteAtivo.current = true;

    return () => {
      componenteAtivo.current = false;
      consultaCaixaRef.current += 1;
      bloqueioAtualizacao.current = false;
    };
  }, []);

  // ==================================================
  // RELOGIO
  // ==================================================

  const agora = useRelogio(1000);

  // ==================================================
  // EMPRESA AUTENTICADA
  // ==================================================

  const { nomeEmpresa } = useEmpresaAtual({
    caminho: local.pathname,
    habilitado: autenticado && !saindo,
  });

  // ==================================================
  // CONSULTA DA SITUACAO DO CAIXA
  // ==================================================

  const consultarCaixa = useCallback(async () => {
    if (
      !estaLogado() ||
      bloqueioLogout.current ||
      bloqueioAtualizacao.current
    ) {
      return false;
    }

    bloqueioAtualizacao.current = true;

    const consulta = ++consultaCaixaRef.current;

    setAtualizando(true);

    try {
      const resposta = await caixaApi.turno();

      if (!componenteAtivo.current || consulta !== consultaCaixaRef.current) {
        return false;
      }

      if (typeof resposta?.turnoAberto !== "boolean") {
        throw new Error("Não foi possível identificar a situação do caixa.");
      }

      setCaixaAberto(resposta.turnoAberto);

      setErroOperacional("");

      return true;
    } catch (erro) {
      if (componenteAtivo.current && consulta === consultaCaixaRef.current) {
        setCaixaAberto(null);

        setErroOperacional(mensagemErro(erro));
      }

      return false;
    } finally {
      if (consulta === consultaCaixaRef.current) {
        bloqueioAtualizacao.current = false;

        if (componenteAtivo.current) {
          setAtualizando(false);
        }
      }
    }
  }, []);

  // ==================================================
  // ATUALIZACAO AUTOMATICA
  // ==================================================

  useEffect(() => {
    if (!autenticado || saindo) {
      return;
    }

    consultarCaixa();

    const intervalo = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        consultarCaixa();
      }
    }, 30000);

    function atualizarAoRetornar() {
      if (document.visibilityState === "visible") {
        consultarCaixa();
      }
    }

    document.addEventListener("visibilitychange", atualizarAoRetornar);

    return () => {
      window.clearInterval(intervalo);

      document.removeEventListener("visibilitychange", atualizarAoRetornar);
    };
  }, [autenticado, saindo, consultarCaixa, local.pathname]);

  // ==================================================
  // ATUALIZACAO MANUAL
  // ==================================================

  async function atualizarInformacoes() {
    if (
      operacaoBloqueada ||
      bloqueioLogout.current ||
      bloqueioAtualizacao.current
    ) {
      return;
    }

    await consultarCaixa();

    if (componenteAtivo.current) {
      setVersaoAtualizacao((anterior) => anterior + 1);
    }
  }

  // ==================================================
  // PROTECAO DE PEDIDOS PENDENTES
  // ==================================================

  function confirmarSaidaOperacional() {
    if (operacaoBloqueada || bloqueioLogout.current) {
      return false;
    }

    if (!pedidoPendente) {
      return true;
    }

    return window.confirm(
      "Existem alterações não salvas no pedido atual. " +
        "Deseja continuar e descartar essas alterações?",
    );
  }

  // ==================================================
  // PROTECAO CONTRA FECHAMENTO DA PAGINA
  // ==================================================

  useEffect(() => {
    if (!pedidoPendente && !operacaoBloqueada) {
      return;
    }

    function impedirSaida(evento) {
      evento.preventDefault();
      evento.returnValue = "";
    }

    window.addEventListener("beforeunload", impedirSaida);

    return () => {
      window.removeEventListener("beforeunload", impedirSaida);
    };
  }, [pedidoPendente, operacaoBloqueada]);

  // ==================================================
  // NAVEGACAO ENTRE MODULOS
  // ==================================================

  function selecionarModulo(novoModulo) {
    if (novoModulo === moduloAtivo) {
      setMenuAberto(false);
      return;
    }

    const rota = novoModulo === "CAIXA" ? "/caixa" : "/pdv";

    if (!podeAcessarRota(rota, usuario?.perfil)) {
      return;
    }

    if (novoModulo !== "CAIXA" && !MODULOS_VALIDOS.includes(novoModulo)) {
      return;
    }

    if (!confirmarSaidaOperacional()) {
      return;
    }

    setPedidoPendente(false);
    setMenuAberto(false);

    if (novoModulo === "CAIXA") {
      navegar("/caixa");
      return;
    }

    setModulo(novoModulo);

    try {
      sessionStorage.setItem(
        "pizzaria.pdv.modo",
        novoModulo === "RETIRADA" ? "BALCAO" : novoModulo,
      );

      sessionStorage.setItem(
        "pizzaria.pdv.abaBalcao",
        novoModulo === "RETIRADA" ? "RETIRADA" : "ATENDER",
      );
    } catch {
      // A navegacao continua sem armazenamento.
    }

    if (local.pathname !== "/pdv") {
      navegar("/pdv");
    }
  }

  // ==================================================
  // RETORNO A ADMINISTRACAO
  // ==================================================

  async function voltarAdministracao() {
    if (!podeAcessarRota("/dashboard", usuario?.perfil)) {
      return;
    }

    if (!confirmarSaidaOperacional()) {
      return;
    }

    setPedidoPendente(false);

    await sairTelaCheia();

    navegar("/dashboard");
  }

  // ==================================================
  // CONTROLE DO MENU
  // ==================================================

  function abrirMenu() {
    if (!saindo && !operacaoBloqueada) {
      setMenuAberto(true);
    }
  }

  function fecharMenu() {
    setMenuAberto(false);
  }

  useEffect(() => {
    setMenuAberto(false);
  }, [local.pathname]);

  useEffect(() => {
    if (!menuAberto) return;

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
  // TELA CHEIA
  // ==================================================

  const suportaTelaCheia =
    typeof document !== "undefined" &&
    document.fullscreenEnabled === true &&
    typeof document.documentElement.requestFullscreen === "function";

  useEffect(() => {
    function sincronizarTelaCheia() {
      setTelaCheia(Boolean(document.fullscreenElement));
    }

    sincronizarTelaCheia();

    document.addEventListener("fullscreenchange", sincronizarTelaCheia);

    return () => {
      document.removeEventListener("fullscreenchange", sincronizarTelaCheia);
    };
  }, []);

  async function sairTelaCheia() {
    try {
      if (
        document.fullscreenElement &&
        typeof document.exitFullscreen === "function"
      ) {
        await document.exitFullscreen();
      }
    } catch {
      // A navegacao nao depende da tela cheia.
    }
  }

  async function alternarTelaCheia() {
    if (!suportaTelaCheia || saindo || operacaoBloqueada) {
      return;
    }

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setErroOperacional("Não foi possível alterar o modo de tela cheia.");
    }
  }

  // ==================================================
  // ENCERRAMENTO SEGURO DA SESSAO
  // ==================================================

  async function sair() {
    if (bloqueioLogout.current) {
      return;
    }

    if (!confirmarSaidaOperacional()) {
      return;
    }

    bloqueioLogout.current = true;

    consultaCaixaRef.current += 1;
    bloqueioAtualizacao.current = false;
    setAtualizando(false);

    setErroLogout("");
    setSaindo(true);

    try {
      await realizarLogout();

      await sairTelaCheia();

      if (componenteAtivo.current) {
        setPedidoPendente(false);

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
  // CONTEXTO COMPARTILHADO COM O PDV
  // ==================================================

  const contextoOperacional = {
    moduloAtivo,
    selecionarModulo,

    usuario,
    nomeEmpresa,
    caixaAberto,

    consultarCaixa,

    quantidadeRetirada,
    setQuantidadeRetirada,

    pedidoPendente,
    setPedidoPendente,

    operacaoBloqueada,
    setOperacaoBloqueada,

    versaoAtualizacao,

    telaCheia,
  };

  // ==================================================
  // PROTECAO DA INTERFACE
  // ==================================================

  if (!autenticado && !saindo) {
    return <Navigate to="/login" replace />;
  }

  // ==================================================
  // ESTRUTURA OPERACIONAL
  // ==================================================

  return (
    <div
      ref={shellRef}
      className={"pdvo-shell" + (telaCheia ? " pdvo-tela-cheia" : "")}
    >
      {/* MENU LATERAL OPERACIONAL */}

      <PdvSidebar
        moduloAtivo={moduloAtivo}
        usuario={usuario || {}}
        nomeEmpresa={nomeEmpresa}
        quantidadeRetirada={quantidadeRetirada}
        aberto={menuAberto}
        bloqueado={operacaoBloqueada}
        saindo={saindo}
        erroLogout={erroLogout}
        aoSelecionar={selecionarModulo}
        aoVoltar={voltarAdministracao}
        aoSair={sair}
        aoFechar={fecharMenu}
      />

      {/* AREA PRINCIPAL */}

      <main
        className="pdvo-principal"
        aria-busy={saindo}
        inert={saindo ? true : undefined}
      >
        {/* CABECALHO OPERACIONAL */}

        <PdvHeader
          nomeEmpresa={nomeEmpresa}
          usuario={usuario || {}}
          moduloAtivo={moduloAtivo}
          agora={agora}
          caixaAberto={caixaAberto}
          telaCheia={telaCheia}
          suportaTelaCheia={suportaTelaCheia}
          menuAberto={menuAberto}
          atualizando={atualizando}
          bloqueado={operacaoBloqueada || saindo}
          aoAbrirMenu={abrirMenu}
          aoAlternarTelaCheia={alternarTelaCheia}
          aoAtualizar={atualizarInformacoes}
        />

        {/* AVISOS OPERACIONAIS */}

        {erroOperacional && (
          <div className="pdvo-aviso" role="alert">
            <span>{erroOperacional}</span>

            <button
              type="button"
              onClick={() => setErroOperacional("")}
              aria-label="Fechar aviso"
            >
              ×
            </button>
          </div>
        )}

        {/* CONTEUDO OPERACIONAL */}

        <section className="pdvo-conteudo">
          <Outlet context={contextoOperacional} />
        </section>

        {/* RODAPE OPERACIONAL */}

        <footer className="pdvo-footer">
          <div className="pdvo-footer-identidade">
            <strong>PIZZARIA PDV PRO</strong>
            <span>Ambiente operacional</span>
          </div>

          <div className="pdvo-footer-operador">
            Operador:{" "}
            <strong>{usuario?.nome || usuario?.email || "Operador"}</strong>
          </div>

          <div className="pdvo-footer-status">
            <span
              className={
                "pdvo-footer-ponto " +
                (caixaAberto === true
                  ? "aberto"
                  : caixaAberto === false
                    ? "fechado"
                    : "indefinido")
              }
            />

            {caixaAberto === true
              ? "Caixa aberto"
              : caixaAberto === false
                ? "Caixa fechado"
                : "Caixa não verificado"}
          </div>
        </footer>
      </main>
    </div>
  );
}

// ==================================================
// FIM - LAYOUT OPERACIONAL
// ==================================================
