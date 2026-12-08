import { useState, useMemo } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  TrendingUp,
  Clock,
  AlertTriangle,
  RotateCcw,
  PlusCircle,
  CheckCircle2,
  DollarSign,
  Award,
  Filter,
  Users,
  ShieldCheck,
  Lock,
  KeyRound,
  Edit3,
  Send,
  UserCheck,
  UserX,
  X,
  Wallet,
  Eye,
  EyeOff,
  CalendarClock,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Activity,
  Ban,
} from 'lucide-react';
import { db } from './firebase';
import { useAuth } from './AuthContext';

// Chave de controle temporária: mude para true para reativar o repasse automático via Mercado Pago
const MERCADO_PAGO_REPASSE_ATIVO = false;

const TIPOS_CHAVE_PIX = [
  { id: 'cpf', label: 'CPF' },
  { id: 'telefone', label: 'Telefone / WhatsApp' },
  { id: 'email', label: 'E-mail' },
  { id: 'aleatoria', label: 'Chave Aleatória' },
];

function calcularQuintoDiaUtilPagamento(mesReferencia) {
  if (!mesReferencia || !mesReferencia.includes('-')) return null;
  const [anoStr, mesStr] = mesReferencia.split('-');
  let ano = Number(anoStr);
  let mes = Number(mesStr);

  mes += 1;
  if (mes > 12) {
    mes = 1;
    ano += 1;
  }

  let diasUteisContados = 0;
  let dia = 1;
  let dataAlvo = new Date(ano, mes - 1, 1);

  while (diasUteisContados < 5) {
    dataAlvo = new Date(ano, mes - 1, dia);
    const diaSemana = dataAlvo.getDay();
    if (diaSemana !== 0 && diaSemana !== 6) {
      diasUteisContados += 1;
    }
    if (diasUteisContados < 5) {
      dia += 1;
    }
  }

  const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  const br = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
  return { iso, br };
}

function extrairIdsProfessoresCurso(curso, matriculas = [], usuarios = []) {
  if (!curso) return [];
  const ids = new Set();

  if (Array.isArray(curso.profsIds)) {
    curso.profsIds.forEach((id) => id && ids.add(String(id)));
  }
  if (Array.isArray(curso.professoresIds)) {
    curso.professoresIds.forEach((id) => id && ids.add(String(id)));
  }
  if (Array.isArray(curso.professoresEscalados)) {
    curso.professoresEscalados.forEach((p) => {
      const id = typeof p === 'string' ? p : p?.id;
      if (id) ids.add(String(id));
    });
  }
  if (curso.profId) {
    ids.add(String(curso.profId));
  }

  matriculas.forEach((m) => {
    if (m.cursoId !== curso.id || m.status === 'cancelada' || !m.alunoId) return;
    const uObj = usuarios.find((u) => u.id === m.alunoId);
    const isProfMat =
      m.roleParticipante === 'prof' ||
      (Array.isArray(uObj?.roles) ? uObj.roles.includes('prof') : uObj?.role === 'prof');
    if (isProfMat) {
      ids.add(String(m.alunoId));
    }
  });

  return Array.from(ids);
}

function calcularRateioCurso(valorReceita, qtdProfessores) {
  const valor = Number(valorReceita || 0);
  const nProfs = Math.max(0, Number(qtdProfessores || 0));

  if (valor <= 0 || nProfs <= 0) {
    return {
      qtdProfs: nProfs,
      pctStudio: 50,
      pctDocenteTotal: nProfs > 0 ? 50 : 0,
      pctPorProfessor: nProfs > 0 ? Number((50 / nProfs).toFixed(2)) : 0,
      valorStudio: Number(valor.toFixed(2)),
      cotaDocenteTotal: 0,
      valorPorProfessor: 0,
    };
  }

  const cotaDocenteTotal = Number((valor * 0.5).toFixed(2));
  const valorPorProfessor = Number((cotaDocenteTotal / nProfs).toFixed(2));
  const valorStudio = Number((valor - cotaDocenteTotal).toFixed(2));
  const pctPorProfessor = Number((50 / nProfs).toFixed(2));

  return {
    qtdProfs: nProfs,
    pctStudio: 50,
    pctDocenteTotal: 50,
    pctPorProfessor,
    valorStudio,
    cotaDocenteTotal,
    valorPorProfessor,
  };
}

function normalizarCompetencia(item) {
  const raw = item.mesReferencia || item.dataPagamento || item.dataVencimento || item.criadoEm || '';
  if (!raw) return '';
  if (/^\d{4}-\d{2}/.test(raw)) {
    return raw.slice(0, 7);
  }
  const matchBr = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (matchBr) {
    return `${matchBr[3]}-${matchBr[2]}`;
  }
  return String(raw);
}

