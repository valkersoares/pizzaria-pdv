import {avisarAlteracao} from "../utils/eventos188";
import axios from "axios";

// ==================================================
// PIZZARIA PDV PRO
// SERVICO CENTRAL DE COMUNICACAO COM O BACKEND
// ==================================================

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

const CHAVE_USUARIO = "pizzaria_usuario";
const CHAVE_EMPRESA = "pizzaria_empresa";

localStorage.removeItem("pizzaria_auth");

let csrfToken = null;
let csrfHeader = "X-CSRF-TOKEN";
let csrfPromise = null;
let csrfGeracao = 0;

let sessaoValidada = false;
let usuarioAtual = null;
let sessaoGeracao = 0;

// ==================================================
// PERFIS DO SISTEMA
// ==================================================

export const PERFIS = Object.freeze({
  ADMIN: "ADMIN",
  GERENTE: "GERENTE",
  ATENDENTE: "ATENDENTE",
  COZINHA: "COZINHA",
});

// ==================================================
// VALIDACOES AUXILIARES
// ==================================================

function validarId(id, nome = "Identificador") {
  if (
    !["number", "string"].includes(typeof id) ||
    !/^\d+$/.test(String(id).trim())
  ) {
    throw new Error(`${nome} inválido.`);
  }

  const numero = Number(id);

  if (!Number.isSafeInteger(numero) || numero <= 0) {
    throw new Error(`${nome} inválido.`);
  }

  return numero;
}

function validarDecimal(valor, nome, escala = 2, permitirZero = false) {
  if (
    valor === null ||
    valor === undefined ||
    !["number", "string"].includes(typeof valor)
  ) {
    throw new Error(`${nome} inválido.`);
  }

  const texto = String(valor).trim().replace(",", ".");

  const formato = new RegExp(`^\\d+(\\.\\d{1,${escala}})?$`);

  if (!formato.test(texto)) {
    throw new Error(`${nome} deve possuir até ${escala} casas decimais.`);
  }

  const numero = Number(texto);

  const limite = escala === 3 ? 9999999.999 : 99999999.99;

  if (
    !Number.isFinite(numero) ||
    numero < 0 ||
    numero > limite ||
    (!permitirZero && numero === 0)
  ) {
    throw new Error(`${nome} inválido.`);
  }

  return numero;
}

function validarMotivo(motivo) {
  if (typeof motivo !== "string") {
    throw new Error("Informe o motivo da operação.");
  }

  const texto = motivo.trim();

  if (!texto) {
    throw new Error("Informe o motivo da operação.");
  }

  if (texto.length > 500) {
    throw new Error("O motivo deve possuir até 500 caracteres.");
  }

  return texto;
}

function validarDescricao(descricao = "") {
  if (typeof descricao !== "string") {
    throw new Error("Descrição inválida.");
  }

  const texto = descricao.trim();

  if (texto.length > 500) {
    throw new Error("A descrição deve possuir até 500 caracteres.");
  }

  return texto;
}

function validarUsuario(dados) {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
    throw new Error("Dados do usuário autenticado inválidos.");
  }

  const id = validarId(dados.id, "Usuário");

  const empresaId = validarId(dados.empresaId, "Empresa");

  const perfil = String(dados.perfil || "")
    .trim()
    .toUpperCase();

  if (!Object.values(PERFIS).includes(perfil)) {
    throw new Error("Perfil de acesso inválido ou não reconhecido.");
  }

  const email = typeof dados.email === "string" ? dados.email.trim() : "";

  if (!email) {
    throw new Error("Identificação do usuário indisponível.");
  }

  if (
    !Array.isArray(dados.permissoes) ||
    !dados.permissoes.includes(`ROLE_${perfil}`)
  ) {
    throw new Error("Permissões do usuário inconsistentes.");
  }

  return {
    id,
    empresaId,
    perfil,
    email,

    nome: typeof dados.nome === "string" ? dados.nome : "",

    usuario: email,

    permissoes: [...dados.permissoes],
  };
}

// ==================================================
// PROTECAO CSRF
// ==================================================

export function limparCsrf() {
  csrfGeracao++;

  csrfToken = null;
  csrfPromise = null;
  csrfHeader = "X-CSRF-TOKEN";
}

