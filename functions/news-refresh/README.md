# Edge Function — refresh de notícias (esqueleto)

Em produção o refresh de notícias do protótipo vira uma Edge Function
agendada no Supabase (cron), chamando uma API de IA com chave própria —
custo por resumo, não mais pelo Muse.

## Regras (as mesmas do protótipo, para o custo ficar previsível)

- Fontes: Google News RSS, feed oficial, ESPN, TheSportsDB.
- Teto por rodada: **máx. 6 resumos novos na feed principal e 4 por seção**.
- Dedupe por `link` (`news_items.link` é unique — um link, uma linha).
- Imagem: só para itens novos — imagem do feed quando houver, senão
  `og:image`/`twitter:image` da matéria; baixar os bytes para o Storage
  do Supabase, nunca hotlink. Sem imagem, card tipográfico, sem inventar foto.
- Manter: manchete, resumo original, fonte e link.
- Cadência inicial: 1x/dia (07:34, como o cron atual). Medir 2–3 rodadas
  antes de pensar em 2h em 2h — o Zed está de olho no consumo de tokens.

## O que falta

- Projeto Supabase criado (bloqueado — ver docs/SETUP.md).
- Chave de IA própria (a definir: provedor + teto de gasto mensal).
- Criar a função com `supabase functions new news-refresh` e agendar
  com `pg_cron` ou Scheduled Edge Function.
