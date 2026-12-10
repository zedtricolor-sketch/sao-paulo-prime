# Supabase

- `schema.sql` — tabelas + RLS. Rodar no SQL Editor do projeto novo.
- Tabelas: `profiles`, `lineups`, `mural_messages`, `reports`,
  `subscriptions`, `news_items`, `push_subscriptions`.
- RLS ligado em todas. Escrita de `subscriptions` e `news_items` só via
  `service_role` (webhook do Mercado Pago / Edge Function de notícias).
- Projeto ainda não criado — ver `docs/SETUP.md` §1.
