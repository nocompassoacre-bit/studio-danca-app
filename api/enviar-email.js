// api/enviar-email.js
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const {
    to,
    cc,
    bcc,
    replyTo,
    subject,
    preheader,
    text,
    html,
    tema, // 'salao' | 'ballet' | 'auto'
    badge,
    tituloDestaque,
    subtituloDestaque,
    protocolo,
    imagemUrl,
    imagemBase64,
    imagemLegenda,
    ctaTexto,
    ctaUrl,
    ctaSecundarioTexto,
    ctaSecundarioUrl,
    googleCalendarUrl,
    anexos, // Array opcional: [{ name: 'comprovante.pdf', content: 'base64...' }]
    rodapeObservacao,
  } = req.body || {};

  if (!to || !subject || (!text && !html)) {
    return res.status(400).json({
      error: 'Campos obrigatórios ausentes: informe to, subject e text ou html.',
    });
  }

  const apiKey = process.env.VITE_BREVO_API_KEY || process.env.BREVO_API_KEY;
  const senderEmail = process.env.VITE_BREVO_SENDER_EMAIL || process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    return res.status(500).json({
      error: 'Variáveis VITE_BREVO_API_KEY ou VITE_BREVO_SENDER_EMAIL não configuradas na Vercel.',
    });
  }

  // URLs base do projeto
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const siteUrl = host ? `${proto}://${host}` : 'https://studio-danca-app.vercel.app';
  const logoUrl = `${siteUrl}/logo-studio.png`;

  // Detecção automática de tema (Ballet Clássico vs. Dança de Salão)
  const textoBusca = `${tema || ''} ${subject || ''} ${tituloDestaque || ''} ${badge || ''}`.toLowerCase();
  const isBallet =
    tema === 'ballet' ||
    (tema !== 'salao' &&
      (textoBusca.includes('ballet') ||
        textoBusca.includes('balé') ||
        textoBusca.includes('clássico') ||
        textoBusca.includes('sapatilha')));

  // Paleta Editorial de Alta Costura (Sem blocos escuros pesados)
  const paleta = isBallet
    ? {
        nomeTema: 'Ballet Clássico',
        bgExterno: '#FDF7F9',
        cardBg: '#FFFFFF',
        cardBorder: '#F1D8E2',
        cardShadow: '0 14px 38px rgba(140, 59, 88, 0.08)',
        topBar: 'linear-gradient(90deg, #7A2E4B 0%, #D99B9B 50%, #7A2E4B 100%)',
        topBarFallback: '#8C3B58',
        headerBg: '#FFFBFD',
        badgeBg: '#FCEEF3',
        badgeColor: '#8C3B58',
        badgeBorder: '#F3CEDD',
        titleColor: '#361421',
        subtitleColor: '#7D5463',
        ornamentColor: '#C98A9E',
        protocoloBg: '#FDF5F8',
        protocoloColor: '#8C3B58',
        protocoloBorder: '#E8C2D1',
        accentBoxBg: '#FDF8FA',
        accentBoxBorder: '#EDD3DE',
        accentLabelColor: '#8C3B58',
        ctaBg: '#8C3B58',
        ctaColor: '#FFFFFF',
        secCtaBg: '#FFF5F8',
        secCtaColor: '#8C3B58',
        secCtaBorder: '#DFB6C5',
        footerBg: '#FAF0F4',
        footerBorder: '#F1D8E2',
        footerTitle: '#68243D',
        footerText: '#7A5764',
      }
    : {
        nomeTema: 'Dança de Salão',
        bgExterno: '#F6F1EB',
        cardBg: '#FFFFFF',
        cardBorder: '#E5DBD0',
        cardShadow: '0 14px 38px rgba(42, 13, 22, 0.08)',
        topBar: 'linear-gradient(90deg, #4E1022 0%, #C59B5F 50%, #4E1022 100%)',
        topBarFallback: '#5B1428',
        headerBg: '#FFFCF8',
        badgeBg: '#F9F0E8',
        badgeColor: '#6B182F',
        badgeBorder: '#E7D3C1',
        titleColor: '#260B13',
        subtitleColor: '#6E5A52',
        ornamentColor: '#C59B5F',
        protocoloBg: '#FAF5EE',
        protocoloColor: '#5B1428',
        protocoloBorder: '#DEC7A3',
        accentBoxBg: '#FBF9F5',
        accentBoxBorder: '#E9DFD3',
        accentLabelColor: '#6B182F',
        ctaBg: '#5B1428',
        ctaColor: '#FFFFFF',
        secCtaBg: '#FAF4EC',
        secCtaColor: '#5B1428',
        secCtaBorder: '#D4B483',
        footerBg: '#F3ECE2',
        footerBorder: '#E5DBD0',
        footerTitle: '#470E1E',
        footerText: '#6B5A50',
      };

  const escaparHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const removerTagsHtml = (htmlStr) =>
    String(htmlStr || '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  // Normaliza destinatários (aceita string única ou array de strings/objetos)
  const formatarDestinatarios = (dest) => {
    if (!dest) return undefined;
    const lista = Array.isArray(dest) ? dest : [dest];
    const validos = lista
      .map((item) => {
        if (typeof item === 'string') return { email: item.trim() };
        if (item && item.email) return { email: item.email.trim(), name: item.name };
        return null;
      })
      .filter((item) => item && item.email);
    return validos.length > 0 ? validos : undefined;
  };

  // Processamento de imagem embutida (Base64 -> CID) ou URL externa + anexos extras
  const attachments = [];
  let srcImagemFinal = '';

  if (imagemBase64 && typeof imagemBase64 === 'string' && imagemBase64.startsWith('data:image/')) {
    const match = imagemBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      const mime = match[1];
      const base64Limpo = match[2];
      const ext = mime.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
      const nomeArquivoInline = `destaque-studio-${Date.now()}.${ext}`;
      attachments.push({
        name: nomeArquivoInline,
        content: base64Limpo,
      });
      srcImagemFinal = `cid:${nomeArquivoInline}`;
    }
  } else if (imagemUrl && /^https?:\/\//i.test(imagemUrl.trim())) {
    srcImagemFinal = imagemUrl.trim();
  }

  if (Array.isArray(anexos)) {
    anexos.forEach((anexo) => {
      if (anexo?.name && anexo?.content) {
        const conteudoLimpo = String(anexo.content).replace(/^data:[^;]+;base64,/, '');
        attachments.push({
          name: anexo.name,
          content: conteudoLimpo,
        });
      }
    });
  }

  const blocoImagemCorpo = srcImagemFinal
    ? `<div style="margin:0 0 26px 0;text-align:center;">
        <div style="border-radius:14px;overflow:hidden;border:1px solid ${paleta.cardBorder};background-color:${paleta.accentBoxBg};box-shadow:0 4px 16px rgba(0,0,0,0.04);">
          <img src="${srcImagemFinal}" alt="No Compasso Studio de Dança" style="display:block;width:100%;max-height:380px;object-fit:cover;margin:0 auto;" />
          ${
            imagemLegenda
              ? `<div style="padding:11px 16px;font-size:12px;font-style:italic;color:${paleta.accentLabelColor};background-color:${paleta.accentBoxBg};border-top:1px solid ${paleta.accentBoxBorder};">${escaparHtml(
                  imagemLegenda
                )}</div>`
              : ''
          }
        </div>
      </div>`
    : '';

  // Motor inteligente de formatação do corpo do e-mail
  const formatarCorpoHtml = (textoCru) => {
    const linhas = String(textoCru || '').split('\n');
    const blocos = [];

    for (let i = 0; i < linhas.length; i++) {
      const limpa = linhas[i].trim();

      if (!limpa) {
        blocos.push('<div style="height:10px;"></div>');
        continue;
      }

      const segura = escaparHtml(limpa);

      // 1. Caixas de alerta, prazos críticos ou avisos obrigatórios
      if (
        /^(ATENÇÃO|AVISO|IMPORTANTE|⚠️|🚨|Lembrete:|Observação:|Obs\.:)/i.test(limpa)
      ) {
        blocos.push(
          `<div style="background-color:#FFFBEB;border:1px solid #FDE68A;border-left:4px solid #C59B5F;color:#78350F;padding:14px 18px;border-radius:10px;margin:18px 0;font-size:13.5px;line-height:1.58;">${segura}</div>`
        );
        continue;
      }

      // 2. Fichas e campos estruturados (Protocolo, Curso, Horário, Local, Valor, etc.)
      if (
        /^(Protocolo|Edital|Curso|Turma|Modalidade|Candidato\(a\)|Aluno\(a\)|Professor\(a\)|CPF|Dias disponíveis|Dias de aula|Dias|Horário|Data e Horário|Data|Início|Término|Vigência|Local|Endereço|Valor|Forma de Pagamento|Status|Usuário|Login|Link de acesso|📅|📍|💃|🕺|🎶|🎟️|💳):/i.test(
          limpa
        )
      ) {
        const idxDoisPontos = segura.indexOf(':');
        const chave = segura.slice(0, idxDoisPontos + 1);
        const valor = segura.slice(idxDoisPontos + 1);
        blocos.push(
          `<div style="background-color:${paleta.accentBoxBg};border:1px solid ${paleta.accentBoxBorder};border-left:3.5px solid ${paleta.ornamentColor};padding:11px 15px;border-radius:9px;margin:8px 0;font-size:14px;line-height:1.5;color:#292524;"><strong style="color:${paleta.accentLabelColor};font-weight:700;">${chave}</strong>${valor}</div>`
        );
        continue;
      }

      // 3. Subtítulos de seção (linhas curtas terminadas em ':' sem valor na mesma linha)
      if (limpa.endsWith(':') && limpa.length <= 75 && !/^https?:\/\//i.test(limpa)) {
        blocos.push(
          `<h3 style="margin:22px 0 8px 0;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:${paleta.titleColor};border-bottom:1px solid ${paleta.cardBorder};padding-bottom:6px;">${segura}</h3>`
        );
        continue;
      }

      // 4. Itens de lista com marcadores (- , • , * )
      if (/^[-•*]\s+/.test(limpa)) {
        const conteudoItem = escaparHtml(limpa.replace(/^[-•*]\s+/, ''));
        blocos.push(
          `<div style="display:flex;align-items:flex-start;margin:6px 0 6px 6px;font-size:14.5px;line-height:1.65;color:#3F3A36;">
            <span style="color:${paleta.ornamentColor};font-weight:bold;margin-right:10px;">◆</span>
            <span>${conteudoItem}</span>
          </div>`
        );
        continue;
      }

      // 5. Itens numerados (1. , 2. )
      if (/^\d+\.\s+/.test(limpa)) {
        const matchNum = limpa.match(/^(\d+\.)\s+(.*)$/);
        const num = escaparHtml(matchNum[1]);
        const resto = escaparHtml(matchNum[2]);
        blocos.push(
          `<div style="margin:7px 0 7px 6px;font-size:14.5px;line-height:1.65;color:#3F3A36;">
            <strong style="color:${paleta.accentLabelColor};margin-right:6px;">${num}</strong>${resto}
          </div>`
        );
        continue;
      }

      // 6. Links soltos viram botão elegante
      if (/^https?:\/\/\S+$/i.test(limpa)) {
        blocos.push(
          `<div style="margin:22px 0;text-align:center;">
            <a href="${limpa}" target="_blank" style="display:inline-block;background-color:${paleta.ctaBg};color:${paleta.ctaColor};text-decoration:none;font-weight:600;font-size:13.5px;padding:13px 30px;border-radius:9px;letter-spacing:0.5px;">
              Acessar Link
            </a>
          </div>`
        );
        continue;
      }

      // 7. Assinatura institucional automática no final
      if (/^(Atenciosamente,|Cordialmente,|Direção\s*[-—])/i.test(limpa)) {
        blocos.push(
          `<p style="margin:14px 0 4px 0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:15px;color:${paleta.titleColor};">${segura}</p>`
        );
        continue;
      }

      // 8. Parágrafo editorial padrão
      blocos.push(
        `<p style="margin:0 0 12px 0;font-size:15px;line-height:1.75;color:#3F3A36;">${segura}</p>`
      );
    }

    return blocos.join('');
  };

  const badgeTexto = escaparHtml(badge || `No Compasso • ${paleta.nomeTema}`);
  const tituloHeader = escaparHtml(tituloDestaque || subject);
  const subtituloHeader = subtituloDestaque ? escaparHtml(subtituloDestaque) : '';
  const preheaderTexto = escaparHtml(
    preheader || `${tituloDestaque || subject} — No Compasso Studio de Dança`
  );

  const blocoProtocolo = protocolo
    ? `<div style="margin-top:16px;">
        <span style="display:inline-block;background-color:${paleta.protocoloBg};color:${paleta.protocoloColor};font-family:'Courier New',Courier,monospace;font-size:12px;font-weight:700;padding:6px 16px;border-radius:7px;letter-spacing:1px;border:1px solid ${paleta.protocoloBorder};">
          PROTOCOLO Nº ${escaparHtml(protocolo)}
        </span>
      </div>`
    : '';

  const temAlgumCta = ctaTexto || ctaSecundarioTexto || googleCalendarUrl;
  const blocoCta = temAlgumCta
    ? `<div style="text-align:center;margin:28px 0 10px 0;">
        ${
          ctaTexto && ctaUrl
            ? `<a href="${ctaUrl}" target="_blank" style="display:inline-block;background-color:${paleta.ctaBg};color:${paleta.ctaColor};text-decoration:none;font-weight:600;font-size:13.5px;padding:14px 30px;border-radius:9px;letter-spacing:0.4px;margin:5px;">
                ${escaparHtml(ctaTexto)}
              </a>`
            : ''
        }
        ${
          ctaSecundarioTexto && ctaSecundarioUrl
            ? `<a href="${ctaSecundarioUrl}" target="_blank" style="display:inline-block;background-color:${paleta.secCtaBg};color:${paleta.secCtaColor};border:1px solid ${paleta.secCtaBorder};text-decoration:none;font-weight:600;font-size:13px;padding:13px 24px;border-radius:9px;letter-spacing:0.3px;margin:5px;">
                ${escaparHtml(ctaSecundarioTexto)}
              </a>`
            : ''
        }
        ${
          googleCalendarUrl
            ? `<a href="${googleCalendarUrl}" target="_blank" style="display:inline-block;background-color:${paleta.secCtaBg};color:${paleta.secCtaColor};border:1px solid ${paleta.secCtaBorder};text-decoration:none;font-weight:600;font-size:13px;padding:13px 24px;border-radius:9px;letter-spacing:0.3px;margin:5px;">
                📅 Salvar no Google Agenda
              </a>`
            : ''
        }
      </div>`
    : '';

  const whatsappMensagem = encodeURIComponent(
    `Olá! Recebi o e-mail sobre "${subject}" e gostaria de tirar uma dúvida.`
  );

  const templateHtmlProfissional = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escaparHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${paleta.bgExterno};font-family:'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <!-- Preheader oculto para pré-visualização na caixa de entrada -->
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${paleta.bgExterno};">
    ${preheaderTexto}
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.bgExterno};padding:34px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:${paleta.cardBg};border-radius:20px;overflow:hidden;box-shadow:${paleta.cardShadow};border:1px solid ${paleta.cardBorder};">
          
          <!-- Filete superior de gala -->
          <tr>
            <td style="height:6px;background:${paleta.topBar};background-color:${paleta.topBarFallback};"></td>
          </tr>

          <!-- Cabeçalho editorial -->
          <tr>
            <td align="center" style="background-color:${paleta.headerBg};padding:34px 32px 26px 32px;border-bottom:1px solid ${paleta.cardBorder};">
              <img src="${logoUrl}" alt="No Compasso Studio de Dança" width="88" style="display:block;max-width:88px;height:auto;margin:0 auto 16px auto;border-radius:14px;" />
              
              <div style="display:inline-block;background-color:${paleta.badgeBg};border:1px solid ${paleta.badgeBorder};color:${paleta.badgeColor};font-size:10.5px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;padding:5px 15px;border-radius:999px;margin-bottom:14px;">
                ${badgeTexto}
              </div>

              <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.3;font-weight:700;color:${paleta.titleColor};">
                ${tituloHeader}
              </h1>

              ${
                subtituloHeader
                  ? `<p style="margin:8px 0 0 0;font-size:13.5px;line-height:1.5;color:${paleta.subtitleColor};">${subtituloHeader}</p>`
                  : ''
              }

              <!-- Ornamento clássico com losango central -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:16px auto 0 auto;">
                <tr>
                  <td style="width:28px;height:1px;background-color:${paleta.ornamentColor};"></td>
                  <td style="padding:0 8px;font-size:10px;color:${paleta.ornamentColor};line-height:1;">◆</td>
                  <td style="width:28px;height:1px;background-color:${paleta.ornamentColor};"></td>
                </tr>
              </table>

              ${blocoProtocolo}
            </td>
          </tr>

          <!-- Corpo principal da mensagem -->
          <tr>
            <td style="padding:32px 34px 26px 34px;background-color:${paleta.cardBg};">
              ${blocoImagemCorpo}
              ${html ? html : formatarCorpoHtml(text)}
              ${blocoCta}
            </td>
          </tr>

          <!-- Cartão de Atendimento da Secretaria -->
          <tr>
            <td style="padding:0 34px 30px 34px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.accentBoxBg};border:1px solid ${paleta.accentBoxBorder};border-radius:14px;">
                <tr>
                  <td align="center" style="padding:18px 16px;">
                    <div style="font-size:11px;font-weight:700;color:${paleta.accentLabelColor};text-transform:uppercase;letter-spacing:1.4px;margin-bottom:4px;">
                      Secretaria & Atendimento ao Aluno
                    </div>
                    <div style="font-size:12px;color:${paleta.footerText};margin-bottom:12px;">
                      Precisa de ajuda com matrículas, horários ou eventos? Fale com nossa equipe:
                    </div>
                    <a href="https://wa.me/5568999816141?text=${whatsappMensagem}" target="_blank" style="display:inline-block;background-color:#15803D;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;padding:9px 18px;border-radius:7px;margin:3px;">
                      WhatsApp (68) 99981-6141
                    </a>
                    <a href="https://instagram.com/nocompasso.acre" target="_blank" style="display:inline-block;background-color:#FFFFFF;color:${paleta.accentLabelColor};border:1px solid ${paleta.secCtaBorder};text-decoration:none;font-size:12px;font-weight:600;padding:8px 18px;border-radius:7px;margin:3px;">
                      @nocompasso.acre
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Rodapé institucional refinado -->
          <tr>
            <td align="center" style="background-color:${paleta.footerBg};border-top:1px solid ${paleta.footerBorder};padding:24px 28px;color:${paleta.footerText};font-size:12px;line-height:1.7;">
              <strong style="font-family:Georgia,'Times New Roman',serif;color:${paleta.footerTitle};font-size:15px;display:block;margin-bottom:3px;">
                No Compasso Studio de Dança
              </strong>
              Estrada das Placas, 1909 — Rio Branco, Acre<br/>
              <a href="${siteUrl}" style="color:${paleta.footerTitle};text-decoration:underline;font-weight:600;">Acessar Portal do Aluno</a>
              ${
                rodapeObservacao
                  ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid ${paleta.footerBorder};font-size:11px;opacity:0.85;">${escaparHtml(
                      rodapeObservacao
                    )}</div>`
                  : ''
              }
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textoPlanoFinal = (text && String(text).trim()) || removerTagsHtml(html);

  const payloadBrevo = {
    sender: {
      name: 'No Compasso Studio de Dança',
      email: senderEmail,
    },
    to: formatarDestinatarios(to),
    subject: subject,
    textContent: textoPlanoFinal,
    htmlContent: templateHtmlProfissional,
  };

  const ccFormatado = formatarDestinatarios(cc);
  if (ccFormatado) payloadBrevo.cc = ccFormatado;

  const bccFormatado = formatarDestinatarios(bcc);
  if (bccFormatado) payloadBrevo.bcc = bccFormatado;

  if (replyTo) {
    payloadBrevo.replyTo =
      typeof replyTo === 'string' ? { email: replyTo.trim() } : replyTo;
  }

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
