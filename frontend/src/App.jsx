import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

import Login from "./pages/login";

import Protegida from "./pages/protegida";

import PdvLayout from "./components/pdv/PdvLayout";

import Dashboard from "./pages/dashboard";
import Pdv from "./pages/pdv";
import Mesas from "./pages/mesas";
import Produtos from "./pages/produtos";
import Categorias from "./pages/categorias";
import Caixa from "./pages/caixa";
import Relatorios from "./pages/relatorios";
import Impressora from "./pages/impressora";
import Configuracao from "./pages/configuracao";
import Empresa from "./pages/empresa";
import Estoque from "./pages/estoque";
import Permissoes from "./pages/permissoes";
import Auditoria from "./pages/auditoria";
import Usuarios from "./pages/usuarios";

// ==================================================
// DESIGN SYSTEM E ESTILOS GLOBAIS
// ==================================================

import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/ui.css";
import "./styles/sistema-vermelho.css";

// ==================================================
// PIZZARIA PDV PRO
// ROTAS PRINCIPAIS DO SISTEMA
// ==================================================

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ROTAS PÚBLICAS */}

        <Route path="/login" element={<Login />} />

        <Route path="/configuracao" element={<Configuracao />} />

        {/* ROTAS PROTEGIDAS */}

        <Route
          element={
            <Protegida>
              <Outlet />
            </Protegida>
          }
        >
          {/* AMBIENTE OPERACIONAL */}

          <Route element={<PdvLayout />}>
            <Route path="/pdv" element={<Pdv />} />

            <Route path="/caixa" element={<Caixa />} />

            <Route path="/dashboard" element={<Dashboard />} />

            <Route path="/mesas" element={<Mesas />} />

            <Route path="/produtos" element={<Produtos />} />

            <Route path="/categorias" element={<Categorias />} />

            <Route path="/empresa" element={<Empresa />} />

            <Route path="/estoque" element={<Estoque />} />

            <Route path="/relatorios" element={<Relatorios />} />

            <Route path="/impressora" element={<Impressora />} />
            <Route path="/usuarios" element={<Usuarios />} />
            <Route path="/permissoes" element={<Permissoes />} />
            <Route path="/auditoria" element={<Auditoria />} />
          </Route>
        </Route>

        {/* ROTA PADRÃO */}

        <Route path="*" element={<Navigate to="/pdv" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
