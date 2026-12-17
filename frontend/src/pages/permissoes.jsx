import {useEffect, useState} from 'react';
import {listarPermissoes, salvarLote} from '../services/permissaoService';
import Acessos from "../components/usuarios/Acessos";
import {usuarioLogado} from "../services/api";
import {useSearchParams} from "react-router-dom";
import {RefreshCw,Save} from "lucide-react";
const perfis = {ADMIN:'Administrador', GERENTE:'Gerente', ATENDENTE:'Atendente', COZINHA:'Cozinha'};
const niveis = {PERMITIDO:'Permitido', AUTORIZACAO:'Requer autorização', BLOQUEADO:'Bloqueado'};
const grupos = {
 'Pedidos e pagamentos': {REGISTRAR_PEDIDO:'Registrar pedido', RECEBER_PAGAMENTO:'Receber pagamento', CANCELAR_PEDIDO:'Cancelar pedido', ESTORNAR_PAGAMENTO:'Estornar pagamento', APLICAR_DESCONTO:'Aplicar desconto', ALTERAR_PRECO:'Alterar preço'},
 'Caixa': {ABRIR_CAIXA:'Abrir caixa', FECHAR_CAIXA:'Fechar caixa', SANGRIA:'Sangria', SUPRIMENTO:'Suprimento'},
 'Impressão e produção': {REIMPRIMIR:'Reimprimir', ACOMPANHAR_PRODUCAO:'Acompanhar produção'}
};
function padrao(p,o){if(p==='ADMIN'||p==='GERENTE')return 'PERMITIDO';if(p==='COZINHA')return o==='ACOMPANHAR_PRODUCAO'?'PERMITIDO':'BLOQUEADO';if(['REGISTRAR_PEDIDO','RECEBER_PAGAMENTO','ABRIR_CAIXA'].includes(o))return 'PERMITIDO';return ['ALTERAR_PRECO','ACOMPANHAR_PRODUCAO'].includes(o)?'BLOQUEADO':'AUTORIZACAO';}
const rotulos=Object.assign({},...Object.values(grupos));
export default function Permissoes(){
 if(usuarioLogado()?.perfil!=="ADMIN")return <section className="usr-page ac177"><p role="alert">Acesso exclusivo do administrador.</p></section>;
 return <Editor/>;
}
function Editor(){
 const [params,navegar]=useSearchParams();
 const inicial=params.get("perfil");
 const perfil=Object.hasOwn(perfis,inicial)?inicial:"ATENDENTE";
 const [lista,setLista]=useState([]),[rascunho,editar]=useState({});
 const [ocupado,processar]=useState(true),[erro,falha]=useState(""),[aviso,avisar]=useState("");
 const [busca,buscar]=useState(""),[filtro,filtrar]=useState("");
 const [conflito,bloquear]=useState(false);
 const linhas=lista.filter(x=>x.perfil===perfil&&Object.hasOwn(rotulos,x.operacao));
 const nivel=x=>rascunho[perfil]?.[x.operacao]||x.nivel;
 const pendentes=linhas.filter(x=>nivel(x)!==x.nivel);
 const sujo=Object.keys(rascunho).length>0;
 const confirmar=()=>!ocupado&&(!sujo||window.confirm("Descartar alterações ainda não salvas?"));
 function mudar(novos){
   editar(linhas.some(x=>novos[x.operacao]&&novos[x.operacao]!==x.nivel)?{[perfil]:novos}:{});
   avisar("");
 }
 async function carregar(){
   processar(true);falha("");avisar("");
   try{
     const dados=await listarPermissoes();
     if(!Array.isArray(dados)||!dados.length)throw Error();
     setLista(dados);editar({});bloquear(false);
   }catch{falha("Não foi possível carregar as regras. Tente atualizar.");bloquear(true);}
   finally{processar(false);}
 }
 useEffect(()=>{carregar();},[]);
 useEffect(()=>{
   if(!sujo)return;
   const sair=e=>{e.preventDefault();e.returnValue="";};
   window.addEventListener("beforeunload",sair);
   return ()=>window.removeEventListener("beforeunload",sair);
 },[sujo]);
 async function salvar(){
   const resumo=pendentes.map(x=>rotulos[x.operacao]+" — "+niveis[x.nivel]+" → "+niveis[nivel(x)]);
   if(!resumo.length||!window.confirm(["Aplicar a todo o perfil "+perfis[perfil]+"?",...resumo].join("\n")))return;
   processar(true);falha("");avisar("");
   try{
     const dados=await salvarLote(perfil,pendentes.map(x=>({operacao:x.operacao,anterior:x.nivel,novo:nivel(x)})));
     setLista(dados);editar({});avisar("Permissões salvas e registradas na auditoria.");filtrar("");
   }catch(e){
     bloquear(true);
     falha(e.response?.status===409?"Outra pessoa alterou uma das regras. Nenhuma mudança deste lote foi aplicada. Atualize antes de editar.":"Não foi possível confirmar a gravação. Atualize para conferir os níveis registrados.");
   }finally{processar(false);}
 }
 const fixo=perfil==="ADMIN"||ocupado||conflito;
 const normal=t=>t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 const visiveis=linhas.filter(x=>normal(rotulos[x.operacao]).includes(normal(busca.trim()))&&
    (!filtro||(filtro==="ALTERADAS"?nivel(x)!==x.nivel:nivel(x)===filtro)));
 return <section className="usr-page ac177">
   <Acessos aba="permissoes" confirmar={confirmar}>
     <button disabled={ocupado} onClick={()=>confirmar()&&carregar()}><RefreshCw size={15}/>Atualizar</button>
     <button disabled={fixo||!pendentes.length} className="usr-primary" onClick={salvar}><Save size={15}/>Salvar alterações{pendentes.length?" ("+pendentes.length+")":""}</button>
   </Acessos>
   <nav className="ac-perfis" aria-label="Perfil">{Object.entries(perfis).map(([id,n])=>
     <button key={id} disabled={ocupado} aria-pressed={id===perfil} onClick={()=>{
       if(id===perfil||!confirmar())return;
       navegar({perfil:id},{replace:true});editar({});avisar("");buscar("");filtrar("");
     }}>{n}</button>)}</nav>
   {erro&&<p role="alert" className="usr-error">{erro}</p>}
   {aviso&&<p role="status" className="usr-aviso">{aviso}</p>}
   <div className="ac-filtros">
     <input type="search" aria-label="Buscar operação" placeholder="Buscar operação" value={busca} onChange={e=>buscar(e.target.value)}/>
     <select aria-label="Filtrar acesso" value={filtro} onChange={e=>filtrar(e.target.value)}>
       <option value="">Todos os níveis ({linhas.length})</option>
       {Object.entries(niveis).map(([v,n])=><option key={v} value={v}>{n} ({linhas.filter(x=>nivel(x)===v).length})</option>)}
       <option value="ALTERADAS">Alterações pendentes ({pendentes.length})</option>
     </select>
     <button disabled={!busca&&!filtro} onClick={()=>{buscar("");filtrar("");}}>Limpar filtros</button>
     <button disabled={fixo||!linhas.length} onClick={()=>{mudar(Object.fromEntries(linhas.map(x=>[x.operacao,padrao(perfil,x.operacao)])));buscar("");filtrar("");}}>Restaurar padrão</button>
     <button disabled={ocupado||!pendentes.length} onClick={()=>{editar({});filtrar("");}}>Descartar</button>
   </div>
   <div className="ac-info">{perfil==="ADMIN"?"O administrador tem permissões fixas.":"As regras valem para todo o perfil. A autorização gerencial só funciona nas operações compatíveis do atendente. Nos demais casos, esse nível bloqueia a ação."}</div>
   {ocupado&&!lista.length?<p>Carregando permissões…</p>:!visiveis.length?<p>Nenhuma operação disponível para estes filtros.</p>:
   <div className="ac-grid">{Object.entries(grupos).map(([g,ops])=>{
     const itens=Object.keys(ops).map(o=>visiveis.find(x=>x.operacao===o)).filter(Boolean);
     return itens.length?<article key={g}><h2>{g}</h2>{itens.map(x=>
       <label key={x.operacao}><span>{rotulos[x.operacao]}{nivel(x)!==x.nivel&&<small>Antes · {niveis[x.nivel]}</small>}</span>
         <select data-nivel={nivel(x)} aria-label={rotulos[x.operacao]} disabled={fixo} value={nivel(x)}
           onChange={e=>mudar({...rascunho[perfil],[x.operacao]:e.target.value})}>
           {Object.entries(niveis).map(([v,n])=><option key={v} value={v}>{n}</option>)}
         </select></label>)}</article>:null;
   })}</div>}
 </section>;
}
