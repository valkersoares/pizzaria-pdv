import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import api, {
  usuarioLogado,
  limparLogin,
  empresaLogada,
} from "../services/api";
import "../styles/app.css";

export default function Layout() {
  const usuario = usuarioLogado();
  const navegar = useNavigate();
  const [nomeEmpresa, setNomeEmpresa] = useState(
    () => empresaLogada().nome || "Sistema PDV",
  );

  // Se o nome ainda nao estiver guardado, busca no backend
  useEffect(() => {
    if (nomeEmpresa && nomeEmpresa !== "Sistema PDV") return;
    async function buscar() {
      try {
        const r = await api.get("/empresas/atual");
        if (r.data && r.data.nome) setNomeEmpresa(r.data.nome);
      } catch {
        // mantem o texto padrao
      }
    }
    buscar();
  }, [nomeEmpresa]);

  function sair() {
    limparLogin();
    navegar("/login");
  }

  return (
    <>
      <header className="app-topo">
        <span className="marca">🍕 {nomeEmpresa}</span>

        <nav>
          <NavLink
            to="/pdv"
            className={({ isActive }) => (isActive ? "ativo" : "")}
          >
            PDV
          </NavLink>
          <NavLink
            to="/mesas"
            className={({ isActive }) => (isActive ? "ativo" : "")}
          >
            Mesas
          </NavLink>
          <NavLink
            to="/produtos"
            className={({ isActive }) => (isActive ? "ativo" : "")}
          >
            Produtos
          </NavLink>
          <NavLink
            to="/caixa"
            className={({ isActive }) => (isActive ? "ativo" : "")}
          >
            Caixa
          </NavLink>
          <NavLink
            to="/relatorios"
            className={({ isActive }) => (isActive ? "ativo" : "")}
          >
            Relatórios
          </NavLink>
          <NavLink
            to="/impressora"
            className={({ isActive }) => (isActive ? "ativo" : "")}
          >
            Impressora
          </NavLink>
          <NavLink
            to="/empresa"
            className={({ isActive }) => (isActive ? "ativo" : "")}
          >
            Empresa
          </NavLink>
        </nav>

        <div className="app-usuario">
          <span>{usuario.email || "usuário"}</span>
          <button className="botao botao-claro" onClick={sair}>
            Sair
          </button>
        </div>
      </header>

      <main className="app-conteudo">
        <Outlet />
      </main>
    </>
  );
}
