# Contratos HTTP — PIZZARIA PDV PRO

Base: `/api`, JSON em UTF-8 (exceto rotas de cupom de texto). A origem deve ser a mesma da interface ou o proxy configurado para o backend. A Fase 03 adiciona a rota publica de prontidao; os contratos anteriores sao preservados.

## Autenticacao e seguranca

- `GET /api/csrf` retorna `token`, `headerName` e `parameterName`. Mantenha o cookie de sessao e envie o token no header indicado nas operacoes de escrita, inclusive login. Renove o token apos login/logout.
- `POST /api/login`: corpo JSON com `email` e `senha`. `GET /api/eu`: consulta da sessao autenticada. `POST /api/logout`: encerra a sessao. O logout e administrado pela configuracao Spring Security, nao por Controller (consulte `SecurityConfig.java`).
- A empresa vem da sessao autenticada; nao envie `empresaId` como autorizacao. Perfis ADMIN, GERENTE, ATENDENTE e COZINHA possuem regras em `SecurityConfig` e `PermissaoPerfilService`.
- Operacoes gerenciais podem exigir `X-Autorizacao-Gerencial`. Nao reutilize um token de autorizacao consumido.
- A API preserva os codigos HTTP e campos existentes: 400 para entradas invalidas tratadas, 401 sem sessao, 403 sem permissao, 404 quando nao encontrado, 409 para conflitos tratados. O corpo de erro depende do tratamento do endpoint; `TratamentoErrosApi` cobre os Controllers refatorados. Nao dependa de detalhes de erro interno.
- Datas de consulta usam `YYYY-MM-DD`; montantes devem ser enviados como numeros decimais, respeitando os limites dos DTOs. Consulte as assinaturas nos Controllers e DTOs para parametros, campos e respostas exatas.
- O inventario abaixo cobre rotas MVC, nao filtros de seguranca, recursos estaticos ou um esquema OpenAPI completo. O teste `ContratoFase02Test` compara as rotas registradas com `src/test/resources/contrato-rotas-api.txt`.

## Sondagens operacionais

- `GET /api/health`: liveness, retorna o contrato anterior sem consultar o banco.
- `GET /api/health/ready`: 200 com `status=pronto` se o PostgreSQL responde a `SELECT 1`; 503 com `status=indisponivel` se falhar. Nao retorna detalhes internos. Sem cache. Nao certifica impressoras nem todos os fluxos. Limite o acesso externo no proxy.

## Inventario de rotas

