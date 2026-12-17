import useAtendimento188 from "../hooks/useAtendimento188";
import {useState,useRef,useEffect} from "react";
import {Link} from "react-router-dom";
import {LayoutDashboard,RefreshCw,CalendarDays,ShoppingCart,UtensilsCrossed,Wallet,Package,ChartNoAxesCombined,Warehouse,ChevronRight,Clock3} from "lucide-react";
import {BarChart,Bar,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import {podeVisualizarRelatorios} from "../services/api";
import usePainelGerencial from "../hooks/usePainelGerencial";
import {PERIODOS_DASHBOARD,descreverPeriodo,validarPeriodo,hojeISO} from "../utils/periodosDashboard";
import "../styles/relatorios.css";
import "../styles/painel176.css";

const atalhos=[
  ["/pdv","Nova venda",ShoppingCart],["/mesas","Gerenciar mesas",UtensilsCrossed],
  ["/caixa","Caixa",Wallet],["/produtos","Produtos",Package],["/estoque","Estoque",Warehouse],
  ["/relatorios","Relatórios",ChartNoAxesCombined]
];
const nomes={BALCAO:"Balcão",MESA:"Mesas",DELIVERY:"Delivery",RETIRADA:"Retirada",DINHEIRO:"Dinheiro",PIX:"Pix",DEBITO:"Débito",CREDITO:"Crédito",VOUCHER:"Voucher"};
const moeda=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const real=v=>v==null?"—":moeda.format(v);
const data=s=>s?.split("-").reverse().join("/");
const momento=s=>s?new Date(s).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"—";
const pct=v=>v.toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1});
function Filtros({datas,id,aplicar}){
  const [de,iniciar]=useState(datas.dataInicial);
  const [ate,terminar]=useState(datas.dataFinal);
  const {valido,mensagem}=validarPeriodo(de,ate);
  return <form onSubmit={e=>{e.preventDefault();if(valido)aplicar({id:"PERSONALIZADO",dataInicial:de,dataFinal:ate});}}>
    <div className="rp-atalhos">{PERIODOS_DASHBOARD.filter(p=>p.id!=="PERSONALIZADO").map(p=>
      <button type="button" key={p.id} aria-pressed={id===p.id} onClick={()=>aplicar({id:p.id})}>{p.rotulo.replace("Últimos ","")}</button>)}</div>
    <label>De <input type="date" max={hojeISO()} value={de} onChange={e=>iniciar(e.target.value)}/></label>
    <label>Até <input type="date" max={hojeISO()} value={ate} onChange={e=>terminar(e.target.value)}/></label>
    <button className="rp-principal" disabled={!valido}>Consultar</button>
    {!valido&&<span role="alert">{mensagem}</span>}
  </form>;
}
function Indicadores({rel}){
  const conjunto=p=>[p.caixa.bruto,p.caixa.estornos,p.caixa.liquido,p.vendas.quantidade,p.vendas.ticket];
  const antes=conjunto(rel.anterior);
  return <div className="rp-kpis">{conjunto(rel.atual).map((v,i)=>{
    const ref=antes[i], fmt=i===3?String:real;
    const neutro=v===ref||ref===0;
    const variacao=ref===0?(v===0?"0%":"—"):(v>ref?"+":"")+pct((v-ref)/Math.abs(ref));
    return <div key={i}><span>{["Recebimentos brutos","Estornos","Recebimentos líquidos","Vendas finalizadas","Ticket médio"][i]}</span>
      <strong>{fmt(v)}<b className="rp-delta" data-tendencia={neutro?"igual":(v>ref)!==(i===1)?"boa":"ruim"}>{variacao}</b></strong>
      <small>Anterior {fmt(ref)}</small></div>;
  })}</div>;
}
function Quadro({titulo,acao,children}){
  return <section className="rp-quadro"><div className="dg-titulo"><h2>{titulo}</h2>{acao}</div>{children}</section>;
}
function Tabela({titulo,colunas,linhas,vazio,acao}){
  return <Quadro titulo={titulo} acao={acao}>{!linhas?<p>Consulta indisponível.</p>:!linhas.length?<p>{vazio||"Sem registros no período."}</p>:
    <table aria-label={titulo}><thead><tr>{colunas.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>
    {linhas.map((l,i)=><tr key={i}>{l.map((v,j)=><td key={j} data-label={colunas[j]}>{v}</td>)}</tr>)}</tbody></table>}</Quadro>;
}
function Desempenho({a}){
  const [volume,trocar]=useState(false);
  const horas=a.inicio===a.fim;
  const serie=[];
  if(horas)for(let h=0;h<24;h++)serie.push({nome:String(h).padStart(2,"0")+"h",qtd:0,total:0});
  else for(let t=Date.parse(a.inicio);t<=Date.parse(a.fim);t+=86400000)serie.push({nome:data(new Date(t).toISOString().slice(0,10)),qtd:0,total:0});
  for(const f of a.faixas||[]){
    const d=serie[horas?f.hora:(Date.parse(f.dia)-Date.parse(a.inicio))/86400000];
    if(d){d.qtd+=f.quantidade;d.total+=Math.round(f.valor*100);}
  }
  serie.forEach(d=>d.total/=100);
  const campo=volume?"qtd":"total";
  const pico=serie.filter(d=>d.qtd).sort((x,y)=>y[campo]-x[campo])[0];
  return <Quadro titulo={horas?"Vendas por hora":"Vendas por dia"} acao={<div className="dg-switch">
    <button aria-pressed={!volume} onClick={()=>trocar(false)}>Valor</button><button aria-pressed={volume} onClick={()=>trocar(true)}>Quantidade</button></div>}>
    {!a.faixas?<p>Atualize o backend de Relatórios para a versão 175.1.</p>:!pico?<p>Sem vendas finalizadas no período. Consulte os últimos 7 dias para visualizar a evolução.</p>:<>
    <ResponsiveContainer height={165} width="100%" minWidth={0}>
      <BarChart data={serie} margin={{left:0,right:16,top:10,bottom:0}} barCategoryGap={serie.length>50?0:"17%"}>
        <CartesianGrid vertical={false} stroke="#dfe4e6" strokeDasharray="3 4"/>
        <XAxis dataKey="nome" fontSize={12} axisLine={false} tickLine={false} minTickGap={9} tickFormatter={v=>v.slice(0,5)}/>
        <YAxis width={65} fontSize={12} tickLine={false} axisLine={false} allowDecimals={!volume} tickFormatter={v=>v.toLocaleString("pt-BR",{notation:"compact"})}/>
        <Tooltip cursor={{fill:"#f0f3f4"}} formatter={v=>volume?v:real(v)}/>
        <Bar name={volume?"Vendas":"Valor vendido"} dataKey={campo} fill="#ac1c28" maxBarSize={48} radius={serie.length>50?0:[3,3,0,0]} isAnimationActive={false}/>
      </BarChart>
    </ResponsiveContainer>
    <p>Maior {volume?"volume":"valor"} em {pico.nome} · <b>{real(pico.total)}</b> · {pico.qtd} {pico.qtd===1?"venda":"vendas"} finalizada{pico.qtd===1?"":"s"}</p></>}
  </Quadro>;
}
function Agora({painel,pedidos,estoque,abrir}){
  const m=painel?.mesas;
  const taxa=m?.total?m.ocupadas/m.total:0;
  const antigas=pedidos?.filter(p=>Date.now()-Date.parse(p.criadoEm)>=86400000).length;
  const zerados=estoque?.alertas.filter(p=>p.livre===0).length;
  return <Quadro titulo="Operação agora" acao={<Link to="/caixa">{painel?painel.caixaAberto?"Caixa aberto":"Caixa fechado":"Caixa indisponível"}</Link>}>
    {m?<div className="dg-sala"><div><b>{m.ocupadas} de {m.total} mesas ocupadas</b><b>{pct(taxa)}</b></div>
      <div className="dg-trilho"><i style={{width:pct(taxa).replace(",",".")}}/></div>
      <small>{m.livres} livres · {m.outras??m.total-m.ocupadas-m.livres} em outras situações</small></div>:<p>Mesas indisponíveis.</p>}
    <button className="dg-aviso" onClick={()=>abrir("pedidos")}><Clock3 size={18}/><span>Pedidos pendentes<small>{pedidos?"Há 24 h ou mais · "+antigas:"Consulta indisponível"}</small></span><b>{pedidos?.length??"—"}</b><ChevronRight size={16}/></button>
    <button className="dg-aviso" onClick={()=>abrir("estoque")}><Warehouse size={18}/><span>Reposição de estoque<small>{estoque?(estoque.alertas.length-zerados)+" em baixa · "+zerados+" sem saldo livre"+(estoque.invalidos?" · "+estoque.invalidos+" a conferir":""):"Consulta indisponível"}</small></span><b>{estoque?.alertas.length??"—"}</b><ChevronRight size={16}/></button>
  </Quadro>;
}
function Resumo({titulo,grupos}){
  const max=Math.max(1,...grupos.map(g=>Math.abs(g.liquido)));
  return <Quadro titulo={titulo} acao={<small>Líquido</small>}>{grupos.length?grupos.map(g=>
    <div className="dg-grupo" key={g.nome}><span>{nomes[g.nome]||g.nome}</span><div className="dg-trilho"><i style={{width:Math.abs(g.liquido)*100/max+"%",background:g.liquido<0?"#ae1c29":"#287565"}}/></div><b>{real(g.liquido)}</b></div>):<p>Sem recebimentos no período.</p>}</Quadro>;
}
function Painel(){
  const [aba,abrir]=useState(0);
  const [filtro,aplicar]=useState({id:"HOJE"});
  const [expandido,mostrar]=useState(false);
  const {datas,painel:d,rel,pedidos,estoque,ocupado,hora,recarregar}=usePainelGerencial(filtro);
  useAtendimento188(()=>{if(!ocupado) recarregar();});
  const a=rel?.atual,b=rel?.anterior;
  const periodo=descreverPeriodo(datas.dataInicial,datas.dataFinal);
  const falhas=["Dashboard","Relatórios","Pendências","Estoque"].filter((_,i)=>![d,rel,pedidos,estoque][i]);
  const recentes=<Tabela titulo="Pagamentos recentes" colunas={["Pedido","Data","Modalidade","Cliente","Líquido"]}
    linhas={d?.pedidosRecentes?.map(p=>["#"+p.id,momento(p.pagoEm),nomes[p.tipo]||p.tipo,p.clienteNome||"Consumidor final",real(p.valorPago)])}
    vazio="Nenhum pagamento no período." acao={<Link to="/relatorios">Relatórios</Link>}/>;
  const [alvo,ir]=useState(null);
  const destino=useRef(null);
  useEffect(()=>{
    if(!alvo||aba!==2)return;
    destino.current?.focus({preventScroll:true});
    destino.current?.scrollIntoView({block:"center"});
    ir(null);
  },[aba,alvo]);
  const agora=<Agora painel={d} pedidos={pedidos} estoque={estoque} abrir={tipo=>{abrir(2);ir(tipo);}}/>;
  const produtos=a&&<Tabela titulo="Produtos mais vendidos" colunas={["Produto","Qtd.","Valor dos itens"]}
    linhas={a.produtos.slice(0,10).map(p=>[p.nome||"#"+p.id,p.quantidade,real(p.valor)])} acao={<small>Até 10 produtos</small>}/>;
  return <div className="rp175 dg176">
    <header><h1><LayoutDashboard size={19}/>Dashboard</h1>
      <nav aria-label="Seções do Dashboard">{["Visão geral","Financeiro","Operacional"].map((t,i)=>
        <button key={t} aria-pressed={aba===i} onClick={()=>abrir(i)}>{t}</button>)}</nav>
      <div className="rp-acoes"><button onClick={()=>mostrar(!expandido)} aria-expanded={expandido}><CalendarDays size={16}/>Período</button>
        <button onClick={recarregar} disabled={ocupado}><RefreshCw size={16}/>Atualizar</button></div>
    </header>
    {expandido&&<Filtros key={periodo+filtro.id} datas={datas} id={filtro.id} aplicar={aplicar}/>}
    <div className="rp-periodo"><strong>{periodo}{b&&" · Anterior de "+descreverPeriodo(b.inicio,b.fim)}</strong>
      <span role="status">{ocupado?"Atualizando…":"Consulta às "+hora+" · Auto 60 s"}</span></div>
    {!ocupado&&falhas.length>0&&<div className="rp-aviso" role="alert">Consultas indisponíveis — {falhas.join(", ")} <button onClick={recarregar}>Tentar novamente</button></div>}
    {rel&&aba!==2&&<Indicadores rel={rel}/>}
    <div className="dg-links">{atalhos.map(([rota,titulo,Icone])=><Link key={rota} to={rota}><Icone size={16}/>{titulo}</Link>)}</div>
    {hora&&<>
      {aba===0&&<>
        <div className="dg-dupla">{a&&<Desempenho a={a}/>}{agora}</div>
        <div className="dg-dupla">{recentes}{a&&<Resumo titulo="Recebimentos por modalidade" grupos={a.modalidades}/>}</div>
      </>}
      {aba===1&&<>
        {a&&<><div className="dg-dupla"><Desempenho a={a}/><Resumo titulo="Formas de pagamento" grupos={a.formas}/></div>
        <div className="dg-dupla"><Tabela titulo="Conferência do período" colunas={["Indicador","Atual","Anterior"]}
          linhas={[["Vendas finalizadas",p=>p.vendas.valor],["Descontos",p=>p.vendas.descontos],["Pedidos cancelados",p=>p.cancelamentos.valor],["Suprimentos",p=>p.movimentos.suprimentos],["Sangrias",p=>p.movimentos.sangrias]].map(([t,f])=>[t,real(f(a)),real(f(b))])}/>
          <Resumo titulo="Recebimentos por modalidade" grupos={a.modalidades}/></div></>}
        {d&&<Tabela titulo="Recebimentos e pedidos com pagamento positivo" colunas={["Intervalo","Pedidos","Bruto","Estornos","Líquido","Ticket bruto"]}
          linhas={[["Hoje","Hoje"],["Mês atual","Mes"],["Período selecionado","Periodo"]].map(([nome,k])=>[nome,d["vendas"+k],real(d["faturamentoBruto"+k]),real(d["totalEstornos"+k]),real(d["faturamentoLiquido"+k]),real(d["ticketMedio"+k])])} acao={<small>Média líquida diária · {real(d.mediaDiaria)}</small>}/>}
        {produtos}
        <small>Recebimentos pela data do pagamento. Vendas e ticket médio dos indicadores pela finalização do pedido. Retiradas lançadas como Balcão integram essa modalidade.</small>
      </>}
      {aba===2&&<>
        <div className="dg-dupla">{agora}<div className="dg-destino" tabIndex={-1} ref={alvo==="estoque"?destino:null}><Tabela titulo="Reposição agora" colunas={["Produto","Reservado","Livre","Mínimo"]}
          linhas={estoque?.alertas.map(p=>[p.nome,...[p.reservado,p.livre,p.minimo].map(v=>v.toLocaleString("pt-BR"))])}
          vazio={estoque?.invalidos?"Há saldos a conferir no Estoque.":"Nenhum produto monitorado requer reposição."} acao={<Link to="/estoque">Estoque</Link>}/></div></div>
        <div className="dg-destino" tabIndex={-1} ref={alvo==="pedidos"?destino:null}><Tabela titulo="Pedidos pendentes agora" colunas={["Pedido","Criação","Modalidade","Situação","Cliente","Total","Saldo pendente"]}
          linhas={pedidos?.map(p=>["#"+p.id,momento(p.criadoEm),nomes[p.tipo]||p.tipo,p.status?.replaceAll("_"," "),p.clienteNome||"Consumidor final",real(p.total),real(p.saldoPendente==null?null:Math.max(0,p.saldoPendente))])}
          vazio="Nenhum pedido pendente." acao={<Link to="/caixa">Ir ao Caixa</Link>}/></div>
        {recentes}{produtos}
      </>}
    </>}
  </div>;
}
export default function Dashboard(){
  return podeVisualizarRelatorios()?<Painel/>:<div className="rp175"><div className="rp-aviso">Acesso restrito à gestão. <Link to="/pdv">Voltar ao PDV</Link></div></div>;
}
