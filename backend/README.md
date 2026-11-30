# PIZZARIA PDV PRO — Backend

Sistema de gestão comercial e ponto de venda desenvolvido para pizzarias, lanchonetes e estabelecimentos do segmento alimentício.

**Status:** Em desenvolvimento, validação funcional e aprimoramento de segurança.

## Tecnologias

### Backend

- Java 21
- Spring Boot 3.5.16
- Spring Security
- Spring Data JPA
- Hibernate
- PostgreSQL
- Maven

### Frontend

- React
- JavaScript
- Axios
- Vite
- HTML5
- CSS3

### Versionamento

- Git

## Funcionalidades

- Atendimento por balcão.
- Atendimento por mesas.
- Atendimento por delivery.
- Interface PDV Premium.
- Gestão de pedidos e comandas.
- Gestão de produtos e categorias.
- Cadastro de clientes.
- Controle de caixa.
- Registro de pagamentos.
- Cálculo de troco.
- Controle de retirada de pedidos.
- Relatórios de vendas e movimentos financeiros.
- Gestão de usuários e permissões.
- Integração com impressão térmica.
- Configuração inicial do estabelecimento.
- Estrutura inicial para operação multiempresa.

## Arquitetura

O backend utiliza uma arquitetura organizada em camadas:

- `controller`: endpoints da API REST.
- `service`: serviços e regras de negócio.
- `repository`: acesso ao banco de dados.
- `model`: entidades persistentes.
- `security`: autenticação e autorização.
- `setup`: configuração inicial do sistema.

A comunicação entre frontend e backend ocorre por meio de uma API REST, utilizando JSON como formato de transferência de dados.

## Requisitos

- JDK 21.
- PostgreSQL.
- Maven ou Eclipse com Maven integrado.
- Git.
- Node.js e npm para desenvolvimento separado do frontend.

## Configuração do banco de dados

Crie ou restaure o banco de dados `pizzaria_pdv`.

Utilize como referência o arquivo:

`src/main/resources/application-example.properties`

Crie uma configuração local em:

`src/main/resources/application.properties`

Configure os parâmetros de conexão com o PostgreSQL.

Variáveis de ambiente disponíveis no arquivo de exemplo:

| Variável | Finalidade |
|---|---|
| `DB_USERNAME` | Usuário do PostgreSQL |
| `DB_PASSWORD` | Senha do PostgreSQL |
| `SESSION_COOKIE_SECURE` | Exigência de conexão segura para o cookie de sessão |

O arquivo `application.properties` não é versionado, pois pode conter credenciais confidenciais.

Nunca compartilhe senhas, chaves de acesso ou configurações privadas.

## Migrações do banco de dados

O projeto possui uma estrutura inicial de migrações SQL versionadas, destinada ao controle das alterações estruturais e das regras de integridade do banco de dados.

### Diretório de migrações

```text
src/main/resources/db/migration/
└── V1__seguranca_usuarios.sql
```

### Convenção de nomenclatura

Os arquivos de migração seguem o padrão:

```text
V<versao>__<descricao>.sql
```

Cada nova alteração estrutural deverá possuir uma versão identificável e ser registrada no Git.

Migrações já aplicadas não devem ser modificadas indiscriminadamente. Alterações posteriores deverão ser registradas em novas versões.

### Histórico de migrações

| Versão | Descrição | Data | Status |
|---|---|---|---|
| V1 | Segurança e integridade da tabela de usuários | 29/11/2026 | Validada em ambiente de testes |

### Migração V1 — Segurança dos usuários

Arquivo:

`V1__seguranca_usuarios.sql`

A migração estabelece regras adicionais de integridade diretamente no PostgreSQL.

| Objeto | Finalidade |
|---|---|
| `ck_usuarios_perfil_valido` | Restringir os perfis de acesso aos valores permitidos |
| `ck_usuarios_email_normalizado` | Exigir e-mails normalizados |
| `ck_usuarios_nome_valido` | Impedir nomes nulos ou vazios |
| `ck_usuarios_senha_bcrypt` | Exigir valores compatíveis com o formato BCrypt |
| `uq_usuarios_email_normalizado` | Impedir a duplicidade global de e-mails normalizados |

Perfis permitidos:

- ADMIN
- GERENTE
- ATENDENTE
- COZINHA

A unicidade global do e-mail é compatível com o modelo atual de autenticação, no qual o usuário é identificado pelo endereço de e-mail.

Essa regra impede que o mesmo endereço de e-mail seja cadastrado em empresas diferentes.

