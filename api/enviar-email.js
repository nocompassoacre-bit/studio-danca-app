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
    imagemUrl,
    imagemBase64,
    imagemLegenda,
    ctaTexto,
    ctaUrl,
    googleCalendarUrl, // Novo: botão opcional para salvar aula na agenda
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

  const textoBusca = `${tema || ''} ${subject || ''} ${tituloDestaque || ''} ${badge || ''}`.toLowerCase();
  const isBallet =
    tema === 'ballet' ||
    (tema !== 'salao' &&
      (textoBusca.includes('ballet') || textoBusca.includes('balé') || textoBusca.includes('clássico')));

  // Paleta Editorial: Elegância, calor e movimento (sem blocos escuros pesados)
  const paleta = isBallet
    ? {
        nomeTema: 'Ballet Clássico',
        bgExterno: '#FDF8FA',       // Off-white rosado suave
        cardBg: '#FFFFFF',
        cardBorder: '#F2DCE4',      // Rosé delicado
        topBar: 'linear-gradient(90deg, #8C3B58 0%, #D99B9B 50%, #8C3B58 100%)',
        topBarFallback: '#8C3B58',
        headerBg: '#FFFBFD',
        badgeBg: '#FCEEF3',
        badgeColor: '#8C3B58',
        badgeBorder: '#F3D1DE',
        titleColor: '#3B1825',
        ornamentColor: '#C98A9E',
        protocoloBg: '#FDF6F8',
        protocoloColor: '#8C3B58',
        protocoloBorder: '#EBC6D4',
        accentBoxBg: '#FDF8FA',
        accentBoxBorder: '#EED5DF',
        accentLabelColor: '#8C3B58',
        ctaBg: '#8C3B58',
        ctaColor: '#FFFFFF',
        secCtaBg: '#FDF6F8',
        secCtaColor: '#8C3B58',
        secCtaBorder: '#DFB6C5',
        footerBg: '#FAF1F4',
        footerBorder: '#F2DCE4',
        footerTitle: '#6E2942',
        footerText: '#7D5A67',
      }
    : {
        nomeTema: 'Dança de Salão',
        bgExterno: '#F7F3EE',       // Creme quente / papel algodão
        cardBg: '#FFFFFF',
        cardBorder: '#E6DDD2',      // Champanhe suave
        topBar: 'linear-gradient(90deg, #5B1428 0%, #C59B5F 50%, #5B1428 100%)',
        topBarFallback: '#5B1428',
        headerBg: '#FFFCF9',
        badgeBg: '#F9F1EB',
        badgeColor: '#6B182F',
        badgeBorder: '#E8D5C4',
        titleColor: '#2A0D16',      // Bordô quase espresso (leitura nobre)
        ornamentColor: '#C59B5F',   // Ouro velho / latão
        protocoloBg: '#FAF6F0',
        protocoloColor: '#5B1428',
        protocoloBorder: '#DFC9A6',
        accentBoxBg: '#FBF9F6',
        accentBoxBorder: '#EAE0D5',
        accentLabelColor: '#6B182F',
        ctaBg: '#5B1428',           // Vinho bordô clássico
        ctaColor: '#FFFFFF',
        secCtaBg: '#FAF5EE',
        secCtaColor: '#5B1428',
        secCtaBorder: '#D4B483',
        footerBg: '#F4EDE4',
        footerBorder: '#E6DDD2',
        footerTitle: '#4A1020',
        footerText: '#6E5D53',
      };

  const escaparHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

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
    ? `<div style="margin:0 0 24px 0;text-align:center;">
        <div style="border-radius:14px;overflow:hidden;border:1px solid ${paleta.cardBorder};background-color:${paleta.accentBoxBg};">
          <img src="${srcImagemFinal}" alt="No Compasso Studio de Dança" style="display:block;width:100%;max-height:360px;object-fit:cover;margin:0 auto;" />
          ${
            imagemLegenda
              ? `<div style="padding:10px 16px;font-size:12px;font-style:italic;color:${paleta.accentLabelColor};background-color:${paleta.accentBoxBg};border-top:1px solid ${paleta.accentBoxBorder};">${escaparHtml(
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

        // Alertas e lembretes importantes
        if (
          limpa.startsWith('ATENÇÃO') ||
          limpa.startsWith('⚠️') ||
          limpa.startsWith('Lembrete:')
        ) {
          return `<div style="background-color:#FFFBEB;border-left:3px solid #C59B5F;color:#78350F;padding:12px 16px;border-radius:8px;margin:16px 0;font-size:13.5px;line-height:1.5;">${segura}</div>`;
        }

        // Linhas estruturadas (Curso, Dias, Horário, Protocolo, Local, etc.)
        if (
          /^(Protocolo|Curso|Turma|Modalidade|Candidato\(a\)|Aluno\(a\)|CPF|Dias disponíveis|Dias de aula|Dias|Horário|Data e Horário|Início|Local|Usuário|Link de acesso|📅|📍|💃|🕺|🎶):?/i.test(
            limpa
          )
        ) {
          const idxDoisPontos = segura.indexOf(':');
          if (idxDoisPontos > -1) {
            const chave = segura.slice(0, idxDoisPontos + 1);
            const valor = segura.slice(idxDoisPontos + 1);
            return `<div style="background-color:${paleta.accentBoxBg};border-left:3px solid ${paleta.ornamentColor};border-top:1px solid ${paleta.accentBoxBorder};border-right:1px solid ${paleta.accentBoxBorder};border-bottom:1px solid ${paleta.accentBoxBorder};padding:10px 14px;border-radius:8px;margin:8px 0;font-size:13.5px;color:#292524;"><strong style="color:${paleta.accentLabelColor};font-weight:700;">${chave}</strong>${valor}</div>`;
          }
        }

        // Links soltos viram botão elegante
        if (/^https?:\/\/\S+$/i.test(limpa)) {
          return `<div style="margin:20px 0;text-align:center;"><a href="${limpa}" target="_blank" style="display:inline-block;background-color:${paleta.ctaBg};color:${paleta.ctaColor};text-decoration:none;font-weight:600;font-size:13px;padding:13px 28px;border-radius:8px;letter-spacing:0.5px;">Acessar Agora</a></div>`;
        }

        return `<p style="margin:0 0 11px 0;font-size:15px;line-height:1.72;color:#3F3A36;">${segura}</p>`;
      })
      .join('');
  };

  const badgeTexto = escaparHtml(badge || `No Compasso • ${paleta.nomeTema}`);
  const tituloHeader = escaparHtml(tituloDestaque || subject);

  const blocoProtocolo = protocolo
    ? `<div style="margin-top:14px;">
        <span style="display:inline-block;background-color:${paleta.protocoloBg};color:${paleta.protocoloColor};font-size:11.5px;font-weight:700;padding:5px 14px;border-radius:6px;letter-spacing:0.8px;border:1px solid ${paleta.protocoloBorder};">
          REGISTRO Nº ${escaparHtml(protocolo)}
        </span>
      </div>`
    : '';

  const blocoCta =
    ctaTexto || googleCalendarUrl
      ? `<div style="text-align:center;margin:26px 0 8px 0;">
          ${
            ctaTexto && ctaUrl
              ? `<a href="${ctaUrl}" target="_blank" style="display:inline-block;background-color:${paleta.ctaBg};color:${paleta.ctaColor};text-decoration:none;font-weight:600;font-size:13.5px;padding:13px 28px;border-radius:8px;letter-spacing:0.4px;margin:4px;">
                  ${escaparHtml(ctaTexto)}
                </a>`
              : ''
          }
          ${
            googleCalendarUrl
              ? `<a href="${googleCalendarUrl}" target="_blank" style="display:inline-block;background-color:${paleta.secCtaBg};color:${paleta.secCtaColor};border:1px solid ${paleta.secCtaBorder};text-decoration:none;font-weight:600;font-size:13px;padding:12px 22px;border-radius:8px;letter-spacing:0.3px;margin:4px;">
                  📅 Adicionar ao Google Agenda
                </a>`
              : ''
          }
        </div>`
      : '';

  const templateHtmlProfissional = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escaparHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${paleta.bgExterno};font-family:'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.bgExterno};padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:${paleta.cardBg};border-radius:18px;overflow:hidden;box-shadow:0 10px 30px rgba(42,13,22,0.06);border:1px solid ${paleta.cardBorder};">
          
          <!-- Filete superior elegante -->
          <tr>
            <td style="height:5px;background:${paleta.topBar};background-color:${paleta.topBarFallback};"></td>
          </tr>

          <!-- Cabeçalho editorial leve -->
          <tr>
            <td align="center" style="background-color:${paleta.headerBg};padding:32px 30px 24px 30px;border-bottom:1px solid ${paleta.cardBorder};">
              <img src="${logoUrl}" alt="No Compasso Studio de Dança" width="84" style="display:block;max-width:84px;height:auto;margin:0 auto 14px auto;border-radius:12px;" />
              
              <div style="display:inline-block;background-color:${paleta.badgeBg};border:1px solid ${paleta.badgeBorder};color:${paleta.badgeColor};font-size:10.5px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;padding:5px 14px;border-radius:999px;margin-bottom:12px;">
                ${badgeTexto}
              </div>

              <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;font-weight:700;color:${paleta.titleColor};">
                ${tituloHeader}
              </h1>

              <!-- Ornamento sutil -->
              <div style="margin:14px auto 0 auto;width:48px;height:2px;background-color:${paleta.ornamentColor};border-radius:2px;"></div>

              ${blocoProtocolo}
            </td>
          </tr>

          <!-- Corpo da mensagem -->
          <tr>
            <td style="padding:30px 32px 24px 32px;background-color:${paleta.cardBg};">
              ${blocoImagemCorpo}
              ${html || formatarCorpoHtml(text)}
              ${blocoCta}
            </td>
          </tr>

          <!-- Bloco discreto de atendimento -->
          <tr>
            <td style="padding:0 32px 28px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.accentBoxBg};border:1px solid ${paleta.accentBoxBorder};border-radius:12px;">
                <tr>
                  <td align="center" style="padding:16px;">
                    <div style="font-size:11px;font-weight:700;color:${paleta.accentLabelColor};text-transform:uppercase;letter-spacing:1.2px;margin-bottom:10px;">
                      Dúvidas? Fale com a Secretaria
                    </div>
                    <a href="https://wa.me/5568999816141" target="_blank" style="display:inline-block;background-color:#15803D;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;padding:8px 16px;border-radius:6px;margin:3px;">
                      WhatsApp (68) 99981-6141
                    </a>
                    <a href="https://instagram.com/nocompasso.acre" target="_blank" style="display:inline-block;background-color:#FFFFFF;color:${paleta.accentLabelColor};border:1px solid ${paleta.secCtaBorder};text-decoration:none;font-size:12px;font-weight:600;padding:7px 16px;border-radius:6px;margin:3px;">
                      @nocompasso.acre
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Rodapé refinado -->
          <tr>
            <td align="center" style="background-color:${paleta.footerBg};border-top:1px solid ${paleta.footerBorder};padding:22px 24px;color:${paleta.footerText};font-size:12px;line-height:1.65;">
              <strong style="font-family:Georgia,'Times New Roman',serif;color:${paleta.footerTitle};font-size:14.5px;display:block;margin-bottom:3px;">
                No Compasso Studio de Dança
              </strong>
              Estrada das Placas, 1909 — Rio Branco, Acre<br/>
              <a href="${siteUrl}" style="color:${paleta.footerTitle};text-decoration:underline;font-weight:600;">Acessar Portal do Aluno</a>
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
      name: 'No Compasso Studio de Dança',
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
