import api,{usuarioLogado} from "./api";
function validar({data}){
  if(data?.empresaId!==usuarioLogado()?.empresaId||!Number.isInteger(data?.versao)||
    !data?.cadastro?.nome||data?.preferencias?.operacao?.semana?.length!==7)
    throw Error("Não foi possível confirmar a empresa da sessão.");
  return data;
}
export const consultarGestao=signal=>api.get("/empresas/gestao",{signal}).then(validar);
export const salvarGestao=dados=>api.put("/empresas/gestao",dados).then(validar);

export function emFuncionamento(op,agora){
  if(!op?.exibirHorario||op.semana?.length!==7)return null;
  const i=(agora.getDay()+6)%7;
  const hoje=op.semana[i], anterior=op.semana[(i+6)%7];
  const hora=String(agora.getHours()).padStart(2,"0")+":"+String(agora.getMinutes()).padStart(2,"0");
  return (anterior.aberto&&anterior.inicio>anterior.fim&&hora<anterior.fim)||
    (hoje.aberto&&hora>=hoje.inicio&&(hoje.inicio>hoje.fim||hora<hoje.fim));
}

export async function prepararLogo(arquivo){
  if(!["image/jpeg","image/png"].includes(arquivo.type)||arquivo.size>4194304)
    throw Error("Escolha um PNG ou JPEG de até 4 MB.");
  const foto=await createImageBitmap(arquivo);
  try{
    const canvas=document.createElement("canvas");
    for(const limite of [320,220,150,100]){
      const escala=Math.min(1,limite/Math.max(foto.width,foto.height));
      canvas.width=Math.max(1,Math.round(foto.width*escala));
      canvas.height=Math.max(1,Math.round(foto.height*escala));
      canvas.getContext("2d").drawImage(foto,0,0,canvas.width,canvas.height);
      const logo=canvas.toDataURL("image/png");
      if(logo.length<136500)return logo;
    }
    throw Error("Use uma imagem menor.");
  }finally{foto.close();}
}
