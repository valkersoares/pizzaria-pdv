import { Navigate } from "react-router-dom";
import { estaLogado } from "../services/api";

export default function Protegida({ children }) {
  if (!estaLogado()) {
    return <Navigate to="/login" replace />;
  }
  return children;
}
