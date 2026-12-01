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

  // Paleta fiel à arte de referência (Bordô Imperial, Dourado Metálico, Detalhe Esmeralda e Creme Quente)
  const paleta = isBallet
    ? {
        primaria: '#6E1432',
        primariaEscura: '#47091D',
        primariaMedia: '#8B1E41',
        dourado: '#D49A9A',
        douradoClaro: '#F0CACA',
        detalheOnda: '#8B3A56',
        fundoExterno: '#F3EAE8',
        fundoCard: '#F8F1EE',
        fundoBox: '#F5E4E8',
        bordaBox: '#DFB6C4',
        textoEscuro: '#3B0816',
        textoCorpo: '#3D1D24',
        textoSuave: '#7A5462',
        subtituloHeader: 'Comunicado Importante',
      }
    : {
        primaria: '#660D24',
        primariaEscura: '#420615',
        primariaMedia: '#871633',
        dourado: '#C99A4E',
        douradoClaro: '#E5C384',
        detalheOnda: '#17545B', // Detalhe esmeralda/petróleo sutil presente nas curvas da arte
        fundoExterno: '#ECE4DC',
        fundoCard: '#F7EFE8',
        fundoBox: '#F4E3CE',
        bordaBox: '#D4B082',
        textoEscuro: '#3D0714',
        textoCorpo: '#3A1920',
        textoSuave: '#73575C',
        subtituloHeader: 'Comunicado Importante',
      };

  const escaparHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Converte **texto** em negrito bordô escuro e destaca palavras-chave importantes
  const formatarNegritosInline = (textoEscapado) => {
    return textoEscapado
      .replace(/\*\*(.+?)\*\*/g, `<strong style="color:${paleta.textoEscuro};font-weight:800;">$1</strong>`)
      .replace(
        /\b(suspensas|suspenso|canceladas|confirmada|aprovada|aprovado|obrigatório|importante|atenção)\b/gi,
        `<strong style="color:${paleta.textoEscuro};font-weight:800;">$1</strong>`
      );
  };

  const removerTagsHtml = (htmlStr) =>
    String(htmlStr || '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  // SVG Inline para o Banner Superior (funciona diretamente no HTML sem ser bloqueado como data-uri)
  const svgOndaTopo = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 150" width="100%" height="150" preserveAspectRatio="none" style="display:block;width:100%;height:150px;">
      <defs>
        <linearGradient id="gradBordoTopo" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${paleta.primariaEscura}"/>
          <stop offset="55%" stop-color="${paleta.primaria}"/>
          <stop offset="100%" stop-color="${paleta.primariaMedia}"/>
        </linearGradient>
        <linearGradient id="gradDourado" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${paleta.dourado}"/>
          <stop offset="50%" stop-color="${paleta.douradoClaro}"/>
          <stop offset="100%" stop-color="${paleta.dourado}"/>
        </linearGradient>
      </defs>
      <rect width="600" height="150" fill="${paleta.fundoCard}"/>
      <!-- Faixa dourada inferior da onda -->
      <path d="M0,0 L600,0 L600,122 C495,152 385,78 245,112 C135,138 55,132 0,115 Z" fill="url(#gradDourado)"/>
      <!-- Detalhe esmeralda/petróleo sutil no canto direito igual à arte -->
      <path d="M445,82 C505,72 555,86 600,104 L600,116 C550,102 495,88 445,82 Z" fill="${paleta.detalheOnda}" opacity="0.88"/>
      <!-- Onda principal bordô -->
      <path d="M0,0 L600,0 L600,102 C495,138 385,64 245,98 C135,124 55,118 0,102 Z" fill="url(#gradBordoTopo)"/>
      <!-- Brilho diagonal suave no topo -->
      <path d="M0,0 L390,0 C295,48 165,86 0,98 Z" fill="#FFFFFF" opacity="0.04"/>
    </svg>
  `;

  // SVG Inline para a Onda de Transição do Rodapé
  const svgOndaRodape = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 58" width="100%" height="58" preserveAspectRatio="none" style="display:block;width:100%;height:58px;">
      <defs>
        <linearGradient id="gradDouradoRodape" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${paleta.dourado}"/>
          <stop offset="50%" stop-color="${paleta.douradoClaro}"/>
          <stop offset="100%" stop-color="${paleta.dourado}"/>
        </linearGradient>
      </defs>
      <rect width="600" height="58" fill="${paleta.fundoCard}"/>
      <!-- Curva dourada -->
      <path d="M0,26 C145,2 315,48 465,18 C525,6 568,12 600,22 L600,58 L0,58 Z" fill="url(#gradDouradoRodape)"/>
      <!-- Detalhe esmeralda/petróleo sutil à direita -->
      <path d="M450,24 C510,12 560,18 600,30 L600,42 C555,32 505,24 450,24 Z" fill="${paleta.detalheOnda}" opacity="0.9"/>
      <!-- Curva bordô -->
      <path d="M0,35 C145,12 315,54 465,26 C525,14 568,20 600,30 L600,58 L0,58 Z" fill="${paleta.primaria}"/>
    </svg>
  `;

  // Ícone Hero contextual renderizado como SVG inline limpo
  const obterSvgHeroInline = () => {
    // Calendário / Agenda / Período / Horário
    if (/(agenda|data|horário|período|cronograma|evento|ensaio|apresentação|espetáculo)/i.test(textoBusca)) {
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="88" height="88" style="display:block;margin:0 auto;">
          <rect x="14" y="20" width="70" height="64" rx="13" fill="#FFFFFF" stroke="${paleta.primaria}" stroke-width="5"/>
          <path d="M14,33 C14,25.8 19.8,20 27,20 L71,20 C78.2,20 84,25.8 84,33 L84,41 L14,41 Z" fill="${paleta.primaria}"/>
          <rect x="29" y="10" width="7" height="17" rx="3.5" fill="${paleta.dourado}"/>
          <rect x="62" y="10" width="7" height="17" rx="3.5" fill="${paleta.dourado}"/>
          <rect x="26" y="50" width="11" height="9" rx="2" fill="${paleta.primaria}"/>
          <rect x="44" y="50" width="11" height="9" rx="2" fill="${paleta.primaria}"/>
          <rect x="62" y="50" width="11" height="9" rx="2" fill="${paleta.dourado}"/>
          <rect x="26" y="65" width="11" height="9" rx="2" fill="${paleta.primaria}"/>
          <rect x="44" y="65" width="11" height="9" rx="2" fill="${paleta.dourado}"/>
          <circle cx="70" cy="72" r="15" fill="${paleta.primaria}" stroke="#FFFFFF" stroke-width="3.5"/>
          <path d="M70,64 L70,72 L75,75" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
        </svg>
      `;
    }

    // Bolsa / Inscrição / Aprovação / Seleção / Certificado
    if (/(bolsa|inscrição|inscricao|seleção|selecao|resultado|aprovad|matrícula|matricula|edital)/i.test(textoBusca)) {
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="88" height="88" style="display:block;margin:0 auto;">
          <circle cx="50" cy="40" r="27" fill="${paleta.dourado}" stroke="${paleta.primaria}" stroke-width="4.5"/>
          <circle cx="50" cy="40" r="20" fill="#FFFFFF" stroke="${paleta.primaria}" stroke-width="2.5"/>
          <polygon points="50,25 54,35 65,36 57,43 59,53 50,48 41,53 43,43 35,36 46,35" fill="${paleta.primaria}"/>
          <path d="M36,63 L30,88 L43,80 L50,88 L50,66 Z" fill="${paleta.primaria}"/>
          <path d="M64,63 L70,88 L57,80 L50,88 L50,66 Z" fill="${paleta.primariaEscura}"/>
        </svg>
      `;
    }

    // Pagamento / Mensalidade / Ingresso / Financeiro
    if (/(pagamento|mensalidade|fatura|pix|comprovante|ingresso|recibo|boleto)/i.test(textoBusca)) {
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="88" height="88" style="display:block;margin:0 auto;">
          <rect x="14" y="24" width="72" height="50" rx="11" fill="#FFFFFF" stroke="${paleta.primaria}" stroke-width="4.5"/>
          <rect x="14" y="35" width="72" height="12" fill="${paleta.primaria}"/>
          <rect x="24" y="56" width="26" height="7" rx="3.5" fill="${paleta.dourado}"/>
          <circle cx="68" cy="60" r="8" fill="${paleta.primaria}"/>
          <path d="M64.5,60 L67,62.5 L72,57.5" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
      `;
    }

    // Padrão: Megafone 3D estilizado igual à imagem de referência (inclinado para cima com ondas sonoras douradas)
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 105" width="96" height="92" style="display:block;margin:0 auto;">
        <defs>
          <linearGradient id="megaCorpo" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="65%" stop-color="#E8D8D2"/>
            <stop offset="100%" stop-color="#B99C96"/>
          </linearGradient>
          <linearGradient id="megaBordo" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${paleta.primariaMedia}"/>
            <stop offset="100%" stop-color="${paleta.primariaEscura}"/>
          </linearGradient>
          <linearGradient id="megaOuro" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${paleta.douradoClaro}"/>
            <stop offset="100%" stop-color="${paleta.dourado}"/>
          </linearGradient>
        </defs>
        <!-- Sombra suave no chão -->
        <ellipse cx="52" cy="96" rx="28" ry="4" fill="#3D0714" opacity="0.12"/>
        <!-- Cabo / Empunhadura -->
        <path d="M27,58 L36,85 C37.5,89 41,90 44.5,88.5 L49,86.5 C52,85 53,82 51.5,78.5 L42,54 Z" fill="url(#megaBordo)"/>
        <!-- Cone principal do megafone -->
        <path d="M18,43 L62,15 L73,67 L21,57 Z" fill="url(#megaCorpo)" stroke="${paleta.primaria}" stroke-width="2.5" stroke-linejoin="round"/>
        <!-- Faixa traseira bordô -->
        <path d="M11,45 L22,42 L25,58 L14,60 C10,60.5 7,57.5 6.5,53.5 C6,49.5 8,45.5 11,45 Z" fill="url(#megaBordo)"/>
        <!-- Boca frontal do megafone (anel dourado + interior bordô escuro) -->
        <ellipse cx="67.5" cy="41" rx="9.5" ry="27" transform="rotate(-12 67.5 41)" fill="url(#megaOuro)" stroke="${paleta.primaria}" stroke-width="2.5"/>
        <ellipse cx="66.5" cy="41" rx="5.5" ry="21" transform="rotate(-12 66.5 41)" fill="${paleta.primariaEscura}"/>
        <!-- 3 Raios sonoros dourados à direita -->
        <line x1="81" y1="24" x2="94" y2="15" stroke="url(#megaOuro)" stroke-width="5" stroke-linecap="round"/>
        <line x1="85" y1="39" x2="101" y2="37" stroke="url(#megaOuro)" stroke-width="5" stroke-linecap="round"/>
        <line x1="83" y1="54" x2="97" y2="60" stroke="url(#megaOuro)" stroke-width="5" stroke-linecap="round"/>
      </svg>
    `;
  };

  // Ícone de calendário com relógio idêntico ao da caixa "Período da suspensão"
  const svgIconeCaixaCalendario = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 68 68" width="52" height="52" style="display:block;margin:0 auto;">
      <!-- Corpo do calendário -->
      <rect x="8" y="13" width="44" height="42" rx="8" fill="none" stroke="${paleta.primaria}" stroke-width="4"/>
      <line x1="8" y1="24" x2="52" y2="24" stroke="${paleta.primaria}" stroke-width="4"/>
      <!-- Argolas superiores -->
      <line x1="20" y1="7" x2="20" y2="17" stroke="${paleta.primaria}" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="40" y1="7" x2="40" y2="17" stroke="${paleta.primaria}" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Quadradinhos dos dias -->
      <rect x="15" y="30" width="6" height="5.5" rx="1.2" fill="${paleta.primaria}"/>
      <rect x="26" y="30" width="6" height="5.5" rx="1.2" fill="${paleta.primaria}"/>
      <rect x="37" y="30" width="6" height="5.5" rx="1.2" fill="${paleta.primaria}"/>
      <rect x="15" y="40" width="6" height="5.5" rx="1.2" fill="${paleta.primaria}"/>
      <rect x="26" y="40" width="6" height="5.5" rx="1.2" fill="${paleta.primaria}"/>
      <!-- Relógio sobreposto no canto inferior direito -->
      <circle cx="48" cy="48" r="13" fill="${paleta.fundoBox}" stroke="${paleta.primaria}" stroke-width="4"/>
      <path d="M48,41.5 L48,48.5 L53,51" fill="none" stroke="${paleta.primaria}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;

  // Formata o título principal exatamente como "Aulas" + [Suspensas] + "para treinamento interno"
  const renderizarTituloHero = (tituloCru, subtituloCru) => {
    const limpo = String(tituloCru || '').trim();
    const palavras = limpo.split(/\s+/);

    if (palavras.length <= 1) {
      return `
        <div style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;font-size:32px;font-weight:800;line-height:1.1;padding:7px 22px;border-radius:14px;letter-spacing:-0.4px;">
          ${escaparHtml(limpo)}
        </div>
        ${
          subtituloCru
            ? `<div style="font-size:17px;font-weight:500;line-height:1.35;color:${paleta.textoCorpo};margin-top:8px;">${escaparHtml(
                subtituloCru
              )}</div>`
            : ''
        }
      `;
    }

    const primeiraLinha = escaparHtml(palavras[0]);
    const palavraDestaque = escaparHtml(palavras[1]);
    const restanteTitulo = palavras.slice(2).join(' ');
    const textoAbaixo = subtituloCru || restanteTitulo;

    return `
      <div style="font-size:34px;font-weight:900;line-height:1.08;color:${paleta.textoEscuro};letter-spacing:-0.6px;margin-bottom:6px;">
        ${primeiraLinha}
      </div>
      <div style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;font-size:33px;font-weight:800;line-height:1.1;padding:6px 22px 8px 22px;border-radius:14px;letter-spacing:-0.4px;">
        ${palavraDestaque}
      </div>
      ${
        textoAbaixo
          ? `<div style="font-size:17.5px;font-weight:500;line-height:1.35;color:${paleta.textoCorpo};margin-top:9px;">${escaparHtml(
              textoAbaixo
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

  // Motor inteligente de formatação do corpo idêntico à hierarquia tipográfica da imagem
  const formatarCorpoHtml = (textoCru) => {
    const linhas = String(textoCru || '').split('\n');
    const blocos = [];

    for (let i = 0; i < linhas.length; i++) {
      const limpa = linhas[i].trim();

      if (!limpa) {
        blocos.push('<div style="height:6px;"></div>');
        continue;
      }

      const segura = escaparHtml(limpa);
      const formatada = formatarNegritosInline(segura);

      // Saudação inicial em destaque vinho (ex: "Olá, alunas e alunos!")
      if (i <= 2 && /^(Olá|Oi|Prezad[oa]|Car[oa]|Querid[oa])/i.test(limpa) && limpa.length <= 75) {
        blocos.push(
          `<p style="margin:0 0 14px 0;font-size:18px;font-weight:800;color:${paleta.textoEscuro};">${segura}</p>`
        );
        continue;
      }

      // Fechamento caloroso (ex: "Agradecemos a compreensão de todos!")
      if (/^(Agradecemos|Contamos com|Nos vemos|Esperamos por)/i.test(limpa) && limpa.length <= 95) {
        blocos.push(
          `<p style="margin:18px 0 12px 0;font-size:16.5px;font-weight:800;color:${paleta.textoEscuro};">${segura}</p>`
        );
        continue;
      }

      // Assinatura final em itálico (ex: "Equipe No Compasso")
      if (/^(Equipe No Compasso|Atenciosamente|Cordialmente|Direção)/i.test(limpa)) {
        blocos.push(
          `<p style="margin:10px 0 6px 0;font-size:16px;font-style:italic;font-weight:700;color:${paleta.textoEscuro};">${segura}</p>`
        );
        continue;
      }

      // Caixa de destaque estilo "Período da suspensão" da imagem (com ícone + linha vertical + título + valor)
      if (
        /^(Período|Período da suspensão|Protocolo|Edital|Curso|Turma|Modalidade|Candidato\(a\)|Aluno\(a\)|Professor\(a\)|Dias disponíveis|Dias de aula|Dias|Horário|Data e Horário|Data|Início|Término|Vigência|Local|Endereço|Valor|Forma de Pagamento|Status|Login|Usuário|📅|📍|💃|🕺|🎶|🎟️|💳):/i.test(
          limpa
        )
      ) {
        const idxDoisPontos = segura.indexOf(':');
        const rotulo = segura.slice(0, idxDoisPontos + 1);
        const valor = segura.slice(idxDoisPontos + 1).trim();

        blocos.push(`
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.fundoBox};border:1.5px solid ${paleta.bordaBox};border-radius:14px;margin:18px 0;">
            <tr>
              <td width="82" align="center" valign="middle" style="padding:16px 10px 16px 18px;">
                ${svgIconeCaixaCalendario}
              </td>
              <td width="1" style="padding:14px 0;">
                <div style="width:1.5px;height:54px;background-color:${paleta.dourado};"></div>
              </td>
              <td valign="middle" style="padding:16px 20px 16px 18px;">
                <div style="font-size:14.5px;font-weight:700;color:${paleta.textoEscuro};margin-bottom:3px;">
                  ${rotulo}
                </div>
                <div style="font-size:21px;font-weight:900;color:${paleta.textoEscuro};line-height:1.2;letter-spacing:-0.3px;">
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
          `<div style="background-color:#FFF9EB;border:1.5px solid ${paleta.dourado};border-left:5px solid ${paleta.primaria};color:${paleta.textoEscuro};padding:13px 16px;border-radius:11px;margin:14px 0;font-size:14.5px;line-height:1.55;">${formatada}</div>`
        );
        continue;
      }

      // Subtítulos curtos terminados em ':'
      if (limpa.endsWith(':') && limpa.length <= 75 && !/^https?:\/\//i.test(limpa)) {
        blocos.push(
          `<h3 style="margin:20px 0 8px 0;font-size:16.5px;font-weight:800;color:${paleta.primaria};border-bottom:1.5px solid ${paleta.bordaBox};padding-bottom:5px;">${segura}</h3>`
        );
        continue;
      }

      // Listas com marcadores
      if (/^[-•*]\s+/.test(limpa)) {
        const conteudoItem = formatarNegritosInline(escaparHtml(limpa.replace(/^[-•*]\s+/, '')));
        blocos.push(
          `<div style="margin:6px 0 6px 4px;font-size:15.5px;line-height:1.6;color:${paleta.textoCorpo};">
            <span style="color:${paleta.primaria};font-weight:900;margin-right:8px;">•</span>${conteudoItem}
          </div>`
        );
        continue;
      }

      // Listas numeradas
      if (/^\d+\.\s+/.test(limpa)) {
        const matchNum = limpa.match(/^(\d+\.)\s+(.*)$/);
        blocos.push(
          `<div style="margin:7px 0 7px 4px;font-size:15.5px;line-height:1.6;color:${paleta.textoCorpo};">
            <strong style="color:${paleta.primaria};margin-right:6px;">${escaparHtml(
            matchNum[1]
          )}</strong>${formatarNegritosInline(escaparHtml(matchNum[2]))}
          </div>`
        );
        continue;
      }

      // Links soltos
      if (/^https?:\/\/\S+$/i.test(limpa)) {
        blocos.push(
          `<div style="margin:20px 0;text-align:center;">
            <a href="${limpa}" target="_blank" style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14.5px;padding:13px 28px;border-radius:10px;">
              Acessar Link
            </a>
          </div>`
        );
        continue;
      }

      // Parágrafo comum com suporte a destaques em negrito
      blocos.push(
        `<p style="margin:0 0 14px 0;font-size:16px;line-height:1.62;color:${paleta.textoCorpo};">${formatada}</p>`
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
    ? `<div style="text-align:center;margin:22px 0 8px 0;">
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

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${paleta.fundoExterno};padding:20px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:${paleta.fundoCard};border-radius:16px;overflow:hidden;box-shadow:0 12px 34px rgba(61,7,20,0.14);">

          <!-- Top Bar Institucional -->
          <tr>
            <td style="background-color:${paleta.primariaEscura};padding:11px 26px;border-bottom:1px solid rgba(255,255,255,0.08);">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left" style="font-size:12px;color:#F8EFE6;font-weight:500;">
                    No Compasso Studio de Dança &nbsp;&nbsp;<span style="opacity:0.45;">|</span>&nbsp;&nbsp; <span style="color:#F8EFE6;">${barraSuperiorTexto}</span>
                  </td>
                  <td align="right" style="font-size:11.5px;">
                    <a href="${siteUrl}" target="_blank" style="color:#F8EFE6;text-decoration:underline;opacity:0.9;">Visualizar no navegador</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Cabeçalho com Ondas Bordô, Dourado e Esmeralda -->
          <tr>
            <td style="padding:0;background-color:${paleta.fundoCard};position:relative;">
              <div style="position:relative;width:100%;background-color:${paleta.primaria};">
                ${svgOndaTopo}
                <!-- Conteúdo do Logo sobreposto à onda -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:-136px;position:relative;z-index:2;">
                  <tr>
                    <td style="padding:14px 28px 34px 28px;">
                      <table role="presentation" cellspacing="0" cellpadding="0">
                        <tr>
                          <td width="76" valign="middle">
                            <img src="${logoUrl}" alt="No Compasso Studio de Dança" width="72" style="display:block;width:72px;height:auto;" />
                          </td>
                          <td valign="middle" style="padding-left:14px;">
                            <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:32px;line-height:1.02;color:#FFFFFF;font-weight:400;letter-spacing:-0.3px;">
                              No Compasso
                            </div>
                            <div style="font-size:11px;letter-spacing:3.6px;text-transform:uppercase;color:#F3E5D8;margin-top:4px;font-weight:500;">
                              STUDIO DE DANÇA
                            </div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>

          <!-- Seção Hero: Megafone/Ícone à esquerda + Linha Vertical Dourada + Título com Pílula Bordô -->
          <tr>
            <td style="padding:6px 34px 22px 34px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="118" align="center" valign="middle" style="padding-right:16px;">
                    ${obterSvgHeroInline()}
                  </td>
                  <td width="2" style="padding:6px 0;">
                    <div style="width:1.5px;height:112px;background-color:${paleta.dourado};"></div>
                  </td>
                  <td valign="middle" style="padding-left:22px;">
                    ${renderizarTituloHero(tituloPrincipal, subtituloPrincipal)}
                    ${blocoProtocolo}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Corpo da Mensagem -->
          <tr>
            <td style="padding:4px 36px 18px 36px;">
              ${blocoImagemCorpo}
              ${html ? html : formatarCorpoHtml(text)}
              ${blocoCta}
            </td>
          </tr>

          <!-- Onda de Transição para o Rodapé -->
          <tr>
            <td style="line-height:0;font-size:0;background-color:${paleta.fundoCard};padding:0;">
              ${svgOndaRodape}
            </td>
          </tr>

          <!-- Rodapé Institucional Vinho com Contatos e Lema -->
          <tr>
            <td align="center" style="background-color:${paleta.primaria};padding:10px 24px 28px 24px;color:#FFFFFF;">
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 14px auto;">
                <tr>
                  <!-- Instagram -->
                  <td valign="middle" style="padding:0 12px;">
                    <a href="https://instagram.com/nocompasso.acre" target="_blank" style="color:#FFFFFF;text-decoration:none;font-size:12.5px;font-weight:500;">
                      <span style="display:inline-block;vertical-align:middle;margin-right:5px;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;">
                          <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                        </svg>
                      </span>
                      <span style="vertical-align:middle;">@nocompasso.acre</span>
                    </a>
                  </td>

                  <td width="1" style="background-color:rgba(255,255,255,0.35);"></td>

                  <!-- WhatsApp -->
                  <td valign="middle" style="padding:0 12px;">
                    <a href="https://wa.me/5568999816141" target="_blank" style="color:#FFFFFF;text-decoration:none;font-size:12.5px;font-weight:500;">
                      <span style="display:inline-block;vertical-align:middle;margin-right:5px;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;">
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                        </svg>
                      </span>
                      <span style="vertical-align:middle;">(68) 99926-3258</span>
                    </a>
                  </td>

                  <td width="1" style="background-color:rgba(255,255,255,0.35);"></td>

                  <!-- Localização / Nome -->
                  <td valign="middle" style="padding:0 12px;">
                    <a href="${siteUrl}" target="_blank" style="color:#FFFFFF;text-decoration:none;font-size:12.5px;font-weight:500;">
                      <span style="display:inline-block;vertical-align:middle;margin-right:4px;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF" style="vertical-align:middle;">
                          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                        </svg>
                      </span>
                      <span style="vertical-align:middle;">No Compasso Studio de Dança</span>
                    </a>
                  </td>
                </tr>
              </table>

              <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:25px;color:${paleta.douradoClaro};letter-spacing:0.2px;margin-top:4px;">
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