export async function carregarCsrf() {
  if (csrfToken) {
    return csrfToken;
  }

  if (!csrfPromise) {
    const geracao = csrfGeracao;

    const requisicao = api
      .get("/csrf")

      .then((resposta) => {
        const dados = resposta.data;

        if (!dados || typeof dados.token !== "string" || !dados.token.trim()) {
          throw new Error("Token de segurança indisponível.");
        }

        if (geracao !== csrfGeracao) {
          throw new Error("O contexto de segurança foi alterado.");
        }

        csrfToken = dados.token;

        csrfHeader =
          typeof dados.headerName === "string" && dados.headerName.trim()
            ? dados.headerName
            : "X-CSRF-TOKEN";

        return csrfToken;
      })

      .finally(() => {
        if (csrfPromise === requisicao) {
          csrfPromise = null;
        }
      });

    csrfPromise = requisicao;
  }

  return csrfPromise;
}

// ==================================================
// GERENCIAMENTO DA AUTENTICACAO
// ==================================================

export function salvarLogin(dados) {
  const usuario = validarUsuario(dados);

  const empresaAnterior = empresaLogada();

  if (empresaAnterior && Number(empresaAnterior.id) !== usuario.empresaId) {
    localStorage.removeItem(CHAVE_EMPRESA);
  }

  localStorage.removeItem("pizzaria_auth");

  localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));

  usuarioAtual = usuario;

  sessaoValidada = true;

  return usuario;
}

export function limparLogin() {
  sessaoGeracao++;

  sessaoValidada = false;

  usuarioAtual = null;

  localStorage.removeItem("pizzaria_auth");

  localStorage.removeItem(CHAVE_USUARIO);

  localStorage.removeItem(CHAVE_EMPRESA);

  limparCsrf();
}

export function estaLogado() {
  return sessaoValidada === true && usuarioAtual !== null;
}

export function usuarioLogado() {
  if (!estaLogado()) {
    return null;
  }

  return {
    ...usuarioAtual,

    permissoes: [...usuarioAtual.permissoes],
  };
}

// ==================================================
// AUTENTICACAO POR SESSAO
// ==================================================

export async function realizarLogin(email, senha) {
  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof senha !== "string" ||
    !senha
  ) {
    throw new Error("Informe o e-mail e a senha.");
  }

  limparLogin();

  const geracao = sessaoGeracao;

  let autenticacaoPossivel = false;

  try {
    await carregarCsrf();

    autenticacaoPossivel = true;

    const resposta = await api.post("/login", {
      email: email.trim(),
      senha,
    });

    if (geracao !== sessaoGeracao) {
      throw new Error("O contexto da sessão foi alterado.");
    }

    const usuario = validarUsuario(resposta.data);

    // O backend renova o CSRF apos autenticar.

    limparCsrf();

    await carregarCsrf();

    if (geracao !== sessaoGeracao) {
      throw new Error("O contexto da sessão foi alterado.");
    }

    salvarLogin(usuario);

    return usuario;
  } catch (erro) {
    const status = erro.response?.status;

    let encerramentoConfirmado = true;

    // Caso o servidor tenha autenticado o usuario,
    // mas a inicializacao do frontend tenha falhado,
    // tenta encerrar a sessao criada.

    if (autenticacaoPossivel && geracao === sessaoGeracao && status !== 401) {
      try {
        limparCsrf();

        await api.post("/logout");
      } catch (erroLogout) {
        encerramentoConfirmado = erroLogout.response?.status === 401;
      }
    }

    if (geracao === sessaoGeracao) {
      limparLogin();
    }

    if (!encerramentoConfirmado) {
      throw new Error(
        "Não foi possível confirmar o encerramento " +
          "da sessão no servidor. Restabeleça a conexão " +
          "antes de continuar.",
      );
    }

    throw erro;
  }
}

export async function verificarSessao() {
  const geracao = sessaoGeracao;

  try {
    const resposta = await api.get("/eu");

    if (geracao !== sessaoGeracao) {
      return null;
    }

    return salvarLogin(resposta.data);
  } catch (erro) {
    if (erro.response?.status === 401) {
      if (geracao === sessaoGeracao) {
        limparLogin();
      }

      return null;
    }

    if (geracao === sessaoGeracao) {
      limparLogin();
    }

    throw erro;
  }
}

