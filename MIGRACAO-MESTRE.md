# PROMPT MESTRE — MEU FINANCEIRO
## Documentação de arquitetura, funcionamento e migração de infraestrutura

**Data de referência:** 20/12/2026  
**Versão do aplicativo registrada no backup:** v169  
**Branch de produção:** `main`  
**Branch de backup:** `backup/full-project-2026-12-20`

> **Objetivo:** permitir que o Meu Financeiro seja migrado futuramente do Supabase para outra infraestrutura mantendo o mesmo aplicativo, comportamento, regras, cálculos, dados, segurança e experiência de uso. A migração não é uma reconstrução do produto. A única mudança planejada é a infraestrutura que armazena, protege e sincroniza os dados.

## Instrução principal para qualquer IA ou desenvolvedor

Antes de qualquer alteração, leia o código-fonte atual, este documento, o inventário de infraestrutura e os arquivos de backup. Consulte também o estado real dos serviços e dos dados. Este documento é uma referência histórica, não substitui uma auditoria atualizada.

Não remover, simplificar, renomear ou alterar funcionalidades, cálculos, dados, preferências, integrações ou comportamentos sem autorização expressa do proprietário. Não afirmar que algo foi testado se o teste não foi realmente executado. Não publicar alterações em produção sem autorização.

---

# 1. Identificação do projeto

- **Nome:** Meu Financeiro.
- **Tipo:** aplicativo pessoal em HTML, CSS e JavaScript, com suporte PWA.
- **Uso:** pelo proprietário em iPhone e computador.
- **Repositório:** https://github.com/euandreinovaes-lang/financeiro
- **Aplicativo publicado:** https://euandreinovaes-lang.github.io/financeiro/
- **Arquivo principal:** `index.html`.
- **Service Worker:** `sw.js`.
- **Versão no último backup:** v169.
- **Branch de backup:** `backup/full-project-2026-12-20`.

O repositório GitHub é público. Nunca inserir nele dados financeiros, snapshots, senhas, tokens, chaves secretas ou credenciais administrativas.

# 2. Arquitetura desejada

Separar claramente:

1. Interface e experiência de uso.
2. Regras e cálculos financeiros.
3. Armazenamento local e funcionamento offline.
4. Camada de integração com o backend.
5. Autenticação e autorização.
6. Banco de dados e sincronização.
7. Serviços externos, automações e backups.

A interface e as regras de negócio devem depender de uma camada de integração, não diretamente de APIs específicas do Supabase. Essa camada deve permitir trocar o backend sem reescrever o aplicativo.

Arquitetura-alvo:

`Aplicativo → Camada de integração → Autenticação/autorização → Banco de dados`

Serviços externos, sincronização em tempo real, rotinas agendadas, armazenamento privado e backups devem ser tratados como serviços substituíveis, mantendo os mesmos contratos funcionais.

# 3. Funcionalidades que precisam ser preservadas

## 3.1 Receitas e despesas

Preservar cadastro, edição, exclusão, categorias, datas, vencimentos, status de pagamento, filtros, histórico e visão mensal.

O sistema possui categorias padrão e categorias personalizadas. A exclusão de uma categoria não pode apagar lançamentos históricos associados a ela.

A entrada de valores deve aceitar números decimais no padrão brasileiro, como `19,99`, `320,43` e `1.250,75`. A interpretação deve tratar corretamente vírgula decimal e ponto de milhar.

Não alterar os critérios de saldo realizado, saldo projetado, receitas pendentes e despesas pendentes.

## 3.2 Parcelamentos

Preservar valor total, quantidade de parcelas, geração de lançamentos, vínculo com a compra original, datas e exclusão do conjunto quando aplicável. Distribuir centavos corretamente e ajustar eventual diferença de arredondamento na última parcela.

## 3.3 Contas e saldos

Os saldos acumulam de um mês para outro; não zerar automaticamente na virada do mês.

