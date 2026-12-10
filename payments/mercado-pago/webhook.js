// Mercado Pago — webhook de assinatura (esqueleto, servidor)
// Recebe notificações do Mercado Pago e espelha o status em
// public.subscriptions (Supabase, via service_role — nunca no app).
//
// Eventos relevantes: preapproval.created / updated — status:
// authorized -> active, paused, cancelled.
// O que fazer aqui (ordem):
//  1. Validar a assinatura do webhook (MERCADO_PAGO_WEBHOOK_SECRET).
//  2. Buscar o preapproval na API do Mercado Pago (não confiar só no body).
//  3. Upsert em subscriptions por preapproval_id:
//     status: authorized|active|paused|cancelled, current_period_start/end.
//  4. Responder 200 rápido; reprocessar depois se o Supabase falhar.
// Nunca guardar cartão, token de cartão ou access token no banco.

export async function handleMercadoPagoWebhook({ body, supabaseAdmin }) {
  const type = body?.type;
  const preapprovalId = body?.data?.id;
  if (type !== 'preapproval' || !preapprovalId) return { ignored: true };
  // TODO: fetch https://api.mercadopago.com/preapproval/:id com o
  // access token de TESTE, validar, e então:
  // await supabaseAdmin.from('subscriptions').upsert({
  //   preapproval_id: preapprovalId,
  //   status: mapMpStatus(fetched.status),
  //   current_period_start: fetched.auto_recurring?.start_date ?? null,
  //   current_period_end: fetched.auto_recurring?.end_date ?? null,
  //   updated_at: new Date().toISOString(),
  // }, { onConflict: 'preapproval_id' });
  return { ignored: false, preapprovalId, todo: 'fetch + upsert (ver TODO acima)' };
}
