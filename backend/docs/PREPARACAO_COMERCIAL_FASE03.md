# Fase 03 — primeiro pacote: produção, continuidade e impressão

Base: reconstrução dos arquivos entregues até a Fase 02 (127 testes aprovados). Não substitui homologação comercial. O perfil padrão de desenvolvimento permanece inalterado; nenhuma migração nova foi criada neste pacote.

## 1. Validação local antes de instalar em produção

Copie somente os arquivos do pacote, preservando `application.properties` e credenciais. Confirme que a URL do datasource e qualquer URL do Flyway apontam para o banco de testes. Execute `clean test` via Maven do projeto **sem ativar prod**. Esperado: 147 testes, zero falhas/erros/ignorados. Verifique `git status --short --untracked-files=all` antes de versionar. Não execute a suíte no banco comercial.

## 2. Perfil de produção (opt-in, não ativar agora)

- Prepare banco exclusivo, com esquema inicial compatível e migrações Flyway até V16 aplicadas por um papel proprietário/migrador. O projeto não contém garantia de bootstrap completo em banco vazio.
- Configure o primeiro administrador em ambiente de implantação isolado, antes de expor o serviço. O perfil prod desabilita o setup pela API e exige empresa e administrador ativo existentes.
- Separe credenciais de migração e runtime. O login runtime não pode ser superusuário, proprietário ou membro de papel proprietário, nem possuir CREATE no banco/schema public. Revise também grants herdados, PUBLIC, outras schemas e funções privilegiadas. O guardião faz verificações de pré-requisitos, não é uma auditoria exaustiva.
- Execute o roteiro de `SEGURANCA_POSTGRESQL.md` em homologação; conceda SELECT em `public.flyway_schema_history` ao runtime (sem INSERT/UPDATE/DELETE). Autorizações gerenciais só devem ter UPDATE da coluna `utilizado_em`. O perfil valida permissões efetivas das seis tabelas históricas e a presença da V16. Conceda os privilégios necessários das demais tabelas, views e sequências após inventário e teste os fluxos. Não aplique grants gerais sobre todas as tabelas sem excluir os históricos.
- Faça a homologação usando credencial restrita; os testes existentes usam um banco de teste, não demonstram que o papel runtime foi provisionado corretamente. Não use Flyway com o runtime; rode migrações separadamente a cada versão e valide os checksums.
- Forneça `PDV_DB_URL`, `PDV_DB_USERNAME`, `PDV_DB_PASSWORD` através do mecanismo seguro do serviço; não versionar senhas, não usar senha em linha de comando. Defina `SPRING_PROFILES_ACTIVE=prod` só depois de cumprir os pré-requisitos. Remova configurações locais que sobrescrevam o perfil no ambiente de distribuição. O perfil exige HTTPS para cookies, e escuta exclusivamente em 127.0.0.1. Use proxy HTTPS local de mesma origem (frontend e API) com firewall; não exponha diretamente o backend. Teste login, CSRF, sessão, logout e revogação por perfil.
- Mantenha `PDV_IMPRESSAO_HABILITADA=false` até configurar e testar os setores e destinos. Ative somente um worker por instalação homologada; não pressupor escalabilidade horizontal das impressoras. `PDV_PASTA_CUPONS` é opcional e indica a pasta do transporte em modo ARQUIVO. Use pasta privada e persistente, com espaço e acesso restrito. Este parâmetro não altera os caminhos de outras rotinas legadas de impressão.

## 3. Backup e recuperação em Windows

Scripts em `backend/scripts`. Requer PostgreSQL client compatível, PowerShell 5.1+, conta autorizada e espaço suficiente. As senhas são solicitadas pelos utilitários ou fornecidas por mecanismo seguro de autenticação do PostgreSQL (não coloque senhas nos scripts). Não executar se não souber o banco e o servidor corretos. Exemplo para **banco de testes** a partir de `backend`:

```powershell
.\scripts\backup-postgresql.ps1 -PgBin 'C:\Program Files\PostgreSQL\17\bin' -Banco pizzaria_pdv_teste_v4 -Usuario postgres -Destino 'D:\BackupsPDV'
```

Ajuste caminho do PostgreSQL, unidade de backup e usuário ao ambiente real. O destino deve existir ou poder ser criado, preferencialmente em outro disco protegido. O script usa `pg_dump` formato custom, confere leitura do catálogo e gera SHA256. Não há rotação nem agendamento automático. Proteja backups com criptografia e ACLs, mantenha cópias fora do equipamento e defina retenção e frequência conforme RPO/RTO do estabelecimento. O dump lógico é de um banco; roles, tablespaces e arquivos externos não estão incluídos. Registre e recupere esses elementos separadamente, bem como configuração de impressoras, cupons e demais arquivos persistentes. Nunca envie backups contendo dados comerciais para repositório Git.

Para testar a restauração em servidor isolado, use o caminho real do `.dump` com seu `.sha256` ao lado:

```powershell
.\scripts\restaurar-homologacao.ps1 -PgBin 'C:\Program Files\PostgreSQL\17\bin' -Backup 'D:\BackupsPDV\NOME_REAL.dump' -BancoNovo pdv_restore_teste01 -Usuario postgres
```

O nome precisa começar com `pdv_restore_`. A criação falha se o banco existir; não há DROP nem --clean. Confirme o nome quando solicitado. Restore usa uma única transação e não restaura donos/grants originais; reprovisione os papéis em homologação, compare totais com a referência no instante do backup e teste pedidos, pagamentos, caixa e impressão com worker desabilitado inicialmente. Hash detecta corrupção acidental, não prova autenticidade nem recuperabilidade. Scripts ainda precisam ser executados no Windows e com PostgreSQL real.

## 4. Impressão: checklist físico

1. Configure cozinha e comprovante, confira papel, driver e nome da impressora USB ou IP/porta da impressora de rede. Não exponha a porta da impressora na internet. Use rede segmentada e destinos autorizados.
2. Em homologação, gere pedidos de balcão, mesas, delivery e retirada e confirme o cupom de produção; receba o pagamento e confirme comprovante. Teste caracteres acentuados, largura e corte.
3. Desligue a impressora e confira estados da fila. Uma falha anterior ao envio admite tentativa automática; envio incerto exige verificação física antes de reenviar. ENVIADO significa aceito pelo spooler/transporte ou salvo em arquivo, não prova impressão física.
4. Confira isolamento por empresa e arquivos de cupom no caminho configurado. Teste reinicialização, indisponibilidade do banco, impressora desconectada e pouco espaço em disco. Não acione reimpressão repetidamente.

## 5. Pendências antes de comercializar

- Executar o perfil prod com papel restrito em homologação, inclusive fluxo de estorno, cancelamento e autorização; testar proxy HTTPS e verificar ausência de detalhes internos nas respostas customizadas de erro.
- Executar backup/restore, medir RPO/RTO e aplicar retenção/criptografia e monitoramento de espaço.
- Testes físicos USB/rede, reinício e recuperação da fila de impressão.
- Avaliar desempenho sob carga, instalação/distribuição, monitoramento e manutenção, licenciamento e requisitos fiscais aplicáveis e homologação frontend/backend. Este pacote não certifica prontidão comercial.
