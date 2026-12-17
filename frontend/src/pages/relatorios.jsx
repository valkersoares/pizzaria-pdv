import useAtendimento188 from "../hooks/useAtendimento188";
import {BarChart,Bar,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import {useState,useEffect} from "react";
import {Printer,Download,ChevronLeft,ChevronRight,RefreshCw,SlidersHorizontal,ChartNoAxesCombined} from "lucide-react";
import {podeVisualizarRelatorios} from "../services/api";
import {consultarPeriodo,exportarCSV} from "../services/relatorioPeriodo";
import "../styles/relatorios.css";

const nomes={PIX:"Pix",DINHEIRO:"Dinheiro",DEBITO:"Débito",CREDITO:"Crédito",VOUCHER:"Voucher",
  MESA:"Mesas",BALCAO:"Balcão",DELIVERY:"Delivery",RETIRADA:"Retirada",OUTRO:"Outros"};
const abas=["Visão geral","Financeiro","Caixa","Produtos"];
const brl=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const moeda=v=>brl.format(v);
const dia=s=>s.split("-").reverse().join("/");
const intervalo=p=>p.inicio===p.fim?dia(p.inicio):dia(p.inicio)+" a "+dia(p.fim);
function local(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
function deslocar(s,n){
  const d=new Date(s+"T12:00:00");
  d.setDate(d.getDate()+n);
  return local(d);
}
function dias(p){
  return Math.round((Date.parse(p.fim)-Date.parse(p.inicio))/86400000)+1;
}
function variacao(a,b){
  if(b===0)return a===0?"0%":"—";
  return ((a-b)/Math.abs(b)).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1,signDisplay:"exceptZero"});
}
function indicadores(p){
  const {caixa:c,vendas:v,cancelamentos:k,movimentos:m}=p;
  return [
    ["Recebimentos brutos",c.bruto],["Estornos",c.estornos],["Recebimentos líquidos",c.liquido],
    ["Vendas finalizadas",v.quantidade,true],["Ticket médio",v.ticket],["Valor das vendas",v.valor],
    ["Descontos em vendas finalizadas",v.descontos],["Pedidos cancelados",k.quantidade,true],
    ["Valor dos pedidos cancelados",k.valor],["Pedidos com estorno",c.estornados,true],
    ["Registros de pagamento",c.registros,true],["Suprimentos",m.suprimentos],
    ["Sangrias",m.sangrias],["Troco devolvido",c.troco],["Movimentações de caixa",m.quantidade,true]
  ];
}
function grupos(titulo,itens,padroes,nota){
  const mapa=new Map(itens.map(g=>[g.nome,g]));
  const linhas=[...new Set([...padroes,...mapa.keys()])].map(k=>{
    const g=mapa.get(k);
    return [nomes[k]||k,g?.bruto??0,g?.estornos??0,g?.liquido??0];
  });
  const bruto=linhas.reduce((s,l)=>s+Math.round(l[1]*100),0);
  const partes=linhas.map(l=>bruto?Math.round(l[1]*100)/bruto:0);
  linhas.forEach((l,i)=>l.push(bruto?partes[i].toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1}):"—"));
  return {titulo,colunas:["Origem","Bruto","Estornos","Líquido","% bruto"],linhas,nota,partes,monetarias:[1,2,3]};
}
const faixa=h=>String(h).padStart(2,"0")+"h";
function analisar(p){
  if(!Array.isArray(p?.faixas))return null;
  const diario=Array.from({length:dias(p)},(_,i)=>({
    chave:deslocar(p.inicio,i),quantidade:0,centavos:0
  }));
  const porData=new Map(diario.map(d=>[d.chave,d]));
  const horas=Array.from({length:24},(_,h)=>({chave:faixa(h),quantidade:0,centavos:0}));
  for(const f of p.faixas){
    for(const dest of [porData.get(f.dia),horas[f.hora]]){
      dest.quantidade+=f.quantidade;
      dest.centavos+=Math.round(f.valor*100);
    }
  }
  for(const d of [...diario,...horas]){
    d.valor=d.centavos/100;
    d.rotulo=d.chave.includes("-")?dia(d.chave):d.chave;
  }
  const melhores=diario.filter(d=>d.quantidade).sort((x,y)=>y.valor-x.valor||y.quantidade-x.quantidade);
  const picos=horas.filter(d=>d.quantidade).sort((x,y)=>y.quantidade-x.quantidade||y.valor-x.valor);
  const secao=(titulo,coluna,serie)=>({titulo,colunas:[coluna,"Pedidos","Valor vendido"],
    linhas:serie.map(d=>[d.rotulo,d.quantidade,d.valor]),nota:"Vendas pela data e hora de finalização."});
  return {diario,horas,melhores,picos,csv:[secao("Evolução diária","Data",diario),
    secao("Horários por volume de vendas","Hora",picos),secao("Dias por valor vendido","Data",melhores)]};
}

