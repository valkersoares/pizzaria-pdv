import axios from "axios";

const api = axios.create({
  baseURL: "/api",
});

const CHAVE = "pizzaria_auth";

export function salvarLogin(usuario, senha, dados) {
  localStorage.setItem(CHAVE, btoa(usuario + ":" + senha));
  localStorage.setItem("pizzaria_usuario", JSON.stringify(dados || {}));
}

export function limparLogin() {
  localStorage.removeItem(CHAVE);
  localStorage.removeItem("pizzaria_usuario");
  localStorage.removeItem("pizzaria_empresa");
}

export function estaLogado() {
  return localStorage.getItem(CHAVE) !== null;
}

export function usuarioLogado() {
  try {
    return JSON.parse(localStorage.getItem("pizzaria_usuario") || "{}");
  } catch {
    return {};
  }
}

/** Devolve a empresa do usuario logado (id e nome). */
export function empresaLogada() {
  try {
    return JSON.parse(localStorage.getItem("pizzaria_empresa") || "{}");
  } catch {
    return {};
  }
}

/** Devolve o id da empresa logada, ou null. */
export function empresaId() {
  const e = empresaLogada();
  return e && e.id ? e.id : null;
}

/**
 * Busca a empresa do usuario no backend e guarda no navegador.
 * Chamado logo depois do login.
 */
export async function carregarEmpresa() {
  try {
    const r = await api.get("/empresas/atual");
    localStorage.setItem("pizzaria_empresa", JSON.stringify(r.data || {}));
    return r.data;
  } catch {
    return null;
  }
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(CHAVE);
  if (token) {
    config.headers.Authorization = "Basic " + token;
  }
  return config;
});

api.interceptors.response.use(
  (resposta) => resposta,
  (erro) => {
    if (erro.response && erro.response.status === 401) {
      limparLogin();
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(erro);
  },
);

export function mensagemErro(erro) {
  if (!erro) return "Erro desconhecido.";
  const dados = erro.response && erro.response.data;
  if (typeof dados === "string" && dados.length > 0) return dados;
  if (dados && dados.erro) return dados.erro;
  if (dados && dados.message) return dados.message;
  if (erro.message) return erro.message;
  return "Nao foi possivel completar a operacao.";
}

export default api;
