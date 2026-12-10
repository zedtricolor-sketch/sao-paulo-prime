// Mercado Pago — assinatura de teste R$ 4,90/mês (preapproval)
// ESQUELETO — não executa sozinho: precisa das credenciais de TESTE
// (MERCADO_PAGO_ACCESS_TOKEN=TEST-...) via variável de ambiente.
// Nunca colar chave no código, nunca cobrar de verdade nesta fase.
// Docs: https://www.mercadopago.com.br/developers/pt/docs/subscriptions
//
// Fluxo: app chama POST /api/mp-subscribe (servidor) -> cria preapproval
// com init_point -> usuário (de teste) aprova no Mercado Pago ->
// webhook (webhook.js) marca subscriptions.status no Supabase.

const MP_BASE = 'https://api.mercadopago.com';

// Cria a assinatura recorrente de teste. `payerEmail` = e-mail do usuário
// de teste do Mercado Pago. `backUrl` = volta para o app após aprovar.
export async function createTestPreapproval({ accessToken, payerEmail, backUrl }) {
  if (!accessToken || !accessToken.startsWith('TEST-')) {
    throw new Error('Use apenas credenciais de TESTE (TEST-...).');
  }
  const res = await fetch(`${MP_BASE}/preapproval`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': `sp-prime-${Date.now()}`,
    },
    body: JSON.stringify({
      reason: 'São Paulo Prime — assinatura mensal (TESTE)',
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        transaction_amount: 4.9,
        currency_id: 'BRL',
      },
      payer_email: payerEmail,
      back_url: backUrl || 'https://saopauloprime.pages.dev/assinatura',
      status: 'pending',
    }),
  });
  if (!res.ok) throw new Error(`Mercado Pago ${res.status}: ${await res.text()}`);
  const data = await res.json();
  // data.id = preapproval_id (guardar em subscriptions.preapproval_id)
  // data.init_point = URL para o usuário aprovar a assinatura
  return { preapprovalId: data.id, initPoint: data.init_point, status: data.status };
}
