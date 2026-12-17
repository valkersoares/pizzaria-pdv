import {telefoneBR} from "../../utils/delivery187";
import {useRef,useState} from "react";
import {MapPin, UserRound, Pencil, ChevronUp} from "lucide-react";
import "../../styles/cliente-delivery.css";

export default function ClienteDelivery({nome,id,telefone,endereco,taxa,alterarNome,alterarTelefone,alterarEndereco,alterarTaxa,substituir,bloqueado}){
  const [compacto,recolher]=useState(false);
  const [erro,avisar]=useState("");
  const campo=useRef(null);
  const completo=!!(nome.trim()&&telefone.replace(/\D/g,"").length>=8&&endereco.trim());
  const preenchido=!!(id||nome||telefone||endereco);
  function limpar(){
    if(bloqueado||!window.confirm("Limpar nome, telefone e endereço? Os itens e a taxa serão mantidos."))return;
    substituir(null,"","","");
    recolher(false);
    requestAnimationFrame(()=>campo.current?.focus());
  }
  function valor(s){
    const v=s.trim().replace(",",".");
    if(!/^\d{0,8}(\.\d{0,2})?$/.test(v)){avisar("Taxa não alterada. Use até duas casas decimais.");return;}
    avisar("");alterarTaxa(v.startsWith(".")?"0"+v:v);
  }
  const resumo=completo&&compacto;
  return <div className="cd182">
    <div className="cd-linha">
      <strong><UserRound size={16}/>{resumo?nome:id?"Cliente #"+id:"Dados da entrega"}</strong>
      {resumo&&<span>{telefoneBR(telefone)}</span>}
      {!resumo&&preenchido&&<button type="button" disabled={bloqueado} onClick={limpar}>Limpar dados</button>}
      {completo&&<button type="button" onClick={()=>recolher(!resumo)}>{resumo?<Pencil size={14}/>:<ChevronUp size={14}/>}{resumo?"Editar":"Recolher"}</button>}
    </div>
    {resumo?<div className="cd-resumo"><MapPin size={15}/>{endereco}</div>:
    <fieldset disabled={bloqueado} className="cd-campos">
      <label>Nome do cliente<input ref={campo} aria-invalid={!nome.trim()} readOnly={id!=null} autoComplete="off" value={nome} maxLength={120} placeholder="Nome para entrega"
        title={id!=null?"Use Limpar dados para trocar o cliente":undefined}
        onChange={e=>alterarNome(e.target.value)}/></label>
      <label>Telefone<input type="tel" aria-invalid={telefone.replace(/\D/g,"").length<8} autoComplete="off" value={telefone} onBlur={()=>{if(!id&&telefoneBR(telefone)!==telefone)alterarTelefone(telefoneBR(telefone))}} maxLength={30} placeholder="(00) 00000-0000" onChange={e=>alterarTelefone(e.target.value)}/></label>
      <label className="cd-local">Endereço de entrega<input aria-invalid={!endereco.trim()} value={endereco} maxLength={500} placeholder="Rua, número, bairro e complemento" onChange={e=>alterarEndereco(e.target.value)}/></label>
      <label className="cd-taxa">Taxa (R$)<input inputMode="decimal" aria-label="Taxa de entrega em reais" value={typeof taxa==="number"?taxa.toFixed(2).replace(".",","):String(taxa??"").replace(".",",")}
        onFocus={e=>e.target.select()} onChange={e=>valor(e.target.value)}
        onBlur={()=>alterarTaxa(Number(taxa||0).toFixed(2))}/></label>
    </fieldset>}
    {erro&&<small role="alert">{erro}</small>}
  </div>;
}
