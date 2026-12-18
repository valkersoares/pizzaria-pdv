# Protecao da auditoria e implantacao PostgreSQL

## Aplicada pela migracao V16

Triggers bloqueiam UPDATE, DELETE e TRUNCATE em auditoria_cancelamentos, auditoria_permissoes e auditoria_descontos. Em autorizacoes_gerenciais, o consumo valido (campo utilizado_em) permanece permitido uma unica vez; os demais atributos e exclusoes ficam protegidos. A migracao e aditiva e nao modifica V1–V15. O historico financeiro tambem consulta pagamentos e movimentacoes_caixa; estes ainda precisam de permissao de banco separada.

## Antes de implantar em producao

1. Faca backup e teste a restauracao. Execute Flyway com um usuario migrador/proprietario separado. Nao use postgres, superusuario ou dono das tabelas como usuario da aplicacao. Nao use um banco real para executar a suite de testes.
2. Crie um login dedicado para o runtime (ex.: pdv_app, sem superusuario, sem CREATEROLE, sem CREATEDB e sem associacao ao papel proprietario). Defina a senha fora do Git. Conceda as permissoes minimas das demais tabelas e sequencias apos inventario do ambiente. A configuracao de producao deve usar esse login; a migracao deve usar o papel separado ou ser executada antes da inicializacao.
3. No banco correto, como administrador autorizado, adapte o roteiro abaixo ao papel previamente criado. Ele nao e uma migracao automatica. Revise tambem grants a PUBLIC e papeis herdados. A aplicacao deve conseguir inserir, ler e estornar via novos registros, nao alterar historico financeiro existente.

```sql
BEGIN;
REVOKE UPDATE, DELETE, TRUNCATE ON public.auditoria_cancelamentos,
    public.auditoria_permissoes, public.auditoria_descontos,
    public.pagamentos, public.movimentacoes_caixa,
    public.autorizacoes_gerenciais FROM pdv_app;
GRANT SELECT, INSERT ON public.auditoria_cancelamentos,
    public.auditoria_permissoes, public.auditoria_descontos,
    public.pagamentos, public.movimentacoes_caixa,
    public.autorizacoes_gerenciais TO pdv_app;
GRANT UPDATE (utilizado_em) ON public.autorizacoes_gerenciais TO pdv_app;
-- As permissoes das sequencias/identidades dependem dos objetos existentes.
COMMIT;
```

Verifique efetivamente, conectado como pdv_app: `SELECT current_user, session_user;` e, por tabela, `has_table_privilege(current_user, 'public.pagamentos', 'UPDATE')`, `has_any_column_privilege(current_user, 'public.pagamentos', 'UPDATE')`, `has_table_privilege(current_user, 'public.pagamentos', 'DELETE')` e `has_table_privilege(current_user, 'public.pagamentos', 'TRUNCATE')` devem ser falsos. Repita para movimentacoes_caixa e os tres historicos. Em autorizacoes_gerenciais, somente a coluna utilizado_em deve permitir UPDATE. Confirme que o runtime nao possui propriedade das tabelas, DDL, permissao de assumir o proprietario ou privilegios elevados. Se houver grants herdados ou por coluna, revogue-os especificamente antes de liberar producao.

Execute em homologacao os fluxos de pagamento, estorno, caixa, desconto, cancelamento, permissao e autorizacao sob a credencial restrita. O roteiro nao configura nem valida um ambiente real automaticamente. Os triggers nao impedem um administrador privilegiado de desabilita-los, apagar a tabela ou inserir dados falsos; controles externos, backups, acesso restrito e monitoramento sao indispensaveis. Nenhum banco de dados comercial deve ser alterado por este pacote sem aprovacao e backup.
