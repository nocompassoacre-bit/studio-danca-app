function normalizarTextoPdf(valor) {
  if (!valor) return '';
  return String(valor)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\n]/g, ' ');
}

function escaparPdf(texto) {
  return normalizarTextoPdf(texto)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function quebrarLinhas(texto, maxChars) {
  const normalizado = normalizarTextoPdf(texto);
  const paragrafos = normalizado.split('\n');
  const linhas = [];

  for (const paragrafo of paragrafos) {
    const limpo = paragrafo.trim();
    if (!limpo) {
      linhas.push('');
      continue;
    }

    const palavras = limpo.split(/\s+/);
    let atual = '';

    for (const palavra of palavras) {
      if (!atual) {
        atual = palavra;
      } else if ((atual + ' ' + palavra).length <= maxChars) {
        atual += ' ' + palavra;
      } else {
        linhas.push(atual);
        atual = palavra;
      }
    }

    if (atual) {
      linhas.push(atual);
    }
  }

  return linhas;
}

function montarBlocosDocumento({ modo, curso, ementa, planos, nomeProfessor }) {
  const blocos = [];
  const tituloTurma = curso?.titulo || 'Turma';
  const horarioInfo = [
    curso?.dataInfo || '',
    curso?.horaInicio && curso?.horarioFim
      ? `${curso.horaInicio} as ${curso.horarioFim}`
      : curso?.horaInicio || '',
  ]
    .filter(Boolean)
    .join(' • ');

  const dataEmissao = new Date().toLocaleDateString('pt-BR');

  blocos.push({ tipo: 'titulo', texto: 'NO COMPASSO STUDIO DE DANCA' });
  blocos.push({ tipo: 'subtitulo', texto: `TURMA: ${tituloTurma}` });
  if (horarioInfo) {
    blocos.push({ tipo: 'meta', texto: `Horario: ${horarioInfo}` });
  }
  blocos.push({
    tipo: 'meta',
    texto: `Professor(a): ${nomeProfessor || 'Docente'}  |  Emitido em: ${dataEmissao}`,
  });
  blocos.push({ tipo: 'divisor' });

  const incluirEmenta = modo === 'completo' || modo === 'ementa';
  const incluirPlanos = modo === 'completo' || modo === 'plano';

  if (incluirEmenta) {
    blocos.push({ tipo: 'secao', texto: 'EMENTA PROGRAMATICA DA TURMA' });
    const textoEmenta = (ementa || '').trim() || 'Nenhuma ementa cadastrada para esta turma.';
    quebrarLinhas(textoEmenta, 84).forEach((linha) => {
      blocos.push({ tipo: 'corpo', texto: linha });
    });
    blocos.push({ tipo: 'espaco' });
  }

  if (incluirPlanos) {
    blocos.push({
      tipo: 'secao',
      texto: `PLANOS DE AULA (${Array.isArray(planos) ? planos.length : 0})`,
    });

    if (!Array.isArray(planos) || planos.length === 0) {
      blocos.push({
        tipo: 'corpo',
        texto: 'Nenhum plano de aula registrado para esta turma.',
      });
    } else {
      planos.forEach((plano, indice) => {
        const categoria =
          plano.tipo === 'curso' ? 'Planejamento Geral' : 'Plano de Aula';
        const cabecalhoPlano = `${indice + 1}. ${plano.titulo || 'Sem titulo'} [${categoria}]`;
        const dataPlano = plano.dataCriacao ? `Data: ${plano.dataCriacao}` : '';

        blocos.push({ tipo: 'itemTitulo', texto: cabecalhoPlano });
        if (dataPlano) {
          blocos.push({ tipo: 'meta', texto: dataPlano });
        }

        const linhasConteudo = quebrarLinhas(
          plano.conteudo || 'Sem descricao registrada.',
          84
        );
        linhasConteudo.forEach((linha) => {
          blocos.push({ tipo: 'corpo', texto: linha });
        });
        blocos.push({ tipo: 'espaco' });
      });
    }
  }

  return blocos;
}

function gerarBytesPdf(blocos) {
  const pageWidth = 595.28; // A4
  const pageHeight = 841.89; // A4
  const marginX = 48;
  const topY = pageHeight - 54;
  const bottomY = 54;

  const paginas = [];
  let operacoesPagina = [];
  let y = topY;

  const iniciarNovaPagina = () => {
    if (operacoesPagina.length > 0) {
      paginas.push(operacoesPagina.join('\n'));
    }
    operacoesPagina = [];
    y = topY;
  };

  const garantirEspaco = (alturaNecessaria) => {
    if (y - alturaNecessaria < bottomY) {
      iniciarNovaPagina();
    }
  };

  for (const bloco of blocos) {
    if (bloco.tipo === 'espaco') {
      y -= 10;
      continue;
    }

    if (bloco.tipo === 'divisor') {
      garantirEspaco(18);
      operacoesPagina.push(
        `0.75 0.75 0.75 RG 0.8 w ${marginX} ${y} m ${pageWidth - marginX} ${y} l S`
      );
      y -= 18;
      continue;
    }

    let fonte = 'F1';
    let tamanho = 10.5;
    let alturaLinha = 15;
    let rgb = '0.12 0.12 0.14';

    if (bloco.tipo === 'titulo') {
      fonte = 'F2';
      tamanho = 15;
      alturaLinha = 20;
      rgb = '0.29 0.02 0.11';
    } else if (bloco.tipo === 'subtitulo') {
      fonte = 'F2';
      tamanho = 12.5;
      alturaLinha = 18;
      rgb = '0.85 0.11 0.38';
    } else if (bloco.tipo === 'secao') {
      fonte = 'F2';
      tamanho = 11.5;
      alturaLinha = 18;
      rgb = '0.29 0.02 0.11';
    } else if (bloco.tipo === 'itemTitulo') {
      fonte = 'F2';
      tamanho = 11;
      alturaLinha = 16;
      rgb = '0.09 0.09 0.11';
    } else if (bloco.tipo === 'meta') {
      fonte = 'F1';
      tamanho = 9;
      alturaLinha = 13;
      rgb = '0.42 0.42 0.46';
    }

    garantirEspaco(alturaLinha);

    if (bloco.texto) {
      operacoesPagina.push(
        `BT /${fonte} ${tamanho} Tf ${rgb} rg 1 0 0 1 ${marginX} ${y} Tm (${escaparPdf(
          bloco.texto
        )}) Tj ET`
      );
    }

    y -= alturaLinha;
  }

  if (operacoesPagina.length > 0 || paginas.length === 0) {
    paginas.push(operacoesPagina.join('\n'));
  }

  // Objetos PDF:
  // 1: Catalog
  // 2: Pages
  // 3: Helvetica
  // 4: Helvetica-Bold
  // Depois, para cada pagina i: contentObjId = 5 + i*2, pageObjId = 6 + i*2
  const totalPaginas = paginas.length;
  const firstPageObjId = 6;
  const pageIds = [];

  for (let i = 0; i < totalPaginas; i++) {
    pageIds.push(firstPageObjId + i * 2);
  }

  const objects = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${totalPaginas} >>\nendobj`
  );
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj'
  );
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj'
  );

  for (let i = 0; i < totalPaginas; i++) {
    const streamData = paginas[i];
    const contentId = 5 + i * 2;
    const pageId = 6 + i * 2;
    const byteLen = new TextEncoder().encode(streamData).length;

    objects.push(
      `${contentId} 0 obj\n<< /Length ${byteLen} >>\nstream\n${streamData}\nendstream\nendobj`
    );
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj`
    );
  }

  let pdfStr = '%PDF-1.4\n';
  const offsets = [0];

  for (const obj of objects) {
    offsets.push(new TextEncoder().encode(pdfStr).length);
    pdfStr += obj + '\n';
  }

  const xrefStart = new TextEncoder().encode(pdfStr).length;
  pdfStr += `xref\n0 ${objects.length + 1}\n`;
  pdfStr += '0000000000 65535 f \n';

  for (let i = 1; i < offsets.length; i++) {
    pdfStr += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  pdfStr += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new TextEncoder().encode(pdfStr);
}

function nomeArquivoPdf(modo, tituloTurma) {
  const slug = normalizarTextoPdf(tituloTurma || 'turma')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'turma';

  const sufixo =
    modo === 'completo'
      ? 'plano-e-ementa'
      : modo === 'ementa'
      ? 'ementa'
      : 'planos-de-aula';

  return `${slug}-${sufixo}.pdf`;
}

export function gerarPdfPedagogico({
  modo = 'completo',
  acao = 'baixar',
  curso,
  ementa,
  planos,
  nomeProfessor,
}) {
  const blocos = montarBlocosDocumento({
    modo,
    curso,
    ementa,
    planos,
    nomeProfessor,
  });
  const bytes = gerarBytesPdf(blocos);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const nomeArquivo = nomeArquivoPdf(modo, curso?.titulo);

  if (acao === 'abrir') {
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }

  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