export async function realizarLogout() {
  try {
    await api.post("/logout");
  } catch (erro) {
    if (erro.response?.status !== 401) {
      throw erro;
    }
  }

  limparLogin();
}

// ==================================================
// DADOS DA EMPRESA
// ==================================================

export function empresaLogada() {
  if (!estaLogado()) {
    return null;
  }

  try {
    const empresa = JSON.parse(localStorage.getItem(CHAVE_EMPRESA) || "null");

    if (!empresa || typeof empresa !== "object" || Array.isArray(empresa)) {
      return null;
    }

    if (Number(empresa.id) !== usuarioAtual.empresaId) {
      return null;
    }

    return empresa;
  } catch {
    return null;
  }
}

export function empresaId() {
  return empresaLogada()?.id || null;
}

export async function carregarEmpresa() {
  if (!estaLogado()) {
    throw new Error("Usuário não autenticado.");
  }

  const geracao = sessaoGeracao;

  const empresaEsperada = usuarioAtual.empresaId;

  try {
    const resposta = await api.get("/empresas/atual");

    if (geracao !== sessaoGeracao || !estaLogado()) {
      throw new Error("O contexto da sessão foi alterado.");
    }

    const empresa = resposta.data;

    if (!empresa || typeof empresa !== "object" || Array.isArray(empresa)) {
      throw new Error("Dados da empresa indisponíveis.");
    }

    const id = validarId(empresa.id, "Empresa");

    if (id !== empresaEsperada) {
      throw new Error(
        "A empresa retornada não corresponde " +
          "à empresa do usuário autenticado.",
      );
    }

    localStorage.setItem(
      CHAVE_EMPRESA,
      JSON.stringify({
        ...empresa,
        id,
      }),
    );

    return {
      ...empresa,
      id,
    };
  } catch (erro) {
    if (geracao === sessaoGeracao) {
      localStorage.removeItem(CHAVE_EMPRESA);
    }

    throw erro;
  }
}

// ==================================================
// PERFIS E PERMISSOES
// ==================================================

export function perfilLogado() {
  return String(usuarioLogado()?.perfil || "")
    .trim()
    .toUpperCase();
}

export function possuiPerfil(...perfis) {
  if (!estaLogado()) {
    return false;
  }

  return perfis
    .flat()
    .map((perfil) => String(perfil).trim().toUpperCase())
    .includes(perfilLogado());
}

export function podeGerenciar() {
  return possuiPerfil(PERFIS.ADMIN, PERFIS.GERENTE);
}

export function podeOperarPDV() {
  return possuiPerfil(PERFIS.ADMIN, PERFIS.GERENTE, PERFIS.ATENDENTE);
}

export function podeEstornar() {
  return podeGerenciar();
}

export function podeMovimentarEstoque() {
  return podeGerenciar();
}

export function podeVisualizarRelatorios() {
  return podeGerenciar();
}

export function podeGerenciarUsuarios() {
  return possuiPerfil(PERFIS.ADMIN);
}

export function podeGerenciarEmpresa() {
  return possuiPerfil(PERFIS.ADMIN);
}

export function podeGerenciarImpressora() {
  return possuiPerfil(PERFIS.ADMIN);
}

export function podeRealizarSangria() {
  return podeGerenciar();
}

export function podeRealizarSuprimento() {
  return podeGerenciar();
}

export function podeConsultarCardapio() {
  return possuiPerfil(
    PERFIS.ADMIN,
    PERFIS.GERENTE,
    PERFIS.ATENDENTE,
    PERFIS.COZINHA,
  );
}

function exigirPermissao(
  permitido,
  mensagem = "Seu perfil não possui autorização para esta operação.",
) {
  if (!estaLogado()) {
    throw new Error("Sessão inválida ou expirada.");
  }

  if (!permitido) {
    throw new Error(mensagem);
  }
}

// ==================================================
// FORMAS DE PAGAMENTO
// ==================================================

