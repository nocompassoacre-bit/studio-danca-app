/**
 * Calcula o valor e o desconto para cursos marcados como "atividadeAcumulavel".
 *
 * @param {Object} params
 * @param {Object} params.curso - Objeto do curso atual
 * @param {number} params.valorBaseAtual - Valor base do curso atual (individual ou casal)
 * @param {Array} params.matriculasAtivasAluno - Matrículas ativas existentes do aluno
 * @param {Array} params.todosCursos - Lista de cursos para identificar quais são acumuláveis
 * @param {number} [params.maxCursosEscala=10] - Limite superior `n` da progressão
 * @param {number} [params.tetoDescontoPct=50] - Desconto máximo (50%)
 */
export function calcularDescontoAtividadeAcumulavel({
  curso,
  valorBaseAtual,
  matriculasAtivasAluno = [],
  todosCursos = [],
  maxCursosEscala = 10,
  tetoDescontoPct = 50,
}) {
  const base = Math.max(0, Number(valorBaseAtual || 0));

  if (!curso?.atividadeAcumulavel || base === 0) {
    return {
      aplicavel: false,
      posicaoCurso: 1,
      percentualDesconto: 0,
      tipoAplicacao: 'nenhum',
      valorFinalCobrado: base,
      valorSemDesconto: base,
      economiaReais: 0,
    };
  }

  const limiteN = Math.max(
    5,
    Number(curso.limiteCursosAcumulaveis ?? maxCursosEscala) || 10
  );
  const tetoPct = Math.min(
    100,
    Math.max(0, Number(curso.tetoDescontoPct ?? tetoDescontoPct) || 50)
  );

  // Conta cursos acumuláveis já ativos (evitando contar o próprio curso atual se já existir)
  const cursosAcumulaveisIds = new Set(
    todosCursos.filter((c) => c.atividadeAcumulavel).map((c) => c.id)
  );

  const jaMatriculadosAcumulaveis = matriculasAtivasAluno.filter(
    (m) =>
      m.status !== 'cancelada' &&
      m.cursoId !== curso.id &&
      cursosAcumulaveisIds.has(m.cursoId)
  );

  // Posição atual do curso na sequência acumulável (1, 2, 3, ...)
  const posicaoAtual = Math.min(limiteN, jaMatriculadosAcumulaveis.length + 1);

  if (posicaoAtual <= 1) {
    return {
      aplicavel: true,
      posicaoCurso: 1,
      percentualDesconto: 0,
      tipoAplicacao: 'valor_cheio',
      valorFinalCobrado: base,
      valorSemDesconto: base,
      economiaReais: 0,
    };
  }

  // 2º curso: 10% no valor global (soma do 1º + 2º curso)
  if (posicaoAtual === 2) {
    const pctGlobal = 10;
    const valor1oCurso = Number(
      todosCursos.find((c) => c.id === jaMatriculadosAcumulaveis[0]?.cursoId)?.valor || base
    );
    const somaGlobalBruta = valor1oCurso + base;
    const valorGlobalComDesconto = somaGlobalBruta * (1 - pctGlobal / 100);
    // Cobrança líquida referente à entrada no 2º curso (abatendo o 1º já pago/referência)
    const valorCobrado = Math.max(0, Number((valorGlobalComDesconto - valor1oCurso).toFixed(2)));
    const economiaReais = Math.max(0, Number((base - valorCobrado).toFixed(2)));

    return {
      aplicavel: true,
      posicaoCurso: 2,
      percentualDesconto: pctGlobal,
      tipoAplicacao: 'global_10pct',
      valorFinalCobrado: valorCobrado,
      valorSemDesconto: base,
      economiaReais,
    };
  }

  // Do 3º curso em diante: desconto aplicado sobre o valor do próprio curso
  // 3º -> 15%, 4º -> 20%, 5º -> 25%, 6º -> 30% ... até tetoPct (50%)
  const pctCurso = Math.min(tetoPct, 15 + (posicaoAtual - 3) * 5);
  const valorCobrado = Math.max(
    0,
    Number((base * (1 - pctCurso / 100)).toFixed(2))
  );
  const economiaReais = Math.max(0, Number((base - valorCobrado).toFixed(2)));

  return {
    aplicavel: true,
    posicaoCurso: posicaoAtual,
    percentualDesconto: pctCurso,
    tipoAplicacao: 'item_progressivo',
    valorFinalCobrado: valorCobrado,
    valorSemDesconto: base,
    economiaReais,
  };
}