A programação de recebimentos é manual, mês a mês, sem recorrência automática. Um valor programado só entra no saldo após confirmação do recebimento. Mostrar discretamente o próximo valor programado abaixo do saldo correspondente.

## 3.4 Cartões

Preservar cadastro, instituição, limite, fechamento, vencimento, despesas vinculadas, compras pendentes, limite disponível estimado, edição e exclusão. Excluir um cartão não deve apagar lançamentos financeiros indevidamente.

## 3.5 Vale-alimentação

Manter o Vale separado do saldo bancário. Preservar saldo acumulado entre meses, recebimentos, consumos, movimentações, programações, datas, valores decimais e histórico. Não zerar o saldo automaticamente.

## 3.6 Investimentos — CDI

Preservar aportes, resgates, datas, descrições, total líquido aportado, saldo bruto estimado, saldo líquido estimado, rendimento acumulado, histórico, projeções, impostos estimados, IOF, IR e taxas históricas.

A série CDI utilizada é a SGS 12 do Banco Central do Brasil, diária e expressa em percentual ao dia:

https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados

A lógica deve considerar dias úteis, datas das movimentações e taxas históricas. Não substituir a série histórica por uma taxa fixa atual. Não calcular rendimento antes da data do aporte. Preservar a distinção entre principal, rendimento bruto, impostos, rendimento líquido e saldos bruto/líquido.

A atualização da taxa deve atualizar as projeções e rendimentos correspondentes. Preservar a lógica de saldo-base confirmada pelo proprietário, se existente no código e nos dados.

## 3.7 Investimentos — FIIs

Preservar cadastro de fundos, inclusão e remoção de cotas, compras, vendas, dividendos, edição, exclusão, cotação, preço médio, quantidade, valor de mercado, retorno e projeções de dividendos, conforme a implementação existente.

Quando houver cotação válida disponível, o preço deve ser obtido automaticamente, sem exigir redigitação manual desnecessária. Atualizar valores e projeções correspondentes. Não inventar preço quando a fonte falhar.

A Edge Function atual consulta:

https://capitalagora.com.br/api/ativo/

A fonte e o formato de retorno devem ser revalidados antes de uma migração.

## 3.8 Dashboard de despesas

Preservar gráficos, comparações mensais, categorias, totais, filtros e histórico. A área é prioritariamente analítica e deve evitar alterações financeiras acidentais. Alterações visuais não podem mudar cálculos.

# 4. Interface e experiência

Manter a identidade visual atual: grafite e dourado em elementos de destaque, interface compacta, moderna, organizada, responsiva e legível.

Preservar tema escuro, ocultação de valores, navegação, filtros, telas e comportamento em iPhone e computador.

Evitar excesso de elementos, cartões grandes, informações duplicadas, fundos claros com texto branco, campos desnecessariamente largos e qualquer mudança que prejudique telas pequenas.

Não redesenhar a interface durante uma migração de backend, salvo pedido explícito.

# 5. Armazenamento local e funcionamento offline

O aplicativo utiliza armazenamento local no navegador.

- Chave principal registrada: `financeiro_app_v2`.
- Identificador de sessão registrado: `meu-financeiro-auth-v1`.

O armazenamento local protege alterações feitas no dispositivo antes da sincronização com a nuvem.

Fluxo esperado:
1. Usuário altera dados.
2. Aplicativo atualiza o estado em memória.
3. Persiste localmente.
4. Marca a alteração como pendente.
5. Envia para a nuvem quando houver sessão e conexão.
6. Só remove a pendência após confirmação de gravação remota.

Manter os dados locais pendentes em falhas de conexão. Não substituir dados locais por uma cópia remota antiga. Preservar restauração do estado anterior em falha de gravação local, quando suportada pela implementação.

# 6. Sincronização entre iPhone e computador

A sincronização é requisito central. Ambos os dispositivos devem trabalhar com os mesmos dados.

