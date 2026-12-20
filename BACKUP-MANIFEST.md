# Backup integral do projeto — Meu Financeiro

Data da captura: 2026-12-20
Branch de backup: backup/full-project-2026-12-20
Branch de produção preservada: main
Versão do app: 169

## Código e publicação
- index.html: cópia exata do branch main no momento do backup.
- sw.js: cópia exata do branch main no momento do backup.
- Repositório original é PUBLIC; este backup contém apenas código e documentação, nunca dados financeiros, tokens ou segredos.

## Supabase
- Projeto: Meu Financeiro
- Project ref: nkjonnyvarduujrifksa
- Região: us-east-1
- PostgreSQL: 17.12
- Tabelas de aplicação: public.user_finance_data, public.financeiro
- Tabelas privadas: private.app_access_users, private.finance_data_backups
- Edge Functions: finance-nightly-backup (v3), atualizar-cdi (v7), consultar-cotacoes-fiis (v2)
- Migrações registradas:
  - 20261218224430 restrict_finance_app_to_allowlisted_users
  - 20261218224453 deny_direct_access_to_private_allowlist
  - 20261218232445 harden_cdi_rpc_with_invoker
  - 20261219013636 finance_nightly_backups
  - 20261219013756 grant_service_role_finance_backup_read

## Backup de dados em nuvem (verificado)
- Bucket privado: finance-nightly-backups
- Objetos confirmados: daily/2026-12-18.json, daily/2026-12-19.json, daily/2026-12-20.json
- Backup mais recente: daily/2026-12-20.json (6.849 bytes, criado em 05:30 UTC)
- Rotina cron ativa: 30 5 * * * (diária)
- A função captura public.user_finance_data e guarda JSON no bucket privado.
- Também existe 1 snapshot manual em private.finance_data_backups, rótulo backup-manual-2026-12-19.

## Limites deste backup
Este branch GitHub não contém dados pessoais/financeiros porque o repositório é público. Os dados estão nos backups privados do Supabase Storage. Não inclui credenciais, senhas, service-role keys, chaves secretas, tokens de sessão nem arquivos privados de autenticação.
