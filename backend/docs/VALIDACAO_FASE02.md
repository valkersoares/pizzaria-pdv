# Consolidacao final — etapas 02.7 a 02.10

Base: commit 294b9d6 (110 testes aprovados no ambiente local).

- 02.7: snapshot consistente na leitura de pedidos e disponibilidade; mapeamento de pagamentos dentro da transacao. Escritas financeiras e bloqueios existentes preservados.
- 02.8: filtros de pedidos no banco, projecao agregada das pendencias (elimina duas consultas por pedido), batch fetch 32 e indices adicionais. O ganho de latencia nao foi medido; compare EXPLAIN (ANALYZE, BUFFERS) com dados representativos em homologacao.
- 02.9: inventario de rotas MVC e guia HTTP, teste de contrato. Nao e OpenAPI completo nem gera um endpoint de documentacao publico.
- 02.10: testes de regressao, OSIV desligado por padrao e V16 de protecao de auditoria. A configuracao local pode sobrescrever os defaults; confira que `spring.jpa.open-in-view=false` esta efetivo. Credenciais e configuracoes locais nao sao sobrescritas.

Validacao esperada: 127 testes (110 anteriores + 2 consultas + 2 contrato/config + 13 auditoria); 17 migracoes validadas se a base anterior tinha 16 (incluindo baseline); schema versao 16. Caso a contagem ou os resultados divirjam, nao versione antes de investigar.

Teste somente no banco `pizzaria_pdv_teste_v4`. Faca backup se houver dados importantes; V16 restringe a alteracao dos historicos. Os testes de integracao agora ativam Flyway e apontam explicitamente para o banco de teste, para validar tambem a nova migracao. Confirme que nenhuma configuracao local de spring.flyway.url aponta para outro banco. A suite tem testes que usam transacoes independentes e dados descartaveis. O roteiro de privilegios para producao e manual e esta em SEGURANCA_POSTGRESQL.md. A fase nao equivale a certificacao de seguranca, teste de carga ou homologacao comercial.