A restrição de senha verifica o formato do hash BCrypt. A geração e a validação criptográfica das senhas continuam sendo responsabilidades da aplicação.

### Execução das migrações

O procedimento atual de execução é manual e controlado.

Antes de aplicar uma migração:

1. Realizar um backup atualizado do banco de dados.
2. Criar um banco de dados isolado para testes.
3. Restaurar o backup no ambiente de testes.
4. Verificar a integridade dos registros existentes.
5. Confirmar que a migração ainda não foi aplicada.
6. Executar o arquivo SQL no ambiente de testes.
7. Validar as restrições e os índices criados.
8. Executar testes de integridade.
9. Comparar os registros antes e depois da execução.
10. Autorizar a aplicação no banco principal somente após a conclusão das validações.

A migração V1 utiliza uma transação explícita com `BEGIN` e `COMMIT`.

O arquivo pressupõe a existência da tabela `public.usuarios` e a compatibilidade dos registros existentes com as novas restrições.

A migração não deve ser executada novamente em bancos que já possuam os mesmos objetos.

### Ambiente de testes de migração

Banco utilizado:

`pizzaria_pdv_teste_migracao`

SGBD:

PostgreSQL 17.

O ambiente foi utilizado para validar a migração V1 sem comprometer o banco principal.

### Validação da restauração

Foi realizada a restauração de um backup em um banco de dados isolado.

Foram identificadas 18 tabelas no ambiente restaurado.

As seguintes quantidades foram verificadas antes e depois da migração:

| Registro | Antes | Depois |
|---|---:|---:|
| Empresas | 1 | 1 |
| Usuários | 4 | 4 |
| Produtos | 7 | 7 |
| Pedidos | 58 | 58 |
| Pagamentos | 45 | 45 |

As quantidades permaneceram inalteradas após a execução da migração e dos testes realizados.

Essa comparação confirma a preservação das quantidades verificadas, mas não substitui uma auditoria completa do conteúdo de todas as tabelas.

### Testes de integridade da migração V1

| Teste | Resultado |
|---|---|
| Execução da migração | Aprovado |
| Criação das quatro restrições | Aprovado |
| Criação do índice único global | Aprovado |
| Bloqueio de perfil inválido | Aprovado |
| Bloqueio de e-mail não normalizado | Aprovado |
| Bloqueio de nome vazio | Aprovado |
| Bloqueio de senha em texto puro | Aprovado |
| Bloqueio de e-mail duplicado entre empresas | Aprovado |
| Preservação das quantidades de registros verificadas | Aprovado |

Durante o teste inicial de duplicidade, a restrição preexistente de unicidade por empresa bloqueou a operação.

O teste foi posteriormente realizado entre empresas diferentes para validar especificamente a unicidade global introduzida pela migração V1.

### Versionamento da migração V1

Branch:

`feature/seguranca-autenticacao`

Commit:

`9729af9`

Descrição:

```text
feat: adiciona migracao de seguranca e integridade dos usuarios
```

### Situação atual das migrações

- Migração V1 criada e versionada.
- Restauração de backup validada em ambiente isolado.
- Migração V1 executada com sucesso no ambiente de testes.
- Restrições e índice único validados.
- Testes manuais de integridade aprovados.

A execução no ambiente de testes não constitui, por si só, confirmação de aplicação no banco principal.

A automatização das migrações e o gerenciamento automático do histórico de versões permanecem como etapas futuras.

## Execução pelo Eclipse

1. Abra o Eclipse.
2. Selecione File > Import > Existing Maven Projects.
3. Selecione a pasta do backend.
4. Aguarde o carregamento das dependências.
5. Confirme a utilização do Java 21.
6. Configure o banco de dados.
7. Execute a classe `PizzariaPdvApplication.java`.

A aplicação utiliza a porta 8080 na configuração local atual.

## Execução pelo Maven

Caso o Maven esteja instalado e configurado no terminal:

```bash
mvn spring-boot:run
```

## Compilação

Para empacotar a aplicação sem executar os testes automatizados:

```bash
mvn clean package -DskipTests
```

O arquivo JAR será gerado no diretório `target`.

Para executar os testes disponíveis:

```bash
mvn test
```

A compilação bem-sucedida não substitui os testes funcionais e de segurança.

Artefatos compilados com configurações privadas incorporadas não devem ser distribuídos.

## Autenticação e segurança

O sistema utiliza Spring Security com autenticação baseada em sessão HTTP.

A autenticação HTTP Basic foi substituída pelo gerenciamento de sessões no servidor.

