import api from "./api";

export async function consultarPeriodo(params,signal){
  const {data}=await api.get("/relatorios/periodo",{params,signal});
  for(const p of [data?.atual,data?.anterior]){
    if(!p?.vendas || !p.caixa || !p.cancelamentos || !p.movimentos ||
      ![p.formas,p.modalidades,p.produtos].every(Array.isArray))
      throw new Error("Resposta de relatório inválida");
  }
  return data;
}

export function exportarCSV(periodo,secoes){
  const escapar=v=>{
    let texto=typeof v==="number"?String(v).replace(".",","):String(v??"");
    if(typeof v==="string" && /^\s*[=+@-]/.test(texto)) texto="'"+texto;
    return '"'+texto.replaceAll('"','""')+'"';
  };
  const linhas=secoes.flatMap(({titulo,colunas,linhas,nota})=>[[titulo],colunas,...linhas,[nota],[]]);
  const csv=linhas.map(l=>l.map(escapar).join(";")).join("\r\n");
  const url=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");
  a.href=url;
  a.download="relatorio-"+periodo.inicio+"-"+periodo.fim+".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
