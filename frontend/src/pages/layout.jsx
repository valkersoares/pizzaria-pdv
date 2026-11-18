import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { usuarioLogado, limparLogin } from "../services/api";
import "../styles/app.css";

export default function Layout() {
  const usuario = usuarioLogado();
  const navegar = useNavigate();

  function sair() {
    limparLogin();
    navegar("/login");
  }

  return (
    <>
      <header className="app-topo">
        <span className="marca">🍕 Pizzaria PDV Pro</span>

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
