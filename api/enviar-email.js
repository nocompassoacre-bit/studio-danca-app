// api/enviar-email.js
import zlib from 'zlib';

// Gerador nativo de PNG em memória (100% compatível com Gmail via cid: sem dependências externas)
function criarPngOndas({ width, height, tipo, cores }) {
  const hexToRgb = (hex) => {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.substring(0, 2), 16),
      parseInt(clean.substring(2, 4), 16),
      parseInt(clean.substring(4, 6), 16),
    ];
  };

  const mix = (c1, c2, t) => [
    Math.round(c1[0] + (c2[0] - c1[0]) * t),
    Math.round(c1[1] + (c2[1] - c1[1]) * t),
    Math.round(c1[2] + (c2[2] - c1[2]) * t),
  ];

  const cFundo = hexToRgb(cores.fundoCard);
  const cVinho = hexToRgb(cores.primaria);
  const cVinhoEscuro = hexToRgb(cores.primariaEscura);
  const cOuro = hexToRgb(cores.ouro);
  const cTeal = hexToRgb(cores.teal);
  const cPrata = hexToRgb(cores.prata);
  const cCoral = hexToRgb(cores.coral);

  // Cada linha tem 1 byte de filtro (0) + width * 3 bytes (RGB)
  const stride = 1 + width * 3;
  const raw = Buffer.alloc(height * stride);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0; // Filtro None

    for (let x = 0; x < width; x++) {
      const nx = x / width; // 0.0 -> 1.0
      let rgb = cFundo;

      if (tipo === 'topo') {
        // Curvas orgânicas sobrepostas (Vinho, Ouro, Teal, Coral e Prata)
        const yVinho =
          height * 0.66 +
          Math.sin(nx * Math.PI * 1.65 + 0.4) * (height * 0.14) -
          nx * (height * 0.06);
        const yOuro =
          yVinho + 11 + Math.sin(nx * Math.PI * 2.1 - 0.3) * 4;
        const yTeal =
          yVinho + 18 + Math.cos(nx * Math.PI * 1.8 + 0.8) * 6;
        const yCoral =
          yVinho + 23 + Math.sin(nx * Math.PI * 2.4 + 1.2) * 5;
        const yPrata =
          yVinho + 28 + Math.cos(nx * Math.PI * 1.5) * 4;

        // Antialiasing suave de 1.5px nas bordas
        if (y < yPrata) {
          rgb = mix(cPrata, cFundo, Math.max(0, Math.min(1, (y - (yPrata - 1.5)) / 1.5)));
        }
        if (y < yCoral && nx > 0.42) {
          const t = Math.max(0, Math.min(1, (y - (yCoral - 1.5)) / 1.5));
          rgb = mix(cCoral, rgb, t);
        }
        if (y < yTeal && nx > 0.25) {
          const t = Math.max(0, Math.min(1, (y - (yTeal - 1.5)) / 1.5));
          rgb = mix(cTeal, rgb, t);
        }
        if (y < yOuro) {
          const t = Math.max(0, Math.min(1, (y - (yOuro - 1.5)) / 1.5));
          rgb = mix(cOuro, rgb, t);
        }
        if (y < yVinho) {
          const gradVinho = mix(cVinhoEscuro, cVinho, Math.min(1, nx * 0.8 + (y / height) * 0.4));
          const t = Math.max(0, Math.min(1, (y - (yVinho - 1.5)) / 1.5));
          rgb = mix(gradVinho, rgb, t);
        }
      } else {
        // Ondas do rodapé (de baixo para cima)
        const yVinho =
          height * 0.56 + Math.sin(nx * Math.PI * 1.75 + 2.3) * (height * 0.18);
        const yOuro =
          yVinho - 9 + Math.cos(nx * Math.PI * 2.0) * 3.5;
        const yTeal =
          yVinho - 15 + Math.sin(nx * Math.PI * 1.9 + 0.5) * 4.5;
        const yCoral =
          yVinho - 19 + Math.cos(nx * Math.PI * 2.3 + 1.1) * 3.5;
        const yPrata =
          yVinho - 23 + Math.sin(nx * Math.PI * 1.5) * 3;

        if (y > yPrata) {
          const t = Math.max(0, Math.min(1, (yPrata + 1.5 - y) / 1.5));
          rgb = mix(cPrata, cFundo, t);
        }
        if (y > yCoral && nx > 0.45) {
          const t = Math.max(0, Math.min(1, (yCoral + 1.5 - y) / 1.5));
          rgb = mix(cCoral, rgb, t);
        }
        if (y > yTeal && nx > 0.3) {
          const t = Math.max(0, Math.min(1, (yTeal + 1.5 - y) / 1.5));
          rgb = mix(cTeal, rgb, t);
        }
        if (y > yOuro) {
          const t = Math.max(0, Math.min(1, (yOuro + 1.5 - y) / 1.5));
          rgb = mix(cOuro, rgb, t);
        }
        if (y > yVinho) {
          const t = Math.max(0, Math.min(1, (yVinho + 1.5 - y) / 1.5));
          rgb = mix(cVinho, rgb, t);
        }
      }

      const px = rowOffset + 1 + x * 3;
      raw[px] = rgb[0];
      raw[px + 1] = rgb[1];
      raw[px + 2] = rgb[2];
    }
  }

  // Monta chunks PNG válidos (IHDR, IDAT, IEND)
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const makeChunk = (type, data) => {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  const pngBuffer = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);

  return pngBuffer.toString('base64');
}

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

  // Paleta solicitada: Vinho, Teal, Prata, Coral e Ouro sobre Creme Quente
  const paleta = isBallet
    ? {
        primaria: '#6E1432',
        primariaEscura: '#47091D',
        ouro: '#D4A24C',
        douradoClaro: '#F0D399',
        teal: '#1B6B73',
        prata: '#CBD4DA',
        coral: '#E57A73',
        fundoExterno: '#EFE7E4',
        fundoCard: '#F8F1EE',
        fundoBox: '#F5E4E8',
        bordaBox: '#DFB6C4',
        textoEscuro: '#3B0816',
        textoCorpo: '#3D1D24',
        subtituloHeader: 'Comunicado Importante',
      }
    : {
        primaria: '#660D24',
        primariaEscura: '#420615',
        ouro: '#C99A4E',
        douradoClaro: '#E5C384',
        teal: '#175E66',
        prata: '#C8D0D6',
        coral: '#DF6E63',
        fundoExterno: '#ECE4DC',
        fundoCard: '#F7EFE8',
        fundoBox: '#F4E3CE',
        bordaBox: '#D4B082',
        textoEscuro: '#3D0714',
        textoCorpo: '#3A1920',
        subtituloHeader: 'Comunicado Importante',
      };

  const escaparHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const formatarNegritosInline = (textoEscapado) => {
    return textoEscapado
      .replace(/\*\*(.+?)\*\*/g, `<strong style="color:${paleta.textoEscuro};font-weight:800;">$1</strong>`)
      .replace(
        /\b(suspensas|suspenso|canceladas|confirmada|aprovada|aprovado|obrigatório|importante|atenção|avaliação|seleção)\b/gi,
        `<strong style="color:${paleta.textoEscuro};font-weight:800;">$1</strong>`
      );
  };

  const removerTagsHtml = (htmlStr) =>
    String(htmlStr || '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  // Gera as duas ondas PNG em alta qualidade (Vinho, Teal, Prata, Coral e Ouro)
  const ondaTopoBase64 = criarPngOndas({
    width: 600,
    height: 156,
    tipo: 'topo',
    cores: paleta,
  });

  const ondaRodapeBase64 = criarPngOndas({
    width: 600,
    height: 56,
    tipo: 'rodape',
    cores: paleta,
  });

  // Título Hero inteligente (ex: "Aulas" + [Suspensas] ou "Edital nº 01/2027")
  const renderizarTituloHero = (tituloCru, subtituloCru) => {
    const limpo = String(tituloCru || '').trim();
    const palavras = limpo.split(/\s+/);

    // Se a 2ª palavra for "nº" ou "n°", agrupa "Edital nº" na primeira linha e destaca o número na pílula
    if (palavras.length >= 3 && /^n[º°o]\.?$/i.test(palavras[1])) {
      const linha1 = escaparHtml(`${palavras[0]} ${palavras[1]}`);
      const destaque = escaparHtml(palavras[2]);
      const restante = palavras.slice(3).join(' ');
      const textoAbaixo = subtituloCru || restante;

      return `
        <div style="font-size:30px;font-weight:900;line-height:1.1;color:${paleta.textoEscuro};letter-spacing:-0.5px;margin-bottom:6px;">
          ${linha1}
        </div>
        <div style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;font-size:28px;font-weight:800;line-height:1.1;padding:6px 20px 8px 20px;border-radius:13px;letter-spacing:-0.3px;">
          ${destaque}
        </div>
        ${
          textoAbaixo
            ? `<div style="font-size:16.5px;font-weight:500;line-height:1.35;color:${paleta.textoCorpo};margin-top:9px;">${escaparHtml(
                textoAbaixo
              )}</div>`
            : ''
        }
      `;
    }

    if (palavras.length <= 1) {
      return `
        <div style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;font-size:31px;font-weight:800;line-height:1.1;padding:7px 22px;border-radius:14px;">
          ${escaparHtml(limpo)}
        </div>
        ${
          subtituloCru
            ? `<div style="font-size:16.5px;font-weight:500;line-height:1.35;color:${paleta.textoCorpo};margin-top:8px;">${escaparHtml(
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
      <div style="font-size:32px;font-weight:900;line-height:1.08;color:${paleta.textoEscuro};letter-spacing:-0.6px;margin-bottom:6px;">
        ${primeiraLinha}
      </div>
      <div style="display:inline-block;background-color:${paleta.primaria};color:#FFFFFF;font-size:31px;font-weight:800;line-height:1.1;padding:6px 22px 8px 22px;border-radius:14px;letter-spacing:-0.4px;">
        ${palavraDestaque}
      </div>
      ${
        textoAbaixo
          ? `<div style="font-size:16.5px;font-weight:500;line-height:1.35;color:${paleta.textoCorpo};margin-top:9px;">${escaparHtml(
              textoAbaixo
            )}</div>`
          : ''
      }
    `;
  };

  // Ícone Hero construído com HTML/CSS puro (100% compatível com Gmail, nunca some!)
  const obterEmblemaHeroHtml = () => {
    let simbolo = '📢';
    let corCirculo = paleta.primaria;

    if (/(agenda|data|horário|período|cronograma|evento|ensaio|apresentação|avaliação)/i.test(textoBusca)) {
      simbolo = '📅';
      corCirculo = paleta.teal;
    } else if (/(bolsa|inscrição|inscricao|seleção|selecao|resultado|aprovad|matrícula|edital)/i.test(textoBusca)) {
      simbolo = '🏅';
      corCirculo = paleta.ouro;
    } else if (/(pagamento|mensalidade|fatura|pix|comprovante|ingresso|recibo|boleto)/i.test(textoBusca)) {
      simbolo = '💳';
      corCirculo = paleta.coral;
    }

    return `
      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto;">
        <tr>
          <td align="center" valign="middle" width="84" height="84" style="width:84px;height:84px;border-radius:42px;background-color:#FFFFFF;border:3px solid ${corCirculo};box-shadow:0 6px 16px rgba(61,7,20,0.12);font-size:38px;line-height:84px;text-align:center;">
            ${simbolo}
          </td>
        </tr>
      </table>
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

  // Anexos inline (cid:) para as ondas gráficas renderizarem no Gmail sem bloqueio
  const attachments = [
    {
      name: 'onda-topo-nocompasso.png',
      content: ondaTopoBase64,
    },
    {
      name: 'onda-rodape-nocompasso.png',
      content: ondaRodapeBase64,
    },
  ];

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

      if (i <= 2 && /^(Olá|Oi|Prezad[oa]|Car[oa]|Querid[oa])/i.test(limpa) && limpa.length <= 75) {
        blocos.push(
          `<p style="margin:0 0 14px 0;font-size:18px;font-weight:800;color:${paleta.textoEscuro};">${segura}</p>`
        );
        continue;
      }

      if (/^(Agradecemos|Contamos com|Nos vemos|Esperamos por)/i.test(limpa) && limpa.length <= 95) {
        blocos.push(
          `<p style="margin:18px 0 12px 0;font-size:16.5px;font-weight:800;color:${paleta.textoEscuro};">${segura}</p>`
        );
        continue;
      }

      if (/^(Equipe No Compasso|Atenciosamente|Cordialmente|Direção)/i.test(limpa)) {
        blocos.push(
          `<p style="margin:10px 0 6px 0;font-size:16px;font-style:italic;font-weight:700;color:${paleta.textoEscuro};">${segura}</p>`
        );
        continue;
      }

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
              <td width="76" align="center" valign="middle" style="padding:16px 8px 16px 16px;">
                <div style="width:48px;height:48px;line-height:48px;border-radius:12px;background-color:#FFFFFF;border:1.5px solid ${paleta.bordaBox};font-size:24px;text-align:center;">
                  📅
                </div>
              </td>
              <td width="1" style="padding:14px 0;">
                <div style="width:1.5px;height:52px;background-color:${paleta.ouro};"></div>
              </td>
              <td valign="middle" style="padding:16px 20px 16px 16px;">
                <div style="font-size:14px;font-weight:700;color:${paleta.textoEscuro};margin-bottom:3px;">
                  ${rotulo}
                </div>
                <div style="font-size:20px;font-weight:900;color:${paleta.textoEscuro};line-height:1.2;letter-spacing:-0.3px;">
                  ${valor}
                </div>
              </td>
            </tr>
          </table>
        `);
        continue;
      }

      if (/^(ATENÇÃO|AVISO|IMPORTANTE|⚠️|🚨|Lembrete:|Observação:|Obs\.:)/i.test(limpa)) {
        blocos.push(
          `<div style="background-color:#FFF9EB;border:1.5px solid ${paleta.ouro};border-left:5px solid ${paleta.coral};color:${paleta.textoEscuro};padding:13px 16px;border-radius:11px;margin:14px 0;font-size:14.5px;line-height:1.55;">${formatada}</div>`
        );
        continue;
      }

      if (limpa.endsWith(':') && limpa.length <= 75 && !/^https?:\/\//i.test(limpa)) {
        blocos.push(
          `<h3 style="margin:20px 0 8px 0;font-size:16.5px;font-weight:800;color:${paleta.primaria};border-bottom:1.5px solid ${paleta.bordaBox};padding-bottom:5px;">${segura}</h3>`
        );
        continue;
      }

      if (/^[-•*]\s+/.test(limpa)) {
        const conteudoItem = formatarNegritosInline(escaparHtml(limpa.replace(/^[-•*]\s+/, '')));
        blocos.push(
          `<div style="margin:6px 0 6px 4px;font-size:15.5px;line-height:1.6;color:${paleta.textoCorpo};">
            <span style="color:${paleta.teal};font-weight:900;margin-right:8px;">•</span>${conteudoItem}
          </div>`
        );
        continue;
      }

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

          <!-- Cabeçalho com Fundo Vinho + Logo em Bolinha Branca -->
          <tr>
            <td style="background-color:${paleta.primaria};padding:22px 28px 10px 28px;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="82" valign="middle">
                    <!-- Bolinha branca ao redor da logo para destacar -->
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" valign="middle" width="76" height="76" style="width:76px;height:76px;border-radius:38px;background-color:#FFFFFF;border:2.5px solid ${paleta.ouro};padding:6px;box-shadow:0 4px 12px rgba(0,0,0,0.22);">
                          <img src="${logoUrl}" alt="No Compasso Studio de Dança" width="60" height="60" style="display:block;width:60px;height:60px;object-fit:contain;margin:0 auto;" />
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td valign="middle" style="padding-left:16px;">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:32px;line-height:1.02;color:#FFFFFF;font-weight:400;letter-spacing:-0.3px;">
                      No Compasso
                    </div>
                    <div style="font-size:11px;letter-spacing:3.6px;text-transform:uppercase;color:${paleta.douradoClaro};margin-top:4px;font-weight:600;">
                      STUDIO DE DANÇA
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Ondas Gráficas PNG Inline (Vinho, Ouro, Teal, Coral e Prata) -->
          <tr>
            <td style="line-height:0;font-size:0;background-color:${paleta.fundoCard};padding:0;">
              <img src="cid:onda-topo-nocompasso.png" alt="" width="600" style="display:block;width:100%;height:auto;border:0;" />
            </td>
          </tr>

          <!-- Seção Hero: Emblema + Linha Vertical Dourada + Título com Pílula Bordô -->
          <tr>
            <td style="padding:4px 34px 22px 34px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="110" align="center" valign="middle" style="padding-right:16px;">
                    ${obterEmblemaHeroHtml()}
                  </td>
                  <td width="2" style="padding:6px 0;">
                    <div style="width:1.5px;height:105px;background-color:${paleta.ouro};"></div>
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

          <!-- Onda de Transição para o Rodapé (Vinho, Ouro, Teal, Coral e Prata) -->
          <tr>
            <td style="line-height:0;font-size:0;background-color:${paleta.fundoCard};padding:0;">
              <img src="cid:onda-rodape-nocompasso.png" alt="" width="600" style="display:block;width:100%;height:auto;border:0;" />
            </td>
          </tr>

          <!-- Rodapé Institucional Vinho com Contatos e Lema -->
          <tr>
            <td align="center" style="background-color:${paleta.primaria};padding:10px 24px 28px 24px;color:#FFFFFF;">
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 14px auto;">
                <tr>
                  <td valign="middle" style="padding:0 12px;">
                    <a href="https://instagram.com/nocompasso.acre" target="_blank" style="color:#FFFFFF;text-decoration:none;font-size:12.5px;font-weight:500;">
                      📷 @nocompasso
                    </a>
                  </td>
                  <td width="1" style="background-color:rgba(255,255,255,0.35);"></td>
                  <td valign="middle" style="padding:0 12px;">
                    <a href="https://wa.me/5568999263258" target="_blank" style="color:#FFFFFF;text-decoration:none;font-size:12.5px;font-weight:500;">
                      💬 (68) 99926-3258
                    </a>
                  </td>
                  <td width="1" style="background-color:rgba(255,255,255,0.35);"></td>
                  <td valign="middle" style="padding:0 12px;">
                    <a href="${siteUrl}" target="_blank" style="color:#FFFFFF;text-decoration:none;font-size:12.5px;font-weight:500;">
                      📍 No Compasso Studio de Dança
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