| Metodo | Rota | Controller |
|---|---|---|
| GET | `/api/adicionais` | `AdicionalController` |
| POST | `/api/adicionais` | `AdicionalController` |
| GET | `/api/adicionais-tamanhos` | `AdicionalTamanhoController` |
| POST | `/api/adicionais-tamanhos` | `AdicionalTamanhoController` |
| GET | `/api/adicionais-tamanhos/adicional/{adicionalId}` | `AdicionalTamanhoController` |
| GET | `/api/adicionais-tamanhos/preco` | `AdicionalTamanhoController` |
| GET | `/api/adicionais-tamanhos/tamanho/{tamanhoId}` | `AdicionalTamanhoController` |
| DELETE | `/api/adicionais-tamanhos/{id}` | `AdicionalTamanhoController` |
| GET | `/api/adicionais-tamanhos/{id}` | `AdicionalTamanhoController` |
| PUT | `/api/adicionais-tamanhos/{id}` | `AdicionalTamanhoController` |
| PATCH | `/api/adicionais-tamanhos/{id}/status` | `AdicionalTamanhoController` |
| GET | `/api/adicionais/ativos` | `AdicionalController` |
| GET | `/api/adicionais/resumo` | `AdicionalController` |
| DELETE | `/api/adicionais/{id}` | `AdicionalController` |
| GET | `/api/adicionais/{id}` | `AdicionalController` |
| PUT | `/api/adicionais/{id}` | `AdicionalController` |
| PATCH | `/api/adicionais/{id}/status` | `AdicionalController` |
| GET | `/api/auditoria/turnos/{id}` | `ConferenciaTurnoController` |
| GET | `/api/auditoria/{tipo}` | `HistoricoAuditoriaController` |
| GET | `/api/caixa` | `CaixaController` |
| POST | `/api/caixa/abrir` | `CaixaController` |
| POST | `/api/caixa/autorizacoes-gerenciais` | `AutorizacaoGerencialController` |
| POST | `/api/caixa/fechar` | `CaixaController` |
| GET | `/api/caixa/saldo` | `CaixaController` |
| POST | `/api/caixa/sangria` | `CaixaController` |
| POST | `/api/caixa/suprimento` | `CaixaController` |
| GET | `/api/caixa/turno` | `CaixaController` |
| GET | `/api/categorias` | `CategoriaController` |
| POST | `/api/categorias` | `CategoriaController` |
| DELETE | `/api/categorias/{id}` | `CategoriaController` |
| GET | `/api/categorias/{id}` | `CategoriaController` |
| PUT | `/api/categorias/{id}` | `CategoriaController` |
| GET | `/api/clientes` | `ClienteController` |
| POST | `/api/clientes` | `ClienteController` |
| GET | `/api/clientes/pesquisa` | `ClienteController` |
| GET | `/api/clientes/telefone` | `ClienteController` |
| DELETE | `/api/clientes/{id}` | `ClienteController` |
| GET | `/api/clientes/{id}` | `ClienteController` |
| PUT | `/api/clientes/{id}` | `ClienteController` |
| GET | `/api/csrf` | `CsrfController` |
| GET | `/api/dashboard` | `DashboardController` |
| GET | `/api/empresas` | `EmpresaController` |
| POST | `/api/empresas` | `EmpresaController` |
| GET | `/api/empresas/atual` | `EmpresaController` |
| PUT | `/api/empresas/atual` | `EmpresaController` |
| GET | `/api/empresas/gestao` | `GestaoEmpresaController` |
| PUT | `/api/empresas/gestao` | `GestaoEmpresaController` |
| GET | `/api/entregadores` | `EntregadorController` |
| POST | `/api/entregadores` | `EntregadorController` |
| DELETE | `/api/entregadores/{id}` | `EntregadorController` |
| GET | `/api/entregadores/{id}` | `EntregadorController` |
| PUT | `/api/entregadores/{id}` | `EntregadorController` |
| GET | `/api/eu` | `LoginController` |
| GET | `/api/grupos-adicionais` | `GrupoAdicionalController` |
| POST | `/api/grupos-adicionais` | `GrupoAdicionalController` |
| GET | `/api/grupos-adicionais-itens` | `GrupoAdicionalItemController` |
| POST | `/api/grupos-adicionais-itens` | `GrupoAdicionalItemController` |
| GET | `/api/grupos-adicionais-itens/adicional/{adicionalId}` | `GrupoAdicionalItemController` |
| GET | `/api/grupos-adicionais-itens/grupo/{grupoId}` | `GrupoAdicionalItemController` |
| GET | `/api/grupos-adicionais-itens/grupo/{grupoId}/ativos` | `GrupoAdicionalItemController` |
| DELETE | `/api/grupos-adicionais-itens/{id}` | `GrupoAdicionalItemController` |
| GET | `/api/grupos-adicionais-itens/{id}` | `GrupoAdicionalItemController` |
| PUT | `/api/grupos-adicionais-itens/{id}` | `GrupoAdicionalItemController` |
| PATCH | `/api/grupos-adicionais-itens/{id}/status` | `GrupoAdicionalItemController` |
| GET | `/api/grupos-adicionais/ativos` | `GrupoAdicionalController` |
| GET | `/api/grupos-adicionais/inativos` | `GrupoAdicionalController` |
| GET | `/api/grupos-adicionais/pesquisa` | `GrupoAdicionalController` |
| GET | `/api/grupos-adicionais/resumo` | `GrupoAdicionalController` |
| DELETE | `/api/grupos-adicionais/{id}` | `GrupoAdicionalController` |
| GET | `/api/grupos-adicionais/{id}` | `GrupoAdicionalController` |
| PUT | `/api/grupos-adicionais/{id}` | `GrupoAdicionalController` |
| PATCH | `/api/grupos-adicionais/{id}/status` | `GrupoAdicionalController` |
| GET | `/api/health` | `HealthController` |
| GET | `/api/health/ready` | `HealthController` |
| GET | `/api/impressora/config` | `ImpressoraConfigController` |
| POST | `/api/impressora/config` | `ImpressoraConfigController` |
| GET | `/api/impressora/configuracao` | `ConfiguracaoImpressaoController` |
| GET | `/api/impressora/configuracao/{setor}` | `ConfiguracaoImpressaoController` |
| PUT | `/api/impressora/configuracao/{setor}` | `ConfiguracaoImpressaoController` |
| PATCH | `/api/impressora/configuracao/{setor}/ativo` | `ConfiguracaoImpressaoController` |
| POST | `/api/impressora/configuracao/{setor}/teste` | `TesteImpressaoController` |
| GET | `/api/impressora/cozinha/{pedidoId}` | `ImpressoraController` |
| POST | `/api/impressora/cozinha/{pedidoId}` | `ImpressoraController` |
| GET | `/api/impressora/cupom/{pedidoId}` | `ImpressoraController` |
| GET | `/api/impressora/disponiveis` | `ImpressoraConfigController` |
| GET | `/api/impressora/entrega/{pedidoId}` | `ImpressoraController` |
| POST | `/api/impressora/entrega/{pedidoId}` | `ImpressoraController` |
| GET | `/api/impressora/fila` | `FilaImpressaoController` |
| GET | `/api/impressora/fila/consulta` | `FilaImpressaoController` |
| GET | `/api/impressora/fila/pedido/{pedidoId}` | `FilaImpressaoController` |
| GET | `/api/impressora/fila/resumo` | `FilaImpressaoController` |
| GET | `/api/impressora/fila/{id}` | `FilaImpressaoController` |
| POST | `/api/impressora/fila/{id}/cancelar` | `FilaImpressaoController` |
| POST | `/api/impressora/fila/{id}/recuperar` | `FilaImpressaoController` |
| GET | `/api/impressora/fila/{id}/reimpressoes` | `FilaImpressaoController` |
| POST | `/api/impressora/fila/{id}/reimprimir` | `FilaImpressaoController` |
| POST | `/api/impressora/fila/{id}/tentar-novamente` | `FilaImpressaoController` |
| POST | `/api/impressora/imprimir/{pedidoId}` | `ImpressoraController` |
| GET | `/api/impressora/teste` | `ImpressoraController` |
| POST | `/api/login` | `LoginController` |
| GET | `/api/mesas` | `MesaController` |
| POST | `/api/mesas` | `MesaController` |
| DELETE | `/api/mesas/{id}` | `MesaController` |
| GET | `/api/mesas/{id}` | `MesaController` |
| PUT | `/api/mesas/{id}` | `MesaController` |
| PATCH | `/api/mesas/{id}/status` | `MesaController` |
| GET | `/api/pagamentos` | `PagamentoController` |
| POST | `/api/pagamentos` | `PagamentoController` |
| POST | `/api/pagamentos/combinado` | `PagamentoController` |
| POST | `/api/pagamentos/estorno/parcial` | `PagamentoController` |
| POST | `/api/pagamentos/parcial` | `PagamentoController` |
| GET | `/api/pagamentos/pedido/{pedidoId}/resumo` | `PagamentoController` |
| POST | `/api/pagamentos/quitacao` | `PagamentoController` |
| POST | `/api/pagamentos/{pedidoId}/estornar` | `PagamentoController` |
| GET | `/api/pedidos` | `PedidoController` |
| POST | `/api/pedidos` | `PedidoController` |
| GET | `/api/pedidos/cancelamentos` | `PedidoController` |
| GET | `/api/pedidos/pendencias` | `PedidoController` |
| DELETE | `/api/pedidos/{id}` | `PedidoController` |
| GET | `/api/pedidos/{id}` | `PedidoController` |
| PUT | `/api/pedidos/{id}` | `PedidoController` |
| PATCH | `/api/pedidos/{id}/despacho` | `PedidoController` |
| PATCH | `/api/pedidos/{id}/entrega` | `PedidoController` |
| POST | `/api/pedidos/{id}/itens` | `PedidoController` |
| DELETE | `/api/pedidos/{id}/itens/{itemId}` | `PedidoController` |
| PATCH | `/api/pedidos/{id}/itens/{itemId}/desconto` | `PedidoController` |
| PATCH | `/api/pedidos/{id}/mesa` | `PedidoController` |
| PATCH | `/api/pedidos/{id}/status` | `PedidoController` |
| GET | `/api/permissoes` | `PermissaoPerfilController` |
| PUT | `/api/permissoes/lote` | `PermissaoPerfilController` |
| GET | `/api/permissoes/minhas` | `PermissaoPerfilController` |
| PUT | `/api/permissoes/{perfil}/{operacao}` | `PermissaoPerfilController` |
| GET | `/api/produtos` | `ProdutoController` |
| POST | `/api/produtos` | `ProdutoController` |
| GET | `/api/produtos/estoque/baixo` | `ProdutoController` |
| GET | `/api/produtos/estoque/disponibilidade` | `ProdutoController` |
| GET | `/api/produtos/estoque/historico` | `ProdutoController` |
| DELETE | `/api/produtos/{id}` | `ProdutoController` |
| GET | `/api/produtos/{id}` | `ProdutoController` |
| PUT | `/api/produtos/{id}` | `ProdutoController` |
| POST | `/api/produtos/{id}/estoque/ajuste` | `ProdutoController` |
| GET | `/api/produtos/{id}/estoque/disponibilidade` | `ProdutoController` |
| POST | `/api/produtos/{id}/estoque/entrada` | `ProdutoController` |
| GET | `/api/produtos/{id}/estoque/historico` | `ProdutoController` |
| POST | `/api/produtos/{id}/estoque/saida` | `ProdutoController` |
| GET | `/api/publico/empresa` | `PublicoController` |
| GET | `/api/relatorios/mais-vendidos` | `RelatorioController` |
| GET | `/api/relatorios/periodo` | `RelatorioPeriodoController` |
| GET | `/api/relatorios/resumo` | `RelatorioController` |
| GET | `/api/relatorios/ticket-medio` | `RelatorioController` |
| GET | `/api/relatorios/vendas` | `RelatorioController` |
| GET | `/api/resumo/dia` | `ResumoController` |
| GET | `/api/resumo/fechadas` | `ResumoController` |
| GET | `/api/resumo/retirada` | `ResumoController` |
| GET | `/api/sabores` | `SaborController` |
| POST | `/api/sabores` | `SaborController` |
| DELETE | `/api/sabores/{id}` | `SaborController` |
| GET | `/api/sabores/{id}` | `SaborController` |
| PUT | `/api/sabores/{id}` | `SaborController` |
| POST | `/api/setup/iniciar` | `InicializacaoController` |
| GET | `/api/setup/status` | `InicializacaoController` |
| GET | `/api/tamanhos` | `TamanhoController` |
| POST | `/api/tamanhos` | `TamanhoController` |
| GET | `/api/tamanhos/ativos` | `TamanhoController` |
| GET | `/api/tamanhos/resumo` | `TamanhoController` |
| DELETE | `/api/tamanhos/{id}` | `TamanhoController` |
| GET | `/api/tamanhos/{id}` | `TamanhoController` |
| PUT | `/api/tamanhos/{id}` | `TamanhoController` |
| PATCH | `/api/tamanhos/{id}/status` | `TamanhoController` |
| GET | `/api/usuarios` | `UsuarioController` |
| POST | `/api/usuarios` | `UsuarioController` |
| DELETE | `/api/usuarios/{id}` | `UsuarioController` |
| GET | `/api/usuarios/{id}` | `UsuarioController` |
| PUT | `/api/usuarios/{id}` | `UsuarioController` |
| POST | `/api/usuarios/{id}/senha` | `SenhaController` |
