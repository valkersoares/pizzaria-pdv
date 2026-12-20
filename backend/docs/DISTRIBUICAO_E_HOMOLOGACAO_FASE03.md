# PIZZARIA PDV PRO — Distribuição, operação e homologação

Base de código: commit `1557568` (Fase 03, pacote 01). Este pacote 02 entrega infraestrutura para as etapas 03.4–03.7, não uma autorização de comercialização. Os comandos abaixo destinam-se a Windows PowerShell 5.1+; não execute na máquina de um cliente antes de validar em homologação.

## 1. Desempenho e disponibilidade

- Perfil `prod`: pool Hikari inicialmente com 12 conexões máximas, 2 ociosas mínimas, espera de conexão de 5 s e validação de 2 s; Tomcat com 80 threads máximas, 5 iniciais, 512 conexões e fila de aceite de 100. São valores iniciais, não resultados de benchmark. Dimensione pelo número de instâncias, memória e limite de conexões do PostgreSQL. Ajustes por `PDV_DB_POOL_MAX`, `PDV_DB_POOL_MIN` e `PDV_HTTP_THREADS` devem ser homologados.
- `/api/health` preserva o contrato anterior (processo HTTP). `/api/health/ready` executa `SELECT 1` com timeout JDBC de 2 s e retorna 200 `pronto` ou 503 `indisponivel`. O timeout da consulta não é garantia de limite total de rede. Respostas não incluem SQL, dados de clientes, credenciais ou detalhes da exceção. Restrinja as sondagens no proxy externo; use frequência moderada. Não significa que a impressão, a rede do cliente ou todas as operações estão saudáveis.
- Logs rotativos: arquivo padrão `logs/pdv.log`, segmentos de 10 MB, histórico de 14 dias e teto de 250 MB para arquivos arquivados (limites não equivalem a cota rígida de disco). `PDV_LOG_FILE` pode indicar outro caminho; o script de inicialização fixa o log na pasta persistente. Proteja os logs com ACL e examine antes de compartilhá-los; exceções de componentes legados podem conter dados internos. Não habilite logs SQL ou parâmetros em produção.
- Nenhuma migração nova; os índices e a V16 da etapa anterior são preservados. Não se promete ganho de desempenho sem medições. Mantenha uma única instância/worker de impressão por instalação homologada até validar coordenação e configuração em múltiplas instâncias.

## 2. Gerar a distribuição integrada (frontend e backend)

Pré-requisitos no computador de build: JDK 21, Git, Maven (ou cache Maven já utilizado), Node/npm compatíveis com o Vite do frontend, acesso aos repositórios de dependências e espaço para `node_modules`, staging, JAR e ZIP. Escolha um disco com vários GB livres. O script trabalha com **o HEAD versionado**, não com alterações locais, e não copia configurações ignoradas nem o banco. Revise o commit e o código do frontend, inclusive variáveis/URLs incorporadas, antes de empacotar. A inspeção automática não substitui a revisão de segredos.

Depois de aprovar os testes e versionar o pacote 02, abra PowerShell na raiz do repositório:

```powershell
powershell -NoProfile -File .\backend\scripts\gerar-distribuicao.ps1 -Destino 'C:\PDV-Distribuicao'
```

Ajuste o destino para um local real com espaço. Opcionalmente informe `-PastaTemporaria 'D:\TempPDV'` (pasta existente) e `-Maven 'C:\...\mvn.cmd'`. Respeite as políticas de execução da máquina; não é necessário desativá-las globalmente. O script exporta `backend` e `frontend` do mesmo commit, usa `npm ci` e `npm run build`, incorpora `dist` no JAR e roda `mvn clean package -DskipTests` em staging. Os testes com banco real devem ser executados separadamente, antes do empacotamento. Não altera os arquivos fonte locais. O ZIP final contém `pdv.jar`, SHA256, identificação do commit, scripts de operação e documentação; não inclui Java, PostgreSQL, proxy ou banco de dados. O hash detecta corrupção, não comprova autoria; para distribuição comercial, assine os artefatos e valide as dependências.

O frontend usa a mesma origem da API. Rotas conhecidas do React (`/pdv`, `/mesas`, `/login`, `/usuarios`, `/permissoes`, `/auditoria` etc.) são encaminhadas ao `index.html`, permitindo atualizar a página diretamente. Somente o shell estático é público, não as APIs de dados. Verifique se as rotas do frontend atual correspondem a essa lista. O ZIP de entrada deste pacote contém somente o backend; o frontend atualizado será obtido do HEAD local durante a geração. Serviços externos opcionais (por exemplo, IA separada, se ainda utilizada) não são incorporados.

## 3. Implantação de homologação

