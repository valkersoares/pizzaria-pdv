import {useEffect,useRef,useState} from "react";
import {ChevronDown,RefreshCw,Plus,X,Search} from "lucide-react";
import api,{podeGerenciar,mensagemErro} from "../../services/api";
import {telefoneBR,dinheiro} from "../../utils/delivery187";
import {duracao} from "../../utils/delivery189";

const texto=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const rotulo={todos:"Todos",livre:"Sem rota",rota:"Em rota",inativo:"Inativos"};
export function emRota(p){
  return !p.entregueEm && p.status!=="CANCELADO" && (p.despachadoEm || p.status==="EM_ENTREGA");
}

function Editor({original,fechar,concluir}){
  const caixa=useRef(null),trava=useRef(false);
  const [ocupado,aguardar]=useState(false);
  const [erro,avisar]=useState("");
  useEffect(()=>{
    const el=caixa.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  async function salvar(e){
    e.preventDefault();
    if(trava.current||!podeGerenciar())return;
    const campos=new FormData(e.currentTarget);
    const dados=Object.fromEntries(["nome","telefone","veiculo"].map(k=>[k,campos.get(k).trim()]));
    if(!dados.nome)return avisar("Informe o nome.");
    dados.ativo=campos.has("ativo");
    trava.current=true;aguardar(true);avisar("");
    try{
      let resposta;
      if(original.id){
        const url="/entregadores/"+original.id;
        const {data:atual}=await api.get(url);
        if(atual?.id!==original.id || ["ativo","nome","telefone","veiculo"].some(k=>atual[k]!==original[k]))
          throw new Error("Cadastro alterado em outra sessão. Feche e atualize a lista.");
        resposta=await api.put(url,dados);
      }else resposta=await api.post("/entregadores",dados);
      if(!resposta.data?.id || (original.id && resposta.data.id!==original.id))throw new Error("Confira a lista antes de repetir o cadastro.");
      concluir();
    }catch(err){avisar(mensagemErro(err))}
    finally{trava.current=false;aguardar(false)}
  }
  return <dialog ref={caixa} className="e190-editor" aria-labelledby="e190-titulo"
    onCancel={e=>{e.preventDefault();if(!trava.current)fechar()}}>
    <form onSubmit={salvar}>
      <header><h3 id="e190-titulo">{original.id?"Editar entregador":"Novo entregador"}</h3>
        <button type="button" disabled={ocupado} aria-label="Fechar" onClick={fechar}><X size={17}/></button></header>
      <label>Nome<input name="nome" required maxLength={150} defaultValue={original.nome}/></label>
      <label>Telefone<input type="tel" name="telefone" maxLength={20} defaultValue={original.telefone??""}/></label>
      <label>Veículo<input name="veiculo" maxLength={50} defaultValue={original.veiculo??""}/></label>
      <label className="e190-check"><input name="ativo" type="checkbox" defaultChecked={original.ativo!==false}/>Ativo para novos despachos</label>
      {erro&&<p role="alert">{erro}</p>}
      <footer><button type="button" disabled={ocupado} onClick={fechar}>Cancelar</button>
        <button className="e190-main" disabled={ocupado}>{ocupado?"Salvando…":"Salvar"}</button></footer>
    </form>
  </dialog>
}

export default function EquipeDelivery({lista,pedidos,atualizar,horario,erro,ocupado,editor,editar,consultado}){
  const [busca,buscar]=useState(""),[filtro,filtrar]=useState("todos"),[aberto,abrir]=useState(null);
  const [quantidade,mostrar]=useState(10);
  const indice=new Map();
  for(const p of pedidos){
    if(p.entregadorId==null)continue;
    const id=String(p.entregadorId);
    if(!indice.has(id))indice.set(id,[]);
    indice.get(id).push(p);
  }
  const linhas=lista.map(e=>{
    const registros=indice.get(String(e.id))||[];
    const rotas=registros.filter(emRota).length;
    const entregues=registros.filter(p=>p.entregueEm&&p.status!=="CANCELADO").length;
    return {e,registros,rotas,entregues};
  }).sort((a,b)=>a.e.nome.localeCompare(b.e.nome,"pt-BR"));
  function inclui(l,k){
    return k==="todos" || (k==="inativo"?!l.e.ativo:k==="rota"?l.rotas>0:l.e.ativo&&!l.rotas);
  }
  const termo=texto(busca.trim());
  const encontrados=linhas.filter(({e})=>texto([e.nome,e.telefone,e.veiculo].join(" ")).includes(termo)||
    (/^[0-9 ()+-]+$/.test(termo)&&termo.replace(/\D/g,"")&&String(e.telefone||"").replace(/\D/g,"").includes(termo.replace(/\D/g,""))));
  const visiveis=encontrados.filter(l=>inclui(l,filtro));
  return <section className="dl-lista d189 e190" aria-label="Entregadores">
    <header className="dl-lista-ferramentas"><h3>Entregadores</h3>
      <label className="dl-busca"><Search size={16}/><input type="search" aria-label="Buscar entregador" placeholder="Nome, telefone ou veículo" value={busca} onChange={e=>buscar(e.target.value)}/></label>
      <button onClick={atualizar} disabled={ocupado}><RefreshCw size={16}/>Atualizar</button>
      {podeGerenciar()&&<button className="e190-main" disabled={ocupado||!!erro} onClick={()=>editar({})}><Plus size={16}/>Novo entregador</button>}
    </header>
    {erro?<p role="alert">{erro}</p>:!consultado?<p>Consultando equipe…</p>:<>
      <div className="central-fases">{Object.entries(rotulo).map(([id,nome])=>
        <button key={id} aria-pressed={filtro===id} onClick={()=>filtrar(id)}>{nome} <b>{encontrados.filter(l=>inclui(l,id)).length}</b></button>)}
        <small>Sem rota indica cadastro ativo sem entrega em andamento.</small></div>
      {!visiveis.length&&<p className="dl-vazio">{lista.length?"Nenhum entregador corresponde à pesquisa.":"Nenhum entregador cadastrado."}</p>}
      {visiveis.map(({e,registros,rotas,entregues})=>{
        const expandido=aberto===e.id;
        return <article key={e.id} className="e190-item">
          <div className="e190-row"><div><strong>{e.nome}</strong><small>{[telefoneBR(e.telefone),e.veiculo].filter(Boolean).join(" · ")||"Sem dados de contato ou veículo"}</small></div>
            <b data-livre={!!e.ativo&&!rotas}>{e.ativo?(rotas?"Em rota":"Sem rota"):"Inativo"}</b>
            <span>{rotas} em andamento</span><span>{entregues} {entregues===1?"entrega concluída":"entregas concluídas"}</span>
            <div><button aria-expanded={expandido} onClick={()=>{abrir(expandido?null:e.id);mostrar(10)}}><ChevronDown size={15}/>Histórico</button>
            {podeGerenciar()&&<button disabled={ocupado} onClick={()=>editar(e)}>Editar</button>}</div>
          </div>
          {expandido&&<div className="e190-history">
            {!registros.length&&<p>Nenhum pedido vinculado a este entregador.</p>}
            {[...registros].sort((a,b)=>String(b.despachadoEm||b.criadoEm).localeCompare(String(a.despachadoEm||a.criadoEm))).slice(0,quantidade).map(p=>
              <div key={p.id}><strong>#{p.id} · {p.clienteNome||"Cliente"}</strong>
              <span>{p.status==="CANCELADO"?"Cancelado":p.entregueEm?"Entregue":emRota(p)?"Em rota":"Sem despacho"}</span>
              <span>Saída {horario(p.despachadoEm)}</span><span>Entrega {horario(p.entregueEm)}</span>
              <span>{emRota(p)?"Há "+(duracao(p.despachadoEm,Date.now())||"—")+" em rota":"Duração "+(duracao(p.despachadoEm,p.entregueEm)||"—")}</span>
              <b>{dinheiro(p.total)}</b></div>)}
            {registros.length>quantidade&&<button onClick={()=>mostrar(quantidade+10)}>Mostrar mais pedidos</button>}
          </div>}
        </article>
      })}
    </>}
    {editor&&<Editor original={editor} fechar={()=>editar(null)} concluir={()=>{editar(null);buscar("");filtrar("todos");atualizar()}}/>}
  </section>
}
