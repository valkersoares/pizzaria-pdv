import api from "./api";
export const listarUsuarios = async () => (await api.get("/usuarios")).data;
export const salvarUsuario = async (id, dados) => (await (id == null ? api.post("/usuarios", dados) : api.put(`/usuarios/${id}`, dados))).data;
export const desativarUsuario = async (id) => api.delete(`/usuarios/${id}`);
