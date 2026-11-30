import {
  UtensilsCrossed,
  Armchair,
  CircleCheck,
  Users,
  Clock3,
  ArrowRight,
} from "lucide-react";

import { Link } from "react-router-dom";

import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

function numero(valor) {
  const resultado = Number(valor ?? 0);

  return Number.isFinite(resultado) ? Math.max(0, resultado) : 0;
}

export default function OcupacaoMesas({ dados = {}, carregando = false }) {
  const total = numero(dados?.total);
  const livres = numero(dados?.livres);
  const ocupadas = numero(dados?.ocupadas);
  const outras = numero(dados?.outras);

  const percentual = Math.min(100, numero(dados?.percentualOcupacao));

  const registros = [
    {
      nome: "Livres",
      valor: livres,
      cor: "#22c55e",
    },
    {
      nome: "Ocupadas",
      valor: ocupadas,
      cor: "#ef4444",
    },
    {
      nome: "Outros status",
      valor: outras,
      cor: "#f59e0b",
    },
  ].filter((item) => item.valor > 0);

  const indicadores = [
    {
      titulo: "Total de mesas",
      valor: total,
      icone: Armchair,
      cor: "#3b82f6",
    },
    {
      titulo: "Mesas livres",
      valor: livres,
      icone: CircleCheck,
      cor: "#22c55e",
    },
    {
      titulo: "Mesas ocupadas",
      valor: ocupadas,
      icone: Users,
      cor: "#ef4444",
    },
    {
      titulo: "Outros status",
      valor: outras,
      icone: Clock3,
      cor: "#f59e0b",
    },
  ];

  let situacao = "Disponibilidade alta";
  let classeSituacao = "verde";

  if (total === 0) {
    situacao = "Nenhuma mesa cadastrada";
    classeSituacao = "neutra";
  } else if (percentual >= 100) {
    situacao = "Salão totalmente ocupado";
    classeSituacao = "vermelho";
  } else if (livres === 0) {
    situacao = "Sem mesas livres";
    classeSituacao = "vermelho";
  } else if (percentual >= 80) {
    situacao = "Ocupação elevada";
    classeSituacao = "vermelho";
  } else if (percentual >= 50) {
    situacao = "Ocupação moderada";
    classeSituacao = "amarelo";
  } else if (livres / total < 0.5) {
    situacao = "Disponibilidade limitada";
    classeSituacao = "amarelo";
  }

  return (
    <section className="dashboard-painel dashboard-ocupacao">
      {/* CABECALHO */}

      <div className="dashboard-painel-topo">
        <div className="dashboard-painel-identificacao">
          <div className="dashboard-painel-icone laranja">
            <UtensilsCrossed size={22} />
          </div>

          <div>
            <h2>Ocupação do salão</h2>

            <p>Disponibilidade e utilização das mesas</p>
          </div>
        </div>

        <span className="dashboard-periodo">Situação atual</span>
      </div>

      {/* CARREGAMENTO */}

      {carregando ? (
        <div className="dashboard-skeleton dashboard-skeleton-grafico" />
      ) : (
        <>
          {/* INDICADORES */}

          <div className="dashboard-mesas-indicadores">
            {indicadores.map((item) => {
              const Icone = item.icone;

              return (
                <div className="dashboard-mesa-indicador" key={item.titulo}>
                  <div
                    className="dashboard-mesa-icone"
                    style={{
                      color: item.cor,
                      backgroundColor: `${item.cor}20`,
                    }}
                  >
                    <Icone size={22} />
                  </div>

                  <div className="dashboard-mesa-dados">
                    <span>{item.titulo}</span>

                    <strong>{item.valor.toLocaleString("pt-BR")}</strong>
                  </div>
                </div>
              );
            })}
          </div>

          {/* GRAFICO DE OCUPACAO */}

          {total > 0 && registros.length > 0 ? (
            <div
              className="dashboard-grafico-ocupacao"
              style={{
                width: "100%",
                height: 240,
                minWidth: 0,
                position: "relative",
              }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={registros}
                    dataKey="valor"
                    nameKey="nome"
                    cx="50%"
                    cy="50%"
                    innerRadius="68%"
                    outerRadius="90%"
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={registros.length > 1 ? 4 : 0}
                    stroke="none"
                    animationDuration={800}
                  >
                    {registros.map((item) => (
                      <Cell key={item.nome} fill={item.cor} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              <div
                className="dashboard-ocupacao-centro"
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
              >
                <strong>
                  {percentual.toLocaleString("pt-BR", {
                    maximumFractionDigits: 1,
                  })}
                  %
                </strong>

                <span>Ocupação</span>
              </div>
            </div>
          ) : (
            <div className="dashboard-estado-vazio">
              <Armchair size={36} />

              <strong>
                {total === 0
                  ? "Nenhuma mesa cadastrada"
                  : "Ocupação indisponível"}
              </strong>

              <p>Consulte o módulo de mesas.</p>
            </div>
          )}

          {/* LEGENDA */}

          <div className="dashboard-ocupacao-legenda">
            <span>
              <i style={{ backgroundColor: "#22c55e" }} />
              Livres
            </span>

            <span>
              <i style={{ backgroundColor: "#ef4444" }} />
              Ocupadas
            </span>

            <span>
              <i style={{ backgroundColor: "#f59e0b" }} />
              Outros status
            </span>
          </div>

          {/* SITUACAO OPERACIONAL */}

          <div className="dashboard-ocupacao-situacao">
            <span>Situação operacional</span>

            <strong className={`dashboard-situacao ${classeSituacao}`}>
              {situacao}
            </strong>
          </div>

          {/* ACESSO RAPIDO */}

          <Link to="/mesas" className="dashboard-link-operacional">
            <UtensilsCrossed size={18} />

            <span>Gerenciar mesas</span>

            <ArrowRight size={18} />
          </Link>
        </>
      )}
    </section>
  );
}
