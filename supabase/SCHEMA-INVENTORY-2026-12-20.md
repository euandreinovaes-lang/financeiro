# Inventário do schema Supabase — 2026-12-20

Projeto: Meu Financeiro
Project ref: nkjonnyvarduujrifksa
PostgreSQL 17.12

## Tabelas da aplicação

### public.user_finance_data
- user_id uuid NOT NULL (PK)
- data jsonb NOT NULL DEFAULT '{}'
- updated_at timestamptz NOT NULL DEFAULT now()
- RLS habilitado.
- Políticas: SELECT, INSERT e UPDATE restritas ao próprio auth.uid() e a usuário autorizado pela função private.is_authorized_app_user().

### public.financeiro
- user_id uuid NOT NULL (PK)
- data jsonb NOT NULL
- updated_at timestamptz NOT NULL DEFAULT now()
- RLS habilitado; política "somente o dono".

### private.app_access_users
- user_id uuid NOT NULL (PK)
- is_active boolean NOT NULL DEFAULT true
- created_at timestamptz NOT NULL DEFAULT now()
- Política bloqueia acesso direto.

### private.finance_data_backups
- id bigint identity (PK)
- user_id uuid NOT NULL
- backup_created_at timestamptz NOT NULL DEFAULT now()
- source_updated_at timestamptz NOT NULL
- backup_label text NOT NULL
- snapshot jsonb NOT NULL

## Funções de banco capturadas
- private.is_authorized_app_user()
- public.atualizar_cdi_usuario(p_user_id uuid, p_cdi jsonb)
- public.can_access_app()
- public.verify_finance_backup_secret(p_secret text)

## Migrações registradas
- 20261218224430 restrict_finance_app_to_allowlisted_users
- 20261218224453 deny_direct_access_to_private_allowlist
- 20261218232445 harden_cdi_rpc_with_invoker
- 20261219013636 finance_nightly_backups
- 20261219013756 grant_service_role_finance_backup_read

## Segurança — ação necessária
A verificação do Supabase reportou RLS desabilitado em private.finance_data_backups (nível crítico). Não alterei automaticamente para não interromper a rotina existente. É necessário revisar políticas e permissões antes de habilitar RLS. O snapshot contém dados financeiros; mantenha acesso restrito.

## Escopo
Este documento registra o schema de aplicação e as políticas visíveis no momento da captura. Não é um dump binário integral do cluster Supabase e não inclui usuários/senhas, tokens, segredos do Vault, chaves API nem dados financeiros.
