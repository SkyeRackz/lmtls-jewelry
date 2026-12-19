export async function notifyAssistance({ id, productId }, env = process.env, send = fetch) {
  const delivery = { dashboard: 'delivered', webhook: 'not_configured', email: 'not_configured' };
  const attempt = async (channel, url, headers, body) => {
    try {
      const response = await send(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
      delivery[channel] = response.ok ? 'delivered' : 'failed';
    } catch { delivery[channel] = 'failed'; }
  };
  // Contact details remain in the authenticated queue, not notification payloads.
  await Promise.all([
    env.SUPPORT_WEBHOOK_URL ? attempt('webhook', env.SUPPORT_WEBHOOK_URL,
      env.SUPPORT_WEBHOOK_TOKEN ? { Authorization: `Bearer ${env.SUPPORT_WEBHOOK_TOKEN}` } : {},
      { event: 'assistance.created', requestId: id, productId: productId || null }) : null,
    env.RESEND_API_KEY && env.SUPPORT_EMAIL_FROM && env.SUPPORT_EMAIL_TO ? attempt('email', 'https://api.resend.com/emails',
      { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Idempotency-Key': `assistance-${id}` },
      { from: env.SUPPORT_EMAIL_FROM, to: [env.SUPPORT_EMAIL_TO], subject: 'LMTLS customer assistance request', text: `Request ${id} is waiting in the authenticated owner dashboard.` }) : null,
  ]);
  return delivery;
}
