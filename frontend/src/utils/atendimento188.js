// A API já desconta o troco em valor. Estornos são lançamentos negativos.
export function centavos(v) {
  if (!["number","string"].includes(typeof v) || !String(v).trim()) return NaN;
  const n = Number(v) * 100;
  return Number.isSafeInteger(Math.round(n)) && Math.abs(n-Math.round(n)) < 0.00001 ? Math.round(n) : NaN;
}

export function conta(pedido, valor = pedido?.total) {
  const total = centavos(valor);
  const registros = pedido?.pagamentos ?? [];
  const pago = Array.isArray(registros) ?
    registros.reduce((s,p) => s + centavos(p?.valor),0) : NaN;
  if (!Number.isSafeInteger(pago) || pago < 0 || !Number.isSafeInteger(total) || pago > total)
    return {invalida:true};
  return {pago:pago/100, saldo:(total-pago)/100};
}

export function validarResumo(r,id) {
  const total = centavos(r?.total), pago = centavos(r?.totalPago), saldo = centavos(r?.saldoPendente);
  if (Number(r?.pedidoId) !== Number(id) || r.saldoInconsistente || !(total>0) ||
      pago<0 || saldo<0 || pago+saldo!==total ||
      !(saldo===0 ? r.status==="FINALIZADO" && r.quitado===true : r.status==="ABERTO" && r.quitado===false))
    throw new Error("Os valores ou a situação do pedido não conferem. Atualize a consulta.");
  return {total,pago,saldo};
}

export function conferirRecebimento(op,r) {
  const {pago,saldo} = validarResumo(r,op.id);
  const valor = op.pagamentos.reduce((s,p)=>s+centavos(p.valor),0);
  // Operações anteriores à etapa 188 não gravavam o valor já pago.
  const minimo = (op.pagoAnterior ?? 0) + valor;
  if (!(valor>0) || !(pago>=minimo) || (!op.parcial && saldo!==0))
    throw new Error("Recebimento em conferência. Confira o pedido e use a recuperação antes de cobrar novamente.");
}

export function executarExclusivo(chave,acao,mensagem) {
  if (!chave || !globalThis.navigator?.locks?.request) return acao();
  return navigator.locks.request(chave,{ifAvailable:true},lock=>{
    if (!lock) throw new Error(mensagem || "Já existe um recebimento em andamento em outra aba. Aguarde a conclusão.");
    return acao();
  });
}