A implementação atual utiliza armazenamento local, fila de pendências, tentativas automáticas, retentativas com espera progressiva, mesclagem por registro, timestamps, exclusões sincronizadas e verificação posterior da gravação.

Elementos identificados no código:
- Identificadores únicos por registro.
- Campo `_updatedAt`.
- Estrutura `_deleted` para exclusões.
- Comparação de timestamps.
- Mesclagem de registros.
- Controle de escrita baseado em comparação de `updated_at`, semelhante a Compare-And-Swap.
- Verificação posterior da gravação.

Regras obrigatórias:
1. Nunca sobrescrever alteração local pendente com dados remotos antigos.
2. Nunca apagar lançamentos por falha de conexão.
3. Não considerar operação concluída antes da confirmação.
4. Preservar IDs e datas.
5. Sincronizar exclusões e impedir que registros excluídos reapareçam.
6. Evitar duplicidade.
7. Tratar edições simultâneas e conflitos.
8. Manter fila de pendências durante indisponibilidade.
9. Verificar a gravação no destino.
10. Documentar a política de resolução de conflitos.

O Supabase atual utiliza Realtime na tabela principal. O novo backend deve oferecer mecanismo equivalente (WebSocket, subscriptions ou alternativa confiável). Se não houver Realtime, implementar atualização automática por outro mecanismo sem comprometer integridade ou consumo de bateria.

Não substituir a sincronização por uma simples sobrescrita integral da tabela.

# 7. PWA, cache e atualizações

O aplicativo utiliza `sw.js`, com prefixo de cache registrado como `meu-financeiro-shell-`. A versão documentada no backup é v169.

Preservar:
- Instalação como PWA.
- Uso em iPhone e computador.
- Cache do shell e suporte offline.
- Detecção de nova versão.
- Atualização do Service Worker.
- Aviso de atualização obrigatória.
- Bloqueio do aplicativo até o usuário selecionar “Atualizar agora”, conforme a implementação atual.
- Recarregamento após atualização.

Não remover o bloqueio de atualização obrigatória sem autorização. Atualizar o identificador de cache de forma coordenada a cada publicação, sem deixar arquivos incompatíveis em cache.

# 8. Supabase original — referência de infraestrutura

Projeto: Meu Financeiro  
Project ref: `nkjonnyvarduujrifksa`  
Região: `us-east-1`  
PostgreSQL registrado: `17.12`  
Biblioteca frontend: supabase-js v2, carregada por CDN.

Esses dados identificam a infraestrutura antiga. Não reutilizar suas credenciais no novo ambiente. Nunca expor service-role keys, secret keys ou credenciais administrativas no frontend.

## 8.1 Tabela `public.user_finance_data`

Colunas:
- `user_id`: UUID, chave primária e referência ao usuário autenticado.
- `data`: JSONB, dados do aplicativo.
- `updated_at`: TIMESTAMPTZ.

É a tabela principal de sincronização.

Propriedades de dados identificadas no inventário/código incluem:
- `items`
- `cards`
- `budget`
- `budgetUpdatedAt`
- `investments`
- `fiis`
- `cdi`
- `cdiBase`
- `customCategories`
- `deletedCategories`
- `categoryStatus`
- `valeAlimentacao`
- `_deleted`

A estrutura pode evoluir. Preservar campos desconhecidos e compatibilidade futura. Não assumir que a lista acima é exaustiva. Exportar e importar o JSON integral sem perda de precisão, IDs, datas ou propriedades.

## 8.2 Tabela `public.financeiro`

Colunas:
- `user_id`
- `data` (JSONB)
- `updated_at` (TIMESTAMPTZ)

Possui RLS habilitado no inventário. Sua finalidade e uso efetivo devem ser confirmados antes da migração. Não excluir nem mesclar por suposição.

## 8.3 Tabela `private.app_access_users`

Colunas:
- `user_id` (UUID, PK e referência a `auth.users`)
- `is_active` (BOOLEAN, padrão true)
- `created_at` (TIMESTAMPTZ)