export default function AdminFinanceiro({
  financeiro = [],
  cursos = [],
  usuarios = [],
  matriculas = [],
  recarregar,
}) {
  const { user, userData } = useAuth();

  const [avisoTela, setAvisoTela] = useState(null);
  const [dialogoAcao, setDialogoAcao] = useState(null);
  const [dialogoInput1, setDialogoInput1] = useState('');
  const [dialogoInput2, setDialogoInput2] = useState('');

  const mostrarAviso = (texto, tipo = 'sucesso') => {
    setAvisoTela({ texto, tipo });
    setTimeout(() => {
      setAvisoTela((atual) => (atual?.texto === texto ? null : atual));
    }, 5000);
  };

  const mesAtualPadrao = new Date().toISOString().slice(0, 7);
  const [periodo, setPeriodo] = useState(mesAtualPadrao);
  const [subAba, setSubAba] = useState('caixa');
  const [radarExpandido, setRadarExpandido] = useState(true);
  const [enviandoEmailCobrancaId, setEnviandoEmailCobrancaId] = useState(null);

  const [modalReceitaAberto, setModalReceitaAberto] = useState(false);
  const [modalPagarProfAberto, setModalPagarProfAberto] = useState(false);
  const [modalEditarPixProf, setModalEditarPixProf] = useState(null);

  const [alunoId, setAlunoId] = useState('');
  const [cursoIdReceita, setCursoIdReceita] = useState('');
  const [valorReceita, setValorReceita] = useState('');
  const [dataVencimento, setDataVencimento] = useState(new Date().toISOString().split('T')[0]);
  const [statusReceita, setStatusReceita] = useState('pago');
  const [metodoReceita, setMetodoReceita] = useState('Dinheiro');
  const [observacaoReceita, setObservacaoReceita] = useState('');
  const [salvandoReceita, setSalvandoReceita] = useState(false);

  const [mesRepasse, setMesRepasse] = useState(mesAtualPadrao);
  const [profSelecionadoId, setProfSelecionadoId] = useState('');
  const [bonificacao, setBonificacao] = useState('');
  const [motivoBonificacao, setMotivoBonificacao] = useState('');
  const [tipoChavePixForm, setTipoChavePixForm] = useState('cpf');
  const [chavePixForm, setChavePixForm] = useState('');
  const [modoPagamentoProf, setModoPagamentoProf] = useState(
    MERCADO_PAGO_REPASSE_ATIVO ? 'automatico_mp' : 'manual_pix'
  );
  const [senhaPagamentoDigitada, setSenhaPagamentoDigitada] = useState('');
  const [mostrarSenhaPagamento, setMostrarSenhaPagamento] = useState(false);
  const [processandoRepasse, setProcessandoRepasse] = useState(false);

  const [editPixTipo, setEditPixTipo] = useState('cpf');
  const [editPixValor, setEditPixValor] = useState('');
  const [salvandoPix, setSalvandoPix] = useState(false);

  const [novoAdminIdSelecionado, setNovoAdminIdSelecionado] = useState('');
  const [novaSenhaNovoAdmin, setNovaSenhaNovoAdmin] = useState('');
  const [mostrarSenhaNovoAdmin, setMostrarSenhaNovoAdmin] = useState(false);
  const [novasSenhasAdmin, setNovasSenhasAdmin] = useState({});
  const [mostrarSenhaAdminMap, setMostrarSenhaAdminMap] = useState({});
  const [salvandoAcessoId, setSalvandoAcessoId] = useState(null);

  const adminsSistema = useMemo(
    () =>
      usuarios.filter((u) =>
        Array.isArray(u.roles) ? u.roles.includes('admin') : u.role === 'admin'
      ),
    [usuarios]
  );

  const usuariosDisponiveisParaLiberar = useMemo(
    () =>
      usuarios
        .filter((u) => {
          const isAdmin = Array.isArray(u.roles)
            ? u.roles.includes('admin')
            : u.role === 'admin';
          return !isAdmin || u.acessoFinanceiro !== true;
        })
        .sort((a, b) => (a.nome || '').localeCompare(b.nome || '')),
    [usuarios]
  );

  const algumAdminTemAcesso = useMemo(
    () => adminsSistema.some((a) => a.acessoFinanceiro === true),
    [adminsSistema]
  );

  const meuPerfilAtual = useMemo(
    () => usuarios.find((u) => u.id === user?.uid) || userData || {},
    [usuarios, user?.uid, userData]
  );

  const tenhoAcessoFinanceiro =
    !algumAdminTemAcesso || meuPerfilAtual.acessoFinanceiro === true;

  const minhaSenhaFinanceiraSalva = (meuPerfilAtual.senhaFinanceira || '').trim();

  const mapaProfsPorCurso = useMemo(() => {
    const mapa = {};
    cursos.forEach((c) => {
      mapa[c.id] = extrairIdsProfessoresCurso(c, matriculas, usuarios);
    });
    return mapa;
  }, [cursos, matriculas, usuarios]);

  const radarMensalidades = useMemo(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const mesAtualPrefix = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;

    const chavesJaListadas = new Set();
    const vencidas = [];
    const aVencer = [];

    (financeiro || []).forEach((f) => {
      if (f.tipo !== 'receita' || f.status !== 'pendente' || !f.dataVencimento) return;
      if (
        f.eventoId ||
        f.produtoId ||
        f.tipoItem === 'evento' ||
        f.tipoItem === 'produto' ||
        f.tipoItem === 'carrinho'
      ) {
        return;
      }

      const venc = new Date(f.dataVencimento + 'T00:00:00');
      if (isNaN(venc.getTime())) return;

      const diffDias = Math.ceil((venc.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDias <= 7) {
        const alunoObj = usuarios.find((u) => u.id === f.alunoId);
        const cursoObj = cursos.find((c) => c.id === f.cursoId);
        chavesJaListadas.add(`${f.alunoId}_${f.cursoId}`);

        const foneBruto = alunoObj?.telefoneRaw || alunoObj?.telefone || f.telefone || '';

        const item = {
          id: f.id,
          alunoId: f.alunoId,
          alunoNome: alunoObj?.nome || f.alunoNomeAvulso || f.alunoNome || 'Aluno(a)',
          email: (alunoObj?.email || f.alunoEmail || f.email || '').trim(),
          telefone: foneBruto.replace(/\D/g, ''),
          cursoTitulo: cursoObj?.titulo || f.tituloItem || f.itemTitulo || 'Turma / Mensalidade',
          valor: Number(f.valor || 0),
          diffDias,
          vencimentoBr: f.dataVencimento.split('-').reverse().join('/'),
        };

        if (diffDias < 0) vencidas.push(item);
        else aVencer.push(item);
      }
    });

    (matriculas || []).forEach((mat) => {
      if (
        mat.status === 'cancelada' ||
        mat.roleParticipante === 'bolsista' ||
        mat.roleParticipante === 'prof' ||
        mat.eventoId ||
        mat.tipo === 'evento'
      ) {
        return;
      }
      const cursoObj = cursos.find((c) => c.id === mat.cursoId);
      if (!cursoObj || Number(cursoObj.valor || 0) <= 0) return;

      const chave = `${mat.alunoId}_${mat.cursoId}`;
      if (chavesJaListadas.has(chave)) return;

      const alunoObj = usuarios.find((u) => u.id === mat.alunoId);
      const papeis = Array.isArray(alunoObj?.roles) ? alunoObj.roles : [alunoObj?.role];
      if (papeis.includes('bolsista')) return;

      const jaPagouMes = (financeiro || []).some(
        (f) =>
          f.alunoId === mat.alunoId &&
          f.cursoId === mat.cursoId &&
          f.status === 'pago' &&
          normalizarCompetencia(f).startsWith(mesAtualPrefix)
      );
      if (jaPagouMes) return;

      const diaVenc = Number(cursoObj.diaVencimento) || 5;
      let dataAlvo = new Date(hoje.getFullYear(), hoje.getMonth(), diaVenc);
      if ((hoje.getTime() - dataAlvo.getTime()) / (1000 * 60 * 60 * 24) > 20) {
        dataAlvo = new Date(hoje.getFullYear(), hoje.getMonth() + 1, diaVenc);
      }

      const diffDias = Math.ceil((dataAlvo.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDias <= 7) {
        const foneBruto = alunoObj?.telefoneRaw || alunoObj?.telefone || mat.telefone || '';

        const item = {
          id: `mat_${mat.id}`,
          alunoId: mat.alunoId,
          alunoNome: alunoObj?.nome || mat.alunoNome || 'Aluno(a)',
          email: (alunoObj?.email || mat.email || '').trim(),
          telefone: foneBruto.replace(/\D/g, ''),
          cursoTitulo: cursoObj.titulo,
          valor: Number(cursoObj.valor || 0),
          diffDias,
          vencimentoBr: dataAlvo.toLocaleDateString('pt-BR'),
        };

        if (diffDias < 0) vencidas.push(item);
        else aVencer.push(item);
      }
    });

    vencidas.sort((a, b) => a.diffDias - b.diffDias);
    aVencer.sort((a, b) => a.diffDias - b.diffDias);

    return {
      vencidas,
      aVencer,
      totalVencidas: vencidas.reduce((acc, i) => acc + i.valor, 0),
      totalAVencer: aVencer.reduce((acc, i) => acc + i.valor, 0),
      totalGeral: vencidas.length + aVencer.length,
    };
  }, [financeiro, matriculas, usuarios, cursos]);

  const gerarLinkWhatsAppCobranca = (item) => {
    const fone = item.telefone.startsWith('55') ? item.telefone : `55${item.telefone}`;
    const valorFormatado = item.valor.toFixed(2).replace('.', ',');
    const texto =
      item.diffDias < 0
        ? `Olá, *${item.alunoNome}*! Tudo bem?\n\nEsta é uma mensagem automática do *No Compasso Studio de Dança*. Informamos que consta em aberto a mensalidade da turma *${item.cursoTitulo}* no valor de *R$ ${valorFormatado}*, vencida em *${item.vencimentoBr}*.\n\nEntre em contato conosco para regularizar sua matrícula! 💃🕺`
        : item.diffDias === 0
        ? `Olá, *${item.alunoNome}*! Tudo bem?\n\nEsta é uma mensagem automática do *No Compasso Studio de Dança*. Informamos que a sua mensalidade da turma *${item.cursoTitulo}* no valor de *R$ ${valorFormatado}* *vence hoje (${item.vencimentoBr})*.\n\nEntre em contato conosco ou acesse o portal do aluno para regularizar sua matrícula! 💃🕺`
        : `Olá, *${item.alunoNome}*! Tudo bem?\n\nEsta é uma mensagem automática do *No Compasso Studio de Dança*. Lembramos que a sua mensalidade da turma *${item.cursoTitulo}* no valor de *R$ ${valorFormatado}* vence em *${item.vencimentoBr}*.\n\nQualquer dúvida, estamos à disposição! 💃🕺`;
    return `https://wa.me/${fone}?text=${encodeURIComponent(texto)}`;
  };

  const handleEnviarEmailCobranca = async (item) => {
    if (!item.email) {
      mostrarAviso(`O aluno ${item.alunoNome} não possui e-mail cadastrado.`, 'erro');
      return;
    }
    setEnviandoEmailCobrancaId(item.id);
    const valorFormatado = item.valor.toFixed(2).replace('.', ',');
    const isVencida = item.diffDias < 0;
    const isHoje = item.diffDias === 0;

    const assunto = isVencida
      ? `Mensalidade em Aberto — ${item.cursoTitulo} | No Compasso`
      : isHoje
      ? `Sua Mensalidade Vence Hoje — ${item.cursoTitulo} | No Compasso`
      : `Lembrete de Mensalidade — ${item.cursoTitulo} | No Compasso`;

    const textoEmail = [
      `Olá, ${item.alunoNome}!`,
      ``,
      `Esta é uma mensagem automática do No Compasso Studio de Dança.`,
      isVencida
        ? `Informamos que a sua mensalidade referente à turma "${item.cursoTitulo}" venceu em ${item.vencimentoBr} e encontra-se pendente.`
        : isHoje
        ? `Informamos que a sua mensalidade referente à turma "${item.cursoTitulo}" vence hoje (${item.vencimentoBr}).`
        : `Lembramos com carinho que a sua mensalidade referente à turma "${item.cursoTitulo}" vence em ${item.vencimentoBr}.`,
      ``,
      `Curso / Turma: ${item.cursoTitulo}`,
      `Valor: R$ ${valorFormatado}`,
      `Data de Vencimento: ${item.vencimentoBr}`,
      ``,
      `Entre em contato conosco pelo WhatsApp (68) 99981-6141 ou acesse o Portal do Aluno para regularizar sua matrícula.`,
      ``,
      `Agradecemos a preferência!`,
      `Equipe No Compasso`,
    ].join('\n');

    try {
      const resp = await fetch('/api/enviar-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: item.email,
          subject: assunto,
          tituloDestaque: isVencida
            ? 'Mensalidade Pendente'
            : isHoje
            ? 'Mensalidade Hoje'
            : 'Lembrete Mensalidade',
          text: textoEmail,
          ctaTexto: 'Falar no WhatsApp do Studio',
          ctaUrl: 'https://wa.me/5568999816141',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Erro ao enviar e-mail.');
      mostrarAviso(`E-mail de lembrete enviado para ${item.alunoNome} (${item.email})!`);
    } catch (err) {
      mostrarAviso('Erro ao enviar e-mail: ' + err.message, 'erro');
    } finally {
      setEnviandoEmailCobrancaId(null);
    }
  };

  const alunos = useMemo(
    () =>
      usuarios.filter((u) =>
        Array.isArray(u.roles)
          ? u.roles.includes('aluno') || u.roles.includes('bolsista')
          : u.role === 'aluno' || u.role === 'bolsista'
      ),
    [usuarios]
  );

  const profs = useMemo(
    () =>
      usuarios.filter((u) =>
        Array.isArray(u.roles) ? u.roles.includes('prof') : u.role === 'prof'
      ),
    [usuarios]
  );

  const getNomesProfessoresCurso = (cursoId) => {
    const ids = mapaProfsPorCurso[cursoId] || [];
    return ids
      .map((id) => usuarios.find((u) => u.id === id)?.nome)
      .filter(Boolean);
  };

  const calcularRepasseProfessorMes = (pId, mesRef) => {
    const prazoQuintoDiaUtil = calcularQuintoDiaUtilPagamento(mesRef);

    if (!pId || !mesRef) {
      return {
        detalhesTurmas: [],
        totalAulas: 0,
        jaPagoNoMes: false,
        pagamentoAnterior: null,
        prazoQuintoDiaUtil,
      };
    }

    const detalhesTurmas = [];
    let totalAulas = 0;

    cursos.forEach((c) => {
      const profsDaTurma = mapaProfsPorCurso[c.id] || [];
      if (!profsDaTurma.includes(String(pId))) return;

      const pagamentosTurmaMes = financeiro.filter((f) => {
        if (f.tipo !== 'receita' || f.status !== 'pago') return false;
        if (f.cursoId !== c.id) return false;
        return normalizarCompetencia(f).startsWith(mesRef);
      });

      const arrecadadoLiquido = pagamentosTurmaMes.reduce(
        (acc, item) => acc + (Number(item.valor) || 0),
        0
      );

      const rateio = calcularRateioCurso(arrecadadoLiquido, profsDaTurma.length);
      const valorEsteProf = rateio.valorPorProfessor;
      const percentualEsteProf = rateio.pctPorProfessor;

      const nomesColegas = profsDaTurma
        .map((id) => usuarios.find((u) => u.id === id)?.nome)
        .filter(Boolean);

      totalAulas += valorEsteProf;
      detalhesTurmas.push({
        cursoId: c.id,
        cursoTitulo: c.titulo,
        qtdPagamentos: pagamentosTurmaMes.length,
        arrecadadoLiquido,
        valorStudio: rateio.valorStudio,
        cotaDocenteTotal: rateio.cotaDocenteTotal,
        qtdProfs: rateio.qtdProfs,
        nomesProfs: nomesColegas,
        percentualEsteProf,
        valorEsteProf,
      });
    });

    const pagamentoAnterior = financeiro.find(
      (f) =>
        f.tipo === 'despesa_prof' &&
        f.status === 'pago' &&
        f.profId === pId &&
        (f.mesReferencia === mesRef || normalizarCompetencia(f).startsWith(mesRef))
    );

    return {
      detalhesTurmas,
      totalAulas: Number(totalAulas.toFixed(2)),
      jaPagoNoMes: Boolean(pagamentoAnterior),
      pagamentoAnterior,
      prazoQuintoDiaUtil,
    };
  };

  const calculoProfModal = useMemo(
    () => calcularRepasseProfessorMes(profSelecionadoId, mesRepasse),
    [profSelecionadoId, mesRepasse, cursos, financeiro, mapaProfsPorCurso, usuarios]
  );

  const profModalObj = useMemo(
    () => profs.find((p) => p.id === profSelecionadoId) || null,
    [profs, profSelecionadoId]
  );

  const valorLiquidoFinalRepasse = useMemo(() => {
    const base = calculoProfModal.totalAulas || 0;
    const bonus = Number(bonificacao) || 0;
    return Math.max(0, Number((base + bonus).toFixed(2)));
  }, [calculoProfModal.totalAulas, bonificacao]);

  const lancamentosFiltrados = useMemo(() => {
    const lista =
      periodo === 'todos'
        ? financeiro
        : financeiro.filter((item) => normalizarCompetencia(item).startsWith(periodo));
    return [...lista].sort((a, b) =>
      (b.dataPagamento || b.dataVencimento || b.criadoEm || '').localeCompare(
        a.dataPagamento || a.dataVencimento || a.criadoEm || ''
      )
    );
  }, [financeiro, periodo]);

  const resumo = useMemo(() => {
    const hoje = new Date().toISOString().split('T')[0];
    let recebidas = 0;
    let aReceberNoPrazo = 0;
    let vencidos = 0;
    let pagoProfs = 0;
    let cotaTotalProfsPrevista = 0;
    let studioCotaPrevista = 0;

    lancamentosFiltrados.forEach((item) => {
      const val = Number(item.valor) || 0;
      if (item.tipo === 'receita') {
        if (item.status === 'pago') {
          recebidas += val;
          const profsTurma = item.cursoId ? mapaProfsPorCurso[item.cursoId] || [] : [];
          const rateio = calcularRateioCurso(val, profsTurma.length);
          cotaTotalProfsPrevista += rateio.cotaDocenteTotal;
          studioCotaPrevista += rateio.valorStudio;
        } else if (item.status === 'pendente' || item.status === 'aguardando_conferencia') {
          if (item.dataVencimento && item.dataVencimento < hoje) vencidos += val;
          else aReceberNoPrazo += val;
        }
      } else if (item.tipo === 'despesa_prof' && item.status === 'pago') {
        pagoProfs += val;
      }
    });

    const aReceberTotal = aReceberNoPrazo + vencidos;
    const aPagarProfs = Math.max(0, Number((cotaTotalProfsPrevista - pagoProfs).toFixed(2)));
    const resultadoOperacional = Number((recebidas - pagoProfs).toFixed(2));

    return {
      recebidas,
      aReceberNoPrazo,
      vencidos,
      aReceberTotal,
      pagoProfs,
      aPagarProfs,
      cotaTotalProfsPrevista: Number(cotaTotalProfsPrevista.toFixed(2)),
      studioCotaPrevista: Number(studioCotaPrevista.toFixed(2)),
      resultadoOperacional,
    };
  }, [lancamentosFiltrados, mapaProfsPorCurso]);

  const rankingCursos = useMemo(() => {
    const mapa = {};
    lancamentosFiltrados.forEach((item) => {
      if (!item.cursoId) return;
      if (!mapa[item.cursoId]) mapa[item.cursoId] = { receita: 0, custoProfPago: 0, qtd: 0 };
      const val = Number(item.valor) || 0;
      if (item.tipo === 'receita' && item.status === 'pago') {
        mapa[item.cursoId].receita += val;
        mapa[item.cursoId].qtd += 1;
      } else if (item.tipo === 'despesa_prof' && item.status === 'pago') {
        mapa[item.cursoId].custoProfPago += val;
      }
    });

    return cursos
      .map((c) => {
        const dados = mapa[c.id] || { receita: 0, custoProfPago: 0, qtd: 0 };
        const profsIdsTurma = mapaProfsPorCurso[c.id] || [];
        const nomesProfs = profsIdsTurma
          .map((id) => usuarios.find((u) => u.id === id)?.nome)
          .filter(Boolean);
        const rateio = calcularRateioCurso(dados.receita, profsIdsTurma.length);

        return {
          ...c,
          qtdProfs: rateio.qtdProfs,
          nomesProfs,
          pctPorProfessor: rateio.pctPorProfessor,
          valorPorProfessor: rateio.valorPorProfessor,
          receita: dados.receita,
          cotaDocenteTotal: rateio.cotaDocenteTotal,
          custoProfPago: dados.custoProfPago,
          parteStudio: rateio.valorStudio,
        };
      })
      .sort((a, b) => b.parteStudio - a.parteStudio);
  }, [lancamentosFiltrados, cursos, mapaProfsPorCurso, usuarios]);

  const validarSenhaNaHoraDoPagamento = () => {
    if (!minhaSenhaFinanceiraSalva) {
      mostrarAviso(
        'Cadastre sua Senha Financeira na aba "Acessos & Senha Financeira" antes de autorizar pagamentos.',
        'erro'
      );
      return false;
    }
    if (senhaPagamentoDigitada.trim() !== minhaSenhaFinanceiraSalva) {
      mostrarAviso('Senha Financeira incorreta! O pagamento não foi realizado.', 'erro');
      return false;
    }
    return true;
  };

  const handleSalvarReceita = async (e) => {
    e.preventDefault();
    setSalvandoReceita(true);
    try {
      const alunoObj = usuarios.find((u) => u.id === alunoId);
      const cursoObj = cursos.find((c) => c.id === cursoIdReceita);
      const profsIdsCurso = cursoIdReceita ? mapaProfsPorCurso[cursoIdReceita] || [] : [];
      const rateio = calcularRateioCurso(valorReceita, profsIdsCurso.length);

      await addDoc(collection(db, 'financeiro'), {
        tipo: 'receita',
        tipoItem: 'curso',
        alunoId,
        alunoNomeAvulso: alunoObj?.nome || '',
        alunoEmail: alunoObj?.email || '',
        cursoId: cursoIdReceita,
        itemTitulo: cursoObj?.titulo || '',
        profsIdsSnapshot: profsIdsCurso,
        valorStudioPrevisto: statusReceita === 'pago' ? rateio.valorStudio : 0,
        cotaProfessoresPrevista: statusReceita === 'pago' ? rateio.cotaDocenteTotal : 0,
        valorPorProfessorPrevisto: statusReceita === 'pago' ? rateio.valorPorProfessor : 0,
        valor: Number(valorReceita),
        dataVencimento,
        dataPagamento: statusReceita === 'pago' ? new Date().toISOString().split('T')[0] : '',
        status: statusReceita,
        metodo: metodoReceita,
        observacao: observacaoReceita,
        registradoPorNome: meuPerfilAtual.nome || user?.email || 'Admin',
        criadoEm: new Date().toISOString(),
      });

      setModalReceitaAberto(false);
      setValorReceita('');
      setObservacaoReceita('');
      mostrarAviso('Recebimento registrado com sucesso!');
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao salvar pagamento: ' + err.message, 'erro');
    } finally {
      setSalvandoReceita(false);
    }
  };

  const abrirModalPagarProf = (profPreSelecionadoId = '') => {
    const alvo = profPreSelecionadoId || profs[0]?.id || '';
    const pObj = profs.find((p) => p.id === alvo);
    setProfSelecionadoId(alvo);
    setMesRepasse(periodo !== 'todos' ? periodo : mesAtualPadrao);
    setBonificacao('');
    setMotivoBonificacao('');
    setTipoChavePixForm(pObj?.tipoChavePix || 'cpf');
    setChavePixForm(pObj?.chavePix || '');
    setModoPagamentoProf(MERCADO_PAGO_REPASSE_ATIVO ? 'automatico_mp' : 'manual_pix');
    setSenhaPagamentoDigitada('');
    setMostrarSenhaPagamento(false);
    setModalPagarProfAberto(true);
  };

  const handleSelecionarProfNoModal = (novoProfId) => {
    setProfSelecionadoId(novoProfId);
    const pObj = profs.find((p) => p.id === novoProfId);
    setTipoChavePixForm(pObj?.tipoChavePix || 'cpf');
    setChavePixForm(pObj?.chavePix || '');
  };

  const handleConfirmarPagamentoProfessor = async (e) => {
    e.preventDefault();
    if (!profModalObj) return;

    if (!validarSenhaNaHoraDoPagamento()) return;

    if (valorLiquidoFinalRepasse <= 0) {
      mostrarAviso('O valor total a pagar precisa ser maior que R$ 0,00.', 'erro');
      return;
    }

    const chaveFinal = (chavePixForm || profModalObj.chavePix || '').trim();
    const tipoChaveFinal = tipoChavePixForm || profModalObj.tipoChavePix || 'cpf';

    if (modoPagamentoProf === 'automatico_mp' && !MERCADO_PAGO_REPASSE_ATIVO) {
      mostrarAviso(
        'O repasse automático via Mercado Pago está temporariamente suspenso. Utilize a baixa manual via PIX.',
        'erro'
      );
      return;
    }

    if (modoPagamentoProf === 'automatico_mp' && !chaveFinal) {
      mostrarAviso('Informe a Chave Pix do professor para realizar a transferência.', 'erro');
      return;
    }

    setProcessandoRepasse(true);
    try {
      if (chaveFinal && chaveFinal !== profModalObj.chavePix) {
        await updateDoc(doc(db, 'users', profModalObj.id), {
          chavePix: chaveFinal,
          tipoChavePix: tipoChaveFinal,
        });
      }

      let transacaoMpId = '';
      if (modoPagamentoProf === 'automatico_mp') {
        const resp = await fetch('/api/pagar-professor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profId: profModalObj.id,
            profNome: profModalObj.nome,
            chavePix: chaveFinal,
            tipoChavePix: tipoChaveFinal,
            valorTotal: valorLiquidoFinalRepasse,
            mesReferencia: mesRepasse,
            referenciaUnica: `repasse_${profModalObj.id}_${mesRepasse}_${Date.now()}`,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Erro ao processar Pix no Mercado Pago.');
        }
        transacaoMpId = data.transacaoId || '';
      }

      const hoje = new Date().toISOString().split('T')[0];
      const prazoLimite = calculoProfModal.prazoQuintoDiaUtil;
      const bonusNum = Number(bonificacao) || 0;
      const resumoTurmasTexto = calculoProfModal.detalhesTurmas
        .map(
          (t) =>
            `${t.cursoTitulo} (${t.qtdProfs} prof${t.qtdProfs > 1 ? 's' : ''} • ${
              t.percentualEsteProf
            }%): R$ ${t.valorEsteProf.toFixed(2)}`
        )
        .join(' | ');

      await addDoc(collection(db, 'financeiro'), {
        tipo: 'despesa_prof',
        profId: profModalObj.id,
        profNome: profModalObj.nome,
        mesReferencia: mesRepasse,
        dataLimiteQuintoDiaUtil: prazoLimite?.iso || hoje,
        valorBaseTurmas: calculoProfModal.totalAulas,
        bonificacao: bonusNum,
        motivoBonificacao: motivoBonificacao.trim(),
        valor: valorLiquidoFinalRepasse,
        dataVencimento: prazoLimite?.iso || hoje,
        dataPagamento: hoje,
        status: 'pago',
        metodo:
          modoPagamentoProf === 'automatico_mp'
            ? `Pix Automático MP (${transacaoMpId})`
            : 'Pix / Transferência Manual',
        chavePixUtilizada: chaveFinal,
        detalhesCalculo: resumoTurmasTexto,
        observacao: `Repasse ${mesRepasse} (Prazo 5º dia útil: ${prazoLimite?.br || '—'}) — ${
          profModalObj.nome
        }${bonusNum > 0 ? ` (+ Bônus R$ ${bonusNum.toFixed(2)})` : ''}`,
        autorizadoPorId: user?.uid || '',
        autorizadoPorNome: meuPerfilAtual.nome || user?.email || 'Admin',
        criadoEm: new Date().toISOString(),
      });

      mostrarAviso(
        `Pagamento de R$ ${valorLiquidoFinalRepasse
          .toFixed(2)
          .replace('.', ',')} para ${profModalObj.nome} concluído e registrado!`
      );
      setModalPagarProfAberto(false);
      setSenhaPagamentoDigitada('');
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro no pagamento ao professor: ' + err.message, 'erro');
    } finally {
      setProcessandoRepasse(false);
    }
  };

  const handleSalvarChavePixProfessor = async (e) => {
    e.preventDefault();
    if (!modalEditarPixProf) return;
    setSalvandoPix(true);
    try {
      await updateDoc(doc(db, 'users', modalEditarPixProf.id), {
        tipoChavePix: editPixTipo,
        chavePix: editPixValor.trim(),
      });
      setModalEditarPixProf(null);
      mostrarAviso('Chave Pix atualizada com sucesso!');
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao salvar Chave Pix: ' + err.message, 'erro');
    } finally {
      setSalvandoPix(false);
    }
  };

  const handleEstornar = (item) => {
    if (!minhaSenhaFinanceiraSalva) {
      mostrarAviso(
        'Defina sua Senha Financeira na aba "Acessos & Senha Financeira" antes de estornar.',
        'erro'
      );
      return;
    }
    setDialogoInput1('');
    setDialogoInput2('');
    setDialogoAcao({
      tipo: 'estornar',
      titulo: 'Autorizar Estorno de Lançamento',
      descricao: `Informe sua Senha Financeira e o motivo para estornar R$ ${Number(item.valor || 0)
        .toFixed(2)
        .replace('.', ',')}. A matrícula, ingresso/mesa de evento ou pedido/encomenda vinculado voltará ao estado de não vendido.`,
      item,
    });
  };

  const buscarDocumentosVinculados = async (item) => {
    const matriculasMap = new Map();
    const reservasMap = new Map();

    const idsMatDiretos = [
      ...(item.matriculaId ? [item.matriculaId] : []),
      ...(Array.isArray(item.matriculasIds) ? item.matriculasIds : []),
      ...(Array.isArray(item.matriculaIds) ? item.matriculaIds : []),
    ].filter(Boolean);

    idsMatDiretos.forEach((id) => matriculasMap.set(String(id), { id: String(id) }));

    const idsResDiretos = [
      ...(item.reservaId ? [item.reservaId] : []),
      ...(Array.isArray(item.reservasIds) ? item.reservasIds : []),
      ...(Array.isArray(item.reservaIds) ? item.reservaIds : []),
    ].filter(Boolean);

    idsResDiretos.forEach((id) => reservasMap.set(String(id), { id: String(id) }));

    (matriculas || []).forEach((m) => {
      if (!m?.id) return;
      const bateId = idsMatDiretos.includes(String(m.id));
      const bateFin = item.id && m.financeiroId === item.id;
      const bateProt = item.protocolo && m.protocolo === item.protocolo;
      if (bateId || bateFin || bateProt) {
        matriculasMap.set(String(m.id), m);
      }
    });

    try {
      if (item.id) {
        const snapMatFin = await getDocs(
          query(collection(db, 'matriculas'), where('financeiroId', '==', item.id))
        );
        snapMatFin.forEach((d) => matriculasMap.set(d.id, { id: d.id, ...d.data() }));
      }
      if (item.protocolo) {
        const snapMatProt = await getDocs(
          query(collection(db, 'matriculas'), where('protocolo', '==', item.protocolo))
        );
        snapMatProt.forEach((d) => matriculasMap.set(d.id, { id: d.id, ...d.data() }));
      }
    } catch (errQueryMat) {
      console.warn('Aviso ao consultar matrículas vinculadas:', errQueryMat);
    }

    try {
      if (item.id) {
        const snapResFin = await getDocs(
          query(collection(db, 'reservas_produtos'), where('financeiroId', '==', item.id))
        );
        snapResFin.forEach((d) => reservasMap.set(d.id, { id: d.id, ...d.data() }));
      }
      if (item.protocolo) {
        const snapResProt = await getDocs(
          query(collection(db, 'reservas_produtos'), where('protocolo', '==', item.protocolo))
        );
        snapResProt.forEach((d) => reservasMap.set(d.id, { id: d.id, ...d.data() }));

        const snapResCod = await getDocs(
          query(collection(db, 'reservas_produtos'), where('codigoReserva', '==', item.protocolo))
        );
        snapResCod.forEach((d) => reservasMap.set(d.id, { id: d.id, ...d.data() }));
      }
    } catch (errQueryRes) {
      console.warn('Aviso ao consultar reservas de produtos vinculadas:', errQueryRes);
    }

    return {
      matriculasVinculadas: Array.from(matriculasMap.values()),
      reservasVinculadas: Array.from(reservasMap.values()),
    };
  };

  const devolverEstoqueItensPedido = async (item, agoraIso, reservasVinculadas = []) => {
    const itensParaDevolver = [];

    if (item.estoqueJaBaixado) {
      if (Array.isArray(item.itensCarrinho) && item.itensCarrinho.length > 0) {
        item.itensCarrinho
          .filter((it) => (it.tipo === 'produto' || it.produtoId) && !it.sobEncomenda)
          .forEach((it) => {
            itensParaDevolver.push({
              produtoId: it.produtoId,
              variacaoId: it.variacaoId || null,
              variacaoRotulo: it.variacaoRotulo || '',
              quantidade: Math.max(1, Number(it.quantidade) || 1),
            });
          });
      } else if (item.produtoId && !item.sobEncomenda) {
        itensParaDevolver.push({
          produtoId: item.produtoId,
          variacaoId: item.variacaoId || null,
          variacaoRotulo: item.variacaoRotulo || '',
          quantidade: Math.max(1, Number(item.quantidade) || 1),
        });
      }
    } else {
      reservasVinculadas.forEach((res) => {
        if (res.status === 'reservado' && !res.sobEncomenda && res.produtoId) {
          itensParaDevolver.push({
            produtoId: res.produtoId,
            variacaoId: res.variacaoId || null,
            variacaoRotulo: res.variacaoRotulo || '',
            quantidade: Math.max(1, Number(res.quantidade) || 1),
          });
        }
      });
    }

    for (const it of itensParaDevolver) {
      if (!it.produtoId) continue;
      const qtd = Math.max(1, Number(it.quantidade) || 1);
      const prodRef = doc(db, 'produtos', it.produtoId);

      try {
        await runTransaction(db, async (transaction) => {
          const prodSnap = await transaction.get(prodRef);
          if (!prodSnap.exists()) return;
          const prodData = prodSnap.data();
          if (prodData.sobEncomenda) return;

          if (prodData.temVariacoes && Array.isArray(prodData.variacoes)) {
            const novasVariacoes = prodData.variacoes.map((v) => {
              const corresponde =
                (it.variacaoId && v.id === it.variacaoId) ||
                (it.variacaoRotulo && v.rotulo === it.variacaoRotulo);
              if (!corresponde) return v;
              return {
                ...v,
                estoque: (Number(v.estoque) || 0) + qtd,
              };
            });
            const novoEstoqueTotal = novasVariacoes.reduce(
              (acc, v) => acc + (Number(v.estoque) || 0),
              0
            );
            transaction.update(prodRef, {
              variacoes: novasVariacoes,
              estoque: novoEstoqueTotal,
              atualizadoEm: agoraIso,
            });
          } else {
            transaction.update(prodRef, {
              estoque: (Number(prodData.estoque) || 0) + qtd,
              atualizadoEm: agoraIso,
            });
          }
        });
      } catch (errEstoque) {
        console.warn('Aviso ao devolver estoque do produto:', it.produtoId, errEstoque);
      }
    }
  };

  const reverterItensParaNaoVendido = async (item, motivoCancelamento, nomeResponsavel) => {
    const agoraIso = new Date().toISOString();
    const { matriculasVinculadas, reservasVinculadas } = await buscarDocumentosVinculados(item);

    await devolverEstoqueItensPedido(item, agoraIso, reservasVinculadas);

    for (const mat of matriculasVinculadas) {
      if (!mat?.id || mat.status === 'cancelada') continue;
      await updateDoc(doc(db, 'matriculas', mat.id), {
        status: 'cancelada',
        motivoCancelamento,
        canceladoEm: agoraIso,
        canceladoPorNome: nomeResponsavel,
      }).catch(() => {});
    }

    for (const res of reservasVinculadas) {
      if (!res?.id || res.status === 'cancelada') continue;
      await updateDoc(doc(db, 'reservas_produtos', res.id), {
        status: 'cancelada',
        motivoCancelamento,
        canceladoEm: agoraIso,
        canceladoPorNome: nomeResponsavel,
      }).catch(() => {});
    }

    if (item.estoqueJaBaixado) {
      await updateDoc(doc(db, 'financeiro', item.id), {
        estoqueJaBaixado: false,
      }).catch(() => {});
    }
  };

  const handleSincronizarNaoVendido = async (item) => {
    try {
      const nomeResponsavel = meuPerfilAtual.nome || user?.email || 'Admin';
      const motivo =
        item.status === 'estornado'
          ? `Estornado no financeiro${item.motivoEstorno ? `: ${item.motivoEstorno}` : ''}`
          : item.motivoNaoReconhecido || 'PIX não reconhecido na conferência financeira';

      await reverterItensParaNaoVendido(item, motivo, nomeResponsavel);
      mostrarAviso('Vaga, ingresso ou pedido vinculado voltou ao estado de não vendido!');
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao liberar vaga/pedido vinculado: ' + err.message, 'erro');
    }
  };

  const executarEstornoConfirmado = async (item, senhaInformada, motivo) => {
    if (senhaInformada.trim() !== minhaSenhaFinanceiraSalva) {
      mostrarAviso('Senha Financeira incorreta! Estorno não autorizado.', 'erro');
      return;
    }
    if (!motivo.trim()) {
      mostrarAviso('Informe o motivo do estorno.', 'erro');
      return;
    }

    try {
      const nomeResponsavel = meuPerfilAtual.nome || user?.email || 'Admin';
      const motivoLimpo = motivo.trim();

      await reverterItensParaNaoVendido(
        item,
        `Estornado no financeiro: ${motivoLimpo}`,
        nomeResponsavel
      );

      await updateDoc(doc(db, 'financeiro', item.id), {
        status: 'estornado',
        motivoEstorno: motivoLimpo,
        estornadoPorNome: nomeResponsavel,
        dataEstorno: new Date().toISOString().split('T')[0],
      });
      mostrarAviso(
        'Lançamento estornado e matrícula/ingresso/pedido devolvido ao estado de não vendido!'
      );
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao estornar: ' + err.message, 'erro');
    }
  };

  const isLancamentoDeCurso = (item) => {
    if (item.eventoId || item.produtoId) return false;
    if (item.tipoItem === 'evento' || item.tipoItem === 'produto' || item.tipoItem === 'carrinho') {
      return false;
    }
    return Boolean(item.cursoId || item.tipoItem === 'curso');
  };

  const baixarEstoqueItensPedido = async (item, agoraIso) => {
    if (item.estoqueJaBaixado) return;

    const itensParaBaixar =
      Array.isArray(item.itensCarrinho) && item.itensCarrinho.length > 0
        ? item.itensCarrinho.filter(
            (it) => (it.tipo === 'produto' || it.produtoId) && !it.sobEncomenda
          )
        : item.produtoId && !item.sobEncomenda
        ? [
            {
              produtoId: item.produtoId,
              variacaoId: item.variacaoId || null,
              variacaoRotulo: item.variacaoRotulo || '',
              quantidade: Math.max(1, Number(item.quantidade) || 1),
            },
          ]
        : [];

    for (const it of itensParaBaixar) {
      if (!it.produtoId) continue;
      const qtd = Math.max(1, Number(it.quantidade) || 1);
      const prodRef = doc(db, 'produtos', it.produtoId);

      try {
        await runTransaction(db, async (transaction) => {
          const prodSnap = await transaction.get(prodRef);
          if (!prodSnap.exists()) return;
          const prodData = prodSnap.data();
          if (prodData.sobEncomenda) return;

          if (prodData.temVariacoes && Array.isArray(prodData.variacoes)) {
            const novasVariacoes = prodData.variacoes.map((v) => {
              const corresponde =
                (it.variacaoId && v.id === it.variacaoId) ||
                (it.variacaoRotulo && v.rotulo === it.variacaoRotulo);
              if (!corresponde) return v;
              return {
                ...v,
                estoque: Math.max(0, (Number(v.estoque) || 0) - qtd),
              };
            });
            const novoEstoqueTotal = novasVariacoes.reduce(
              (acc, v) => acc + (Number(v.estoque) || 0),
              0
            );
            transaction.update(prodRef, {
              variacoes: novasVariacoes,
              estoque: novoEstoqueTotal,
              atualizadoEm: agoraIso,
            });
          } else {
            transaction.update(prodRef, {
              estoque: Math.max(0, (Number(prodData.estoque) || 0) - qtd),
              atualizadoEm: agoraIso,
            });
          }
        });
      } catch (errEstoque) {
        console.warn('Aviso ao atualizar estoque do produto:', it.produtoId, errEstoque);
      }
    }
  };

  const handleBaixarPagamento = (item) => {
    const isPixDireto = item.status === 'aguardando_conferencia';
    if (isPixDireto) {
      const isCurso = isLancamentoDeCurso(item);
      const isProdutoOuCarrinho = Boolean(
        item.produtoId ||
          item.reservaId ||
          (Array.isArray(item.reservasIds) && item.reservasIds.length > 0) ||
          item.tipoItem === 'produto' ||
          item.tipoItem === 'carrinho'
      );
      const acaoTexto = isCurso
        ? 'e ativar a matrícula/acesso de aluno na plataforma'
        : isProdutoOuCarrinho
        ? 'e liberar os produtos/ingressos do pedido'
        : '(compra avulsa de evento/produto)';
      setDialogoAcao({
        tipo: 'aprovar_pix',
        titulo: 'Confirmar Recebimento de PIX',
        descricao: `Confirmar que o PIX de R$ ${Number(item.valor || 0)
          .toFixed(2)
          .replace('.', ',')} (${
          item.alunoNome || item.alunoNomeAvulso || item.compradorNome || 'Comprador(a)'
        }) foi recebido ${acaoTexto}?`,
        item,
      });
      return;
    }
    executarBaixaPagamento(item);
  };

  const executarBaixaPagamento = async (item) => {
    const isPixDireto = item.status === 'aguardando_conferencia';
    const isCurso = isLancamentoDeCurso(item);
    const isProdutoOuCarrinho = Boolean(
      item.produtoId ||
        item.reservaId ||
        (Array.isArray(item.reservasIds) && item.reservasIds.length > 0) ||
        item.tipoItem === 'produto' ||
        item.tipoItem === 'carrinho'
    );
    const destinoItem =
      item.itemTitulo || item.tituloItem || item.descricao || 'Atividade No Compasso';
    const emailDestinatario = (item.alunoEmail || item.email || '').trim();

    try {
      const hoje = new Date().toISOString().split('T')[0];
      const agoraIso = new Date().toISOString();
      const nomeAprovador = meuPerfilAtual.nome || user?.email || 'Admin';
      const profsIdsCurso = item.cursoId ? mapaProfsPorCurso[item.cursoId] || [] : [];
      const rateio = calcularRateioCurso(item.valor, profsIdsCurso.length);

      // 1. Baixa estoque de produtos vinculados (se houver)
      if (isProdutoOuCarrinho) {
        await baixarEstoqueItensPedido(item, agoraIso);
      }

      // 2. Atualiza lançamento financeiro
      await updateDoc(doc(db, 'financeiro', item.id), {
        status: 'pago',
        dataPagamento: hoje,
        ...(isProdutoOuCarrinho ? { estoqueJaBaixado: true } : {}),
        ...(isCurso && profsIdsCurso.length > 0
          ? {
              profsIdsSnapshot: profsIdsCurso,
              valorStudioPrevisto: rateio.valorStudio,
              cotaProfessoresPrevista: rateio.cotaDocenteTotal,
              valorPorProfessorPrevisto: rateio.valorPorProfessor,
            }
          : {}),
        ...(isPixDireto
          ? {
              aprovadoEm: agoraIso,
              aprovadoPor: nomeAprovador,
              metodo: 'PIX Direto (Confirmado)',
            }
          : {
              recebidoPorNome: nomeAprovador,
            }),
      });

      // 3. Libera matrícula de curso, ingresso de evento ou reserva de produto
      const { matriculasVinculadas, reservasVinculadas } = await buscarDocumentosVinculados(item);

      if (isCurso) {
        for (const mat of matriculasVinculadas) {
          if (!mat?.id) continue;
          await updateDoc(doc(db, 'matriculas', mat.id), {
            status: 'ativa',
            dataAtivacao: agoraIso,
            ...(isPixDireto ? { formaPagamento: 'PIX Direto (Confirmado)' } : {}),
          }).catch(() => {});
        }

        const uidPerfil = item.alunoId || item.usuarioId;
        if (uidPerfil) {
          const userRef = doc(db, 'users', uidPerfil);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const uData = userSnap.data();
            const rolesAtuais = Array.isArray(uData.roles)
              ? uData.roles
              : uData.role && uData.role !== 'comprador_evento'
              ? [uData.role]
              : [];
            const novasRoles = Array.from(new Set([...rolesAtuais, 'aluno']));
            await updateDoc(userRef, {
              roles: novasRoles,
              role: uData.role && uData.role !== 'comprador_evento' ? uData.role : 'aluno',
              acessoAtivo: true,
            });
          }
        }
      } else {
        for (const mat of matriculasVinculadas) {
          if (!mat?.id) continue;
          await updateDoc(doc(db, 'matriculas', mat.id), {
            status: 'confirmado_evento',
            dataAtivacao: agoraIso,
            ...(isPixDireto ? { formaPagamento: 'PIX Direto (Confirmado)' } : {}),
          }).catch(() => {});
        }

        for (const res of reservasVinculadas) {
          if (!res?.id) continue;
          await updateDoc(doc(db, 'reservas_produtos', res.id), {
            status: 'concluida',
            concluidoEm: agoraIso,
            concluidoPorNome: nomeAprovador,
          }).catch(() => {});
        }
      }

      if (isPixDireto && emailDestinatario) {
        try {
          await fetch('/api/enviar-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: emailDestinatario,
              subject: isCurso
                ? `Pagamento Confirmado & Matrícula Ativa: ${destinoItem} — No Compasso`
                : `Pagamento Confirmado: ${destinoItem} — No Compasso`,
              badge: isCurso ? 'Matrícula Ativada' : 'Pedido / Ingresso Liberado',
              tituloDestaque: isCurso
                ? `Seu PIX foi confirmado para ${destinoItem}!`
                : `Recebemos seu PIX referente a ${destinoItem}!`,
              protocolo: item.protocolo || item.codigoComprovante || '',
              text: isCurso
                ? [
                    `Olá, ${item.alunoNome || item.alunoNomeAvulso || 'Aluno(a)'}!`,
                    ``,
                    `Confirmamos o recebimento do seu PIX referente à turma "${destinoItem}" (Valor: R$ ${Number(
                      item.valor || 0
                    )
                      .toFixed(2)
                      .replace('.', ',')}).`,
                    `Sua matrícula está ativa e você já pode acompanhar tudo pelo Portal do Aluno.`,
                    ``,
                    `Equipe No Compasso Studio de Dança`,
                  ].join('\n')
                : [
                    `Olá, ${item.alunoNome || item.alunoNomeAvulso || item.compradorNome || 'Cliente'}!`,
                    ``,
                    `Confirmamos o recebimento do seu PIX referente a "${destinoItem}" (Valor: R$ ${Number(
                      item.valor || 0
                    )
                      .toFixed(2)
                      .replace('.', ',')}).`,
                    `Seu pedido/ingresso já está liberado em nossa base. Apresente seu protocolo na entrada do evento ou retirada no Studio.`,
                    ``,
                    `Equipe No Compasso Studio de Dança`,
                  ].join('\n'),
              ctaTexto: isCurso ? 'Acessar Meu Portal do Aluno' : 'Falar no WhatsApp do Studio',
              ctaUrl: isCurso ? window.location.origin : 'https://wa.me/5568999816141',
            }),
          });
        } catch (errEmail) {
          console.warn('Pagamento aprovado, mas houve falha ao enviar e-mail:', errEmail);
        }
      }

      mostrarAviso('Recebimento confirmado e liberado!');
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao confirmar recebimento: ' + err.message, 'erro');
    }
  };

  const handleNaoReconhecerPix = (item) => {
    setDialogoInput1('PIX não localizado no extrato bancário');
    setDialogoInput2('');
    setDialogoAcao({
      tipo: 'nao_reconhecer',
      titulo: 'Marcar como PIX Não Reconhecido',
      descricao: `Marcar o pagamento de ${
        item.alunoNome || item.alunoNomeAvulso || item.compradorNome || 'Comprador(a)'
      } (R$ ${Number(item.valor || 0)
        .toFixed(2)
        .replace('.', ',')}) como não localizado no extrato bancário?`,
      item,
    });
  };

  const executarNaoReconhecerPix = async (item, motivo) => {
    try {
      const hoje = new Date().toISOString().split('T')[0];
      const agoraIso = new Date().toISOString();
      const nomeResponsavel = meuPerfilAtual.nome || user?.email || 'Admin';
      const motivoLimpo = (motivo || '').trim() || 'PIX não reconhecido na conferência';

      await reverterItensParaNaoVendido(item, motivoLimpo, nomeResponsavel);

      await updateDoc(doc(db, 'financeiro', item.id), {
        status: 'nao_reconhecido',
        motivoNaoReconhecido: motivoLimpo,
        naoReconhecidoPor: nomeResponsavel,
        naoReconhecidoEm: agoraIso,
        dataConferencia: hoje,
      });

      mostrarAviso(
        'Lançamento marcado como "PIX Não Reconhecido" e vaga/ingresso/pedido devolvido ao estado de não vendido!'
      );
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao marcar PIX como não reconhecido: ' + err.message, 'erro');
    }
  };

  const handleCadastrarNovoAcessoFinanceiro = async (e) => {
    e.preventDefault();
    if (!novoAdminIdSelecionado) {
      mostrarAviso('Selecione um usuário cadastrado na lista.', 'erro');
      return;
    }
    const senhaLimpa = novaSenhaNovoAdmin.trim();
    if (senhaLimpa.length < 4) {
      mostrarAviso('A senha financeira deve ter pelo menos 4 caracteres.', 'erro');
      return;
    }

    const usuarioAlvo = usuarios.find((u) => u.id === novoAdminIdSelecionado);
    if (!usuarioAlvo) return;

    const papeisAtuais = Array.isArray(usuarioAlvo.roles)
      ? usuarioAlvo.roles
      : usuarioAlvo.role
      ? [usuarioAlvo.role]
      : ['aluno'];
    const novosPapeis = Array.from(new Set([...papeisAtuais, 'admin']));

    setSalvandoAcessoId(usuarioAlvo.id);
    try {
      await updateDoc(doc(db, 'users', usuarioAlvo.id), {
        roles: novosPapeis,
        role: 'admin',
        acessoFinanceiro: true,
        senhaFinanceira: senhaLimpa,
      });
      setNovoAdminIdSelecionado('');
      setNovaSenhaNovoAdmin('');
      mostrarAviso(`Acesso financeiro e senha liberados para ${usuarioAlvo.nome}!`);
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao liberar novo acesso: ' + err.message, 'erro');
    } finally {
      setSalvandoAcessoId(null);
    }
  };

  const handleToggleAcessoAdmin = async (adminAlvo) => {
    const novoStatus = !adminAlvo.acessoFinanceiro;
    if (!novoStatus && adminAlvo.id === user?.uid) {
      mostrarAviso('Você não pode remover o seu próprio acesso financeiro.', 'erro');
      return;
    }
    setSalvandoAcessoId(adminAlvo.id);
    try {
      await updateDoc(doc(db, 'users', adminAlvo.id), {
        acessoFinanceiro: novoStatus,
      });
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao atualizar permissão: ' + err.message, 'erro');
    } finally {
      setSalvandoAcessoId(null);
    }
  };

  const handleSalvarSenhaFinanceiraAdmin = async (adminAlvo) => {
    const novaSenha = (novasSenhasAdmin[adminAlvo.id] || '').trim();
    if (novaSenha.length < 4) {
      mostrarAviso('A senha específica do financeiro deve ter pelo menos 4 caracteres.', 'erro');
      return;
    }
    setSalvandoAcessoId(adminAlvo.id);
    try {
      await updateDoc(doc(db, 'users', adminAlvo.id), {
        acessoFinanceiro: true,
        senhaFinanceira: novaSenha,
      });
      setNovasSenhasAdmin((prev) => ({ ...prev, [adminAlvo.id]: '' }));
      mostrarAviso(`Senha de pagamento de ${adminAlvo.nome} salva com sucesso!`);
      if (recarregar) recarregar();
    } catch (err) {
      mostrarAviso('Erro ao salvar senha financeira: ' + err.message, 'erro');
    } finally {
      setSalvandoAcessoId(null);
    }
  };

  const getNomeUsuario = (id, fallback) =>
    usuarios.find((u) => u.id === id)?.nome || fallback || '—';
  const getNomeCurso = (id, fallback) =>
    cursos.find((c) => c.id === id)?.titulo || fallback || 'Geral / Evento';

  if (!tenhoAcessoFinanceiro) {
    return (
      <div className="bg-white rounded-3xl border border-red-200 p-10 text-center max-w-lg mx-auto my-8 shadow-sm space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <Lock size={28} />
        </div>
        <h3 className="text-xl font-bold uppercase font-condensed text-[#4A041C]">
          Acesso Restrito ao Financeiro
        </h3>
        <p className="text-sm text-zinc-600">
          Esta aba é liberada apenas para administradores especificamente autorizados.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {avisoTela && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs font-bold shadow-sm ${
            avisoTela.tipo === 'erro'
              ? 'bg-red-50 border-red-300 text-red-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-950'
          }`}
        >
          <span>{avisoTela.texto}</span>
          <button
            type="button"
            onClick={() => setAvisoTela(null)}
            className="p-1 rounded-lg hover:bg-black/5"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {!minhaSenhaFinanceiraSalva && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <KeyRound size={22} className="text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong className="text-xs font-bold uppercase text-amber-950 block">
                Cadastre sua Senha para Autorizar Pagamentos
              </strong>
              <p className="text-xs text-amber-900">
                Defina sua senha na aba <strong>"Acessos & Senha Financeira"</strong>. Ela será
                pedida apenas na hora de realizar pagamentos aos professores.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubAba('acessos')}
            className="rounded-xl bg-[#4A041C] px-4 py-2 text-xs font-bold uppercase text-white hover:bg-[#D81B60] shrink-0"
          >
            Cadastrar Senha
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-zinc-200 shadow-sm">
        <button
          type="button"
          onClick={() => setSubAba('caixa')}
          className={`flex-1 min-w-[150px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold uppercase transition ${
            subAba === 'caixa'
              ? 'bg-[#4A041C] text-white shadow'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <Wallet size={16} />
          Caixa & Movimentações
        </button>
        <button
          type="button"
          onClick={() => setSubAba('professores')}
          className={`flex-1 min-w-[150px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold uppercase transition ${
            subAba === 'professores'
              ? 'bg-[#D81B60] text-white shadow'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <Users size={16} />
          Professores & Chaves Pix ({profs.length})
        </button>
        <button
          type="button"
          onClick={() => setSubAba('acessos')}
          className={`flex-1 min-w-[150px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold uppercase transition ${
            subAba === 'acessos'
              ? 'bg-[#4A041C] text-white shadow'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <ShieldCheck size={16} />
          Acessos & Senha Financeira
        </button>
      </div>

      {subAba === 'caixa' && (
        <>
          {radarMensalidades.totalGeral > 0 && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                    Radar de Mensalidades (Janela de 7 Dias)
                  </span>
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-100 text-red-800 font-bold">
                      <AlertTriangle size={13} />
                      {radarMensalidades.vencidas.length} Vencida(s) (Em atraso): R${' '}
                      {radarMensalidades.totalVencidas.toFixed(2).replace('.', ',')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 font-bold">
                      <Clock size={13} />
                      {radarMensalidades.aVencer.length} A Vencer (No prazo): R${' '}
                      {radarMensalidades.totalAVencer.toFixed(2).replace('.', ',')}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setRadarExpandido((prev) => !prev)}
                  className="self-start sm:self-center inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-bold uppercase text-zinc-700 hover:bg-zinc-100"
                >
                  {radarExpandido ? (
                    <>
                      Recolher <ChevronUp size={14} />
                    </>
                  ) : (
                    <>
                      Expandir ({radarMensalidades.totalGeral}) <ChevronDown size={14} />
                    </>
                  )}
                </button>
              </div>

              {radarExpandido && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-zinc-100">
                  <div className="rounded-xl border border-red-200 bg-red-50/40 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-red-800 flex items-center gap-1.5">
                        <AlertTriangle size={15} />
                        Mensalidades Vencidas ({radarMensalidades.vencidas.length})
                      </span>
                      <strong className="text-xs text-red-800">
                        R$ {radarMensalidades.totalVencidas.toFixed(2).replace('.', ',')}
                      </strong>
                    </div>

                    {radarMensalidades.vencidas.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-2">
                        Nenhuma mensalidade vencida no momento.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {radarMensalidades.vencidas.map((item) => (
                          <div
                            key={item.id}
                            className="p-3 rounded-xl bg-white border border-red-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <strong className="text-zinc-900 block">{item.alunoNome}</strong>
                              <span className="text-[11px] text-zinc-500 block">
                                {item.cursoTitulo}
                              </span>
                              <span className="inline-block mt-1 px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold uppercase">
                                Venceu há {Math.abs(item.diffDias)}d ({item.vencimentoBr})
                              </span>
                            </div>
                            <div className="text-right space-y-1.5 shrink-0">
                              <strong className="text-sm font-bold text-red-700 block">
                                R$ {item.valor.toFixed(2).replace('.', ',')}
                              </strong>
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                {item.telefone ? (
                                  <a
                                    href={gerarLinkWhatsAppCobranca(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[10px] font-bold text-white"
                                  >
                                    <MessageCircle size={12} /> WhatsApp
                                  </a>
                                ) : null}

                                {item.email ? (
                                  <button
                                    type="button"
                                    disabled={enviandoEmailCobrancaId === item.id}
                                    onClick={() => handleEnviarEmailCobranca(item)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#4A041C] hover:bg-[#D81B60] px-2.5 py-1 text-[10px] font-bold text-white disabled:opacity-50"
                                  >
                                    <Send size={11} />
                                    {enviandoEmailCobrancaId === item.id ? 'Enviando...' : 'E-mail'}
                                  </button>
                                ) : null}

                                {!item.telefone && !item.email && (
                                  <span className="text-[10px] text-zinc-400 block">
                                    Sem contato
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-sky-900 flex items-center gap-1.5">
                        <Clock size={15} />
                        A Vencer nos Próximos 7 Dias ({radarMensalidades.aVencer.length})
                      </span>
                      <strong className="text-xs text-sky-900">
                        R$ {radarMensalidades.totalAVencer.toFixed(2).replace('.', ',')}
                      </strong>
                    </div>

                    {radarMensalidades.aVencer.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-2">
                        Nenhuma mensalidade próxima do vencimento.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {radarMensalidades.aVencer.map((item) => (
                          <div
                            key={item.id}
                            className="p-3 rounded-xl bg-white border border-sky-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <strong className="text-zinc-900 block">{item.alunoNome}</strong>
                              <span className="text-[11px] text-zinc-500 block">
                                {item.cursoTitulo}
                              </span>
                              <span className="inline-block mt-1 px-2 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-bold uppercase">
                                {item.diffDias === 0
                                  ? `Vence hoje (${item.vencimentoBr})`
                                  : `Vence em ${item.diffDias} dia(s) (${item.vencimentoBr})`}
                              </span>
                            </div>
                            <div className="text-right space-y-1.5 shrink-0">
                              <strong className="text-sm font-bold text-[#4A041C] block">
                                R$ {item.valor.toFixed(2).replace('.', ',')}
                              </strong>
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                {item.telefone ? (
                                  <a
                                    href={gerarLinkWhatsAppCobranca(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[10px] font-bold text-white"
                                  >
                                    <MessageCircle size={12} /> WhatsApp
                                  </a>
                                ) : null}

                                {item.email ? (
                                  <button
                                    type="button"
                                    disabled={enviandoEmailCobrancaId === item.id}
                                    onClick={() => handleEnviarEmailCobranca(item)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#4A041C] hover:bg-[#D81B60] px-2.5 py-1 text-[10px] font-bold text-white disabled:opacity-50"
                                  >
                                    <Send size={11} />
                                    {enviandoEmailCobrancaId === item.id ? 'Enviando...' : 'E-mail'}
                                  </button>
                                ) : null}

                                {!item.telefone && !item.email && (
                                  <span className="text-[10px] text-zinc-400 block">
                                    Sem contato
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-zinc-200 shadow-sm">
            <div className="flex items-center gap-3">
              <Filter size={18} className="text-[#4A041C]" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Mês / Período:
              </span>
              <input
                type="month"
                value={periodo === 'todos' ? '' : periodo}
                onChange={(e) => setPeriodo(e.target.value || 'todos')}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-800 focus:border-[#D81B60] focus:outline-none"
              />
              {periodo !== 'todos' && (
                <button
                  onClick={() => setPeriodo('todos')}
                  className="text-xs font-semibold text-[#D81B60] hover:underline"
                >
                  Ver tudo
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => setModalReceitaAberto(true)}
                className="flex items-center gap-2 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition shadow-sm"
              >
                <PlusCircle size={17} />
                Registrar Pagamento (Aluno)
              </button>
              <button
                onClick={() => abrirModalPagarProf()}
                className="flex items-center gap-2 rounded-xl bg-[#4A041C] hover:bg-[#2D0210] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition shadow-sm"
              >
                <DollarSign size={17} />
                Pagar Professor
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-emerald-600 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Receitas Recebidas
                  </span>
                  <TrendingUp size={20} />
                </div>
                <p className="text-3xl font-bold font-condensed text-zinc-900">
                  R$ {resumo.recebidas.toFixed(2).replace('.', ',')}
                </p>
              </div>
              <p className="text-xs text-zinc-500 mt-2">
                Cota Studio (50% cursos):{' '}
                <strong>R$ {resumo.studioCotaPrevista.toFixed(2).replace('.', ',')}</strong>
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-sky-600 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Receitas a Receber
                  </span>
                  <Clock size={20} />
                </div>
                <p className="text-3xl font-bold font-condensed text-zinc-900">
                  R$ {resumo.aReceberTotal.toFixed(2).replace('.', ',')}
                </p>
              </div>
              <div className="mt-2 pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px]">
                <span className="text-zinc-500">
                  No prazo:{' '}
                  <strong className="text-sky-700">
                    R$ {resumo.aReceberNoPrazo.toFixed(2).replace('.', ',')}
                  </strong>
                </span>
                <span className="text-zinc-500">
                  Vencidas:{' '}
                  <strong className={resumo.vencidos > 0 ? 'text-red-600' : 'text-zinc-600'}>
                    R$ {resumo.vencidos.toFixed(2).replace('.', ',')}
                  </strong>
                </span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[#4A041C] mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Repasse Professores
                  </span>
                  <DollarSign size={20} />
                </div>
                <p className="text-3xl font-bold font-condensed text-zinc-900">
                  R$ {resumo.pagoProfs.toFixed(2).replace('.', ',')}
                </p>
                <span className="text-[11px] font-semibold text-zinc-500 block">
                  Cota 50% acumulada: R$ {resumo.cotaTotalProfsPrevista.toFixed(2).replace('.', ',')}
                </span>
              </div>
              <div className="mt-2 pt-2 border-t border-zinc-100 flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-600">Saldo a pagar (50%):</span>
                <strong
                  className={
                    resumo.aPagarProfs > 0
                      ? 'text-amber-700 font-bold'
                      : 'text-emerald-700 font-bold'
                  }
                >
                  R$ {resumo.aPagarProfs.toFixed(2).replace('.', ',')}
                </strong>
              </div>
            </div>

            <div
              className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between ${
                resumo.resultadoOperacional >= 0
                  ? 'bg-emerald-50/40 border-emerald-200'
                  : 'bg-red-50/40 border-red-200'
              }`}
            >
              <div>
                <div
                  className={`flex items-center justify-between mb-2 ${
                    resumo.resultadoOperacional >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Resultado Operacional
                  </span>
                  <Activity size={20} />
                </div>
                <p
                  className={`text-3xl font-bold font-condensed ${
                    resumo.resultadoOperacional >= 0 ? 'text-emerald-950' : 'text-red-700'
                  }`}
                >
                  R$ {resumo.resultadoOperacional.toFixed(2).replace('.', ',')}
                </p>
              </div>
              <p className="text-xs text-zinc-600 mt-2">Recebido (-) Pago aos professores</p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Award size={20} className="text-[#D81B60]" />
                <h3 className="text-lg font-bold uppercase font-condensed text-zinc-900">
                  Resultado por Turma (50% Studio / 50% Dividido Entre Profs Escalados)
                </h3>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                    <th className="py-3 px-2">Curso / Turma</th>
                    <th className="py-3 px-2">Profs Escalados</th>
                    <th className="py-3 px-2">Receita Paga</th>
                    <th className="py-3 px-2">50% Dividido (Profs)</th>
                    <th className="py-3 px-2">50% Studio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {rankingCursos.map((c) => (
                    <tr key={c.id} className="hover:bg-zinc-50">
                      <td className="py-3 px-2 font-semibold text-zinc-900">{c.titulo}</td>
                      <td className="py-3 px-2 text-xs text-zinc-600">
                        <strong className="text-zinc-900">{c.qtdProfs} prof(s)</strong>
                        {c.nomesProfs.length > 0 && (
                          <span className="block text-[11px] text-zinc-500">
                            {c.nomesProfs.join(', ')}
                          </span>
                        )}
                        {c.qtdProfs > 0 && (
                          <span className="block text-[10px] font-bold text-[#D81B60]">
                            {c.pctPorProfessor}% (R$ {c.valorPorProfessor.toFixed(2).replace('.', ',')}) cada
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-emerald-700 font-semibold">
                        R$ {c.receita.toFixed(2).replace('.', ',')}
                      </td>
                      <td className="py-3 px-2 text-zinc-700 font-semibold">
                        R$ {c.cotaDocenteTotal.toFixed(2).replace('.', ',')}
                      </td>
                      <td className="py-3 px-2 font-bold text-[#4A041C]">
                        R$ {c.parteStudio.toFixed(2).replace('.', ',')}
                      </td>
                    </tr>
                  ))}
                  {rankingCursos.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-6 text-center text-zinc-400">
                        Nenhum curso cadastrado para análise ainda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
            <h3 className="text-lg font-bold uppercase font-condensed text-zinc-900 mb-4">
              Extrato de Movimentações & Auditoria ({lancamentosFiltrados.length})
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                    <th className="py-3 px-2">Tipo</th>
                    <th className="py-3 px-2">Aluno / Comprador / Prof</th>
                    <th className="py-3 px-2">Referência</th>
                    <th className="py-3 px-2">Data</th>
                    <th className="py-3 px-2">Valor</th>
                    <th className="py-3 px-2">Status & Responsável</th>
                    <th className="py-3 px-2 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {lancamentosFiltrados.map((item) => {
                    const isReceita = item.tipo === 'receita';
                    const isCurso = isLancamentoDeCurso(item);
                    const isCarrinho = item.tipoItem === 'carrinho';
                    const isEvento = Boolean(item.eventoId || item.tipoItem === 'evento');
                    const isProduto = Boolean(item.produtoId || item.tipoItem === 'produto');
                    const uidVinculado = item.alunoId || item.usuarioId;
                    const nomesProfsItem =
                      isReceita && isCurso && item.cursoId
                        ? getNomesProfessoresCurso(item.cursoId)
                        : [];
                    const rateioItem =
                      isReceita && isCurso && item.status === 'pago' && nomesProfsItem.length > 0
                        ? calcularRateioCurso(item.valor, nomesProfsItem.length)
                        : null;

                    return (
                      <tr key={item.id} className="hover:bg-zinc-50">
                        <td className="py-3 px-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                              !isReceita
                                ? 'bg-purple-100 text-purple-800'
                                : isCarrinho
                                ? 'bg-pink-100 text-[#4A041C]'
                                : isEvento
                                ? 'bg-amber-100 text-amber-900'
                                : isProduto
                                ? 'bg-cyan-100 text-cyan-900'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {!isReceita
                              ? 'Pagto Prof'
                              : isCarrinho
                              ? 'Carrinho'
                              : isEvento
                              ? 'Evento'
                              : isProduto
                              ? 'Produto'
                              : 'Turma'}
                          </span>
                        </td>
                        <td className="py-3 px-2 font-medium text-zinc-900">
                          <div>
                            {isReceita
                              ? getNomeUsuario(
                                  uidVinculado,
                                  item.alunoNome || item.alunoNomeAvulso || item.compradorNome
                                )
                              : getNomeUsuario(item.profId, item.profNome)}
                            {isReceita && uidVinculado && (
                              <span className="block text-[10px] font-semibold text-emerald-700">
                                Perfil vinculado (histórico salvo)
                              </span>
                            )}
                            {isReceita && !uidVinculado && (
                              <span className="block text-[10px] text-zinc-400">
                                Compra avulsa (sem cadastro)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-zinc-600 text-xs">
                          {isReceita ? (
                            <div>
                              <span>
                                {getNomeCurso(
                                  item.cursoId,
                                  item.itemTitulo || item.tituloItem || item.descricao
                                )}
                              </span>
                              {Array.isArray(item.itensCarrinho) && item.itensCarrinho.length > 0 && (
                                <ul className="mt-1 space-y-0.5 text-[10px] text-zinc-600">
                                  {item.itensCarrinho.map((it, idxIt) => (
                                    <li key={idxIt}>
                                      • {it.quantidade || 1}x {it.titulo || it.nome}
                                      {it.variacaoRotulo ? ` (${it.variacaoRotulo})` : ''}
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {rateioItem && (
                                <span className="block text-[10px] font-semibold text-[#4A041C]">
                                  Studio 50%: R$ {rateioItem.valorStudio.toFixed(2).replace('.', ',')} •{' '}
                                  {rateioItem.qtdProfs} prof(s): R${' '}
                                  {rateioItem.valorPorProfessor.toFixed(2).replace('.', ',')} c/u
                                </span>
                              )}
                              {Array.isArray(item.numerosMesas) &&
                                item.numerosMesas.length > 0 && (
                                  <span className="block text-[10px] font-semibold text-amber-800">
                                    Mesa(s): nº{' '}
                                    {item.numerosMesas
                                      .map((n) => String(n).padStart(2, '0'))
                                      .join(', ')}
                                  </span>
                                )}
                              {item.protocolo && (
                                <span className="block font-mono text-[10px] text-zinc-400">
                                  Prot: {item.protocolo}
                                  {item.idTransacaoPix && item.idTransacaoPix !== item.protocolo
                                    ? ` • Obs: ${item.idTransacaoPix}`
                                    : ''}
                                </span>
                              )}
                            </div>
                          ) : (
                            `Mês ${item.mesReferencia || ''} • ${item.detalhesCalculo || ''}`
                          )}
                        </td>
                        <td className="py-3 px-2 text-zinc-600 text-xs">
                          {item.dataPagamento || item.dataVencimento || '—'}
                        </td>
                        <td className="py-3 px-2 font-bold text-zinc-900">
                          R$ {Number(item.valor).toFixed(2).replace('.', ',')}
                        </td>
                        <td className="py-3 px-2 text-xs">
                          {item.status === 'pago' && (
                            <div>
                              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                                <CheckCircle2 size={14} /> Pago ({item.metodo})
                              </span>
                              {isReceita && !isCurso && (
                                <span className="block text-[10px] text-zinc-500">
                                  Liberado (evento / produto)
                                </span>
                              )}
                              {(item.aprovadoPor ||
                                item.autorizadoPorNome ||
                                item.registradoPorNome) && (
                                <span className="block text-[10px] text-zinc-500 mt-0.5">
                                  Por:{' '}
                                  <strong>
                                    {item.aprovadoPor ||
                                      item.autorizadoPorNome ||
                                      item.registradoPorNome}
                                  </strong>
                                </span>
                              )}
                            </div>
                          )}
                          {item.status === 'aguardando_conferencia' && (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                              Aguardando Conferência PIX
                            </span>
                          )}
                          {item.status === 'pendente' && (
                            <span className="font-bold text-sky-700">Pendente</span>
                          )}
                          {item.status === 'nao_reconhecido' && (
                            <div>
                              <span
                                className="inline-flex items-center gap-1 font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full"
                                title={item.motivoNaoReconhecido}
                              >
                                <Ban size={12} /> PIX Não Reconhecido
                              </span>
                              {item.motivoNaoReconhecido && (
                                <span className="block text-[10px] text-zinc-500 mt-0.5">
                                  Motivo: {item.motivoNaoReconhecido}
                                </span>
                              )}
                              {item.naoReconhecidoPor && (
                                <span className="block text-[10px] text-zinc-400">
                                  Por: {item.naoReconhecidoPor}
                                </span>
                              )}
                            </div>
                          )}
                          {item.status === 'estornado' && (
                            <div>
                              <span className="font-bold text-red-600" title={item.motivoEstorno}>
                                Estornado
                              </span>
                              {item.estornadoPorNome && (
                                <span className="block text-[10px] text-zinc-500">
                                  Por: {item.estornadoPorNome}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {item.status === 'aguardando_conferencia' && (
                              <>
                                <button
                                  onClick={() => handleBaixarPagamento(item)}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                                >
                                  {isCurso ? 'Aprovar PIX & Ativar Aluno' : 'Aprovar PIX & Liberar'}
                                </button>
                                <button
                                  onClick={() => handleNaoReconhecerPix(item)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
                                  title="Marcar pagamento como não localizado no banco"
                                >
                                  <Ban size={12} /> Não Reconhecer
                                </button>
                              </>
                            )}
                            {item.status === 'pendente' && (
                              <>
                                <button
                                  onClick={() => handleBaixarPagamento(item)}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                                >
                                  Confirmar Recebimento
                                </button>
                                <button
                                  onClick={() => handleNaoReconhecerPix(item)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  <Ban size={12} /> Não Reconhecer
                                </button>
                              </>
                            )}
                            {item.status === 'pago' && (
                              <button
                                onClick={() => handleEstornar(item)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                              >
                                <RotateCcw size={13} /> Estornar
                              </button>
                            )}
                            {(item.status === 'nao_reconhecido' || item.status === 'estornado') &&
                              isReceita && (
                                <button
                                  type="button"
                                  onClick={() => handleSincronizarNaoVendido(item)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100"
                                  title="Garantir que a vaga, ingresso/mesa ou encomenda vinculada volte ao estado de não vendido"
                                >
                                  <RotateCcw size={12} /> Liberar Vaga / Pedido
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {subAba === 'professores' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C]">
                Professores, Chaves Pix & Prazo (5º Dia Útil)
              </h3>
              <p className="text-xs text-zinc-500">
                Cada curso reserva <strong>50% para o Studio</strong> e divide os outros{' '}
                <strong>50% igualmente pela quantidade de professores escalados</strong> no curso.
                Vencimento máximo até o{' '}
                <strong>
                  5º dia útil (
                  {
                    calcularQuintoDiaUtilPagamento(
                      periodo === 'todos' ? mesAtualPadrao : periodo
                    )?.br
                  }
                  )
                </strong>
                .
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase text-zinc-500">Mês das Aulas:</span>
              <input
                type="month"
                value={periodo === 'todos' ? mesAtualPadrao : periodo}
                onChange={(e) => setPeriodo(e.target.value || mesAtualPadrao)}
                className="rounded-xl border border-zinc-300 px-3 py-2 text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profs.map((p) => {
              const mesConsulta = periodo === 'todos' ? mesAtualPadrao : periodo;
              const calc = calcularRepasseProfessorMes(p.id, mesConsulta);
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-pink-100 text-[#D81B60] text-[10px] font-bold uppercase">
                          Professor(a)
                        </span>
                        <h4 className="text-lg font-bold text-zinc-900 mt-1">{p.nome}</h4>
                        <p className="text-xs text-zinc-500">
                          {p.telefoneRaw || p.telefone || p.email}
                        </p>
                      </div>
                      {calc.jaPagoNoMes ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                          Pago ({mesConsulta}) ✓
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 text-[10px] font-bold uppercase">
                          Até {calc.prazoQuintoDiaUtil?.br}
                        </span>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2">
                      <div className="truncate">
                        <span className="block text-[10px] font-bold uppercase text-zinc-400">
                          Chave Pix (
                          {p.tipoChavePix ? p.tipoChavePix.toUpperCase() : 'Não cadastrada'})
                        </span>
                        <span className="font-mono text-xs font-bold text-zinc-800">
                          {p.chavePix || 'Nenhuma chave salva'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setModalEditarPixProf(p);
                          setEditPixTipo(p.tipoChavePix || 'cpf');
                          setEditPixValor(p.chavePix || '');
                        }}
                        className="p-2 rounded-lg border border-zinc-300 bg-white text-zinc-600 hover:text-[#D81B60] hover:border-[#D81B60] shrink-0"
                        title="Editar Chave Pix"
                      >
                        <Edit3 size={14} />
                      </button>
                    </div>

                    <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200 space-y-2 text-xs">
                      <div className="flex justify-between font-bold text-[#4A041C]">
                        <span>Acumulado ({mesConsulta}):</span>
                        <span className="text-sm">
                          R$ {calc.totalAulas.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                      {calc.detalhesTurmas.length === 0 ? (
                        <p className="text-[11px] text-zinc-500">Sem turmas vinculadas.</p>
                      ) : (
                        calc.detalhesTurmas.map((dt) => (
                          <div
                            key={dt.cursoId}
                            className="p-2 rounded-lg bg-white/80 border border-pink-100 space-y-0.5"
                          >
                            <div className="flex justify-between font-semibold text-zinc-800">
                              <span className="truncate pr-2">• {dt.cursoTitulo}</span>
                              <strong className="shrink-0 text-[#4A041C]">
                                R$ {dt.valorEsteProf.toFixed(2).replace('.', ',')}
                              </strong>
                            </div>
                            <p className="text-[10px] text-zinc-500">
                              Arrecadado: R$ {dt.arrecadadoLiquido.toFixed(2).replace('.', ',')} •
                              50% Profs: R$ {dt.cotaDocenteTotal.toFixed(2).replace('.', ',')} ÷{' '}
                              <strong>{dt.qtdProfs}</strong> prof(s) ={' '}
                              <strong>{dt.percentualEsteProf}%</strong>
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => abrirModalPagarProf(p.id)}
                    className="w-full rounded-xl bg-[#4A041C] hover:bg-[#D81B60] py-2.5 text-xs font-bold uppercase text-white transition"
                  >
                    {calc.jaPagoNoMes ? 'Ver / Novo Pagamento' : 'Pagar Professor Agora'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subAba === 'acessos' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-2">
                <UserPlus size={20} className="text-[#D81B60]" />
                Cadastrar Novo Acesso ao Financeiro
              </h3>
              <p className="text-xs text-zinc-600 mt-1">
                Selecione qualquer pessoa cadastrada no sistema para liberar a aba{' '}
                <strong>Financeiro & Lucros</strong> e já definir a senha que ela usará na hora de
                fazer pagamentos.
              </p>
            </div>

            <form
              onSubmit={handleCadastrarNovoAcessoFinanceiro}
              className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  1. Selecione a Pessoa Cadastrada
                </label>
                <select
                  required
                  value={novoAdminIdSelecionado}
                  onChange={(e) => setNovoAdminIdSelecionado(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-xs font-bold text-zinc-900"
                >
                  <option value="">Escolha o usuário...</option>
                  {usuariosDisponiveisParaLiberar.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nome} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  2. Senha de Pagamento (Mín. 4 dígitos)
                </label>
                <div className="relative">
                  <input
                    type={mostrarSenhaNovoAdmin ? 'text' : 'password'}
                    required
                    placeholder="Crie a senha financeira..."
                    value={novaSenhaNovoAdmin}
                    onChange={(e) => setNovaSenhaNovoAdmin(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 pl-3 pr-9 py-2.5 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenhaNovoAdmin((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#4A041C]"
                    title={mostrarSenhaNovoAdmin ? 'Ocultar senha' : 'Ver senha'}
                  >
                    {mostrarSenhaNovoAdmin ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={Boolean(salvandoAcessoId)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] py-2.5 px-4 text-xs font-bold uppercase text-white shadow-sm transition"
              >
                <UserCheck size={16} />
                Liberar Acesso & Salvar Senha
              </button>
            </form>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-2">
                <ShieldCheck size={20} className="text-[#D81B60]" />
                Administradores & Senhas de Pagamento Ativas
              </h3>
              <p className="text-xs text-zinc-600 mt-1">
                Gerencie quem mantém o acesso à aba Financeiro e altere senhas individuais quando
                precisar.
              </p>
            </div>

            <div className="divide-y divide-zinc-200">
              {adminsSistema.map((adm) => {
                const autorizado = !algumAdminTemAcesso || adm.acessoFinanceiro === true;
                const temSenha = Boolean((adm.senhaFinanceira || '').trim());
                const visivel = Boolean(mostrarSenhaAdminMap[adm.id]);
                return (
                  <div
                    key={adm.id}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <strong className="text-sm text-zinc-900">{adm.nome}</strong>
                        {autorizado ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                            Acesso Liberado
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold uppercase">
                            Acesso Bloqueado
                          </span>
                        )}
                        {autorizado && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              temSenha
                                ? 'bg-cyan-100 text-cyan-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {temSenha ? 'Senha Cadastrada ✓' : 'Sem Senha'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500">{adm.email}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <input
                          type={visivel ? 'text' : 'password'}
                          placeholder={
                            temSenha ? 'Alterar senha...' : 'Criar senha de pagamento...'
                          }
                          value={novasSenhasAdmin[adm.id] || ''}
                          onChange={(e) =>
                            setNovasSenhasAdmin((prev) => ({ ...prev, [adm.id]: e.target.value }))
                          }
                          className="rounded-xl border border-zinc-300 pl-3 pr-9 py-2 text-xs w-48"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setMostrarSenhaAdminMap((prev) => ({
                              ...prev,
                              [adm.id]: !prev[adm.id],
                            }))
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#4A041C]"
                          title={visivel ? 'Ocultar senha' : 'Ver senha'}
                        >
                          {visivel ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={salvandoAcessoId === adm.id}
                        onClick={() => handleSalvarSenhaFinanceiraAdmin(adm)}
                        className="rounded-xl bg-[#4A041C] hover:bg-[#D81B60] px-3.5 py-2 text-xs font-bold uppercase text-white"
                      >
                        Salvar Senha
                      </button>

                      <button
                        type="button"
                        disabled={salvandoAcessoId === adm.id}
                        onClick={() => handleToggleAcessoAdmin(adm)}
                        className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold uppercase transition ${
                          autorizado
                            ? 'border-red-300 text-red-600 hover:bg-red-50'
                            : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        {autorizado ? (
                          <>
                            <UserX size={14} /> Cancelar Acesso
                          </>
                        ) : (
                          <>
                            <UserCheck size={14} /> Liberar Acesso
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {modalReceitaAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-zinc-200 my-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold uppercase font-condensed text-[#4A041C]">
                Registrar Pagamento de Aluno
              </h3>
              <button
                type="button"
                onClick={() => setModalReceitaAberto(false)}
                className="p-1.5 rounded-lg bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSalvarReceita} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Aluno</label>
                <select
                  required
                  value={alunoId}
                  onChange={(e) => setAlunoId(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                >
                  <option value="">Selecione o aluno...</option>
                  {alunos.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Curso / Turma
                </label>
                <select
                  required
                  value={cursoIdReceita}
                  onChange={(e) => {
                    const cId = e.target.value;
                    setCursoIdReceita(cId);
                    const cObj = cursos.find((c) => c.id === cId);
                    if (cObj && !valorReceita) setValorReceita(String(cObj.valor || ''));
                  }}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                >
                  <option value="">Selecione a turma...</option>
                  {cursos.map((c) => {
                    const qtdP = (mapaProfsPorCurso[c.id] || []).length;
                    return (
                      <option key={c.id} value={c.id}>
                        {c.titulo} ({qtdP} prof{qtdP === 1 ? '' : 's'})
                      </option>
                    );
                  })}
                </select>
                {cursoIdReceita && (
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Profs escalados:{' '}
                    <strong>
                      {getNomesProfessoresCurso(cursoIdReceita).join(', ') || 'Nenhum'}
                    </strong>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Valor Efetivamente Pago (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={valorReceita}
                    onChange={(e) => setValorReceita(e.target.value)}
                    placeholder="110.00"
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-bold text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={dataVencimento}
                    onChange={(e) => setDataVencimento(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Situação
                  </label>
                  <select
                    value={statusReceita}
                    onChange={(e) => setStatusReceita(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                  >
                    <option value="pago">Já Pago</option>
                    <option value="pendente">A Receber / Pendente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Forma de Pagamento
                  </label>
                  <select
                    value={metodoReceita}
                    onChange={(e) => setMetodoReceita(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                  >
                    <option value="Dinheiro">Dinheiro</option>
                    <option value="PIX">PIX</option>
                    <option value="Cartão Crédito">Cartão Crédito</option>
                    <option value="Cartão Débito">Cartão Débito</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Observação (ex: Desconto Combo / Bolsista)
                </label>
                <input
                  type="text"
                  value={observacaoReceita}
                  onChange={(e) => setObservacaoReceita(e.target.value)}
                  placeholder="Opcional"
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalReceitaAberto(false)}
                  className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-bold uppercase text-zinc-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoReceita}
                  className="rounded-xl bg-[#D81B60] px-5 py-2.5 text-xs font-bold uppercase text-white hover:bg-[#AD1457]"
                >
                  {salvandoReceita ? 'Salvando...' : 'Confirmar Recebimento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalPagarProfAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-3xl bg-white shadow-2xl border border-zinc-200 overflow-hidden">
            <div className="bg-[#4A041C] px-5 py-3.5 text-white flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-pink-200 block">
                  Repasse (50% Studio / 50% Dividido Entre Profs do Curso)
                </span>
                <h3 className="text-lg font-bold uppercase font-condensed leading-tight">
                  Pagar Professor
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalPagarProfAberto(false)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition"
                title="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleConfirmarPagamentoProfessor}
              className="flex flex-col flex-1 overflow-hidden"
            >
              <div className="p-5 space-y-3 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      1. Escolha o Professor
                    </label>
                    <select
                      required
                      value={profSelecionadoId}
                      onChange={(e) => handleSelecionarProfNoModal(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2 text-sm font-bold text-zinc-900"
                    >
                      {profs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      2. Mês de Referência
                    </label>
                    <input
                      type="month"
                      required
                      value={mesRepasse}
                      onChange={(e) => setMesRepasse(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2 text-sm font-bold text-zinc-900"
                    />
                  </div>
                </div>

                {calculoProfModal.prazoQuintoDiaUtil && (
                  <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center justify-between text-xs text-cyan-950">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <CalendarClock size={15} className="text-cyan-700" />
                      Prazo máximo de pagamento (5º dia útil):
                    </span>
                    <strong className="font-bold text-cyan-900">
                      {calculoProfModal.prazoQuintoDiaUtil.br}
                    </strong>
                  </div>
                )}

                {calculoProfModal.jaPagoNoMes && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-950">
                    ✅ <strong>Atenção:</strong> Já consta um pagamento de{' '}
                    <strong>
                      R${' '}
                      {Number(calculoProfModal.pagamentoAnterior?.valor || 0)
                        .toFixed(2)
                        .replace('.', ',')}
                    </strong>{' '}
                    realizado para este professor no mês {mesRepasse} (por{' '}
                    {calculoProfModal.pagamentoAnterior?.autorizadoPorNome || 'Admin'}).
                  </div>
                )}

                <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2">
                  <span className="block text-[11px] font-bold uppercase text-zinc-500">
                    Resumo das Turmas no Mês ({mesRepasse})
                  </span>
                  {calculoProfModal.detalhesTurmas.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      Nenhuma turma vinculada a este professor.
                    </p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {calculoProfModal.detalhesTurmas.map((t) => (
                        <div
                          key={t.cursoId}
                          className="flex items-center justify-between bg-white p-2 rounded-xl border border-zinc-200"
                        >
                          <div>
                            <strong className="text-zinc-900 block">{t.cursoTitulo}</strong>
                            <span className="text-[11px] text-zinc-500 block">
                              {t.qtdPagamentos} pagto(s) • Arrecadado: R${' '}
                              {t.arrecadadoLiquido.toFixed(2).replace('.', ',')} • 50% Profs: R${' '}
                              {t.cotaDocenteTotal.toFixed(2).replace('.', ',')}
                            </span>
                            <span className="text-[10px] font-semibold text-[#D81B60] block">
                              Dividido por {t.qtdProfs} prof(s) ({t.percentualEsteProf}% p/ cada)
                              {t.nomesProfs.length > 0 ? `: ${t.nomesProfs.join(', ')}` : ''}
                            </span>
                          </div>
                          <strong className="text-sm text-[#4A041C] shrink-0 pl-2">
                            R$ {t.valorEsteProf.toFixed(2).replace('.', ',')}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-1.5 border-t border-zinc-200 flex justify-between text-xs font-bold text-zinc-700">
                    <span>Subtotal das Turmas:</span>
                    <span>R$ {calculoProfModal.totalAulas.toFixed(2).replace('.', ',')}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Bonificação / Extra (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0,00"
                      value={bonificacao}
                      onChange={(e) => setBonificacao(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2 text-sm font-bold text-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Motivo da Bonificação
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Workshop / Substituição"
                      value={motivoBonificacao}
                      onChange={(e) => setMotivoBonificacao(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2 text-sm"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-pink-50/70 border border-[#D81B60]/30 space-y-2">
                  <span className="block text-xs font-bold uppercase text-[#4A041C]">
                    Chave Pix de Destino ({profModalObj?.nome})
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={tipoChavePixForm}
                      onChange={(e) => setTipoChavePixForm(e.target.value)}
                      className="rounded-xl border border-zinc-300 bg-white p-2 text-xs font-bold"
                    >
                      {TIPOS_CHAVE_PIX.map((tp) => (
                        <option key={tp.id} value={tp.id}>
                          {tp.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required={modoPagamentoProf === 'automatico_mp'}
                      placeholder="Digite a Chave Pix..."
                      value={chavePixForm}
                      onChange={(e) => setChavePixForm(e.target.value)}
                      className="col-span-2 rounded-xl border border-zinc-300 bg-white p-2 text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                <div
                  className={
                    MERCADO_PAGO_REPASSE_ATIVO
                      ? 'grid grid-cols-2 gap-2'
                      : 'grid grid-cols-1 gap-2'
                  }
                >
                  {MERCADO_PAGO_REPASSE_ATIVO && (
                    <button
                      type="button"
                      onClick={() => setModoPagamentoProf('automatico_mp')}
                      className={`p-2 rounded-xl border text-xs font-bold uppercase transition ${
                        modoPagamentoProf === 'automatico_mp'
                          ? 'bg-[#D81B60] text-white border-[#D81B60]'
                          : 'bg-zinc-50 text-zinc-700 border-zinc-300'
                      }`}
                    >
                      Pix Automático (Mercado Pago)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setModoPagamentoProf('manual_pix')}
                    className={`p-2 rounded-xl border text-xs font-bold uppercase transition ${
                      modoPagamentoProf === 'manual_pix'
                        ? 'bg-[#4A041C] text-white border-[#4A041C]'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-300'
                    }`}
                  >
                    {MERCADO_PAGO_REPASSE_ATIVO
                      ? 'Já Paguei por Fora (Baixa)'
                      : 'Pagamento via PIX Manual (Dar Baixa no Caixa)'}
                  </button>
                </div>
              </div>

              <div className="p-4 bg-emerald-50 border-t border-emerald-200 space-y-2.5 shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-emerald-950">
                    Total Líquido a Transferir:
                  </span>
                  <strong className="text-2xl font-bold font-condensed text-emerald-800">
                    R$ {valorLiquidoFinalRepasse.toFixed(2).replace('.', ',')}
                  </strong>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-emerald-950 mb-1 flex items-center gap-1">
                    <Lock size={12} /> Senha de Pagamento ({meuPerfilAtual.nome}):
                  </label>
                  <div className="relative">
                    <input
                      type={mostrarSenhaPagamento ? 'text' : 'password'}
                      required
                      placeholder="Digite sua senha financeira para autorizar..."
                      value={senhaPagamentoDigitada}
                      onChange={(e) => setSenhaPagamentoDigitada(e.target.value)}
                      className="w-full rounded-xl border border-emerald-400 bg-white pl-3 pr-10 py-2 text-sm font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenhaPagamento((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-emerald-900"
                      title={mostrarSenhaPagamento ? 'Ocultar senha' : 'Ver senha'}
                    >
                      {mostrarSenhaPagamento ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={processandoRepasse}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3 text-xs font-bold uppercase tracking-wider text-white shadow transition"
                >
                  <Send size={16} />
                  {processandoRepasse
                    ? 'Processando Transferência...'
                    : modoPagamentoProf === 'automatico_mp'
                    ? 'Confirmar & Transferir Pix Agora'
                    : 'Confirmar & Dar Baixa no Caixa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalEditarPixProf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-zinc-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C]">
                Chave Pix — {modalEditarPixProf.nome}
              </h3>
              <button
                type="button"
                onClick={() => setModalEditarPixProf(null)}
                className="p-1.5 rounded-lg bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSalvarChavePixProfessor} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Tipo da Chave Pix
                </label>
                <select
                  value={editPixTipo}
                  onChange={(e) => setEditPixTipo(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-bold"
                >
                  {TIPOS_CHAVE_PIX.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Chave Pix
                </label>
                <input
                  type="text"
                  required
                  placeholder="Digite a chave Pix..."
                  value={editPixValor}
                  onChange={(e) => setEditPixValor(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalEditarPixProf(null)}
                  className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-bold uppercase text-zinc-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoPix}
                  className="rounded-xl bg-[#D81B60] px-5 py-2 text-xs font-bold uppercase text-white hover:bg-[#AD1457]"
                >
                  {salvandoPix ? 'Salvando...' : 'Salvar Chave Pix'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {dialogoAcao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C]">
                {dialogoAcao.titulo}
              </h3>
              <button
                type="button"
                onClick={() => setDialogoAcao(null)}
                className="p-1.5 rounded-lg bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-zinc-700 leading-relaxed">{dialogoAcao.descricao}</p>

            {dialogoAcao.tipo === 'estornar' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                    Sua Senha Financeira
                  </label>
                  <input
                    type="password"
                    value={dialogoInput1}
                    onChange={(e) => setDialogoInput1(e.target.value)}
                    placeholder="Digite sua senha financeira..."
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                    Motivo do Estorno
                  </label>
                  <input
                    type="text"
                    value={dialogoInput2}
                    onChange={(e) => setDialogoInput2(e.target.value)}
                    placeholder="Ex: Lançamento duplicado..."
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                  />
                </div>
              </div>
            )}

            {dialogoAcao.tipo === 'nao_reconhecer' && (
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                  Motivo do Não Reconhecimento
                </label>
                <input
                  type="text"
                  value={dialogoInput1}
                  onChange={(e) => setDialogoInput1(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDialogoAcao(null)}
                className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-bold uppercase text-zinc-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const atual = dialogoAcao;
                  setDialogoAcao(null);
                  if (atual.tipo === 'aprovar_pix') {
                    executarBaixaPagamento(atual.item);
                  } else if (atual.tipo === 'nao_reconhecer') {
                    executarNaoReconhecerPix(atual.item, dialogoInput1);
                  } else if (atual.tipo === 'estornar') {
                    executarEstornoConfirmado(atual.item, dialogoInput1, dialogoInput2);
                  }
                }}
                className={`rounded-xl px-5 py-2 text-xs font-bold uppercase text-white ${
                  dialogoAcao.tipo === 'aprovar_pix'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
