const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export interface TransactionalEmail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export function isTransactionalEmailConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() &&
    process.env.EMAIL_FROM?.trim()
  );
}

/**
 * Sends transactional mail through Resend. Never logs API keys, recipient,
 * reset tokens, or provider response bodies that may contain private data.
 */
export async function sendTransactionalEmail(message: TransactionalEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    throw new Error('E-mail transacional não configurado (RESEND_API_KEY/EMAIL_FROM).');
  }

  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text, html: message.html })
  });

  if (!response.ok) {
    // Avoid propagating provider response bodies into logs or API responses.
    throw new Error(`Falha do provedor de e-mail transacional (HTTP ${response.status}).`);
  }
}
