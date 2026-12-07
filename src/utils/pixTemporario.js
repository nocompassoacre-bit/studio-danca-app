export const DADOS_PIX_STUDIO = {
  chave: '20936547000100',
  chaveFormatada: '20.936.547/0001-00',
  favorecido: '3JMG EVENTOS LTDA',
  banco: 'Banco do Brasil',
  whatsappStudio: '5568999533619',
};

export function gerarProtocoloPix() {
  const agora = new Date();
  const parteData = agora.toISOString().slice(2, 10).replace(/-/g, '');
  const aleatorio = Math.floor(1000 + Math.random() * 9000);
  return `NC-${parteData}-${aleatorio}`;
}

export function montarUrlWhatsappComprovante({
  nome,
  itemTitulo,
  valor,
  modalidade,
  protocolo,
  observacao,
}) {
  const valorBr = Number(valor || 0).toFixed(2).replace('.', ',');
  const linhas = [
    `Olá! Acabei de realizar um PIX para *${DADOS_PIX_STUDIO.favorecido}* (${DADOS_PIX_STUDIO.banco} - CNPJ ${DADOS_PIX_STUDIO.chaveFormatada}) e seguem os dados para conferência:`,
    `• *Protocolo:* ${protocolo}`,
    `• *Nome:* ${nome || 'Não informado'}`,
    `• *Atividade:* ${itemTitulo || 'Inscrição'}`,
    modalidade ? `• *Modalidade:* ${modalidade}` : null,
    `• *Valor:* R$ ${valorBr}`,
    observacao?.trim() ? `• *Obs./ID:* ${observacao.trim()}` : null,
    `Estou enviando o comprovante logo abaixo!`,
  ].filter(Boolean);

  return `https://wa.me/${DADOS_PIX_STUDIO.whatsappStudio}?text=${encodeURIComponent(
    linhas.join('\n')
  )}`;
}
