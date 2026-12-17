import {
  LayoutDashboard,
  ShoppingCart,
  UtensilsCrossed,
  Wallet,
  Package,
  Tags,
  Store,
  Warehouse,
  ChartNoAxesCombined,
  Printer,
  Users,
  ShieldCheck,
  History,
} from "lucide-react";

// ==================================================
// PIZZARIA PDV PRO
// CONFIGURACAO DO MENU E PERMISSOES
// ==================================================

export const PERFIS_MENU = Object.freeze({
  ADMIN: "ADMIN",
  GERENTE: "GERENTE",
  ATENDENTE: "ATENDENTE",
  COZINHA: "COZINHA",
});

// ==================================================
// GRUPOS DE ACESSO
// ==================================================

const ACESSO_ADMINISTRATIVO = Object.freeze([PERFIS_MENU.ADMIN]);

const ACESSO_GERENCIAL = Object.freeze([
  PERFIS_MENU.ADMIN,
  PERFIS_MENU.GERENTE,
]);

const ACESSO_OPERACIONAL = Object.freeze([
  PERFIS_MENU.ADMIN,
  PERFIS_MENU.GERENTE,
  PERFIS_MENU.ATENDENTE,
]);

// ==================================================
// SECOES DO MENU
// ==================================================

export const MENU_SECOES = [
  // ==================================================
  // VISAO GERAL
  // ==================================================

  {
    titulo: "Visão geral",

    itens: [
      {
        para: "/dashboard",
        rotulo: "Dashboard",
        icone: LayoutDashboard,
        descricao: "Indicadores financeiros e operacionais",
        perfis: ACESSO_GERENCIAL,
      },
    ],
  },

  // ==================================================
  // OPERACAO
  // ==================================================

  {
    titulo: "Operação",

    itens: [
      {
        para: "/pdv",
        rotulo: "PDV",
        icone: ShoppingCart,
        descricao: "Selecione os produtos e finalize seu pedido",
        perfis: ACESSO_OPERACIONAL,
      },

      {
        para: "/mesas",
        rotulo: "Mesas",
        icone: UtensilsCrossed,
        descricao: "Ocupação e comandas em aberto",
        perfis: ACESSO_OPERACIONAL,
      },

      {
        para: "/caixa",
        rotulo: "Caixa",
        icone: Wallet,
        descricao: "Turno, sangria, suprimento e fechamento",
        perfis: ACESSO_OPERACIONAL,
      },
    ],
  },

  // ==================================================
  // CADASTROS
  // ==================================================

  {
    titulo: "Cadastros",

    itens: [
      {
        para: "/produtos",
        rotulo: "Produtos",
        icone: Package,
        descricao: "Cadastro, preços e configuração dos produtos",
        perfis: ACESSO_GERENCIAL,
      },

      {
        para: "/categorias",
        rotulo: "Categorias",
        icone: Tags,
        descricao: "Grupos e tamanhos do cardápio",
        perfis: ACESSO_GERENCIAL,
      },

      {
        para: "/empresa",
        rotulo: "Empresa",
        icone: Store,
        descricao: "Dados do estabelecimento",
        perfis: ACESSO_ADMINISTRATIVO,
      },
    ],
  },

  // ==================================================
  // GESTAO
  // ==================================================

  {
    titulo: "Gestão",

    itens: [
      {
        para: "/usuarios",
        rotulo: "Usuários",
        icone: Users,
        descricao: "Contas e perfis de acesso",
        perfis: ACESSO_ADMINISTRATIVO,
      },
      {
        para: "/auditoria",
        rotulo: "Auditoria",
        icone: History,
        descricao: "Histórico de operações",
        perfis: ACESSO_ADMINISTRATIVO,
      },
      {
        para: "/permissoes",
        rotulo: "Permissões",
        icone: ShieldCheck,
        descricao: "Controle de acesso operacional",
        perfis: ACESSO_ADMINISTRATIVO,
      },
      {
        para: "/estoque",
        rotulo: "Estoque",
        icone: Warehouse,
        descricao: "Inventário, movimentações e controle de estoque",
        perfis: ACESSO_GERENCIAL,
      },

      {
        para: "/relatorios",
        rotulo: "Relatórios",
        icone: ChartNoAxesCombined,
        descricao: "Vendas e movimentos financeiros",
        perfis: ACESSO_GERENCIAL,
      },

      {
        para: "/impressora",
        rotulo: "Impressora",
        icone: Printer,
        descricao: "Configuração da impressora térmica",
        perfis: ACESSO_ADMINISTRATIVO,
      },
    ],
  },
];

// ==================================================
// LISTAGEM COMPLETA DOS ITENS
// ==================================================

export const MENU_ITENS = MENU_SECOES.flatMap((secao) => secao.itens);

// ==================================================
// NORMALIZACAO DO PERFIL
// ==================================================

export function normalizarPerfil(perfil) {
  return String(perfil || "")
    .trim()
    .toUpperCase();
}

// ==================================================
// NORMALIZACAO DO CAMINHO
// ==================================================

export function normalizarCaminho(caminho) {
  return (
    String(caminho || "/")
      .trim()
      .toLowerCase()
      .replace(/\/+$/, "") || "/"
  );
}

// ==================================================
// VALIDACAO DO PERFIL
// ==================================================

export function perfilValido(perfil) {
  return Object.values(PERFIS_MENU).includes(normalizarPerfil(perfil));
}

// ==================================================
// VERIFICACAO DE PERMISSAO DO MENU
// ==================================================

export function podeVisualizarItem(item, perfil) {
  const perfilAtual = normalizarPerfil(perfil);

  if (!perfilValido(perfilAtual)) {
    return false;
  }

  if (!item || !Array.isArray(item.perfis)) {
    return false;
  }

  return item.perfis.includes(perfilAtual);
}

// ==================================================
// FILTRAGEM DO MENU POR PERFIL
// ==================================================

export function obterMenuPorPerfil(perfil) {
  return MENU_SECOES.map((secao) => ({
    ...secao,

    itens: secao.itens.filter((item) => podeVisualizarItem(item, perfil)),
  })).filter((secao) => secao.itens.length > 0);
}

// ==================================================
// LOCALIZACAO DE UMA ROTA
// ==================================================

export function obterItemPorRota(caminho) {
  const rota = normalizarCaminho(caminho);

  return (
    MENU_ITENS.find((item) => normalizarCaminho(item.para) === rota) || null
  );
}

// ==================================================
// VERIFICACAO DE ACESSO A ROTA
// ==================================================

export function podeAcessarRota(caminho, perfil) {
  const item = obterItemPorRota(caminho);

  if (!item) {
    return false;
  }

  return podeVisualizarItem(item, perfil);
}

// ==================================================
// PAGINA INICIAL POR PERFIL
// ==================================================

export function obterPaginaInicial(perfil) {
  const perfilAtual = normalizarPerfil(perfil);

  switch (perfilAtual) {
    case PERFIS_MENU.ADMIN:
    case PERFIS_MENU.GERENTE:
      return "/dashboard";

    case PERFIS_MENU.ATENDENTE:
      return "/pdv";

    case PERFIS_MENU.COZINHA:
    default:
      return null;
  }
}

// ==================================================
// IDENTIFICACAO DA PAGINA ATUAL
// ==================================================

export function obterPaginaAtual(caminho) {
  return (
    obterItemPorRota(caminho) || {
      rotulo: "Painel",
      descricao: "Sistema de gestão comercial",
    }
  );
}

// ==================================================
// FIM - CONFIGURACAO DO MENU
// ==================================================