export const FORMAS_PAGAMENTO = Object.freeze([
  Object.freeze({
    valor: "DINHEIRO",
    nome: "Dinheiro",
  }),

  Object.freeze({
    valor: "PIX",
    nome: "Pix",
  }),

  Object.freeze({
    valor: "DEBITO",
    nome: "Cartão de débito",
  }),

  Object.freeze({
    valor: "CREDITO",
    nome: "Cartão de crédito",
  }),

  Object.freeze({
    valor: "VOUCHER",
    nome: "Voucher",
  }),
]);

function validarFormaPagamento(forma) {
  const valor = String(forma || "")
    .trim()
    .toUpperCase();

  const valida = FORMAS_PAGAMENTO.some((item) => item.valor === valor);

  if (!valida) {
    throw new Error("Forma de pagamento inválida.");
  }

  return valor;
}

function prepararPagamento(dados) {
  const forma = validarFormaPagamento(dados?.forma);

  const valor = validarDecimal(dados?.valor, "Valor do pagamento");

  const valorRecebido =
    dados?.valorRecebido === null || dados?.valorRecebido === undefined
      ? valor
      : validarDecimal(dados.valorRecebido, "Valor recebido");

  if (valorRecebido < valor) {
    throw new Error("O valor recebido é inferior ao pagamento.");
  }

  if (forma !== "DINHEIRO" && valorRecebido !== valor) {
    throw new Error("Somente pagamentos em dinheiro permitem troco.");
  }

  return {
    forma,
    valor,
    valorRecebido,
  };
}

// ==================================================
// PAGAMENTOS E ESTORNOS
// ==================================================

function validarChaveIdempotencia(chave) {
  if (typeof chave !== "string" || !chave.trim() || chave.trim().length > 100) {
    throw new Error("Chave de idempotência inválida.");
  }

  return chave.trim();
}

export function gerarChaveIdempotencia() {
  return globalThis.crypto.randomUUID();
}

function prepararRecebimento(pedidoId, pagamentos, chaveIdempotencia) {
  if (!Array.isArray(pagamentos) || pagamentos.length === 0) {
    throw new Error("Informe os pagamentos.");
  }

  return {
    pedidoId: validarId(pedidoId, "Pedido"),
    pagamentos: pagamentos.map(prepararPagamento),
    chaveIdempotencia: validarChaveIdempotencia(chaveIdempotencia),
  };
}

export const pagamentosApi = {
  async resumo(pedidoId) {
    exigirPermissao(podeOperarPDV());

    const id = validarId(pedidoId, "Pedido");

    const resposta = await api.get(`/pagamentos/pedido/${id}/resumo`);

    return resposta.data;
  },

  async registrarParcial(pedidoId, pagamentos, chaveIdempotencia) {
    exigirPermissao(podeOperarPDV());

    const dados = prepararRecebimento(pedidoId, pagamentos, chaveIdempotencia);

    const resposta = await api.post("/pagamentos/parcial", dados);

    return resposta.data;
  },

  async quitar(pedidoId, pagamentos, chaveIdempotencia) {
    exigirPermissao(podeOperarPDV());

    const dados = prepararRecebimento(pedidoId, pagamentos, chaveIdempotencia);

    const resposta = await api.post("/pagamentos/quitacao", dados);

    return resposta.data;
  },

  async estornarParcial(
    pedidoId,
    pagamentoId,
    valor,
    motivo,
    chaveIdempotencia,
  ) {
    exigirPermissao(
      podeEstornar(),
      "Seu perfil não possui permissão para realizar estornos.",
    );

    const resposta = await api.post("/pagamentos/estorno/parcial", {
      pedidoId: validarId(pedidoId, "Pedido"),

      pagamentoId: validarId(pagamentoId, "Pagamento"),

      valor: validarDecimal(valor, "Valor do estorno"),

      motivo: validarMotivo(motivo),

      chaveIdempotencia: validarChaveIdempotencia(chaveIdempotencia),
    });

    return resposta.data;
  },
  async listar(pedidoId = null) {
    exigirPermissao(podeOperarPDV());

    const params = {};

    if (pedidoId !== null) {
      params.pedidoId = validarId(pedidoId, "Pedido");
    }

    const resposta = await api.get("/pagamentos", { params });

    return resposta.data;
  },

  async registrar(pedidoId, dados) {
    exigirPermissao(podeOperarPDV());

    const pagamento = prepararPagamento(dados);

    const resposta = await api.post("/pagamentos", {
      pedidoId: validarId(pedidoId, "Pedido"),

      ...pagamento,
    });

    return resposta.data;
  },

  async registrarCombinado(pedidoId, pagamentos) {
    exigirPermissao(podeOperarPDV());

    if (!Array.isArray(pagamentos) || pagamentos.length === 0) {
      throw new Error("Informe os pagamentos da venda.");
    }

    const resposta = await api.post("/pagamentos/combinado", {
      pedidoId: validarId(pedidoId, "Pedido"),

      pagamentos: pagamentos.map(prepararPagamento),
    });

    return resposta.data;
  },

  // ==================================================
  // ESTORNO FINANCEIRO
  // ==================================================

  async estornar(pedidoId, motivo) {
    exigirPermissao(
      podeEstornar(),
      "Seu perfil não possui permissão para estornar vendas.",
    );

    const id = validarId(pedidoId, "Pedido");

    const motivoValidado = validarMotivo(motivo);

    // Endpoint confirmado no PagamentoController.

    const resposta = await api.post(`/pagamentos/${id}/estornar`, {
      motivo: motivoValidado,
    });

    return resposta.data;
  },
};