function GraficoPapel({serie,campo}){
  const max=Math.max(1,...serie.map(d=>d[campo]));
  const passo=600/serie.length;
  const intervalo=Math.ceil(serie.length/10);
  return <svg className="rp-grafico-papel" viewBox="0 0 690 146" aria-hidden="true">
    {[0,0.5,1].map(f=><g key={f}>
      <line x1="74" x2="674" y1={118-f*104} y2={118-f*104} stroke="#d1d7dc"/>
      <text x="68" y={122-f*104} textAnchor="end" fontSize={11}>{(f*max).toLocaleString("pt-BR",{notation:"compact"})}</text>
    </g>)}
    {serie.map((d,i)=>{
      const x=74+(i+0.5)*passo,h=104*d[campo]/max;
      return <g key={d.chave}>
        <rect x={x-passo*0.4} y={118-h} width={passo*0.8} height={h} fill="#a51925"/>
        {i%intervalo===0&&<text x={x} y="135" fontSize={11} textAnchor="middle">{d.rotulo.slice(0,5)}</text>}
      </g>;
    })}
  </svg>;
}

function Evolucao({analise}){
  const [modo,mudar]=useState("dia");
  const {diario,horas,melhores,picos}=analise;
  const porHora=modo==="hora"||diario.length===1;
  const serie=porHora?horas:diario;
  const campo=porHora?"quantidade":"valor";
  const titulo=porHora?"Vendas por hora":"Evolução diária";
  const lista=porHora?picos:melhores;
  return <div className="rp-analise">
    <section className="rp-quadro">
      <div className="rp-modo"><h2>{titulo}</h2>
        {diario.length>1&&<div>{["dia","hora"].map(m=><button key={m} aria-pressed={modo===m}
          onClick={()=>mudar(m)}>{m==="dia"?"Por dia":"Por hora"}</button>)}</div>}
      </div>
      {lista.length>0&&<GraficoPapel serie={serie} campo={campo}/>}
      {lista.length?<ResponsiveContainer width="100%" height={164} minWidth={0}>
        <BarChart data={serie} margin={{top:8,right:18,left:0,bottom:0}} barCategoryGap={serie.length>50?0:"18%"}>
          <CartesianGrid vertical={false} stroke="#e5e9eb" strokeDasharray="3 4"/>
          <XAxis dataKey="rotulo" tickFormatter={s=>s.slice(0,5)} minTickGap={13} tickLine={false} axisLine={false} fontSize={12}/>
          <YAxis width={68} tickLine={false} axisLine={false} fontSize={12} allowDecimals={!porHora}
            tickFormatter={n=>n.toLocaleString("pt-BR",{notation:"compact"})}/>
          <Tooltip cursor={{fill:"#eff2f3"}} content={({active,payload})=>{
            const d=payload?.[0]?.payload;
            return active&&d?<div className="rp-dica"><b>{d.rotulo}</b><br/>{d.quantidade} {d.quantidade===1?"venda":"vendas"} · {moeda(d.valor)}</div>:null;
          }}/>
          <Bar dataKey={campo} name={porHora?"Pedidos":"Valor vendido"} maxBarSize={52} fill="#a51925" radius={serie.length>50?0:[3,3,0,0]} isAnimationActive={false}/>
        </BarChart>
      </ResponsiveContainer>:<p>Sem vendas finalizadas no período.</p>}
      <p>{porHora?"Pedidos finalizados por hora, somando os dias do período.":"Valor vendido em reais pela data de finalização do pedido."}</p>
    </section>
    {lista.length>0&&<section className="rp-quadro rp-destaques">
      <h2>{porHora?"Horários de maior movimento":"Dias com maior valor vendido"}</h2>
      {lista.slice(0,5).map((d,i)=><div key={d.chave}><b>{i+1}º</b>
        <strong>{porHora?d.rotulo+" – "+d.rotulo.slice(0,2)+"h59":d.rotulo}</strong>
        <span>{d.quantidade} {d.quantidade===1?"venda":"vendas"}</span><strong>{moeda(d.valor)}</strong>
      </div>)}
      <p>{porHora?"Maior valor vendido desempata volumes iguais.":"Horário de pico por volume de vendas" + " · " + picos.filter(d=>d.quantidade===picos[0].quantidade).map(d=>d.rotulo).join(", ")}</p>
    </section>}
  </div>;
}

