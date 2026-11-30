export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const {
    to,
    subject,
    text,
    html,
    badge,
    tituloDestaque,
    protocolo,
    ctaTexto,
    ctaUrl,
  } = req.body || {};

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

  // Descobre automaticamente o domínio do site na Vercel para carregar a logo oficial
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const siteUrl = host ? `${proto}://${host}` : 'https://studio-danca-app.vercel.app';
  const logoUrl = `${siteUrl}/logo-studio.png`;

  const escaparHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  // Formata cada linha do texto com destaque visual para datas, locais, protocolos e alertas
  const formatarCorpoHtml = (textoCru) => {
    const linhas = String(textoCru || '').split('\n');
    return linhas
      .map((linha) => {
        const limpa = linha.trim();
        if (!limpa) return '<div style="height:10px;"></div>';

        const segura = escaparHtml(limpa);

        // Caixas de alerta / atenção
        if (
          limpa.startsWith('ATENÇÃO') ||
          limpa.startsWith('⚠️') ||
          limpa.startsWith('Lembrete:')
        ) {
          return `<div style="background-color:#FEF3C7;border-left:4px solid #D97706;color:#78350F;padding:12px 14px;border-radius:8px;margin:12px 0;font-size:13px;font-weight:700;">${segura}</div>`;
        }

        // Linhas de destaque (Protocolo, Data, Local, Usuário, Link)
        if (
          /^(Protocolo|Candidato\(a\)|CPF|Dias disponíveis|Data e Horário|Local|Usuário|Link de acesso|📅|📍):?/i.test(
            limpa
          )
        ) {
          const idxDoisPontos = segura.indexOf(':');
          if (idxDoisPontos > -1) {
            const chave = segura.slice(0, idxDoisPontos + 1);
            const valor = segura.slice(idxDoisPontos + 1);
            return `<div style="background-color:#FFF5F8;border:1px solid #FBCFE8;padding:9px 13px;border-radius:8px;margin:6px 0;font-size:13px;color:#1F2937;"><strong style="color:#4A041C;">${chave}</strong>${valor}</div>`;
          }
        }

        // Links clicáveis
        if (/^https?:\/\/\S+$/i.test(limpa)) {
          return `<div style="margin:14px 0;text-align:center;"><a href="${limpa}" target="_blank" style="display:inline-block;background-color:#D81B60;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;padding:12px 24px;border-radius:999px;text-transform:uppercase;letter-spacing:0.5px;">Acessar Link Exclusivo</a></div>`;
        }

        return `<p style="margin:0 0 8px 0;font-size:14px;line-height:1.65;color:#27272A;">${segura}</p>`;
      })
      .join('');
  };

  const badgeTexto = escaparHtml(badge || 'Comunicado Oficial');
  const tituloHeader = escaparHtml(tituloDestaque || subject);
  const blocoProtocolo = protocolo
    ? `<div style="display:inline-block;background-color:#D81B60;color:#FFFFFF;font-family:monospace;font-size:12px;font-weight:700;padding:5px 14px;border-radius:999px;margin-top:10px;letter-spacing:0.5px;">PROTOCOLO: ${escaparHtml(
        protocolo
      )}</div>`
    : '';

  const blocoCta =
    ctaTexto && ctaUrl
      ? `<div style="text-align:center;margin:24px 0 8px 0;">
          <a href="${ctaUrl}" target="_blank" style="display:inline-block;background:linear-gradient(90deg,#4A041C 0%,#D81B60 100%);background-color:#D81B60;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;padding:13px 28px;border-radius:999px;text-transform:uppercase;letter-spacing:0.6px;">
            ${escaparHtml(ctaTexto)}
          </a>
        </div>`
      : '';

  const templateHtmlProfissional = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escaparHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F3EFF1;font-family:'Segoe UI',Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F3EFF1;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:20px;overflow:hidden;box-shadow:0 8px 24px rgba(74,4,28,0.10);border:1px solid #F3D1DC;">
          
          <!-- FAIXA SUPERIOR -->
          <tr>
            <td style="height:6px;background:linear-gradient(90deg,#4A041C 0%,#D81B60 50%,#4A041C 100%);background-color:#D81B60;"></td>
          </tr>

          <!-- CABEÇALHO VINHO COM LOGOTIPO -->
          <tr>
            <td align="center" style="background:linear-gradient(135deg,#4A041C 0%,#7A0930 100%);background-color:#4A041C;padding:30px 24px 28px 24px;">
              <img src="${logoUrl}" alt="No Compasso Studio de Dança" width="96" style="display:block;max-width:96px;height:auto;margin:0 auto 14px auto;border-radius:14px;background-color:#FFFFFF;padding:6px;" />
              <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#F9A8D4;margin-bottom:6px;">
                ${badgeTexto}
              </div>
              <h1 style="margin:0;font-size:21px;line-height:1.3;font-weight:800;color:#FFFFFF;">
                ${tituloHeader}
              </h1>
              ${blocoProtocolo}
            </td>
          </tr>

          <!-- CORPO DO E-MAIL -->
          <tr>
            <td style="padding:28px 28px 22px 28px;background-color:#FFFFFF;">
              ${html || formatarCorpoHtml(text)}
              ${blocoCta}
            </td>
          </tr>

          <!-- BLOCO DE CONTATO RÁPIDO -->
          <tr>
            <td style="padding:0 28px 24px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FDF2F6;border:1px solid #FBCFE8;border-radius:14px;">
                <tr>
                  <td align="center" style="padding:16px;">
                    <div style="font-size:12px;font-weight:700;color:#4A041C;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px;">
                      Fale com a Secretaria do Studio
                    </div>
                    <a href="https://wa.me/5568999816141" target="_blank" style="display:inline-block;background-color:#16A34A;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:8px 16px;border-radius:999px;margin:3px;">
                      WhatsApp: (68) 99981-6141
                    </a>
                    <a href="https://instagram.com/nocompasso.acre" target="_blank" style="display:inline-block;background-color:#D81B60;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:8px 16px;border-radius:999px;margin:3px;">
                      @nocompasso.acre
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- RODAPÉ ESCURO INSTITUCIONAL -->
          <tr>
            <td align="center" style="background-color:#2D0210;padding:22px 20px;color:#FBCFE8;font-size:11px;line-height:1.6;">
              <strong style="color:#FFFFFF;font-size:13px;display:block;margin-bottom:2px;">
                No Compasso Studio de Dança
              </strong>
              Estrada das Placas, 1909 — Rio Branco, Acre<br/>
              <a href="${siteUrl}" style="color:#F472B6;text-decoration:none;font-weight:600;">Acessar Portal do Studio</a>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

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
        htmlContent: templateHtmlProfissional,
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