Controla a lista de usuários autorizados. Reproduzir a regra de acesso restrito no novo backend, mesmo que exista apenas um usuário.

## 8.4 Tabela `private.finance_data_backups`

Colunas:
- `id` (BIGINT identity, PK)
- `user_id` (UUID)
- `backup_created_at` (TIMESTAMPTZ)
- `source_updated_at` (TIMESTAMPTZ)
- `backup_label` (TEXT)
- `snapshot` (JSONB)

Contém snapshots financeiros sensíveis e deve permanecer privada.

**Pendência de segurança registrada em 20/12/2026:** o inventário indicou RLS desabilitado nesta tabela. Revisar políticas e permissões antes de alterar; não aplicar correção automática sem analisar dependências da rotina de backup.

## 8.5 Funções SQL inventariadas

- `private.is_authorized_app_user()`
- `public.atualizar_cdi_usuario(p_user_id uuid, p_cdi jsonb)`
- `public.can_access_app()`
- `public.verify_finance_backup_secret(p_secret text)`

Recriar suas responsabilidades e garantias no novo ambiente, não necessariamente a mesma sintaxe SQL.

# 9. Segurança e autorização

O inventário de 20/12/2026 registrou:
- RLS habilitado em `public.user_finance_data`.
- Políticas de SELECT, INSERT e UPDATE vinculadas ao próprio `auth.uid()` e à autorização via `private.is_authorized_app_user()`.
- RLS habilitado em `public.financeiro`, com política de proprietário.
- Acesso direto bloqueado em `private.app_access_users`.
- RLS desabilitado em `private.finance_data_backups`, pendência já descrita.

Na migração, reproduzir autenticação, autorização por usuário, isolamento dos registros, proteção de operações administrativas e privacidade dos backups.

Nunca:
- Desabilitar proteções para facilitar desenvolvimento.
- Expor dados financeiros publicamente.
- Colocar credenciais administrativas no HTML ou JavaScript.
- Permitir que um usuário consulte ou altere dados de outro.
- Publicar snapshots financeiros no GitHub público.
- Compartilhar segredos em logs, documentação pública ou prompts.

# 10. Edge Functions e serviços externos

## 10.1 `atualizar-cdi` — versão 7 registrada

Responsabilidades:
- Consultar a série SGS 12 do Banco Central.
- Obter observações recentes.
- Recuperar trechos históricos ausentes desde o primeiro aporte.
- Preservar o histórico já armazenado.
- Buscar apenas datas posteriores à última observação salva.
- Validar datas e taxas.
- Considerar a data brasileira.
- Atualizar o objeto CDI no registro financeiro por meio de `atualizar_cdi_usuario`.

Preservar atualização incremental, recuperação histórica, validações e gravação segura. Não substituir por importação manual ou taxa fixa.

## 10.2 `consultar-cotacoes-fiis` — versão 2 registrada

Responsabilidades:
- Receber lista de tickers.
- Aceitar de 1 a 30 códigos por chamada.
- Normalizar e validar os códigos.
- Consultar Capital Agora.
- Validar ticker, preço positivo e data válida.
- Retornar resultados por ativo, inclusive falhas individuais.
- Validar DY de 12 meses quando fornecido.
- Não inventar preços.

Preservar limites, validações, timeouts, tratamento de erros e formato de resposta ou adaptar o cliente de maneira compatível.

## 10.3 `finance-nightly-backup` — versão 3 registrada

Responsabilidades:
- Aceitar execução POST autenticada por segredo de backup.
- Ler os registros de `public.user_finance_data`.
- Gerar snapshot JSON.
- Salvar no bucket privado `finance-nightly-backups`.
- Usar data local de São Paulo no caminho `daily/YYYY-MM-DD.json`.
- Manter retenção de 30 dias.
- Remover objetos antigos.
- Registrar erros e resultado.

Agendamento registrado: `30 5 * * *` (UTC), correspondente a 02h30 no horário de Brasília quando UTC-3.