### Recursos implementados

- Autenticação por sessão HTTP.
- Cookie de sessão JSESSIONID.
- Proteção HttpOnly.
- Política SameSite=Lax.
- Proteção contra requisições CSRF.
- Renovação do identificador da sessão após autenticação.
- Invalidação da sessão no logout.
- Validação de usuários ativos.
- Validação dos perfis de acesso.
- Verificação da sessão pelo backend.
- Remoção do armazenamento de credenciais HTTP Basic no frontend.
- BCrypt nos fluxos de senha que utilizam o PasswordEncoder.
- Migração SQL para proteção adicional da integridade dos usuários.

### Configuração da sessão

| Propriedade | Valor |
|---|---|
| Tempo limite de inatividade | 30 minutos |
| Cookie | JSESSIONID |
| HttpOnly | true |
| SameSite | lax |
| Secure | Configurável por ambiente |
| Caminho | / |
| Rastreamento | Cookie |

O servidor é responsável pela validação da sessão.

Os dados informativos armazenados no navegador não constituem prova de autenticação nem substituem a autorização realizada pelo backend.

### Endpoints de autenticação

| Método | Endpoint | Finalidade |
|---|---|---|
| GET | `/api/csrf` | Obter o token CSRF |
| POST | `/api/login` | Autenticar o usuário |
| GET | `/api/eu` | Consultar o usuário autenticado |
| POST | `/api/logout` | Encerrar a sessão |

### Fluxo de autenticação

1. O frontend solicita um token CSRF.
2. O usuário informa suas credenciais.
3. O backend valida a identidade do usuário.
4. O servidor estabelece a sessão autenticada e renova seu identificador.
5. O frontend obtém um novo token CSRF.
6. As requisições protegidas utilizam o cookie de sessão.
7. As operações de alteração enviam também o token CSRF.
8. O logout invalida a sessão no servidor.

### Perfis de acesso

- `ADMIN`: administração do sistema.
- `GERENTE`: gerenciamento operacional.
- `ATENDENTE`: atendimento e operações comerciais.
- `COZINHA`: operações relacionadas à produção de pedidos.

A descrição dos perfis representa suas responsabilidades previstas. A revisão completa das permissões e restrições de acesso permanece em desenvolvimento.

### Respostas de segurança

- `401 Unauthorized`: autenticação ausente, inválida ou expirada.
- `403 Forbidden`: acesso não autorizado ou falha na validação CSRF.

### Segurança em produção

Antes da disponibilização comercial, deverão ser concluídas as seguintes medidas:

- Utilização obrigatória de HTTPS.
- Ativação do cookie Secure.
- Revisão das políticas de CORS.
- Proteção contra tentativas excessivas de autenticação.
- Revisão completa dos fluxos de criação e alteração de senhas.
- Controle de permissões por perfil.
- Isolamento de dados entre empresas.
- Registro de eventos de segurança.
- Testes automatizados de autenticação e autorização.
- Gerenciamento seguro de credenciais.
- Controle da aplicação das migrações nos ambientes de produção.

## Arquitetura multiempresa

O sistema possui uma estrutura inicial para identificação e associação de registros às empresas.

A autenticação permite identificar a empresa vinculada ao usuário.

O modelo atual de autenticação utiliza a identificação global por e-mail.

A migração V1 estabelece uma regra de unicidade global compatível com esse modelo.

O isolamento completo dos dados entre empresas ainda está em desenvolvimento e deverá ser validado antes da utilização comercial em múltiplos estabelecimentos.

## Validação funcional

Foram realizados testes manuais nos seguintes fluxos:

- Login com credenciais válidas.
- Rejeição de credenciais inválidas.
- Permanência da sessão após atualização da página.
- Proteção de rotas autenticadas.
- Renovação do identificador da sessão.
- Validação de tokens CSRF.
- Logout e invalidação da sessão.
- Atendimento por balcão.
- Atendimento por mesas.
- Atendimento por delivery.
- Registro de pagamentos.
- Atualização dos dados da empresa.
- Restauração de backup em ambiente isolado.
- Execução da migração V1 em ambiente de testes.
- Validação das restrições de integridade dos usuários.
- Validação da unicidade global de e-mails.

Essas validações não substituem uma suíte completa de testes automatizados.

## Versionamento

O projeto utiliza Git para controle de versões e acompanhamento das alterações.

O desenvolvimento de funcionalidades e correções deve ocorrer preferencialmente em branches específicas.

Os arquivos SQL de migração