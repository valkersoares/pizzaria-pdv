import { useCallback, useEffect, useRef, useState } from "react";

import {
  dashboardApi,
  mensagemErro,
  podeVisualizarRelatorios,
} from "../services/api";

// =====================================================
// PIZZARIA PDV PRO
// HOOK DO DASHBOARD GERENCIAL
// =====================================================

const INTERVALO_ATUALIZACAO = 60000;

const LIMITE_PERIODO_DIAS = 366;

// =====================================================
// FUNCOES AUXILIARES
// =====================================================

function dataLocal(data = new Date()) {
  const ano = data.getFullYear();

  const mes = String(data.getMonth() + 1).padStart(2, "0");

  const dia = String(data.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

function dataValida(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }

  const data = new Date(`${valor}T12:00:00`);

  return !Number.isNaN(data.getTime()) && dataLocal(data) === valor;
}

function validarPeriodo(dataInicial, dataFinal) {
  if (!dataInicial && !dataFinal) {
    return "";
  }

  if (!dataInicial || !dataFinal) {
    return "Informe a data inicial e a data final.";
  }

  if (!dataValida(dataInicial) || !dataValida(dataFinal)) {
    return "O período informado contém datas inválidas.";
  }

  if (dataInicial > dataFinal) {
    return "A data inicial não pode ser posterior à data final.";
  }

  if (dataFinal > dataLocal()) {
    return "Não é possível consultar datas futuras.";
  }

  const inicio = Date.parse(`${dataInicial}T00:00:00Z`);

  const fim = Date.parse(`${dataFinal}T00:00:00Z`);

  const quantidadeDias = Math.round((fim - inicio) / 86400000) + 1;

  if (quantidadeDias > LIMITE_PERIODO_DIAS) {
    return `O período máximo de consulta é de ${LIMITE_PERIODO_DIAS} dias.`;
  }

  return "";
}

function respostaValida(resposta) {
  return (
    resposta !== null &&
    typeof resposta === "object" &&
    !Array.isArray(resposta)
  );
}

function paginaVisivel() {
  return (
    typeof document === "undefined" || document.visibilityState === "visible"
  );
}

// =====================================================
// HOOK PRINCIPAL
// =====================================================

export default function useDashboard({
  dataInicial = "",
  dataFinal = "",
} = {}) {
  // ===================================================
  // IDENTIFICACAO DO PERIODO
  // ===================================================

  const inicio = dataInicial || dataLocal();

  const fim = dataFinal || dataLocal();

  const chavePeriodo = `${inicio}|${fim}`;

  // ===================================================
  // ESTADOS
  // ===================================================

  const [resultado, setResultado] = useState(null);

  const [estadoConsulta, setEstadoConsulta] = useState({
    chave: null,
    carregando: true,
    atualizando: false,
    erro: "",
  });

  // ===================================================
  // REFERENCIAS DE CONTROLE
  // ===================================================

  const requisicao = useRef(null);

  const montado = useRef(false);

  const ultimoSucesso = useRef(null);

  // ===================================================
  // CANCELAMENTO DE REQUISICOES
  // ===================================================

  const cancelarRequisicao = useCallback(() => {
    const atual = requisicao.current;

    requisicao.current = null;

    if (atual?.controller) {
      atual.controller.abort();
    }
  }, []);

  // ===================================================
  // CONSULTA AO BACKEND
  // ===================================================

  const carregarDashboard = useCallback(async () => {
    if (!montado.current) {
      return;
    }

    // Verifica a autorizacao do usuario.

    if (!podeVisualizarRelatorios()) {
      cancelarRequisicao();

      ultimoSucesso.current = null;

      setResultado(null);

      setEstadoConsulta({
        chave: chavePeriodo,
        carregando: false,
        atualizando: false,
        erro: "Você não possui permissão para visualizar o Dashboard.",
      });

      return;
    }

    // Valida o periodo solicitado.

    const erroPeriodo = validarPeriodo(dataInicial, dataFinal);

    if (erroPeriodo) {
      cancelarRequisicao();

      setEstadoConsulta({
        chave: chavePeriodo,
        carregando: false,
        atualizando: false,
        erro: erroPeriodo,
      });

      return;
    }

    // Evita requisicoes duplicadas.

    if (requisicao.current?.chave === chavePeriodo) {
      return;
    }

    // Cancela consultas de outros periodos.

    cancelarRequisicao();

    const controller = new AbortController();

    const consulta = {
      controller,
      chave: chavePeriodo,
    };

    requisicao.current = consulta;

    const possuiDadosAnteriores = ultimoSucesso.current?.chave === chavePeriodo;

    setEstadoConsulta({
      chave: chavePeriodo,
      carregando: !possuiDadosAnteriores,
      atualizando: possuiDadosAnteriores,
      erro: "",
    });

    // Verifica se a requisicao continua ativa.

    function consultaAtiva() {
      return (
        montado.current &&
        !controller.signal.aborted &&
        requisicao.current === consulta
      );
    }

    try {
      // Comunicacao centralizada no servico API.

      const resposta = await dashboardApi.consultar(
        inicio,
        fim,
        controller.signal,
      );

      if (!consultaAtiva()) {
        return;
      }

      // Valida a estrutura retornada.

      if (!respostaValida(resposta)) {
        throw new Error("O servidor retornou informações inválidas.");
      }

      // Impede a exibicao de dados
      // pertencentes a outro periodo.

      if (resposta.dataInicial !== inicio || resposta.dataFinal !== fim) {
        throw new Error(
          "O período retornado pelo servidor não corresponde à consulta.",
        );
      }

      // Verifica novamente a autorizacao.

      if (!podeVisualizarRelatorios()) {
        ultimoSucesso.current = null;

        setResultado(null);

        throw new Error(
          "A sessão não possui autorização para consultar o Dashboard.",
        );
      }

      const novoResultado = {
        chave: chavePeriodo,

        dados: resposta,

        ultimaAtualizacao: new Date(),
      };

      ultimoSucesso.current = novoResultado;

      setResultado(novoResultado);
    } catch (error) {
      if (!consultaAtiva()) {
        return;
      }

      const status = error?.response?.status;

      // Nao preserva informacoes financeiras
      // quando a sessao perde autorizacao.

      if (status === 401 || status === 403 || !podeVisualizarRelatorios()) {
        ultimoSucesso.current = null;

        setResultado(null);
      }

      setEstadoConsulta((anterior) => ({
        ...anterior,

        chave: chavePeriodo,

        erro: mensagemErro(error) || "Não foi possível atualizar o Dashboard.",
      }));
    } finally {
      if (consultaAtiva()) {
        requisicao.current = null;

        setEstadoConsulta((anterior) => ({
          ...anterior,

          chave: chavePeriodo,

          carregando: false,

          atualizando: false,
        }));
      }
    }
  }, [dataInicial, dataFinal, inicio, fim, chavePeriodo, cancelarRequisicao]);

  // ===================================================
  // CICLO DE VIDA E ATUALIZACAO AUTOMATICA
  // ===================================================

  useEffect(() => {
    montado.current = true;

    // Limpa referencias do periodo anterior.

    ultimoSucesso.current = null;

    setResultado(null);

    setEstadoConsulta({
      chave: chavePeriodo,
      carregando: true,
      atualizando: false,
      erro: "",
    });

    // Primeira consulta.

    carregarDashboard();

    // Atualizacao automatica somente
    // quando a pagina estiver visivel.

    const intervalo = setInterval(() => {
      if (paginaVisivel()) {
        carregarDashboard();
      }
    }, INTERVALO_ATUALIZACAO);

    // =================================================
    // RETORNO A PAGINA
    // =================================================

    function aoAlterarVisibilidade() {
      if (!paginaVisivel()) {
        return;
      }

      const ultimaConsulta = ultimoSucesso.current?.ultimaAtualizacao;

      const tempoDecorrido = ultimaConsulta
        ? Date.now() - ultimaConsulta.getTime()
        : Infinity;

      if (tempoDecorrido >= INTERVALO_ATUALIZACAO) {
        carregarDashboard();
      }
    }

    // =================================================
    // RESTABELECIMENTO DA CONEXAO
    // =================================================

    function aoReconectar() {
      if (paginaVisivel()) {
        carregarDashboard();
      }
    }

    document.addEventListener("visibilitychange", aoAlterarVisibilidade);

    window.addEventListener("online", aoReconectar);

    // =================================================
    // LIMPEZA
    // =================================================

    return () => {
      montado.current = false;

      clearInterval(intervalo);

      document.removeEventListener("visibilitychange", aoAlterarVisibilidade);

      window.removeEventListener("online", aoReconectar);

      cancelarRequisicao();

      ultimoSucesso.current = null;
    };
  }, [chavePeriodo, carregarDashboard, cancelarRequisicao]);

  // ===================================================
  // PROTECAO CONTRA DADOS DE OUTRO PERIODO
  // ===================================================

  const resultadoCorrespondente = resultado?.chave === chavePeriodo;

  const estadoCorrespondente = estadoConsulta.chave === chavePeriodo;

  const autorizado = podeVisualizarRelatorios();

  // ===================================================
  // INFORMACOES DISPONIBILIZADAS AO DASHBOARD
  // ===================================================

  return {
    dados: autorizado && resultadoCorrespondente ? resultado.dados : null,

    carregando:
      autorizado && (estadoCorrespondente ? estadoConsulta.carregando : true),

    atualizando:
      autorizado && estadoCorrespondente && estadoConsulta.atualizando,

    erro: !autorizado
      ? "Acesso não autorizado."
      : estadoCorrespondente
        ? estadoConsulta.erro
        : "",

    ultimaAtualizacao:
      autorizado && resultadoCorrespondente
        ? resultado.ultimaAtualizacao
        : null,

    dataInicial,

    dataFinal,

    atualizar: carregarDashboard,
  };
}