Objetos confirmados no inventário:
- `daily/2026-12-18.json`
- `daily/2026-12-19.json`
- `daily/2026-12-20.json`

Snapshot manual também registrado com rótulo `backup-manual-2026-12-19`.

O novo serviço deve preservar execução automática, proteção do segredo, armazenamento privado, retenção e monitoramento.

# 11. Histórico de migrações do Supabase

Migrações registradas:
- `20261218224430` — `restrict_finance_app_to_allowlisted_users`
- `20261218224453` — `deny_direct_access_to_private_allowlist`
- `20261218232445` — `harden_cdi_rpc_with_invoker`
- `20261219013636` — `finance_nightly_backups`
- `20261219013756` — `grant_service_role_finance_backup_read`

Consultar os SQLs originais e o estado atual antes de reproduzir. O nome de uma migração não substitui a leitura de seu conteúdo.

# 12. Backup e restauração

Manter pelo menos:
1. Backup automático independente na nuvem.
2. Exportação manual dos dados pelo aplicativo.
3. Código-fonte e documentação versionados.
4. Procedimento testado de restauração.

O backup deve contemplar todos os dados e campos reais, não apenas uma lista fixa de propriedades.

Antes de restaurar:
- Validar formato e versão do arquivo.
- Verificar integridade.
- Conferir registros, IDs, datas e valores.
- Preservar histórico, exclusões, categorias, CDI, FIIs, Vale e demais campos.
- Fazer backup do destino antes de sobrescrever.
- Nunca executar restauração parcial silenciosa.

# 13. Procedimento obrigatório para futura migração

## Etapa A — Auditoria atualizada

Antes de iniciar, buscar o estado atual do branch de produção e da infraestrutura:
- Código e versão do app.
- Tabelas, colunas, constraints e índices.
- Registros e conteúdo JSON.
- Políticas de segurança.
- Funções SQL.
- Edge Functions e versões.
- Secrets e variáveis necessárias (sem revelar seus valores).
- Buckets e políticas de Storage.
- Agendamentos.
- Autenticação e usuários autorizados.
- Realtime e assinaturas.
- Backups existentes.
- Dependências externas.

Não confiar cegamente neste documento histórico.

## Etapa B — Escolha do destino

Escolher um serviço que ofereça:
- Banco persistente.
- Autenticação.
- Autorização granular.
- API segura.
- Atualizações em tempo real ou mecanismo equivalente.
- Armazenamento privado.
- Execução de funções server-side.
- Agendamento.
- Backup e restauração.
- Logs e monitoramento.

Documentar custos, limites, dependências e riscos antes de decidir.

## Etapa C — Construção do novo backend

Criar tabelas/coleções, índices, regras de acesso, autenticação, APIs, funções CDI, cotações FIIs, backup automático, armazenamento privado e agendamentos.

Manter o formato de dados e contratos de integração sempre que possível. Se houver adaptação, documentar e testar a equivalência.

## Etapa D — Exportação e importação

Fazer backup final da origem e exportar todos os registros. Importar no destino preservando UUIDs, IDs internos, valores, datas, timestamps, JSON completo, histórico, exclusões e relações.

Comparar origem e destino por contagem, identificadores e conteúdo. Não considerar a migração concluída apenas porque a importação retornou sucesso.

## Etapa E — Adaptar o aplicativo

Modificar somente a camada de integração, autenticação e configuração de ambiente necessária.

Preservar HTML, CSS, interface, regras financeiras, cálculos, PWA, Service Worker, filtros, navegação, exportação e restauração.

Não reescrever o aplicativo inteiro sem justificativa técnica e autorização.

## Etapa F — Testes de aceitação

