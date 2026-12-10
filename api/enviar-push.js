import admin from 'firebase-admin';

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ erro: 'Método não permitido' });
  }

  try {
    const { titulo, corpo, url = '/', userIdDestino = null, publicoAlvo = 'todos' } = req.body;

    if (!titulo || !corpo) {
      return res.status(400).json({ erro: 'Título e corpo são obrigatórios' });
    }

    const snap = await db.collection('tokens_notificacao').where('ativo', '==', true).get();
    const tokensParaEnviar = [];

    snap.forEach((doc) => {
      const dados = doc.data();
      if (!dados.token) return;

      // 1. Disparo individual (ex: chat da coordenação ou mensalidade vencendo)
      if (userIdDestino) {
        if (dados.userId === userIdDestino) {
          tokensParaEnviar.push(dados.token);
        }
        return;
      }

      // 2. Disparo por grupo (Aviso Geral)
      const papeis = Array.isArray(dados.papeis) ? dados.papeis : ['visitante'];
      if (publicoAlvo === 'todos') {
        tokensParaEnviar.push(dados.token);
      } else if (papeis.includes(publicoAlvo)) {
        tokensParaEnviar.push(dados.token);
      }
    });

    if (tokensParaEnviar.length === 0) {
      return res.status(200).json({ enviados: 0, mensagem: 'Nenhum aparelho inscrito para este público.' });
    }

    const mensagemPush = {
      notification: {
        title: titulo,
        body: corpo,
      },
      data: {
        url: url,
      },
      tokens: tokensParaEnviar,
    };

    const resposta = await admin.messaging().sendEachForMulticast(mensagemPush);

    // Limpa tokens inválidos/desinstalados automaticamente
    resposta.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const codigoErro = resp.error?.code;
        if (
          codigoErro === 'messaging/invalid-registration-token' ||
          codigoErro === 'messaging/registration-token-not-registered'
        ) {
          db.collection('tokens_notificacao').doc(tokensParaEnviar[idx]).delete().catch(() => {});
        }
      }
    });

    return res.status(200).json({
      enviados: resposta.successCount,
      falhas: resposta.failureCount,
    });
  } catch (erro) {
    console.error('Erro ao disparar push:', erro);
    return res.status(500).json({ erro: erro.message });
  }
}
