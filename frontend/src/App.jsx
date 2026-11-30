import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/login";
import Layout from "./pages/layout";
import Protegida from "./pages/protegida";

import Dashboard from "./pages/dashboard";
import Pdv from "./pages/pdv";
import Mesas from "./pages/mesas";
import Produtos from "./pages/produtos";
import Categorias from "./pages/categorias";
import Estoque from "./pages/estoque";
import Caixa from "./pages/caixa";
import Relatorios from "./pages/relatorios";
import Impressora from "./pages/impressora";
import Configuracao from "./pages/configuracao";
import Empresa from "./pages/empresa";

import "./styles/app.css";

// =====================================================
// PIZZARIA PDV PRO - ROTAS DO SISTEMA
// =====================================================

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* =============================================
            ROTAS PUBLICAS
        ============================================= */}

        <Route path="/login" element={<Login />} />

        <Route path="/configuracao" element={<Configuracao />} />

        {/* =============================================
            ROTAS PROTEGIDAS
        ============================================= */}

        <Route
          element={
            <Protegida>
              <Layout />
            </Protegida>
          }
        >
          {/* DASHBOARD GERENCIAL */}

          <Route path="/dashboard" element={<Dashboard />} />

          {/* OPERACAO */}

          <Route path="/pdv" element={<Pdv />} />

          <Route path="/mesas" element={<Mesas />} />

          <Route path="/caixa" element={<Caixa />} />

          {/* CADASTROS */}

          <Route path="/produtos" element={<Produtos />} />

          <Route path="/categorias" element={<Categorias />} />

          <Route path="/empresa" element={<Empresa />} />

          {/* GESTAO DE ESTOQUE */}

          <Route path="/estoque" element={<Estoque />} />

          {/* GESTAO GERENCIAL */}

          <Route path="/relatorios" element={<Relatorios />} />

          {/* CONFIGURACOES OPERACIONAIS */}

          <Route path="/impressora" element={<Impressora />} />
        </Route>

        {/* =============================================
            REDIRECIONAMENTO PADRAO
        ============================================= */}

        <Route path="*" element={<Navigate to="/pdv" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
