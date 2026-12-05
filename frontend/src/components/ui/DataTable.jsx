import { useId } from "react";

import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  LoaderCircle,
  Inbox,
  AlertCircle,
} from "lucide-react";

// ==================================================
// PIZZARIA PDV PRO
// COMPONENTE COMPARTILHADO - DATA TABLE
// ETAPA 14.05.4.1
// ==================================================

const DENSIDADES = ["compacta", "normal", "confortavel"];

const ALINHAMENTOS = ["esquerda", "centro", "direita"];

// ==================================================
// NORMALIZACAO DE CONFIGURACOES
// ==================================================

function normalizarAlinhamento(alinhamento) {
  return ALINHAMENTOS.includes(alinhamento) ? alinhamento : "esquerda";
}

function normalizarDensidade(densidade) {
  return DENSIDADES.includes(densidade) ? densidade : "normal";
}

// ==================================================
// IDENTIFICACAO DOS REGISTROS
// ==================================================

function obterChaveRegistro(registro, chaveRegistro) {
  if (typeof chaveRegistro === "function") {
    return chaveRegistro(registro);
  }

  return registro?.[chaveRegistro];
}

// ==================================================
// OBTENCAO DO CONTEUDO DA CELULA
// ==================================================

function obterConteudoCelula(coluna, registro, indice) {
  const valor = registro?.[coluna.campo || coluna.chave];

  if (typeof coluna.renderizar === "function") {
    return coluna.renderizar(valor, registro, indice);
  }

  if (valor === null || valor === undefined || valor === "") {
    return "—";
  }

  if (typeof valor === "boolean") {
    return valor ? "Sim" : "Não";
  }

  if (typeof valor === "object") {
    return "—";
  }

  return valor;
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function DataTable({
  colunas = [],
  dados = [],
  chaveRegistro = "id",

  carregando = false,
  erro = "",

  textoCarregando = "Carregando registros...",
  textoVazio = "Nenhum registro encontrado.",

  titulo = "Listagem de registros",

  densidade = "compacta",
  cabecalhoFixo = true,
  destacarLinha = true,

  alturaMaxima,
  larguraMinima,

  ordenacao,
  aoOrdenar,

  rodape,
  className = "",
}) {
  const idTabela = useId();

  // ==================================================
  // NORMALIZACAO DOS DADOS
  // ==================================================

  const registros = Array.isArray(dados) ? dados : [];

  const colunasValidas = Array.isArray(colunas)
    ? colunas.filter(
        (coluna) =>
          coluna && coluna.chave !== null && coluna.chave !== undefined,
      )
    : [];

  const densidadeValida = normalizarDensidade(densidade);

  const quantidadeColunas = Math.max(colunasValidas.length, 1);

  const possuiRegistros = registros.length > 0;

  // ==================================================
  // CLASSES DO COMPONENTE
  // ==================================================

  const classes = [
    "ui-data-table",
    `ui-data-table-${densidadeValida}`,

    cabecalhoFixo ? "ui-data-table-cabecalho-fixo" : "",

    destacarLinha ? "ui-data-table-destacar-linha" : "",

    carregando ? "ui-data-table-carregando" : "",

    className,
  ]
    .filter(Boolean)
    .join(" ");

  // ==================================================
  // CONTROLE DE ORDENACAO
  // ==================================================

  function solicitarOrdenacao(coluna) {
    if (carregando || !coluna.ordenavel || typeof aoOrdenar !== "function") {
      return;
    }

    const mesmaColuna = ordenacao?.campo === coluna.chave;

    const direcao =
      mesmaColuna && ordenacao?.direcao === "asc" ? "desc" : "asc";

    aoOrdenar({
      campo: coluna.chave,
      direcao,
    });
  }

  function obterEstadoOrdenacao(coluna) {
    if (!coluna.ordenavel || typeof aoOrdenar !== "function") {
      return undefined;
    }

    if (ordenacao?.campo !== coluna.chave) {
      return "none";
    }

    if (ordenacao?.direcao === "asc") {
      return "ascending";
    }

    if (ordenacao?.direcao === "desc") {
      return "descending";
    }

    return "none";
  }

  function obterIconeOrdenacao(coluna) {
    if (ordenacao?.campo !== coluna.chave) {
      return ArrowUpDown;
    }

    if (ordenacao?.direcao === "asc") {
      return ArrowUp;
    }

    if (ordenacao?.direcao === "desc") {
      return ArrowDown;
    }

    return ArrowUpDown;
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <div className={classes}>
      {/* ATUALIZACAO COM REGISTROS EXISTENTES */}

      {carregando && possuiRegistros && (
        <div className="ui-data-table-atualizando" role="status">
          <LoaderCircle
            size={14}
            className="ui-data-table-spinner"
            aria-hidden="true"
          />

          <span>{textoCarregando}</span>
        </div>
      )}

      {/* ERRO COM REGISTROS EXISTENTES */}

      {!carregando && erro && possuiRegistros && (
        <div className="ui-data-table-aviso-erro" role="alert">
          <AlertCircle size={16} aria-hidden="true" />

          <span>{erro}</span>
        </div>
      )}

      {/* AREA DE ROLAGEM */}

      <div
        className="ui-data-table-rolagem"
        style={{
          maxHeight: alturaMaxima,
        }}
        role="region"
        aria-label={titulo}
        aria-busy={carregando}
        tabIndex={0}
      >
        <table
          id={idTabela}
          className="ui-data-table-tabela"
          aria-label={titulo}
          style={{
            minWidth: larguraMinima,
          }}
        >
          {/* CONFIGURACAO DAS COLUNAS */}

          <colgroup>
            {colunasValidas.map((coluna) => (
              <col
                key={coluna.chave}
                style={{
                  width: coluna.largura,
                }}
              />
            ))}
          </colgroup>

          {/* CABECALHO */}

          <thead>
            <tr>
              {colunasValidas.map((coluna) => {
                const alinhamento = normalizarAlinhamento(coluna.alinhamento);

                const podeOrdenar =
                  coluna.ordenavel && typeof aoOrdenar === "function";

                const IconeOrdenacao = obterIconeOrdenacao(coluna);

                const classesCabecalho = [
                  "ui-data-table-th",
                  `ui-data-table-${alinhamento}`,
                  coluna.classNameCabecalho,
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <th
                    key={coluna.chave}
                    scope="col"
                    className={classesCabecalho}
                    aria-sort={obterEstadoOrdenacao(coluna)}
                  >
                    {podeOrdenar ? (
                      <button
                        type="button"
                        className="ui-data-table-ordenar"
                        onClick={() => solicitarOrdenacao(coluna)}
                        disabled={carregando}
                      >
                        <span>{coluna.titulo}</span>

                        <IconeOrdenacao size={14} aria-hidden="true" />
                      </button>
                    ) : (
                      coluna.titulo
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* CORPO DA TABELA */}

          <tbody>
            {/* CARREGAMENTO INICIAL */}

            {carregando && !possuiRegistros && (
              <tr>
                <td colSpan={quantidadeColunas}>
                  <div className="ui-data-table-estado" role="status">
                    <LoaderCircle
                      size={26}
                      className="ui-data-table-spinner"
                      aria-hidden="true"
                    />

                    <span>{textoCarregando}</span>
                  </div>
                </td>
              </tr>
            )}

            {/* ERRO DE CONSULTA */}

            {!carregando && erro && !possuiRegistros && (
              <tr>
                <td colSpan={quantidadeColunas}>
                  <div
                    className="
                        ui-data-table-estado
                        ui-data-table-estado-erro
                      "
                    role="alert"
                  >
                    <AlertCircle size={26} aria-hidden="true" />

                    <span>{erro}</span>
                  </div>
                </td>
              </tr>
            )}

            {/* LISTAGEM VAZIA */}

            {!carregando && !erro && !possuiRegistros && (
              <tr>
                <td colSpan={quantidadeColunas}>
                  <div className="ui-data-table-estado">
                    <Inbox size={28} aria-hidden="true" />

                    <span>{textoVazio}</span>
                  </div>
                </td>
              </tr>
            )}

            {/* REGISTROS */}

            {registros.map((registro, indice) => {
              const chave = obterChaveRegistro(registro, chaveRegistro);

              return (
                <tr
                  key={chave ?? `registro-${indice}`}
                  className="ui-data-table-linha"
                >
                  {colunasValidas.map((coluna) => {
                    const alinhamento = normalizarAlinhamento(
                      coluna.alinhamento,
                    );

                    const classesCelula = [
                      "ui-data-table-td",

                      `ui-data-table-${alinhamento}`,

                      coluna.semQuebra ? "ui-data-table-sem-quebra" : "",

                      coluna.className,
                    ]
                      .filter(Boolean)
                      .join(" ");

                    return (
                      <td key={coluna.chave} className={classesCelula}>
                        {obterConteudoCelula(coluna, registro, indice)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* RODAPE DA TABELA */}

      {rodape != null && <div className="ui-data-table-rodape">{rodape}</div>}
    </div>
  );
}

// ==================================================
// FIM - COMPONENTE DATA TABLE
// ==================================================
