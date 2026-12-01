export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const {
    to,
    subject,
    text,
    html,
    tema, // 'salao' | 'ballet' | 'auto'
    badge,
    tituloDestaque,
    protocolo,
    imagemUrl, // URL pública opcional
    imagemBase64, // DataURL (data:image/jpeg;base64,...) opcional do upload local
    imagemLegenda,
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

  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const siteUrl = host ? `${proto}://${host}` : 'https://studio-danca-app.vercel.app';
  const logoUrl = `${siteUrl}/logo-studio.png`;

  // Detecta automaticamente se é Ballet ou Dança de Salão caso 'tema' não seja enviado explicitamente
  const textoBusca = `${tema || ''} ${subject || ''} ${tituloDestaque || ''} ${badge || ''}`.toLowerCase();
  const isBallet =
    tema === 'ballet' ||
    (tema !== 'salao' &&
      (textoBusca.includes('ballet') || textoBusca.includes('balé') || textoBusca.includes('clássico')));

  // Paletas oficiais:
  // Dança de Salão: Vinho (#3B0215), Marsala (#7A1C38) e Prata (#CBD5E1 / #E2E8F0)
  // Ballet: Marsala (#882D4C), Rosa (#E17A9D) e Rosa Clarinho (#FFF5F8 / #FCE7F3)
  const paleta = isBallet
    ? {
        nomeTema: 'Ballet Clássico',
        bgExterno: '#FDF2F6',
        cardBg: '#FFFFFF',
        cardBorder: '#F9A8D4',
        topBar: 'linear-gradient(90deg, #882D4C 0%, #F472B6 50%, #FBCFE8 100%)',
        topBarFallback: '#E17A9D',
        headerBg: 'linear-gradient(135deg, #882D4C 0%, #C0567B 55%, #E895B2 100%)',
        headerFallback: '#9D3B5C',
        headerBadgeColor: '#FFE4E6',
        headerTitleColor: '#FFFFFF',
        protocoloBg: '#FFF1F5',
        protocoloColor: '#882D4C',
        accentBoxBg: '#FFF5F8',
        accentBoxBorder: '#F9A8D4',
        accentLabelColor: '#882D4C',
        ctaBg: 'linear-gradient(90deg, #882D4C 0%, #D95B87 100%)',
        ctaFallback: '#B8446C',
        ctaColor: '#FFFFFF',
        contactBg: '#FFF1F5',
        contactBorder: '#FBCFE8',
        contactTitleColor: '#882D4C',
        footerBg: '#6E213C',
        footerText: '#FCE7F3',
        footerLink: '#F9A8D4',
      }
    : {
        nomeTema: 'Dança de Salão',
        bgExterno: '#1E1B1E',
        cardBg: '#FFFFFF',
        cardBorder: '#CBD5E1',
        topBar: 'linear-gradient(90deg, #3B0215 0%, #94A3B8 50%, #7A1C38 100%)',
        topBarFallback: '#94A3B8',
        headerBg: 'linear-gradient(135deg, #2D0210 0%, #580822 50%, #7A1C38 100%)',
        headerFallback: '#4A041C',
        headerBadgeColor: '#E2E8F0', // Prata claro
        headerTitleColor: '#FFFFFF',
        protocoloBg: '#E2E8F0', // Prata
        protocoloColor: '#2D0210',
        accentBoxBg: '#F8FAFC', // Prata suave
        accentBoxBorder: '#CBD5E1', // Borda prata
        accentLabelColor: '#580822', // Marsala
        ctaBg: 'linear-gradient(90deg, #3B0215 0%, #7A1C38 100%)',
        ctaFallback: '#580822',
        ctaColor: '#F8FAFC',
        contactBg: '#F1F5F9', // Prata claro
        contactBorder: '#CBD5E1',
        contactTitleColor: '#3B0215',
        footerBg: '#23020D',
        footerText: '#CBD5E1', // Prata
        footerLink: '#F8FAFC',
      };

  const escaparHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  // Trata imagem enviada via upload (Base64) como anexo inline CID ou URL externa
  const attachments = [];
  let srcImagemFinal = '';

  if (imagemBase64 && typeof imagemBase64 === 'string' && imagemBase64.startsWith('data:image/')) {
    const match = imagemBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      const mime = match[1];
      const base64Limpo = match[2];
      const ext = mime.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
      const nomeArquivoInline = `destaque-studio.${ext}`;
      attachments.push({
        name: nomeArquivoInline,
        content: base64Limpo,
      });
      srcImagemFinal = `cid:${nomeArquivoInline}`;
    }
  } else if (imagemUrl && /^https?:\/\//i.test(imagemUrl.trim())) {
    srcImagemFinal = imagemUrl.trim();
  }

  const blocoImagemCorpo = srcImagemFinal
    ? `<div style="margin:0 0 22px 0;text-align:center;">
        <div style="border-radius:16px;overflow:hidden;border:2px solid ${paleta.cardBorder};background-color:${paleta.accentBoxBg};">
          <img src="${srcImagemFinal}" alt="Destaque Studio de Dança No Compasso" style="display:block;width:100%;max-height:360px;object-fit:cover;margin:0 auto;" />
          ${
            imagemLegenda
              ? `<div style="padding:10px 14px;font-size:12px;font-weight:600;color:${paleta.accentLabelColor};background-color:${paleta.accentBoxBg};border-top:1px solid ${paleta.accentBoxBorder};">${escaparHtml(
                  imagemLegenda
                )}</div>`
              : ''
          }
        </div>
      </div>`
    : '';

  const formatarCorpoHtml = (textoCru) => {
    const linhas = String(textoCru || '').split('\n');
    return linhas
      .map((linha) => {
        const limpa = linha.trim();
        if (!limpa) return '<div style="height:10px;"></div>';

        const segura = escaparHtml(limpa);

        if (
          limpa.startsWith('ATENÇÃO') ||
          limpa.startsWith('⚠️') ||
          limpa.startsWith('Lembrete:')
        ) {
          return `<div style="background-color:#FEF3C7;border-left:4px solid #D97706;color:#78350F;padding:12px 15px;border-radius:10px;margin:14px 0;font-size:13px;font-weight:700;">${segura}</div>`;
        }

        if (
          /^(Protocolo|Candidato\(a\)|CPF|Dias disponíveis|Data e Horário|Local|Usuário|Link de acesso|📅|📍):?/i.test(
            limpa
          )
        ) {
          const idxDoisPontos = segura.indexOf(':');
          if (idxDoisPontos > -1) {
            const chave = segura.slice(0, idxDoisPontos + 1);
            const valor = segura.slice(idxDoisPontos + 1);
            return `<div style="background-color:${paleta.accentBoxBg};border:1px solid ${paleta.accentBoxBorder};padding:10px 14px;border-radius:10px;margin:7px 0;font-size:13px;color:#1F2937;"><strong style="color:${paleta.accentLabelColor};">${chave}</strong>${valor}</div>`;
          }
        }

        if (/^https?:\/\/\S+$/i.test(limpa)) {
          return `<div style="margin:16px 0;text-align:center;"><a href="${limpa}" target="_blank" style="display:inline-block;background:${paleta.ctaBg};background-color:${paleta.ctaFallback};color:${paleta.ctaColor};text-decoration:none;font-weight:700;font-size:13px;padding:13px 26px;border-radius:999px;text-transform:uppercase;letter-spacing:0.6px;">Acessar Link Exclusivo</a></div>`;
        }

        return `<p style="margin:0 0 9px 0;font-size:14.5px;line-height:1.68;color:#27272A;">${segura}</p>`;
      })
      .join('');
  };

  const badgeTexto = escaparHtml(badge || `Comunicado Oficial • ${paleta.nomeTema}`);
  const tituloHeader = escaparHtml(tituloDestaque || subject);
  const blocoProtocolo = protocolo
    ? `<div style="display:inline-block;background-color:${paleta.protocoloBg};color:${paleta.protocoloColor};font-family:monospace;font-size:12px;font-weight:800;padding:6px 16px;border-radius:999px;margin-top:12px;letter-spacing:0.6px;border:1px solid ${paleta.cardBorder};">PROTOCOLO: ${escaparHtml(
        protocolo
      )}</div>`
    : '';

  const blocoCta =
    ctaTexto && ctaUrl
      ? `<div style="text-align:center;margin:24px 0 8px 0;">
          <a href="${ctaUrl}" target="_blank" style="display:inline-block;background:${paleta.ctaBg};background-color:${paleta.ctaFallback};color:${paleta.ctaColor};text-decoration:none;font-weight:700;font-size:13px;padding:13px 30px;border-radius:999px;text-transform:uppercase;letter-spacing:0.6px;">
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
<body style="margin:0;padding:0;background-color:${paleta.bgExterno};font-family:'Segoe UI',Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.bgExterno};padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:${paleta.cardBg};border-radius:22px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,0.18);border:1px solid ${paleta.cardBorder};">
          
          <!-- FAIXA METÁLICA / ROSA SUPERIOR -->
          <tr>
            <td style="height:7px;background:${paleta.topBar};background-color:${paleta.topBarFallback};"></td>
          </tr>

          <!-- CABEÇALHO IMERSIVO -->
          <tr>
            <td align="center" style="background:${paleta.headerBg};background-color:${paleta.headerFallback};padding:32px 26px 30px 26px;">
              <div style="display:inline-block;padding:6px;border-radius:18px;background-color:#FFFFFF;box-shadow:0 6px 18px rgba(0,0,0,0.22);margin-bottom:14px;border:2px solid ${paleta.cardBorder};">
                <img src="${logoUrl}" alt="No Compasso Studio de Dança" width="90" style="display:block;max-width:90px;height:auto;border-radius:12px;" />
              </div>
              <div style="font-size:11px;font-weight:800;letter-spacing:2.2px;text-transform:uppercase;color:${paleta.headerBadgeColor};margin-bottom:8px;">
                ${badgeTexto}
              </div>
              <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:800;color:${paleta.headerTitleColor};">
                ${tituloHeader}
              </h1>
              ${blocoProtocolo}
            </td>
          </tr>

          <!-- CORPO DO E-MAIL + FOTO OPCIONAL -->
          <tr>
            <td style="padding:28px 28px 22px 28px;background-color:${paleta.cardBg};">
              ${blocoImagemCorpo}
              ${html || formatarCorpoHtml(text)}
              ${blocoCta}
            </td>
          </tr>

          <!-- BLOCO DE CONTATO RÁPIDO -->
          <tr>
            <td style="padding:0 28px 26px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.contactBg};border:1px solid ${paleta.contactBorder};border-radius:16px;">
                <tr>
                  <td align="center" style="padding:18px 16px;">
                    <div style="font-size:11px;font-weight:800;color:${paleta.contactTitleColor};text-transform:uppercase;letter-spacing:1px;margin-bottom:10px;">
                      Atendimento & Secretaria
                    </div>
                    <a href="https://wa.me/5568999816141" target="_blank" style="display:inline-block;background-color:#16A34A;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:9px 18px;border-radius:999px;margin:3px;">
                      WhatsApp: (68) 99981-6141
                    </a>
                    <a href="https://instagram.com/nocompasso.acre" target="_blank" style="display:inline-block;background:${paleta.ctaBg};background-color:${paleta.ctaFallback};color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:9px 18px;border-radius:999px;margin:3px;">
                      @nocompasso.acre
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- RODAPÉ INSTITUCIONAL -->
          <tr>
            <td align="center" style="background-color:${paleta.footerBg};padding:22px 20px;color:${paleta.footerText};font-size:11.5px;line-height:1.6;">
              <strong style="color:#FFFFFF;font-size:13.5px;display:block;margin-bottom:3px;letter-spacing:0.3px;">
                No Compasso Studio de Dança
              </strong>
              Estrada das Placas, 1909 — Rio Branco, Acre<br/>
              <a href="${siteUrl}" style="color:${paleta.footerLink};text-decoration:underline;font-weight:600;">Acessar Portal Oficial</a>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const payloadBrevo = {
    sender: {
      name: 'Studio de Dança No Compasso',
      email: senderEmail,
    },
    to: [{ email: to }],
    subject: subject,
    textContent: text,
    htmlContent: templateHtmlProfissional,
  };

  if (attachments.length > 0) {
    payloadBrevo.attachment = attachments;
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify(payloadBrevo),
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
