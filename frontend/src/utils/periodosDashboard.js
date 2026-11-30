// =====================================================
// PIZZARIA PDV PRO - PERIODOS GERENCIAIS
// =====================================================

export const PERIODOS_DASHBOARD = [
  {
    id: "HOJE",
    rotulo: "Hoje",
  },
  {
    id: "ONTEM",
    rotulo: "Ontem",
  },
  {
    id: "ULTIMOS_7_DIAS",
    rotulo: "Últimos 7 dias",
  },
  {
    id: "ULTIMOS_30_DIAS",
    rotulo: "Últimos 30 dias",
  },
  {
    id: "ESTE_MES",
    rotulo: "Este mês",
  },
  {
    id: "MES_ANTERIOR",
    rotulo: "Mês anterior",
  },
  {
    id: "PERSONALIZADO",
    rotulo: "Personalizado",
  },
];

export const LIMITE_DIAS_DASHBOARD = 366;

// =====================================================
// FORMATACAO DE DATA LOCAL
// =====================================================

export function formatarDataISO(data) {
  const ano = data.getFullYear();

  const mes = String(data.getMonth() + 1).padStart(2, "0");

  const dia = String(data.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

// =====================================================
// DATA ATUAL
// =====================================================

export function hojeISO() {
  return formatarDataISO(new Date());
}

// =====================================================
// SUBTRACAO DE DIAS
// =====================================================

function subtrairDias(data, quantidade) {
  const resultado = new Date(data);

  resultado.setDate(resultado.getDate() - quantidade);

  return resultado;
}

// =====================================================
// CONVERSAO SEGURA DE DATAS
// =====================================================

function converterDataISO(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return null;
  }

  const [ano, mes, dia] = valor.split("-").map(Number);

  const data = new Date(0);

  data.setFullYear(ano, mes - 1, dia);
  data.setHours(12, 0, 0, 0);

  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  ) {
    return null;
  }

  return data;
}

// =====================================================
// CALCULO DOS PERIODOS
// =====================================================

export function calcularPeriodo(periodo = "HOJE", personalizado = {}) {
  const hoje = new Date();

  hoje.setHours(12, 0, 0, 0);

  let inicio = new Date(hoje);
  let fim = new Date(hoje);

  switch (periodo) {
    case "HOJE":
      break;

    case "ONTEM":
      inicio = subtrairDias(hoje, 1);
      fim = subtrairDias(hoje, 1);
      break;

    case "ULTIMOS_7_DIAS":
      inicio = subtrairDias(hoje, 6);
      break;

    case "ULTIMOS_30_DIAS":
      inicio = subtrairDias(hoje, 29);
      break;

    case "ESTE_MES":
      inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      break;

    case "MES_ANTERIOR":
      inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);

      fim = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
      break;

    case "PERSONALIZADO":
      return {
        dataInicial: personalizado.dataInicial || "",

        dataFinal: personalizado.dataFinal || "",
      };

    default:
      break;
  }

  return {
    dataInicial: formatarDataISO(inicio),
    dataFinal: formatarDataISO(fim),
  };
}

// =====================================================
// QUANTIDADE DE DIAS DO PERIODO
// =====================================================

export function quantidadeDiasPeriodo(dataInicial, dataFinal) {
  const inicio = converterDataISO(dataInicial);
  const fim = converterDataISO(dataFinal);

  if (!inicio || !fim) {
    return 0;
  }

  if (inicio > fim) {
    return 0;
  }

  const inicioUTC = new Date(0);
  const fimUTC = new Date(0);

  inicioUTC.setUTCFullYear(
    inicio.getFullYear(),
    inicio.getMonth(),
    inicio.getDate(),
  );

  fimUTC.setUTCFullYear(fim.getFullYear(), fim.getMonth(), fim.getDate());

  const milissegundosPorDia = 24 * 60 * 60 * 1000;

  return (
    Math.round((fimUTC.getTime() - inicioUTC.getTime()) / milissegundosPorDia) +
    1
  );
}

// =====================================================
// VALIDACAO DO PERIODO
// =====================================================

export function validarPeriodo(dataInicial, dataFinal) {
  if (!dataInicial || !dataFinal) {
    return {
      valido: false,
      mensagem: "Informe a data inicial e a data final.",
    };
  }

  const inicio = converterDataISO(dataInicial);
  const fim = converterDataISO(dataFinal);

  if (!inicio || !fim) {
    return {
      valido: false,
      mensagem: "Informe datas válidas.",
    };
  }

  if (dataInicial > dataFinal) {
    return {
      valido: false,
      mensagem: "A data inicial não pode ser posterior à data final.",
    };
  }

  if (dataFinal > hojeISO()) {
    return {
      valido: false,
      mensagem: "Não é permitido consultar datas futuras.",
    };
  }

  const dias = quantidadeDiasPeriodo(dataInicial, dataFinal);

  if (dias > LIMITE_DIAS_DASHBOARD) {
    return {
      valido: false,
      mensagem: `O período máximo de consulta é de ${LIMITE_DIAS_DASHBOARD} dias.`,
    };
  }

  return {
    valido: true,
    mensagem: "",
    quantidadeDias: dias,
  };
}

// =====================================================
// FORMATACAO DE DATA BRASILEIRA
// =====================================================

export function formatarDataPeriodo(valor) {
  const data = converterDataISO(valor);

  if (!data) {
    return "—";
  }

  return data.toLocaleDateString("pt-BR");
}

// =====================================================
// ROTULO DO FILTRO
// =====================================================

export function obterRotuloPeriodo(periodo) {
  return (
    PERIODOS_DASHBOARD.find((item) => item.id === periodo)?.rotulo || "Hoje"
  );
}

// =====================================================
// DESCRICAO DO INTERVALO
// =====================================================

export function descreverPeriodo(dataInicial, dataFinal) {
  if (
    !converterDataISO(dataInicial) ||
    !converterDataISO(dataFinal) ||
    dataInicial > dataFinal
  ) {
    return "Período não informado ou inválido";
  }

  if (dataInicial === dataFinal) {
    return formatarDataPeriodo(dataInicial);
  }

  return (
    `${formatarDataPeriodo(dataInicial)} até ` +
    `${formatarDataPeriodo(dataFinal)}`
  );
}
