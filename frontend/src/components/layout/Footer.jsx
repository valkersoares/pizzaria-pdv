import { Wallet, UserRound, TrendingUp } from "lucide-react";

import { dinheiro } from "../../utils/formatadores";

// ==================================================
// PIZZARIA PDV PRO
// FOOTER OPERACIONAL
// ==================================================

// ==================================================
// VALIDACAO DE VALORES FINANCEIROS
// ==================================================

function validarValorFinanceiro(valor) {
  if (valor === null || valor === undefined) {
    return null;
  }

  if (typeof valor !== "number" && typeof valor !== "string") {
    return null;
  }

  if (typeof valor === "string" && valor.trim() === "") {
    return null;
  }

  const numero = Number(valor);

  return Number.isFinite(numero) ? numero : null;
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function Footer({
  usuario = {},
  caixaAberto = null,
  resumo = null,
}) {
  // ==================================================
  // OPERADOR AUTENTICADO
  // ==================================================

  const nomeUsuario =
    usuario?.nome || usuario?.email || usuario?.usuario || "Usuário";

  // ==================================================
  // SITUACAO DO CAIXA
  // ==================================================

  const statusCaixa =
    caixaAberto === true ? "on" : caixaAberto === false ? "off" : "indefinido";

  const textoCaixa =
    caixaAberto === true
      ? "Caixa aberto"
      : caixaAberto === false
        ? "Caixa fechado"
        : "Caixa indisponível";

  // ==================================================
  // FATURAMENTO LIQUIDO
  // ==================================================

  const faturamentoLiquido = validarValorFinanceiro(
    resumo?.faturamentoLiquido ?? resumo?.totalVendido,
  );

  const faturamentoDisponivel = faturamentoLiquido !== null;

  const textoFaturamento = faturamentoDisponivel
    ? dinheiro(faturamentoLiquido)
    : "—";

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <footer className="app-rodape">
      {/* SITUACAO DO CAIXA */}

      <div className={`app-rodape-caixa ${statusCaixa}`} role="status">
        <Wallet size={18} strokeWidth={1.8} aria-hidden="true" />

        <i aria-hidden="true" />

        <span>{textoCaixa}</span>
      </div>

      {/* OPERADOR AUTENTICADO */}

      <div className="app-rodape-operador">
        <UserRound size={18} strokeWidth={1.8} aria-hidden="true" />

        <span>
          Operador: <strong>{nomeUsuario}</strong>
        </span>
      </div>

      {/* INDICADOR FINANCEIRO */}

      <div
        className="app-rodape-vendas"
        title={
          faturamentoDisponivel
            ? "Faturamento do dia descontando os estornos"
            : "Resumo financeiro indisponível"
        }
      >
        <TrendingUp size={18} strokeWidth={1.8} aria-hidden="true" />

        <span>Faturamento líquido do dia:</span>

        <strong
          aria-live="polite"
          style={
            faturamentoDisponivel && faturamentoLiquido < 0
              ? { color: "#ef4444" }
              : undefined
          }
        >
          {textoFaturamento}
        </strong>
      </div>
    </footer>
  );
}

// ==================================================
// FIM - FOOTER OPERACIONAL
// ==================================================
