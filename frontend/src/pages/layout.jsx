import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import api, {
  usuarioLogado,
  limparLogin,
  empresaLogada,
} from "../services/api";
import "../styles/app.css";

function dinheiro(v) {
  return (
    "R$ " +
    Number(v || 0)
      .toFixed(2)
      .replace(".", ",")
  );
}

const TITULOS = {
  "/pdv": { titulo: "PDV", sub: "Selecione os produtos e finalize seu pedido" },
  "/mesas": { titulo: "Mesas", sub: "Ocupação e comandas em aberto" },
  "/caixa": { titulo: "Caixa", sub: "Turno, sangria, suprimento e fechamento" },
  "/produtos": { titulo: "Produtos", sub: "Cadastro, preços e estoque" },
  "/categorias": { titulo: "Categorias", sub: "Grupos e tamanhos do cardápio" },
  "/empresa": { titulo: "Empresa", sub: "Dados da sua pizzaria" },
  "/relatorios": { titulo: "Relatórios", sub: "Vendas e movimentos do caixa" },
  "/impressora": {
    titulo: "Impressora",
    sub: "Configuração da impressora térmica",
  },
};

export default function Layout() {
  const usuario = usuarioLogado();
  const navegar = useNavigate();
  const local = useLocation();

  const [nomeEmpresa, setNomeEmpresa] = useState(
    () => empresaLogada().nome || "Sistema PDV",
  );
  const [resumo, setResumo] = useState(null);
  const [caixaAberto, setCaixaAberto] = useState(false);
  const [agora, setAgora] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (nomeEmpresa && nomeEmpresa !== "Sistema PDV") return;
    async function buscar() {
      try {
        const r = await api.get("/empresas/atual");
        if (r.data && r.data.nome) setNomeEmpresa(r.data.nome);
      } catch {
        // mantem o texto padrao
      }
    }
    buscar();
  }, [nomeEmpresa]);

  useEffect(() => {
    async function carregar() {
      try {
        const [d, t] = await Promise.all([
          api.get("/resumo/dia"),
          api.get("/caixa/turno"),
        ]);
        setResumo(d.data);
        setCaixaAberto(t.data && t.data.turnoAberto === true);
      } catch {
        // o rodape e informativo: se falhar, nao quebra a tela
      }
    }
    carregar();
    const t = setInterval(carregar, 60000);
    return () => clearInterval(t);
  }, [local.pathname]);

  function sair() {
    limparLogin();
    navegar("/login");
  }

  const secoes = [
    {
      titulo: "Operação",
      itens: [
        { para: "/pdv", rotulo: "PDV", icone: "🛒" },
        { para: "/mesas", rotulo: "Mesas", icone: "🍽️" },
        { para: "/caixa", rotulo: "Caixa", icone: "💰" },
      ],
    },
    {
      titulo: "Cadastros",
      itens: [
        { para: "/produtos", rotulo: "Produtos", icone: "📦" },
        { para: "/categorias", rotulo: "Categorias", icone: "🏷️" },
        { para: "/empresa", rotulo: "Empresa", icone: "🏪" },
      ],
    },
    {
      titulo: "Gestão",
      itens: [
        { para: "/relatorios", rotulo: "Relatórios", icone: "📊" },
        { para: "/impressora", rotulo: "Impressora", icone: "🖨️" },
      ],
    },
  ];

  const hoje = agora.toLocaleDateString("pt-BR");
  const hora = agora.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const info = TITULOS[local.pathname] || { titulo: "PDV", sub: "" };

  return (
    <div className="app-shell">
      <aside className="app-lateral">
        <div className="app-lateral-marca">
          <span className="app-lateral-logo">🍕</span>
          <span className="app-lateral-assinatura">
            <strong>{nomeEmpresa}</strong>
            <small>SISTEMA PDV</small>
          </span>
        </div>

        <nav className="app-lateral-menu">
          {secoes.map((s) => (
            <div key={s.titulo}>
              <p className="app-secao">{s.titulo}</p>
              {s.itens.map((i) => (
                <NavLink
                  key={i.para}
                  to={i.para}
                  className={({ isActive }) =>
                    "app-lateral-item" + (isActive ? " ativo" : "")
                  }
                >
                  <span className="app-lateral-icone">{i.icone}</span>
                  <span className="app-lateral-texto">{i.rotulo}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="app-lateral-pe">
          <div className="app-usuario-caixa">
            <span className="app-usuario-inicial">
              {(usuario.email || "U").charAt(0).toUpperCase()}
            </span>
            <span className="app-usuario-dados">
              <strong>{usuario.email || "usuário"}</strong>
              <small>No sistema</small>
            </span>
          </div>
          <button className="botao botao-claro botao-largo" onClick={sair}>
            ⇦ Sair
          </button>
        </div>
      </aside>

      <main className="app-conteudo">
        <header className="app-topo">
          <div className="app-topo-titulo">
            <span className="app-nome-empresa">
              {nomeEmpresa} — {info.titulo}
            </span>
            <small>{info.sub}</small>
          </div>

          <div className="app-topo-lado">
            <div className="app-data">
              <span>{hoje}</span>
              <small>{hora}</small>
            </div>
            <span className={"app-selo " + (caixaAberto ? "on" : "off")}>
              <i />
              {caixaAberto ? "Caixa aberto" : "Caixa fechado"}
            </span>
          </div>
        </header>

        <Outlet />

        <footer className="app-rodape">
          <span className={"app-rodape-caixa " + (caixaAberto ? "on" : "off")}>
            <i />
            {caixaAberto ? "Caixa 01 aberto" : "Caixa 01 fechado"}
          </span>
          <span className="app-rodape-operador">
            👤 Operador: {usuario.email || "—"}
          </span>
          <span className="app-rodape-vendas">
            📊 Vendas do dia:{" "}
            <strong>{dinheiro(resumo ? resumo.totalVendido : 0)}</strong>
          </span>
        </footer>
      </main>
    </div>
  );
}