1. Em servidor isolado, prepare JDK 21 e PostgreSQL, aplique as migrações com conta apropriada, configure o papel restrito de runtime e a empresa/administrador conforme `SEGURANCA_POSTGRESQL.md` e `PREPARACAO_COMERCIAL_FASE03.md`. Não use o superusuário postgres no perfil prod. Não reutilize o banco de produção para ensaios.
2. Extraia a distribuição em pasta de versão. Configure, por mecanismo seguro de provisionamento, as variáveis `PDV_DB_URL`, `PDV_DB_USERNAME`, `PDV_DB_PASSWORD`; não coloque senhas em comandos, arquivos versionados, prints ou logs. Configure HTTPS de mesma origem no proxy, encaminhando para 127.0.0.1:8080, com firewall e limites de requisição. O cookie seguro requer HTTPS. O JAR não deve ser exposto diretamente à rede.
3. Mantenha `PDV_IMPRESSAO_HABILITADA=false` inicialmente. Defina pastas de dados e cupons persistentes, fora da release, com ACLs restritas. A pasta de trabalho determina também caminhos relativos legados. Não copie dados de clientes para o ZIP.
4. Na raiz da distribuição, execute em uma sessão PowerShell que já recebeu as variáveis de ambiente de forma segura:

```powershell
.\scripts\iniciar-pdv.ps1 -PastaDados 'C:\PDV-Dados-Homologacao'
```

O script valida o hash do JAR, seleciona `prod` e executa em primeiro plano. `Ctrl+C` encerra a execução; monitore o fechamento gracioso. Não é um serviço Windows. Provisionamento de serviço com conta dedicada, recuperação após falha, proxy TLS e inicialização automática no boot são tarefas de implantação que exigem conhecer o ambiente do cliente. Não são ativadas automaticamente.

Em outro PowerShell, execute na pasta da distribuição:

```powershell
.\scripts\verificar-instalacao.ps1 -Porta 8080 -PastaDados 'C:\PDV-Dados-Homologacao'
```

O diagnóstico local verifica o HTTP e o banco e informa espaço livre e presença do log, sem imprimir credenciais. Use os logs e o monitoramento do host para investigar falhas; não reinicie repetidamente uma aplicação que esteja falhando em validações de segurança.

## 4. Sondagem de carga em homologação

Com o servidor local de homologação ativo, use:

```powershell
.\scripts\medir-prontidao.ps1 -Concorrencia 4 -RequisicoesPorOperador 25 -ConfirmarHomologacao
```

Executa 100 GETs de prontidão com até quatro workers, sem criar pedidos, pagamentos ou outros dados. Relata falhas, latência média, p95 e máxima; não mede a carga de vendas. Aumente gradualmente apenas em homologação. Compare com o perfil anterior no mesmo hardware e anote configurações, CPU, memória, I/O, conexões, dados de teste, latências e erros. Para homologar capacidade comercial, faça também um teste com sessões reais, dados fictícios e operações concorrentes dos módulos. Defina metas de latência e taxa de erro a partir do volume do estabelecimento; não derive capacidade de produção desta sondagem isolada.

## 5. Checklist de aceite antes de liberar venda

| Área | Critério de aceite | Evidência esperada |
|---|---|---|
| Build | Suite completa, frontend compilado, JAR gerado a partir do commit | Relatório Maven, npm build, hash e commit |
| Instalação | JAR inicializa com perfil prod e credencial restrita, proxy HTTPS funciona | Logs locais e sondagens OK |
| Sessão | Login/logout, CSRF, cookies seguros, revogação e permissões por perfil | Teste no navegador desktop e celular |
| Balcão/mesas/delivery/retirada | Criar pedido, adicionar itens, receber, cancelar com autorização, conferir mesa/estoque | Roteiro com dados fictícios e saldos conferidos |
| Financeiro | Recebimentos parciais, estornos, sangria, suprimento, fechamento e auditoria | Comparação de relatórios com valores de referência |
| Impressão | Cozinha e comprovante; USB/rede, falha antes e depois de envio, reinício | Cupons físicos e estados da fila |
| Backup | Dump, hash, restauração em banco isolado, conferência de totais | Registro de restauração bem-sucedida e RPO/RTO |
| Carga | Sondagem e fluxos autenticados simultâneos com volume representativo | Latência, erros, memória, CPU, I/O, pool e estoque |
| Atualização | Versões identificadas, dados persistentes, backup e plano de reversão | Ensaio de atualização e recuperação |
| Segurança e fiscal | Usuários restritos, revisão de segredos, licenças, LGPD e requisitos fiscais aplicáveis | Revisão técnica e validação fiscal/jurídica conforme operação |

Marque cada item somente com evidência real. Nenhum teste físico, de carga autenticada, restauração, proxy HTTPS ou perfil prod com o papel restrito foi executado na geração deste pacote. A suíte automatizada também precisa ser executada no ambiente local. A Fase 03 não está homologada para clientes até completar esses critérios.

## 6. Atualização e manutenção

Mantenha release e dados separados. Antes de atualizar: pare novas operações, confirme fila de impressão, faça backup verificado, preserve release anterior e revise migrações e compatibilidade. Pare a aplicação, aplique migrações com conta de migração, troque a release, execute sondagens e testes de aceite. Não reverta somente o JAR se o esquema tiver se tornado incompatível; siga o plano de recuperação aprovado. Não desative proteções de auditoria para facilitar a atualização. Agende backups e monitoramento com ferramenta adequada ao ambiente, faça ensaios de restauração periódicos e acompanhe espaço livre e falhas de impressão. Nunca trate o SHA256 como assinatura digital.