function Quadro({secao}){
  const {titulo,colunas,linhas,nota,monetarias=[],comparativo}=secao;
  return <section className="rp-quadro"><h2>{titulo}</h2>
    {linhas.length?<table aria-label={titulo}><thead><tr>{colunas.map(c=><th key={c}>{c}</th>)}</tr></thead>
      <tbody>{linhas.map((linha,i)=><tr key={i}>{linha.map((v,j)=>
        <td key={j} data-label={colunas[j]}>{secao.partes&&j===4&&<span aria-hidden="true" className="rp-barra"><i style={{width:secao.partes[i]*100+"%"}}/></span>}{monetarias.includes(j)||(comparativo&&j>0&&j<4&&!comparativo[i][2])?moeda(v):v}</td>)}</tr>)}</tbody>
    </table>:<p>Nenhum produto encontrado.</p>}
    <p>{nota}</p>
  </section>;
}

export default function Relatorios(){
  const autorizado=podeVisualizarRelatorios();
  const hoje=local();
  const [periodo,definir]=useState({inicio:hoje,fim:hoje});
  const [consulta,consultar]=useState(periodo);
  const [dados,salvar]=useState(null);
  const [erro,falhar]=useState("");
  const [aba,abrir]=useState(0);
  const [filtros,mostrar]=useState(true);
  const [busca,buscar]=useState("");
  const [ordem,ordenar]=useState("quantidade");
  const [hora,registrar]=useState("");
  useAtendimento188(()=>{if(autorizado){falhar("");consultar(p=>({...p}));}});
  const valido=periodo.inicio && periodo.fim && periodo.inicio>="0002-01-01" &&
    periodo.fim<=hoje && dias(periodo)>0 && dias(periodo)<=366;
  const alterado=periodo.inicio!==consulta.inicio||periodo.fim!==consulta.fim;
  function aplicar(p){
    salvar(null);falhar("");definir(p);consultar({...p});buscar("");
  }
  useEffect(()=>{
    if(!autorizado)return;
    const ac=new AbortController();
    consultarPeriodo(consulta,ac.signal).then(r=>{
      if(ac.signal.aborted)return;
      salvar(r);registrar(new Date().toLocaleTimeString("pt-BR"));
    }).catch(e=>{
      if(ac.signal.aborted)return;
      falhar(({403:"Acesso restrito à gerência.",404:"Rota indisponível. Confira se o backend da etapa 175 está em execução.",
        400:"Verifique as datas e o limite de 366 dias."})[e.response?.status]||"Falha na consulta. Verifique a conexão e tente novamente.");
    });
    return ()=>ac.abort();
  },[consulta,autorizado]);
  if(!autorizado)return <p>Acesso restrito à gerência.</p>;
  const atalhos={"Hoje":{inicio:hoje,fim:hoje},"Ontem":{inicio:deslocar(hoje,-1),fim:deslocar(hoje,-1)},
    "7 dias":{inicio:deslocar(hoje,-6),fim:hoje},"30 dias":{inicio:deslocar(hoje,-29),fim:hoje},
    "Este mês":{inicio:hoje.slice(0,8)+"01",fim:hoje}};
  function mover(n){
    const salto=dias(periodo)*n;
    aplicar({inicio:deslocar(periodo.inicio,salto),fim:deslocar(periodo.fim,salto)});
  }

  const a=dados?.atual,b=dados?.anterior;
  const analise=analisar(a);
  const atual=a?indicadores(a):[],anterior=b?indicadores(b):[];
  const linhas=atual.map(([nome,v],i)=>{
    const ref=anterior[i][1];
    return [nome,v,ref,Number((v-ref).toFixed(2)),variacao(v,ref)];
  });
  const comparacao={titulo:"Comparativo de períodos",colunas:["Indicador","Atual","Anterior","Diferença","Variação"],
    linhas,comparativo:atual,nota:"O ticket médio usa o valor das vendas finalizadas. O traço indica que o valor anterior era zero e o atual mudou."};
  const formas=grupos("Formas de pagamento",a?.formas||[],["DINHEIRO","PIX","DEBITO","CREDITO","VOUCHER"],"Recebimentos e estornos pela data do pagamento.");
  const canais=grupos("Recebimentos por modalidade",a?.modalidades||[],["BALCAO","MESA","DELIVERY"],"Retiradas registradas como Balcão compõem o total de Balcão.");
  const todosProdutos=[...(a?.produtos||[])].sort((x,y)=>y[ordem]-x[ordem]||x.id-y.id)
    .map((p,i)=>[p.nome||"Produto #"+p.id,i+1,p.quantidade,p.valor])
  const produtos=todosProdutos.filter(l=>l[0].toLowerCase().includes(busca.trim().toLowerCase()));
  const ranking={titulo:"Produtos mais vendidos",colunas:["Produto","Posição","Quantidade","Valor dos itens"],
    linhas:produtos,monetarias:[3],nota:"Itens de vendas finalizadas, após descontos individuais e antes de taxas e descontos gerais. A busca preserva a posição no ranking."};
  const caixa={...comparacao,titulo:"Movimentações de caixa",linhas:linhas.slice(11),comparativo:atual.slice(11),
    nota:"Suprimentos e sangrias alteram a gaveta. O troco já foi descontado dos pagamentos."};
  const financeiro={...comparacao,titulo:"Conferência financeira",linhas:linhas.slice(0,11),
    nota:"Cancelamentos registrados desde a implantação da auditoria. O líquido já considera os estornos. Descontos e cancelamentos não são deduzidos novamente."};
  const visiveis=[[formas,canais,comparacao],[financeiro,formas],[caixa],[ranking]][aba];
  const pronto=!!dados&&!alterado&&valido;
  const resumo=dados?intervalo(a)+" · Anterior de "+intervalo(b):"";
  function exportar(){
    exportarCSV(a,[{titulo:"Relatórios gerenciais",colunas:["Atual","Anterior"],linhas:[[intervalo(a),intervalo(b)]],nota:"Valores monetários em reais."},
      financeiro,caixa,formas,canais,...(analise?.csv||[]),{...ranking,linhas:aba===3?produtos:todosProdutos}]);
  }
  return <div className="rp175">
    <header><h1><ChartNoAxesCombined size={20}/>Relatórios</h1>
      <nav aria-label="Relatórios">{abas.map((t,i)=><button key={t} aria-pressed={aba===i} onClick={()=>abrir(i)}>{t}</button>)}</nav>
      <div className="rp-acoes">
        <button onClick={()=>mostrar(!filtros)} aria-expanded={filtros}><SlidersHorizontal size={15}/>Período</button>
        <button disabled={!pronto} onClick={()=>window.print()}><Printer size={15}/>Imprimir</button>
        <button disabled={!pronto} onClick={exportar}><Download size={15}/>Exportar CSV</button>
      </div>
    </header>
    {filtros&&<form onSubmit={e=>{e.preventDefault();if(valido)aplicar(periodo);}}>
      <div className="rp-atalhos">{Object.entries(atalhos).map(([k,p])=><button type="button" key={k}
        aria-pressed={periodo.inicio===p.inicio&&periodo.fim===p.fim} onClick={()=>aplicar(p)}>{k}</button>)}</div>
      <div className="rp-datas">
        <button type="button" aria-label="Período anterior" disabled={!valido||deslocar(periodo.inicio,-dias(periodo))<"0002-01-01"} onClick={()=>mover(-1)}><ChevronLeft size={17}/></button>
        <label>De<input type="date" value={periodo.inicio} max={hoje} required onChange={e=>definir({...periodo,inicio:e.target.value})}/></label>
        <label>Até<input type="date" value={periodo.fim} max={hoje} required onChange={e=>definir({...periodo,fim:e.target.value})}/></label>
        <button type="button" aria-label="Período seguinte" disabled={!valido||deslocar(periodo.fim,dias(periodo))>hoje} onClick={()=>mover(1)}><ChevronRight size={17}/></button>
      </div>
      <button className="rp-principal" disabled={!valido}><RefreshCw size={15}/>Consultar</button>
    </form>}
    {!pronto?<div className="rp-aviso" role="status">{!valido?"Selecione de 1 a 366 dias, sem datas futuras.":alterado?"Período alterado. Clique em Consultar.":erro||"Consultando movimentos…"}
      {(erro||!filtros)&&<button onClick={()=>valido?aplicar(periodo):mostrar(true)}>{valido?"Consultar":"Editar datas"}</button>}</div>:<>
      <div className="rp-periodo"><strong>{resumo}</strong><span>Consulta às {hora}</span></div>
      <div className="rp-kpis">{atual.slice(0,5).map(([nome,v,inteiro],i)=><div key={nome}>
        <span>{nome}</span><strong>{inteiro?v:moeda(v)}<b className="rp-delta" data-tendencia={v===anterior[i][1]||!anterior[i][1]?"igual":(v>anterior[i][1])!==(i===1)?"boa":"ruim"}>{linhas[i][4]}</b></strong><small>Anterior {inteiro?anterior[i][1]:moeda(anterior[i][1])}</small>
      </div>)}</div>
      {aba===0&&(analise?<Evolucao analise={analise}/>:<p>Atualize o backend para exibir as vendas por dia e hora.</p>)}
      {aba===3&&<div className="rp-produtos">
        <input type="search" aria-label="Buscar produto" placeholder="Buscar produto" value={busca} onChange={e=>buscar(e.target.value)}/>
        <select aria-label="Ordenar produtos" value={ordem} onChange={e=>ordenar(e.target.value)}>
          <option value="quantidade">Maior quantidade</option><option value="valor">Maior valor</option>
        </select><span>{produtos.length} de {a.produtos.length} produtos</span>
      </div>}
      <div className="rp-grade">{visiveis.map(s=><Quadro key={s.titulo} secao={s}/>)}</div>
      <small>Impressão da aba atual · CSV de todas as abas{aba===3&&busca?" com ranking filtrado":""}</small>
    </>}
  </div>;
}
