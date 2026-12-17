// Valores em centavos. O servidor já desconta o troco de pagamento.valor.
export function centavos(valor){
  if(valor==null||!['number','string'].includes(typeof valor)||!String(valor).trim())return null;
  const n=Number(valor)*100;
  return Number.isSafeInteger(Math.round(n))&&Math.abs(n-Math.round(n))<0.001?Math.round(n):null;
}
const formato=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
export const reais=n=>n==null?'—':formato.format(n/100);
export const dinheiro=v=>reais(centavos(v));

export function financeiro(p){
  const lista=Array.isArray(p.pagamentos)?p.pagamentos:null;
  let bruto=0, devolvido=0, valido=!!lista;
  for(const rec of lista||[]){
    const valor=centavos(rec?.valor);
    if(!valor || (valor>0&&rec.pagamentoOriginalId!=null)){valido=false;continue;}
    if(valor<0)devolvido-=valor;
    else bruto+=valor;
  }
  const total=centavos(p.total);
  const liquido=bruto-devolvido;
  const cancelado=p.status==="CANCELADO";
  const conferir=!valido||liquido<0||total==null||liquido>total||
    (cancelado?liquido!==0:p.status==="FINALIZADO"&&liquido!==total);
  const situacao=conferir?"Conferir pagamentos":cancelado?
    (devolvido?"Estorno integral":"Sem pagamento"):
    liquido===total?"Quitado":liquido?"Pagamento parcial":"Sem pagamento";
  return {situacao,bruto:valido?bruto:null,devolvido:valido?devolvido:null,
    liquido:valido?liquido:null,pendente:conferir||cancelado?null:total-liquido,conferir};
}

export function telefoneBR(valor){
  const texto=String(valor??"").trim();
  if(!/^[+()\d .-]+$/.test(texto))return texto;
  let n=texto.replace(/\D/g,""),prefixo="";
  if(/^55\d{10,11}$/.test(n)){prefixo="+55 ";n=n.slice(2);}
  if(![10,11].includes(n.length))return texto;
  return prefixo+"("+n.slice(0,2)+") "+n.slice(2,-4)+"-"+n.slice(-4);
}

// A anotação é descritiva. Ela nunca define o estado do pedido ou o saldo.
export function lerHistoricoPedido(p){
  const texto=String(p.observacao??"");
  const notas=[],eventos=[];
  const registros=texto.split(/\r?\n(?=\[(?:ESTORNADO EM: |\d{4}-\d{2}-\d{2}T))/);
  for(const registro of registros){
    const linha=registro.trim();
    const m=linha.match(/^\[(ESTORNADO EM: )?(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,9})?)?) \| ([\s\S]+)\]$/);
    if(!m||!Number.isFinite(Date.parse(m[2]))){notas.push(registro);continue;}
    const data=m[2].split(".")[0];
    let titulo="",detalhes="";
    if(p.status==="CANCELADO"&&m[1]&&m[3].startsWith("MOTIVO: ")){
      titulo="Estorno registrado";detalhes=m[3].slice(8);
    }else if(!m[1]&&p.status==="CANCELADO"&&m[3].startsWith("PEDIDO CANCELADO | Motivo: ")){
      titulo="Pedido cancelado";detalhes=m[3].slice("PEDIDO CANCELADO | Motivo: ".length);
    }else if(!m[1]){
      const [tipo,...campos]=m[3].split(" | ");
      titulo=({"ITEM CANCELADO":"Item cancelado","DESCONTO INDIVIDUAL ALTERADO":"Desconto do item alterado","TRANSFERENCIA DE MESA":"Transferência de mesa"})[tipo];
      if(typeof titulo!=="string"||!campos.length){notas.push(registro);continue;}
      detalhes=campos.join(" · ");
    }else{notas.push(registro);continue;}
    eventos.push({titulo,data,detalhes,encerramento:!!m[1]||titulo==="Pedido cancelado"});
  }
  return {observacao:notas.join("\n").trim(),eventos};
}
