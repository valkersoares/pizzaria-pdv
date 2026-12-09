import { useEffect, useRef, useState } from "react";
import {
  Printer,
  Save,
  RefreshCw,
  Monitor,
  Network,
  FileText,
  CheckCircle2,
  AlertCircle,
  Settings2,
  Eye,
  Ruler,
} from "lucide-react";

import api, { mensagemErro } from "../services/api";
import "../styles/impressora.css";

const CONFIG_INICIAL = {
  modo: "ARQUIVO",
  nome: "",
  ip: "",
  porta: 9100,
  larguraBobina: 80,
};

const MODOS = [
  {
    id: "USB",
    titulo: "Impressora local",
    descricao: "Impressora instalada no servidor",
    icone: Printer,
  },
  {
    id: "REDE",
    titulo: "Impressora de rede",
    descricao: "Comunicação por endereço IP",
    icone: Network,
  },
  {
    id: "ARQUIVO",
    titulo: "Modo arquivo",
    descricao: "Desenvolvimento e testes",
    icone: FileText,
  },
];

function normalizarConfig(dados = {}) {
  return {
    modo: String(dados.modo || "ARQUIVO").toUpperCase(),
    nome: dados.nome || "",
    ip: dados.ip || "",
    porta: dados.porta ?? 9100,
    larguraBobina: Number(dados.larguraBobina) === 58 ? 58 : 80,
  };
}

