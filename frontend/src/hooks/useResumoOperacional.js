import {acompanhar} from "../utils/eventos188";
import { useEffect, useState } from "react";

import {
  resumoApi,
  caixaApi,
  usuarioLogado,
  estaLogado,
  podeOperarPDV,
  mensagemErro,
} from "../services/api";

// ==================================================
// PIZZARIA PDV PRO
// HOOK CENTRAL DE RESUMO OPERACIONAL
// ==================================================

const INTERVALO_ATUALIZACAO = 60000;

// ==================================================
// HOOK PRINCIPAL
// ==================================================

export default function useResumoOperacional({
  caminho = "",
  habilitado = true,
} = {}) {
  // ==================================================
  // IDENTIFICACAO DA SESSAO
  // ==================================================

  const usuario = usuarioLogado();

  const usuarioId = usuario?.id ?? null;

  const empresaId = usuario?.empresaId ?? null;

  const perfil = usuario?.perfil ?? null;

  const autenticado = estaLogado();

  const autorizado = podeOperarPDV();

  const consultaHabilitada = Boolean(
    habilitado && autenticado && autorizado && usuarioId && empresaId,
  );

  const chaveSessao = `${usuarioId}:${empresaId}:${perfil}`;

  // ==================================================
  // ESTADOS
  // ==================================================

  const [resultado, setResultado] = useState(null);

  const [carregando, setCarregando] = useState(true);

  const [erroResumo, setErroResumo] = useState("");

  const [erroCaixa, setErroCaixa] = useState("");

  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null);

  // ==================================================
  // CONSULTAS OPERACIONAIS
  // ==================================================

  useEffect(() => {
    let ativo = true;

    let consultando = false;

    if (!consultaHabilitada) {
      setResultado(null);

      setCarregando(false);

      setErroResumo("");

      setErroCaixa("");

      setUltimaAtualizacao(null);

      return;
    }

    // ==================================================
    // VALIDACAO DA SESSAO ATUAL
    // ==================================================

    function sessaoContinuaValida() {
      const atual = usuarioLogado();

      return Boolean(
        ativo &&
        estaLogado() &&
        podeOperarPDV() &&
        atual?.id === usuarioId &&
        atual?.empresaId === empresaId &&
        atual?.perfil === perfil,
      );
    }

    // ==================================================
    // CARREGAMENTO DOS DADOS
    // ==================================================

    async function carregar() {
      if (
        !sessaoContinuaValida() ||
        consultando ||
        document.visibilityState === "hidden"
      ) {
        return;
      }

      consultando = true;

      setCarregando(true);

      try {
        const [resultadoResumo, resultadoCaixa] = await Promise.allSettled([
          resumoApi.dia(),

          caixaApi.turno(),
        ]);

        if (!sessaoContinuaValida()) {
          return;
        }

        let resumoAtual = null;

        let caixaAtual = null;

        let resumoValido = false;

        let caixaValido = false;

        // ==============================================
        // RESUMO FINANCEIRO
        // ==============================================

        if (resultadoResumo.status === "fulfilled") {
          const dados = resultadoResumo.value;

          if (dados && typeof dados === "object" && !Array.isArray(dados)) {
            resumoAtual = dados;

            resumoValido = true;

            setErroResumo("");
          } else {
            setErroResumo("Resumo operacional indisponível.");
          }
        } else {
          setErroResumo(mensagemErro(resultadoResumo.reason));
        }

        // ==============================================
        // SITUACAO DO CAIXA
        // ==============================================

        if (resultadoCaixa.status === "fulfilled") {
          const turnoAberto = resultadoCaixa.value?.turnoAberto;

          if (typeof turnoAberto === "boolean") {
            caixaAtual = turnoAberto;

            caixaValido = true;

            setErroCaixa("");
          } else {
            setErroCaixa("Não foi possível identificar a situação do caixa.");
          }
        } else {
          setErroCaixa(mensagemErro(resultadoCaixa.reason));
        }

        // ==============================================
        // ATUALIZACAO DOS ESTADOS
        // ==============================================

        setResultado({
          chaveSessao,

          resumo: resumoAtual,

          caixaAberto: caixaAtual,
        });

        setUltimaAtualizacao(resumoValido && caixaValido ? new Date() : null);
      } catch (erro) {
        if (!sessaoContinuaValida()) {
          return;
        }

        setResultado(null);

        setErroResumo(mensagemErro(erro));

        setErroCaixa(mensagemErro(erro));

        setUltimaAtualizacao(null);
      } finally {
        consultando = false;

        if (ativo) {
          setCarregando(false);
        }
      }
    }

    // ==================================================
    // CARREGAMENTO INICIAL
    // ==================================================

    carregar();

    // ==================================================
    // ATUALIZACAO AUTOMATICA
    // ==================================================

    const intervalo = setInterval(carregar, INTERVALO_ATUALIZACAO);

    // ==================================================
    // ATUALIZACAO AO RETORNAR PARA A ABA
    // ==================================================

    function aoAlterarVisibilidade() {
      if (document.visibilityState === "visible") {
        carregar();
      }
    }

    document.addEventListener("visibilitychange", aoAlterarVisibilidade);

    // ==================================================
    // ATUALIZACAO AO RESTABELECER A CONEXAO
    // ==================================================

    function aoRestabelecerConexao() {
      carregar();
    }

    window.addEventListener("online", aoRestabelecerConexao);
    const parar = acompanhar(empresaId,carregar);

    // ==================================================
    // LIMPEZA DOS RECURSOS
    // ==================================================

    return () => {
      ativo = false;

      parar?.(); clearInterval(intervalo);

      document.removeEventListener("visibilitychange", aoAlterarVisibilidade);

      window.removeEventListener("online", aoRestabelecerConexao);
    };
  }, [caminho, consultaHabilitada, usuarioId, empresaId, perfil, chaveSessao]);

  // ==================================================
  // VALIDACAO DOS DADOS EXIBIDOS
  // ==================================================

  const resultadoValido =
    consultaHabilitada && resultado?.chaveSessao === chaveSessao;

  // ==================================================
  // RETORNO PARA O LAYOUT
  // ==================================================

  return {
    resumo: resultadoValido ? resultado.resumo : null,

    caixaAberto: resultadoValido ? resultado.caixaAberto : null,

    carregando: consultaHabilitada && carregando,

    erroResumo: resultadoValido ? erroResumo : "",

    erroCaixa: resultadoValido ? erroCaixa : "",

    ultimaAtualizacao: resultadoValido ? ultimaAtualizacao : null,
  };
}

// ==================================================
// FIM - HOOK RESUMO OPERACIONAL
// ==================================================
