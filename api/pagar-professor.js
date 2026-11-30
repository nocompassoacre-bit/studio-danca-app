// api/pagar-professor.js
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    return res.status(500).json({
      error: 'MP_ACCESS_TOKEN não configurado nas variáveis de ambiente da Vercel.',
    });
  }

  try {
    const {
      profId,
      profNome,
      chavePix,
      tipoChavePix,
      valorTotal,
      mesReferencia,
      referenciaUnica,
    } = req.body;

    if (!chavePix || Number(valorTotal) <= 0) {
      return res.status(400).json({
        error: 'Chave Pix inválida ou valor de repasse zerado.',
      });
    }

    const chaveLimpa =
      tipoChavePix === 'cpf' || tipoChavePix === 'telefone'
        ? String(chavePix).replace(/\D/g, '')
        : String(chavePix).trim();

    const idempotencyKey =
      referenciaUnica || `repasse_${profId}_${mesReferencia}_${Date.now()}`;

    const response = await fetch('https://api.mercadopago.com/v1/transaction-intents/process', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'X-Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        external_reference: idempotencyKey,
        point_of_interaction: {
          type: 'PIX_TRANSFER',
        },
        seller_configuration: {
          notification_info: {
            notification_url: `${req.headers.origin || 'https://studio-danca-app.vercel.app'}/api/webhook-mp`,
          },
        },
        transaction: {
          from: {
            accounts: [
              {
                amount: Number(Number(valorTotal).toFixed(2)),
              },
            ],
          },
          to: {
            accounts: [
              {
                type: 'current',
                pix: {
                  key: chaveLimpa,
                  key_type: (tipoChavePix || 'cpf').toUpperCase(),
                },
              },
            ],
            owner: {
              identification: {
                type: 'CPF',
                number: chaveLimpa.length === 11 ? chaveLimpa : '00000000000',
              },
            },
          },
          total_amount: Number(Number(valorTotal).toFixed(2)),
          description: `Repasse Aulas (${mesReferencia}) - ${profNome}`,
        },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(400).json({
        error:
          data.message ||
          'O Mercado Pago recusou a transferência Pix. Verifique o saldo disponível na conta do estúdio ou use o registro manual.',
        details: data,
      });
    }

    return res.status(200).json({
      ok: true,
      transacaoId: data.id || idempotencyKey,
      status: data.status || 'approved',
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
