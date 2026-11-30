export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const { to, subject, text, html } = req.body || {};

  if (!to || !subject || (!text && !html)) {
    return res.status(400).json({ error: 'Campos to, subject e text/html são obrigatórios.' });
  }

  const apiKey = process.env.VITE_BREVO_API_KEY || process.env.BREVO_API_KEY;
  const senderEmail = process.env.VITE_BREVO_SENDER_EMAIL || process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    return res.status(500).json({
      error: 'Variáveis VITE_BREVO_API_KEY ou VITE_BREVO_SENDER_EMAIL não encontradas na Vercel.',
    });
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender: {
          name: 'Studio de Dança No Compasso',
          email: senderEmail,
        },
        to: [{ email: to }],
        subject: subject,
        textContent: text,
        htmlContent: html || `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #222;">${text.replace(/\n/g, '<br/>')}</div>`,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Erro na API do Brevo:', data);
      return res.status(response.status).json({
        error: data.message || 'Erro ao enviar e-mail pelo Brevo.',
      });
    }

    return res.status(200).json({ ok: true, messageId: data.messageId });
  } catch (err) {
    console.error('Falha de conexão com Brevo:', err);
    return res.status(500).json({ error: err.message });
  }
}
