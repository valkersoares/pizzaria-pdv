import { useState, useEffect, useRef } from "react";

import { useNavigate } from "react-router-dom";

import { ShieldAlert, LogOut, Mail, LockKeyhole, Eye, EyeOff, ArrowRight } from "lucide-react";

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
import fachada from "../assets/fachada.svg";
import {ShoppingCart, UtensilsCrossed, Bike, Package} from "lucide-react";
import Marca from "../components/Marca180";

// ==================================================
// PIZZARIA PDV PRO
// AUTENTICACAO E REDIRECIONAMENTO POR PERFIL
// ==================================================

function RelogioEntrada() {
  const [hora, definir] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => definir(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  return <time dateTime={hora.toISOString()} className="entrada-hora">
    <span>{hora.toLocaleDateString("pt-BR", {weekday:"long",day:"numeric",month:"long",year:"numeric"})}</span>
    <b>{hora.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</b>
  </time>;
}

export default function Login() {
  const [mostrar, setMostrar] = useState(false);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  const [entrando, setEntrando] = useState(false);
  const [verificando, setVerificando] = useState(true);

  const [logo, definirLogo] = useState(null);
  const [nomeEmpresa, setNomeEmpresa] = useState("PDV PRO");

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
            definirLogo(resposta.data.logo||null);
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

    setMostrar(false);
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
  const aviso = erro && <div role="alert" className="entrada-erro">{erro}</div>;
  return (
    <main className="entrada180">
      <div className="entrada-topo"><Marca nome={nomeEmpresa} logo={logo}/><RelogioEntrada/></div>
      <div className="entrada-quadro">
        <div className="entrada-corpo">
          {verificando ? <p role="status">Verificando o sistema…</p> :
          acessoRestrito ? <div>
            <ShieldAlert size={30} color="#dec299"/>
            <h1>Acesso indisponível</h1>
            <p>{acessoRestrito.mensagem}</p>
            <p>{acessoRestrito.nome} · {acessoRestrito.perfil || "Perfil não identificado"}</p>
            {aviso}
            <button className="entrada-acao" type="button" onClick={sair} disabled={saindo}>
              <LogOut size={18}/>{saindo ? "Encerrando sessão…" : "Encerrar sessão e voltar"}
            </button>
          </div> :
          <form onSubmit={entrar}>
            <div className="entrada-movel">{nomeEmpresa}</div>
            <h1>Acessar o sistema</h1>
            <p>Entre com seu e-mail e senha.</p>
            {aviso}
            <label htmlFor="login-email">E-mail</label>
            <div className="entrada-campo">
              <Mail size={19} aria-hidden="true"/>
              <input id="login-email" type="email" name="email" value={email}
                onChange={e=>setEmail(e.target.value)} placeholder="seu@email.com"
                autoComplete="username" autoCapitalize="none" spellCheck={false}
                required autoFocus disabled={entrando}/>
            </div>
            <label htmlFor="login-senha">Senha</label>
            <div className="entrada-campo">
              <LockKeyhole size={19} aria-hidden="true"/>
              <input id="login-senha" type={mostrar?"text":"password"} name="senha" value={senha}
                onChange={e=>setSenha(e.target.value)} placeholder="Digite sua senha"
                autoComplete="current-password" required disabled={entrando}/>
              <button type="button" disabled={entrando} onClick={()=>setMostrar(v=>!v)}
                aria-label={mostrar?"Ocultar senha":"Mostrar senha"}>
                {mostrar?<EyeOff size={19}/>:<Eye size={19}/>}
              </button>
            </div>
            <button className="entrada-acao" type="submit" disabled={entrando} aria-busy={entrando}>
              {entrando?"Entrando…":"Entrar"}<ArrowRight size={19} aria-hidden="true"/>
            </button>
          </form>}
        </div>
      </div>
      <div className="entrada-ident">
        <div className="entrada-legenda">Ponto de venda</div>
        <div className="entrada-nome">{nomeEmpresa}</div>
        <img src={fachada} alt=""/>
        <div className="entrada-canais">
          <span><ShoppingCart/>Balcão</span><span><UtensilsCrossed/>Mesas</span>
          <span><Bike/>Delivery</span><span><Package/>Retirada</span>
        </div>
      </div>
    </main>
  );
}
