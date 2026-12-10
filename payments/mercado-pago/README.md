# Mercado Pago — assinatura São Paulo Prime (TESTE)

Decisão do Zed (10/12/2026): **Mercado Pago, não Stripe.**

- Preço: **R$ 9,90/mês** (anual R$ 87 à vista), Pix 0,99% ≈ R$ 0,10 → líquido ≈ R$ 9,80
  (taxa conferida em 10/12/2026; pode mudar).
- Pix Automático só para empresas com mais de 6 meses — no lançamento,
  cartão recorrente + Pix mês a mês com lembrete.

## Arquivos

- `preapproval.js` — cria a assinatura recorrente (`/preapproval`,
  `auto_recurring: 1 mês, R$ 9,90, BRL`). Só aceita token `TEST-...`.
- `webhook.js` — esqueleto do webhook que espelha o status no Supabase
  (`subscriptions.status`).

## Status

**Bloqueado: faltam as credenciais de teste.** Criar usuário de teste e
copiar Access Token / Public Key de teste no painel do Mercado Pago
(ver `docs/SETUP.md` §3) e entregar via entrada segura — nunca em chat,
arquivo ou log. Sem elas não dá para criar nem testar a assinatura, e
nenhum produto real foi criado.
