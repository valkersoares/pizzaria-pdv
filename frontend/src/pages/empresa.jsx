import {useState,useEffect} from "react";
import {Building2,Save,RefreshCw,Clock3,Bike,Store,Wallet,ImagePlus,RotateCcw} from "lucide-react";
import {Link} from "react-router-dom";
import {usuarioLogado,dashboardApi} from "../services/api";
import {consultarGestao,salvarGestao,prepararLogo,emFuncionamento} from "../services/gestaoEmpresa";
import simbolo from "../assets/pdv180.svg";
import useRelogio from "../hooks/useRelogio";
import "../styles/empresa178.css";

const dias=["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
const abas=["Cadastro","Horários","Atendimento","Financeiro"];
const real=v=>v==null?"—":v.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const numero=v=>v===""||v==null?null:Number(String(v).replace(",","."));
function validar(d){
  const {cadastro:c,preferencias:p}=d,o=p.operacao;
  if(!c.nome?.trim())return [0,"Informe o nome de exibição."];
  if(p.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))return [0,"Confira o e-mail comercial."];
  const i=o.semana.findIndex(h=>!h.inicio||!h.fim||(h.aberto&&h.inicio===h.fim));
  if(i>=0)return [1,dias[i]+" — informe horários de abertura e fechamento diferentes."];
  for(const k of ["prazo","preparo"]){
    const n=numero(o[k]);
    if(n!==null&&(!Number.isInteger(n)||n<1||n>1440))return [2,"Use prazos inteiros entre 1 e 1.440 minutos."];
  }
  for(const [v,indice] of [[o.minimo,2],[o.taxa,2],[p.metaMensal,3]]){
    if(v!=null&&v!==""&&!/^\d{1,8}([.,]\d{1,2})?$/.test(String(v)))return [indice,"Informe um valor positivo ou zero, com até duas casas decimais."];
  }
}
function Meta({meta,editar,descartar}){
  const [liquido,set]=useState(null),[falha,erro]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    dashboardApi.consultar(null,null,ctrl.signal).then(d=>{
      if(!Number.isFinite(d?.faturamentoLiquidoMes))throw Error();
      if(!ctrl.signal.aborted)set(d.faturamentoLiquidoMes);
    }).catch(()=>{if(!ctrl.signal.aborted)erro(true);});
    return ()=>ctrl.abort();
  },[]);
  const valor=numero(meta),taxa=valor>0&&liquido!==null?liquido/valor:null;
  return <><article><h2><Wallet size={18}/>Meta de recebimentos</h2>
    <label>Meta mensal líquida (R$)<input inputMode="decimal" placeholder="Ex. 25000,00" value={meta??""} onChange={e=>editar(e.target.value)}/></label>
    <p>O valor serve para acompanhar o desempenho. Deixe em branco para remover a meta.</p>
    <Link to="/relatorios" onClick={e=>{if(!descartar())e.preventDefault();}}>Consultar relatórios</Link>
  </article><article><h2>Mês atual</h2>
    {falha?<p role="alert">Recebimentos indisponíveis.</p>:<><p>Recebimentos após estornos</p><strong className="em-valor">{real(liquido)}</strong>
    {taxa!==null&&<><progress max="1" value={Math.min(1,Math.max(0,taxa))}/><b>{taxa.toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1})} da meta</b>
    <p>{liquido>=valor?"Meta atingida":"Faltam "+real(valor-liquido)}</p></>}</>}
  </article></>;
}
function Formulario(){
  const [d,set]=useState(null),[base,guardar]=useState(null),[aba,abrir]=useState(0);
  const [erro,falhar]=useState(""),[aviso,avisar]=useState(""),[ocupado,ocupar]=useState(true);
  const [versao,atualizar]=useState(0),[conflito,bloquear]=useState(false);
  const agora=useRelogio(30000);
  const sujo=d!==base&&JSON.stringify(d)!==JSON.stringify(base);
  useEffect(()=>{
    const ctrl=new AbortController();
    ocupar(true);falhar("");avisar("");
    consultarGestao(ctrl.signal).then(r=>{
      if(ctrl.signal.aborted)return;
      set(r);guardar(r);bloquear(false);
    }).catch(e=>{if(!ctrl.signal.aborted)falhar(e.response?.status===404?"Gestão indisponível. Confira a atualização do backend.":"Falha ao consultar a empresa. Tente atualizar.");})
      .finally(()=>{if(!ctrl.signal.aborted)ocupar(false);});
    return ()=>ctrl.abort();
  },[versao]);
  useEffect(()=>{
    if(!sujo)return;
    const sair=e=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",sair);
    return ()=>window.removeEventListener("beforeunload",sair);
  },[sujo]);
  const descartar=()=>!sujo||window.confirm("Descartar as alterações de todas as abas?");
  const c=d?.cadastro,p=d?.preferencias,o=p?.operacao;
  function editar(chave,valor){
    falhar("");avisar("");
    set(prev=>{
      const pref=prev.preferencias;
      if(["nome","cnpj","telefone","endereco"].includes(chave))return {...prev,cadastro:{...prev.cadastro,[chave]:valor}};
      if(["razaoSocial","email","metaMensal"].includes(chave))return {...prev,preferencias:{...pref,[chave]:valor}};
      return {...prev,preferencias:{...pref,operacao:{...pref.operacao,[chave]:valor}}};
    });
  }
  function campo(k,nome,max,placeholder="",inputMode="text"){
    const v=Object.hasOwn(c,k)?c[k]:p[k]??o[k];
    return <label>{nome}<input name={k} inputMode={inputMode} maxLength={max} placeholder={placeholder} value={v??""} onChange={e=>editar(k,e.target.value)}/></label>;
  }
  function horario(i,mudanca){
    editar("semana",o.semana.map((h,j)=>i===j?{...h,...mudanca}:h));
  }
  async function imagem(e){
    const arquivo=e.target.files[0];e.target.value="";
    if(!arquivo)return;
    ocupar(true);
    try{editar("logo",await prepararLogo(arquivo));}
    catch{falhar("Não foi possível ler a imagem. Use PNG ou JPEG de até 4 MB.");}
    finally{ocupar(false);}
  }
  async function salvar(){
    if(!sujo||ocupado||conflito)return;
    const problema=validar(d);
    if(problema){abrir(problema[0]);falhar(problema[1]);return;}
    ocupar(true);falhar("");avisar("");
    try{
      const r=await salvarGestao({...d,preferencias:{...p,metaMensal:numero(p.metaMensal),
        operacao:{...o,taxa:numero(o.taxa),minimo:numero(o.minimo),prazo:numero(o.prazo),preparo:numero(o.preparo)}}});
      guardar(r);set(r);avisar("Configurações salvas.");
      window.dispatchEvent(new Event("pdv:empresa-salva"));
    }catch(e){
      if(e.response?.status===409){bloquear(true);falhar("O cadastro foi alterado em outra sessão. Confira suas edições antes de atualizar.");}
      else falhar("Não foi possível confirmar a gravação. Confira os dados e atualize para verificar.");
    }finally{ocupar(false);}
  }
  const aberto=emFuncionamento(o,agora);
  return <div className="em178">
    <header><h1><Building2 size={19}/>Empresa</h1>
      <nav>{abas.map((n,i)=><button key={n} aria-pressed={aba===i} onClick={()=>abrir(i)}>{n}</button>)}</nav>
      <div className="em-acoes">
        <button disabled={ocupado} onClick={()=>descartar()&&atualizar(v=>v+1)}><RefreshCw size={15}/>Atualizar</button>
        <button disabled={ocupado||!sujo} onClick={()=>{if(descartar()){set(base);if(!conflito)falhar("");}}}><RotateCcw size={15}/>Descartar</button>
        <button className="em-salvar" disabled={ocupado||!sujo||conflito} onClick={salvar}><Save size={16}/>Salvar alterações</button>
      </div>
    </header>
    {erro&&<p role="alert">{erro}</p>}
    {d&&<div className="em-info"><b>{base.cadastro.nome} · Empresa #{d.empresaId}</b>
      <span role="status">{ocupado?"Processando…":sujo?"Alterações pendentes · Salvar aplica todas as abas":aviso||"Dados atuais"}</span></div>}
    {!d&&ocupado&&<p>Consultando empresa…</p>}
    {d&&<fieldset disabled={ocupado} className="em-grade">
      {aba===0&&<>
        <article><h2><Store size={18}/>Dados comerciais</h2><div className="em-campos">
          {campo("nome","Nome de exibição *",150)}{campo("razaoSocial","Razão social",150)}
          {campo("cnpj","CNPJ",18)}{campo("telefone","Telefone",20,"(00) 00000-0000","tel")}
          {campo("email","E-mail comercial",150,"","email")}{campo("endereco","Endereço",255,"Rua, número, bairro e cidade")}
        </div></article>
        <article><h2><ImagePlus size={18}/>Identidade visual</h2>
          <div className="em-marca"><img alt="Prévia da logomarca" src={o.logo||simbolo}/><b>{c.nome||"Nome da empresa"}</b></div>
          <p>PNG ou JPEG de até 4 MB. Prefira uma marca quadrada e legível em fundo escuro.</p>
          <div className="em-acoes"><label className="em-arquivo">{o.logo?"Trocar imagem":"Escolher imagem"}<input type="file" accept="image/png,image/jpeg" onChange={imagem}/></label>
          {o.logo&&<button onClick={()=>{editar("logo",null);editar("logoPublica",false);editar("logoTermica",false);}}>Remover</button>}</div>
          <p>Após salvar, a marca aparece no menu, na aba do navegador e nos comprovantes impressos pelo navegador em Impressora.</p>
          <label className="em-check"><input type="checkbox" disabled={!o.logo} checked={!!o.logo&&!!o.logoPublica} onChange={e=>editar("logoPublica",e.target.checked)}/>Exibir logo na tela pública de login</label>
          <p>Com várias empresas ativas, o login exibe PDV PRO até o usuário entrar.</p>
          <label className="em-check"><input type="checkbox" disabled={!o.logo} checked={!!o.logo&&!!o.logoTermica} onChange={e=>editar("logoTermica",e.target.checked)}/>Imprimir logo nos comprovantes térmicos</label>
          <p>Ative somente para impressoras ESC/POS compatíveis com imagens GS v 0. Use uma logo escura sobre fundo claro. A fila usa a marca atual, inclusive em reimpressões.</p>
        </article>
      </>}
      {aba===1&&<>
        <article><h2><Clock3 size={18}/>Horários da semana</h2>
        {o.semana.map((h,i)=><div className="em-dia" key={i}>
          <label><input type="checkbox" checked={h.aberto} onChange={e=>horario(i,{aberto:e.target.checked,inicio:h.inicio||"18:00",fim:h.fim||"23:00"})}/>{dias[i]}</label>
          {h.aberto?<><input aria-label={"Abertura "+dias[i]} type="time" value={h.inicio} onChange={e=>horario(i,{inicio:e.target.value})}/>
            <span>até</span><input aria-label={"Fechamento "+dias[i]} type="time" value={h.fim} onChange={e=>horario(i,{fim:e.target.value})}/>
            {h.fim<h.inicio&&<small>Dia seguinte</small>}</>:<span>Fechado</span>}
        </div>)}</article>
        <article><h2>Atendimento agora</h2>
          <label className="em-check"><input type="checkbox" checked={o.exibirHorario} onChange={e=>editar("exibirHorario",e.target.checked)}/>Exibir situação no cabeçalho</label>
          <p>{aberto===null?"Exibição desativada":aberto?"No horário de atendimento":"Fora do horário de atendimento"} · Horário local do dispositivo.</p>
          <p>Marque os dias de atendimento. Se o fechamento for anterior à abertura, o turno termina no dia seguinte. O aviso não impede vendas.</p>
          <button onClick={()=>editar("semana",o.semana.map(()=>({...o.semana[0]})))}>Copiar segunda para todos os dias</button>
        </article>
      </>}
      {aba===2&&<>
        <article><h2><Bike size={18}/>Delivery</h2><div className="em-campos">
          {campo("taxa","Taxa sugerida (R$)",11,"0,00","decimal")}{campo("minimo","Pedido mínimo sugerido (R$)",11,"0,00","decimal")}
          {campo("prazo","Prazo de entrega (min)",4,"Ex. 45","numeric")}
        </div><p>A taxa pode ser aplicada com um clique em novos pedidos. O mínimo considera os itens após descontos e serve como orientação.</p></article>
        <article><h2><Store size={18}/>Balcão</h2>{campo("preparo","Tempo de preparo (min)",4,"Ex. 20","numeric")}
          <p>O prazo aparece junto aos dados do cliente no Balcão. Deixe o campo em branco para ocultar a estimativa.</p></article>
      </>}
      {aba===3&&<Meta descartar={descartar} meta={p.metaMensal} editar={v=>editar("metaMensal",v)}/>}
    </fieldset>}
  </div>;
}
export default function Empresa(){
  return usuarioLogado()?.perfil==="ADMIN"?<Formulario/>:<p>Acesso exclusivo do administrador.</p>;
}
