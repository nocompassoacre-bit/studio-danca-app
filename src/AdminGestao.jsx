import { useState, useEffect, useRef } from 'react';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { addDoc, collection, deleteDoc, doc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import {
  UserPlus, Trash2, BookOpen, Calendar, Sparkles, Link2, Check,
  FolderOpen, Edit3, X, ShieldAlert, Search, Image as ImageIcon, Award, Lock,
  Clock, TrendingUp, CheckSquare, Star, Save, Eye, EyeOff, KeyRound, Mail, MapPin, Users, Plus,
  Send, MessageCircle, RotateCcw
} from 'lucide-react';
import { auth, db } from './firebase';
import { useAuth } from './AuthContext';
import CursoDetalhesAdmin from './CursoDetalhesAdmin';
import { GeradorLinkCadastroUnico } from './AdminConvitesMensagens';

const STUDIO_COORDS = { lat: -9.9406271, lng: -67.8227701 };

function extrairCoordsGoogleMaps(url) {
  if (!url) return null;
  const match3d4d = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (match3d4d) {
    return { lat: parseFloat(match3d4d[1]), lng: parseFloat(match3d4d[2]) };
  }
  const matchAt = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (matchAt) {
    return { lat: parseFloat(matchAt[1]), lng: parseFloat(matchAt[2]) };
  }
  const matchQ = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (matchQ) {
    return { lat: parseFloat(matchQ[1]), lng: parseFloat(matchQ[2]) };
  }
  return null;
}

const MODALIDADES_CURSO = [
  { id: 'fixo', label: 'Turma Fixa (Regular)' },
  { id: 'rapido', label: 'Curso Rápido' },
  { id: 'ferias', label: 'Curso de Férias' },
  { id: 'intensivo', label: 'Intensivo' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'encontro', label: 'Encontro / Prática' },
];

const PAPEIS_DISPONIVEIS = [
  { id: 'aluno', label: 'Aluno(a)', cor: 'bg-zinc-100 text-zinc-800 border-zinc-300' },
  { id: 'bolsista', label: 'Bolsista', cor: 'bg-cyan-100 text-cyan-800 border-cyan-300' },
  { id: 'prof', label: 'Professor(a)', cor: 'bg-pink-100 text-pink-800 border-pink-300' },
  { id: 'admin', label: 'Admin / Coord.', cor: 'bg-amber-100 text-amber-800 border-amber-300' },
];

const DIAS_SEMANA_INDICES = [
  { idx: 0, chaves: ['dom', 'domingo'] },
  { idx: 1, chaves: ['seg', 'segunda'] },
  { idx: 2, chaves: ['ter', 'terca', 'terça'] },
  { idx: 3, chaves: ['qua', 'quarta'] },
  { idx: 4, chaves: ['qui', 'quinta'] },
  { idx: 5, chaves: ['sex', 'sexta'] },
  { idx: 6, chaves: ['sab', 'sáb', 'sabado', 'sábado'] },
];

function parseDuracaoParaHoras(texto) {
  if (!texto) return 0;
  const limpo = String(texto).toLowerCase().replace(',', '.').trim();

  const matchHm = limpo.match(
    /(\d+(?:\.\d+)?)\s*h(?:\s*(?:e|:)?\s*(\d+)\s*(?:min|m)?)?/
  );
  if (matchHm) {
    const horas = parseFloat(matchHm[1] || '0');
    const minutos = parseFloat(matchHm[2] || '0');
    return horas + minutos / 60;
  }

  const matchMin = limpo.match(/(\d+(?:\.\d+)?)\s*(?:min|minutos|m)\b/);
  if (matchMin) {
    return parseFloat(matchMin[1]) / 60;
  }

  const matchNum = limpo.match(/(\d+(?:\.\d+)?)/);
  if (matchNum) {
    return parseFloat(matchNum[1]);
  }

  return 0;
}

function calcularHorasAulaEfetivas(horaInicio, horarioFim, duracaoAulaTexto) {
  const parsed = parseDuracaoParaHoras(duracaoAulaTexto);
  if (parsed > 0) return parsed;

  if (horaInicio && horarioFim) {
    const [hIni, mIni] = horaInicio.split(':').map(Number);
    const [hFim, mFim] = horarioFim.split(':').map(Number);
    if (
      !Number.isNaN(hIni) &&
      !Number.isNaN(mIni) &&
      !Number.isNaN(hFim) &&
      !Number.isNaN(mFim)
    ) {
      const diffHoras = (hFim * 60 + mFim - (hIni * 60 + mIni)) / 60;
      if (diffHoras > 0) return diffHoras;
    }
  }

  return 1.5;
}

function gerarDatasAteLimiteHoras({
  textoDias,
  dataInicialIso,
  horaInicio,
  horarioFim,
  duracaoAulaTexto,
  duracaoTotalTexto,
}) {
  const norm = (textoDias || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const diasAlvo = DIAS_SEMANA_INDICES.filter((d) =>
    d.chaves.some((c) =>
      norm.includes(c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    )
  ).map((d) => d.idx);

  if (diasAlvo.length === 0) {
    return {
      datas: [],
      erro: 'Preencha primeiro o campo "Data / Dias da Semana" (ex: Sábado ou Ter e Qui).',
    };
  }

  const horasPorAula = calcularHorasAulaEfetivas(
    horaInicio,
    horarioFim,
    duracaoAulaTexto
  );
  const horasTotais = parseDuracaoParaHoras(duracaoTotalTexto);

  if (horasTotais <= 0) {
    return {
      datas: [],
      erro: 'Informe a "Duração Total" em horas (ex: "3 horas" ou "6 horas") para calcular o limite de encontros.',
    };
  }

  const qtdEncontros = Math.max(
    1,
    Math.floor((horasTotais + 1e-6) / horasPorAula)
  );

  const cursor = new Date();
  if (dataInicialIso) {
    const [ano, mes, dia] = dataInicialIso.split('-').map(Number);
    cursor.setFullYear(ano, mes - 1, dia);
  }
  cursor.setHours(12, 0, 0, 0);

  const datas = [];
  let seguranca = 0;

  while (datas.length < qtdEncontros && seguranca < 365) {
    if (diasAlvo.includes(cursor.getDay())) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      datas.push(`${y}-${m}-${d}`);
    }
    cursor.setDate(cursor.getDate() + 1);
    seguranca++;
  }

  const totalCalculado = (datas.length * horasPorAula)
    .toFixed(1)
    .replace('.0', '');
  const aulaFormatada = horasPorAula.toFixed(1).replace('.0', '');
  const limiteFormatado = horasTotais.toFixed(1).replace('.0', '');

  return {
    datas,
    resumo: `${datas.length} encontro(s) de ${aulaFormatada}h = ${totalCalculado}h (limite: ${limiteFormatado}h)`,
  };
}

function calcularIdade(dataNasc) {
  if (!dataNasc) return null;
  const hoje = new Date();
  const nasc = new Date(dataNasc + 'T00:00:00');
  let idade = hoje.getFullYear() - nasc.getFullYear();
  const m = hoje.getMonth() - nasc.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < nasc.getDate())) {
    idade--;
  }
  return idade;
}

function limparCpf(valor) {
  return (valor || '').replace(/\D/g, '');
}

