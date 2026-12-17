import api from "./api";
export const BASE="/impressora/configuracao", FILA="/impressora/fila";
export const setores={GERAL:"Geral",COZINHA:"Cozinha",CAIXA:"Caixa",DELIVERY:"Delivery"};
export const estados={PENDENTE:"Pendente",PROCESSANDO:"Processando",ENVIADO:"Enviado",FALHA:"Falha",INCERTO:"Incerto",CANCELADO:"Cancelado"};
export const destino=c=>c.modo==="USB"?c.nomeImpressora||"Selecione uma impressora":c.modo==="REDE"?(c.ip||"IP")+":"+c.porta:"Arquivo TXT";
export const data=v=>v?new Date(v).toLocaleString("pt-BR"):"—";
export const titulo=i=>i.status==="ENVIADO"&&/\.txt$/i.test(i.impressoraDestino||"")?"Arquivo gerado":estados[i.status]||i.status;
export const vazio={status:"",setor:"",pedido:"",documento:"",pagina:0,tamanho:20};
export async function consultarFila(f,signal){
  const params=Object.fromEntries(Object.entries(f).filter(([,v])=>v!==""));
  const {data}=await api.get(FILA+"/consulta",{params,signal,timeout:12000});
  if(!Array.isArray(data?.content)||!data.resumo||!Number.isInteger(data.totalPages))throw Error("Atualize o backend da fila de impressão.");
  return data;
}
