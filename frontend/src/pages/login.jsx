import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api, {
  salvarLogin,
  carregarEmpresa,
  mensagemErro,
} from "../services/api";
import "../styles/app.css";

export default function Login() {
  const [email, setEmail] = useState("admin@example.invalid");
  const [senha, setSenha] = useState("SENHA_REMOVIDA");
  const [erro, setErro] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [nomeEmpresa, setNomeEmpresa] = useState("Pizzaria PDV Pro");
  const navegar = useNavigate();

  // O sistema já foi configurado? Se não, manda para a tela de configuração.
  useEffect(() => {
    async function verificar() {
      try {
        // Busca o nome da pizzaria para mostrar na tela (rota publica, sem login)
        try {
          const p = await api.get("/publico/empresa");
          if (p.data && p.data.nome) setNomeEmpresa(p.data.nome);
        } catch {
          // sem nome, mantem o texto padrao
        }

        const r = await api.get("/setup/status");
        if (r.data && r.data.configurado === false) {
          navegar("/configuracao", { replace: true });
          return;
        }
      } catch {
        // se a verificação falhar, mostra o login normalmente
      } finally {
        setVerificando(false);
      }
    }
    verificar();
  }, [navegar]);

  async function entrar(e) {
    e.preventDefault();
    setErro("");
    setEntrando(true);

    const token = btoa(email + ":" + senha);

    try {
      await api.get("/caixa/turno", {
        headers: { Authorization: "Basic " + token },
      });

      salvarLogin(email, senha, { email });
      await carregarEmpresa();
      navegar("/pdv");
    } catch (e) {
      if (e.response && e.response.status === 401) {
        setErro("E-mail ou senha incorretos.");
      } else {
        setErro(mensagemErro(e));
      }
    } finally {
      setEntrando(false);
    }
  }

  if (verificando) {
    return (
      <div className="login-pagina">
        <div className="login-caixa">
          <p className="vazio">Verificando o sistema...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="login-pagina">
      <form className="login-caixa" onSubmit={entrar}>
        <div className="login-logo">🍕</div>
        <h1 className="login-titulo">{nomeEmpresa}</h1>
        <p className="login-sub">Entre para abrir o caixa</p>
        <p className="login-assinatura">Sistema PDV</p>

        {erro && <div className="aviso aviso-erro">{erro}</div>}

        <div className="campo">
          <label>E-mail</label>
          <input
            type="text"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
          />
        </div>

        <div className="campo">
          <label>Senha</label>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </div>

        <button className="botao botao-largo" type="submit" disabled={entrando}>
          {entrando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
