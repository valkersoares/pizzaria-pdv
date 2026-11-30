import {
  Pizza,
  ShoppingCart,
  UtensilsCrossed,
  Bike,
  PackageCheck,
  Wallet,
  LayoutDashboard,
  LogOut,
  LoaderCircle,
  X,
} from "lucide-react";

import { podeAcessarRota } from "../layout/menuConfig";

// ==================================================
// PIZZARIA PDV PRO
// MENU LATERAL OPERACIONAL
// ==================================================

const MODULOS_OPERACIONAIS = [
  {
    id: "BALCAO",
    rotulo: "Vender",
    descricao: "Atendimento balcão",
    icone: ShoppingCart,
    rota: "/pdv",
  },
  {
    id: "MESA",
    rotulo: "Mesas",
    descricao: "Atendimento por mesas",
    icone: UtensilsCrossed,
    rota: "/pdv",
  },
  {
    id: "DELIVERY",
    rotulo: "Delivery",
    descricao: "Pedidos para entrega",
    icone: Bike,
    rota: "/pdv",
  },
  {
    id: "RETIRADA",
    rotulo: "Retirada",
    descricao: "Pedidos aguardando retirada",
    icone: PackageCheck,
    rota: "/pdv",
  },
  {
    id: "CAIXA",
    rotulo: "Caixa",
    descricao: "Operações de caixa",
    icone: Wallet,
    rota: "/caixa",
  },
];

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function PdvSidebar({
  moduloAtivo = "BALCAO",
  usuario = {},
  nomeEmpresa = "Pizzaria PDV Pro",
  quantidadeRetirada = 0,
  aberto = false,
  bloqueado = false,
  saindo = false,
  erroLogout = "",
  aoSelecionar,
  aoVoltar,
  aoSair,
  aoFechar,
}) {
  const perfil = usuario?.perfil;

  const podeVoltarAdministracao = podeAcessarRota("/dashboard", perfil);

  const modulosPermitidos = MODULOS_OPERACIONAIS.filter((modulo) =>
    podeAcessarRota(modulo.rota, perfil),
  );

  const quantidade = Math.max(0, Number(quantidadeRetirada) || 0);

  const nomeUsuario =
    usuario?.nome || usuario?.email || usuario?.usuario || "Operador";

  const desabilitado = bloqueado || saindo;

  // ==================================================
  // NAVEGACAO OPERACIONAL
  // ==================================================

  function selecionarModulo(modulo) {
    if (desabilitado) return;

    if (!podeAcessarRota(modulo.rota, perfil)) return;

    aoSelecionar?.(modulo.id);
  }

  // ==================================================
  // RETORNO AO AMBIENTE ADMINISTRATIVO
  // ==================================================

  function voltarAdministracao() {
    if (desabilitado || !podeVoltarAdministracao) {
      return;
    }

    aoVoltar?.();
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <>
      {aberto && (
        <button
          type="button"
          className="pdvo-sidebar-overlay"
          onClick={aoFechar}
          aria-label="Fechar menu operacional"
        />
      )}

      <aside
        className={"pdvo-sidebar" + (aberto ? " pdvo-sidebar-aberta" : "")}
        aria-label="Menu operacional do PDV"
      >
        {/* IDENTIDADE VISUAL */}

        <div className="pdvo-sidebar-marca">
          <div className="pdvo-sidebar-logo">
            <Pizza size={29} strokeWidth={1.8} />
          </div>

          <span className="pdvo-sidebar-marca-texto">PDV PRO</span>

          <button
            type="button"
            className="pdvo-sidebar-fechar"
            onClick={aoFechar}
            aria-label="Fechar menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* MODULOS OPERACIONAIS */}

        <nav
          className="pdvo-sidebar-navegacao"
          aria-label="Módulos operacionais"
        >
          {modulosPermitidos.map((modulo) => {
            const Icone = modulo.icone;

            const ativo = moduloAtivo === modulo.id;

            return (
              <button
                key={modulo.id}
                type="button"
                className={
                  "pdvo-sidebar-item" +
                  (ativo ? " pdvo-sidebar-item-ativo" : "")
                }
                title={modulo.descricao}
                aria-label={modulo.descricao}
                aria-pressed={ativo}
                disabled={desabilitado || typeof aoSelecionar !== "function"}
                onClick={() => selecionarModulo(modulo)}
              >
                <span className="pdvo-sidebar-item-icone">
                  <Icone size={25} strokeWidth={1.8} />

                  {modulo.id === "RETIRADA" && quantidade > 0 && (
                    <span className="pdvo-sidebar-badge">
                      {quantidade > 99 ? "99+" : quantidade}
                    </span>
                  )}
                </span>

                <span className="pdvo-sidebar-item-rotulo">
                  {modulo.rotulo}
                </span>
              </button>
            );
          })}
        </nav>

        {/* AREA INFERIOR */}

        <div className="pdvo-sidebar-inferior">
          {podeVoltarAdministracao && (
            <button
              type="button"
              className="pdvo-sidebar-item"
              title="Voltar ao ambiente administrativo"
              disabled={desabilitado || typeof aoVoltar !== "function"}
              onClick={voltarAdministracao}
            >
              <LayoutDashboard size={24} strokeWidth={1.8} />

              <span className="pdvo-sidebar-item-rotulo">Gestão</span>
            </button>
          )}

          <div className="pdvo-sidebar-divisor" />

          {/* OPERADOR */}

          <div
            className="pdvo-sidebar-operador"
            title={`${nomeUsuario} — ${nomeEmpresa}`}
          >
            <div className="pdvo-sidebar-avatar">
              {nomeUsuario.charAt(0).toUpperCase()}
            </div>

            <span className="pdvo-sidebar-operador-nome">{nomeUsuario}</span>
          </div>

          {/* ENCERRAR SESSAO */}

          <button
            type="button"
            className="pdvo-sidebar-item pdvo-sidebar-sair"
            title="Encerrar sessão"
            disabled={desabilitado || typeof aoSair !== "function"}
            onClick={aoSair}
          >
            {saindo ? (
              <LoaderCircle size={23} className="pdvo-sidebar-carregando" />
            ) : (
              <LogOut size={23} strokeWidth={1.8} />
            )}

            <span className="pdvo-sidebar-item-rotulo">
              {saindo ? "Saindo..." : "Sair"}
            </span>
          </button>

          {erroLogout && (
            <div className="pdvo-sidebar-erro" role="alert">
              {erroLogout}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

// ==================================================
// FIM - MENU LATERAL OPERACIONAL
// ==================================================
