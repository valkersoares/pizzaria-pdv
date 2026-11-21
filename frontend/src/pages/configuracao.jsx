import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { mensagemErro } from "../services/api";
import "../styles/configuracao.css";

export default function Configuracao() {
  const [nomeEmpresa, setNomeEmpresa] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");

  const [nomeAdmin, setNomeAdmin] = useState("Administrador");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const navegar = useNavigate();

  async function concluir(e) {
    e.preventDefault();
    setErro("");
    setAviso("");

    if (!nomeEmpresa.trim()) {
      setErro("Informe o nome da pizzaria.");
      return;
    }
    if (!email.trim()) {
      setErro("Informe o e-mail do administrador.");
      return;
    }
    if (senha.length < 6) {
      setErro("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (senha !== confirmar) {
      setErro("As duas senhas não são iguais.");
      return;
    }

    setOcupado(true);
    try {
      const r = await api.post("/setup/iniciar", {
        nomeEmpresa,
        cnpj,
        telefone,
        endereco,
        nomeAdmin,
        email,
        senha,
      });

      const dados = r.data || {};
      setAviso(
        "Tudo pronto! Criados: " +
          (dados.mesasCriadas || 0) +
          " mesas, " +
          (dados.categoriasCriadas || 0) +
          " categorias e " +
          (dados.tamanhosCriados || 0) +
          " tamanhos. Você já pode entrar.",
      );

      setTimeout(() => navegar("/login"), 2500);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="cfg-pagina">
      <form className="cfg-caixa" onSubmit={concluir}>
        <div className="cfg-logo">🍕</div>
        <h1 className="cfg-titulo">Configuração inicial</h1>
        <p className="cfg-sub">
          Preencha os dados da sua pizzaria. Isso é feito uma única vez.
        </p>

        {erro && <div className="aviso aviso-erro">{erro}</div>}
        {aviso && <div className="aviso aviso-ok">{aviso}</div>}

        <h2 className="cfg-secao">Sua pizzaria</h2>

        <div className="cfg-linha">
          <div className="campo grande">
            <label>Nome da pizzaria *</label>
            <input
              value={nomeEmpresa}
              onChange={(e) => setNomeEmpresa(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div className="cfg-linha">
          <div className="campo">
            <label>CNPJ</label>
            <input value={cnpj} onChange={(e) => setCnpj(e.target.value)} />
          </div>
          <div className="campo">
            <label>Telefone</label>
            <input
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
            />
          </div>
        </div>

        <div className="cfg-linha">
          <div className="campo grande">
            <label>Endereço</label>
            <input
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
            />
          </div>
        </div>

        <h2 className="cfg-secao">Usuário administrador</h2>

        <div className="cfg-linha">
          <div className="campo">
            <label>Nome</label>
            <input
              value={nomeAdmin}
              onChange={(e) => setNomeAdmin(e.target.value)}
            />
          </div>
          <div className="campo">
            <label>E-mail *</label>
            <input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="cfg-linha">
          <div className="campo">
            <label>Senha * (mínimo 6 caracteres)</label>
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
          </div>
          <div className="campo">
            <label>Repita a senha *</label>
            <input
              type="password"
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
            />
          </div>
        </div>

        <button className="botao botao-largo" type="submit" disabled={ocupado}>
          {ocupado ? "Configurando..." : "Concluir configuração"}
        </button>

        <p className="cfg-dica">
          O sistema vai criar automaticamente 5 mesas, 4 categorias e os
          tamanhos de pizza. Você ajusta tudo depois.
        </p>
      </form>
    </div>
  );
}
