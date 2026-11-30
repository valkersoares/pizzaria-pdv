import { Trophy, Package, Medal, TrendingUp } from "lucide-react";

import { dinheiro } from "../../utils/formatadores";

// =====================================================
// PIZZARIA PDV PRO - RANKING DE PRODUTOS
// =====================================================

const LIMITE_RANKING = 10;

// =====================================================
// NORMALIZACAO NUMERICA
// =====================================================

function numeroSeguro(valor) {
  const numero = Number(valor ?? 0);

  return Number.isFinite(numero) ? numero : 0;
}

// =====================================================
// CORES DAS POSICOES
// =====================================================

function obterCor(posicao) {
  switch (posicao) {
    case 0:
      return "#fbbf24";

    case 1:
      return "#94a3b8";

    case 2:
      return "#cd7f32";

    default:
      return "#3b82f6";
  }
}

// =====================================================
// IDENTIFICACAO DO PRODUTO
// =====================================================

function obterNomeProduto(produto) {
  const nome = String(produto.produtoNome || "").trim();

  if (nome) {
    return nome;
  }

  return produto.produtoId != null
    ? `Produto ${produto.produtoId}`
    : "Produto não identificado";
}

// =====================================================
// FORMATACAO DE QUANTIDADES
// =====================================================

function formatarQuantidade(valor) {
  return numeroSeguro(valor).toLocaleString("pt-BR", {
    maximumFractionDigits: 2,
  });
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

export default function RankingProdutos({
  dados = [],
  carregando = false,
  periodo = "Hoje",
}) {
  // ===================================================
  // NORMALIZACAO E CLASSIFICACAO
  // ===================================================

  const produtos = Array.isArray(dados)
    ? dados

        .filter((produto) => produto && typeof produto === "object")

        .map((produto) => ({
          ...produto,

          produtoNome: obterNomeProduto(produto),

          quantidadeVendida: numeroSeguro(produto.quantidadeVendida),

          valorTotal: numeroSeguro(produto.valorTotal),
        }))

        .filter((produto) => produto.quantidadeVendida > 0)

        .sort((a, b) => {
          // PRIMEIRO CRITERIO: QUANTIDADE VENDIDA

          const diferencaQuantidade = b.quantidadeVendida - a.quantidadeVendida;

          if (diferencaQuantidade !== 0) {
            return diferencaQuantidade;
          }

          // SEGUNDO CRITERIO: VALOR COMERCIALIZADO

          const diferencaValor = b.valorTotal - a.valorTotal;

          if (diferencaValor !== 0) {
            return diferencaValor;
          }

          // TERCEIRO CRITERIO: ORDEM ALFABETICA

          return a.produtoNome.localeCompare(b.produtoNome, "pt-BR");
        })

        .slice(0, LIMITE_RANKING)
    : [];

  // ===================================================
  // INDICADORES DO RANKING
  // ===================================================

  const maiorQuantidade = produtos[0]?.quantidadeVendida || 1;

  const quantidadeTotal = produtos.reduce(
    (soma, produto) => soma + produto.quantidadeVendida,

    0,
  );

  const valorTotal = produtos.reduce(
    (soma, produto) => soma + produto.valorTotal,

    0,
  );

  const lider = produtos[0];

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <section className="dashboard-painel dashboard-ranking">
      {/* CABECALHO */}

      <div className="dashboard-painel-topo">
        <div className="dashboard-painel-identificacao">
          <div className="dashboard-painel-icone amarelo">
            <Trophy size={22} />
          </div>

          <div>
            <h2>Produtos mais vendidos</h2>

            <p>Top 10 produtos por quantidade vendida</p>
          </div>
        </div>

        <span className="dashboard-periodo">{periodo}</span>
      </div>

      {/* CARREGAMENTO */}

      {carregando ? (
        <div className="dashboard-ranking-skeleton">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="dashboard-skeleton dashboard-skeleton-ranking"
            />
          ))}
        </div>
      ) : produtos.length === 0 ? (
        /* ESTADO VAZIO */

        <div className="dashboard-estado-vazio">
          <Package size={36} />

          <strong>Nenhum produto vendido</strong>

          <p>
            Não existem produtos com quantidade vendida positiva no período
            selecionado.
          </p>
        </div>
      ) : (
        <>
          {/* PRODUTO LIDER */}

          <div className="dashboard-ranking-destaque">
            <div className="dashboard-ranking-destaque-icone">
              <Trophy size={30} />
            </div>

            <div className="dashboard-ranking-destaque-dados">
              <span>CAMPEÃO DE VENDAS</span>

              <strong>{lider.produtoNome}</strong>

              <small>
                {formatarQuantidade(lider.quantidadeVendida)}{" "}
                {lider.quantidadeVendida === 1
                  ? "unidade vendida"
                  : "unidades vendidas"}
              </small>
            </div>

            <div className="dashboard-ranking-destaque-valor">
              <TrendingUp size={20} />

              <strong>{dinheiro(lider.valorTotal)}</strong>
            </div>
          </div>

          {/* LISTA DOS PRODUTOS */}

          <div className="dashboard-ranking-lista">
            {produtos.map((produto, index) => {
              const cor = obterCor(index);

              const percentual = Math.min(
                100,

                Math.max(
                  0,

                  (produto.quantidadeVendida / maiorQuantidade) * 100,
                ),
              );

              return (
                <div
                  className="dashboard-ranking-item"
                  key={produto.produtoId ?? `${produto.produtoNome}-${index}`}
                >
                  {/* POSICAO */}

                  <div
                    className="dashboard-ranking-posicao"
                    style={{
                      color: cor,
                      backgroundColor: `${cor}20`,
                    }}
                    title={`${index + 1}º lugar`}
                  >
                    {index < 3 ? (
                      <Medal size={21} />
                    ) : (
                      <strong>{index + 1}º</strong>
                    )}
                  </div>

                  {/* IDENTIFICACAO DO PRODUTO */}

                  <div className="dashboard-ranking-produto">
                    <strong>{produto.produtoNome}</strong>

                    <span>
                      {formatarQuantidade(produto.quantidadeVendida)}{" "}
                      {produto.quantidadeVendida === 1
                        ? "unidade vendida"
                        : "unidades vendidas"}
                    </span>

                    {/* BARRA COMPARATIVA */}

                    <div
                      className="dashboard-ranking-barra"
                      role="progressbar"
                      aria-label={`Quantidade vendida de ${produto.produtoNome} em relação ao líder`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(percentual)}
                      title={`${percentual.toLocaleString("pt-BR", {
                        maximumFractionDigits: 1,
                      })}% da quantidade vendida pelo líder`}
                    >
                      <div
                        style={{
                          width: `${percentual}%`,
                          backgroundColor: cor,
                        }}
                      />
                    </div>
                  </div>

                  {/* VALOR COMERCIALIZADO */}

                  <div className="dashboard-ranking-valor">
                    <strong>{dinheiro(produto.valorTotal)}</strong>

                    <small>{index + 1}º lugar</small>
                  </div>
                </div>
              );
            })}
          </div>

          {/* RESUMO DO RANKING */}

          <div className="dashboard-ranking-resumo">
            <div>
              <span>Produtos no ranking</span>

              <strong>{produtos.length}</strong>
            </div>

            <div>
              <span>Unidades no ranking</span>

              <strong>{formatarQuantidade(quantidadeTotal)}</strong>
            </div>

            <div>
              <span>Valor dos produtos no ranking</span>

              <strong>{dinheiro(valorTotal)}</strong>
            </div>
          </div>

          {/* INFORMACAO GERENCIAL */}

          <div className="dashboard-ranking-observacao">
            <span>
              Ranking classificado por quantidade vendida. Os valores
              representam os produtos listados, não o faturamento líquido da
              empresa.
            </span>
          </div>
        </>
      )}
    </section>
  );
}
