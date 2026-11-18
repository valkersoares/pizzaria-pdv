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
