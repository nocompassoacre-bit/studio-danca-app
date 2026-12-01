// api/cron-cobranca-dia05.js
export default async function handler(req, res) {
  // Segurança opcional para chamadas externas
  const authHeader = req.headers.authorization;
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Não autorizado' });
  }

  const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
  const apiKeyFirebase = process.env.VITE_FIREBASE_API_KEY;
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'studio-danca-app.vercel.app';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const baseUrl = `${proto}://${host}`;

  if (!projectId || !apiKeyFirebase) {
    return res.status(500).json({ error: 'Configuração do Firebase ausente na Vercel.' });
  }

  // Helper para ler coleções do Firestore via REST API
  const lerColecao = async (nome) => {
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${nome}?pageSize=500&key=${apiKeyFirebase}`;
    const r = await fetch(url);
    const json = await r.json();
    return (json.documents || []).map((doc) => {
      const id = doc.name.split('/').pop();
      const fields = doc.fields || {};
      const obj = { id };
      for (const [k, v] of Object.entries(fields)) {
        if (v.stringValue !== undefined) obj[k] = v.stringValue;
        else if (v.integerValue !== undefined) obj[k] = Number(v.integerValue);
        else if (v.doubleValue !== undefined) obj[k] = Number(v.doubleValue);
        else if (v.booleanValue !== undefined) obj[k] = v.booleanValue;
        else if (v.arrayValue?.values) {
          obj[k] = v.arrayValue.values.map((item) => item.stringValue || '');
        }
      }
      return obj;
    });
  };

  try {
    const [usuarios, cursos, matriculas, financeiro] = await Promise.all([
      lerColecao('users'),
      lerColecao('cursos'),
      lerColecao('matriculas'),
      lerColecao('financeiro'),
    ]);

    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const mesAtualPrefix = `${ano}-${mes}`;
    const dataHojeBr = `05/${mes}/${ano}`;

    const destinatarios = [];

    matriculas.forEach((mat) => {
      if (
        mat.status === 'cancelada' ||
        mat.roleParticipante === 'bolsista' ||
        mat.roleParticipante === 'prof'
      )
        return;

      const curso = cursos.find((c) => c.id === mat.cursoId);
      if (!curso || Number(curso.valor || 0) <= 0) return;

      const aluno = usuarios.find((u) => u.id === mat.alunoId);
      if (!aluno || !aluno.email) return;
      if (Array.isArray(aluno.roles) && aluno.roles.includes('bolsista')) return;

      const jaPagou = financeiro.some(
        (f) =>
          f.alunoId === mat.alunoId &&
          f.cursoId === mat.cursoId &&
          f.status === 'pago' &&
          (f.dataPagamento || f.dataVencimento || '').startsWith(mesAtualPrefix)
      );

      if (!jaPagou) {
        destinatarios.push({
          nome: aluno.nome || mat.alunoNome || 'Aluno(a)',
          email: aluno.email.trim(),
          cursoTitulo: curso.titulo,
          valor: Number(curso.valor || 0),
        });
      }
    });

    let enviados = 0;
    for (const dest of destinatarios) {
      const valorFormatado = dest.valor.toFixed(2).replace('.', ',');
      const texto = [
        `Olá, ${dest.nome}!`,
        ``,
        `Esta é uma mensagem automática do No Compasso Studio de Dança. Informamos que a sua mensalidade vence hoje (${dataHojeBr}).`,
        ``,
        `Turma / Curso: ${dest.cursoTitulo}`,
        `Valor: R$ ${valorFormatado}`,
        `Data de Vencimento: ${dataHojeBr}`,
        ``,
        `Entre em contato conosco pelo WhatsApp (68) 99981-6141 ou acesse o Portal do Aluno para regularizar sua matrícula.`,
        ``,
        `Agradecemos a compreensão de todos!`,
        `Equipe No Compasso`,
      ].join('\n');

      const r = await fetch(`${baseUrl}/api/enviar-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: dest.email,
          subject: `Sua Mensalidade Vence Hoje (${dataHojeBr}) — ${dest.cursoTitulo}`,
          tituloDestaque: 'Mensalidade Hoje',
          text: texto,
          ctaTexto: 'Regularizar pelo WhatsApp',
          ctaUrl: 'https://wa.me/5568999816141',
        }),
      });

      if (r.ok) enviados++;
    }

    return res.status(200).json({
      ok: true,
      dataExecucao: dataHojeBr,
      pendentesEncontrados: destinatarios.length,
      emailsEnviados: enviados,
    });
  } catch (err) {
    console.error('Erro no cron de cobrança:', err);
    return res.status(500).json({ error: err.message });
  }
}
