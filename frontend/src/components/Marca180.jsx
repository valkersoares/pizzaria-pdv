import {useEffect, useState} from "react";
import icone from "../assets/pdv180.svg";
import "../styles/entrada180.css";

export function logoValida(valor){
  return typeof valor==="string" && valor.length<=140000 &&
    /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(valor) ? valor : null;
}

export default function Marca({logo,nome,compacta=false}){
  const [falha,definirFalha]=useState(null);
  const imagem=logo!==falha?logoValida(logo):null;
  const titulo=nome&&nome.trim().toUpperCase()!=="PDV PRO"?nome.trim()+" · PDV PRO":"PDV PRO";
  useEffect(()=>{
    let link=document.querySelector('link[rel="icon"]');
    if(!link){
      link=document.createElement("link");
      link.rel="icon";
      document.head.append(link);
    }
    function aplicar(src){
      link.type=src?"image/png":"image/svg+xml";
      link.href=src||icone;
    }
    aplicar(imagem);
    document.title=titulo;
    return ()=>{aplicar(null);document.title="PDV PRO";};
  },[imagem,titulo]);
  return <div className="identidade180" aria-label={imagem?nome:"PDV Pro"} title={nome} role="img">
    <img key={imagem||icone} src={imagem||icone} alt="" onError={()=>definirFalha(imagem)}/>
    {imagem&&!compacta?<span className="marca181-nome">{nome}</span>:<b>PDV <em>PRO</em></b>}
  </div>;
}
