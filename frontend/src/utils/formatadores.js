// ==================================================
// PIZZARIA PDV PRO - FORMATADORES GLOBAIS
// ==================================================

export function dinheiro(valor) {
  const numero = Number(valor ?? 0);

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(numero) ? numero : 0);
}

export function dataBrasil(valor = new Date()) {
  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) return "—";

  return data.toLocaleDateString("pt-BR");
}

export function horaBrasil(valor = new Date()) {
  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) return "—";

  return data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function dataHoraBrasil(valor = new Date()) {
  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) return "—";

  return `${dataBrasil(data)} às ${horaBrasil(data)}`;
}