# TrendHub — Cleanup instructions

Precauções iniciais:

- Faça backup antes de qualquer alteração (Supabase Dashboard → Table Editor → Export).
- Teste cada bloco `SELECT`/`DELETE` em modo de leitura antes de executar.
- Não remova objetos em `auth` ou altere roles sem entender implicações.

Opções para executar as queries:

1) Supabase Dashboard (SQL Editor)

  - Abra o seu projeto no Supabase.
  - Vá em `SQL` → `New query`.
  - Cole o conteúdo do arquivo `supabase/cleanup.sql` ou o bloco que deseja executar.
  - Clique em `RUN`.

2) Usando psql (CLI)

  - Exporte sua DATABASE_URL localmente (obtenha em Project Settings → Database → Connection string)

  ```bash
  export DATABASE_URL="postgresql://<user>:<pass>@<host>:5432/<db>"
  psql "$DATABASE_URL" -f ./supabase/cleanup.sql
  ```

3) Usando Supabase CLI

  - Instale e/autentique o `supabase` CLI e use `supabase db remote set` para apontar.
  - Rode `supabase db query --file supabase/cleanup.sql` (consulte a doc da CLI para sintaxe exata).

Recomendações ao executar:

- Comece pela seção "3) SELECTIVE CLEANUP" para remover órfãos, revise contagens com `SELECT count(*) ... WHERE ...`.
- Se quer começar do zero, use a seção "1) FULL WIPE".
- Depois de deletes massivos, rode a seção "2) RESET ALL SEQUENCES".
- Se tiver comunidades que deseja manter, atualize a lista em "4) KEEP ONLY ESSENTIAL COMMUNITIES" antes de rodar.

Verificação pós-limpeza:

- Execute consultas simples para conferir:
  - `SELECT count(*) FROM public.notifications;`
  - `SELECT count(*) FROM public.messages;`
  - `SELECT count(*) FROM public.communities;`

Suporte adicional:

- Posso gerar um script Node.js que execute esses blocos com confirmação interativa e logs.
- Posso também ajustar a lista de comunidades essenciais se você me passar os nomes.
