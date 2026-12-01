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
    anexos,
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

  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const siteUrl = host ? `${proto}://${host}` : 'https://studio-danca-app.vercel.app';
  const logoUrl = `${siteUrl}/logo-studio.png`;

  const textoBusca = `${tema || ''} ${subject || ''} ${tituloDestaque || ''} ${badge || ''}`.toLowerCase();
  const isBallet =
    tema === 'ballet' ||
    (tema !== 'salao' &&
      (textoBusca.includes('ballet') ||
        textoBusca.includes('balé') ||
        textoBusca.includes('clássico') ||
        textoBusca.includes('sapatilha')));

  // Paleta fiel à identidade visual da arte (Bordô Imperial, Dourado e Creme Quente)
  const paleta = isBallet
    ? {
        primaria: '#741C3A',
        primariaEscura: '#4E0E24',
        dourado: '#D49A9A',
        douradoClaro: '#ECC5C5',
        fundoExterno: '#F5ECEF',
        fundoCard: '#FBF4F6',
        fundoBox: '#F7E5EB',
        bordaBox: '#DFB6C4',
        textoEscuro: '#36101E',
        textoCorpo: '#4A2B36',
        textoSuave: '#7A5462',
        subtituloHeader: 'Ballet Clássico',
      }
    : {
        primaria: '#6B1329',
        primariaEscura: '#4A0B1B',
        dourado: '#C89B54',
        douradoClaro: '#E6C78A',
        fundoExterno: '#EFE7DF',
        fundoCard: '#F7F0E8',
        fundoBox: '#F3E3CF',
        bordaBox: '#D8B78E',
        textoEscuro: '#340A15',
        textoCorpo: '#472830',
        textoSuave: '#73575C',
        subtituloHeader: 'Comunicado Oficial',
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

  // SVGs inline embutidos como Data URI para funcionar bem no Gmail e clientes modernos
  const svgToDataUri = (svg) =>
    `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;

  // Onda superior bordô e dourada (estilo banner da referência)
  const ondaTopoUri = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 155" width="600" height="155" preserveAspectRatio="none">
      <rect width="600" height="155" fill="${paleta.fundoCard}"/>
      <path d="M0,0 L600,0 L600,118 C470,152 350,82 215,112 C110,135 45,132 0,116 Z" fill="${paleta.dourado}"/>
      <path d="M0,0 L600,0 L600,104 C470,140 350,70 215,100 C110,124 45,120 0,105 Z" fill="${paleta.primaria}"/>
      <path d="M0,0 L420,0 C310,45 180,85 0,98 Z" fill="${paleta.primariaEscura}" opacity="0.55"/>
    </svg>
  `);

  // Onda inferior bordô e dourada (estilo rodapé da referência)
  const ondaRodapeUri = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 54" width="600" height="54" preserveAspectRatio="none">
      <rect width="600" height="54" fill="${paleta.fundoCard}"/>
      <path d="M0,26 C150,4 320,46 470,18 C530,7 570,12 600,20 L600,54 L0,54 Z" fill="${paleta.dourado}"/>
      <path d="M0,34 C150,14 320,52 470,26 C530,15 570,20 600,28 L600,54 L0,54 Z" fill="${paleta.primaria}"/>
    </svg>
  `);

  // Ícone Hero contextual conforme o assunto do e-mail
  const obterSvgHero = () => {
    // Calendário / Agenda / Período / Horário
    if (/(agenda|data|horário|período|cronograma|evento|ensaio|apresentação|espetáculo)/i.test(textoBusca)) {
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="84" height="84">
          <rect x="14" y="20" width="68" height="62" rx="12" fill="#FFFFFF" stroke="${paleta.primaria}" stroke-width="5"/>
          <path d="M14,32 C14,25.4 19.4,20 26,20 L70,20 C76.6,20 82,25.4 82,32 L82,40 L14,40 Z" fill="${paleta.primaria}"/>
          <rect x="28" y="11" width="7" height="16" rx="3.5" fill="${paleta.dourado}"/>
          <rect x="61" y="11" width="7" height="16" rx="3.5" fill="${paleta.dourado}"/>
          <rect x="26" y="49" width="10" height="9" rx="2" fill="${paleta.primaria}"/>
          <rect x="43" y="49" width="10" height="9" rx="2" fill="${paleta.primaria}"/>
          <rect x="60" y="49" width="10" height="9" rx="2" fill="${paleta.dourado}"/>
          <rect x="26" y="64" width="10" height="9" rx="2" fill="${paleta.primaria}"/>
          <rect x="43" y="64" width="10" height="9" rx="2" fill="${paleta.dourado}"/>
          <circle cx="67" cy="70" r="14" fill="${paleta.primaria}" stroke="#FFFFFF" stroke-width="3"/>
          <path d="M67,63 L67,70 L72,73" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
        </svg>
      `);
    }

    // Bolsa / Inscrição / Aprovação / Seleção / Certificado
    if (/(bolsa|inscrição|inscricao|seleção|selecao|resultado|aprovad|matrícula|matricula|edital)/i.test(textoBusca)) {
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="84" height="84">
          <circle cx="48" cy="40" r="26" fill="${paleta.dourado}" stroke="${paleta.primaria}" stroke-width="4.5"/>
          <circle cx="48" cy="40" r="19" fill="#FFFFFF" stroke="${paleta.primaria}" stroke-width="2.5"/>
          <polygon points="48,26 52,35 62,36 55,43 57,52 48,47 39,52 41,43 34,36 44,35" fill="${paleta.primaria}"/>
          <path d="M35,62 L29,85 L42,78 L48,85 L48,65 Z" fill="${paleta.primaria}"/>
          <path d="M61,62 L67,85 L54,78 L48,85 L48,65 Z" fill="${paleta.primariaEscura}"/>
        </svg>
      `);
    }

    // Pagamento / Mensalidade / Ingresso / Financeiro
    if (/(pagamento|mensalidade|fatura|pix|comprovante|ingresso|recibo|boleto)/i.test(textoBusca)) {
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="84" height="84">
          <rect x="14" y="24" width="68" height="48" rx="10" fill="#FFFFFF" stroke="${paleta.primaria}" stroke-width="4.5"/>
          <rect x="14" y="34" width="68" height="12" fill="${paleta.primaria}"/>
          <rect x="23" y="54" width="24" height="7" rx="3.5" fill="${paleta.dourado}"/>
          <circle cx="66" cy="58" r="7" fill="${paleta.primaria}"/>
          <path d="M63,58 L65.5,60.5 L70,55.5" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
      `);
    }

    // Padrão: Megafone de Comunicado / Aviso / Novidade (igual à referência visual)
    return svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="84" height="84">
        <path d="M30,54 L36,75 C37,78 40,79 43,78 L47,76 C49,75 50,72 49,70 L43,52 Z" fill="${paleta.primariaEscura}"/>
        <path d="M22,36 L58,20 L58,64 L22,48 Z" fill="#FFFFFF" stroke="${paleta.primaria}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M16,36 L26,36 L26,48 L16,48 C13,48 11,45.5 11,42 C11,38.5 13,36 16,36 Z" fill="${paleta.primaria}"/>
        <ellipse cx="58" cy="42" rx="6" ry="22" fill="${paleta.dourado}" stroke="${paleta.primaria}" stroke-width="4"/>
        <line x1="71" y1="30" x2="82" y2="23" stroke="${paleta.dourado}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="74" y1="42" x2="86" y2="42" stroke="${paleta.dourado}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="71" y1="54" x2="82" y2="61" stroke="${paleta.dourado}" stroke-width="4.5" stroke-linecap="round"/>
      </svg>
    `);
  };

  // Ícone de calendário pequeno para caixas de destaque (Período, Data, Horário, Protocolo)
  const iconeBoxCalendarioUri = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="44" height="44">
      <rect x="8" y="12" width="44" height="42" rx="8" fill="none" stroke="${paleta.primaria}" stroke-width="3.8"/>
      <line x1="8" y1="23" x2="52" y2="23" stroke="${paleta.primaria}" stroke-width="3.8"/>
      <line x1="20" y1="7" x2="20" y2="16" stroke="${paleta.primaria}" stroke-width="4" stroke-linecap="round"/>
      <line x1="40" y1="7" x2="40" y2="16" stroke="${paleta.primaria}" stroke-width="4" stroke-linecap="round"/>
      <rect x="16" y="29" width="6" height="5" rx="1" fill="${paleta.primaria}"/>
      <rect x="27" y="29" width="6" height="5" rx="1" fill="${paleta.primaria}"/>
      <rect x="38" y="29" width="6" height="5" rx="1" fill="${paleta.primaria}"/>
      <rect x="16" y="39" width="6" height="5" rx="1" fill="${paleta.primaria}"/>
      <rect x="27" y="39" width="6" height="5" rx="1" fill="${paleta.primaria}"/>
      <circle cx="46" cy="46" r="11" fill="${paleta.fundoBox}" stroke="${paleta.primaria}" stroke-width="3.5"/>
      <path d="M46,41 L46,46.5 L50,48.5" fill="none" stroke="${paleta.primaria}" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `);

  // Formata o título principal para destacar a palavra-chave dentro da pílula bordô
  const renderizarTituloHero = (tituloCru) => {
    const limpo = String(tituloCru || '').trim();
    const palavras = limpo.split(/\s+/);

    if (palavras.length <= 1) {
      return `<div style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;font-size:26px;font-weight:800;line-height:1.15;padding:7px 18px;border-radius:11px;">${escaparHtml(
        limpo
      )}</div>`;
    }

    // Se tiver 2 ou 3 palavras (ex: "Aulas Suspensas", "Inscrição Confirmada", "Bolsa Aprovada"), destaca a 2ª palavra
    const primeiraLinha = escaparHtml(palavras[0]);
    const palavraDestaque = escaparHtml(palavras[1]);
    const restante = palavras.slice(2).join(' ');

    return `
      <div style="font-size:27px;font-weight:800;line-height:1.15;color:${paleta.textoEscuro};letter-spacing:-0.4px;margin-bottom:6px;">
        ${primeiraLinha}
      </div>
      <div style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;font-size:26px;font-weight:800;line-height:1.15;padding:6px 18px;border-radius:11px;letter-spacing:-0.3px;">
        ${palavraDestaque}
      </div>
      ${
        restante
          ? `<div style="font-size:16px;font-weight:500;line-height:1.35;color:${paleta.textoCorpo};margin-top:8px;">${escaparHtml(
              restante
            )}</div>`
          : ''
      }
    `;
  };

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
    ? `<div style="margin:0 0 22px 0;text-align:center;">
        <div style="border-radius:14px;overflow:hidden;border:1.5px solid ${paleta.bordaBox};background-color:#FFFFFF;">
          <img src="${srcImagemFinal}" alt="No Compasso Studio de Dança" style="display:block;width:100%;max-height:360px;object-fit:cover;margin:0 auto;" />
          ${
            imagemLegenda
              ? `<div style="padding:10px 14px;font-size:12px;font-style:italic;color:${paleta.primaria};background-color:${paleta.fundoBox};border-top:1px solid ${paleta.bordaBox};">${escaparHtml(
                  imagemLegenda
                )}</div>`
              : ''
          }
        </div>
      </div>`
    : '';

  // Motor inteligente de formatação do corpo
  const formatarCorpoHtml = (textoCru) => {
    const linhas = String(textoCru || '').split('\n');
    const blocos = [];

    for (let i = 0; i < linhas.length; i++) {
      const limpa = linhas[i].trim();

      if (!limpa) {
        blocos.push('<div style="height:8px;"></div>');
        continue;
      }

      const segura = escaparHtml(limpa);

      // Saudação inicial em destaque vinho (ex: "Olá, alunas e alunos!" ou "Olá, Maria!")
      if (i <= 2 && /^(Olá|Oi|Prezad[oa]|Car[oa]|Querid[oa])/i.test(limpa) && limpa.length <= 75) {
        blocos.push(
          `<p style="margin:0 0 14px 0;font-size:17px;font-weight:700;color:${paleta.primaria};">${segura}</p>`
        );
        continue;
      }

      // Fechamento caloroso (ex: "Agradecemos a compreensão...", "Conte conosco...")
      if (/^(Agradecemos|Contamos com|Nos vemos|Esperamos por)/i.test(limpa) && limpa.length <= 95) {
        blocos.push(
          `<p style="margin:18px 0 10px 0;font-size:15.5px;font-weight:700;color:${paleta.primaria};">${segura}</p>`
        );
        continue;
      }

      // Assinatura final em itálico (ex: "Equipe No Compasso", "Atenciosamente,")
      if (/^(Equipe No Compasso|Atenciosamente|Cordialmente|Direção)/i.test(limpa)) {
        blocos.push(
          `<p style="margin:12px 0 4px 0;font-size:15px;font-style:italic;font-weight:700;color:${paleta.textoEscuro};">${segura}</p>`
        );
        continue;
      }

      // Caixa de destaque estilo "Período da suspensão" da imagem (para datas, protocolos, horários, cursos, locais)
      if (
        /^(Período|Protocolo|Edital|Curso|Turma|Modalidade|Candidato\(a\)|Aluno\(a\)|Professor\(a\)|Dias disponíveis|Dias de aula|Dias|Horário|Data e Horário|Data|Início|Término|Vigência|Local|Endereço|Valor|Forma de Pagamento|Status|Login|Usuário|📅|📍|💃|🕺|🎶|🎟️|💳):/i.test(
          limpa
        )
      ) {
        const idxDoisPontos = segura.indexOf(':');
        const rotulo = segura.slice(0, idxDoisPontos + 1);
        const valor = segura.slice(idxDoisPontos + 1).trim();

        blocos.push(`
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.fundoBox};border:1.5px solid ${paleta.bordaBox};border-radius:13px;margin:14px 0;">
            <tr>
              <td width="64" align="center" valign="middle" style="padding:14px 6px 14px 14px;">
                <img src="${iconeBoxCalendarioUri}" alt="" width="42" height="42" style="display:block;width:42px;height:42px;" />
              </td>
              <td valign="middle" style="padding:14px 16px 14px 8px;">
                <div style="font-size:13px;font-weight:600;color:${paleta.primaria};margin-bottom:2px;">
                  ${rotulo}
                </div>
                <div style="font-size:18px;font-weight:800;color:${paleta.textoEscuro};line-height:1.25;">
                  ${valor}
                </div>
              </td>
            </tr>
          </table>
        `);
        continue;
      }

      // Caixas de alerta / observação
      if (/^(ATENÇÃO|AVISO|IMPORTANTE|⚠️|🚨|Lembrete:|Observação:|Obs\.:)/i.test(limpa)) {
        blocos.push(
          `<div style="background-color:#FFF9EB;border:1.5px solid ${paleta.dourado};border-left:5px solid ${paleta.primaria};color:${paleta.textoEscuro};padding:13px 16px;border-radius:11px;margin:14px 0;font-size:14px;line-height:1.55;">${segura}</div>`
        );
        continue;
      }

      // Subtítulos curtos terminados em ':'
      if (limpa.endsWith(':') && limpa.length <= 75 && !/^https?:\/\//i.test(limpa)) {
        blocos.push(
          `<h3 style="margin:20px 0 8px 0;font-size:16px;font-weight:800;color:${paleta.primaria};border-bottom:1.5px solid ${paleta.bordaBox};padding-bottom:5px;">${segura}</h3>`
        );
        continue;
      }

      // Listas com marcadores
      if (/^[-•*]\s+/.test(limpa)) {
        const conteudoItem = escaparHtml(limpa.replace(/^[-•*]\s+/, ''));
        blocos.push(
          `<div style="margin:6px 0 6px 4px;font-size:15px;line-height:1.6;color:${paleta.textoCorpo};">
            <span style="color:${paleta.primaria};font-weight:900;margin-right:8px;">•</span>${conteudoItem}
          </div>`
        );
        continue;
      }

      // Listas numeradas
      if (/^\d+\.\s+/.test(limpa)) {
        const matchNum = limpa.match(/^(\d+\.)\s+(.*)$/);
        blocos.push(
          `<div style="margin:7px 0 7px 4px;font-size:15px;line-height:1.6;color:${paleta.textoCorpo};">
            <strong style="color:${paleta.primaria};margin-right:6px;">${escaparHtml(
            matchNum[1]
          )}</strong>${escaparHtml(matchNum[2])}
          </div>`
        );
        continue;
      }

      // Links soltos
      if (/^https?:\/\/\S+$/i.test(limpa)) {
        blocos.push(
          `<div style="margin:20px 0;text-align:center;">
            <a href="${limpa}" target="_blank" style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:13px 28px;border-radius:10px;">
              Acessar Link
            </a>
          </div>`
        );
        continue;
      }

      // Parágrafo comum
      blocos.push(
        `<p style="margin:0 0 12px 0;font-size:15.5px;line-height:1.65;color:${paleta.textoCorpo};">${segura}</p>`
      );
    }

    return blocos.join('');
  };

  const barraSuperiorTexto = escaparHtml(badge || paleta.subtituloHeader);
  const tituloPrincipal = tituloDestaque || subject;
  const subtituloPrincipal = subtituloDestaque ? escaparHtml(subtituloDestaque) : '';
  const preheaderTexto = escaparHtml(
    preheader || `${tituloPrincipal} — No Compasso Studio de Dança`
  );

  const blocoProtocolo = protocolo
    ? `<div style="margin-top:12px;">
        <span style="display:inline-block;background-color:${paleta.fundoBox};color:${paleta.primaria};font-family:'Courier New',Courier,monospace;font-size:12px;font-weight:800;padding:5px 14px;border-radius:8px;border:1px solid ${paleta.bordaBox};letter-spacing:0.8px;">
          PROTOCOLO Nº ${escaparHtml(protocolo)}
        </span>
      </div>`
    : '';

  const temAlgumCta = ctaTexto || ctaSecundarioTexto || googleCalendarUrl;
  const blocoCta = temAlgumCta
    ? `<div style="text-align:center;margin:24px 0 8px 0;">
        ${
          ctaTexto && ctaUrl
            ? `<a href="${ctaUrl}" target="_blank" style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:13px 28px;border-radius:10px;margin:4px;">
                ${escaparHtml(ctaTexto)}
              </a>`
            : ''
        }
        ${
          ctaSecundarioTexto && ctaSecundarioUrl
            ? `<a href="${ctaSecundarioUrl}" target="_blank" style="display:inline-block;background-color:${paleta.fundoBox};color:${paleta.primaria};border:1.5px solid ${paleta.bordaBox};text-decoration:none;font-weight:700;font-size:13.5px;padding:12px 22px;border-radius:10px;margin:4px;">
                ${escaparHtml(ctaSecundarioTexto)}
              </a>`
            : ''
        }
        ${
          googleCalendarUrl
            ? `<a href="${googleCalendarUrl}" target="_blank" style="display:inline-block;background-color:${paleta.fundoBox};color:${paleta.primaria};border:1.5px solid ${paleta.bordaBox};text-decoration:none;font-weight:700;font-size:13.5px;padding:12px 22px;border-radius:10px;margin:4px;">
                📅 Salvar na Agenda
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
<body style="margin:0;padding:0;background-color:${paleta.fundoExterno};font-family:'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${paleta.fundoExterno};">
    ${preheaderTexto}
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.fundoExterno};padding:24px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:${paleta.fundoCard};border-radius:18px;overflow:hidden;box-shadow:0 12px 34px rgba(52,10,21,0.12);">

          <!-- Top Bar Institucional -->
          <tr>
            <td style="background-color:${paleta.primariaEscura};padding:10px 24px;border-bottom:1px solid rgba(255,255,255,0.12);">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left" style="font-size:11.5px;color:#F8EFE6;font-weight:500;">
                    No Compasso Studio de Dança &nbsp;|&nbsp; <strong style="color:${paleta.douradoClaro};">${barraSuperiorTexto}</strong>
                  </td>
                  <td align="right" style="font-size:11px;">
                    <a href="${siteUrl}" target="_blank" style="color:#F8EFE6;text-decoration:underline;">Portal do Aluno</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Cabeçalho com Ondas Bordô & Dourado -->
          <tr>
            <td style="background-color:${paleta.primaria};background-image:url('${ondaTopoUri}');background-size:100% 100%;background-repeat:no-repeat;padding:24px 28px 42px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="76" valign="middle">
                    <img src="${logoUrl}" alt="No Compasso Studio de Dança" width="68" style="display:block;width:68px;height:auto;border-radius:12px;" />
                  </td>
                  <td valign="middle" style="padding-left:14px;">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:28px;line-height:1.05;color:#FFFFFF;font-weight:700;">
                      No Compasso
                    </div>
                    <div style="font-size:11px;letter-spacing:3.2px;text-transform:uppercase;color:${paleta.douradoClaro};margin-top:4px;font-weight:600;">
                      STUDIO DE DANÇA
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Seção Hero: Símbolo Contextual + Divisor Dourado + Título com Pílula Bordô -->
          <tr>
            <td style="padding:10px 32px 22px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="98" align="center" valign="middle" style="padding-right:16px;">
                    <img src="${obterSvgHero()}" alt="" width="84" height="84" style="display:block;width:84px;height:84px;margin:0 auto;" />
                  </td>
                  <td width="2" style="background-color:${paleta.dourado};"></td>
                  <td valign="middle" style="padding-left:20px;">
                    ${renderizarTituloHero(tituloPrincipal)}
                    ${
                      subtituloPrincipal
                        ? `<div style="font-size:14.5px;color:${paleta.textoCorpo};margin-top:6px;line-height:1.4;">${subtituloPrincipal}</div>`
                        : ''
                    }
                    ${blocoProtocolo}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Corpo da Mensagem -->
          <tr>
            <td style="padding:8px 34px 24px 34px;">
              ${blocoImagemCorpo}
              ${html ? html : formatarCorpoHtml(text)}
              ${blocoCta}
            </td>
          </tr>

          <!-- Onda de Transição para o Rodapé -->
          <tr>
            <td style="line-height:0;font-size:0;background-color:${paleta.fundoCard};">
              <img src="${ondaRodapeUri}" alt="" width="600" style="display:block;width:100%;height:46px;" />
            </td>
          </tr>

          <!-- Rodapé Institucional Vinho com Contatos e Lema -->
          <tr>
            <td align="center" style="background-color:${paleta.primaria};padding:12px 24px 26px 24px;color:#FFFFFF;">
              <div style="font-size:12px;line-height:1.8;color:#F8EFE6;margin-bottom:12px;">
                <a href="https://instagram.com/nocompasso.acre" target="_blank" style="color:#FFFFFF;text-decoration:none;font-weight:600;">
                  📷 @nocompasso.acre
                </a>
                &nbsp;&nbsp;<span style="color:${paleta.dourado};">|</span>&nbsp;&nbsp;
                <a href="https://wa.me/5568999816141" target="_blank" style="color:#FFFFFF;text-decoration:none;font-weight:600;">
                  💬 (68) 99981-6141
                </a>
                &nbsp;&nbsp;<span style="color:${paleta.dourado};">|</span>&nbsp;&nbsp;
                <span>📍 Estrada das Placas, 1909 — Rio Branco/AC</span>
              </div>

              <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:22px;color:${paleta.douradoClaro};letter-spacing:0.3px;">
                Juntos, seguimos dançando!
              </div>

              ${
                rodapeObservacao
                  ? `<div style="margin-top:12px;font-size:11px;color:#E7D4D8;opacity:0.85;">${escaparHtml(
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