export default function Impressora() {
  const [config, setConfig] = useState(CONFIG_INICIAL);
  const [configSalva, setConfigSalva] = useState(null);

  const [disponiveis, setDisponiveis] = useState([]);
  const [impressoraPadrao, setImpressoraPadrao] = useState("");

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [alerta, setAlerta] = useState("");

  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [atualizando, setAtualizando] = useState(false);

  const [visualizando, setVisualizando] = useState(false);
  const [ultimoTeste, setUltimoTeste] = useState(null);

  function selecionarImpressora(nome) {
    if (bloqueio.current || !configSalva) return;

    limparMensagens();

    setConfig((anterior) => ({
      ...anterior,
      modo: "USB",
      nome,
    }));
  }

  const bloqueio = useRef(false);

  const alterado =
    configSalva !== null &&
    JSON.stringify(config) !== JSON.stringify(configSalva);

  useEffect(() => {
    carregarTudo();
  }, []);

  function limparMensagens() {
    setErro("");
    setAviso("");
    setAlerta("");
  }

  function atualizarCampo(campo, valor) {
    setConfig((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  }

  function aplicarImpressoras(dados) {
    setDisponiveis(Array.isArray(dados.impressoras) ? dados.impressoras : []);

    setImpressoraPadrao(dados.impressoraPadrao || "");

    if (dados.erro) {
      setAlerta(dados.erro);
    }
  }

  async function carregarTudo() {
    setCarregando(true);
    limparMensagens();

    try {
      const [c, d] = await Promise.allSettled([
        api.get("/impressora/config"),
        api.get("/impressora/disponiveis"),
      ]);

      if (c.status === "fulfilled") {
        const atual = normalizarConfig(c.value.data);

        setConfig(atual);
        setConfigSalva(atual);
      } else {
        setErro(mensagemErro(c.reason));
      }

      if (d.status === "fulfilled") {
        aplicarImpressoras(d.value.data);
      } else {
        setAlerta("Não foi possível consultar as impressoras instaladas.");
      }
    } finally {
      setCarregando(false);
    }
  }

  async function recarregar() {
    if (atualizando || ocupado) return;

    limparMensagens();
    setAtualizando(true);

    try {
      const resposta = await api.get("/impressora/disponiveis");

      aplicarImpressoras(resposta.data);

      if (!resposta.data.erro) {
        setAviso("Lista de impressoras atualizada.");
      }
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setAtualizando(false);
    }
  }

  function validar() {
    if (config.modo === "USB" && !config.nome.trim()) {
      return "Selecione uma impressora.";
    }

    if (config.modo === "REDE") {
      const partes = config.ip.trim().split(".");

      const ipValido =
        partes.length === 4 &&
        partes.every(
          (parte) =>
            /^\d{1,3}$/.test(parte) &&
            Number(parte) >= 0 &&
            Number(parte) <= 255,
        );

      if (!ipValido) {
        return "Informe um endereço IPv4 válido.";
      }
    }

    const porta = Number(config.porta);

    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
      return "Informe uma porta entre 1 e 65535.";
    }

    if (![58, 80].includes(Number(config.larguraBobina))) {
      return "Selecione uma largura de bobina válida.";
    }

    return "";
  }

  async function salvar(e) {
    e.preventDefault();

    if (bloqueio.current || !configSalva) return;

    limparMensagens();

    const problema = validar();

    if (problema) {
      setErro(problema);
      return;
    }

    bloqueio.current = true;
    setOcupado(true);

    try {
      const resposta = await api.post("/impressora/config", {
        ...config,
        ip: config.ip.trim(),
        porta: Number(config.porta),
        larguraBobina: Number(config.larguraBobina),
      });

      const atual = normalizarConfig(resposta.data);

      setConfig(atual);
      setConfigSalva(atual);
      setAviso("Configuração salva com sucesso.");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      bloqueio.current = false;
      setOcupado(false);
    }
  }

  async function testar() {
    if (bloqueio.current || !configSalva) return;

    limparMensagens();

    if (alterado) {
      setAlerta("Salve as alterações antes de realizar o teste.");
      return;
    }

    bloqueio.current = true;
    setOcupado(true);

    try {
      const resposta = await api.get("/impressora/teste");

      const resultado = String(resposta.data.resultado || "");

      setUltimoTeste({
        dataHora: new Date().toISOString(),
        modo: configSalva.modo,
        larguraBobina: configSalva.larguraBobina,
        resultado: resultado || "Resultado não confirmado.",
      });

      if (
        /falha|não foi possível|nao foi possivel|não encontrada|nao encontrada|nenhuma impressora|não informado|nao informado/i.test(
          resultado,
        )
      ) {
        setErro(resultado);
      } else if (/salvo|arquivo/i.test(resultado)) {
        setAlerta(resultado);
      } else if (/enviado/i.test(resultado)) {
        setAviso(resultado);
      } else {
        setAlerta(resultado || "Resultado da impressão não confirmado.");
      }
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      bloqueio.current = false;
      setOcupado(false);
    }
  }

  function montarTeste() {
    const largura = Number(config.larguraBobina) === 58 ? 32 : 48;

    const linha = "-".repeat(largura);

    return [
      "PIZZARIA PDV PRO",
      linha,
      "TESTE DE IMPRESSÃO",
      linha,
      `Data: ${new Date().toLocaleDateString("pt-BR")}`,
      `Hora: ${new Date().toLocaleTimeString("pt-BR")}`,
      `Bobina: ${config.larguraBobina} mm`,
      `Colunas: ${largura}`,
      linha,
      "Teste de alinhamento",
      "Produto de exemplo",
      "Quantidade: 1",
      "Valor: R$ 10,00",
      linha,
      "TOTAL: R$ 10,00",
      linha,
      "SEM VALOR FISCAL",
      "Documento de teste",
    ].join("\n");
  }

  function imprimirNavegador() {
    const janela = window.open("", "_blank", "width=520,height=720");

    if (!janela) {
      setErro("Permita a abertura de janelas no navegador para imprimir.");
      return;
    }

    const largura = Number(config.larguraBobina) === 58 ? 58 : 80;

    const documento = janela.document;

    documento.title = "Teste de impressão";

    const estilo = documento.createElement("style");

    estilo.textContent = `
      @page {
        margin: 3mm;
      }

      body {
        margin: 0;
        background: #fff;
        color: #000;
      }

      pre {
        width: ${largura - 8}mm;
        max-width: 100%;
        margin: 0 auto;
        font-family: monospace;
        font-size: ${largura === 58 ? 8 : 9}pt;
        line-height: 1.4;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
    `;

    documento.head.appendChild(estilo);

    const comprovante = documento.createElement("pre");

    comprovante.textContent = montarTeste();

    documento.body.appendChild(comprovante);

    janela.focus();

    janela.setTimeout(() => {
      janela.print();
    }, 250);
  }

  const desabilitado = carregando || ocupado || !configSalva;

  return (
    <section className="imp-pro">
      <header className="imp-pro-header">
        <div className="imp-pro-identidade">
          <Printer size={23} />

          <div>
            <h2>Central de impressão</h2>
            <p>Dispositivos e configurações operacionais</p>
          </div>
        </div>

        <div className="imp-pro-status">
          <span>Modo salvo: {configSalva?.modo || "Não verificado"}</span>

          <span>Bobina: {configSalva?.larguraBobina || "—"} mm</span>
        </div>
      </header>

      {erro && (
        <div className="imp-pro-mensagem erro" role="alert">
          <AlertCircle size={17} />
          <span>{erro}</span>
        </div>
      )}

      {aviso && (
        <div className="imp-pro-mensagem sucesso" role="status">
          <CheckCircle2 size={17} />
          <span>{aviso}</span>
        </div>
      )}

      {alerta && (
        <div className="imp-pro-mensagem alerta" role="status">
          <AlertCircle size={17} />
          <span>{alerta}</span>
        </div>
      )}

      <div className="imp-pro-grade">
        <form className="imp-pro-painel" onSubmit={salvar}>
          <div className="imp-pro-painel-titulo">
            <Settings2 size={18} />
            <h3>Configuração de impressão</h3>
          </div>

          <fieldset className="imp-pro-campos" disabled={desabilitado}>
            <legend>Modo de funcionamento</legend>

            <div className="imp-pro-modos">
              {MODOS.map((modo) => {
                const Icone = modo.icone;

                return (
                  <button
                    key={modo.id}
                    type="button"
                    aria-pressed={config.modo === modo.id}
                    className={
                      "imp-pro-modo" + (config.modo === modo.id ? " ativo" : "")
                    }
                    onClick={() => atualizarCampo("modo", modo.id)}
                  >
                    <Icone size={19} />

                    <div>
                      <strong>{modo.titulo}</strong>
                      <small>{modo.descricao}</small>
                    </div>
                  </button>
                );
              })}
            </div>

            {config.modo === "USB" && (
              <div className="imp-pro-campo">
                <label htmlFor="imp-nome">Impressora instalada</label>

                <div className="imp-pro-linha">
                  <select
                    id="imp-nome"
                    value={config.nome}
                    onChange={(e) => atualizarCampo("nome", e.target.value)}
                  >
                    <option value="">Selecione uma impressora</option>

                    {config.nome && !disponiveis.includes(config.nome) && (
                      <option value={config.nome}>
                        {config.nome} — não localizada
                      </option>
                    )}

                    {disponiveis.map((nome) => (
                      <option key={nome} value={nome}>
                        {nome}
                        {nome === impressoraPadrao ? " — Padrão" : ""}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="imp-pro-btn secundario"
                    onClick={recarregar}
                    disabled={atualizando}
                    title="Atualizar impressoras"
                    aria-label="Atualizar impressoras"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
              </div>
            )}

            {config.modo === "REDE" && (
              <div className="imp-pro-linha">
                <div className="imp-pro-campo">
                  <label htmlFor="imp-ip">Endereço IP</label>

                  <input
                    id="imp-ip"
                    value={config.ip}
                    placeholder="192.168.0.50"
                    onChange={(e) => atualizarCampo("ip", e.target.value)}
                  />
                </div>

                <div className="imp-pro-campo">
                  <label htmlFor="imp-porta">Porta TCP</label>

                  <input
                    id="imp-porta"
                    type="number"
                    min="1"
                    max="65535"
                    value={config.porta}
                    onChange={(e) => atualizarCampo("porta", e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="imp-pro-bobina">
              <div className="imp-pro-subtitulo">
                <Ruler size={17} />
                <strong>Largura da bobina</strong>
              </div>

              <div className="imp-pro-opcoes-bobina">
                {[58, 80].map((largura) => (
                  <button
                    key={largura}
                    type="button"
                    aria-pressed={config.larguraBobina === largura}
                    className={
                      "imp-pro-bobina-opcao" +
                      (config.larguraBobina === largura ? " ativo" : "")
                    }
                    onClick={() => atualizarCampo("larguraBobina", largura)}
                  >
                    <strong>{largura} mm</strong>
                    <small>{largura === 58 ? 32 : 48} colunas</small>
                  </button>
                ))}
              </div>
            </div>
          </fieldset>

          <div className="imp-pro-rodape">
            <span className="imp-pro-pendente">
              {alterado
                ? "Alterações não salvas"
                : configSalva
                  ? "Configuração sincronizada"
                  : "Configuração não carregada"}
            </span>

            <button
              type="button"
              className="imp-pro-btn secundario"
              disabled={desabilitado || !alterado}
              onClick={() => setConfig({ ...configSalva })}
            >
              Restaurar
            </button>

            <button
              type="submit"
              className="imp-pro-btn primario"
              disabled={desabilitado || !alterado}
            >
              <Save size={16} />
              Salvar configuração
            </button>
          </div>
          <section className="imp-pro-resumo">
            <div className="imp-pro-painel-titulo">
              <CheckCircle2 size={18} />
              <h3>Configuração operacional</h3>
            </div>

            <div className="imp-pro-resumo-grade">
              <div className="imp-pro-resumo-item">
                <span>Modo de impressão</span>
                <strong>{configSalva?.modo || "Não verificado"}</strong>
              </div>

              <div className="imp-pro-resumo-item">
                <span>Largura da bobina</span>
                <strong>
                  {configSalva ? `${configSalva.larguraBobina} mm` : "—"}
                </strong>
              </div>

              <div className="imp-pro-resumo-item">
                <span>Capacidade de caracteres</span>
                <strong>
                  {configSalva
                    ? configSalva.larguraBobina === 58
                      ? "32 colunas"
                      : "48 colunas"
                    : "—"}
                </strong>
              </div>

              <div className="imp-pro-resumo-item">
                <span>Destino da impressão</span>
                <strong>
                  {!configSalva
                    ? "Não verificado"
                    : configSalva.modo === "USB"
                      ? configSalva.nome || "Não configurado"
                      : configSalva.modo === "REDE"
                        ? `${configSalva.ip}:${configSalva.porta}`
                        : "Arquivo local"}
                </strong>
              </div>
            </div>

            <div className="imp-pro-resumo-info">
              <AlertCircle size={15} />
              <span>
                {alterado
                  ? "Existem alterações aguardando salvamento."
                  : "Os dados acima representam a configuração salva."}
              </span>
            </div>
          </section>
        </form>

        <aside className="imp-pro-lateral">
          <section className="imp-pro-painel">
            <div className="imp-pro-painel-titulo">
              <Monitor size={18} />
              <h3>Dispositivos instalados</h3>

              <button
                type="button"
                className="imp-pro-btn secundario"
                onClick={recarregar}
                disabled={atualizando || ocupado || carregando}
                title="Atualizar dispositivos"
                aria-label="Atualizar dispositivos"
              >
                <RefreshCw size={15} />
              </button>
            </div>

            <div className="imp-pro-dispositivos">
              <div className="imp-pro-contagem">
                {disponiveis.length} dispositivo(s) localizado(s)
              </div>

              {disponiveis.length === 0 ? (
                <p className="imp-pro-vazio">
                  Nenhuma impressora localizada no servidor.
                </p>
              ) : (
                disponiveis.map((nome) => (
                  <div
                    key={nome}
                    className={
                      "imp-pro-dispositivo" +
                      (config.modo === "USB" && config.nome === nome
                        ? " selecionado"
                        : "")
                    }
                  >
                    <button
                      type="button"
                      className="imp-pro-selecionar-dispositivo"
                      disabled={desabilitado}
                      aria-label={`Selecionar impressora ${nome}`}
                      aria-pressed={
                        config.modo === "USB" && config.nome === nome
                      }
                      onClick={() => selecionarImpressora(nome)}
                    >
                      Selecionar
                    </button>
                    <Printer size={18} />

                    <div>
                      <strong>{nome}</strong>

                      {nome === impressoraPadrao && (
                        <small>Impressora padrão</small>
                      )}
                    </div>

                    {configSalva?.modo === "USB" &&
                      nome === configSalva.nome && (
                        <span className="imp-pro-selo">Configurada</span>
                      )}
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="imp-pro-painel">
            <div className="imp-pro-painel-titulo">
              <Printer size={18} />
              <h3>Testes de impressão</h3>
            </div>

            <div className="imp-pro-testes">
              <button
                type="button"
                className="imp-pro-btn secundario"
                onClick={() => setVisualizando(true)}
                disabled={carregando}
              >
                <Eye size={17} />
                Visualizar modelo de teste
              </button>

              <button
                type="button"
                className="imp-pro-btn primario"
                onClick={imprimirNavegador}
                disabled={carregando}
              >
                <Monitor size={17} />
                Imprimir pelo navegador
              </button>

              <button
                type="button"
                className="imp-pro-btn verde"
                onClick={testar}
                disabled={desabilitado || alterado}
              >
                <Printer size={17} />
                Testar modo configurado
              </button>

              <p>
                O teste direto utiliza a configuração salva. O envio não
                confirma a saída física do papel.
              </p>
              <div className="imp-pro-ultimo-teste">
                <div className="imp-pro-ultimo-teste-titulo">
                  <Printer size={15} />
                  <strong>Último teste de impressão</strong>
                </div>

                {ultimoTeste ? (
                  <>
                    <div className="imp-pro-ultimo-teste-dados">
                      <div>
                        <span>Data e horário</span>
                        <strong>
                          {new Date(ultimoTeste.dataHora).toLocaleString(
                            "pt-BR",
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>Modo utilizado</span>
                        <strong>{ultimoTeste.modo}</strong>
                      </div>

                      <div>
                        <span>Bobina</span>
                        <strong>{ultimoTeste.larguraBobina} mm</strong>
                      </div>
                    </div>

                    <div className="imp-pro-ultimo-teste-resultado">
                      <span>Retorno do sistema</span>
                      <strong>{ultimoTeste.resultado}</strong>
                    </div>
                  </>
                ) : (
                  <div className="imp-pro-ultimo-teste-vazio">
                    Nenhum retorno de teste registrado nesta sessão da tela.
                  </div>
                )}
              </div>
            </div>
          </section>
        </aside>
      </div>

      {visualizando && (
        <div className="imp-pro-modal-fundo">
          <section
            className="imp-pro-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="imp-modal-titulo"
          >
            <header className="imp-pro-modal-header">
              <h3 id="imp-modal-titulo">Visualização do teste</h3>

              <span>{config.larguraBobina} mm</span>
            </header>

            <div className="imp-pro-modal-corpo">
              <pre className="imp-pro-cupom">{montarTeste()}</pre>
            </div>

            <footer className="imp-pro-modal-rodape">
              <button
                type="button"
                className="imp-pro-btn secundario"
                onClick={() => setVisualizando(false)}
              >
                Fechar
              </button>

              <button
                type="button"
                className="imp-pro-btn primario"
                onClick={imprimirNavegador}
              >
                <Printer size={16} />
                Imprimir / PDF
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
