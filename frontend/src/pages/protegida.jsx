import { useEffect, useState } from "react";

import { Navigate, useLocation, Link } from "react-router-dom";

import { ShieldAlert, ArrowLeft, LockKeyhole, RefreshCw } from "lucide-react";

import {
  verificarSessao,
  carregarEmpresa,
  usuarioLogado,
  realizarLogout,
  mensagemErro,
} from "../services/api";

import {
  normalizarPerfil,
  podeAcessarRota,
  obterPaginaInicial,
} from "../components/layout/menuConfig";

// ==================================================
// PIZZARIA PDV PRO
// PROTECAO CENTRALIZADA DE ROTAS
// ==================================================

export default function Protegida({ children }) {
  const local = useLocation();

  // ==================================================
  // ESTADOS DA AUTENTICACAO
  // ==================================================

  const [verificando, setVerificando] = useState(true);
  const [autenticado, setAutenticado] = useState(false);
  const [usuario, setUsuario] = useState(null);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);

  // ==================================================
  // ESTADOS DO LOGOUT
  // ==================================================

  const [saindo, setSaindo] = useState(false);
  const [erroLogout, setErroLogout] = useState("");

  // ==================================================
  // VALIDACAO DA SESSAO NO BACKEND
  // ==================================================

  useEffect(() => {
    let ativo = true;

    async function validar() {
      setVerificando(true);
      setAutenticado(false);
      setUsuario(null);
      setErro("");

      try {
        const resposta = await verificarSessao();

        if (!ativo) return;

        if (!resposta) {
          setAutenticado(false);
          return;
        }

        await carregarEmpresa();

        if (!ativo) return;

        const usuarioAtual = usuarioLogado();

        if (!usuarioAtual) {
          setAutenticado(false);
          return;
        }

        setUsuario(usuarioAtual);
        setAutenticado(true);
      } catch (falha) {
        if (!ativo) return;

        setUsuario(null);
        setAutenticado(false);

        const status = falha?.response?.status;

        if (status === 401) {
          return;
        }

        setErro(mensagemErro(falha));
      } finally {
        if (ativo) {
          setVerificando(false);
        }
      }
    }

    validar();

    return () => {
      ativo = false;
    };
  }, [tentativa]);

  // ==================================================
  // ENCERRAMENTO DA SESSAO
  // ==================================================

  async function sair() {
    if (saindo) return;

    setSaindo(true);
    setErroLogout("");

    try {
      await realizarLogout();

      setUsuario(null);
      setAutenticado(false);
    } catch (falha) {
      setErroLogout(mensagemErro(falha));
    } finally {
      setSaindo(false);
    }
  }

  // ==================================================
  // VERIFICANDO AUTENTICACAO
  // ==================================================

  if (verificando) {
    return (
      <div className="login-pagina">
        <div className="login-caixa" role="status" aria-live="polite">
          <div className="login-logo">🍕</div>

          <h1 className="login-titulo">Pizzaria PDV Pro</h1>

          <p className="vazio">Validando sua sessão...</p>
        </div>
      </div>
    );
  }

  // ==================================================
  // FALHA DE COMUNICACAO
  // ==================================================

  if (erro) {
    return (
      <div className="login-pagina">
        <div className="login-caixa">
          <div className="login-logo">
            <ShieldAlert size={38} />
          </div>

          <h1 className="login-titulo">Pizzaria PDV Pro</h1>

          <div className="aviso aviso-erro" role="alert">
            {erro}
          </div>

          <button
            type="button"
            className="botao botao-largo"
            onClick={() => setTentativa((valor) => valor + 1)}
          >
            <RefreshCw size={17} />
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  // ==================================================
  // USUARIO NAO AUTENTICADO
  // ==================================================

  if (!autenticado || !usuario) {
    return <Navigate to="/login" replace />;
  }

  // ==================================================
  // PERMISSOES CENTRALIZADAS
  // ==================================================

  const perfil = normalizarPerfil(usuario.perfil);

  const autorizado = podeAcessarRota(local.pathname, perfil);

  const paginaInicial = obterPaginaInicial(perfil);

  const podeRetornar = paginaInicial && podeAcessarRota(paginaInicial, perfil);

  // ==================================================
  // ACESSO RESTRITO
  // ==================================================

  if (!autorizado) {
    return (
      <div className="login-pagina">
        <div
          className="login-caixa"
          style={{
            maxWidth: "460px",
            textAlign: "center",
          }}
        >
          {/* ICONE DE SEGURANCA */}

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginBottom: "20px",
              color: "#fbbf24",
            }}
          >
            <LockKeyhole size={52} />
          </div>

          {/* TITULO */}

          <h1 className="login-titulo">Acesso restrito</h1>

          {/* DESCRICAO */}

          <p
            style={{
              color: "#94a3b8",
              lineHeight: "1.7",
              fontSize: "14px",
              marginTop: "12px",
              marginBottom: "22px",
            }}
          >
            Seu perfil de usuário não possui autorização para acessar este
            módulo.
          </p>

          {/* PERFIL ATUAL */}

          <div
            style={{
              padding: "14px",
              marginBottom: "20px",
              borderRadius: "8px",
              border: "1px solid #334155",
              background: "#1e293b",
              color: "#cbd5e1",
              fontSize: "13px",
            }}
          >
            Perfil atual: <strong>{perfil || "Não identificado"}</strong>
          </div>

          {/* RETORNO PARA PAGINA AUTORIZADA */}

          {podeRetornar && (
            <Link
              to={paginaInicial}
              replace
              className="botao botao-largo"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "9px",
                textDecoration: "none",
                marginBottom: "12px",
              }}
            >
              <ArrowLeft size={17} />
              Voltar ao sistema
            </Link>
          )}

          {/* ENCERRAMENTO DA SESSAO */}

          <button
            type="button"
            className="botao botao-largo"
            onClick={sair}
            disabled={saindo}
            style={{
              background: "transparent",
              border: "1px solid #475569",
              color: "#cbd5e1",
            }}
          >
            {saindo ? "Encerrando sessão..." : "Sair da conta"}
          </button>

          {/* ERRO DE LOGOUT */}

          {erroLogout && (
            <div
              className="aviso aviso-erro"
              role="alert"
              style={{
                marginTop: "15px",
              }}
            >
              {erroLogout}
            </div>
          )}

          {/* INFORMACAO DE SEGURANCA */}

          <p
            style={{
              marginTop: "20px",
              color: "#64748b",
              fontSize: "11px",
              lineHeight: "1.6",
            }}
          >
            PIZZARIA PDV PRO
            <br />
            Controle de acesso e segurança operacional
          </p>
        </div>
      </div>
    );
  }

  // ==================================================
  // ACESSO AUTORIZADO
  // ==================================================

  return children;
}

// ==================================================
// FIM - PROTECAO CENTRALIZADA DE ROTAS
// ==================================================
