import {useEffect,useRef} from "react";
import {usuarioLogado} from "../services/api";
import {acompanhar} from "../utils/eventos188";

export default function useAtendimento188(atualizar) {
  const empresa=usuarioLogado()?.empresaId;
  const atual=useRef(atualizar);
  useEffect(()=>{atual.current=atualizar;});
  useEffect(()=>acompanhar(empresa,()=>atual.current()),[empresa]);
}
