import { useState, useEffect, useRef } from "react";

import { useNavigate } from "react-router-dom";

import { ShieldAlert, LogOut } from "lucide-react";

import api, {
  realizarLogin,
  carregarEmpresa,
  usuarioLogado,
  realizarLogout,
  mensagemErro,
} from "../services/api";

import {
  normalizarPerfil,
  obterPaginaInicial,
  podeAcessarRota,
} from "../components/layout/menuConfig";

import "../styles/app.css";

// ==================================================
// PIZZARIA PDV PRO
// AUTENTICACAO E REDIRECIONAMENTO POR PERFIL
// ==================================================

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  const [entrando, setEntrando] = useState(false);
  const [verificando, setVerificando] = useState(true);

  const [nomeEmpresa, setNomeEmpresa] = useState("Pizzaria PDV Pro");

  const [acessoRestrito, setAcessoRestrito] = useState(null);

  const [saindo, setSaindo] = useState(false);

  const bloqueioOperacao = useRef(false);

  const navegar = useNavigate();

  // ==================================================
  // VERIFICACAO DA CONFIGURACAO INICIAL
  // ==================================================

  useEffect(() => {
    let ativo = true;

    async function verificar() {
      try {
        try {
          const resposta = await api.get("/publico/empresa");

          if (ativo && resposta.data?.nome) {
            setNomeEmpresa(resposta.data.nome);
          }
        } catch {
          // Mantem o nome padrao do sistema.
        }

        const resposta = await api.get("/setup/status");

        if (!ativo) return;

        if (resposta.data?.configurado === false) {
          navegar("/configuracao", {
            replace: true,
          });

          return;
        }
      } catch {
        if (ativo) {
          setErro("Não foi possível verificar a configuração do sistema.");
        }
      } finally {
        if (ativo) {
          setVerificando(false);
        }
      }
    }

    verificar();

    return () => {
      ativo = false;
    };
  }, [navegar]);

  // ==================================================
  // AUTENTICACAO POR SESSAO
  // ==================================================

  async function entrar(evento) {
    evento.preventDefault();

    if (bloqueioOperacao.current || entrando || verificando || acessoRestrito) {
      return;
    }

    setErro("");

    const emailInformado = email.trim();

    if (!emailInformado || !senha) {
      setErro("Informe o e-mail e a senha.");
      return;
    }

    bloqueioOperacao.current = true;

    setEntrando(true);

    let sessaoIniciada = false;

    try {
      // AUTENTICACAO NO BACKEND

      await realizarLogin(emailInformado, senha);

      sessaoIniciada = true;

      // CARREGAMENTO DA EMPRESA AUTENTICADA

      await carregarEmpresa();

      // IDENTIFICACAO DO USUARIO

      const usuario = usuarioLogado();

      if (!usuario) {
        throw new Error("Não foi possível identificar o usuário autenticado.");
      }

      // IDENTIFICACAO DO PERFIL

      const perfil = normalizarPerfil(usuario.perfil);

      // PAGINA INICIAL CENTRALIZADA

      const paginaInicial = obterPaginaInicial(perfil);

      // VERIFICACAO DE PERMISSAO

      if (!paginaInicial || !podeAcessarRota(paginaInicial, perfil)) {
        setAcessoRestrito({
          nome: usuario.nome || "Usuário",
          perfil,
          mensagem:
            perfil === "COZINHA"
              ? "O painel de produção da cozinha ainda não está disponível."
              : "Seu perfil não possui um módulo autorizado para acesso.",
        });

        return;
      }

      // REDIRECIONAMENTO POR PERFIL

      navegar(paginaInicial, {
        replace: true,
      });
    } catch (falha) {
      const status = falha?.response?.status;

      if (sessaoIniciada) {
        // A autenticacao ocorreu, mas houve uma
        // falha na preparacao do ambiente.

        try {
          await realizarLogout();

          setErro(
            "Não foi possível preparar seu ambiente de trabalho. Tente novamente.",
          );
        } catch {
          setAcessoRestrito({
            nome: "Usuário",
            perfil: "",
            mensagem:
              "Não foi possível preparar o ambiente nem confirmar o encerramento da sessão. Encerre a sessão antes de tentar novamente.",
          });
        }
      } else if (status === 401) {
        setErro("E-mail ou senha incorretos.");
      } else if (status === 403) {
        setErro(
          "Não foi possível validar a segurança da sessão. Tente novamente.",
        );
      } else {
        setErro(mensagemErro(falha));
      }
    } finally {
      // REMOVE A SENHA DA INTERFACE

      setSenha("");

      setEntrando(false);

      bloqueioOperacao.current = false;
    }
  }

  // ==================================================
  // ENCERRAMENTO DE SESSAO RESTRITA
  // ==================================================

  async function sair() {
    if (bloqueioOperacao.current || saindo) {
      return;
    }

    bloqueioOperacao.current = true;

    setSaindo(true);
    setErro("");

    try {
      await realizarLogout();

      setAcessoRestrito(null);
      setSenha("");
    } catch (falha) {
      setErro(mensagemErro(falha));
    } finally {
      setSaindo(false);

      bloqueioOperacao.current = false;
    }
  }

  // ==================================================
  // TELA DE CARREGAMENTO
  // ==================================================

  if (verificando) {
    return (
      <div className="login-pagina">
        <div className="login-caixa" role="status" aria-live="polite">
          <div className="login-logo">🍕</div>

          <h1 className="login-titulo">Pizzaria PDV Pro</h1>

          <p className="vazio">Verificando o sistema...</p>
        </div>
      </div>
    );
  }

  // ==================================================
  // PERFIL SEM MODULO DISPONIVEL
  // ==================================================

  if (acessoRestrito) {
    return (
      <div className="login-pagina">
        <div
          className="login-caixa"
          style={{
            textAlign: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginBottom: "20px",
              color: "#fbbf24",
            }}
          >
            <ShieldAlert size={52} />
          </div>

          <h1 className="login-titulo">Acesso indisponível</h1>

          <p
            style={{
              color: "#94a3b8",
              fontSize: "14px",
              lineHeight: "1.7",
              marginTop: "15px",
              marginBottom: "20px",
            }}
          >
            {acessoRestrito.mensagem}
          </p>

          <div
            style={{
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "8px",
              padding: "15px",
              marginBottom: "20px",
              color: "#cbd5e1",
              fontSize: "13px",
              lineHeight: "1.8",
            }}
          >
            <div>
              Usuário: <strong>{acessoRestrito.nome}</strong>
            </div>

            <div>
              Perfil:{" "}
              <strong>{acessoRestrito.perfil || "Não identificado"}</strong>
            </div>
          </div>

          {erro && (
            <div className="aviso aviso-erro" role="alert">
              {erro}
            </div>
          )}

          <button
            type="button"
            className="botao botao-largo"
            onClick={sair}
            disabled={saindo}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
            }}
          >
            <LogOut size={18} />

            {saindo ? "Encerrando sessão..." : "Encerrar sessão e voltar"}
          </button>

          <p
            style={{
              color: "#64748b",
              fontSize: "11px",
              marginTop: "20px",
            }}
          >
            PIZZARIA PDV PRO
          </p>
        </div>
      </div>
    );
  }

  // ==================================================
  // INTERFACE PRINCIPAL DE LOGIN
  // ==================================================

  return (
    <div className="login-pagina">
      <form className="login-caixa" onSubmit={entrar}>
        {/* IDENTIDADE VISUAL */}

        <div className="login-logo">🍕</div>

        <h1 className="login-titulo">{nomeEmpresa}</h1>

        <p className="login-sub">Entre para acessar o sistema</p>

        <p className="login-assinatura">Sistema PDV</p>

        {/* MENSAGENS DE ERRO */}

        {erro && (
          <div className="aviso aviso-erro" role="alert">
            {erro}
          </div>
        )}

        {/* CAMPO DE EMAIL */}

        <div className="campo">
          <label htmlFor="login-email">E-mail</label>

          <input
            id="login-email"
            type="email"
            name="email"
            value={email}
            onChange={(evento) => setEmail(evento.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            autoFocus
            disabled={entrando}
          />
        </div>

        {/* CAMPO DE SENHA */}

        <div className="campo">
          <label htmlFor="login-senha">Senha</label>

          <input
            id="login-senha"
            type="password"
            name="senha"
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
            autoComplete="current-password"
            required
            disabled={entrando}
          />
        </div>

        {/* BOTAO DE AUTENTICACAO */}

        <button
          className="botao botao-largo"
          type="submit"
          disabled={entrando}
          aria-busy={entrando}
        >
          {entrando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}

// ==================================================
// FIM - AUTENTICACAO PROFISSIONAL
// ==================================================