Testar no mínimo:
1. Login, logout e recuperação de sessão.
2. Autorização e isolamento dos dados.
3. Cadastro, edição e exclusão de receitas.
4. Cadastro, edição e exclusão de despesas.
5. Parcelamentos e arredondamento.
6. Valores decimais brasileiros.
7. Categorias personalizadas.
8. Cartões e limites.
9. Vale e acúmulo entre meses.
10. CDI, aportes e resgates.
11. Histórico de taxas CDI e atualização automática.
12. Cálculos e projeções.
13. FIIs, cotas, compras, vendas e dividendos.
14. Atualização de cotações e falhas da fonte.
15. Gráficos e filtros.
16. Backup automático.
17. Exportação e restauração.
18. Funcionamento offline.
19. Sincronização iPhone-computador.
20. Edições simultâneas.
21. Exclusões sincronizadas.
22. Recuperação após falha de internet.
23. Atualização obrigatória do PWA.
24. Layout e responsividade no iPhone e computador.
25. Comparação integral dos dados entre origem e destino.

Registrar evidências dos testes. Distinguir testes automatizados, testes em navegador e testes físicos no iPhone.

## Etapa G — Virada controlada

Não desligar o Supabase no início.

1. Manter origem funcionando.
2. Fazer backup final.
3. Importar os dados mais recentes.
4. Testar leitura e gravação no destino.
5. Testar sincronização e restauração.
6. Validar todos os dados.
7. Fazer a troca de configuração com possibilidade de rollback.
8. Monitorar o funcionamento.
9. Manter a origem preservada até autorização expressa para desativá-la.

# 14. Regras de manutenção e publicação

- Ler o código e as dependências antes de modificar.
- Auditar a infraestrutura real antes de alterar.
- Não presumir que arquivos antigos representam a produção atual.
- Não alterar dados financeiros sem instrução clara.
- Não sobrescrever alterações locais pendentes.
- Não criar outro banco sem necessidade.
- Não expor credenciais ou dados pessoais.
- Não publicar mudanças em produção sem autorização.
- Validar sintaxe, estrutura, fluxos e integridade antes de publicar.
- Depois da publicação, buscar novamente os arquivos e confirmar o conteúdo publicado.
- Testar responsividade e fluxos críticos.
- Não alegar teste físico no iPhone se não foi realizado.
- Explicar limitações antes de entregar.
- O proprietário não deve precisar editar código manualmente.

# 15. Critério de conclusão

A migração só será considerada concluída quando o aplicativo mantiver a mesma experiência e as mesmas funcionalidades, os dados forem conferidos, as regras de segurança estiverem equivalentes ou melhores, a sincronização funcionar nos dispositivos e os backups/restauração tiverem sido testados.

**Resultado esperado:** o mesmo Meu Financeiro, com as mesmas telas, recursos, cálculos, dados, históricos, preferências, regras de acesso, automações, sincronização e experiência. A infraestrutura de armazenamento e sincronização poderá ser diferente, mas o usuário não deverá perder recursos nem perceber mudanças indesejadas.

Antes de qualquer implementação, apresentar auditoria, plano, riscos, estratégia de rollback e testes. Aguardar autorização expressa antes de modificar produção.

---

## Arquivos de referência do backup

- `backup-snapshot/index.html` — código do aplicativo na captura.
- `backup-snapshot/sw.js` — Service Worker na captura.
- `supabase/SCHEMA-INVENTORY-2026-12-20.md` — inventário do schema.
- `supabase/functions/atualizar-cdi/index.ts` — implementação da atualização CDI.
- `supabase/functions/consultar-cotacoes-fiis/index.ts` — implementação de cotações FIIs.
- `supabase/functions/finance-nightly-backup/index.ts` — rotina de backup.
- `BACKUP-MANIFEST.md` — manifesto do backup.
- `README-BACKUP.md` — instruções e limites do backup.

**Aviso:** o backup de código e esta documentação não contêm os dados financeiros, credenciais, usuários/senhas ou segredos. Os dados financeiros estavam armazenados em backups privados do Supabase na data da captura. Uma migração futura exige exportação segura e atualizada desses dados.