function formatarCpf(v) {
  const nums = limparCpf(v).slice(0, 11);
  return nums
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function formatarWhatsapp(v) {
  const nums = (v || '').replace(/\D/g, '').slice(0, 11);
  if (nums.length <= 2) return nums;
  if (nums.length <= 7) return `(${nums.slice(0, 2)}) ${nums.slice(2)}`;
  return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`;
}

function calcularVigenciaBolsa(dataInicio, vigenciaMeses, dataFimExplicita) {
  if (!dataInicio && !dataFimExplicita) return null;

  let dataFimObj = null;
  if (dataFimExplicita) {
    dataFimObj = new Date(dataFimExplicita + 'T23:59:59');
  } else if (dataInicio && vigenciaMeses) {
    dataFimObj = new Date(dataInicio + 'T00:00:00');
    dataFimObj.setMonth(dataFimObj.getMonth() + Number(vigenciaMeses));
  }

  if (!dataFimObj || isNaN(dataFimObj.getTime())) return null;

  const hoje = new Date();
  const inicioObj = dataInicio ? new Date(dataInicio + 'T00:00:00') : hoje;

  const diffMs = dataFimObj.getTime() - hoje.getTime();
  const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const totalDuracaoMs = Math.max(1, dataFimObj.getTime() - inicioObj.getTime());
  const decorridoMs = Math.max(0, hoje.getTime() - inicioObj.getTime());
  const percentualConcluido = Math.min(100, Math.max(0, Math.round((decorridoMs / totalDuracaoMs) * 100)));

  const mesesRestantes = Math.floor(Math.abs(diasRestantes) / 30);
  const diasSobra = Math.abs(diasRestantes) % 30;

  let textoTempo = '';
  if (diasRestantes < 0) {
    textoTempo = `Bolsa encerrada há ${Math.abs(diasRestantes)} dia(s)`;
  } else if (diasRestantes === 0) {
    textoTempo = 'Encerra hoje';
  } else if (mesesRestantes > 0) {
    textoTempo = `Restam ${mesesRestantes} mês(es) e ${diasSobra} dia(s)`;
  } else {
    textoTempo = `Restam ${diasRestantes} dia(s)`;
  }

  return {
    dataFimIso: dataFimObj.toISOString().split('T')[0],
    dataFimBr: dataFimObj.toLocaleDateString('pt-BR'),
    diasRestantes,
    percentualConcluido,
    textoTempo,
    expirada: diasRestantes < 0,
    alertaProximo: diasRestantes >= 0 && diasRestantes <= 30,
  };
}

function processarImagemCard(file, callback) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 900;
      const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      callback(dataUrl);
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

function calcularDistribuicaoTurma({
  valorBase,
  qtdProfessores,
  qtdAlunos = 0,
  modoRestante = 'professores',
}) {
  const base = Number(valorBase || 0);
  const pctStudio = 50;
  const pctRestante = 50;

  const valorStudio = Number((base * 0.5).toFixed(2));
  const valorRestanteTotal = Number((base * 0.5).toFixed(2));

  const nProfs = Math.max(0, Number(qtdProfessores || 0));
  const nAlunos = Math.max(0, Number(qtdAlunos || 0));

  const divisor = modoRestante === 'alunos' ? nAlunos : nProfs;
  const valorPorUnidadeRestante =
    divisor > 0 ? Number((valorRestanteTotal / divisor).toFixed(2)) : 0;

  const pctPorProfessor =
    nProfs > 0 ? Number((pctRestante / nProfs).toFixed(2)) : 0;

  const valorPorProfessor =
    nProfs > 0 ? Number((valorRestanteTotal / nProfs).toFixed(2)) : 0;

  return {
    base,
    pctStudio,
    pctRestante,
    valorStudio,
    valorRestanteTotal,
    nProfs,
    nAlunos,
    modoRestante,
    pctPorProfessor,
    valorPorProfessor,
    valorPorUnidadeRestante,
  };
}

export default function AdminGestao({
  aba,
  usuarios,
  cursos,
  eventos,
  financeiro = [],
  avaliacoesBolsistas = [],
  presencasBolsistas = [],
  cursoInicialId = null,
  limparCursoInicial,
  recarregar,
}) {
  const { user, userData } = useAuth();
  const [copiadoId, setCopiadoId] = useState(null);
  const [cursoAbertoId, setCursoAbertoId] = useState(null);
  const [filtroFrente, setFiltroFrente] = useState('todas');
  const [buscaUsuario, setBuscaUsuario] = useState('');

  // Estados de Edição Completa de Curso / Turma
  const [cursoEditando, setCursoEditando] = useState(null);
  const [formEditCurso, setFormEditCurso] = useState(null);
  const [profsIdsEditCurso, setProfsIdsEditCurso] = useState([]);
  const [valorBaseRepasseEditCurso, setValorBaseRepasseEditCurso] = useState('');
  const [modoRateioRestanteEditCurso, setModoRateioRestanteEditCurso] = useState('professores');
  const [dataInicioEditCurso, setDataInicioEditCurso] = useState('');
  const [resumoAutoEditCurso, setResumoAutoEditCurso] = useState('');
  const [novaDataEditCurso, setNovaDataEditCurso] = useState('');
  const [statusNovaDataEdit, setStatusNovaDataEdit] = useState('agendada');
  const [obsNovaDataEdit, setObsNovaDataEdit] = useState('');
  const [salvandoEditCurso, setSalvandoEditCurso] = useState(false);

  // Estados de Edição Completa de Evento
  const [eventoEditando, setEventoEditando] = useState(null);
  const [formEditEvento, setFormEditEvento] = useState(null);
  const [salvandoEditEvento, setSalvandoEditEvento] = useState(false);

  useEffect(() => {
    if (cursoInicialId) {
      setCursoAbertoId(cursoInicialId);
      if (limparCursoInicial) limparCursoInicial();
    }
  }, [cursoInicialId, limparCursoInicial]);

  // Modal de Envio de E-mail (Geral, por Categoria ou Individual)
  const [modalEmailUsuariosAberto, setModalEmailUsuariosAberto] = useState(false);
  const [escopoEmail, setEscopoEmail] = useState('todos');
  const [categoriaEmail, setCategoriaEmail] = useState('aluno');
  const [pessoaEmailId, setPessoaEmailId] = useState('');
  const [buscaPessoaEmail, setBuscaPessoaEmail] = useState('');
  const [temaEmailUsuarios, setTemaEmailUsuarios] = useState('salao');
  const [fotoEmailUsuariosBase64, setFotoEmailUsuariosBase64] = useState('');
  const [fotoEmailUsuariosLegenda, setFotoEmailUsuariosLegenda] = useState('');
  const [assuntoEmailUsuarios, setAssuntoEmailUsuarios] = useState('');
  const [mensagemEmailUsuarios, setMensagemEmailUsuarios] = useState('');
  const [enviandoEmailUsuarios, setEnviandoEmailUsuarios] = useState(false);

  // Mostrar/Ocultar Senha
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [novaSenhaAdmin, setNovaSenhaAdmin] = useState('');
  const [enviandoReset, setEnviandoReset] = useState(false);

  // Estados da Aba Bolsistas & Pareceres (Admin)
  const [bolsistaFiltroAdmin, setBolsistaFiltroAdmin] = useState('todos');
  const [bolsistaAlvoFormId, setBolsistaAlvoFormId] = useState('');
  const [dataPresencaAdmin, setDataPresencaAdmin] = useState(new Date().toISOString().split('T')[0]);
  const [tipoAtivAdmin, setTipoAtivAdmin] = useState('Apoio em Turma');
  const [statusPresencaAdmin, setStatusPresencaAdmin] = useState('presente');
  const [descPresencaAdmin, setDescPresencaAdmin] = useState('');

  const [notaAssid, setNotaAssid] = useState(5);
  const [notaPart, setNotaPart] = useState(5);
  const [notaPont, setNotaPont] = useState(5);
  const [notaPost, setNotaPost] = useState(5);
  const [parecerAdminTexto, setParecerAdminTexto] = useState('');

  // Estado de Edição de Usuário
  const [usuarioEditandoId, setUsuarioEditandoId] = useState(null);

  // Estados para Cadastro/Edição de Usuários
  const [rolesSelecionados, setRolesSelecionados] = useState(['aluno']);
  const [podeAvaliarBolsistas, setPodeAvaliarBolsistas] = useState(false);
  const [frentesAluno, setFrentesAluno] = useState(['Dança de Salão']);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [telefone, setTelefone] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [cpf, setCpf] = useState('');
  const [endereco, setEndereco] = useState('');
  const [contatoEmergencia, setContatoEmergencia] = useState('');

  // Vigência específica da Bolsa
  const [dataEntradaBolsa, setDataEntradaBolsa] = useState(new Date().toISOString().split('T')[0]);
  const [vigenciaBolsaMeses, setVigenciaBolsaMeses] = useState('12');
  const [dataFimBolsaCustom, setDataFimBolsaCustom] = useState('');

  // Estados para Menor de 15 anos
  const [tipoResponsavel, setTipoResponsavel] = useState('Mãe');
  const [nomeResponsavel, setNomeResponsavel] = useState('');
  const [telefoneSecundarioAluno, setTelefoneSecundarioAluno] = useState('');
  const [emailSecundarioAluno, setEmailSecundarioAluno] = useState('');

  const [salvandoUser, setSalvandoUser] = useState(false);

  // Estados para Cadastro de Cursos & Escala de Múltiplos Professores
  const [frente, setFrente] = useState('Dança de Salão');
  const [tituloCurso, setTituloCurso] = useState('');
  const [tipoCurso, setTipoCurso] = useState('fixo');
  const [estilo, setEstilo] = useState('Forró');
  const [valorCurso, setValorCurso] = useState('');
  const [valorCasalCurso, setValorCasalCurso] = useState('');
  const [valorBaseRepasseCurso, setValorBaseRepasseCurso] = useState('');
  const [modoRateioRestante, setModoRateioRestante] = useState('professores');
  const [atividadeAcumulavel, setAtividadeAcumulavel] = useState(false);
  const [limiteCursosAcumulaveis, setLimiteCursosAcumulaveis] = useState('10');
  const [tetoDescontoPct, setTetoDescontoPct] = useState('50');
  const [dataInfo, setDataInfo] = useState('');
  const [horaInicio, setHoraInicio] = useState('19:30');
  const [horarioFim, setHorarioFim] = useState('21:00');
  const [duracaoAula, setDuracaoAula] = useState('1h30');
  const [duracaoTotal, setDuracaoTotal] = useState('Mensal');
  const [dataInicioCurso, setDataInicioCurso] = useState('');
  const [datasAulas, setDatasAulas] = useState([]);
  const [novaDataAula, setNovaDataAula] = useState('');
  const [resumoAutoCriarCurso, setResumoAutoCriarCurso] = useState('');
  const [profsIdsSelecionados, setProfsIdsSelecionados] = useState([]);
  const [ementaInicial, setEmentaInicial] = useState('');
  const [cardCursoUrl, setCardCursoUrl] = useState('');
  const [cardPosicao, setCardPosicao] = useState('contain');
  const [cardPosicaoXY, setCardPosicaoXY] = useState({ x: 50, y: 50 });
  const [arrastandoCard, setArrastandoCard] = useState(null); // 'criar' | 'editar' | null
  const dragCardRef = useRef({ clientX: 0, clientY: 0, startX: 50, startY: 50 });

  const iniciarArrasteCard = (e, modo) => {
    const modoAjuste = modo === 'criar' ? cardPosicao : formEditCurso?.cardPosicao;
    if (modoAjuste === 'contain') return;
    e.preventDefault();
    const ponto = e.touches ? e.touches[0] : e;
    const posAtual =
      modo === 'criar'
        ? cardPosicaoXY
        : formEditCurso?.cardPosicaoXY || { x: 50, y: 50 };

    dragCardRef.current = {
      clientX: ponto.clientX,
      clientY: ponto.clientY,
      startX: posAtual.x,
      startY: posAtual.y,
    };
    setArrastandoCard(modo);
  };

  useEffect(() => {
    if (!arrastandoCard) return;
    const mover = (e) => {
      const ponto = e.touches ? e.touches[0] : e;
      const deltaX = ponto.clientX - dragCardRef.current.clientX;
      const deltaY = ponto.clientY - dragCardRef.current.clientY;
      const novoX = Math.max(0, Math.min(100, Math.round(dragCardRef.current.startX - deltaX * 0.4)));
      const novoY = Math.max(0, Math.min(100, Math.round(dragCardRef.current.startY - deltaY * 0.4)));

      if (arrastandoCard === 'criar') {
        setCardPosicaoXY({ x: novoX, y: novoY });
      } else {
        setFormEditCurso((prev) =>
          prev ? { ...prev, cardPosicaoXY: { x: novoX, y: novoY } } : prev
        );
      }
    };
    const finalizar = () => setArrastandoCard(null);

    window.addEventListener('mousemove', mover);
    window.addEventListener('mouseup', finalizar);
    window.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('touchend', finalizar);
    return () => {
      window.removeEventListener('mousemove', mover);
      window.removeEventListener('mouseup', finalizar);
      window.removeEventListener('touchmove', mover);
      window.removeEventListener('touchend', finalizar);
    };
  }, [arrastandoCard]);

  // Estados para Cadastro de Eventos, Bilheteria Multi-Dias, Mesas e Escala de Bolsistas
  const [tituloEvento, setTituloEvento] = useState('');
  const [sessoesEvento, setSessoesEvento] = useState([
    {
      id: 'sessao_1',
      data: '',
      horaInicio: '19:00',
      horaFim: '22:00',
      capacidadeTotal: 100,
      capacidadeMesas: 0,
    },
  ]);
  const [modalidadeVendaEvento, setModalidadeVendaEvento] = useState('individuais');
  const [valorMesaEvento, setValorMesaEvento] = useState('');
  const [lugaresPorMesaEvento, setLugaresPorMesaEvento] = useState('4');
  const [fotosMapaMesasEvento, setFotosMapaMesasEvento] = useState([]);
  const [localEvento, setLocalEvento] = useState('No Compasso Studio de Dança');
  const [linkMapsEvento, setLinkMapsEvento] = useState('');
  const [apenasEquipeBolsistas, setApenasEquipeBolsistas] = useState(false);
  const [bolsistasEventoIds, setBolsistasEventoIds] = useState([]);
  const [valorInteiraEvento, setValorInteiraEvento] = useState('');
  const [habilitarMeiaEvento, setHabilitarMeiaEvento] = useState(true);
  const [valorMeiaEvento, setValorMeiaEvento] = useState('');
  const [permiteCasalEvento, setPermiteCasalEvento] = useState(false);
  const [valorCasalEvento, setValorCasalEvento] = useState('');
  const [descEvento, setDescEvento] = useState('');
  const [cardEventoUrl, setCardEventoUrl] = useState('');
  const [eventoChamadaAbertoId, setEventoChamadaAbertoId] = useState(null);
  const [eventoBilheteriaAbertoId, setEventoBilheteriaAbertoId] = useState(null);
  const [eventoMapaAbertoId, setEventoMapaAbertoId] = useState(null);

  const idadeCalculada = calcularIdade(dataNascimento);
  const isMenorDe15 = idadeCalculada !== null && idadeCalculada < 15;
  const isAlunoOuBolsista = rolesSelecionados.includes('aluno') || rolesSelecionados.includes('bolsista');
  const isBolsistaSelecionado = rolesSelecionados.includes('bolsista');
  const isProfSelecionado = rolesSelecionados.includes('prof');
  // Sempre mostra os campos pessoais completos (data de nascimento, endereço, modalidade, contato emergência) durante a edição
  const exibirCamposPessoaisCompletos = isAlunoOuBolsista || Boolean(usuarioEditandoId);

  const previaVigenciaCadastro = isBolsistaSelecionado
    ? calcularVigenciaBolsa(dataEntradaBolsa, vigenciaBolsaMeses, dataFimBolsaCustom)
    : null;

  const profs = usuarios.filter((u) =>
    Array.isArray(u.roles) ? u.roles.includes('prof') : u.role === 'prof'
  );

  const listaBolsistasSistema = usuarios.filter((u) =>
    Array.isArray(u.roles) ? u.roles.includes('bolsista') : u.role === 'bolsista'
  );

  const toggleProfCriarCurso = (profId) => {
    setProfsIdsSelecionados((prev) =>
      prev.includes(profId) ? prev.filter((id) => id !== profId) : [...prev, profId]
    );
  };

  const toggleProfEditCurso = (profId) => {
    setProfsIdsEditCurso((prev) =>
      prev.includes(profId) ? prev.filter((id) => id !== profId) : [...prev, profId]
    );
  };

  const abrirModalEditarCurso = (curso) => {
    const modObj = MODALIDADES_CURSO.find((m) => m.id === curso.tipo);
    const datasDetalhadas = Array.isArray(curso.datasAulasDetalhadas) && curso.datasAulasDetalhadas.length > 0
      ? curso.datasAulasDetalhadas
      : Array.isArray(curso.datasAulas)
      ? curso.datasAulas.map((dt, idx) => ({
          id: `${idx}_${dt}`,
          data: dt,
          status: 'agendada',
          nota: '',
        }))
      : [];

    const idsIniciais =
      Array.isArray(curso.profsIds) && curso.profsIds.length > 0
        ? curso.profsIds
        : curso.profId
        ? [curso.profId]
        : [];

    setCursoEditando(curso);
    setProfsIdsEditCurso(idsIniciais);
    setValorBaseRepasseEditCurso(
      curso.regraDivisao?.valorBaseReferencia !== undefined
        ? String(curso.regraDivisao.valorBaseReferencia)
        : ''
    );
    setModoRateioRestanteEditCurso(curso.regraDivisao?.modoRestante || 'professores');

    setFormEditCurso({
      frente: curso.frente || 'Dança de Salão',
      titulo: curso.titulo || '',
      tipo: curso.tipo || 'fixo',
      tipoLabel: curso.tipoLabel || (modObj ? modObj.label : 'Turma'),
      estilo: curso.estilo || '',
      valor: curso.valor ?? '',
      valorCasal: curso.valorCasal ?? '',
      atividadeAcumulavel: Boolean(curso.atividadeAcumulavel),
      limiteCursosAcumulaveis: String(curso.limiteCursosAcumulaveis ?? 10),
      tetoDescontoPct: String(curso.tetoDescontoPct ?? 50),
      dataInfo: curso.dataInfo || '',
      horaInicio: curso.horaInicio || '19:30',
      horarioFim: curso.horarioFim || '21:00',
      duracaoAula: curso.duracaoAula || '1h30',
      duracaoTotal: curso.duracaoTotal || 'Mensal',
      professoresNomes: curso.professoresNomes || '',
      bolsistasIds: Array.isArray(curso.bolsistasIds) ? curso.bolsistasIds : [],
      ementa: curso.ementa || '',
      cardUrl: curso.cardUrl || '',
      cardPosicao: curso.cardPosicao === 'contain' ? 'contain' : 'cover',
      cardPosicaoXY:
        curso.cardPosicaoXY && typeof curso.cardPosicaoXY.x === 'number'
          ? curso.cardPosicaoXY
          : curso.cardPosicao === 'top'
          ? { x: 50, y: 0 }
          : curso.cardPosicao === 'bottom'
          ? { x: 50, y: 100 }
          : { x: 50, y: 50 },
      ativo: curso.ativo !== false,
      visivelHome: curso.visivelHome !== false,
      inscricaoAberta: curso.inscricaoAberta !== false,
      datasDetalhadas,
    });
    setDataInicioEditCurso(
      curso.dataInicioCurso || datasDetalhadas[0]?.data || curso.datasAulas?.[0] || ''
    );
    setResumoAutoEditCurso('');
    setNovaDataEditCurso('');
    setStatusNovaDataEdit('agendada');
    setObsNovaDataEdit('');
  };

  const fecharModalEditarCurso = () => {
    if (salvandoEditCurso) return;
    setCursoEditando(null);
    setFormEditCurso(null);
    setProfsIdsEditCurso([]);
    setValorBaseRepasseEditCurso('');
    setModoRateioRestanteEditCurso('professores');
    setDataInicioEditCurso('');
    setResumoAutoEditCurso('');
  };

  const abrirModalEditarEvento = (ev) => {
    const sessoesBase =
      Array.isArray(ev.sessoes) && ev.sessoes.length > 0
        ? ev.sessoes
        : [
            {
              id: 'sessao_1',
              data: ev.data || '',
              horaInicio: ev.horaInicio || '19:00',
              horaFim: ev.horaFim || '22:00',
              capacidadeTotal: ev.capacidadeGeral ?? 100,
              capacidadeMesas: ev.capacidadeMesasGeral ?? 0,
            },
          ];

    setEventoEditando(ev);
    setFormEditEvento({
      titulo: ev.titulo || '',
      apenasEquipeBolsistas: Boolean(ev.apenasEquipeBolsistas),
      modalidadeVenda: ev.apenasEquipeBolsistas
        ? 'individuais'
        : ev.modalidadeVenda || 'individuais',
      sessoes: sessoesBase.map((s, idx) => ({
        id: s.id || `sessao_${idx + 1}`,
        data: s.data || '',
        horaInicio: s.horaInicio || '19:00',
        horaFim: s.horaFim || '22:00',
        capacidadeTotal: s.capacidadeTotal ?? 0,
        capacidadeMesas: s.capacidadeMesas ?? 0,
      })),
      valorInteira: ev.valorInteira ?? ev.valorIngresso ?? '',
      habilitarMeia: ev.habilitarMeia !== undefined ? Boolean(ev.habilitarMeia) : Number(ev.valorMeia ?? 0) > 0,
      valorMeia: ev.valorMeia ?? '',
      permiteCasal: Boolean(ev.permiteCasal),
      valorCasal: ev.valorCasal ?? '',
      valorMesa: ev.valorMesa ?? '',
      lugaresPorMesa: ev.lugaresPorMesa ?? 4,
      fotosMapaMesas: Array.isArray(ev.fotosMapaMesas) ? ev.fotosMapaMesas : [],
      local: ev.local || '',
      linkMaps: ev.linkMaps || '',
      bolsistasIds: Array.isArray(ev.bolsistasIds) ? ev.bolsistasIds : [],
      descricao: ev.descricao || '',
      cardUrl: ev.cardUrl || '',
      ativo: ev.ativo !== false,
      visivelHome: ev.visivelHome !== false,
      inscricaoAberta: ev.inscricaoAberta !== false,
    });
  };

  const fecharModalEditarEvento = () => {
    if (salvandoEditEvento) return;
    setEventoEditando(null);
    setFormEditEvento(null);
  };

  const handleSalvarEdicaoCompletaEvento = async (e) => {
    e.preventDefault();
    if (!eventoEditando?.id || !formEditEvento?.titulo?.trim()) return;

    setSalvandoEditEvento(true);
    try {
      const coords = extrairCoordsGoogleMaps(formEditEvento.linkMaps) || STUDIO_COORDS;
      const interno = Boolean(formEditEvento.apenasEquipeBolsistas);
      const modVenda = interno ? 'interno' : formEditEvento.modalidadeVenda || 'individuais';
      const vendeIndiv = !interno && (modVenda === 'individuais' || modVenda === 'misto');
      const vendeMesas = !interno && (modVenda === 'mesas' || modVenda === 'misto');

      const sessoesTratadas = (formEditEvento.sessoes || []).map((s, idx) => ({
        id: s.id || `sessao_${idx + 1}`,
        data: s.data || '',
        horaInicio: s.horaInicio || '19:00',
        horaFim: s.horaFim || '22:00',
        capacidadeTotal: vendeIndiv ? Number(s.capacidadeTotal || 0) : 0,
        capacidadeMesas: vendeMesas ? Number(s.capacidadeMesas || 0) : 0,
      }));

      const primeira = sessoesTratadas[0] || {};
      const capacidadeGeral = sessoesTratadas.reduce(
        (acc, s) => acc + Number(s.capacidadeTotal || 0),
        0
      );
      const capacidadeMesasGeral = sessoesTratadas.reduce(
        (acc, s) => acc + Number(s.capacidadeMesas || 0),
        0
      );

      const eventoAtivo = Boolean(formEditEvento.ativo);

      await updateDoc(doc(db, 'eventos', eventoEditando.id), {
        titulo: formEditEvento.titulo.trim(),
        data: primeira.data || '',
        horaInicio: primeira.horaInicio || '19:00',
        horaFim: primeira.horaFim || '22:00',
        sessoes: sessoesTratadas,
        capacidadeGeral,
        capacidadeMesasGeral,
        modalidadeVenda: modVenda,
        lugaresPorMesa: vendeMesas ? Math.max(1, Number(formEditEvento.lugaresPorMesa || 4)) : 0,
        valorMesa: vendeMesas ? Number(formEditEvento.valorMesa || 0) : 0,
        fotosMapaMesas: vendeMesas ? formEditEvento.fotosMapaMesas || [] : [],
        local: (formEditEvento.local || '').trim(),
        linkMaps: (formEditEvento.linkMaps || '').trim(),
        lat: coords.lat,
        lng: coords.lng,
        apenasEquipeBolsistas: interno,
        bolsistasIds: formEditEvento.bolsistasIds || [],
        valorInteira: vendeIndiv ? Number(formEditEvento.valorInteira || 0) : 0,
        habilitarMeia: vendeIndiv && Boolean(formEditEvento.habilitarMeia),
        valorMeia: vendeIndiv && formEditEvento.habilitarMeia ? Number(formEditEvento.valorMeia || 0) : 0,
        permiteCasal: vendeIndiv && Boolean(formEditEvento.permiteCasal),
        valorCasal: vendeIndiv && formEditEvento.permiteCasal ? Number(formEditEvento.valorCasal || 0) : 0,
        valorIngresso: vendeIndiv ? Number(formEditEvento.valorInteira || 0) : 0,
        descricao: (formEditEvento.descricao || '').trim(),
        cardUrl: (formEditEvento.cardUrl || '').trim(),
        ativo: eventoAtivo,
        visivelHome: eventoAtivo && Boolean(formEditEvento.visivelHome),
        inscricaoAberta: eventoAtivo && !interno && Boolean(formEditEvento.inscricaoAberta),
        atualizadoEm: new Date().toISOString(),
      });

      alert('Evento atualizado com sucesso!');
      if (recarregar) await recarregar();
      fecharModalEditarEvento();
    } catch (err) {
      alert('Erro ao atualizar evento: ' + err.message);
    } finally {
      setSalvandoEditEvento(false);
    }
  };

  const handleGerarDatasEdicaoPorHoras = () => {
    if (!formEditCurso) return;
    const resultado = gerarDatasAteLimiteHoras({
      textoDias: formEditCurso.dataInfo,
      dataInicialIso: dataInicioEditCurso,
      horaInicio: formEditCurso.horaInicio,
      horarioFim: formEditCurso.horarioFim,
      duracaoAulaTexto: formEditCurso.duracaoAula,
      duracaoTotalTexto: formEditCurso.duracaoTotal,
    });

    if (resultado.erro) {
      alert(resultado.erro);
      return;
    }

    const novasDetalhadas = resultado.datas.map((dt, idx) => ({
      id: `${Date.now()}_${idx}_${dt}`,
      data: dt,
      status: 'agendada',
      nota: '',
    }));

    setFormEditCurso((prev) => ({
      ...prev,
      datasDetalhadas: novasDetalhadas,
    }));
    setResumoAutoEditCurso(resultado.resumo);
  };

  const adicionarDataEditCurso = () => {
    if (!novaDataEditCurso || !formEditCurso) return;
    const nova = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      data: novaDataEditCurso,
      status: statusNovaDataEdit,
      nota: obsNovaDataEdit.trim(),
    };
    setFormEditCurso((prev) => ({
      ...prev,
      datasDetalhadas: [...(prev.datasDetalhadas || []), nova].sort((a, b) =>
        (a.data || '').localeCompare(b.data || '')
      ),
    }));
    setResumoAutoEditCurso('');
    setNovaDataEditCurso('');
    setStatusNovaDataEdit('agendada');
    setObsNovaDataEdit('');
  };

  const atualizarStatusDataEditCurso = (idItem, novoStatus) => {
    setFormEditCurso((prev) => ({
      ...prev,
      datasDetalhadas: (prev.datasDetalhadas || []).map((d) =>
        d.id === idItem ? { ...d, status: novoStatus } : d
      ),
    }));
  };

  const removerDataEditCurso = (idItem) => {
    setFormEditCurso((prev) => ({
      ...prev,
      datasDetalhadas: (prev.datasDetalhadas || []).filter((d) => d.id !== idItem),
    }));
    setResumoAutoEditCurso('');
  };

  const toggleBolsistaEditCurso = (bolsistaId) => {
    setFormEditCurso((prev) => {
      const atuais = prev.bolsistasIds || [];
      const existe = atuais.includes(bolsistaId);
      return {
        ...prev,
        bolsistasIds: existe ? atuais.filter((id) => id !== bolsistaId) : [...atuais, bolsistaId],
      };
    });
  };

  const handleSalvarEdicaoCompletaCurso = async (e) => {
    e.preventDefault();
    if (!cursoEditando?.id || !formEditCurso?.titulo?.trim()) return;

    setSalvandoEditCurso(true);
    try {
      const profsObjs = profs.filter((p) => profsIdsEditCurso.includes(p.id));
      const modObj = MODALIDADES_CURSO.find((m) => m.id === formEditCurso.tipo);
      const datasOrdenadasDetalhadas = [...(formEditCurso.datasDetalhadas || [])].sort((a, b) =>
        (a.data || '').localeCompare(b.data || '')
      );
      const datasAulasSimples = datasOrdenadasDetalhadas
        .filter((d) => d.status !== 'cancelada')
        .map((d) => d.data)
        .filter(Boolean);

      const nomeProfFinal =
        profsObjs.length > 0
          ? profsObjs.map((p) => p.nome).join(', ')
          : (formEditCurso.professoresNomes || '').trim() || 'Equipe No Compasso';

      const baseRefEdit =
        valorBaseRepasseEditCurso !== ''
          ? Number(valorBaseRepasseEditCurso)
          : Number(formEditCurso.valor || 0);

      const calcEdit = calcularDistribuicaoTurma({
        valorBase: baseRefEdit,
        qtdProfessores: profsObjs.length,
        modoRestante: modoRateioRestanteEditCurso,
      });

      const profsEscaladosEdit = profsObjs.map((p) => ({
        id: p.id,
        nome: p.nome,
        email: p.email || '',
        percentualSobreTotal: calcEdit.pctPorProfessor,
        percentualSobreMetade:
          profsObjs.length > 0 ? Number((100 / profsObjs.length).toFixed(2)) : 0,
      }));

      await updateDoc(doc(db, 'cursos', cursoEditando.id), {
        frente: formEditCurso.frente,
        titulo: formEditCurso.titulo.trim(),
        tipo: formEditCurso.tipo,
        tipoLabel: modObj ? modObj.label : formEditCurso.tipoLabel || 'Turma',
        estilo: (formEditCurso.estilo || '').trim(),
        valor: Number(formEditCurso.valor || 0),
        valorCasal: formEditCurso.valorCasal !== '' ? Number(formEditCurso.valorCasal) : 0,
        atividadeAcumulavel: Boolean(formEditCurso.atividadeAcumulavel),
        limiteCursosAcumulaveis: formEditCurso.atividadeAcumulavel
          ? Math.max(5, Number(formEditCurso.limiteCursosAcumulaveis || 10))
          : 10,
        tetoDescontoPct: formEditCurso.atividadeAcumulavel
          ? Math.min(100, Math.max(10, Number(formEditCurso.tetoDescontoPct || 50)))
          : 50,
        dataInfo: (formEditCurso.dataInfo || '').trim(),
        dataInicioCurso: dataInicioEditCurso || (datasAulasSimples[0] ?? ''),
        datasAulas: datasAulasSimples,
        datasAulasDetalhadas: datasOrdenadasDetalhadas,
        horaInicio: formEditCurso.horaInicio || '19:30',
        horarioFim: formEditCurso.horarioFim || '21:00',
        duracaoAula: (formEditCurso.duracaoAula || '').trim(),
        duracaoTotal: (formEditCurso.duracaoTotal || '').trim(),
        profId: profsObjs[0]?.id || '',
        profsIds: profsObjs.map((p) => p.id),
        professoresEscalados: profsEscaladosEdit,
        professoresNomes: nomeProfFinal,
        regraDivisao: {
          pctStudio: 50,
          pctRestante: 50,
          modoRestante: modoRateioRestanteEditCurso,
          valorBaseReferencia: baseRefEdit,
          valorStudio: calcEdit.valorStudio,
          valorRestante: calcEdit.valorRestanteTotal,
          valorPorProfessor: calcEdit.valorPorProfessor,
        },
        bolsistasIds: formEditCurso.bolsistasIds || [],
        ementa: (formEditCurso.ementa || '').trim(),
        cardUrl: (formEditCurso.cardUrl || '').trim(),
        cardPosicao: formEditCurso.cardPosicao || 'contain',
        cardPosicaoXY: formEditCurso.cardPosicaoXY || { x: 50, y: 50 },
        ativo: Boolean(formEditCurso.ativo),
        visivelHome: Boolean(formEditCurso.visivelHome),
        inscricaoAberta: Boolean(formEditCurso.inscricaoAberta),
        atualizadoEm: new Date().toISOString(),
      });

      alert('Curso / Turma atualizado com sucesso!');
      if (recarregar) await recarregar();
      fecharModalEditarCurso();
    } catch (err) {
      alert('Erro ao atualizar curso/turma: ' + err.message);
    } finally {
      setSalvandoEditCurso(false);
    }
  };

  const abrirWhatsAppUsuario = (u) => {
    const foneLimpo = (u.telefoneRaw || u.telefone || '').replace(/\D/g, '');
    if (foneLimpo.length < 10) {
      alert(`O cadastro de ${u.nome} não possui um número de WhatsApp válido.`);
      return;
    }
    const numeroComDdi = foneLimpo.startsWith('55') ? foneLimpo : `55${foneLimpo}`;
    const saudacao = `Olá, *${u.nome}*! Tudo bem? Aqui é da Coordenação do *No Compasso Studio de Dança*.`;
    window.open(`https://wa.me/${numeroComDdi}?text=${encodeURIComponent(saudacao)}`, '_blank');
  };

  const abrirEmailIndividualUsuario = (u) => {
    if (!u.email) {
      alert(`${u.nome} não possui e-mail cadastrado.`);
      return;
    }
    setEscopoEmail('pessoa');
    setPessoaEmailId(u.id);
    setBuscaPessoaEmail(u.nome);
    const frentes = Array.isArray(u.frentes) ? u.frentes.join(' ').toLowerCase() : '';
    setTemaEmailUsuarios(frentes.includes('ballet') ? 'ballet' : 'salao');
    setModalEmailUsuariosAberto(true);
  };

  const destinatariosEmailUsuarios = usuarios.filter((u) => {
    if (!u.email || !u.email.includes('@')) return false;
    const papeis = Array.isArray(u.roles) && u.roles.length > 0 ? u.roles : [u.role || 'aluno'];

    if (escopoEmail === 'todos') {
      return u.status !== 'inativo';
    }
    if (escopoEmail === 'categoria') {
      return papeis.includes(categoriaEmail);
    }
    if (escopoEmail === 'pessoa') {
      return u.id === pessoaEmailId;
    }
    return false;
  });

  const handleDispararEmailUsuarios = async (e) => {
    e.preventDefault();
    if (!assuntoEmailUsuarios.trim() || !mensagemEmailUsuarios.trim()) {
      alert('Preencha o assunto e a mensagem do e-mail.');
      return;
    }
    if (destinatariosEmailUsuarios.length === 0) {
      alert('Nenhum destinatário válido selecionado.');
      return;
    }

    if (
      !window.confirm(
        `Confirmar o envio deste e-mail para ${destinatariosEmailUsuarios.length} destinatário(s)?`
      )
    ) {
      return;
    }

    setEnviandoEmailUsuarios(true);
    let enviados = 0;
    const falhas = [];

    try {
      for (const dest of destinatariosEmailUsuarios) {
        const textoPersonalizado = `Olá, ${dest.nome}!\n\n${mensagemEmailUsuarios.trim()}\n\nAtenciosamente,\nCoordenação — Studio de Dança No Compasso`;

        try {
          const resp = await fetch('/api/enviar-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: dest.email,
              subject: assuntoEmailUsuarios.trim(),
              tema: temaEmailUsuarios,
              badge:
                temaEmailUsuarios === 'ballet'
                  ? 'Ballet Clássico • Comunicado Oficial'
                  : 'Dança de Salão • Comunicado Oficial',
              tituloDestaque: assuntoEmailUsuarios.trim(),
              imagemBase64: fotoEmailUsuariosBase64 || undefined,
              imagemLegenda: fotoEmailUsuariosLegenda.trim() || undefined,
              text: textoPersonalizado,
            }),
          });

          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) {
            throw new Error(data.error || `Erro HTTP ${resp.status}`);
          }

          await addDoc(collection(db, 'comunicados_email'), {
            tipo: `comunicado_${escopoEmail}`,
            destinatarioEmail: dest.email,
            destinatarioNome: dest.nome,
            assunto: assuntoEmailUsuarios.trim(),
            mensagem: textoPersonalizado,
            statusEnvio: 'enviado',
            messageId: data.messageId || '',
            criadoEm: new Date().toISOString(),
          });

          enviados++;
        } catch (errEnv) {
          falhas.push(`${dest.nome} (${dest.email}): ${errEnv.message}`);
        }
      }

      if (falhas.length > 0) {
        alert(
          `⚠️ ${enviados} e-mail(s) enviado(s), mas ${falhas.length} falharam:\n\n${falhas.join('\n')}`
        );
      } else {
        alert(`✅ E-mail enviado com sucesso para ${enviados} destinatário(s)!`);
        setModalEmailUsuariosAberto(false);
        setAssuntoEmailUsuarios('');
        setMensagemEmailUsuarios('');
        setFotoEmailUsuariosBase64('');
        setFotoEmailUsuariosLegenda('');
      }
    } finally {
      setEnviandoEmailUsuarios(false);
    }
  };

  const toggleRole = (roleId) => {
    setRolesSelecionados((prev) => {
      if (prev.includes(roleId)) {
        return prev.length > 1 ? prev.filter((r) => r !== roleId) : prev;
      }
      return [...prev, roleId];
    });
  };

  const toggleFrenteAluno = (itemFrente) => {
    setFrentesAluno((prev) =>
      prev.includes(itemFrente) ? prev.filter((f) => f !== itemFrente) : [...prev, itemFrente]
    );
  };

  const toggleBolsistaEvento = (bId) => {
    setBolsistasEventoIds((prev) =>
      prev.includes(bId) ? prev.filter((id) => id !== bId) : [...prev, bId]
    );
  };

  const adicionarSessaoEvento = () => {
    setSessoesEvento((prev) => [
      ...prev,
      {
        id: `sessao_${Date.now()}`,
        data: '',
        horaInicio: '19:00',
        horaFim: '22:00',
        capacidadeTotal: 100,
        capacidadeMesas: 0,
      },
    ]);
  };

  const handleAdicionarFotoMapaEvento = (file) => {
    if (!file) return;
    processarImagemCard(file, (urlGerada) => {
      if (urlGerada) {
        setFotosMapaMesasEvento((prev) => [...prev, urlGerada]);
      }
    });
  };

  const handleAdicionarFotoMapaEventoExistente = (evento, file) => {
    if (!file) return;
    processarImagemCard(file, async (urlGerada) => {
      if (!urlGerada) return;
      try {
        const atuais = Array.isArray(evento.fotosMapaMesas) ? evento.fotosMapaMesas : [];
        await updateDoc(doc(db, 'eventos', evento.id), {
          fotosMapaMesas: [...atuais, urlGerada],
        });
        recarregar();
      } catch (err) {
        alert('Erro ao salvar foto do mapa: ' + err.message);
      }
    });
  };

  const handleRemoverFotoMapaEventoExistente = async (evento, idxRemover) => {
    try {
      const atuais = Array.isArray(evento.fotosMapaMesas) ? evento.fotosMapaMesas : [];
      const novas = atuais.filter((_, idx) => idx !== idxRemover);
      await updateDoc(doc(db, 'eventos', evento.id), {
        fotosMapaMesas: novas,
      });
      recarregar();
    } catch (err) {
      alert('Erro ao remover foto do mapa: ' + err.message);
    }
  };

  const atualizarSessaoEvento = (idx, campo, valor) => {
    setSessoesEvento((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [campo]: valor } : s))
    );
  };

  const removerSessaoEvento = (idx) => {
    setSessoesEvento((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const limparFormularioUsuario = () => {
    setUsuarioEditandoId(null);
    setRolesSelecionados(['aluno']);
    setPodeAvaliarBolsistas(false);
    setFrentesAluno(['Dança de Salão']);
    setNome('');
    setEmail('');
    setSenha('');
    setNovaSenhaAdmin('');
    setMostrarSenha(false);
    setTelefone('');
    setDataNascimento('');
    setCpf('');
    setEndereco('');
    setContatoEmergencia('');
    setDataEntradaBolsa(new Date().toISOString().split('T')[0]);
    setVigenciaBolsaMeses('12');
    setDataFimBolsaCustom('');
    setTipoResponsavel('Mãe');
    setNomeResponsavel('');
    setTelefoneSecundarioAluno('');
    setEmailSecundarioAluno('');
  };

  const carregarUsuarioParaEdicao = (u) => {
    setUsuarioEditandoId(u.id);
    const papeis = Array.isArray(u.roles) && u.roles.length > 0 ? u.roles : [u.role || 'aluno'];
    setRolesSelecionados(papeis);
    setPodeAvaliarBolsistas(Boolean(u.podeAvaliarBolsistas));
    setFrentesAluno(Array.isArray(u.frentes) && u.frentes.length > 0 ? u.frentes : ['Dança de Salão']);
    setNome(u.nome || '');
    setEmail(u.email || '');
    setSenha('');
    setNovaSenhaAdmin('');
    setTelefone(formatarWhatsapp(u.telefoneRaw || u.telefone || ''));
    setDataNascimento(u.dataNascimento || '');
    setCpf(formatarCpf(u.cpf || ''));
    setEndereco(u.endereco || '');
    setContatoEmergencia(u.contatoEmergencia || '');
    setDataEntradaBolsa(u.dataEntradaBolsa || new Date().toISOString().split('T')[0]);
    setVigenciaBolsaMeses(String(u.vigenciaBolsaMeses || '12'));
    setDataFimBolsaCustom(u.dataFimBolsa || '');
    setTipoResponsavel(u.tipoResponsavel || 'Mãe');
    setNomeResponsavel(u.nomeResponsavel || '');
    setTelefoneSecundarioAluno(formatarWhatsapp(u.telefoneSecundarioAluno || ''));
    setEmailSecundarioAluno(u.emailSecundarioAluno || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnviarResetSenhaAdmin = async (emailDestino) => {
    if (!emailDestino) {
      alert('Este usuário não possui um e-mail cadastrado.');
      return;
    }
    setEnviandoReset(true);
    try {
      await sendPasswordResetEmail(auth, emailDestino);
      alert(`✅ Código / link de redefinição enviado para ${emailDestino}!`);
    } catch (err) {
      alert('Erro ao enviar redefinição: ' + err.message);
    } finally {
      setEnviandoReset(false);
    }
  };

  const handleAtualizarSenhaAdminDireto = async () => {
    if (!usuarioEditandoId) return;
    if (!novaSenhaAdmin || novaSenhaAdmin.length < 6) {
      alert('Digite uma nova senha com pelo menos 6 caracteres.');
      return;
    }
    setEnviandoReset(true);
    try {
      await updateDoc(doc(db, 'users', usuarioEditandoId), {
        senhaProvisoriaAdmin: novaSenhaAdmin,
        senhaAtualizadaEm: new Date().toISOString(),
        forcarTrocaSenha: true,
      });
      if (email) {
        await sendPasswordResetEmail(auth, email).catch(() => {});
      }
      alert(
        `✅ Nova senha provisória registrada para ${nome} e e-mail de confirmação disparado para ${email}!`
      );
      setNovaSenhaAdmin('');
    } catch (err) {
      alert('Erro ao atualizar senha: ' + err.message);
    } finally {
      setEnviandoReset(false);
    }
  };

  const handleToggleAutorizacaoBolsista = async (u) => {
    const novoStatus = !u.podeAvaliarBolsistas;
    try {
      await updateDoc(doc(db, 'users', u.id), {
        podeAvaliarBolsistas: novoStatus,
      });
      recarregar();
    } catch (err) {
      alert('Erro ao atualizar autorização: ' + err.message);
    }
  };

  const handleCpfChange = (valorDigitado) => {
    const formatado = formatarCpf(valorDigitado);
    setCpf(formatado);
    const limpo = limparCpf(formatado);
    if (limpo.length === 11 && !usuarioEditandoId) {
      const existente = usuarios.find((u) => limparCpf(u.cpf) === limpo);
      if (existente) {
        alert(`CPF já cadastrado para "${existente.nome}". Abrindo cadastro em modo de edição!`);
        carregarUsuarioParaEdicao(existente);
      }
    }
  };

  const handleSalvarUsuario = async (e) => {
    e.preventDefault();
    setSalvandoUser(true);

    const rotuloResp = `${tipoResponsavel}${nomeResponsavel ? ` - ${nomeResponsavel}` : ''}`;
    const telefoneFormatado = isMenorDe15
      ? `${telefone} (${rotuloResp})${telefoneSecundarioAluno ? ` | ${telefoneSecundarioAluno} (Aluno)` : ''}`
      : telefone;

    const emailFormatadoExibicao = isMenorDe15
      ? `${email} (${rotuloResp})${emailSecundarioAluno ? ` | ${emailSecundarioAluno} (Aluno)` : ''}`
      : email;

    const rolePrincipal = rolesSelecionados.includes('admin')
      ? 'admin'
      : rolesSelecionados.includes('prof')
      ? 'prof'
      : rolesSelecionados.includes('bolsista')
      ? 'bolsista'
      : 'aluno';

    const vigenciaCalc = isBolsistaSelecionado
      ? calcularVigenciaBolsa(dataEntradaBolsa, vigenciaBolsaMeses, dataFimBolsaCustom)
      : null;

    const payloadDados = {
      nome,
      email,
      emailExibicao: emailFormatadoExibicao,
      telefone: telefoneFormatado,
      telefoneRaw: telefone,
      dataNascimento: exibirCamposPessoaisCompletos ? dataNascimento : '',
      isMenorDe15: exibirCamposPessoaisCompletos ? isMenorDe15 : false,
      tipoResponsavel: isMenorDe15 ? tipoResponsavel : '',
      nomeResponsavel: isMenorDe15 ? nomeResponsavel : '',
      telefoneSecundarioAluno: isMenorDe15 ? telefoneSecundarioAluno : '',
      emailSecundarioAluno: isMenorDe15 ? emailSecundarioAluno : '',
      cpf,
      endereco: exibirCamposPessoaisCompletos ? endereco : '',
      contatoEmergencia: exibirCamposPessoaisCompletos ? contatoEmergencia : '',
      frentes: exibirCamposPessoaisCompletos ? frentesAluno : [],
      role: rolePrincipal,
      roles: rolesSelecionados,
      podeAvaliarBolsistas: isProfSelecionado ? podeAvaliarBolsistas : false,
      dataEntradaBolsa: isBolsistaSelecionado ? dataEntradaBolsa : '',
      vigenciaBolsaMeses: isBolsistaSelecionado ? Number(vigenciaBolsaMeses) : 0,
      dataFimBolsa: vigenciaCalc ? vigenciaCalc.dataFimIso : '',
      status: 'ativo',
    };

    try {
      if (usuarioEditandoId) {
        await updateDoc(doc(db, 'users', usuarioEditandoId), {
          ...payloadDados,
          atualizadoEm: new Date().toISOString(),
        });
        alert('Cadastro atualizado com sucesso!');
        limparFormularioUsuario();
        recarregar();
      } else {
        let secondaryApp;
        try {
          const config = {
            apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
            authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
            projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
          };
          secondaryApp = initializeApp(config, 'SecondaryApp_' + Date.now());
          const secondaryAuth = getAuth(secondaryApp);
          const cred = await createUserWithEmailAndPassword(secondaryAuth, email, senha);

          await setDoc(doc(db, 'users', cred.user.uid), {
            uid: cred.user.uid,
            ...payloadDados,
            criadoEm: new Date().toISOString(),
          });

          alert('Usuário cadastrado com sucesso!');
          limparFormularioUsuario();
          recarregar();
        } finally {
          if (secondaryApp) await deleteApp(secondaryApp);
        }
      }
    } catch (err) {
      alert('Erro ao salvar usuário: ' + err.message);
    } finally {
      setSalvandoUser(false);
    }
  };

  const handleExcluirUsuario = async (u) => {
    if (!window.confirm(`Deseja realmente excluir ${u.nome} do sistema?`)) return;
    try {
      await deleteDoc(doc(db, 'users', u.id));
      if (usuarioEditandoId === u.id) limparFormularioUsuario();
      recarregar();
    } catch (err) {
      alert('Erro ao excluir: ' + err.message);
    }
  };

  const copiarLinkInscricao = (tipo, id) => {
    const url = `${window.location.origin}/inscricao/${tipo}/${id}`;
    navigator.clipboard.writeText(url);
    setCopiadoId(id);
    setTimeout(() => setCopiadoId(null), 2500);
  };

  const adicionarDataAulaManual = () => {
    if (!novaDataAula) return;
    if (!datasAulas.includes(novaDataAula)) {
      setDatasAulas((prev) => [...prev, novaDataAula].sort());
      setResumoAutoCriarCurso('');
    }
    setNovaDataAula('');
  };

  const removerDataAula = (dt) => {
    setDatasAulas((prev) => prev.filter((item) => item !== dt));
    setResumoAutoCriarCurso('');
  };

  const handleGerarDatasAutomaticas = () => {
    const resultado = gerarDatasAteLimiteHoras({
      textoDias: dataInfo,
      dataInicialIso: dataInicioCurso,
      horaInicio,
      horarioFim,
      duracaoAulaTexto: duracaoAula,
      duracaoTotalTexto: duracaoTotal,
    });

    if (resultado.erro) {
      alert(resultado.erro);
      return;
    }

    setDatasAulas(resultado.datas);
    setResumoAutoCriarCurso(resultado.resumo);
  };

  const handleCriarCurso = async (e) => {
    e.preventDefault();
    const profsObjs = profs.filter((p) => profsIdsSelecionados.includes(p.id));
    const modObj = MODALIDADES_CURSO.find((m) => m.id === tipoCurso);
    const datasOrdenadas = [...datasAulas].sort();
    const datasDetalhadasIniciais = datasOrdenadas.map((dt, idx) => ({
      id: `${Date.now()}_${idx}`,
      data: dt,
      status: 'agendada',
      nota: '',
    }));

    const nomesProfs =
      profsObjs.length > 0
        ? profsObjs.map((p) => p.nome).join(', ')
        : 'Equipe No Compasso';

    const baseRef =
      valorBaseRepasseCurso !== '' ? Number(valorBaseRepasseCurso) : Number(valorCurso || 0);

    const calc = calcularDistribuicaoTurma({
      valorBase: baseRef,
      qtdProfessores: profsObjs.length,
      modoRestante: modoRateioRestante,
    });

    const profsEscalados = profsObjs.map((p) => ({
      id: p.id,
      nome: p.nome,
      email: p.email || '',
      percentualSobreTotal: calc.pctPorProfessor,
      percentualSobreMetade:
        profsObjs.length > 0 ? Number((100 / profsObjs.length).toFixed(2)) : 0,
    }));

    try {
      await addDoc(collection(db, 'cursos'), {
        frente,
        titulo: tituloCurso,
        tipo: tipoCurso,
        tipoLabel: modObj ? modObj.label : 'Turma',
        estilo,
        valor: Number(valorCurso),
        valorCasal: valorCasalCurso !== '' ? Number(valorCasalCurso) : 0,
        atividadeAcumulavel: Boolean(atividadeAcumulavel),
        limiteCursosAcumulaveis: atividadeAcumulavel ? Math.max(5, Number(limiteCursosAcumulaveis || 10)) : 10,
        tetoDescontoPct: atividadeAcumulavel ? Math.min(100, Math.max(10, Number(tetoDescontoPct || 50))) : 50,
        dataInfo,
        dataInicioCurso: dataInicioCurso || (datasOrdenadas[0] ?? ''),
        datasAulas: datasOrdenadas,
        datasAulasDetalhadas: datasDetalhadasIniciais,
        horaInicio,
        horarioFim,
        duracaoAula,
        duracaoTotal,
        profId: profsObjs[0]?.id || '',
        profsIds: profsObjs.map((p) => p.id),
        professoresEscalados: profsEscalados,
        professoresNomes: nomesProfs,
        regraDivisao: {
          pctStudio: 50,
          pctRestante: 50,
          modoRestante: modoRateioRestante,
          valorBaseReferencia: baseRef,
          valorStudio: calc.valorStudio,
          valorRestante: calc.valorRestanteTotal,
          valorPorProfessor: calc.valorPorProfessor,
        },
        ementa: ementaInicial,
        cardUrl: cardCursoUrl,
        cardPosicao,
        cardPosicaoXY,
        inscricaoAberta: true,
        visivelHome: true,
        ativo: true,
        criadoEm: new Date().toISOString(),
      });
      setTituloCurso('');
      setValorCurso('');
      setValorCasalCurso('');
      setValorBaseRepasseCurso('');
      setModoRateioRestante('professores');
      setProfsIdsSelecionados([]);
      setAtividadeAcumulavel(false);
      setLimiteCursosAcumulaveis('10');
      setTetoDescontoPct('50');
      setDataInfo('');
      setDataInicioCurso('');
      setDatasAulas([]);
      setNovaDataAula('');
      setResumoAutoCriarCurso('');
      setEmentaInicial('');
      setCardCursoUrl('');
      setCardPosicao('contain');
      setCardPosicaoXY({ x: 50, y: 50 });
      alert('Curso lançado com sucesso!');
      recarregar();
    } catch (err) {
      alert('Erro ao criar curso: ' + err.message);
    }
  };

  // Alterna se o curso está Ativo ou Encerrado (sincronizado com CourseCard, HomePublica e InscricaoPublica)
  const handleAlternarStatusCurso = async (curso) => {
    const proximoAtivo = curso.ativo === false;
    try {
      await updateDoc(doc(db, 'cursos', curso.id), {
        ativo: proximoAtivo,
        inscricaoAberta: proximoAtivo,
        ...(proximoAtivo ? { visivelHome: true } : {}),
        atualizadoEm: new Date().toISOString(),
      });
      recarregar();
    } catch (err) {
      alert('Erro ao alterar status do curso: ' + err.message);
    }
  };

  // Alterna apenas a exibição do curso na vitrine da HomePublica (sem encerrar o link direto)
  const handleAlternarVisibilidadeHomeCurso = async (curso) => {
    const proximoVisivel = curso.visivelHome === false;
    try {
      await updateDoc(doc(db, 'cursos', curso.id), {
        visivelHome: proximoVisivel,
        atualizadoEm: new Date().toISOString(),
      });
      recarregar();
    } catch (err) {
      alert('Erro ao alterar visibilidade na Home: ' + err.message);
    }
  };

  const handleExcluirCursoLista = async (curso) => {
  try {
    const snapMatriculas = await getDocs(
      query(collection(db, 'matriculas'), where('cursoId', '==', curso.id))
    );

    if (!snapMatriculas.empty) {
      alert(
        `Exclusão bloqueada! O curso "${curso.titulo}" possui ${snapMatriculas.size} aluno(s) matriculado(s). Abra o curso e remova os inscritos antes de excluir.`
      );
      return;
    }

    if (!window.confirm(`Deseja realmente excluir permanentemente o curso "${curso.titulo}"?`)) {
      return;
    }

    await deleteDoc(doc(db, 'cursos', curso.id));
    alert('Curso excluído com sucesso!');
    recarregar();
  } catch (err) {
    alert('Erro ao verificar/excluir curso: ' + err.message);
  }
};

  // Alterna Ocultar / Reativar Evento (sincronizado com HomePublica e InscricaoPublica)
  const handleAlternarStatusEvento = async (evento) => {
    const proximoAtivo = evento.ativo === false || evento.visivelHome === false;
    try {
      await updateDoc(doc(db, 'eventos', evento.id), {
        ativo: proximoAtivo,
        visivelHome: proximoAtivo,
        inscricaoAberta: proximoAtivo && !evento.apenasEquipeBolsistas,
        atualizadoEm: new Date().toISOString(),
      });
      recarregar();
    } catch (err) {
      alert('Erro ao alterar visibilidade do evento: ' + err.message);
    }
  };

  const handleCriarEvento = async (e) => {
    e.preventDefault();
    const coordsExtraidas = extrairCoordsGoogleMaps(linkMapsEvento) || STUDIO_COORDS;
    const vendeIndividuais =
      !apenasEquipeBolsistas &&
      (modalidadeVendaEvento === 'individuais' || modalidadeVendaEvento === 'misto');
    const vendeMesas =
      !apenasEquipeBolsistas &&
      (modalidadeVendaEvento === 'mesas' || modalidadeVendaEvento === 'misto');

    const sessoesTratadas = sessoesEvento.map((s) => ({
      ...s,
      capacidadeTotal: vendeIndividuais ? Number(s.capacidadeTotal || 0) : 0,
      capacidadeMesas: vendeMesas ? Number(s.capacidadeMesas || 0) : 0,
    }));
    const primeiraSessao = sessoesTratadas[0] || {};
    const capacidadeGeral = sessoesTratadas.reduce(
      (acc, s) => acc + Number(s.capacidadeTotal || 0),
      0
    );
    const capacidadeMesasGeral = sessoesTratadas.reduce(
      (acc, s) => acc + Number(s.capacidadeMesas || 0),
      0
    );

    try {
      await addDoc(collection(db, 'eventos'), {
        titulo: tituloEvento,
        data: primeiraSessao.data || '',
        horaInicio: primeiraSessao.horaInicio || '19:00',
        horaFim: primeiraSessao.horaFim || '22:00',
        sessoes: sessoesTratadas,
        capacidadeGeral,
        capacidadeMesasGeral,
        modalidadeVenda: apenasEquipeBolsistas ? 'interno' : modalidadeVendaEvento,
        lugaresPorMesa: vendeMesas ? Math.max(1, Number(lugaresPorMesaEvento || 4)) : 0,
        valorMesa: vendeMesas ? Number(valorMesaEvento || 0) : 0,
        fotosMapaMesas: vendeMesas ? fotosMapaMesasEvento : [],
        local: localEvento,
        linkMaps: linkMapsEvento.trim(),
        lat: coordsExtraidas.lat,
        lng: coordsExtraidas.lng,
        apenasEquipeBolsistas,
        bolsistasIds: bolsistasEventoIds,
        valorInteira: vendeIndividuais ? Number(valorInteiraEvento || 0) : 0,
        habilitarMeia: vendeIndividuais && Boolean(habilitarMeiaEvento),
        valorMeia: vendeIndividuais && habilitarMeiaEvento ? Number(valorMeiaEvento || 0) : 0,
        permiteCasal: vendeIndividuais && Boolean(permiteCasalEvento),
        valorCasal: vendeIndividuais && permiteCasalEvento ? Number(valorCasalEvento || 0) : 0,
        valorIngresso: vendeIndividuais ? Number(valorInteiraEvento || 0) : 0,
        descricao: descEvento,
        cardUrl: cardEventoUrl,
        ativo: true,
        visivelHome: true,
        inscricaoAberta: !apenasEquipeBolsistas,
        criadoEm: new Date().toISOString(),
      });

      setTituloEvento('');
      setSessoesEvento([
        {
          id: 'sessao_1',
          data: '',
          horaInicio: '19:00',
          horaFim: '22:00',
          capacidadeTotal: 100,
          capacidadeMesas: 0,
        },
      ]);
      setModalidadeVendaEvento('individuais');
      setValorMesaEvento('');
      setLugaresPorMesaEvento('4');
      setFotosMapaMesasEvento([]);
      setLinkMapsEvento('');
      setApenasEquipeBolsistas(false);
      setBolsistasEventoIds([]);
      setValorInteiraEvento('');
      setHabilitarMeiaEvento(true);
      setValorMeiaEvento('');
      setPermiteCasalEvento(false);
      setValorCasalEvento('');
      setDescEvento('');
      setCardEventoUrl('');
      alert('Evento / Bilheteria publicado com sucesso!');
      recarregar();
    } catch (err) {
      alert('Erro ao criar evento: ' + err.message);
    }
  };

  const handleMarcarPresencaEventoAdmin = async (eventoObj, bolsistaObj, statusEscolhido) => {
    const dataIsoEvento = eventoObj.data?.includes('/')
      ? eventoObj.data.split('/').reverse().join('-')
      : eventoObj.data || new Date().toISOString().split('T')[0];

    const chaveAtiv = `${dataIsoEvento}_evento_${eventoObj.id}`;
    const registroExistente = presencasBolsistas.find(
      (p) => p.atividadeChave === chaveAtiv && p.bolsistaId === bolsistaObj.id
    );

    try {
      if (registroExistente) {
        await updateDoc(doc(db, 'presencas_bolsistas', registroExistente.id), {
          status: statusEscolhido,
          lancadoPorNome: `${userData?.nome || 'Coordenação'} (Lista do Evento)`,
        });
      } else {
        await addDoc(collection(db, 'presencas_bolsistas'), {
          bolsistaId: bolsistaObj.id,
          bolsistaNome: bolsistaObj.nome,
          eventoId: eventoObj.id,
          atividadeChave: chaveAtiv,
          data: dataIsoEvento,
          tipoAtividade: `Evento: ${eventoObj.titulo}`,
          descricao: `Local: ${eventoObj.local} (${eventoObj.horaInicio} às ${eventoObj.horaFim})`,
          status: statusEscolhido,
          lancadoPorId: user?.uid || '',
          lancadoPorNome: `${userData?.nome || 'Coordenação'} (Lista do Evento)`,
          criadoEm: new Date().toISOString(),
        });
      }
      recarregar();
    } catch (err) {
      alert('Erro ao marcar presença no evento: ' + err.message);
    }
  };

  // =========================================================================
  // ABA 1: ALUNOS, BOLSISTAS & PROFS
  // =========================================================================
  if (aba === 'usuarios') {
    const usuariosFiltrados = usuarios.filter((u) => {
      const termo = buscaUsuario.toLowerCase();
      return (
        (u.nome || '').toLowerCase().includes(termo) ||
        (u.cpf || '').includes(termo) ||
        (u.email || '').toLowerCase().includes(termo)
      );
    });

    const pessoasSugeridasEmail = usuarios
      .filter((u) =>
        (u.nome || '').toLowerCase().includes(buscaPessoaEmail.toLowerCase()) ||
        (u.email || '').toLowerCase().includes(buscaPessoaEmail.toLowerCase())
      )
      .slice(0, 8);

    return (
      <div className="space-y-6">
        <GeradorLinkCadastroUnico />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={`p-6 rounded-2xl border shadow-sm h-fit transition ${
            usuarioEditandoId
              ? 'bg-amber-50/60 border-amber-400'
              : 'bg-white border-zinc-200'
          }`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-[#4A041C]">
                {usuarioEditandoId ? <Edit3 size={20} className="text-amber-700" /> : <UserPlus size={20} />}
                <h3 className="text-lg font-bold uppercase font-condensed">
                  {usuarioEditandoId ? 'Editar Cadastro / Matrícula' : 'Cadastrar Pessoa'}
                </h3>
              </div>

              {usuarioEditandoId && (
                <button
                  type="button"
                  onClick={limparFormularioUsuario}
                  className="flex items-center gap-1 rounded-lg bg-zinc-200 px-2.5 py-1 text-[11px] font-bold text-zinc-700 hover:bg-zinc-300"
                >
                  <X size={13} /> Cancelar Edição
                </button>
              )}
            </div>

            <form onSubmit={handleSalvarUsuario} autoComplete="off" className="space-y-3">
              <input type="text" name="fake_user" style={{ display: 'none' }} tabIndex={-1} />
              <input type="password" name="fake_pass" style={{ display: 'none' }} tabIndex={-1} />

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1.5">
                  Classificações / Rótulos (Pode marcar mais de um)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {PAPEIS_DISPONIVEIS.map((p) => {
                    const marcado = rolesSelecionados.includes(p.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => toggleRole(p.id)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border text-left flex items-center justify-between transition ${
                          marcado
                            ? 'bg-[#4A041C] text-white border-[#4A041C]'
                            : 'bg-white text-zinc-600 border-zinc-300 hover:bg-zinc-50'
                        }`}
                      >
                        <span>{p.label}</span>
                        {marcado && <Check size={14} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isBolsistaSelecionado && (
                <div className="p-3.5 rounded-xl bg-cyan-50/80 border border-cyan-300 space-y-2.5">
                  <p className="text-xs font-bold uppercase text-cyan-900 flex items-center gap-1.5">
                    <Clock size={15} /> Vigência & Prazo da Bolsa
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        Data de Entrada
                      </label>
                      <input
                        type="date"
                        required
                        value={dataEntradaBolsa}
                        onChange={(e) => {
                          setDataEntradaBolsa(e.target.value);
                          setDataFimBolsaCustom('');
                        }}
                        className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        Duração (Meses)
                      </label>
                      <select
                        value={vigenciaBolsaMeses}
                        onChange={(e) => {
                          setVigenciaBolsaMeses(e.target.value);
                          setDataFimBolsaCustom('');
                        }}
                        className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs font-semibold"
                      >
                        <option value="3">3 meses</option>
                        <option value="6">6 meses</option>
                        <option value="12">12 meses (1 ano)</option>
                        <option value="18">18 meses</option>
                        <option value="24">24 meses (2 anos)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      Data Final da Bolsa (Automática ou Personalizada)
                    </label>
                    <input
                      type="date"
                      value={dataFimBolsaCustom || previaVigenciaCadastro?.dataFimIso || ''}
                      onChange={(e) => setDataFimBolsaCustom(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs font-semibold"
                    />
                  </div>

                  {previaVigenciaCadastro && (
                    <div className="p-2 rounded-lg bg-white border border-cyan-200 text-[11px] font-bold text-cyan-900">
                      ⏳ {previaVigenciaCadastro.textoTempo} (Término: {previaVigenciaCadastro.dataFimBr})
                    </div>
                  )}
                </div>
              )}

              {isProfSelecionado && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-pink-50 border border-[#D81B60]/30 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={podeAvaliarBolsistas}
                    onChange={(e) => setPodeAvaliarBolsistas(e.target.checked)}
                    className="mt-0.5 accent-[#D81B60]"
                  />
                  <span className="text-xs text-[#4A041C] leading-snug">
                    <strong>Autorizar Avaliação de Bolsistas</strong>
                    <span className="block text-[11px] text-zinc-600">
                      Libera no painel deste professor a aba para lançar frequências, avaliar notas e registrar pareceres sigilosos.
                    </span>
                  </span>
                </label>
              )}

              {exibirCamposPessoaisCompletos && (
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Modalidade de Interesse
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Dança de Salão', 'Ballet'].map((mod) => {
                      const ativo = frentesAluno.includes(mod);
                      return (
                        <button
                          type="button"
                          key={mod}
                          onClick={() => toggleFrenteAluno(mod)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold uppercase border transition ${
                            ativo
                              ? 'bg-[#D81B60] text-white border-[#D81B60]'
                              : 'bg-white text-zinc-600 border-zinc-300'
                          }`}
                        >
                          {mod}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">CPF (Busca automática)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={14}
                  name="cadastro_cpf_novo"
                  autoComplete="off"
                  value={cpf}
                  onChange={(e) => handleCpfChange(e.target.value)}
                  placeholder="000.000.000-00"
                  className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Nome Completo</label>
                <input
                  type="text"
                  name="cadastro_nome_novo"
                  autoComplete="off"
                  required
                  placeholder="Digite o nome completo..."
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900"
                />
              </div>

              {exibirCamposPessoaisCompletos && (
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Data de Nascimento</label>
                  <input
                    type="date"
                    required={isAlunoOuBolsista}
                    value={dataNascimento}
                    onChange={(e) => setDataNascimento(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900"
                  />
                  {idadeCalculada !== null && (
                    <span className={`inline-block mt-1 text-[11px] font-bold ${
                      isMenorDe15 ? 'text-amber-700' : 'text-zinc-500'
                    }`}>
                      Idade: {idadeCalculada} anos {isMenorDe15 ? '— Requer Responsável Legal' : ''}
                    </span>
                  )}
                </div>
              )}

              {isMenorDe15 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2.5">
                  <p className="text-xs font-bold uppercase text-amber-900 flex items-center gap-1.5">
                    <ShieldAlert size={15} /> Dados do Responsável (Menor de 15 anos)
                  </p>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">Vínculo</label>
                      <select
                        value={tipoResponsavel}
                        onChange={(e) => setTipoResponsavel(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs font-semibold"
                      >
                        <option value="Mãe">Mãe</option>
                        <option value="Pai">Pai</option>
                        <option value="Outro">Outro</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">Nome do Responsável</label>
                      <input
                        type="text"
                        required
                        value={nomeResponsavel}
                        onChange={(e) => setNomeResponsavel(e.target.value)}
                        placeholder="Nome do pai/mãe"
                        className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      WhatsApp do Responsável (Principal)
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={15}
                      required
                      value={telefone}
                      onChange={(e) => setTelefone(formatarWhatsapp(e.target.value))}
                      placeholder="(68) 99999-9999"
                      className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      E-mail do Responsável (Login Principal)
                    </label>
                    <input
                      type="email"
                      name="resp_email_novo"
                      autoComplete="new-password"
                      readOnly={!usuarioEditandoId}
                      onFocus={(e) => e.target.removeAttribute('readOnly')}
                      required
                      placeholder="responsavel@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs"
                    />
                  </div>

                  <div className="pt-1 border-t border-amber-200/80 grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                        WhatsApp do Aluno (Opcional)
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={15}
                        value={telefoneSecundarioAluno}
                        onChange={(e) => setTelefoneSecundarioAluno(formatarWhatsapp(e.target.value))}
                        placeholder="Será salvo (Aluno)"
                        className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                        E-mail do Aluno (Opcional)
                      </label>
                      <input
                        type="email"
                        value={emailSecundarioAluno}
                        onChange={(e) => setEmailSecundarioAluno(e.target.value)}
                        placeholder="Será salvo (Aluno)"
                        className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {!isMenorDe15 && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">WhatsApp</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={15}
                      name="cadastro_whats_novo"
                      autoComplete="off"
                      required
                      value={telefone}
                      onChange={(e) => setTelefone(formatarWhatsapp(e.target.value))}
                      placeholder="(68) 99999-9999"
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">E-mail de Login</label>
                    <input
                      type="email"
                      name="cadastro_email_novo"
                      autoComplete="new-password"
                      readOnly={!usuarioEditandoId}
                      onFocus={(e) => e.target.removeAttribute('readOnly')}
                      required
                      disabled={Boolean(usuarioEditandoId)}
                      placeholder="exemplo@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900 disabled:bg-zinc-100"
                    />
                  </div>
                </>
              )}

              {exibirCamposPessoaisCompletos && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Endereço Completo</label>
                    <input
                      type="text"
                      required={isAlunoOuBolsista}
                      value={endereco}
                      onChange={(e) => setEndereco(e.target.value)}
                      placeholder="Rua, Número, Bairro - Rio Branco/AC"
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Contato de Emergência</label>
                    <input
                      type="text"
                      value={contatoEmergencia}
                      onChange={(e) => setContatoEmergencia(e.target.value)}
                      placeholder="Nome e Telefone"
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900"
                    />
                  </div>
                </>
              )}

              {!usuarioEditandoId ? (
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Senha Inicial (mín. 6 dígitos)
                  </label>
                  <div className="relative">
                    <input
                      type={mostrarSenha ? 'text' : 'password'}
                      name="cadastro_senha_novo"
                      autoComplete="new-password"
                      readOnly
                      onFocus={(e) => e.target.removeAttribute('readOnly')}
                      required
                      minLength={6}
                      placeholder="Mínimo 6 caracteres..."
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 pr-10 text-sm text-zinc-900"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha((prev) => !prev)}
                      className="absolute right-3 top-2.5 text-zinc-500 hover:text-[#4A041C]"
                      title={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {mostrarSenha ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-zinc-100 border border-zinc-300 space-y-2.5">
                  <p className="text-xs font-bold uppercase text-[#4A041C] flex items-center gap-1.5">
                    <KeyRound size={15} className="text-[#D81B60]" /> Redefinir / Atualizar Senha (Admin)
                  </p>

                  <div className="relative">
                    <input
                      type={mostrarSenha ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Nova senha provisória (mín. 6 díg.)"
                      value={novaSenhaAdmin}
                      onChange={(e) => setNovaSenhaAdmin(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white p-2 pr-9 text-xs text-zinc-900"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha((prev) => !prev)}
                      className="absolute right-2.5 top-2 text-zinc-500 hover:text-[#4A041C]"
                    >
                      {mostrarSenha ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={enviandoReset}
                      onClick={handleAtualizarSenhaAdminDireto}
                      className="rounded-lg bg-[#4A041C] px-2.5 py-2 text-[10px] font-bold uppercase text-white hover:bg-[#2D0210]"
                    >
                      Salvar Nova Senha
                    </button>
                    <button
                      type="button"
                      disabled={enviandoReset}
                      onClick={() => handleEnviarResetSenhaAdmin(email)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-[#D81B60] bg-pink-50 px-2.5 py-2 text-[10px] font-bold uppercase text-[#D81B60] hover:bg-pink-100"
                    >
                      <Mail size={12} /> Enviar Link E-mail
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={salvandoUser}
                className={`w-full rounded-xl py-3 text-xs font-bold uppercase tracking-wider text-white transition ${
                  usuarioEditandoId
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[#D81B60] hover:bg-[#AD1457]'
                }`}
              >
                {salvandoUser
                  ? 'Salvando...'
                  : usuarioEditandoId
                  ? 'Salvar Alterações no Cadastro'
                  : 'Criar Acesso com Senha'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h3 className="text-lg font-bold uppercase font-condensed text-zinc-900">
                Base de Usuários ({usuariosFiltrados.length})
              </h3>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEscopoEmail('todos');
                    setModalEmailUsuariosAberto(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-bold uppercase text-white shadow-sm transition"
                >
                  <Send size={14} /> Enviar E-mail / Comunicado
                </button>

                <div className="relative w-full sm:w-56">
                  <Search size={15} className="absolute left-3 top-3 text-zinc-400" />
                  <input
                    type="text"
                    value={buscaUsuario}
                    onChange={(e) => setBuscaUsuario(e.target.value)}
                    placeholder="Buscar nome, CPF ou e-mail..."
                    className="w-full rounded-xl border border-zinc-300 pl-9 pr-3 py-2 text-xs text-zinc-900"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                    <th className="py-3 px-2">Nome / Modalidade</th>
                    <th className="py-3 px-2">Rótulos & Vigência</th>
                    <th className="py-3 px-2">Contato / Nasc.</th>
                    <th className="py-3 px-2 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {usuariosFiltrados.map((u) => {
                    const listaPapeis = Array.isArray(u.roles) && u.roles.length > 0 ? u.roles : [u.role || 'aluno'];
                    const ehProf = listaPapeis.includes('prof');
                    const ehBolsista = listaPapeis.includes('bolsista');
                    const vig = ehBolsista
                      ? calcularVigenciaBolsa(u.dataEntradaBolsa, u.vigenciaBolsaMeses, u.dataFimBolsa)
                      : null;

                    return (
                      <tr key={u.id} className="hover:bg-zinc-50">
                        <td className="py-3 px-2">
                          <p className="font-semibold text-zinc-900">{u.nome}</p>
                          <p className="text-xs text-zinc-500">{u.emailExibicao || u.email}</p>
                          {Array.isArray(u.frentes) && u.frentes.length > 0 && (
                            <p className="text-[11px] font-semibold text-[#D81B60] mt-0.5">
                              {u.frentes.join(' • ')}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-2">
                          <div className="flex flex-wrap gap-1">
                            {listaPapeis.map((r) => {
                              const info = PAPEIS_DISPONIVEIS.find((p) => p.id === r);
                              return (
                                <span
                                  key={r}
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                    info ? info.cor : 'bg-zinc-100 text-zinc-800'
                                  }`}
                                >
                                  {info ? info.label : r}
                                </span>
                              );
                            })}
                          </div>

                          {vig && (
                            <span
                              className={`mt-1.5 inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                vig.expirada
                                  ? 'bg-red-100 text-red-700'
                                  : vig.alertaProximo
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-cyan-50 text-cyan-800'
                              }`}
                            >
                              ⏳ {vig.textoTempo}
                            </span>
                          )}

                          {ehProf && (
                            <button
                              type="button"
                              onClick={() => handleToggleAutorizacaoBolsista(u)}
                              className={`mt-1.5 block inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border transition ${
                                u.podeAvaliarBolsistas
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200'
                                  : 'bg-zinc-100 text-zinc-500 border-zinc-300 hover:bg-pink-50 hover:text-[#D81B60]'
                              }`}
                            >
                              <Award size={11} />
                              {u.podeAvaliarBolsistas ? 'Avalia Bolsistas ✓' : 'Autorizar Aval. Bolsistas'}
                            </button>
                          )}
                        </td>

                        <td className="py-3 px-2 text-xs text-zinc-600">
                          <p>{u.telefone || '—'}</p>
                          {u.dataNascimento && <p className="text-zinc-400">Nasc: {u.dataNascimento}</p>}
                          {u.cpf && <p className="text-zinc-400 font-mono text-[11px]">CPF: {u.cpf}</p>}
                        </td>

                        <td className="py-3 px-2 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => abrirWhatsAppUsuario(u)}
                            className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg p-1.5"
                            title={`Enviar WhatsApp para ${u.nome}`}
                          >
                            <MessageCircle size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => abrirEmailIndividualUsuario(u)}
                            className="text-sky-600 hover:text-sky-700 hover:bg-sky-50 rounded-lg p-1.5"
                            title={`Enviar E-mail para ${u.nome}`}
                          >
                            <Send size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEnviarResetSenhaAdmin(u.email)}
                            className="text-zinc-500 hover:text-[#D81B60] p-1.5"
                            title="Enviar link de redefinição de senha por e-mail"
                          >
                            <KeyRound size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => carregarUsuarioParaEdicao(u)}
                            className="text-zinc-500 hover:text-amber-600 p-1.5"
                            title="Editar cadastro e senha"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExcluirUsuario(u)}
                            className="text-zinc-400 hover:text-red-600 p-1.5"
                            title="Excluir usuário"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {modalEmailUsuariosAberto && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
            <form
              onSubmit={handleDispararEmailUsuarios}
              className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-sky-600 block">
                    Comunicação Direta • Coordenação
                  </span>
                  <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C]">
                    Enviar E-mail para Alunos, Bolsistas ou Profs
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalEmailUsuariosAberto(false)}
                  className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200"
                >
                  <X size={18} />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1.5">
                  Quem deve receber este e-mail?
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'todos', label: 'Todos (Geral)' },
                    { id: 'categoria', label: 'Por Categoria' },
                    { id: 'pessoa', label: 'Pessoa Específica' },
                  ].map((op) => (
                    <button
                      type="button"
                      key={op.id}
                      onClick={() => setEscopoEmail(op.id)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold uppercase border transition ${
                        escopoEmail === op.id
                          ? 'bg-[#4A041C] text-white border-[#4A041C]'
                          : 'bg-zinc-50 text-zinc-700 border-zinc-300 hover:bg-zinc-100'
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>

              {escopoEmail === 'categoria' && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                    Selecione a Categoria *
                  </label>
                  <select
                    value={categoriaEmail}
                    onChange={(e) => setCategoriaEmail(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-xs font-bold text-zinc-900"
                  >
                    <option value="aluno">Todos os Alunos(as)</option>
                    <option value="bolsista">Todos os Bolsistas</option>
                    <option value="prof">Todos os Professores(as)</option>
                    <option value="admin">Coordenação / Admin</option>
                  </select>
                </div>
              )}

              {escopoEmail === 'pessoa' && (
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase text-zinc-600">
                    Buscar e Selecionar Pessoa *
                  </label>
                  <input
                    type="text"
                    placeholder="Digite o nome ou e-mail..."
                    value={buscaPessoaEmail}
                    onChange={(e) => setBuscaPessoaEmail(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-xs"
                  />
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-zinc-200 divide-y divide-zinc-100">
                    {pessoasSugeridasEmail.map((u) => (
                      <button
                        type="button"
                        key={u.id}
                        onClick={() => {
                          setPessoaEmailId(u.id);
                          setBuscaPessoaEmail(u.nome);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-pink-50 ${
                          pessoaEmailId === u.id ? 'bg-pink-100 font-bold text-[#4A041C]' : 'text-zinc-800'
                        }`}
                      >
                        <span>{u.nome}</span>
                        <span className="text-[11px] text-zinc-500">{u.email}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                    Paleta Visual do E-mail
                  </label>
                  <select
                    value={temaEmailUsuarios}
                    onChange={(e) => setTemaEmailUsuarios(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-xs font-bold text-zinc-900"
                  >
                    <option value="salao">Dança de Salão (Vinho, Marsala e Prata)</option>
                    <option value="ballet">Ballet (Marsala, Rosa e Clarinho)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1 flex items-center gap-1">
                    <ImageIcon size={13} className="text-[#D81B60]" /> Foto / Banner no Corpo
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => processarImagemCard(e.target.files?.[0], setFotoEmailUsuariosBase64)}
                    className="w-full rounded-xl border border-zinc-300 p-1.5 text-xs text-zinc-700"
                  />
                </div>
              </div>

              {fotoEmailUsuariosBase64 && (
                <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-700">
                      ✓ Foto carregada para o corpo do e-mail
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFotoEmailUsuariosBase64('');
                        setFotoEmailUsuariosLegenda('');
                      }}
                      className="text-[11px] font-bold text-red-600 hover:underline"
                    >
                      Remover foto
                    </button>
                  </div>
                  <img
                    src={fotoEmailUsuariosBase64}
                    alt="Prévia da foto"
                    className="max-h-36 rounded-xl object-cover border border-zinc-300"
                  />
                  <input
                    type="text"
                    placeholder="Legenda opcional abaixo da foto..."
                    value={fotoEmailUsuariosLegenda}
                    onChange={(e) => setFotoEmailUsuariosLegenda(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 p-2 text-xs"
                  />
                </div>
              )}

              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 font-semibold">
                Destinatários selecionados: <strong>{destinatariosEmailUsuarios.length}</strong>{' '}
                pessoa(s)
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                  Assunto do E-mail *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Aviso sobre Ensaio Geral / Horários da Semana"
                  value={assuntoEmailUsuarios}
                  onChange={(e) => setAssuntoEmailUsuarios(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                  Mensagem *
                </label>
                <textarea
                  rows="4"
                  required
                  placeholder="Escreva a mensagem (o sistema inclui automaticamente 'Olá, [Nome]!' no início)..."
                  value={mensagemEmailUsuarios}
                  onChange={(e) => setMensagemEmailUsuarios(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-xs leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalEmailUsuariosAberto(false)}
                  className="rounded-xl border border-zinc-300 px-4 py-2.5 text-xs font-bold uppercase text-zinc-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={enviandoEmailUsuarios || destinatariosEmailUsuarios.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-5 py-2.5 text-xs font-bold uppercase text-white disabled:opacity-50"
                >
                  <Send size={14} />
                  {enviandoEmailUsuarios
                    ? 'Enviando E-mails...'
                    : `Enviar para ${destinatariosEmailUsuarios.length} Pessoa(s)`}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // ABA NOVA: BOLSISTAS, VIGÊNCIA, PRESENÇAS, INSIGHTS & PARECERES (ADMIN)
  // =========================================================================
  if (aba === 'bolsistas_admin') {
    const bolsistas = listaBolsistasSistema;
    const alvoIdEfetivo = bolsistaAlvoFormId || bolsistas[0]?.id || '';

    const handleLancarPresencaAdmin = async (e) => {
      e.preventDefault();
      const bObj = bolsistas.find((b) => b.id === alvoIdEfetivo);
      if (!bObj) return;
      try {
        await addDoc(collection(db, 'presencas_bolsistas'), {
          bolsistaId: bObj.id,
          bolsistaNome: bObj.nome,
          data: dataPresencaAdmin,
          tipoAtividade: tipoAtivAdmin,
          descricao: descPresencaAdmin,
          status: statusPresencaAdmin,
          lancadoPorId: user?.uid || '',
          lancadoPorNome: `${userData?.nome || 'Coordenação'} (Coordenação)`,
          criadoEm: new Date().toISOString(),
        });
        setDescPresencaAdmin('');
        recarregar();
      } catch (err) {
        alert('Erro ao registrar presença: ' + err.message);
      }
    };

    const handleSalvarParecerAdmin = async (e) => {
      e.preventDefault();
      const bObj = bolsistas.find((b) => b.id === alvoIdEfetivo);
      if (!bObj) return;
      const mediaGeral = Number(
        ((Number(notaAssid) + Number(notaPart) + Number(notaPont) + Number(notaPost)) / 4).toFixed(1)
      );
      try {
        await addDoc(collection(db, 'avaliacoes_bolsistas'), {
          bolsistaId: bObj.id,
          bolsistaNome: bObj.nome,
          assiduidade: Number(notaAssid),
          participacao: Number(notaPart),
          pontualidade: Number(notaPont),
          postura: Number(notaPost),
          mediaGeral,
          anotacaoRestritaAdmin: parecerAdminTexto.trim(),
          visivelApenasAdmin: true,
          avaliadorId: user?.uid || '',
          avaliadorNome: `${userData?.nome || 'Coordenação'} (Coordenação)`,
          dataAvaliacao: new Date().toISOString(),
        });
        setParecerAdminTexto('');
        recarregar();
      } catch (err) {
        alert('Erro ao registrar avaliação: ' + err.message);
      }
    };

    const avaliacoesFiltradas = avaliacoesBolsistas
      .filter((a) => (bolsistaFiltroAdmin === 'todos' ? true : a.bolsistaId === bolsistaFiltroAdmin))
      .sort((a, b) => (b.dataAvaliacao || '').localeCompare(a.dataAvaliacao || ''));

    const presencasFiltradas = presencasBolsistas
      .filter((p) => (bolsistaFiltroAdmin === 'todos' ? true : p.bolsistaId === bolsistaFiltroAdmin))
      .sort((a, b) => (b.data || '').localeCompare(a.data || ''));

    return (
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-2">
              <Award size={22} className="text-[#D81B60]" /> Painel de Bolsistas, Vigência, Insights & Pareceres
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Acompanhe quanto tempo resta da bolsa de cada integrante, listas de presença, indicadores e pareceres assinados.
            </p>
          </div>

          <select
            value={bolsistaFiltroAdmin}
            onChange={(e) => setBolsistaFiltroAdmin(e.target.value)}
            className="rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm font-bold text-[#4A041C]"
          >
            <option value="todos">Todos os Bolsistas ({bolsistas.length})</option>
            {bolsistas.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </select>
        </div>

        {bolsistas.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-zinc-200 text-center text-sm text-zinc-500">
            Nenhum bolsista cadastrado ainda. Vá na aba <strong>"Alunos, Bolsistas & Profs"</strong>, marque o rótulo <strong>Bolsista</strong> e defina a data de entrada e vigência.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {bolsistas
              .filter((b) => (bolsistaFiltroAdmin === 'todos' ? true : b.id === bolsistaFiltroAdmin))
              .map((b) => {
                const vig = calcularVigenciaBolsa(b.dataEntradaBolsa, b.vigenciaBolsaMeses, b.dataFimBolsa);
                const presB = presencasBolsistas.filter((p) => p.bolsistaId === b.id);
                const qtdPres = presB.filter((p) => p.status === 'presente').length;
                const taxaPres = presB.length > 0 ? Math.round((qtdPres / presB.length) * 100) : null;

                const avalsB = avaliacoesBolsistas.filter((a) => a.bolsistaId === b.id);
                const mediaGeral =
                  avalsB.length > 0
                    ? (avalsB.reduce((acc, item) => acc + Number(item.mediaGeral || 0), 0) / avalsB.length).toFixed(1)
                    : null;

                let insightTexto = 'Aguardando primeiras avaliações e frequências.';
                if (mediaGeral !== null && taxaPres !== null) {
                  if (Number(mediaGeral) >= 4.5 && taxaPres >= 85) {
                    insightTexto = 'Desempenho exemplar: alta assiduidade e excelente avaliação técnica.';
                  } else if (taxaPres < 75) {
                    insightTexto = 'Ponto de atenção: frequência abaixo de 75% nas atividades do estúdio.';
                  } else if (Number(mediaGeral) < 3.5) {
                    insightTexto = 'Ponto de atenção: média de desempenho abaixo de 3,5. Recomenda-se alinhamento.';
                  } else {
                    insightTexto = 'Desempenho regular e consistente nas atividades.';
                  }
                }

                return (
                  <div key={b.id} className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-800 text-[10px] font-bold uppercase">
                            Bolsista Ativo
                          </span>
                          <h4 className="text-lg font-bold text-zinc-900 mt-1">{b.nome}</h4>
                        </div>
                        {mediaGeral && (
                          <span className="px-2.5 py-1 rounded-xl bg-[#4A041C] text-white text-xs font-bold">
                            ★ {mediaGeral}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-zinc-600 flex items-center gap-1">
                            <Clock size={12} className="text-[#D81B60]" />
                            {vig ? vig.textoTempo : 'Vigência não informada'}
                          </span>
                          {vig && <span className="text-zinc-500">{vig.percentualConcluido}%</span>}
                        </div>

                        {vig && (
                          <>
                            <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  vig.expirada
                                    ? 'bg-red-600'
                                    : vig.alertaProximo
                                    ? 'bg-amber-500'
                                    : 'bg-cyan-600'
                                }`}
                                style={{ width: `${vig.percentualConcluido}%` }}
                              />
                            </div>
                            <p className="text-[10px] text-zinc-500">
                              Entrada: {b.dataEntradaBolsa?.split('-').reverse().join('/') || '—'} • Término: <strong>{vig.dataFimBr}</strong>
                            </p>
                          </>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                        <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                          <span className="block text-[10px] font-bold uppercase text-emerald-700">Frequência</span>
                          <strong className="text-sm text-emerald-900">
                            {taxaPres !== null ? `${taxaPres}% (${qtdPres}/${presB.length})` : 'Sem registros'}
                          </strong>
                        </div>
                        <div className="p-2 rounded-lg bg-pink-50 border border-pink-200">
                          <span className="block text-[10px] font-bold uppercase text-[#D81B60]">Avaliações</span>
                          <strong className="text-sm text-[#4A041C]">{avalsB.length} parecer(es)</strong>
                        </div>
                      </div>

                      <div className="mt-3 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-1.5">
                        <TrendingUp size={14} className="text-amber-700 shrink-0 mt-0.5" />
                        <span>{insightTexto}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setBolsistaFiltroAdmin(b.id);
                        setBolsistaAlvoFormId(b.id);
                      }}
                      className="w-full rounded-xl border border-zinc-300 py-2 text-[11px] font-bold uppercase text-zinc-700 hover:bg-[#4A041C] hover:text-white transition"
                    >
                      Filtrar & Avaliar {b.nome.split(' ')[0]}
                    </button>
                  </div>
                );
              })}
          </div>
        )}

        {bolsistas.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-3 h-fit">
              <h4 className="text-base font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-2">
                <CheckSquare size={18} className="text-[#D81B60]" /> Lançar Presença de Bolsista
              </h4>

              <form onSubmit={handleLancarPresencaAdmin} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Bolsista</label>
                  <select
                    value={alvoIdEfetivo}
                    onChange={(e) => setBolsistaAlvoFormId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-semibold"
                  >
                    {bolsistas.map((b) => (
                      <option key={b.id} value={b.id}>{b.nome}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Data</label>
                    <input
                      type="date"
                      required
                      value={dataPresencaAdmin}
                      onChange={(e) => setDataPresencaAdmin(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Status</label>
                    <select
                      value={statusPresencaAdmin}
                      onChange={(e) => setStatusPresencaAdmin(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2 text-xs font-bold"
                    >
                      <option value="presente">✅ Presente</option>
                      <option value="falta">❌ Falta</option>
                      <option value="justificada">⚠️ Justificada</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Atividade</label>
                  <select
                    value={tipoAtivAdmin}
                    onChange={(e) => setTipoAtivAdmin(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                  >
                    <option value="Apoio em Turma">Apoio / Monitoria em Turma</option>
                    <option value="Treino / Ensaio Técnico">Treino / Ensaio Técnico</option>
                    <option value="Baile / Evento do Studio">Baile / Evento do Studio</option>
                    <option value="Recepção / Organização">Recepção / Organização</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Observação (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Ex: Auxiliou na turma de Forró..."
                    value={descPresencaAdmin}
                    onChange={(e) => setDescPresencaAdmin(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#4A041C] py-2.5 text-xs font-bold uppercase text-white hover:bg-[#D81B60]"
                >
                  Registrar Presença
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-3">
              <h4 className="text-base font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-2">
                <Star size={18} className="text-[#D81B60]" /> Registrar Avaliação & Parecer Técnico
              </h4>

              <form onSubmit={handleSalvarParecerAdmin} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Bolsista Avaliado(a)</label>
                  <select
                    value={alvoIdEfetivo}
                    onChange={(e) => setBolsistaAlvoFormId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-semibold"
                  >
                    {bolsistas.map((b) => (
                      <option key={b.id} value={b.id}>{b.nome}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: 'Assiduidade', val: notaAssid, set: setNotaAssid },
                    { label: 'Participação', val: notaPart, set: setNotaPart },
                    { label: 'Pontualidade', val: notaPont, set: setNotaPont },
                    { label: 'Postura', val: notaPost, set: setNotaPost },
                  ].map((c) => (
                    <div key={c.label} className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        {c.label}: <strong className="text-[#D81B60]">{c.val}/5</strong>
                      </span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            type="button"
                            key={n}
                            onClick={() => c.set(n)}
                            className={`flex-1 py-1 rounded text-[11px] font-bold ${
                              c.val >= n ? 'bg-[#D81B60] text-white' : 'bg-white border border-zinc-300 text-zinc-500'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Anotação / Parecer (Assinado automaticamente por {userData?.nome})
                  </label>
                  <textarea
                    rows="3"
                    required
                    placeholder="Escreva observações sobre desempenho, evolução, pontualidade ou postura..."
                    value={parecerAdminTexto}
                    onChange={(e) => setParecerAdminTexto(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-3 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#4A041C] to-[#D81B60] px-5 py-2.5 text-xs font-bold uppercase text-white hover:brightness-110"
                >
                  <Save size={15} /> Salvar Avaliação & Parecer
                </button>
              </form>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-4">
            <h4 className="text-base font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-2">
              <Lock size={16} className="text-[#D81B60]" /> Histórico de Avaliações & Pareceres ({avaliacoesFiltradas.length})
            </h4>

            {avaliacoesFiltradas.length === 0 ? (
              <p className="text-sm text-zinc-400 py-6 text-center">
                Nenhuma avaliação registrada ainda. Use o formulário acima ou autorize um professor na aba de usuários.
              </p>
            ) : (
              <div className="space-y-3">
                {avaliacoesFiltradas.map((av) => (
                  <div key={av.id} className="p-4 rounded-xl border border-zinc-200 bg-zinc-50 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-sm text-zinc-900">{av.bolsistaNome}</span>
                        <span className="block text-[11px] font-semibold text-[#D81B60]">
                          Registrado por: <strong>{av.avaliadorNome}</strong> •{' '}
                          {av.dataAvaliacao ? new Date(av.dataAvaliacao).toLocaleDateString('pt-BR') : ''}
                        </span>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#4A041C] text-white text-xs font-bold">
                        Média: {av.mediaGeral} / 5
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] bg-white p-2.5 rounded-lg border border-zinc-200">
                      <span>Assiduidade: <strong>{av.assiduidade}/5</strong></span>
                      <span>Participação: <strong>{av.participacao}/5</strong></span>
                      <span>Pontualidade: <strong>{av.pontualidade}/5</strong></span>
                      <span>Postura: <strong>{av.postura}/5</strong></span>
                    </div>

                    {av.anotacaoRestritaAdmin && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950">
                        <strong className="uppercase text-[10px] tracking-wider text-amber-800 block mb-0.5">
                          Parecer Assinado ({av.avaliadorNome}):
                        </strong>
                        {av.anotacaoRestritaAdmin}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-4">
            <h4 className="text-base font-bold uppercase font-condensed text-[#4A041C]">
              Lista de Presenças em Atividades ({presencasFiltradas.length})
            </h4>

            {presencasFiltradas.length === 0 ? (
              <p className="text-sm text-zinc-400 py-6 text-center">
                Nenhum registro de presença em atividade ainda.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                {presencasFiltradas.map((pr) => (
                  <div key={pr.id} className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 text-xs space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-zinc-900">{pr.bolsistaNome}</span>
                      <span
                        className={
                          pr.status === 'presente'
                            ? 'text-emerald-700'
                            : pr.status === 'falta'
                            ? 'text-red-600'
                            : 'text-amber-700'
                        }
                      >
                        {pr.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-zinc-700">
                      📅 {pr.data?.split('-').reverse().join('/')} • <strong>{pr.tipoAtividade}</strong>
                    </p>
                    {pr.descricao && <p className="text-zinc-500">{pr.descricao}</p>}
                    <p className="text-[10px] text-zinc-400">Lançado por: {pr.lancadoPorNome}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ABA 2: CURSOS & TURMAS (MÚLTIPLOS PROFS + REGRA 50% STUDIO / 50% DIVIDIDO)
  // =========================================================================
  if (aba === 'cursos') {
    const cursoDetalhe = cursos.find((c) => c.id === cursoAbertoId);
    if (cursoDetalhe) {
      return (
        <CursoDetalhesAdmin
          curso={cursoDetalhe}
          usuarios={usuarios}
          financeiro={financeiro}
          onVoltar={() => setCursoAbertoId(null)}
          recarregarGeral={recarregar}
        />
      );
    }

    const cursosFiltrados = cursos.filter((c) =>
      filtroFrente === 'todas' ? true : (c.frente || 'Dança de Salão') === filtroFrente
    );

    const cursosAtivos = cursosFiltrados.filter((c) => c.ativo !== false);
    const cursosEncerrados = cursosFiltrados.filter((c) => c.ativo === false);

    const estiloPreviewCard =
      cardPosicao === 'contain'
        ? 'w-full h-auto max-h-60 object-contain bg-zinc-950'
        : `w-full h-44 object-cover ${
            cardPosicao === 'top'
              ? 'object-top'
              : cardPosicao === 'bottom'
              ? 'object-bottom'
              : 'object-center'
          }`;

    const renderCardCurso = (c, encerrado = false) => {
      const regra = c.regraDivisao;
      const estaVisivelHome = c.visivelHome !== false;

      return (
        <div
          key={c.id}
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border transition ${
            encerrado
              ? 'border-zinc-200 bg-zinc-100/80 opacity-80 hover:opacity-100'
              : !estaVisivelHome
              ? 'border-amber-300 bg-amber-50/40'
              : 'border-zinc-200 bg-zinc-50 hover:border-[#4A041C]/40'
          }`}
        >
          <div className="flex items-center gap-3.5">
            {c.cardUrl ? (
              <img
                src={c.cardUrl}
                alt={c.titulo}
                className={`w-16 h-16 rounded-xl object-cover shadow-md shrink-0 ${
                  encerrado ? 'grayscale' : ''
                }`}
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-pink-50 border border-pink-200 flex items-center justify-center text-[#D81B60] shrink-0">
                <BookOpen size={20} />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#4A041C] text-white text-[10px] font-bold uppercase">
                  {c.frente || 'Dança de Salão'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    c.tipo === 'fixo' ? 'bg-zinc-800 text-white' : 'bg-[#D81B60] text-white'
                  }`}
                >
                  {c.tipoLabel || c.tipo}
                </span>
                {!estaVisivelHome && !encerrado && (
                  <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-bold uppercase flex items-center gap-1">
                    <EyeOff size={10} /> Oculto na Home
                  </span>
                )}
                {c.atividadeAcumulavel && (
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold uppercase">
                    Acumulável (até {c.tetoDescontoPct || 50}% OFF)
                  </span>
                )}
                <h4 className="font-bold text-zinc-900">{c.titulo}</h4>
              </div>
              <p className="text-xs text-zinc-600 mt-1">
                {c.estilo} • Profs: <strong>{c.professoresNomes}</strong> • {c.dataInfo} (
                {c.horaInicio || '19:00'} às {c.horarioFim || '21:00'}) •{' '}
                <strong>R$ {c.valor}</strong>
              </p>
              {regra && (
                <p className="text-[11px] font-semibold text-zinc-700 mt-0.5">
                  ⚖️ Base R$ {Number(regra.valorBaseReferencia || 0).toFixed(2)} →{' '}
                  <strong>Studio 50%: R$ {Number(regra.valorStudio || 0).toFixed(2)}</strong> •{' '}
                  <strong>
                    Restante 50%: R$ {Number(regra.valorRestante || 0).toFixed(2)}
                  </strong>
                  {regra.modoRestante === 'professores' &&
                  Array.isArray(c.professoresEscalados) &&
                  c.professoresEscalados.length > 0
                    ? ` (R$ ${Number(regra.valorPorProfessor || 0).toFixed(2)} por prof)`
                    : ' (rateio por alunos)'}
                </p>
              )}
              {Array.isArray(c.datasAulas) && c.datasAulas.length > 0 && (
                <p className="text-[11px] font-semibold text-[#D81B60] mt-0.5">
                  📅 Encontros:{' '}
                  {c.datasAulas.map((d) => d.split('-').reverse().join('/')).join(', ')}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => abrirModalEditarCurso(c)}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 transition"
            >
              <Edit3 size={14} />
              Editar
            </button>

            <button
  type="button"
  onClick={() => handleExcluirCursoLista(c)}
  className="text-zinc-400 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition"
  title="Excluir curso (apenas sem alunos matriculados)"
>
  <Trash2 size={16} />
</button>

            <button
              onClick={() => setCursoAbertoId(c.id)}
              className="flex items-center gap-1.5 rounded-lg bg-[#4A041C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2D0210] transition shadow-sm"
            >
              <FolderOpen size={14} />
              Abrir Curso
            </button>

            <button
              onClick={() => copiarLinkInscricao('curso', c.id)}
              className="flex items-center gap-1.5 rounded-lg border border-[#D81B60]/40 bg-pink-50 px-3 py-2 text-xs font-bold text-[#D81B60] hover:bg-pink-100 transition"
            >
              {copiadoId === c.id ? <Check size={14} /> : <Link2 size={14} />}
              {copiadoId === c.id ? 'Copiado!' : 'Link Form'}
            </button>

            {!encerrado && (
              <button
                type="button"
                onClick={() => handleAlternarVisibilidadeHomeCurso(c)}
                title={
                  estaVisivelHome
                    ? 'Ocultar da página inicial (mantém link direto ativo)'
                    : 'Reexibir na página inicial'
                }
                className={`flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-bold uppercase border transition ${
                  estaVisivelHome
                    ? 'bg-white text-zinc-700 border-zinc-300 hover:bg-amber-50 hover:text-amber-900'
                    : 'bg-amber-200 text-amber-950 border-amber-400 hover:bg-amber-300'
                }`}
              >
                {estaVisivelHome ? <EyeOff size={13} /> : <Eye size={13} />}
                {estaVisivelHome ? 'Ocultar Home' : 'Exibir Home'}
              </button>
            )}

            <button
              type="button"
              onClick={() => handleAlternarStatusCurso(c)}
              title={
                c.ativo !== false
                  ? 'Encerrar / Ocultar curso e fechar inscrições'
                  : 'Reativar curso e reabrir inscrições'
              }
              className={`flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-bold uppercase transition ${
                c.ativo !== false
                  ? 'bg-emerald-100 text-emerald-800 hover:bg-red-100 hover:text-red-800'
                  : 'bg-cyan-600 text-white hover:bg-cyan-700'
              }`}
            >
              {c.ativo !== false ? (
                'Ativo'
              ) : (
                <>
                  <RotateCcw size={12} /> Reativar
                </>
              )}
            </button>
          </div>
        </div>
      );
    };

    const estiloPreviewEditCard =
      formEditCurso?.cardPosicao === 'contain'
        ? 'w-full h-auto max-h-56 object-contain bg-zinc-950'
        : `w-full h-44 object-cover ${
            formEditCurso?.cardPosicao === 'top'
              ? 'object-top'
              : formEditCurso?.cardPosicao === 'bottom'
              ? 'object-bottom'
              : 'object-center'
          }`;

    const selecionadosCriar = profs.filter((p) => profsIdsSelecionados.includes(p.id));
    const baseRefCriar =
      valorBaseRepasseCurso !== '' ? Number(valorBaseRepasseCurso) : Number(valorCurso || 0);
    const calcCriar = calcularDistribuicaoTurma({
      valorBase: baseRefCriar,
      qtdProfessores: selecionadosCriar.length,
      modoRestante: modoRateioRestante,
    });

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm h-fit">
            <div className="flex items-center gap-2 mb-4 text-[#4A041C]">
              <BookOpen size={20} />
              <h3 className="text-lg font-bold uppercase font-condensed">Lançar Curso / Turma</h3>
            </div>

            <form onSubmit={handleCriarCurso} className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Frente do Studio</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Dança de Salão', 'Ballet'].map((itemFrente) => (
                    <button
                      type="button"
                      key={itemFrente}
                      onClick={() => {
                        setFrente(itemFrente);
                        setEstilo(itemFrente === 'Ballet' ? 'Ballet Clássico' : 'Forró');
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold uppercase border transition ${
                        frente === itemFrente
                          ? 'bg-[#4A041C] text-white border-[#4A041C]'
                          : 'bg-zinc-50 text-zinc-600 border-zinc-300 hover:bg-zinc-100'
                      }`}
                    >
                      {itemFrente}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Modalidade</label>
                <select
                  value={tipoCurso}
                  onChange={(e) => setTipoCurso(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-semibold text-zinc-900"
                >
                  {MODALIDADES_CURSO.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Nome da Turma / Curso</label>
                <input
                  type="text"
                  required
                  placeholder={frente === 'Ballet' ? 'Ex: Ballet Infantil / Baby Class' : 'Ex: Intensivo de Bolero & Soltinho'}
                  value={tituloCurso}
                  onChange={(e) => setTituloCurso(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Card Oficial do Curso (Arte / Banner)
                </label>
                <label className="flex flex-col items-center justify-center w-full p-3 border-2 border-dashed border-zinc-300 rounded-xl cursor-pointer bg-zinc-50 hover:bg-pink-50/40 hover:border-[#D81B60] transition">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#4A041C]">
                    <ImageIcon size={16} className="text-[#D81B60]" />
                    <span>{cardCursoUrl ? 'Trocar Imagem do Card' : 'Selecionar Arte do Card (JPG/PNG)'}</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => processarImagemCard(e.target.files[0], setCardCursoUrl)}
                  />
                </label>

                {cardCursoUrl && (
                  <div className="mt-2 space-y-2">
                    <div
                      onMouseDown={(e) => iniciarArrasteCard(e, 'criar')}
                      onTouchStart={(e) => iniciarArrasteCard(e, 'criar')}
                      className={`relative rounded-xl overflow-hidden bg-zinc-950 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.35)] select-none ${
                        cardPosicao !== 'contain' ? 'h-44 cursor-grab active:cursor-grabbing' : ''
                      }`}
                    >
                      <img
                        src={cardCursoUrl}
                        alt="Prévia do Card"
                        draggable={false}
                        style={
                          cardPosicao === 'contain'
                            ? undefined
                            : { objectPosition: `${cardPosicaoXY.x}% ${cardPosicaoXY.y}%` }
                        }
                        className={`pointer-events-none ${
                          cardPosicao === 'contain'
                            ? 'w-full h-auto max-h-60 object-contain'
                            : 'w-full h-full object-cover'
                        }`}
                      />
                      {cardPosicao !== 'contain' && (
                        <span className="absolute bottom-2 left-2 bg-black/75 text-white text-[10px] font-bold px-2 py-0.5 rounded-md pointer-events-none">
                          Arraste a imagem ({cardPosicaoXY.x}% · {cardPosicaoXY.y}%)
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setCardCursoUrl('')}
                        className="absolute top-2 right-2 bg-black/75 text-white p-1 rounded-full hover:bg-red-600"
                        title="Remover imagem"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <div className="p-2 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                        Enquadramento do Card:
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { id: 'contain', label: 'Inteiro' },
                          { id: 'cover', label: 'Encaixado' },
                        ].map((pos) => (
                          <button
                            key={pos.id}
                            type="button"
                            onClick={() => setCardPosicao(pos.id)}
                            className={`py-1.5 rounded-lg text-[10px] font-bold uppercase border transition ${
                              cardPosicao === pos.id
                                ? 'bg-[#4A041C] text-white border-[#4A041C]'
                                : 'bg-white text-zinc-600 border-zinc-300 hover:bg-zinc-100'
                            }`}
                          >
                            {pos.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Estilo / Nível</label>
                <input
                  type="text"
                  required
                  value={estilo}
                  onChange={(e) => setEstilo(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Valor Indiv. (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="110.00"
                    value={valorCurso}
                    onChange={(e) => setValorCurso(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Valor Casal (Opcional)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="200.00"
                    value={valorCasalCurso}
                    onChange={(e) => setValorCasalCurso(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-300 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={atividadeAcumulavel}
                    onChange={(e) => setAtividadeAcumulavel(e.target.checked)}
                    className="mt-0.5 accent-emerald-700"
                  />
                  <span className="text-xs text-emerald-950 leading-snug">
                    <strong>Habilitar Atividade Acumulável (Desconto Progressivo)</strong>
                    <span className="block text-[11px] text-emerald-800 mt-0.5">
                      1º curso: integral • 2º: 10% no global • 3º: 15% • 4º: 20% • 5º: 25% • até o teto configurado.
                    </span>
                  </span>
                </label>

                {atividadeAcumulavel && (
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-emerald-200">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-1">
                        Limite de Cursos (n)
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="30"
                        value={limiteCursosAcumulaveis}
                        onChange={(e) => setLimiteCursosAcumulaveis(e.target.value)}
                        className="w-full rounded-lg border border-emerald-300 bg-white p-1.5 text-xs font-bold text-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-1">
                        Desconto Máximo (%)
                      </label>
                      <input
                        type="number"
                        min="10"
                        max="100"
                        value={tetoDescontoPct}
                        onChange={(e) => setTetoDescontoPct(e.target.value)}
                        className="w-full rounded-lg border border-emerald-300 bg-white p-1.5 text-xs font-bold text-zinc-900"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* ESCALA DE MÚLTIPLOS PROFESSORES + 50% STUDIO / 50% DIVIDIDO */}
              <div className="p-3.5 rounded-xl bg-pink-50/60 border border-[#D81B60]/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase text-[#4A041C]">
                    Professores Escalados ({selecionadosCriar.length})
                  </label>
                  <span className="text-[10px] font-bold uppercase text-[#D81B60]">
                    50% Studio • 50% Dividido
                  </span>
                </div>

                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {profs.length === 0 ? (
                    <p className="text-[11px] text-zinc-500">
                      Nenhum professor cadastrado com o rótulo <strong>Professor(a)</strong>.
                    </p>
                  ) : (
                    profs.map((p) => {
                      const marcado = profsIdsSelecionados.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                            marcado
                              ? 'bg-[#4A041C] text-white border-[#4A041C]'
                              : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <input
                              type="checkbox"
                              checked={marcado}
                              onChange={() => toggleProfCriarCurso(p.id)}
                              className="accent-[#D81B60]"
                            />
                            {p.nome}
                          </span>
                          {marcado && selecionadosCriar.length > 0 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/15">
                              {calcCriar.pctPorProfessor}% (R$ {calcCriar.valorPorProfessor.toFixed(2)})
                            </span>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>

                <div className="pt-2 border-t border-[#D81B60]/20 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        Base de Cálculo (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder={valorCurso ? `Padrão: R$ ${valorCurso}` : 'Ex: 1000.00'}
                        value={valorBaseRepasseCurso}
                        onChange={(e) => setValorBaseRepasseCurso(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white p-1.5 text-xs text-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        Dividir 50% Restante Por
                      </label>
                      <select
                        value={modoRateioRestante}
                        onChange={(e) => setModoRateioRestante(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white p-1.5 text-xs font-bold text-zinc-900"
                      >
                        <option value="professores">Qtd. de Profs Escalados</option>
                        <option value="alunos">Qtd. de Alunos da Turma</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white border border-zinc-200 text-[11px] space-y-1">
                    <div className="flex justify-between font-bold text-[#4A041C]">
                      <span>Studio (50%):</span>
                      <span>R$ {calcCriar.valorStudio.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-[#D81B60]">
                      <span>Restante (50%):</span>
                      <span>R$ {calcCriar.valorRestanteTotal.toFixed(2)}</span>
                    </div>
                    {modoRateioRestante === 'professores' ? (
                      <p className="text-[10px] text-zinc-600 pt-0.5">
                        {selecionadosCriar.length > 0
                          ? `${selecionadosCriar.length} prof(s) escalado(s) → R$ ${calcCriar.valorPorProfessor.toFixed(2)} (${calcCriar.pctPorProfessor}%) para cada.`
                          : 'Marque 1 ou mais professores para calcular a parte de cada um.'}
                      </p>
                    ) : (
                      <p className="text-[10px] text-zinc-600 pt-0.5">
                        Rateio proporcional à quantidade de alunos matriculados na turma/curso.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Data / Dias da Semana</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Sábado ou Ter e Qui"
                  value={dataInfo}
                  onChange={(e) => setDataInfo(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Hora de Início</label>
                  <input
                    type="time"
                    required
                    value={horaInicio}
                    onChange={(e) => setHoraInicio(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-sm text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Hora de Fim</label>
                  <input
                    type="time"
                    required
                    value={horarioFim}
                    onChange={(e) => setHorarioFim(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-sm text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Duração Aula</label>
                  <input
                    type="text"
                    value={duracaoAula}
                    onChange={(e) => setDuracaoAula(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-sm text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Duração Total</label>
                  <input
                    type="text"
                    value={duracaoTotal}
                    onChange={(e) => setDuracaoTotal(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-sm text-zinc-900"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-pink-50/70 border border-[#D81B60]/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase text-[#4A041C] flex items-center gap-1.5">
                    <Calendar size={14} className="text-[#D81B60]" />
                    Datas Exatas das Aulas ({datasAulas.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleGerarDatasAutomaticas}
                    className="text-[10px] font-bold uppercase text-[#D81B60] hover:underline"
                  >
                    Auto-preencher por horas
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-0.5">
                      1ª Data (Início)
                    </label>
                    <input
                      type="date"
                      value={dataInicioCurso}
                      onChange={(e) => setDataInicioCurso(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white p-1.5 text-xs text-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-0.5">
                      Adicionar Data Avulsa
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="date"
                        value={novaDataAula}
                        onChange={(e) => setNovaDataAula(e.target.value)}
                        className="flex-1 rounded-lg border border-zinc-300 bg-white p-1.5 text-xs text-zinc-900"
                      />
                      <button
                        type="button"
                        onClick={adicionarDataAulaManual}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#4A041C] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#D81B60]"
                      >
                        <Plus size={13} /> Marcar
                      </button>
                    </div>
                  </div>
                </div>

                {resumoAutoCriarCurso && (
                  <p className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                    ✓ {resumoAutoCriarCurso}
                  </p>
                )}

                {datasAulas.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {datasAulas.map((dt) => (
                      <span
                        key={dt}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#D81B60]/40 text-[11px] font-bold text-[#4A041C]"
                      >
                        {dt.split('-').reverse().join('/')}
                        <button
                          type="button"
                          onClick={() => removerDataAula(dt)}
                          className="text-zinc-400 hover:text-red-600"
                          title="Remover data"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500">
                    Selecione no calendário acima todos os dias em que haverá aula para liberar a chamada nos dias corretos.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Ementa / Resumo do Curso</label>
                <textarea
                  rows="2"
                  placeholder="Objetivos e conteúdo..."
                  value={ementaInicial}
                  onChange={(e) => setEmentaInicial(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2 text-sm text-zinc-900"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#4A041C] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#2D0210] transition"
              >
                Publicar Curso & Gerar Link
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-lg font-bold uppercase font-condensed text-zinc-900">
                Turmas Ativas ({cursosAtivos.length})
              </h3>

              <div className="flex gap-1.5">
                {['todas', 'Dança de Salão', 'Ballet'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFiltroFrente(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase ${
                      filtroFrente === f ? 'bg-[#D81B60] text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                    }`}
                  >
                    {f === 'todas' ? 'Todas as Frentes' : f}
                  </button>
                ))}
              </div>
            </div>

            {cursosAtivos.length === 0 ? (
              <p className="text-sm text-zinc-400 py-6 text-center">
                Nenhuma turma ativa nesta frente.
              </p>
            ) : (
              <div className="space-y-3">
                {cursosAtivos.map((c) => renderCardCurso(c, false))}
              </div>
            )}

            {cursosEncerrados.length > 0 && (
              <div className="pt-5 border-t border-zinc-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold uppercase font-condensed text-zinc-500 tracking-wider">
                    Finalizados / Ocultos ({cursosEncerrados.length})
                  </h4>
                </div>
                <div className="space-y-3">
                  {cursosEncerrados.map((c) => renderCardCurso(c, true))}
                </div>
              </div>
            )}
          </div>
        </div>

        {cursoEditando && formEditCurso && (
          <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto">
            <form
              onSubmit={handleSalvarEdicaoCompletaCurso}
              className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-xs my-auto"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 pb-3 sticky top-0 bg-white z-10">
                <div>
                  <span className="text-[10px] font-bold uppercase text-amber-700 block">
                    Edição Completa de Curso / Turma
                  </span>
                  <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C]">
                    {cursoEditando.titulo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={fecharModalEditarCurso}
                  className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Nome do Curso / Turma *
                  </label>
                  <input
                    type="text"
                    required
                    value={formEditCurso.titulo}
                    onChange={(e) => setFormEditCurso({ ...formEditCurso, titulo: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Frente do Studio
                  </label>
                  <select
                    value={formEditCurso.frente}
                    onChange={(e) => setFormEditCurso({ ...formEditCurso, frente: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 font-bold bg-white"
                  >
                    <option value="Dança de Salão">Dança de Salão</option>
                    <option value="Ballet">Ballet</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Modalidade
                  </label>
                  <select
                    value={formEditCurso.tipo}
                    onChange={(e) => setFormEditCurso({ ...formEditCurso, tipo: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 font-bold bg-white"
                  >
                    {MODALIDADES_CURSO.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Estilo / Nível
                  </label>
                  <input
                    type="text"
                    required
                    value={formEditCurso.estilo}
                    onChange={(e) => setFormEditCurso({ ...formEditCurso, estilo: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Valor Individual (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formEditCurso.valor}
                    onChange={(e) => setFormEditCurso({ ...formEditCurso, valor: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Valor Casal (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formEditCurso.valorCasal}
                    onChange={(e) => setFormEditCurso({ ...formEditCurso, valorCasal: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                <label className="block text-[10px] font-bold uppercase text-zinc-600">
                  Foto / Arte do Card (Adicionar ou Trocar)
                </label>
                <label className="flex flex-col items-center justify-center w-full p-2.5 border-2 border-dashed border-zinc-300 rounded-xl cursor-pointer bg-white hover:border-[#D81B60]">
                  <div className="flex items-center gap-2 font-bold text-[#4A041C]">
                    <ImageIcon size={15} className="text-[#D81B60]" />
                    <span>{formEditCurso.cardUrl ? 'Trocar Imagem do Card' : 'Enviar Foto / Arte do Card'}</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      processarImagemCard(e.target.files?.[0], (url) =>
                        setFormEditCurso((prev) => ({ ...prev, cardUrl: url }))
                      )
                    }
                  />
                </label>

                {formEditCurso.cardUrl && (
                  <div className="space-y-2 pt-1">
                    <div
                      onMouseDown={(e) => iniciarArrasteCard(e, 'editar')}
                      onTouchStart={(e) => iniciarArrasteCard(e, 'editar')}
                      className={`relative rounded-xl overflow-hidden bg-zinc-950 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.35)] select-none ${
                        formEditCurso.cardPosicao !== 'contain'
                          ? 'h-44 cursor-grab active:cursor-grabbing'
                          : ''
                      }`}
                    >
                      <img
                        src={formEditCurso.cardUrl}
                        alt="Prévia do Card"
                        draggable={false}
                        style={
                          formEditCurso.cardPosicao === 'contain'
                            ? undefined
                            : {
                                objectPosition: `${formEditCurso.cardPosicaoXY?.x ?? 50}% ${
                                  formEditCurso.cardPosicaoXY?.y ?? 50
                                }%`,
                              }
                        }
                        className={`pointer-events-none ${
                          formEditCurso.cardPosicao === 'contain'
                            ? 'w-full h-auto max-h-56 object-contain'
                            : 'w-full h-full object-cover'
                        }`}
                      />
                      {formEditCurso.cardPosicao !== 'contain' && (
                        <span className="absolute bottom-2 left-2 bg-black/75 text-white text-[10px] font-bold px-2 py-0.5 rounded-md pointer-events-none">
                          Arraste a imagem ({formEditCurso.cardPosicaoXY?.x ?? 50}% ·{' '}
                          {formEditCurso.cardPosicaoXY?.y ?? 50}%)
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setFormEditCurso({ ...formEditCurso, cardUrl: '' })}
                        className="absolute top-2 right-2 bg-black/75 text-white p-1 rounded-full hover:bg-red-600"
                        title="Remover foto"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'contain', label: 'Inteiro' },
                        { id: 'cover', label: 'Encaixado' },
                      ].map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() =>
                            setFormEditCurso({ ...formEditCurso, cardPosicao: pos.id })
                          }
                          className={`py-1.5 rounded-lg text-[10px] font-bold uppercase border ${
                            formEditCurso.cardPosicao === pos.id
                              ? 'bg-[#4A041C] text-white border-[#4A041C]'
                              : 'bg-white text-zinc-600 border-zinc-300'
                          }`}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {(() => {
                const profsSelEdit = profs.filter((p) => profsIdsEditCurso.includes(p.id));
                const baseEdit =
                  valorBaseRepasseEditCurso !== ''
                    ? Number(valorBaseRepasseEditCurso)
                    : Number(formEditCurso.valor || 0);
                const calcEdit = calcularDistribuicaoTurma({
                  valorBase: baseEdit,
                  qtdProfessores: profsSelEdit.length,
                  modoRestante: modoRateioRestanteEditCurso,
                });

                return (
                  <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="font-bold uppercase text-[#4A041C]">
                        Professores Escalados ({profsSelEdit.length}) & Divisão 50% / 50%
                      </p>
                      <span className="text-[10px] font-bold uppercase text-[#D81B60]">
                        Studio 50% • Restante 50%
                      </span>
                    </div>

                    <div className="max-h-32 overflow-y-auto space-y-1.5">
                      {profs.map((p) => {
                        const marcado = profsIdsEditCurso.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className={`flex items-center justify-between gap-2 p-2 rounded-lg border cursor-pointer ${
                              marcado
                                ? 'bg-[#4A041C] text-white border-[#4A041C]'
                                : 'bg-white text-zinc-800 border-zinc-200'
                            }`}
                          >
                            <span className="flex items-center gap-2 font-semibold">
                              <input
                                type="checkbox"
                                checked={marcado}
                                onChange={() => toggleProfEditCurso(p.id)}
                                className="accent-[#D81B60]"
                              />
                              {p.nome}
                            </span>
                            {marcado && profsSelEdit.length > 0 && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/15">
                                {calcEdit.pctPorProfessor}% (R$ {calcEdit.valorPorProfessor.toFixed(2)})
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                          Base de Cálculo (R$)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={valorBaseRepasseEditCurso}
                          onChange={(e) => setValorBaseRepasseEditCurso(e.target.value)}
                          placeholder={String(formEditCurso.valor || '0')}
                          className="w-full rounded-lg border border-zinc-300 bg-white p-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                          Rateio dos 50%
                        </label>
                        <select
                          value={modoRateioRestanteEditCurso}
                          onChange={(e) => setModoRateioRestanteEditCurso(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 bg-white p-1.5 font-bold"
                        >
                          <option value="professores">Profs Escalados</option>
                          <option value="alunos">Alunos da Turma</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                          Texto Exibido
                        </label>
                        <input
                          type="text"
                          value={formEditCurso.professoresNomes}
                          onChange={(e) =>
                            setFormEditCurso({ ...formEditCurso, professoresNomes: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white p-1.5"
                        />
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-white border border-zinc-200 text-[11px] flex flex-wrap justify-between gap-2">
                      <span>
                        Studio (50%): <strong>R$ {calcEdit.valorStudio.toFixed(2)}</strong>
                      </span>
                      <span>
                        Restante (50%): <strong>R$ {calcEdit.valorRestanteTotal.toFixed(2)}</strong>
                      </span>
                      <span>
                        Por prof: <strong>R$ {calcEdit.valorPorProfessor.toFixed(2)}</strong>
                      </span>
                    </div>

                    {listaBolsistasSistema.length > 0 && (
                      <div className="pt-1">
                        <span className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                          Bolsistas da Turma
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {listaBolsistasSistema.map((b) => {
                            const marcado = (formEditCurso.bolsistasIds || []).includes(b.id);
                            return (
                              <button
                                type="button"
                                key={b.id}
                                onClick={() => toggleBolsistaEditCurso(b.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                  marcado
                                    ? 'bg-[#4A041C] text-white border-[#4A041C]'
                                    : 'bg-white text-zinc-700 border-zinc-300'
                                }`}
                              >
                                {b.nome}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="p-3.5 rounded-xl bg-pink-50/60 border border-[#D81B60]/30 space-y-3">
                <p className="font-bold uppercase text-[#4A041C]">
                  Dias, Horários e Datas das Aulas
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      Data / Dias da Semana
                    </label>
                    <input
                      type="text"
                      value={formEditCurso.dataInfo}
                      onChange={(e) => setFormEditCurso({ ...formEditCurso, dataInfo: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        Duração Aula
                      </label>
                      <input
                        type="text"
                        value={formEditCurso.duracaoAula}
                        onChange={(e) =>
                          setFormEditCurso({ ...formEditCurso, duracaoAula: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        Duração Total
                      </label>
                      <input
                        type="text"
                        value={formEditCurso.duracaoTotal}
                        onChange={(e) =>
                          setFormEditCurso({ ...formEditCurso, duracaoTotal: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      Hora de Início
                    </label>
                    <input
                      type="time"
                      value={formEditCurso.horaInicio}
                      onChange={(e) => setFormEditCurso({ ...formEditCurso, horaInicio: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      Hora de Fim
                    </label>
                    <input
                      type="time"
                      value={formEditCurso.horarioFim}
                      onChange={(e) => setFormEditCurso({ ...formEditCurso, horarioFim: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#D81B60]/20 space-y-2">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <span className="block text-[10px] font-bold uppercase text-[#4A041C]">
                      Gerenciar Datas de Aula (1ª data + horas ou data avulsa)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="date"
                        value={dataInicioEditCurso}
                        onChange={(e) => setDataInicioEditCurso(e.target.value)}
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[11px]"
                        title="1ª Data para cálculo por horas"
                      />
                      <button
                        type="button"
                        onClick={handleGerarDatasEdicaoPorHoras}
                        className="rounded-lg bg-[#D81B60] text-white font-bold px-2.5 py-1 text-[10px] uppercase hover:bg-[#AD1457]"
                      >
                        Calcular por Horas
                      </button>
                    </div>
                  </div>

                  {resumoAutoEditCurso && (
                    <p className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1">
                      ✓ {resumoAutoEditCurso}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                    <input
                      type="date"
                      value={novaDataEditCurso}
                      onChange={(e) => setNovaDataEditCurso(e.target.value)}
                      className="sm:col-span-4 rounded-lg border border-zinc-300 bg-white p-2"
                    />
                    <select
                      value={statusNovaDataEdit}
                      onChange={(e) => setStatusNovaDataEdit(e.target.value)}
                      className="sm:col-span-3 rounded-lg border border-zinc-300 bg-white p-2 font-bold"
                    >
                      <option value="agendada">Agendada</option>
                      <option value="reposicao">Reposição / Nova</option>
                      <option value="cancelada">Cancelada</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Motivo / obs. (opcional)"
                      value={obsNovaDataEdit}
                      onChange={(e) => setObsNovaDataEdit(e.target.value)}
                      className="sm:col-span-3 rounded-lg border border-zinc-300 bg-white p-2"
                    />
                    <button
                      type="button"
                      onClick={adicionarDataEditCurso}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-[#4A041C] text-white font-bold px-2 py-2 hover:bg-[#D81B60]"
                    >
                      <Plus size={13} /> Add
                    </button>
                  </div>

                  {(formEditCurso.datasDetalhadas || []).length > 0 && (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                      {formEditCurso.datasDetalhadas.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 bg-white border border-zinc-200 rounded-xl px-3 py-1.5"
                        >
                          <div className="flex items-center gap-2">
                            <strong className="text-zinc-900">
                              {item.data?.split('-').reverse().join('/')}
                            </strong>
                            {item.nota && <span className="text-zinc-500">— {item.nota}</span>}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <select
                              value={item.status || 'agendada'}
                              onChange={(e) =>
                                atualizarStatusDataEditCurso(item.id, e.target.value)
                              }
                              className="rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1 text-[10px] font-bold"
                            >
                              <option value="agendada">Agendada</option>
                              <option value="reposicao">Reposição / Nova</option>
                              <option value="cancelada">Cancelada</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => removerDataEditCurso(item.id)}
                              className="p-1 text-zinc-400 hover:text-red-600"
                              title="Remover data"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                  Ementa / Resumo
                </label>
                <textarea
                  rows="2"
                  value={formEditCurso.ementa}
                  onChange={(e) => setFormEditCurso({ ...formEditCurso, ementa: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 p-2.5"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                <label className="inline-flex items-center gap-2 font-bold text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formEditCurso.ativo}
                    onChange={(e) => setFormEditCurso({ ...formEditCurso, ativo: e.target.checked })}
                    className="rounded border-zinc-300 text-[#D81B60]"
                  />
                  Curso / Turma Ativo
                </label>

                <label className="inline-flex items-center gap-2 font-bold text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formEditCurso.visivelHome}
                    onChange={(e) =>
                      setFormEditCurso({ ...formEditCurso, visivelHome: e.target.checked })
                    }
                    className="rounded border-zinc-300 text-[#D81B60]"
                  />
                  Visível na Página Inicial
                </label>

                <label className="inline-flex items-center gap-2 font-bold text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formEditCurso.inscricaoAberta}
                    onChange={(e) =>
                      setFormEditCurso({ ...formEditCurso, inscricaoAberta: e.target.checked })
                    }
                    className="rounded border-zinc-300 text-[#D81B60]"
                  />
                  Inscrições Abertas
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 sticky bottom-0 bg-white">
                <button
                  type="button"
                  onClick={fecharModalEditarCurso}
                  className="rounded-xl border border-zinc-300 px-4 py-2.5 font-bold uppercase text-zinc-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoEditCurso}
                  className="rounded-xl bg-[#D81B60] hover:bg-[#AD1457] px-5 py-2.5 font-bold uppercase text-white disabled:opacity-50"
                >
                  {salvandoEditCurso ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // ABA 3: EVENTOS, BILHETERIA MERCADO PAGO & ESCALA DE BOLSISTAS
  // =========================================================================
  const coordsDetectadas = extrairCoordsGoogleMaps(linkMapsEvento);
  const eventosAtivos = eventos.filter((ev) => ev.ativo !== false && ev.visivelHome !== false);
  const eventosOcultos = eventos.filter((ev) => ev.ativo === false || ev.visivelHome === false);

  const renderCardEventoAdmin = (ev, oculto = false) => {
    const sessoes =
      Array.isArray(ev.sessoes) && ev.sessoes.length > 0
        ? ev.sessoes
        : [
            {
              id: 'sessao_1',
              data: ev.data,
              horaInicio: ev.horaInicio,
              horaFim: ev.horaFim,
              capacidadeTotal: ev.capacidadeGeral || 100,
            },
          ];

    const vendasEvento = (financeiro || []).filter(
      (f) => f.eventoId === ev.id || f.referenciaId === ev.id
    );

    const modVendaEv = ev.modalidadeVenda || 'individuais';
    const temIndivEv =
      !ev.apenasEquipeBolsistas &&
      (modVendaEv === 'individuais' || modVendaEv === 'misto');
    const temMesasEv =
      !ev.apenasEquipeBolsistas &&
      (modVendaEv === 'mesas' || modVendaEv === 'misto');

    const totalCap = sessoes.reduce(
      (acc, s) => acc + Number(s.capacidadeTotal || 0),
      0
    );
    const totalCapMesas = sessoes.reduce(
      (acc, s) => acc + Number(s.capacidadeMesas || 0),
      0
    );
    const vendasAtivasEv = vendasEvento.filter(
      (v) => v.status !== 'cancelado' && v.status !== 'estornado'
    );
    const totalInteiras = vendasAtivasEv.reduce(
      (acc, v) =>
        acc +
        Number(
          v.qtdInteira ??
            (v.qtdMesas > 0 && !v.qtdInteira && !v.qtdMeia
              ? 0
              : v.tipoIngresso === 'meia'
              ? 0
              : 1)
        ),
      0
    );
    const totalMeias = vendasAtivasEv.reduce(
      (acc, v) => acc + Number(v.qtdMeia ?? (v.tipoIngresso === 'meia' ? 1 : 0)),
      0
    );
    const totalVendidos = totalInteiras + totalMeias;
    const totalRestantes = Math.max(0, totalCap - totalVendidos);

    const totalMesasVendidas = vendasAtivasEv.reduce(
      (acc, v) =>
        acc +
        Number(
          v.qtdMesas ?? (Array.isArray(v.numerosMesas) ? v.numerosMesas.length : 0)
        ),
      0
    );
    const totalMesasRestantes = Math.max(0, totalCapMesas - totalMesasVendidas);

    const bilheteriaAberta = eventoBilheteriaAbertoId === ev.id;
    const chamadaAberta = eventoChamadaAbertoId === ev.id;
    const mapaAberto = eventoMapaAbertoId === ev.id;
    const fotosMapaAtuais = Array.isArray(ev.fotosMapaMesas) ? ev.fotosMapaMesas : [];

    const bolsistasEscalados = listaBolsistasSistema.filter((b) =>
      Array.isArray(ev.bolsistasIds) ? ev.bolsistasIds.includes(b.id) : false
    );

    return (
      <div
        key={ev.id}
        className={`p-4 rounded-xl border space-y-3 transition ${
          oculto
            ? 'border-zinc-200 bg-zinc-100/80 opacity-80 hover:opacity-100'
            : 'border-zinc-200 bg-zinc-50'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            {ev.cardUrl && (
              <img
                src={ev.cardUrl}
                alt={ev.titulo}
                className={`w-16 h-16 rounded-xl object-cover shadow-md shrink-0 ${
                  oculto ? 'grayscale' : ''
                }`}
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-bold text-zinc-900 flex items-center gap-1.5">
                  <Calendar size={16} className="text-[#D81B60]" /> {ev.titulo}
                </h4>
                {oculto ? (
                  <span className="px-2 py-0.5 rounded bg-zinc-700 text-white text-[10px] font-bold uppercase flex items-center gap-1">
                    <EyeOff size={10} /> Oculto / Encerrado
                  </span>
                ) : ev.apenasEquipeBolsistas ? (
                  <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-bold uppercase">
                    Equipe / Bolsistas
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold uppercase">
                    Bilheteria Ativa ({sessoes.length} dia(s))
                  </span>
                )}
              </div>

              <p className="text-xs text-zinc-600 mt-1">
                📍 <strong>{ev.local}</strong>
                {temIndivEv &&
                  ` • Inteira: R$ ${ev.valorInteira ?? ev.valorIngresso}${
                    ev.habilitarMeia !== false && Number(ev.valorMeia ?? 0) > 0
                      ? ` | Meia: R$ ${ev.valorMeia}`
                      : ' | Sem Meia'
                  }${
                    ev.permiteCasal && Number(ev.valorCasal || 0) > 0
                      ? ` | Casal: R$ ${Number(ev.valorCasal).toFixed(2)}`
                      : ''
                  }`}
                {temMesasEv &&
                  ` • Mesa (${ev.lugaresPorMesa || 4} lug.): R$ ${Number(
                    ev.valorMesa || 0
                  ).toFixed(2)}`}
              </p>

              {!ev.apenasEquipeBolsistas && (
                <div className="flex flex-wrap gap-2 mt-1.5 text-[11px] font-bold">
                  {temIndivEv && (
                    <>
                      <span className="px-2 py-0.5 rounded bg-white border border-zinc-300 text-zinc-800">
                        🎟️ Indiv.: {totalVendidos}/{totalCap} ({totalInteiras} Int. • {totalMeias} Meia)
                      </span>
                      <span className="px-2 py-0.5 rounded bg-cyan-50 border border-cyan-300 text-cyan-900">
                        Disp. Indiv.: {totalRestantes}
                      </span>
                    </>
                  )}
                  {temMesasEv && (
                    <>
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-950">
                        🪑 Mesas: {totalMesasVendidas}/{totalCapMesas}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-900">
                        Disp. Mesas: {totalMesasRestantes}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => abrirModalEditarEvento(ev)}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 transition"
            >
              <Edit3 size={14} />
              Editar
            </button>

            <button
              type="button"
              onClick={() => handleAlternarStatusEvento(ev)}
              title={
                oculto
                  ? 'Reativar evento na página inicial e reabrir bilheteria'
                  : 'Ocultar evento da página inicial e encerrar bilheteria'
              }
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                oculto
                  ? 'bg-cyan-600 text-white hover:bg-cyan-700'
                  : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-amber-50 hover:text-amber-900'
              }`}
            >
              {oculto ? (
                <>
                  <RotateCcw size={14} /> Reativar Evento
                </>
              ) : (
                <>
                  <EyeOff size={14} /> Ocultar
                </>
              )}
            </button>

            {!ev.apenasEquipeBolsistas && (
              <button
                type="button"
                onClick={() =>
                  setEventoBilheteriaAbertoId(bilheteriaAberta ? null : ev.id)
                }
                className="flex items-center gap-1.5 rounded-lg bg-[#D81B60] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#AD1457]"
              >
                {bilheteriaAberta ? 'Ocultar Bilheteria' : 'Relatório Bilheteria'}
              </button>
            )}

            {temMesasEv && (
              <button
                type="button"
                onClick={() => setEventoMapaAbertoId(mapaAberto ? null : ev.id)}
                className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
              >
                <ImageIcon size={14} />
                {mapaAberto ? 'Fechar Mapa' : `Mapa Mesas (${fotosMapaAtuais.length})`}
              </button>
            )}

            <button
              type="button"
              onClick={() => setEventoChamadaAbertoId(chamadaAberta ? null : ev.id)}
              className="flex items-center gap-1.5 rounded-lg bg-[#4A041C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2D0210]"
            >
              <CheckSquare size={14} />
              {chamadaAberta ? 'Fechar Lista' : `Bolsistas (${bolsistasEscalados.length})`}
            </button>

            {!ev.apenasEquipeBolsistas && !oculto && (
              <button
                onClick={() => copiarLinkInscricao('evento', ev.id)}
                className="flex items-center gap-1.5 rounded-lg border border-[#D81B60]/40 bg-pink-50 px-3 py-1.5 text-xs font-bold text-[#D81B60] hover:bg-pink-100"
              >
                {copiadoId === ev.id ? <Check size={14} /> : <Link2 size={14} />}
                {copiadoId === ev.id ? 'Copiado!' : 'Link Compra'}
              </button>
            )}

            <button
              onClick={async () => {
                if (!window.confirm(`Deseja excluir permanentemente o evento "${ev.titulo}"?`)) return;
                await deleteDoc(doc(db, 'eventos', ev.id));
                recarregar();
              }}
              className="text-zinc-400 hover:text-red-600 p-2"
              title="Excluir evento"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        {bilheteriaAberta && (
          <div className="p-4 rounded-xl bg-white border border-zinc-200 space-y-3">
            <h5 className="text-xs font-bold uppercase text-[#4A041C]">
              Resumo de Ingressos por Dia / Sessão
            </h5>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sessoes.map((s, idx) => {
                const vendasDia = vendasAtivasEv.filter(
                  (v) => v.sessaoId === s.id || v.dataSessao === s.data
                );
                const intDia = vendasDia.reduce(
                  (acc, v) =>
                    acc +
                    Number(
                      v.qtdInteira ??
                        (v.qtdMesas > 0 && !v.qtdInteira && !v.qtdMeia
                          ? 0
                          : v.tipoIngresso === 'meia'
                          ? 0
                          : 1)
                    ),
                  0
                );
                const meiaDia = vendasDia.reduce(
                  (acc, v) => acc + Number(v.qtdMeia ?? (v.tipoIngresso === 'meia' ? 1 : 0)),
                  0
                );
                const vendidosDia = intDia + meiaDia;
                const capDia = Number(s.capacidadeTotal || 0);
                const restDia = Math.max(0, capDia - vendidosDia);

                const mesasDia = vendasDia.reduce(
                  (acc, v) =>
                    acc +
                    Number(
                      v.qtdMesas ??
                        (Array.isArray(v.numerosMesas) ? v.numerosMesas.length : 0)
                    ),
                  0
                );
                const capMesasDia = Number(s.capacidadeMesas || 0);
                const restMesasDia = Math.max(0, capMesasDia - mesasDia);

                const receitaDia = vendasDia.reduce(
                  (acc, v) => acc + Number(v.valor || 0),
                  0
                );

                return (
                  <div
                    key={s.id || idx}
                    className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs space-y-2"
                  >
                    <div className="flex justify-between font-bold text-[#4A041C]">
                      <span>
                        Dia {idx + 1}: {s.data?.split('-').reverse().join('/')} ({s.horaInicio} às {s.horaFim})
                      </span>
                      <span>R$ {receitaDia.toFixed(2)}</span>
                    </div>
                    {temIndivEv && (
                      <div className="grid grid-cols-3 gap-1 text-center pt-1">
                        <div className="p-1.5 rounded bg-white border border-zinc-200">
                          <span className="block text-[10px] text-zinc-500">Inteiras</span>
                          <strong>{intDia}</strong>
                        </div>
                        <div className="p-1.5 rounded bg-white border border-zinc-200">
                          <span className="block text-[10px] text-zinc-500">Meias</span>
                          <strong>{meiaDia}</strong>
                        </div>
                        <div className="p-1.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                          <span className="block text-[10px]">Disp. Indiv.</span>
                          <strong>{restDia} / {capDia}</strong>
                        </div>
                      </div>
                    )}
                    {temMesasEv && (
                      <div className="grid grid-cols-2 gap-1 text-center pt-1">
                        <div className="p-1.5 rounded bg-amber-50 border border-amber-200 text-amber-950">
                          <span className="block text-[10px]">Mesas Vendidas</span>
                          <strong>{mesasDia}</strong>
                        </div>
                        <div className="p-1.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                          <span className="block text-[10px]">Mesas Disp.</span>
                          <strong>{restMesasDia} / {capMesasDia}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-zinc-200">
              <p className="text-[11px] font-bold uppercase text-zinc-600 mb-2">
                Lista de Compradores ({vendasEvento.length})
              </p>
              {vendasEvento.length === 0 ? (
                <p className="text-xs text-zinc-400">Nenhum ingresso vendido ainda.</p>
              ) : (
                <div className="max-h-48 overflow-y-auto divide-y divide-zinc-100 text-xs">
                  {vendasEvento.map((v) => (
                    <div key={v.id} className="py-2 flex items-center justify-between">
                      <div>
                        <strong className="text-zinc-900">{v.alunoNomeAvulso || v.alunoNome || v.compradorNome}</strong>
                        <span className="block text-[11px] text-zinc-500">
                          Sessão: {v.dataSessao?.split('-').reverse().join('/') || 'Única'}
                          {Number(v.qtdInteira || 0) > 0 || Number(v.qtdMeia || 0) > 0
                            ? ` • ${v.qtdInteira ?? 0} Inteira(s), ${v.qtdMeia ?? 0} Meia(s)`
                            : ''}
                          {Array.isArray(v.numerosMesas) && v.numerosMesas.length > 0
                            ? ` • Mesa(s) nº ${v.numerosMesas
                                .map((n) => String(n).padStart(2, '0'))
                                .join(', ')}`
                            : Number(v.qtdMesas || 0) > 0
                            ? ` • ${v.qtdMesas} Mesa(s)`
                            : ''}
                        </span>
                      </div>
                      <div className="text-right">
                        <strong className="text-zinc-900 block">
                          R$ {Number(v.valor || 0).toFixed(2)}
                        </strong>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            v.status === 'pago'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {v.status === 'pago' ? 'Pago' : 'Aguardando Conf.'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {mapaAberto && temMesasEv && (
          <div className="p-4 rounded-xl bg-white border border-amber-300 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h5 className="text-xs font-bold uppercase text-amber-950">
                  Fotos do Mapa de Mesas ({fotosMapaAtuais.length})
                </h5>
                <p className="text-[11px] text-zinc-500">
                  Adicione ou remova fotos do layout das mesas para os compradores visualizarem.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-2 text-xs font-bold text-white cursor-pointer transition shrink-0">
                <ImageIcon size={14} /> + Adicionar Foto do Mapa
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleAdicionarFotoMapaEventoExistente(ev, e.target.files[0])
                  }
                />
              </label>
            </div>

            {fotosMapaAtuais.length === 0 ? (
              <p className="text-xs text-zinc-400">
                Nenhuma foto do mapa cadastrada ainda. Os clientes já podem escolher os números das mesas mesmo sem foto.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {fotosMapaAtuais.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-xl overflow-hidden shadow-md bg-zinc-950"
                  >
                    <img
                      src={url}
                      alt={`Mapa Mesa ${idx + 1}`}
                      className="w-full h-28 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoverFotoMapaEventoExistente(ev, idx)}
                      className="absolute top-1.5 right-1.5 bg-black/75 hover:bg-red-600 text-white p-1 rounded-full transition"
                      title="Remover foto"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {chamadaAberta && (
          <div className="p-3.5 rounded-xl bg-white border border-zinc-200 space-y-2">
            <p className="text-xs font-bold uppercase text-[#4A041C]">
              Chamada dos Bolsistas ({ev.local})
            </p>
            {bolsistasEscalados.length === 0 ? (
              <p className="text-xs text-zinc-500">Nenhum bolsista escalado.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {bolsistasEscalados.map((b) => {
                  const dataIsoEv = ev.data?.includes('/')
                    ? ev.data.split('/').reverse().join('-')
                    : ev.data || '';
                  const chaveAtiv = `${dataIsoEv}_evento_${ev.id}`;
                  const reg = presencasBolsistas.find(
                    (p) => p.atividadeChave === chaveAtiv && p.bolsistaId === b.id
                  );
                  return (
                    <div
                      key={b.id}
                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <strong className="text-zinc-900">{b.nome}</strong>
                      <div className="flex gap-1.5">
                        {[
                          { id: 'presente', label: '✅ Presente', cor: 'bg-emerald-600 text-white' },
                          { id: 'falta', label: '❌ Falta', cor: 'bg-red-600 text-white' },
                          { id: 'justificada', label: '⚠️ Justificada', cor: 'bg-amber-500 text-white' },
                        ].map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleMarcarPresencaEventoAdmin(ev, b, st.id)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition ${
                              reg?.status === st.id
                                ? st.cor
                                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm h-fit">
          <div className="flex items-center gap-2 mb-4 text-[#D81B60]">
            <Sparkles size={20} />
            <h3 className="text-lg font-bold uppercase font-condensed">Novo Evento / Espetáculo</h3>
          </div>

          <form onSubmit={handleCriarEvento} className="space-y-3">
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Nome do Baile / Mostra / Espetáculo
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Espetáculo de Fim de Ano"
                value={tituloEvento}
                onChange={(e) => setTituloEvento(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={apenasEquipeBolsistas}
                onChange={(e) => setApenasEquipeBolsistas(e.target.checked)}
                className="mt-0.5 accent-[#4A041C]"
              />
              <span className="text-xs text-amber-950 leading-snug">
                <strong>Evento Interno / Sem venda de ingressos</strong>
                <span className="block text-[11px] text-amber-800">
                  Cria o evento apenas para escala GPS e chamada da equipe de bolsistas.
                </span>
              </span>
            </label>

            {!apenasEquipeBolsistas && (
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                <label className="block text-xs font-bold uppercase text-zinc-700">
                  Formato de Venda / Bilheteria
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'individuais', label: 'Só Individuais' },
                    { id: 'mesas', label: 'Só Mesas' },
                    { id: 'misto', label: 'Mesas + Indiv.' },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setModalidadeVendaEvento(op.id)}
                      className={`py-2 px-2 rounded-lg text-[11px] font-bold uppercase border transition ${
                        modalidadeVendaEvento === op.id
                          ? 'bg-[#4A041C] text-white border-[#4A041C]'
                          : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100'
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-pink-50/60 border border-[#D81B60]/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase text-[#4A041C]">
                  Dias / Sessões & Lotação ({sessoesEvento.length})
                </label>
                <button
                  type="button"
                  onClick={adicionarSessaoEvento}
                  className="text-[11px] font-bold text-[#D81B60] hover:underline"
                >
                  + Adicionar Outro Dia
                </button>
              </div>

              {sessoesEvento.map((sessao, idx) => {
                const mostraIndiv =
                  apenasEquipeBolsistas ||
                  modalidadeVendaEvento === 'individuais' ||
                  modalidadeVendaEvento === 'misto';
                const mostraMesas =
                  !apenasEquipeBolsistas &&
                  (modalidadeVendaEvento === 'mesas' || modalidadeVendaEvento === 'misto');

                return (
                  <div key={sessao.id} className="p-2.5 rounded-lg bg-white border border-zinc-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase text-zinc-500">
                        Dia / Sessão {idx + 1}
                      </span>
                      {sessoesEvento.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removerSessaoEvento(idx)}
                          className="text-red-500 hover:text-red-700 text-[10px] font-bold"
                        >
                          Remover
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-500">Data</label>
                      <input
                        type="date"
                        required
                        value={sessao.data}
                        onChange={(e) => atualizarSessaoEvento(idx, 'data', e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 p-1.5 text-xs"
                      />
                    </div>

                    <div className={`grid ${mostraIndiv && mostraMesas ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                      {mostraIndiv && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500">
                            {apenasEquipeBolsistas ? 'Qtd. Vagas' : 'Ingressos Individuais'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            required
                            value={sessao.capacidadeTotal}
                            onChange={(e) =>
                              atualizarSessaoEvento(idx, 'capacidadeTotal', e.target.value)
                            }
                            className="w-full rounded-lg border border-zinc-300 p-1.5 text-xs font-bold"
                          />
                        </div>
                      )}

                      {mostraMesas && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-amber-800">
                            Qtd. de Mesas
                          </label>
                          <input
                            type="number"
                            min="1"
                            required
                            value={sessao.capacidadeMesas}
                            onChange={(e) =>
                              atualizarSessaoEvento(idx, 'capacidadeMesas', e.target.value)
                            }
                            className="w-full rounded-lg border border-amber-300 bg-amber-50/40 p-1.5 text-xs font-bold"
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500">Início</label>
                        <input
                          type="time"
                          required
                          value={sessao.horaInicio}
                          onChange={(e) => atualizarSessaoEvento(idx, 'horaInicio', e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 p-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500">Término</label>
                        <input
                          type="time"
                          required
                          value={sessao.horaFim}
                          onChange={(e) => atualizarSessaoEvento(idx, 'horaFim', e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 p-1.5 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {!apenasEquipeBolsistas &&
              (modalidadeVendaEvento === 'individuais' || modalidadeVendaEvento === 'misto') && (
                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Valor Inteira (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="40.00"
                      value={valorInteiraEvento}
                      onChange={(e) => {
                        const val = e.target.value;
                        setValorInteiraEvento(val);
                        if (val && habilitarMeiaEvento) {
                          setValorMeiaEvento((Number(val) / 2).toFixed(2));
                        }
                      }}
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-zinc-200 space-y-2">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-xs font-bold text-zinc-800">
                        Habilitar Meia-Entrada
                      </span>
                      <input
                        type="checkbox"
                        checked={habilitarMeiaEvento}
                        onChange={(e) => {
                          const ativo = e.target.checked;
                          setHabilitarMeiaEvento(ativo);
                          if (ativo && !valorMeiaEvento && valorInteiraEvento) {
                            setValorMeiaEvento((Number(valorInteiraEvento) / 2).toFixed(2));
                          }
                        }}
                        className="accent-[#4A041C] w-4 h-4"
                      />
                    </label>

                    {habilitarMeiaEvento && (
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                          Valor Meia-Entrada (R$)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          placeholder="20.00"
                          value={valorMeiaEvento}
                          onChange={(e) => setValorMeiaEvento(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-sm text-zinc-900"
                        />
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 rounded-xl bg-pink-50/70 border border-[#D81B60]/30 space-y-2">
                    <label className="flex items-start justify-between gap-2 cursor-pointer">
                      <span className="text-xs text-[#4A041C] leading-snug">
                        <strong>Desconto Especial para Compras em Casal</strong>
                        <span className="block text-[11px] text-zinc-600">
                          Libera combo promocional para 2 pessoas no checkout.
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        checked={permiteCasalEvento}
                        onChange={(e) => {
                          const ativo = e.target.checked;
                          setPermiteCasalEvento(ativo);
                          if (ativo && !valorCasalEvento && valorInteiraEvento) {
                            setValorCasalEvento((Number(valorInteiraEvento) * 2).toFixed(2));
                          }
                        }}
                        className="mt-0.5 accent-[#D81B60] w-4 h-4"
                      />
                    </label>

                    {permiteCasalEvento && (
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-[#4A041C] mb-1">
                          Valor Promocional Casal — Combo 2 Pessoas (R$)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          placeholder="70.00"
                          value={valorCasalEvento}
                          onChange={(e) => setValorCasalEvento(e.target.value)}
                          className="w-full rounded-lg border border-[#D81B60]/40 bg-white p-2 text-sm font-bold text-zinc-900"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

            {!apenasEquipeBolsistas &&
              (modalidadeVendaEvento === 'mesas' || modalidadeVendaEvento === 'misto') && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-300 space-y-2.5">
                  <p className="text-xs font-bold uppercase text-amber-950">
                    Configuração de Mesas
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                        Valor por Mesa (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder="200.00"
                        value={valorMesaEvento}
                        onChange={(e) => setValorMesaEvento(e.target.value)}
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2 text-sm text-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                        Lugares por Mesa
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={lugaresPorMesaEvento}
                        onChange={(e) => setLugaresPorMesaEvento(e.target.value)}
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2 text-sm text-zinc-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                      Fotos do Mapa de Mesas (Opcional — pode adicionar depois)
                    </label>
                    <label className="flex items-center justify-center gap-2 w-full p-2.5 border border-dashed border-amber-400 rounded-xl cursor-pointer bg-white hover:bg-amber-50 text-xs font-bold text-amber-900 transition">
                      <ImageIcon size={15} />
                      <span>+ Adicionar Foto do Mapa</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleAdicionarFotoMapaEvento(e.target.files[0])}
                      />
                    </label>
                    {fotosMapaMesasEvento.length > 0 && (
                      <div className="grid grid-cols-3 gap-2 mt-2">
                        {fotosMapaMesasEvento.map((url, idx) => (
                          <div
                            key={idx}
                            className="relative rounded-lg overflow-hidden shadow-md bg-zinc-950"
                          >
                            <img
                              src={url}
                              alt={`Mapa ${idx + 1}`}
                              className="w-full h-16 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setFotosMapaMesasEvento((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="absolute top-1 right-1 bg-black/75 text-white p-0.5 rounded-full"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Card Oficial do Evento (Opcional)
              </label>
              <label className="flex flex-col items-center justify-center w-full p-3 border-2 border-dashed border-zinc-300 rounded-xl cursor-pointer bg-zinc-50 hover:bg-pink-50/40 hover:border-[#D81B60] transition">
                <div className="flex items-center gap-2 text-xs font-bold text-[#4A041C]">
                  <ImageIcon size={16} className="text-[#D81B60]" />
                  <span>{cardEventoUrl ? 'Trocar Cartaz' : 'Selecionar Arte (JPG/PNG)'}</span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => processarImagemCard(e.target.files[0], setCardEventoUrl)}
                />
              </label>
              {cardEventoUrl && (
                <div className="relative mt-2 aspect-[16/10] w-full rounded-xl overflow-hidden shadow-[0_12px_28px_-8px_rgba(0,0,0,0.35)] bg-zinc-950">
                  <img src={cardEventoUrl} alt="Prévia" className="w-full h-full object-cover object-center" />
                  <button
                    type="button"
                    onClick={() => setCardEventoUrl('')}
                    className="absolute top-2 right-2 bg-black/70 text-white p-1 rounded-full"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Local / Teatro / Espaço
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Cine Teatro Recreio / Studio No Compasso"
                value={localEvento}
                onChange={(e) => setLocalEvento(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
              />
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
              <label className="block text-[11px] font-bold uppercase text-zinc-700 flex items-center gap-1">
                <MapPin size={13} className="text-[#D81B60]" /> Link Google Maps do Local (GPS)
              </label>
              <input
                type="url"
                placeholder="Cole a URL do Google Maps (ou vazio para Studio)"
                value={linkMapsEvento}
                onChange={(e) => setLinkMapsEvento(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-xs text-zinc-900"
              />
              <p className="text-[10px] font-semibold text-zinc-500">
                {linkMapsEvento
                  ? coordsDetectadas
                    ? `✅ Coordenadas detectadas: ${coordsDetectadas.lat}, ${coordsDetectadas.lng}`
                    : '⚠️ Link sem coordenadas exatas — será usado o GPS padrão do Studio.'
                  : '📍 Usando GPS padrão do Studio No Compasso (Estr. das Placas, 1909).'}
              </p>
            </div>

            {listaBolsistasSistema.length > 0 && (
              <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-300 space-y-2">
                <label className="block text-xs font-bold uppercase text-cyan-950 flex items-center gap-1.5">
                  <Users size={14} /> Escalar Bolsistas ({bolsistasEventoIds.length})
                </label>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {listaBolsistasSistema.map((b) => (
                    <label
                      key={b.id}
                      className="flex items-center gap-2 p-1.5 rounded-lg bg-white border border-cyan-200 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={bolsistasEventoIds.includes(b.id)}
                        onChange={() => toggleBolsistaEvento(b.id)}
                        className="accent-[#4A041C]"
                      />
                      <span className="font-semibold text-zinc-800">{b.nome}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Descrição</label>
              <textarea
                rows="2"
                value={descEvento}
                onChange={(e) => setDescEvento(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#D81B60] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#AD1457]"
            >
              Publicar Evento & Bilheteria
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-6">
          <div>
            <h3 className="text-lg font-bold uppercase font-condensed text-zinc-900 mb-4">
              Eventos Ativos, Bilheteria & Escalas ({eventosAtivos.length})
            </h3>
            {eventosAtivos.length === 0 ? (
              <p className="text-sm text-zinc-400 py-6 text-center">
                Nenhum evento ativo no momento.
              </p>
            ) : (
              <div className="space-y-4">
                {eventosAtivos.map((ev) => renderCardEventoAdmin(ev, false))}
              </div>
            )}
          </div>

          {eventosOcultos.length > 0 && (
            <div className="pt-5 border-t border-zinc-200 space-y-3">
              <h4 className="text-sm font-bold uppercase font-condensed text-zinc-500 tracking-wider">
                Eventos Ocultos / Encerrados ({eventosOcultos.length})
              </h4>
              <div className="space-y-4">
                {eventosOcultos.map((ev) => renderCardEventoAdmin(ev, true))}
              </div>
            </div>
          )}
        </div>
      </div>

      {eventoEditando && formEditEvento && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSalvarEdicaoCompletaEvento}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-xs my-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 sticky top-0 bg-white z-10">
              <div>
                <span className="text-[10px] font-bold uppercase text-amber-700 block">
                  Edição Completa de Evento
                </span>
                <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C]">
                  {eventoEditando.titulo}
                </h3>
              </div>
              <button
                type="button"
                onClick={fecharModalEditarEvento}
                className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                Nome do Evento *
              </label>
              <input
                type="text"
                required
                value={formEditEvento.titulo}
                onChange={(e) => setFormEditEvento({ ...formEditEvento, titulo: e.target.value })}
                className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm text-zinc-900"
              />
            </div>

            {/* IMAGEM / CARTAZ OFICIAL DO EVENTO */}
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
              <label className="block text-[10px] font-bold uppercase text-zinc-600">
                Card / Cartaz Oficial do Evento (Adicionar, Trocar ou Remover)
              </label>
              <label className="flex flex-col items-center justify-center w-full p-2.5 border-2 border-dashed border-zinc-300 rounded-xl cursor-pointer bg-white hover:bg-pink-50/40 hover:border-[#D81B60] transition">
                <div className="flex items-center gap-2 font-bold text-[#4A041C]">
                  <ImageIcon size={15} className="text-[#D81B60]" />
                  <span>
                    {formEditEvento.cardUrl ? 'Trocar Imagem / Cartaz' : 'Selecionar Arte (JPG/PNG)'}
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    processarImagemCard(e.target.files?.[0], (url) =>
                      setFormEditEvento((prev) => ({ ...prev, cardUrl: url }))
                    )
                  }
                />
              </label>

              {formEditEvento.cardUrl && (
                <div className="relative mt-2 aspect-[16/10] w-full rounded-xl overflow-hidden shadow-[0_12px_28px_-8px_rgba(0,0,0,0.35)] bg-zinc-950">
                  <img
                    src={formEditEvento.cardUrl}
                    alt="Prévia do Cartaz"
                    className="w-full h-full object-cover object-center"
                  />
                  <button
                    type="button"
                    onClick={() => setFormEditEvento((prev) => ({ ...prev, cardUrl: '' }))}
                    className="absolute top-2 right-2 bg-black/75 hover:bg-red-600 text-white p-1.5 rounded-full transition"
                    title="Remover imagem"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* EVENTO INTERNO & FORMATO DE VENDA */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(formEditEvento.apenasEquipeBolsistas)}
                onChange={(e) =>
                  setFormEditEvento((prev) => ({
                    ...prev,
                    apenasEquipeBolsistas: e.target.checked,
                  }))
                }
                className="mt-0.5 accent-[#4A041C]"
              />
              <span className="text-xs text-amber-950 leading-snug">
                <strong>Evento Interno / Sem venda de ingressos</strong>
                <span className="block text-[11px] text-amber-800">
                  Mantém o evento apenas para escala GPS e chamada da equipe de bolsistas.
                </span>
              </span>
            </label>

            {!formEditEvento.apenasEquipeBolsistas && (
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                <label className="block text-[10px] font-bold uppercase text-zinc-700">
                  Formato de Venda / Bilheteria
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'individuais', label: 'Só Individuais' },
                    { id: 'mesas', label: 'Só Mesas' },
                    { id: 'misto', label: 'Mesas + Indiv.' },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() =>
                        setFormEditEvento((prev) => ({ ...prev, modalidadeVenda: op.id }))
                      }
                      className={`py-2 px-2 rounded-lg text-[11px] font-bold uppercase border transition ${
                        formEditEvento.modalidadeVenda === op.id
                          ? 'bg-[#4A041C] text-white border-[#4A041C]'
                          : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100'
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                  Local / Espaço
                </label>
                <input
                  type="text"
                  required
                  value={formEditEvento.local}
                  onChange={(e) => setFormEditEvento({ ...formEditEvento, local: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 p-2.5"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                  Link Google Maps (GPS)
                </label>
                <input
                  type="url"
                  value={formEditEvento.linkMaps}
                  onChange={(e) => setFormEditEvento({ ...formEditEvento, linkMaps: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 p-2.5"
                />
              </div>
            </div>

            {/* DIAS / SESSÕES */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase text-[#4A041C]">
                  Dias / Sessões ({formEditEvento.sessoes.length})
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setFormEditEvento((prev) => ({
                      ...prev,
                      sessoes: [
                        ...prev.sessoes,
                        {
                          id: `sessao_${Date.now()}`,
                          data: '',
                          horaInicio: '19:00',
                          horaFim: '22:00',
                          capacidadeTotal: 100,
                          capacidadeMesas: 0,
                        },
                      ],
                    }))
                  }
                  className="text-[11px] font-bold text-[#D81B60] hover:underline"
                >
                  + Adicionar Sessão
                </button>
              </div>

              {formEditEvento.sessoes.map((s, idx) => (
                <div
                  key={s.id || idx}
                  className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 grid grid-cols-2 sm:grid-cols-5 gap-2"
                >
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-500">Data</label>
                    <input
                      type="date"
                      required
                      value={s.data}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormEditEvento((prev) => ({
                          ...prev,
                          sessoes: prev.sessoes.map((item, i) =>
                            i === idx ? { ...item, data: val } : item
                          ),
                        }));
                      }}
                      className="w-full rounded-lg border border-zinc-300 bg-white p-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-500">Início</label>
                    <input
                      type="time"
                      value={s.horaInicio}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormEditEvento((prev) => ({
                          ...prev,
                          sessoes: prev.sessoes.map((item, i) =>
                            i === idx ? { ...item, horaInicio: val } : item
                          ),
                        }));
                      }}
                      className="w-full rounded-lg border border-zinc-300 bg-white p-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-500">Fim</label>
                    <input
                      type="time"
                      value={s.horaFim}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormEditEvento((prev) => ({
                          ...prev,
                          sessoes: prev.sessoes.map((item, i) =>
                            i === idx ? { ...item, horaFim: val } : item
                          ),
                        }));
                      }}
                      className="w-full rounded-lg border border-zinc-300 bg-white p-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-500">Indiv.</label>
                    <input
                      type="number"
                      min="0"
                      value={s.capacidadeTotal}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormEditEvento((prev) => ({
                          ...prev,
                          sessoes: prev.sessoes.map((item, i) =>
                            i === idx ? { ...item, capacidadeTotal: val } : item
                          ),
                        }));
                      }}
                      className="w-full rounded-lg border border-zinc-300 bg-white p-1.5 font-bold"
                    />
                  </div>
                  <div className="flex items-end gap-1">
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold uppercase text-zinc-500">Mesas</label>
                      <input
                        type="number"
                        min="0"
                        value={s.capacidadeMesas}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormEditEvento((prev) => ({
                            ...prev,
                            sessoes: prev.sessoes.map((item, i) =>
                              i === idx ? { ...item, capacidadeMesas: val } : item
                            ),
                          }));
                        }}
                        className="w-full rounded-lg border border-zinc-300 bg-white p-1.5 font-bold"
                      />
                    </div>
                    {formEditEvento.sessoes.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormEditEvento((prev) => ({
                            ...prev,
                            sessoes: prev.sessoes.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* VALORES INDIVIDUAIS, MEIA E CASAL */}
            {!formEditEvento.apenasEquipeBolsistas &&
              (formEditEvento.modalidadeVenda === 'individuais' ||
                formEditEvento.modalidadeVenda === 'misto') && (
                <>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      Valor Inteira (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={formEditEvento.valorInteira}
                      onChange={(e) =>
                        setFormEditEvento({ ...formEditEvento, valorInteira: e.target.value })
                      }
                      className="w-full rounded-xl border border-zinc-300 p-2"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                      <label className="flex items-center justify-between gap-2 font-bold text-zinc-800 cursor-pointer">
                        <span>Habilitar Meia-Entrada</span>
                        <input
                          type="checkbox"
                          checked={Boolean(formEditEvento.habilitarMeia)}
                          onChange={(e) => {
                            const ativo = e.target.checked;
                            setFormEditEvento((prev) => ({
                              ...prev,
                              habilitarMeia: ativo,
                              valorMeia:
                                ativo && !prev.valorMeia && prev.valorInteira
                                  ? (Number(prev.valorInteira) / 2).toFixed(2)
                                  : prev.valorMeia,
                            }));
                          }}
                          className="accent-[#4A041C] w-4 h-4"
                        />
                      </label>
                      {formEditEvento.habilitarMeia && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                            Valor Meia (R$)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={formEditEvento.valorMeia}
                            onChange={(e) =>
                              setFormEditEvento({ ...formEditEvento, valorMeia: e.target.value })
                            }
                            className="w-full rounded-lg border border-zinc-300 bg-white p-2"
                          />
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-pink-50/70 border border-[#D81B60]/30 space-y-2">
                      <label className="flex items-center justify-between gap-2 font-bold text-[#4A041C] cursor-pointer">
                        <span>Desconto Especial Casal</span>
                        <input
                          type="checkbox"
                          checked={Boolean(formEditEvento.permiteCasal)}
                          onChange={(e) => {
                            const ativo = e.target.checked;
                            setFormEditEvento((prev) => ({
                              ...prev,
                              permiteCasal: ativo,
                              valorCasal:
                                ativo && !prev.valorCasal && prev.valorInteira
                                  ? (Number(prev.valorInteira) * 2).toFixed(2)
                                  : prev.valorCasal,
                            }));
                          }}
                          className="accent-[#D81B60] w-4 h-4"
                        />
                      </label>
                      {formEditEvento.permiteCasal && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-[#4A041C] mb-1">
                            Valor Combo Casal (R$)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={formEditEvento.valorCasal}
                            onChange={(e) =>
                              setFormEditEvento({ ...formEditEvento, valorCasal: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#D81B60]/40 bg-white p-2 font-bold"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

            {/* CONFIGURAÇÃO DE MESAS E MAPA */}
            {!formEditEvento.apenasEquipeBolsistas &&
              (formEditEvento.modalidadeVenda === 'mesas' ||
                formEditEvento.modalidadeVenda === 'misto') && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-300 space-y-2.5">
                  <p className="text-[10px] font-bold uppercase text-amber-950">
                    Configuração de Mesas
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        Valor por Mesa (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={formEditEvento.valorMesa}
                        onChange={(e) =>
                          setFormEditEvento({ ...formEditEvento, valorMesa: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                        Lugares por Mesa
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={formEditEvento.lugaresPorMesa}
                        onChange={(e) =>
                          setFormEditEvento({ ...formEditEvento, lugaresPorMesa: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      Fotos do Mapa de Mesas
                    </label>
                    <label className="flex items-center justify-center gap-2 w-full p-2 border border-dashed border-amber-400 rounded-xl cursor-pointer bg-white hover:bg-amber-50 font-bold text-amber-900 transition">
                      <ImageIcon size={14} />
                      <span>+ Adicionar Foto do Mapa</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          processarImagemCard(e.target.files?.[0], (url) => {
                            if (url) {
                              setFormEditEvento((prev) => ({
                                ...prev,
                                fotosMapaMesas: [...(prev.fotosMapaMesas || []), url],
                              }));
                            }
                          })
                        }
                      />
                    </label>
                    {(formEditEvento.fotosMapaMesas || []).length > 0 && (
                      <div className="grid grid-cols-3 gap-2 mt-2">
                        {formEditEvento.fotosMapaMesas.map((url, idx) => (
                          <div
                            key={idx}
                            className="relative rounded-lg overflow-hidden shadow-md bg-zinc-950"
                          >
                            <img
                              src={url}
                              alt={`Mapa ${idx + 1}`}
                              className="w-full h-16 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setFormEditEvento((prev) => ({
                                  ...prev,
                                  fotosMapaMesas: prev.fotosMapaMesas.filter((_, i) => i !== idx),
                                }))
                              }
                              className="absolute top-1 right-1 bg-black/75 text-white p-0.5 rounded-full"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

            {/* ESCALA DE BOLSISTAS */}
            {listaBolsistasSistema.length > 0 && (
              <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-300 space-y-2">
                <label className="block text-[10px] font-bold uppercase text-cyan-950 flex items-center gap-1.5">
                  <Users size={14} /> Bolsistas Escalados ({(formEditEvento.bolsistasIds || []).length})
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {listaBolsistasSistema.map((b) => {
                    const marcado = (formEditEvento.bolsistasIds || []).includes(b.id);
                    return (
                      <button
                        type="button"
                        key={b.id}
                        onClick={() =>
                          setFormEditEvento((prev) => {
                            const atuais = prev.bolsistasIds || [];
                            return {
                              ...prev,
                              bolsistasIds: atuais.includes(b.id)
                                ? atuais.filter((id) => id !== b.id)
                                : [...atuais, b.id],
                            };
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                          marcado
                            ? 'bg-[#4A041C] text-white border-[#4A041C]'
                            : 'bg-white text-zinc-700 border-cyan-200 hover:bg-cyan-100'
                        }`}
                      >
                        {b.nome}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                Descrição
              </label>
              <textarea
                rows="3"
                value={formEditEvento.descricao}
                onChange={(e) => setFormEditEvento({ ...formEditEvento, descricao: e.target.value })}
                className="w-full rounded-xl border border-zinc-300 p-2.5"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-zinc-50 border border-zinc-200">
              <label className="inline-flex items-center gap-2 font-bold text-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formEditEvento.ativo}
                  onChange={(e) =>
                    setFormEditEvento({
                      ...formEditEvento,
                      ativo: e.target.checked,
                      visivelHome: e.target.checked,
                    })
                  }
                  className="rounded border-zinc-300 text-[#D81B60]"
                />
                Evento Ativo & Visível na Home
              </label>

              {!formEditEvento.apenasEquipeBolsistas && (
                <label className="inline-flex items-center gap-2 font-bold text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formEditEvento.inscricaoAberta}
                    onChange={(e) =>
                      setFormEditEvento({
                        ...formEditEvento,
                        inscricaoAberta: e.target.checked,
                      })
                    }
                    className="rounded border-zinc-300 text-[#D81B60]"
                  />
                  Bilheteria / Vendas Abertas
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 sticky bottom-0 bg-white">
              <button
                type="button"
                onClick={fecharModalEditarEvento}
                className="rounded-xl border border-zinc-300 px-4 py-2.5 font-bold uppercase text-zinc-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvandoEditEvento}
                className="rounded-xl bg-[#D81B60] hover:bg-[#AD1457] px-5 py-2.5 font-bold uppercase text-white disabled:opacity-50"
              >
                {salvandoEditEvento ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      )}
      </div>
  );
}
