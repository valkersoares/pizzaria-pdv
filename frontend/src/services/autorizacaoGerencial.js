import '../styles/refinamento-operacional.css';
import api from './api';
export async function nivelCancelamento() {
 const {data}=await api.get('/permissoes/minhas');
 return data.find(p=>p.operacao==='CANCELAR_PEDIDO')?.nivel || 'BLOQUEADO';
}
function credenciais(id, nome) {
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');
  dialog.className='pdv-autorizacao-gerencial';
  dialog.setAttribute('aria-labelledby','pdv-autorizacao-titulo');
  dialog.innerHTML=`<form autocomplete="off"><h2 id="pdv-autorizacao-titulo">Autorização gerencial</h2><p data-contexto></p><label>E-mail do gerente<input name="email" type="email" required maxlength="150" autocomplete="off" spellcheck="false"></label><label>Senha<input name="senha" type="password" required autocomplete="new-password"></label><div class="pdv-autorizacao-acoes"><button type="button" data-voltar>Voltar</button><button type="submit">Autorizar</button></div></form>`;
  dialog.querySelector('[data-contexto]').textContent=nome || `Confirme o cancelamento do pedido #${Number(id)}.`;
  const form=dialog.querySelector('form');
  function finalizar(valor){form.reset();dialog.close();dialog.remove();resolve(valor);}
  dialog.addEventListener('cancel',e=>{e.preventDefault();finalizar(null);});
  dialog.querySelector('[data-voltar]').onclick=()=>finalizar(null);
  form.onsubmit=e=>{e.preventDefault();finalizar({email:form.elements.email.value.trim(),senha:form.elements.senha.value});};
  document.body.append(dialog);dialog.showModal();
 });
}
export async function cancelarComAutorizacao(id,motivo) {
 motivo=motivo.trim();
 if(!motivo || motivo.length>500) throw new Error('Informe o motivo do cancelamento.');
 const nivel=await nivelCancelamento();
 const config={params:{motivo}};
 if(nivel==='AUTORIZACAO') {
  if(!globalThis.crypto?.subtle) throw new Error('Autorização requer HTTPS ou localhost.');
  const contextoHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`CANCELAR_PEDIDO\n${id}\n${motivo}`))),b=>b.toString(16).padStart(2,'0')).join('');
  const dados=await credenciais(id);
  if(!dados) return false;
  try {
   const {data}=await api.post('/caixa/autorizacoes-gerenciais',{operacao:'CANCELAR_PEDIDO',contextoHash,motivo,...dados});
   if(!data.autorizacaoId) throw new Error('Autorização não concedida.');
   config.headers={'X-Autorizacao-Gerencial':data.autorizacaoId};
  } finally {dados.senha='';}
 } else if(nivel!=='PERMITIDO') throw new Error('Cancelamento bloqueado para este perfil.');
 await api.delete(`/pedidos/${id}`,config);
 return true;
}

export async function permissoesFinanceiras() {
 const {data}=await api.get('/permissoes/minhas');
 return Object.fromEntries(data.map(p=>[p.operacao,p.nivel]));
}
export const permiteSolicitar = nivel => ['PERMITIDO','AUTORIZACAO'].includes(nivel);
async function cabecalhoFinanceiro(op, campos, motivo, nome, header='X-Autorizacao-Gerencial') {
 const niveis=await permissoesFinanceiras();
 if(niveis[op]==='PERMITIDO') return {};
 if(niveis[op]!=='AUTORIZACAO') throw new Error('Operação bloqueada para este perfil.');
 if(!globalThis.crypto?.subtle) throw new Error('Autorização requer HTTPS ou localhost.');
 const enc=new TextEncoder();
 const texto=op+campos.map(v=>v==null?'\n-1:':`\n${enc.encode(String(v)).length}:${v}`).join('');
 const contextoHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(texto))),b=>b.toString(16).padStart(2,'0')).join('');
 const dados=await credenciais(null,nome);
 if(!dados) throw new Error('Autorização cancelada.');
 try {
  const {data}=await api.post('/caixa/autorizacoes-gerenciais',{operacao:op,contextoHash,motivo,...dados});
  if(!data.autorizacaoId) throw new Error('Autorização não concedida.');
  return {[header]:data.autorizacaoId};
 } finally {dados.senha='';}
}
export async function movimentarComAutorizacao(tipo,valor,descricao) {
 const {data:saldo}=await api.get('/caixa/saldo');
 if(!saldo?.idAbertura) throw new Error('Turno indisponível.');
 const op=tipo==='fechar'?'FECHAR_CAIXA':tipo.toUpperCase();
 const headers=await cabecalhoFinanceiro(op,[saldo.idAbertura,valor,descricao],descricao,`${op}: R$ ${valor}`);
 const {data}=await api.post(`/caixa/${tipo}`,tipo==='fechar'?{valorInformado:valor,descricao}:{valor,descricao},{headers});
 return data;
}
export async function estornarComAutorizacao(id,motivo) {
 motivo=motivo.trim();
 const {data:p}=await api.get(`/pedidos/${id}`);
 if(p.status!=='FINALIZADO'||p.total==null) throw new Error('Venda indisponível para estorno integral.');
 const valor=Number(p.total);
 if(!Number.isFinite(valor)) throw new Error('Total inválido.');
 const headers={...await cabecalhoFinanceiro('CANCELAR_PEDIDO',['ESTORNO_INTEGRAL',id,valor,motivo],motivo,`Cancelamento da venda #${id}`,'X-Autorizacao-Cancelamento'),...await cabecalhoFinanceiro('ESTORNAR_PAGAMENTO',['INTEGRAL',id,valor,motivo],motivo,`Estorno integral #${id}: R$ ${valor}`)};
 const {data}=await api.post(`/pagamentos/${id}/estornar`,{motivo},{headers});
 return data;
}

export async function atualizarPedidoComAutorizacao(id, corpo) {
 const {data:p}=await api.get(`/pedidos/${id}`);
 const headers=Number(p.desconto||0)!==Number(corpo.desconto||0) ? await cabecalhoFinanceiro('APLICAR_DESCONTO',['GERAL',id,p.desconto??0,corpo.desconto??0],'Alteração de desconto geral',`Desconto do pedido #${id}: R$ ${corpo.desconto}`) : {};
 return api.put(`/pedidos/${id}`,corpo,{headers});
}
export async function descontoItemComAutorizacao(id,item,tipo,valor) {
 const headers=await cabecalhoFinanceiro('APLICAR_DESCONTO',['ITEM',id,item.id,item.descontoValor??0,item.descontoPercentual??0,tipo,valor],'Alteração de desconto individual',`Desconto do item #${item.id}: ${tipo} ${valor??''}`);
 return api.patch(`/pedidos/${id}/itens/${item.id}/desconto`,{tipo,valor},{headers});
}
export async function estornoParcialComAutorizacao(dados) {
 const {pedidoId,pagamentoId,valor,motivo,chaveIdempotencia}=dados;
 const headers=await cabecalhoFinanceiro('ESTORNAR_PAGAMENTO',['PARCIAL',pedidoId,pagamentoId,valor,motivo,chaveIdempotencia],motivo,`Estorno parcial do pedido #${pedidoId}: R$ ${valor}`);
 return api.post('/pagamentos/estorno/parcial',dados,{headers});
}
