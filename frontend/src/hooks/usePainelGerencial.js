import {useEffect, useState} from "react";
import api, {dashboardApi} from "../services/api";
import {consultarPeriodo} from "../services/relatorioPeriodo";
import {calcularPeriodo} from "../utils/periodosDashboard";

function lista(data){
  const rows=Array.isArray(data)?data:data?.content;
  if(!Array.isArray(rows)) throw Error("Lista indisponível");
  return rows;
}

async function reposicao(signal){
  const [produtos,saldos]=await Promise.all(["/produtos","/produtos/estoque/disponibilidade"]
    .map(url=>api.get(url,{signal}).then(r=>lista(r.data))));
  const mapa=new Map(saldos.map(s=>[String(s.produtoId),s]));
  const alertas=[];
  let invalidos=0;
  for(const p of produtos){
    if(!p.ativo||!p.controlaEstoque)continue;
    const s=mapa.get(String(p.id));
    const valores=[s?.estoqueFisico,s?.estoqueReservado,s?.estoqueDisponivel,p.estoqueMinimo];
    const [fisico,reservado,livre,minimo]=valores.map(Number);
    if(!s?.controlaEstoque||s.saldoInconsistente!==false||
       valores.some(v=>v==null||v===""||!Number.isFinite(+v)||+v<0)||
       Math.abs(fisico-reservado-livre)>=0.000001){
      invalidos++;
      continue;
    }
    if(livre<=minimo)alertas.push({id:p.id,nome:p.nome,livre,minimo,reservado});
  }
  return {alertas:alertas.sort((a,b)=>a.livre-b.livre),invalidos};
}

export default function usePainelGerencial(filtro){
  const [versao,atualizar]=useState(0);
  const [estado,set]=useState({});
  const datas=calcularPeriodo(filtro.id,filtro);
  const {dataInicial:inicio,dataFinal:fim}=datas;
  const chave=inicio+"|"+fim;
  useEffect(()=>{
    function renovar(){if(!document.hidden)atualizar(n=>n+1);}
    const timer=setInterval(renovar,60000);
    document.addEventListener("visibilitychange",renovar);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",renovar);};
  },[]);
  useEffect(()=>{
    const ctrl=new AbortController();
    const {signal}=ctrl;
    let ativo=true;
    const limite=setTimeout(()=>ctrl.abort(),25000);
    set(prev=>({...prev.chave===chave?prev:{chave},ocupado:true}));
    const fontes={
      painel:dashboardApi.consultar(inicio,fim,signal).then(d=>{
        if(d?.dataInicial!==inicio||d?.dataFinal!==fim)throw Error("Período divergente");
        return d;
      }),
      rel:consultarPeriodo({inicio,fim},signal).then(r=>{
        if(r.atual.inicio!==inicio||r.atual.fim!==fim)throw Error("Período divergente");
        return r;
      }),
      pedidos:api.get("/pedidos/pendencias",{signal}).then(r=>lista(r.data)),
      estoque:reposicao(signal)
    };
    Promise.allSettled(Object.values(fontes)).then(resultados=>{
      clearTimeout(limite);
      if(!ativo)return;
      const dados={chave,ocupado:false,hora:new Date().toLocaleTimeString("pt-BR")};
      Object.keys(fontes).forEach((k,i)=>dados[k]=resultados[i].value??null);
      set(dados);
    });
    return ()=>{ativo=false;clearTimeout(limite);ctrl.abort();};
  },[inicio,fim,chave,versao]);
  return {datas,...(estado.chave===chave?estado:{ocupado:true}),recarregar:()=>atualizar(n=>n+1)};
}