// ==================================================
// CAIXA
// ==================================================

export const caixaApi = {
  async listar() {
    exigirPermissao(podeOperarPDV());

    const resposta = await api.get("/caixa");

    return resposta.data;
  },

  async turno() {
    exigirPermissao(podeOperarPDV());

    const resposta = await api.get("/caixa/turno");

    return resposta.data;
  },

  async saldo() {
    exigirPermissao(podeOperarPDV());

    const resposta = await api.get("/caixa/saldo");

    return resposta.data;
  },

  async abrir(valor, descricao = "") {
    exigirPermissao(podeOperarPDV());

    const resposta = await api.post("/caixa/abrir", {
      valor: validarDecimal(valor, "Valor de abertura", 2, true),

      descricao: validarDescricao(descricao),
    });

    return resposta.data;
  },

  async sangria(valor, descricao = "") {
    exigirPermissao(
      podeRealizarSangria(),
      "Seu perfil não possui permissão para realizar sangrias.",
    );

    const resposta = await api.post("/caixa/sangria", {
      valor: validarDecimal(valor, "Valor da sangria"),

      descricao: validarMotivo(descricao),
    });

    return resposta.data;
  },

  async suprimento(valor, descricao = "") {
    exigirPermissao(
      podeRealizarSuprimento(),
      "Seu perfil não possui permissão para realizar suprimentos.",
    );

    const resposta = await api.post("/caixa/suprimento", {
      valor: validarDecimal(valor, "Valor do suprimento"),

      descricao: validarMotivo(descricao),
    });

    return resposta.data;
  },

  async fechar(valor, descricao = "") {
    exigirPermissao(podeOperarPDV());

    // Parametro confirmado no CaixaController:
    // valorInformado.

    const resposta = await api.post("/caixa/fechar", {
      valorInformado: validarDecimal(valor, "Valor informado", 2, true),

      descricao: validarDescricao(descricao),
    });

    return resposta.data;
  },
};

// ==================================================
// ESTOQUE
// ==================================================

async function movimentarEstoque(produtoId, operacao, quantidade, motivo) {
  exigirPermissao(
    podeMovimentarEstoque(),
    "Seu perfil não possui permissão para movimentar estoque.",
  );

  if (!["entrada", "saida", "ajuste"].includes(operacao)) {
    throw new Error("Operação de estoque inválida.");
  }

  const id = validarId(produtoId, "Produto");

  const resposta = await api.post(`/produtos/${id}/estoque/${operacao}`, {
    quantidade: validarDecimal(
      quantidade,
      "Quantidade",
      3,
      operacao === "ajuste",
    ),

    motivo: validarMotivo(motivo),
  });

  return resposta.data;
}

