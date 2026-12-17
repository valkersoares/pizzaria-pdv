import { consultarHistorico } from "../services/auditoriaService";

function campo(valor) {
  const s = String(valor ?? "");
  return '"' + (/^[\s\uFEFF]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"','""') + '"';
}

function baixar(tipo, linhas) {
  const csv = linhas.map(l=>l.map(campo).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href=url;
  link.download="auditoria-"+tipo+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function imprimir(titulo, linhas, filtros) {
  const frame=document.createElement("iframe");
  frame.style.cssText="position:fixed;left:-10000px;width:1100px;height:800px;border:0";
  frame.title="Relatório para impressão";
  document.body.append(frame);
  const doc=frame.contentDocument;
  function criar(pai,tag,valor=""){
    const el=doc.createElement(tag);
    el.textContent=valor;
    pai.append(el);
    return el;
  }
  criar(doc.head,"style","@page{size:landscape;margin:10mm}body{font:10pt Arial;color:#222}table{border-collapse:collapse;width:100%;font-size:8pt}th,td{padding:5px;border:1px solid #bbb;text-align:left;overflow-wrap:anywhere}tr{break-inside:avoid}th{background:#eee}");
  doc.title="Auditoria - "+titulo;
  criar(doc.body,"h2",doc.title);
  criar(doc.body,"p",[linhas.length-1+" registros",...Object.entries(filtros).map(([k,v])=>k+" = "+v)].join(" · "));
  const tabela=criar(doc.body,"table");
  const cab=criar(tabela,"thead"),corpo=criar(tabela,"tbody");
  linhas.forEach((l,i)=>{
    const tr=criar(i?corpo:cab,"tr");
    l.forEach(v=>criar(tr,i?"td":"th",v));
  });
  frame.contentWindow.onafterprint=()=>setTimeout(()=>frame.remove(),100);
  frame.contentWindow.print();
  setTimeout(()=>frame.remove(),300000);
}

export async function exportar(formato,tipo,aba,filtros,total,signal,progresso){
  const linhas=[];
  for(let pagina=0;pagina<Math.ceil(total/100);pagina++){
    const d=await consultarHistorico(tipo,pagina,100,signal,filtros);
    if(signal.aborted)return;
    if(d.total!==total || d.registros.length!==Math.min(100,total-pagina*100))
      throw new Error("O histórico mudou. Atualize a consulta e tente novamente.");
    for(const r of d.registros){
      const detalhes=aba.detalhes?.(r)||[];
      if(!linhas.length)linhas.push([...aba.colunas,...detalhes.map(([k])=>k)]);
      linhas.push([...aba.linha(r),...detalhes.map(([,v])=>v)]);
    }
    progresso(linhas.length-1);
  }
  if(formato==="csv") baixar(tipo,linhas);
  else imprimir(aba.titulo,linhas,filtros);
}
