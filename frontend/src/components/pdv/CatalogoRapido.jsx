import {useEffect,useRef,useState} from "react";
import {Search,Plus,X} from "lucide-react";

const texto = v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();

export default function CatalogoRapido({produtos,categorias,itens,saldo,adicionar,dinheiro,configuravel,bloqueado}) {
 const [busca,buscar]=useState("");
 const [grupo,filtrar]=useState("");
 const [disponiveis,soDisponiveis]=useState(false);
 const campo=useRef(null), lista=useRef(null);
 const termo=texto(busca);
 const nomes=new Map(categorias.map(c=>[String(c.id),c.nome]));
 const quantidades=new Map();
 for(const it of itens)quantidades.set(it.produto.id,(quantidades.get(it.produto.id)||0)+Number(it.quantidade));
 const opcoes=produtos.filter(p=>p.ativo!==false && (!grupo||String(p.categoriaId)===grupo) &&
 (!termo||texto(p.nome).includes(termo)||texto(p.codigo).includes(termo))).map(prod=>({prod,livre:saldo(prod)})).filter(o=>!disponiveis||o.livre>=1000);
 useEffect(()=>{if(lista.current)lista.current.scrollTop=0},[grupo,busca,disponiveis]);
 function incluir(o){
   if(!o||bloqueado||!(o.livre>=1000))return;
   adicionar(o.prod);campo.current?.select();
 }
 return <div className="cr-painel">
  <header><strong>Cardápio</strong><span>{opcoes.length} {opcoes.length===1?"produto":"produtos"}</span></header>
  <div className="cr-filtros">
   <div className="cr-busca"><Search size={16}/><input ref={campo} value={busca} onChange={e=>buscar(e.target.value)} aria-label="Pesquisar produto" placeholder="Nome ou código" />
   {busca?<button type="button" aria-label="Limpar pesquisa" onClick={()=>{buscar("");campo.current.focus()}}><X size={16}/></button>:null}</div>
   <select aria-label="Categoria de produto" value={grupo} onChange={e=>filtrar(e.target.value)}><option value="">Todas as categorias</option>{categorias.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}</select>
   <label><input type="checkbox" checked={disponiveis} onChange={e=>soDisponiveis(e.target.checked)}/> Só disponíveis</label>
  </div>
  <div className="cr-lista" ref={lista} aria-label="Produtos">
   {opcoes.map(o=>{
    const {prod:p,livre}=o;
    return <button className="cr-linha" type="button" key={p.id} disabled={bloqueado||!(livre>=1000)} onClick={()=>incluir(o)}>
     <span><strong>{p.nome}</strong><small>{[nomes.get(String(p.categoriaId)),p.codigo!=null&&p.codigo!==""?'#'+p.codigo:null,livre===null?'Estoque não verificado':livre<1000?'Indisponível':Number.isFinite(livre)?'Disponível: '+livre/1000:null].filter(Boolean).join(' · ')}</small></span>
     {quantidades.has(p.id)&&<em>{quantidades.get(p.id)} no pedido</em>}
     <b>{configuravel(p)&&<small>Preço base</small>}{dinheiro(p.preco)}</b><Plus size={17}/>
    </button>
   })}
   {!opcoes.length&&<p>Nenhum produto encontrado. <button type="button" onClick={()=>{filtrar("");buscar("");soDisponiveis(false)}}>Limpar filtros</button></p>}
  </div>
 </div>
}