export const estoqueApi = {
  entrada(produtoId, quantidade, motivo) {
    return movimentarEstoque(produtoId, "entrada", quantidade, motivo);
  },

  saida(produtoId, quantidade, motivo) {
    return movimentarEstoque(produtoId, "saida", quantidade, motivo);
  },

  ajuste(produtoId, quantidade, motivo) {
    return movimentarEstoque(produtoId, "ajuste", quantidade, motivo);
  },

  async historico(produtoId = null) {
    exigirPermissao(podeMovimentarEstoque());

    const url =
      produtoId === null
        ? "/produtos/estoque/historico"
        : `/produtos/${validarId(produtoId, "Produto")}/estoque/historico`;

    const resposta = await api.get(url);

    return resposta.data;
  },

  async estoqueBaixo() {
    exigirPermissao(podeMovimentarEstoque());

    const resposta = await api.get("/produtos/estoque/baixo");

    return resposta.data;
  },
};

// ==================================================
// RELATORIOS FINANCEIROS
// ==================================================

export const relatoriosApi = {
  async vendas(data = null) {
    exigirPermissao(podeVisualizarRelatorios());

    const resposta = await api.get("/relatorios/vendas", {
      params: data ? { data } : {},
    });

    return resposta.data;
  },

  async ticketMedio(data = null) {
    exigirPermissao(podeVisualizarRelatorios());

    const resposta = await api.get("/relatorios/ticket-medio", {
      params: data ? { data } : {},
    });

    return resposta.data;
  },

  async maisVendidos(data = null) {
    exigirPermissao(podeVisualizarRelatorios());

    const resposta = await api.get("/relatorios/mais-vendidos", {
      params: data ? { data } : {},
    });

    return resposta.data;
  },

  async resumo(data = null) {
    exigirPermissao(podeVisualizarRelatorios());

    const resposta = await api.get("/relatorios/resumo", {
      params: data ? { data } : {},
    });

    return resposta.data;
  },
};

// ==================================================
// RESUMO OPERACIONAL
// ==================================================

export const resumoApi = {
  async dia(data = null) {
    exigirPermissao(podeOperarPDV());

    const resposta = await api.get("/resumo/dia", {
      params: data ? { data } : {},
    });

    return resposta.data;
  },

  async fechadas(data = null) {
    exigirPermissao(podeOperarPDV());

    const resposta = await api.get("/resumo/fechadas", {
      params: data ? { data } : {},
    });

    return resposta.data;
  },

  async retirada() {
    exigirPermissao(podeOperarPDV());

    const resposta = await api.get("/resumo/retirada");

    return resposta.data;
  },
};

// ==================================================
// DASHBOARD GERENCIAL
// ==================================================

export const dashboardApi = {
  async consultar(dataInicial = null, dataFinal = null, signal = undefined) {
    exigirPermissao(podeVisualizarRelatorios());

    const params = {};

    if (Boolean(dataInicial) !== Boolean(dataFinal)) {
      throw new Error("Informe as duas datas do período.");
    }

    if (dataInicial && dataFinal) {
      params.dataInicial = dataInicial;
      params.dataFinal = dataFinal;
    }

    const resposta = await api.get("/dashboard", {
      params,
      signal,
    });

    return resposta.data;
  },
};

// ==================================================
// INTERCEPTADOR DE REQUISICOES
// ==================================================

const reimpressoesEmAndamento = new Map();

function liberarBloqueioReimpressao(config) {
  const operacao = config?.pdvReimpressao;
  if (
    operacao &&
    reimpressoesEmAndamento.get(operacao.identificador) === operacao.chave
  ) {
    reimpressoesEmAndamento.delete(operacao.identificador);
  }
}

api.interceptors.request.use(async (config) => {
  const geracao = sessaoGeracao;

  config.pdvSessaoGeracao = geracao;

  const metodo = (config.method || "get").toUpperCase();

  const metodosSeguros = ["GET", "HEAD", "OPTIONS", "TRACE"];

  if (!metodosSeguros.includes(metodo)) {
    const token = await carregarCsrf();

    if (geracao !== sessaoGeracao) {
      throw new Error("O contexto da sessão foi alterado.");
    }

    config.headers = config.headers || {};

    config.headers[csrfHeader] = token;
  }

  // Preparar a reimpressao somente apos validar o CSRF e a sessao.
  const rota = String(config.url || "");
  const correspondencia = rota.match(
    /^\/impressora\/fila\/(\d+)\/reimprimir\/?$/,
  );

  if (metodo === "POST" && correspondencia) {
    exigirPermissao(podeOperarPDV());
    const impressaoId = validarId(correspondencia[1], "Impressão");
    const identificador = `${usuarioAtual.empresaId}:${impressaoId}`;
    if (reimpressoesEmAndamento.has(identificador)) {
      throw new Error("Já existe uma solicitação de reimpressão em andamento.");
    }
    const chaveStorage = `pizzaria_reimpressao_${usuarioAtual.empresaId}_${impressaoId}`;
    let chave = localStorage.getItem(chaveStorage);
    if (!chave) {
      chave = gerarChaveIdempotencia();
      localStorage.setItem(chaveStorage, chave);
    }
    config.headers = config.headers || {};
    config.headers["Idempotency-Key"] = chave;
    config.pdvReimpressao = { identificador, chave, chaveStorage };
    reimpressoesEmAndamento.set(identificador, chave);
  }

  return config;
});

