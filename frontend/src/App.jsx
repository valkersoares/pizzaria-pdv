import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login";
import Layout from "./pages/layout";
import Protegida from "./pages/protegida";
import Pdv from "./pages/pdv";
import Mesas from "./pages/mesas";
import Produtos from "./pages/produtos";
import Categorias from "./pages/categorias";
import Caixa from "./pages/caixa";
import Relatorios from "./pages/relatorios";
import Impressora from "./pages/impressora";
import Configuracao from "./pages/configuracao";
import Empresa from "./pages/empresa";
import "./styles/app.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/configuracao" element={<Configuracao />} />

        <Route
          element={
            <Protegida>
              <Layout />
            </Protegida>
          }
        >
          <Route path="/pdv" element={<Pdv />} />
          <Route path="/mesas" element={<Mesas />} />
          <Route path="/produtos" element={<Produtos />} />
          <Route path="/categorias" element={<Categorias />} />
          <Route path="/caixa" element={<Caixa />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/impressora" element={<Impressora />} />
          <Route path="/empresa" element={<Empresa />} />
        </Route>

        <Route path="*" element={<Navigate to="/pdv" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
