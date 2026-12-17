import {useEffect,useState} from "react";
import api,{usuarioLogado} from "../services/api";

const normalizar=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
const codigos=x=>[x.codigoInterno,x.codigoBarras,x.codigo].map(normalizar).filter(Boolean);
const ler=chave=>{
  try {
    const dados=JSON.parse(localStorage.getItem(chave));
    return Array.isArray(dados)?dados.filter(Number.isSafeInteger):[];
  }catch{return [];}
};

export default function useCardapio183(p){
  const u=usuarioLogado();
  const chave=u?.empresaId&&u?.id?"pdv.favoritos."+u.empresaId+"."+u.id:null;
  const [memoria,guardar]=useState(()=>({chave,ids:chave?ler(chave):[]}));
  const favoritos=memoria.chave===chave?memoria.ids:[];
  const [consulta,receber]=useState({});
  const [tentativa,repetir]=useState(0);
  const [filtro,filtrar]=useState("todos");
  const [cat,categoria]=useState("");
  const [busca,buscar]=useState("");
  const [disponivel,limitar]=useState(false);
  const [falhaLocal,avisar]=useState(false);
  useEffect(()=>{
    if(!chave)return;
    function atualizar(e){if(e.key===chave||!e.key)guardar({chave,ids:ler(chave)});}
    window.addEventListener("storage",atualizar);
    return ()=>window.removeEventListener("storage",atualizar);
  },[chave]);
  useEffect(()=>{
    if(!chave||filtro!=="top")return;
    const ctrl=new AbortController();
    receber({});
    api.get("/produtos/mais-vendidos",{signal:ctrl.signal,timeout:8000}).then(({data})=>{
      if(!Array.isArray(data)||!data.every(Number.isSafeInteger))throw Error();
      if(!ctrl.signal.aborted)receber({chave,ids:data});
    }).catch(()=>{if(!ctrl.signal.aborted)receber({chave,erro:true});});
    return ()=>ctrl.abort();
  },[chave,tentativa,filtro]);
  function estrela(id){
    if(!chave)return;
    const ids=favoritos.includes(id)?favoritos.filter(v=>v!==id):[...favoritos,id];
    guardar({chave,ids});
    try{localStorage.setItem(chave,JSON.stringify(ids));avisar(false);}catch{avisar(true);}
  }
  const ativos=p.produtos.filter(x=>x.ativo!==false);
  const porId=new Map(ativos.map(x=>[x.id,x]));
  const atalhos=favoritos.map(id=>porId.get(id)).filter(Boolean);
  const top=consulta.chave===chave?consulta:{};
  const origem=filtro==="top"?(top.ids||[]).map(id=>porId.get(id)).filter(Boolean):filtro==="fav"?atalhos:ativos;
  const termo=normalizar(busca);
  const produtos=origem.filter(x=>(!cat||String(p.categoriaProduto(x)?.id)===cat)&&
    (!termo||[normalizar(x.nome),...codigos(x)].some(v=>v.includes(termo)))&&
    (!disponivel||p.saldo(x)>=1000));
  function escolher(f,c=""){filtrar(f);categoria(c);buscar("");}
  function limpar(){escolher("todos");limitar(false);}
  return {favoritos,estrela,atalhos,falhaLocal,top,filtro,escolher,cat,busca,buscar,disponivel,limitar,
    produtos,selecionarCategoria:categoria,limpar,tentar:()=>repetir(t=>t+1)};
}