// ==================================================
// INTERCEPTADOR DE RESPOSTAS
// ==================================================

api.interceptors.response.use(
  (resposta) => {
    liberarBloqueioReimpressao(resposta.config);
    const geracao = resposta.config?.pdvSessaoGeracao;

    if (geracao !== undefined && geracao !== sessaoGeracao) {
      throw new Error("Resposta descartada porque a sessão foi alterada.");
    }

    try { avisarAlteracao(usuarioLogado()?.empresaId,resposta.config); } catch { /* A resposta continua válida. */ }
    const operacao = resposta.config?.pdvReimpressao;
    if (
      operacao &&
      resposta.data?.id &&
      localStorage.getItem(operacao.chaveStorage) === operacao.chave
    ) {
      localStorage.removeItem(operacao.chaveStorage);
    }
    return resposta;
  },

  (erro) => {
    liberarBloqueioReimpressao(erro.config);
    if (axios.isCancel(erro)) {
      return Promise.reject(erro);
    }

    const status = erro.response?.status;

    const url = erro.config?.url || "";

    const geracao = erro.config?.pdvSessaoGeracao;

    if (geracao !== undefined && geracao !== sessaoGeracao) {
      return Promise.reject(erro);
    }

    if (status === 401) {
      limparLogin();

      const rotaPublica = ["/login", "/configuracao"].includes(
        window.location.pathname,
      );

      if (
        url !== "/login" &&
        url !== "/eu" &&
        url !== "/logout" &&
        !rotaPublica
      ) {
        window.location.replace("/login");
      }
    }

    if (status === 403) {
      limparCsrf();
    }

    // Nao repetir automaticamente requisicoes
    // financeiras ou movimentacoes de estoque.

    return Promise.reject(erro);
  },
);

// ==================================================
// TRATAMENTO CENTRALIZADO DE ERROS
// ==================================================

export function mensagemErro(erro) {
  if (!erro) {
    return "Erro desconhecido.";
  }

  if (axios.isCancel(erro)) {
    return "Operação cancelada.";
  }

  const dados = erro.response?.data;

  const status = erro.response?.status;

  if (status && status >= 500) {
    return "O servidor não conseguiu concluir a operação.";
  }

  if (
    typeof dados === "string" &&
    dados.trim() &&
    !dados.trim().startsWith("<")
  ) {
    return dados;
  }

  if (typeof dados?.erro === "string" && dados.erro.trim()) {
    return dados.erro;
  }

  if (typeof dados?.message === "string" && dados.message.trim()) {
    return dados.message;
  }

  switch (status) {
    case 400:
      return "Verifique os dados informados.";

    case 401:
      return "Sessão inválida ou expirada.";

    case 403:
      return "Acesso negado ou token de segurança inválido.";

    case 404:
      return "Registro não encontrado.";

    case 409:
      return "A operação não pode ser realizada no estado atual.";

    case 422:
      return "Os dados informados não puderam ser processados.";

    case 429:
      return "Muitas solicitações. Aguarde e tente novamente.";

    default:
      break;
  }

  if (!erro.response) {
    if (!axios.isAxiosError(erro) && erro.message) {
      return erro.message;
    }

    return "Não foi possível comunicar com o servidor.";
  }

  return "Não foi possível completar a operação.";
}

// ==================================================
// EXPORTACAO PRINCIPAL
// ==================================================

export default api;

// ==================================================
// FIM - PIZZARIA PDV PRO
// ==================================================
