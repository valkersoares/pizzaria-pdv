import {useEffect,useState} from "react";
import {consultarFila,vazio} from "../services/impressao179";
export default function useFila179(ativa,pausa){
  const [consulta,consultar]=useState(vazio),[resultado,set]=useState({});
  const [auto,automatico]=useState(true),[versao,atualizar]=useState(0);
  const chave=JSON.stringify(consulta);
  useEffect(()=>{
    if(!ativa)return;
    const ctrl=new AbortController();
    set(r=>({...r.chave===chave?r:{chave},carregando:true}));
    consultarFila(consulta,ctrl.signal).then(d=>{
      if(ctrl.signal.aborted)return;
      if(consulta.pagina>0&&consulta.pagina>=d.totalPages){
        consultar({...consulta,pagina:Math.max(0,d.totalPages-1)});return;
      }
      set({chave,d,hora:new Date().toLocaleTimeString("pt-BR")});
    }).catch(e=>{
      if(ctrl.signal.aborted)return;
      set({chave,erro:e.response?.status===404?"Consulta indisponível. Confira a instalação do backend 179.":"Não foi possível atualizar a fila. Tente novamente."});
    });
    return ()=>ctrl.abort();
  },[ativa,versao,consulta,chave]);
  useEffect(()=>{
    if(!ativa||pausa||!auto||resultado.carregando)return;
    const timer=setInterval(()=>{if(!document.hidden)atualizar(v=>v+1);},15000);
    return ()=>clearInterval(timer);
  },[ativa,pausa,auto,resultado.carregando]);
  return {...(resultado.chave===chave?resultado:{carregando:true}),consulta,consultar,auto,automatico,atualizar:()=>atualizar(v=>v+1)};
}
