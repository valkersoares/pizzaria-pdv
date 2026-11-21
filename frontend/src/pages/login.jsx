import { useState } from "react";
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
  const navegar = useNavigate();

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

  return (
    <div className="login-pagina">
      <form className="login-caixa" onSubmit={entrar}>
        <div className="login-logo">🍕</div>
        <h1 className="login-titulo">Pizzaria PDV Pro</h1>
        <p className="login-sub">Entre para abrir o caixa</p>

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
