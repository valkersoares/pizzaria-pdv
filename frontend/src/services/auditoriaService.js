import api from "./api";

export async function consultarHistorico(tipo, pagina, tamanho, signal, filtros) {
  const { data } = await api.get("/auditoria/" + tipo, { params: { pagina, tamanho, ...filtros }, signal });
  if (!Number.isInteger(data?.total) || !Array.isArray(data?.registros) || typeof data.temProxima !== "boolean") {
    throw new Error("Resposta inválida");
  }
  return data;
}

export async function consultarTurno(id, signal) {
  const {data} = await api.get("/auditoria/turnos/" + encodeURIComponent(id), {signal});
  if (String(data?.turno?.id) !== String(id) || !Array.isArray(data.formas) || !data.total)
    throw new Error("Conferência inválida");
  return data;
}
