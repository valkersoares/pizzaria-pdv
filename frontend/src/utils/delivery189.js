import {financeiro,centavos,reais} from "./delivery187.js";

export function duracao(inicio,fim){
  const ms = new Date(fim??"").getTime()-new Date(inicio??"").getTime();
  if(!Number.isFinite(ms)||ms<0)return null;
  const min=Math.floor(ms/60000);
  if(min<60)return min+" min";
  const h=Math.floor(min/60);
  return h>=24 ? Math.floor(h/24)+" d "+h%24+" h" : h+" h "+min%60+" min";
}

export function pagamento(p){
  const f=financeiro(p);
  if(f.conferir||!(centavos(p.total)>0))return {id:"revisar",texto:"Conferir pagamento"};
  if(f.pendente===0)return {id:"pago",texto:"Quitado"};
  return {id:"pendente",texto:f.liquido>0?"Faltam "+reais(f.pendente):"A receber"};
}

export function inicioEtapa(p){
  return p.despachadoEm||p.aguardandoEnvioDesde||p.criadoEm;
}

export function conferirSaida(p,atual,empresa){
  if(!atual || Number(atual.id)!==Number(p.id) || atual.tipo!=="DELIVERY" ||
     (atual.empresaId!=null && Number(atual.empresaId)!==Number(empresa)) ||
     atual.status!=="FINALIZADO" || atual.entregueEm || !atual.aguardandoEnvioDesde ||
     (atual.despachadoEm??null)!==(p.despachadoEm??null) ||
     (atual.entregadorId??null)!==(p.entregadorId??null) ||
     atual.enderecoEntrega!==p.enderecoEntrega || atual.clienteNome!==p.clienteNome ||
     centavos(atual.total)!==centavos(p.total) || pagamento(atual).id!=="pago")
    throw new Error("O pedido #"+p.id+" mudou ou a quitação não confere. Verifique a fila atualizada.");
}
