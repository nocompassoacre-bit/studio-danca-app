import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  doc,
  getDoc,
  addDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import {
  FileText,
  User,
  Music,
  CheckCircle2,
  AlertTriangle,
  Camera,
  Calendar,
  Clock,
  Instagram,
  Phone,
  ArrowRight,
  ArrowLeft,
  Printer,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Mail,
  Edit3,
  KeyRound,
} from 'lucide-react';
import { db } from './firebase';

export const TEXTO_EDITAL_PADRAO = `O Studio de Dança No Compasso torna público o Edital nº 01/2027, que abre o processo seletivo para a concessão de bolsas de estudo integrais (100%) na modalidade de Dança de Salão. A bolsa terá duração de 12 meses, compreendendo o período de 11 de janeiro de 2027 a 11 de julho de 2027.

Objetivo da Bolsa e Atividades Obrigatórias
O programa de bolsistas tem como propósito integrar os selecionados em duas atividades fundamentais e indissociáveis do nosso Studio:
1. Auxílio nas turmas regulares de Dança de Salão.
2. Composição do elenco para apresentações.

Atenção: A participação em ambas as frentes é estritamente obrigatória. Não é possível optar por atuar apenas no auxílio às turmas ou apenas na apresentação. Além disso, os ensaios para as apresentações terão inicio a qualquer tempo a depender da necessidade do studio. A inscrição e a futura assinatura do termo implicam a concordância e o aceite total destas condições.

Pré-requisitos para Participação
Para validar sua inscrição e concorrer à bolsa, o candidato deve obrigatoriamente:
- Ter disponibilidade de horário: É indispensável ter o sábado livre (das 15h às 20h) e, no mínimo, um dia disponível de segunda a sexta-feira (das 18h às 21h);
- Atender à classificação etária: Ter a partir de 15 anos. Menores de 18 anos deverão apresentar a autorização dos pais ou responsáveis devidamente preenchida no ato da matrícula;
- Custear sua locomoção: Arcar com as próprias despesas de deslocamento para participar das aulas, ensaios e demais atividades extracurriculares viabilizadas pela bolsa;
- Inscrever-se no prazo: Preencher este formulário de inscrição corretamente dentro das datas previstas no edital.

Etapa de Avaliação Presencial
A concessão da bolsa estará condicionada à participação do candidato em uma avaliação interativa, que ocorrerá presencialmente no dia 09 de janeiro de 2027 (sábado), das 14h às 16h.

Declaração de Ciência
Ciente de todos os critérios estabelecidos no Edital nº 01/2027, solicitamos que preencha o formulário a seguir com a máxima atenção e veracidade. A constatação de incoerência entre os dados informados no formulário e a real disponibilidade ou padrão de participação acarretará a exclusão do candidato no processo seletivo e/ou a perda imediata da bolsa após a concessão.`;

export const ACEITES_SECAO_1_PADRAO = [
  {
    id: 'aceiteLeituraEdital',
    texto:
      'Declaro que li integralmente o Edital e estou ciente da duração da bolsa (12 meses) e da avaliação presencial obrigatória em {{DATA_AVALIACAO}}.',
    obrigatorio: true,
  },
  {
    id: 'aceiteFrentesDuplas',
    texto:
      'Estou ciente de que a atuação é obrigatoriamente dupla: auxílio nas turmas regulares de Dança de Salão E composição do elenco da Mostra de Dança do Studio, com ensaios iniciando na semana seguinte ao encontro presencial.',
    obrigatorio: true,
  },
  {
    id: 'aceiteHorariosObrigatorios',
    texto:
      'Confirmo que possuo disponibilidade aos sábados (15h às 20h), em pelo menos um dia útil (18h às 21h), tenho 15 anos ou mais e arcarei com minha própria locomoção.',
    obrigatorio: true,
  },
];

export const CAMPOS_SECAO_2_PADRAO = [
  {
    id: 'cpf',
    label: 'CPF (Digite para iniciar ou editar)',
    placeholder: '000.000.000-00',
    obrigatorio: true,
    visivel: true,
  },
  {
    id: 'nome',
    label: 'Nome Completo',
    placeholder: 'Seu nome completo',
    obrigatorio: true,
    visivel: true,
  },
  {
    id: 'dataNascimento',
    label: 'Data de Nascimento',
    placeholder: '',
    obrigatorio: true,
    visivel: true,
  },
  {
    id: 'telefone',
    label: 'WhatsApp para Contato',
    placeholder: '(00) 00000-0000',
    obrigatorio: true,
    visivel: true,
  },
  {
    id: 'email',
    label: 'E-mail (Receberá o Comprovante)',
    placeholder: 'seuemail@exemplo.com',
    obrigatorio: true,
    visivel: true,
  },
  {
    id: 'instagram',
    label: 'Instagram (@perfil)',
    placeholder: '@seuinstagram',
    obrigatorio: true,
    visivel: true,
  },
  {
    id: 'endereco',
    label: 'Endereço Completo (Rua, Número, Bairro)',
    placeholder: 'Ex: Rua das Acácias, 120 - Bairro Bosque, Rio Branco/AC',
    obrigatorio: true,
    visivel: true,
  },
];

export const PERGUNTAS_PADRAO_EDITAL = [
  {
    id: 'conhecimentoPrevio',
    enunciado: 'Nível de Conhecimento Prévio em Dança',
    tipo: 'select',
    obrigatoria: true,
    opcoes: [
      'Iniciante (nunca fiz aulas)',
      'Básico (já fiz algumas aulas ou bailes)',
      'Intermediário (danço vários ritmos)',
      'Avançado / Já atuei como monitor(a) ou bailarino(a)',
    ],
  },
  {
    id: 'experienciaSalao',
    enunciado: 'Conte sobre sua experiência com Dança de Salão (ou outras danças)',
    tipo: 'textarea',
    obrigatoria: true,
    ocultarSeIniciante: true,
    placeholder: 'Quais ritmos já dançou, há quanto tempo, se já participou de apresentações...',
  },
  {
    id: 'conheceStudio',
    enunciado: 'Já conhece o Studio No Compasso?',
    tipo: 'select',
    obrigatoria: true,
    opcoes: [
      'Não, será meu primeiro contato',
      'Conheço pelas redes sociais / eventos',
      'Sim, já fui aluno(a) do Studio',
      'Sim, sou aluno(a) atual do Studio',
    ],
  },
  {
    id: 'comoSoube',
    enunciado: 'Como ficou sabendo do Edital de Bolsas?',
    tipo: 'select',
    obrigatoria: true,
    opcoes: [
      'Instagram (@nocompasso.acre)',
      'Indicação de amigo(a) / aluno(a) / bolsista',
      'Grupos de WhatsApp',
      'Eventos / Mostras do Studio',
      'Outro',
    ],
  },
  {
    id: 'motivacaoStudio',
    enunciado: 'Por que você deseja ser bolsista do Studio No Compasso?',
    tipo: 'textarea',
    obrigatoria: true,
    placeholder: 'Conte seu interesse em participar do estúdio e da Mostra de Dança...',
  },
  {
    id: 'comoPodeColaborar',
    enunciado: 'Em que você acredita que pode colaborar com o Studio e com os colegas?',
    tipo: 'textarea',
    obrigatoria: true,
    placeholder: 'Ex: organização, pontualidade, acolhimento aos alunos iniciantes, redes sociais, dedicação aos ensaios...',
  },
  {
    id: 'observacoesExtras',
    enunciado: 'Alguma restrição física, lesão ou observação importante? (Opcional)',
    tipo: 'text',
    obrigatoria: false,
    placeholder: 'Se não houver, deixe em branco',
  },
];

export const ESTILOS_DANCA = [
  'Forró',
  'Bolero',
  'Samba de Gafieira',
  'Westcoast Swing',
  'Bachata',
  'Salsa',
  'Rock Soltinho',
  'Tango',
  'Valsa',
  'Lambada',
];

export const DIAS_UTEIS_OPCOES = [
  'Segunda-feira (18h às 21h)',
  'Terça-feira (18h às 21h)',
  'Quarta-feira (18h às 21h)',
  'Quinta-feira (18h às 21h)',
  'Sexta-feira (18h às 21h)',
];

export const TERMOS_SECAO_4_PADRAO = [
  {
    id: 'autorizacaoUsoImagem',
    titulo: 'Autorização de Uso de Imagem e Voz',
    texto:
      'Autorizo o Studio de Dança No Compasso a utilizar minha imagem e voz em fotos e vídeos captados durante o processo seletivo, aulas, ensaios e apresentações da Mostra de Dança para fins institucionais e de divulgação.',
    obrigatorio: true,
  },
  {
    id: 'cienciaDivergenciaEliminacao',
    titulo: 'Ciência de Veracidade e Desclassificação',
    texto:
      'Declaro que todas as informações prestadas são verdadeiras e estou ciente de que qualquer divergência constatada acarretará minha eliminação imediata do certame ou cancelamento da bolsa.',
    obrigatorio: true,
  },
  {
    id: 'cienciaFaltaEliminacao',
    titulo: 'Compromisso com a Avaliação Presencial',
    texto:
      'Estou ciente de que devo comparecer presencialmente no dia {{DATA_AVALIACAO}}, sob pena de eliminação automática em caso de falta.',
    obrigatorio: true,
  },
];

export function criarSecoesConfigPadrao() {
  return {
    secao1: {
      tituloEtapa: 'Seção 1 de 4 • Leitura Obrigatória',
      tituloBloco: 'Confirmação de Leitura e Ciência:',
      textoBotaoAvancar: 'Li e Concordo — Avançar para Dados Pessoais',
      aceites: ACEITES_SECAO_1_PADRAO.map((a) => ({ ...a })),
    },
    secao2: {
      tituloEtapa: 'Seção 2 de 4 • Identificação',
      tituloBloco: 'Dados Pessoais & Foto de Perfil',
      tituloFoto: 'Foto de Perfil do Candidato',
      descricaoFoto:
        'Envie uma foto nítida do seu rosto para identificação durante a avaliação presencial.',
      textoBotaoAvancar: 'Próxima Seção: Dados de Dança',
      campos: CAMPOS_SECAO_2_PADRAO.map((c) => ({ ...c })),
    },
    secao3: {
      tituloEtapa: 'Seção 3 de 4 • Perfil Artístico & Horários',
      tituloBloco: 'Experiência em Dança & Disponibilidade',
      tituloDisponibilidade: 'Disponibilidade Semanal Confirmada',
      textoSabado: 'Sábado (15h às 20h) — Obrigatório',
      textoDiasUteis:
        'Marque os dias úteis que você tem livre das 18h às 21h (mínimo 1 dia):',
      tituloEstilos: 'Estilos de Dança de Salão que mais quer aprender',
      textoBotaoAvancar: 'Próxima Seção: Confirmações Finais',
      perguntas: PERGUNTAS_PADRAO_EDITAL.map((p) => ({
        ...p,
        opcoes: Array.isArray(p.opcoes) ? [...p.opcoes] : [],
      })),
      diasUteisOpcoes: [...DIAS_UTEIS_OPCOES],
      estilosDanca: [...ESTILOS_DANCA],
    },
    secao4: {
      tituloEtapa: 'Seção 4 de 4 • Termos Finais',
      tituloBloco: 'Autorizações & Conclusão',
      tituloCredencial: 'Crie seu Usuário e Senha (Acesso Restrito)',
      descricaoCredencial:
        'Seu usuário será o e-mail {{EMAIL}}. Atenção: enquanto sua inscrição estiver em análise, o acesso ao Portal do Bolsista permanece bloqueado e só será habilitado caso você seja aprovado(a) pela banca.',
      textoBotaoConcluir: 'Confirmar Inscrição & Enviar Comprovante',
      termos: TERMOS_SECAO_4_PADRAO.map((t) => ({ ...t })),
    },
  };
}

export function normalizarSecoesConfig(dadosEdital) {
  const base = criarSecoesConfigPadrao();
  const cfg = dadosEdital?.secoesConfig || {};

  const secao1 = {
    ...base.secao1,
    ...(cfg.secao1 || {}),
    aceites:
      Array.isArray(cfg.secao1?.aceites) && cfg.secao1.aceites.length > 0
        ? cfg.secao1.aceites
        : base.secao1.aceites,
  };

  const secao2 = {
    ...base.secao2,
    ...(cfg.secao2 || {}),
    campos:
      Array.isArray(cfg.secao2?.campos) && cfg.secao2.campos.length > 0
        ? cfg.secao2.campos
        : base.secao2.campos,
  };

  const perguntasFonte =
    Array.isArray(cfg.secao3?.perguntas) && cfg.secao3.perguntas.length > 0
      ? cfg.secao3.perguntas
      : Array.isArray(dadosEdital?.perguntas) && dadosEdital.perguntas.length > 0
      ? dadosEdital.perguntas
      : base.secao3.perguntas;

  const secao3 = {
    ...base.secao3,
    ...(cfg.secao3 || {}),
    perguntas: perguntasFonte,
    diasUteisOpcoes:
      Array.isArray(cfg.secao3?.diasUteisOpcoes) && cfg.secao3.diasUteisOpcoes.length > 0
        ? cfg.secao3.diasUteisOpcoes
        : base.secao3.diasUteisOpcoes,
    estilosDanca:
      Array.isArray(cfg.secao3?.estilosDanca) && cfg.secao3.estilosDanca.length > 0
        ? cfg.secao3.estilosDanca
        : base.secao3.estilosDanca,
  };

  const secao4 = {
    ...base.secao4,
    ...(cfg.secao4 || {}),
    termos:
      Array.isArray(cfg.secao4?.termos) && cfg.secao4.termos.length > 0
        ? cfg.secao4.termos
        : base.secao4.termos,
  };

  return { secao1, secao2, secao3, secao4 };
}

function interpolarTexto(template, mapaVars = {}) {
  let out = String(template || '');
  Object.entries(mapaVars).forEach(([chave, valor]) => {
    out = out.split(`{{${chave}}}`).join(valor ?? '');
  });
  return out;
}

function limparDigitos(v) {
  return (v || '').replace(/\D/g, '');
}

function aplicarMascaraCpf(valor) {
  const nums = limparDigitos(valor).slice(0, 11);
  return nums
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function aplicarMascaraTelefone(valor) {
  const nums = limparDigitos(valor).slice(0, 11);
  if (nums.length <= 10) {
    return nums
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }
  return nums
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2');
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

function processarFotoPerfil(file, callback) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_SIZE = 480;
      const scale = Math.min(1, MAX_SIZE / Math.max(img.width, img.height));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

async function buscarInscricaoExistenteNoEdital(editalIdAtual, cpfInformado, emailInformado = '') {
  const cpfLimpo = limparDigitos(cpfInformado);
  const emailLimpo = (emailInformado || '').trim().toLowerCase();

  const qEdital = query(
    collection(db, 'solicitacoes_bolsa'),
    where('editalId', '==', editalIdAtual)
  );
  const snap = await getDocs(qEdital);

  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .find((sol) => {
      const mesmoCpf =
        cpfLimpo.length === 11 && limparDigitos(sol.cpf) === cpfLimpo;
      const mesmoEmail =
        emailLimpo && (sol.email || '').trim().toLowerCase() === emailLimpo;
      return mesmoCpf || mesmoEmail;
    });
}

export default function InscricaoBolsaPublica() {
  const { editalId } = useParams();
  const navigate = useNavigate();

  const [statusEdital, setStatusEdital] = useState('carregando');
  const [edital, setEdital] = useState(null);
  const [secoesConfig, setSecoesConfig] = useState(() => criarSecoesConfigPadrao());
  const [etapa, setEtapa] = useState(1);

  // Modo de edição quando candidato já tem cadastro neste edital aberto
  const [inscricaoEmEdicao, setInscricaoEmEdicao] = useState(null);
  const [inscricaoPendenteDesbloqueio, setInscricaoPendenteDesbloqueio] = useState(null);
  const [chaveValidacaoEdicao, setChaveValidacaoEdicao] = useState('');

  // SEÇÃO 1: Aceites dinâmicos
  const [aceitesMarcados, setAceitesMarcados] = useState({});

  // SEÇÃO 2: Dados Pessoais & Foto
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [instagram, setInstagram] = useState('');
  const [endereco, setEndereco] = useState('');
  const [camposExtrasSeçao2, setCamposExtrasSeçao2] = useState({});
  const [fotoPerfilUrl, setFotoPerfilUrl] = useState('');
  const [nomeResponsavelLegal, setNomeResponsavelLegal] = useState('');
  const [telefoneResponsavelLegal, setTelefoneResponsavelLegal] = useState('');

  // SEÇÃO 3: Respostas dinâmicas & Disponibilidade
  const [respostasPerguntas, setRespostasPerguntas] = useState({});
  const [outrosEspecificar, setOutrosEspecificar] = useState({});
  const [disponibilidadeSabado, setDisponibilidadeSabado] = useState(true);
  const [diasUteisDisponiveis, setDiasUteisDisponiveis] = useState([]);
  const [estilosInteresse, setEstilosInteresse] = useState(['Forró']);

  // SEÇÃO 4: Termos dinâmicos & Credencial
  const [termosMarcados, setTermosMarcados] = useState({});
  const [senhaAcesso, setSenhaAcesso] = useState('');
  const [confirmarSenhaAcesso, setConfirmarSenhaAcesso] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const [verificandoCpf, setVerificandoCpf] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroEtapa, setErroEtapa] = useState('');
  const [protocoloGerado, setProtocoloGerado] = useState('');
  const [emailComprovanteEnviado, setEmailComprovanteEnviado] = useState(false);

  useEffect(() => {
    const carregarEdital = async () => {
      if (!editalId) {
        setStatusEdital('invalido');
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'editais_bolsa', editalId));
        if (!snap.exists()) {
          setStatusEdital('invalido');
          return;
        }
        const dados = { id: snap.id, ...snap.data() };
        setEdital(dados);

        const cfgNormalizada = normalizarSecoesConfig(dados);
        setSecoesConfig(cfgNormalizada);

        const aceitesIniciais = {};
        cfgNormalizada.secao1.aceites.forEach((a) => {
          aceitesIniciais[a.id] = false;
        });
        setAceitesMarcados(aceitesIniciais);

        const termosIniciais = {};
        cfgNormalizada.secao4.termos.forEach((t) => {
          termosIniciais[t.id] = false;
        });
        setTermosMarcados(termosIniciais);

        const iniciaisPerguntas = {};
        cfgNormalizada.secao3.perguntas.forEach((p) => {
          if (p.tipo === 'select' && Array.isArray(p.opcoes) && p.opcoes.length > 0) {
            iniciaisPerguntas[p.id] = p.opcoes[0];
          } else {
            iniciaisPerguntas[p.id] = '';
          }
        });
        setRespostasPerguntas(iniciaisPerguntas);

        if (
          Array.isArray(cfgNormalizada.secao3.estilosDanca) &&
          cfgNormalizada.secao3.estilosDanca.length > 0
        ) {
          setEstilosInteresse([cfgNormalizada.secao3.estilosDanca[0]]);
        }

        setStatusEdital(dados.status === 'encerrado' ? 'encerrado' : 'aberto');
      } catch (err) {
        console.error('Erro ao carregar edital:', err);
        setStatusEdital('invalido');
      }
    };
    carregarEdital();
  }, [editalId]);

  const perguntasAtivas = secoesConfig.secao3.perguntas || [];
  const camposSecao2Ativos = (secoesConfig.secao2.campos || []).filter(
    (c) => c.visivel !== false
  );

  const nivelAtual = String(respostasPerguntas.conhecimentoPrevio || '');
  const isInicianteSemContato =
    nivelAtual.toLowerCase().includes('iniciante') ||
    nivelAtual.toLowerCase().includes('nunca fiz');

  const idadeCalculada = calcularIdade(dataNascimento);
  const isMenorDe15 = idadeCalculada !== null && idadeCalculada < 15;
  const isMenorDe18 = idadeCalculada !== null && idadeCalculada >= 15 && idadeCalculada < 18;

  const dataAvaliacaoTexto =
    edital?.dataAvaliacao || '09 de janeiro de 2027 (sábado), das 14h às 16h';

  const mapaVarsTexto = {
    DATA_AVALIACAO: dataAvaliacaoTexto,
    EMAIL: email || 'seu e-mail',
    TITULO_EDITAL: edital?.titulo || 'Edital de Bolsas',
  };

  const toggleAceite = (id) => {
    setAceitesMarcados((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleTermo = (id) => {
    setTermosMarcados((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleDiaUtil = (dia) => {
    setDiasUteisDisponiveis((prev) =>
      prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia]
    );
  };

  const toggleEstilo = (estilo) => {
    setEstilosInteresse((prev) =>
      prev.includes(estilo) ? prev.filter((e) => e !== estilo) : [...prev, estilo]
    );
  };

  const obterValorCampoSecao2 = (campoId) => {
    switch (campoId) {
      case 'cpf':
        return cpf;
      case 'nome':
        return nome;
      case 'dataNascimento':
        return dataNascimento;
      case 'telefone':
        return telefone;
      case 'email':
        return email;
      case 'instagram':
        return instagram;
      case 'endereco':
        return endereco;
      default:
        return camposExtrasSeçao2[campoId] || '';
    }
  };

  const atualizarValorCampoSecao2 = (campoId, valor) => {
    switch (campoId) {
      case 'cpf':
        handleAlterarCpf(valor);
        break;
      case 'nome':
        setNome(valor);
        break;
      case 'dataNascimento':
        setDataNascimento(valor);
        break;
      case 'telefone':
        setTelefone(aplicarMascaraTelefone(valor));
        break;
      case 'email':
        setEmail(valor);
        break;
      case 'instagram':
        setInstagram(valor);
        break;
      case 'endereco':
        setEndereco(valor);
        break;
      default:
        setCamposExtrasSeçao2((prev) => ({ ...prev, [campoId]: valor }));
        break;
    }
  };

  const carregarDadosParaEdicao = (sol) => {
    setInscricaoEmEdicao(sol);
    setInscricaoPendenteDesbloqueio(null);
    setErroEtapa('');

    setNome(sol.nome || '');
    setCpf(aplicarMascaraCpf(sol.cpf || ''));
    setDataNascimento(sol.dataNascimento || '');
    setTelefone(aplicarMascaraTelefone(sol.telefone || ''));
    setEmail(sol.email || '');
    setInstagram(sol.instagram || '');
    setEndereco(sol.endereco || '');
    setCamposExtrasSeçao2(sol.camposExtrasSecao2 || {});
    setFotoPerfilUrl(sol.fotoPerfilUrl || '');
    setNomeResponsavelLegal(sol.nomeResponsavelLegal || '');
    setTelefoneResponsavelLegal(
      aplicarMascaraTelefone(sol.telefoneResponsavelLegal || '')
    );

    setDisponibilidadeSabado(sol.disponibilidadeSabado !== false);
    setDiasUteisDisponiveis(
      Array.isArray(sol.diasUteisDisponiveis) ? sol.diasUteisDisponiveis : []
    );
    setEstilosInteresse(
      Array.isArray(sol.estilosInteresse) && sol.estilosInteresse.length > 0
        ? sol.estilosInteresse
        : [secoesConfig.secao3.estilosDanca?.[0] || 'Forró']
    );

    const mapaRestaurado = { ...respostasPerguntas };
    const outrosRestaurados = {};

    perguntasAtivas.forEach((p) => {
      const det = Array.isArray(sol.perguntasDetalhadas)
        ? sol.perguntasDetalhadas.find((d) => d.id === p.id)
        : null;
      const valorBruto = det?.resposta || sol[p.id] || '';
      if (valorBruto.toLowerCase().startsWith('outro:')) {
        const partes = valorBruto.split(':');
        mapaRestaurado[p.id] = partes[0].trim();
        outrosRestaurados[p.id] = partes.slice(1).join(':').trim();
      } else if (valorBruto && !valorBruto.startsWith('Não se aplica')) {
        mapaRestaurado[p.id] = valorBruto;
      }
    });
    setRespostasPerguntas(mapaRestaurado);
    setOutrosEspecificar(outrosRestaurados);

    const aceitesRest = {};
    (secoesConfig.secao1.aceites || []).forEach((a) => {
      aceitesRest[a.id] = true;
    });
    setAceitesMarcados(aceitesRest);

    const termosRest = {};
    (secoesConfig.secao4.termos || []).forEach((t) => {
      termosRest[t.id] = true;
    });
    setTermosMarcados(termosRest);

    setSenhaAcesso(sol.senhaInicialEscolhida || '');
    setConfirmarSenhaAcesso(sol.senhaInicialEscolhida || '');
  };

  const handleAlterarCpf = async (valorDigitado) => {
    const formatado = aplicarMascaraCpf(valorDigitado);
    setCpf(formatado);

    const nums = limparDigitos(formatado);
    if (nums.length < 11) {
      setInscricaoPendenteDesbloqueio(null);
      return;
    }

    if (inscricaoEmEdicao && limparDigitos(inscricaoEmEdicao.cpf) === nums) {
      return;
    }

    setVerificandoCpf(true);
    setErroEtapa('');
    try {
      const encontrada = await buscarInscricaoExistenteNoEdital(edital.id, formatado);
      if (encontrada) {
        if (encontrada.status !== 'pendente') {
          setErroEtapa(
            `Esta inscrição (${encontrada.protocolo}) já foi avaliada pela coordenação (${
              encontrada.status === 'aprovado' ? 'Aprovada' : 'Encerrada'
            }) e não pode mais ser alterada.`
          );
          setInscricaoPendenteDesbloqueio(null);
        } else {
          setInscricaoPendenteDesbloqueio(encontrada);
          setChaveValidacaoEdicao('');
        }
      } else {
        setInscricaoPendenteDesbloqueio(null);
      }
    } catch (err) {
      console.error('Erro ao consultar CPF:', err);
    } finally {
      setVerificandoCpf(false);
    }
  };

  const handleConfirmarDesbloqueioEdicao = () => {
    if (!inscricaoPendenteDesbloqueio) return;
    const digitado = chaveValidacaoEdicao.trim();
    if (!digitado) {
      setErroEtapa(
        'Informe sua Data de Nascimento ou a Senha cadastrada para liberar a edição.'
      );
      return;
    }

    const bateDataNasc =
      inscricaoPendenteDesbloqueio.dataNascimento &&
      digitado === inscricaoPendenteDesbloqueio.dataNascimento;
    const bateSenha =
      inscricaoPendenteDesbloqueio.senhaInicialEscolhida &&
      digitado === inscricaoPendenteDesbloqueio.senhaInicialEscolhida;

    if (!bateDataNasc && !bateSenha) {
      setErroEtapa(
        'Data de nascimento ou senha não confere com o cadastro. Verifique e tente novamente.'
      );
      return;
    }

    carregarDadosParaEdicao(inscricaoPendenteDesbloqueio);
  };

  const avancarParaEtapa2 = () => {
    setErroEtapa('');
    const pendentes = (secoesConfig.secao1.aceites || []).filter(
      (a) => a.obrigatorio !== false && !aceitesMarcados[a.id]
    );
    if (pendentes.length > 0) {
      setErroEtapa(
        'Marque todas as declarações de ciência obrigatórias acima para prosseguir com a inscrição.'
      );
      return;
    }
    setEtapa(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const avancarParaEtapa3 = async (e) => {
    e.preventDefault();
    setErroEtapa('');

    const campoCpfVisivel = camposSecao2Ativos.some((c) => c.id === 'cpf');
    if (campoCpfVisivel && limparDigitos(cpf).length !== 11) {
      setErroEtapa('Informe um CPF válido com 11 dígitos.');
      return;
    }

    if (inscricaoPendenteDesbloqueio && !inscricaoEmEdicao) {
      setErroEtapa(
        'Já existe uma inscrição para este CPF. Confirme sua data de nascimento ou senha na caixa acima para editar suas informações.'
      );
      return;
    }

    if (dataNascimento && isMenorDe15) {
      setErroEtapa(
        'Conforme o edital, a idade mínima para participar da seleção é de 15 anos.'
      );
      return;
    }

    for (const c of camposSecao2Ativos) {
      if (c.obrigatorio !== false) {
        const val = String(obterValorCampoSecao2(c.id) || '').trim();
        if (!val) {
          setErroEtapa(`Preencha o campo obrigatório: "${c.label}".`);
          return;
        }
      }
    }

    if (!fotoPerfilUrl) {
      setErroEtapa(
        'Por favor, anexe uma foto de perfil nítida para identificação na banca.'
      );
      return;
    }
    if (
      isMenorDe18 &&
      (!nomeResponsavelLegal.trim() || !telefoneResponsavelLegal.trim())
    ) {
      setErroEtapa(
        'Candidatos menores de 18 anos devem informar o nome e contato do responsável legal.'
      );
      return;
    }

    setVerificandoCpf(true);
    try {
      const duplicada = await buscarInscricaoExistenteNoEdital(edital.id, cpf, email);
      if (duplicada && duplicada.id !== inscricaoEmEdicao?.id) {
        if (duplicada.status !== 'pendente') {
          setErroEtapa(
            `Esta inscrição (${duplicada.protocolo}) já foi avaliada e não pode mais ser alterada.`
          );
          return;
        }
        setInscricaoPendenteDesbloqueio(duplicada);
        setErroEtapa(
          `Encontramos sua inscrição (${duplicada.protocolo}). Confirme sua data de nascimento ou senha acima para editar seus dados.`
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      setEtapa(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErroEtapa('Erro ao validar cadastro: ' + err.message);
    } finally {
      setVerificandoCpf(false);
    }
  };

  const avancarParaEtapa4 = (e) => {
    e.preventDefault();
    setErroEtapa('');

    for (const p of perguntasAtivas) {
      if (p.ocultarSeIniciante && isInicianteSemContato) continue;
      const val = (respostasPerguntas[p.id] || '').trim();
      if (p.obrigatoria && !val) {
        setErroEtapa(`Por favor, responda a pergunta: "${p.enunciado}"`);
        return;
      }
      if (val.toLowerCase().startsWith('outro')) {
        const esp = (outrosEspecificar[p.id] || '').trim();
        if (!esp) {
          setErroEtapa(
            `Por favor, especifique a opção "Outro" em: "${p.enunciado}"`
          );
          return;
        }
      }
    }

    if (!disponibilidadeSabado) {
      setErroEtapa(
        'A disponibilidade aos sábados (15h às 20h) é pré-requisito obrigatório do edital.'
      );
      return;
    }
    if (diasUteisDisponiveis.length === 0) {
      setErroEtapa(
        'Selecione pelo menos 1 dia útil disponível (segunda a sexta, das 18h às 21h).'
      );
      return;
    }
    if (estilosInteresse.length === 0) {
      setErroEtapa(
        'Selecione pelo menos um estilo de dança que deseja aprender.'
      );
      return;
    }

    setEtapa(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const dispararEmailComprovante = async (dadosComprovante, isAtualizacao = false) => {
    const assunto = `${
      isAtualizacao ? 'Inscrição Atualizada' : 'Comprovante de Inscrição'
    } (${dadosComprovante.protocolo}) — ${dadosComprovante.editalTitulo}`;

    const corpoTexto = `Olá, ${dadosComprovante.nome}!

${
  isAtualizacao
    ? `Os dados da sua inscrição no processo seletivo "${dadosComprovante.editalTitulo}" foram ATUALIZADOS com sucesso!`
    : `Sua inscrição no processo seletivo "${dadosComprovante.editalTitulo}" do Studio de Dança No Compasso foi confirmada!`
}

Protocolo: ${dadosComprovante.protocolo}
Candidato(a): ${dadosComprovante.nome}
CPF: ${dadosComprovante.cpf}
Dias disponíveis: Sábado (15h às 20h) + ${dadosComprovante.diasUteisDisponiveis.join(', ')}

ATENÇÃO OBRIGATÓRIA — AVALIAÇÃO PRESENCIAL:
Data e Horário: ${dadosComprovante.dataAvaliacaoPresencial}
Local: Studio de Dança No Compasso (Estrada das Placas, 1909 — Rio Branco/AC).
Lembrete: O não comparecimento elimina automaticamente o candidato do processo seletivo.

Obs.: Seu usuário (${dadosComprovante.email}) e senha cadastrados ficarão reservados e serão habilitados somente após a aprovação pela banca avaliadora.`;

    try {
      const resp = await fetch('/api/enviar-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: dadosComprovante.email,
          subject: assunto,
          badge: isAtualizacao
            ? 'Atualização de Cadastro'
            : 'Comprovante Oficial de Inscrição',
          tituloDestaque: dadosComprovante.editalTitulo,
          protocolo: dadosComprovante.protocolo,
          text: corpoTexto,
        }),
      });

      const retorno = await resp.json().catch(() => ({}));

      await addDoc(collection(db, 'comunicados_email'), {
        tipo: isAtualizacao ? 'atualizacao_bolsa' : 'comprovante_bolsa',
        destinatarioEmail: dadosComprovante.email,
        destinatarioNome: dadosComprovante.nome,
        protocolo: dadosComprovante.protocolo,
        assunto,
        mensagem: corpoTexto,
        statusEnvio: resp.ok ? 'enviado' : 'falha',
        erroDetalhe: resp.ok ? '' : retorno.error || '',
        criadoEm: new Date().toISOString(),
      });

      if (resp.ok) {
        setEmailComprovanteEnviado(true);
      }
    } catch (e) {
      console.warn('Aviso ao registrar e-mail de comprovante:', e);
    }
  };

  const handleFinalizarInscricao = async (e) => {
    e.preventDefault();
    setErroEtapa('');

    const termosPendentes = (secoesConfig.secao4.termos || []).filter(
      (t) => t.obrigatorio !== false && !termosMarcados[t.id]
    );
    if (termosPendentes.length > 0) {
      setErroEtapa(
        'Confirme todos os termos obrigatórios antes de enviar sua inscrição.'
      );
      return;
    }
    if (senhaAcesso.length < 6) {
      setErroEtapa(
        'Crie uma senha com pelo menos 6 caracteres (ela ficará reservada e só será habilitada se você for aprovado).'
      );
      return;
    }
    if (senhaAcesso !== confirmarSenhaAcesso) {
      setErroEtapa('As senhas digitadas não coincidem.');
      return;
    }

    setEnviando(true);
    try {
      const isAtualizacao = Boolean(inscricaoEmEdicao?.id);
      const protocolo = isAtualizacao
        ? inscricaoEmEdicao.protocolo
        : `BOLSA-${new Date().getFullYear()}-${Math.floor(
            100000 + Math.random() * 900000
          )}`;

      const respostasConsolidadas = {};
      const perguntasDetalhadas = [];

      perguntasAtivas.forEach((p) => {
        if (p.ocultarSeIniciante && isInicianteSemContato) {
          respostasConsolidadas[p.id] =
            'Não se aplica (Iniciante sem contato prévio)';
          perguntasDetalhadas.push({
            id: p.id,
            enunciado: p.enunciado,
            resposta: 'Não se aplica (Iniciante sem contato prévio)',
          });
          return;
        }

        const bruto = (respostasPerguntas[p.id] || '').trim();
        const esp = (outrosEspecificar[p.id] || '').trim();
        const final =
          bruto.toLowerCase().startsWith('outro') && esp
            ? `${bruto}: ${esp}`
            : bruto;

        respostasConsolidadas[p.id] = final;
        perguntasDetalhadas.push({
          id: p.id,
          enunciado: p.enunciado,
          resposta: final,
        });
      });

      const aceitesDetalhados = (secoesConfig.secao1.aceites || []).map((a) => ({
        id: a.id,
        texto: interpolarTexto(a.texto, mapaVarsTexto),
        marcado: Boolean(aceitesMarcados[a.id]),
      }));

      const termosDetalhados = (secoesConfig.secao4.termos || []).map((t) => ({
        id: t.id,
        titulo: interpolarTexto(t.titulo, mapaVarsTexto),
        texto: interpolarTexto(t.texto, mapaVarsTexto),
        marcado: Boolean(termosMarcados[t.id]),
      }));

      const payloadInscricao = {
        protocolo,
        editalId: edital.id,
        editalTitulo: edital.titulo || 'Edital nº 01/2027 — Bolsas Dança de Salão',
        dataInicioBolsaPrevista: edital.dataInicioBolsa || '2027-01-11',
        dataFimBolsaPrevista: edital.dataFimBolsa || '2028-01-11',
        vigenciaMeses: Number(edital.vigenciaMeses || 12),
        dataAvaliacaoPresencial: dataAvaliacaoTexto,

        // Seção 2
        nome: nome.trim(),
        cpf: cpf.trim(),
        cpfLimpo: limparDigitos(cpf),
        dataNascimento,
        idadeInscricao: idadeCalculada,
        isMenorDe18,
        nomeResponsavelLegal: isMenorDe18 ? nomeResponsavelLegal.trim() : '',
        telefoneResponsavelLegal: isMenorDe18
          ? telefoneResponsavelLegal.trim()
          : '',
        telefone: telefone.trim(),
        email: email.trim().toLowerCase(),
        instagram: instagram.trim(),
        endereco: endereco.trim(),
        camposExtrasSecao2,
        fotoPerfilUrl,

        // Seção 3
        conhecimentoPrevio: respostasConsolidadas.conhecimentoPrevio || '',
        experienciaSalao: respostasConsolidadas.experienciaSalao || '',
        conheceStudio: respostasConsolidadas.conheceStudio || '',
        comoSoube: respostasConsolidadas.comoSoube || '',
        motivacaoStudio: respostasConsolidadas.motivacaoStudio || '',
        comoPodeColaborar: respostasConsolidadas.comoPodeColaborar || '',
        observacoesExtras: respostasConsolidadas.observacoesExtras || '',
        perguntasDetalhadas,

        disponibilidadeSabado,
        diasUteisDisponiveis,
        estilosInteresse,

        // Seção 1 & 4 & Credencial
        aceitesDetalhados,
        termosDetalhados,
        autorizacaoUsoImagem: Boolean(termosMarcados.autorizacaoUsoImagem ?? true),
        cienciaDivergenciaEliminacao: Boolean(
          termosMarcados.cienciaDivergenciaEliminacao ?? true
        ),
        cienciaFaltaEliminacao: Boolean(termosMarcados.cienciaFaltaEliminacao ?? true),
        senhaInicialEscolhida: senhaAcesso,
        acessoPortalHabilitado: false,

        status: 'pendente',
        dataInscricao: isAtualizacao
          ? inscricaoEmEdicao.dataInscricao
          : new Date().toISOString(),
        ...(isAtualizacao ? { ultimaEdicaoEm: new Date().toISOString() } : {}),
      };

      if (isAtualizacao) {
        await updateDoc(
          doc(db, 'solicitacoes_bolsa', inscricaoEmEdicao.id),
          payloadInscricao
        );
      } else {
        await addDoc(collection(db, 'solicitacoes_bolsa'), payloadInscricao);
      }

      await dispararEmailComprovante(payloadInscricao, isAtualizacao);

      setProtocoloGerado(protocolo);
      setEtapa(5);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErroEtapa('Erro ao registrar sua inscrição: ' + err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 flex flex-col">
      <div className="h-1.5 bg-gradient-to-r from-[#4A041C] via-[#D81B60] to-[#4A041C]" />

      <header className="bg-white border-b border-zinc-200 py-4 px-4 print:border-none">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo-studio.png"
              alt="No Compasso"
              className="h-12 object-contain"
            />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#D81B60] block">
                Processo Seletivo de Bolsistas
              </span>
              <h1 className="text-base sm:text-xl font-bold uppercase font-condensed text-[#4A041C] leading-none">
                No Compasso Studio de Dança
              </h1>
            </div>
          </div>

          {inscricaoEmEdicao && etapa <= 4 && (
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
              Editando: {inscricaoEmEdicao.protocolo}
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8">
        {statusEdital === 'carregando' && (
          <div className="bg-white p-10 rounded-3xl border border-zinc-200 text-center text-sm text-zinc-500">
            Carregando informações do Edital...
          </div>
        )}

        {(statusEdital === 'invalido' || statusEdital === 'encerrado') && (
          <div className="bg-white p-8 rounded-3xl border border-red-200 shadow-sm text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <Lock size={28} />
            </div>
            <h2 className="text-2xl font-bold uppercase font-condensed text-zinc-900">
              {statusEdital === 'encerrado'
                ? 'Período de Inscrições Encerrado'
                : 'Edital não encontrado'}
            </h2>
            <p className="text-sm text-zinc-600 max-w-md mx-auto">
              {statusEdital === 'encerrado'
                ? 'As inscrições para este processo seletivo já foram encerradas (não é mais possível inscrever-se ou editar dados).'
                : 'Verifique o link recebido ou entre em contato com a direção do Studio.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#4A041C] px-6 py-3 text-xs font-bold uppercase text-white"
            >
              Voltar ao Início
            </button>
          </div>
        )}

        {statusEdital === 'aberto' && (
          <div className="space-y-6">
            {etapa <= 4 && (
              <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs">
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { num: 1, label: '1. Edital & Regras' },
                    { num: 2, label: '2. Dados Pessoais' },
                    { num: 3, label: '3. Dança & Horários' },
                    { num: 4, label: '4. Confirmação' },
                  ].map((step) => {
                    const ativo = etapa === step.num;
                    const concluido = etapa > step.num;
                    return (
                      <div
                        key={step.num}
                        className={`py-2 px-1 rounded-xl text-[11px] font-bold uppercase transition ${
                          ativo
                            ? 'bg-[#4A041C] text-white shadow-xs'
                            : concluido
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-zinc-100 text-zinc-400'
                        }`}
                      >
                        {step.label}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {erroEtapa && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-300 text-xs font-bold text-red-800 flex items-center gap-2.5">
                <AlertTriangle size={18} className="shrink-0 text-red-600" />
                <span>{erroEtapa}</span>
              </div>
            )}

            {/* =============================================================== */}
            {/* SEÇÃO 1: EDITAL & ACEITE                                        */}
            {/* =============================================================== */}
            {etapa === 1 && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-zinc-200 shadow-sm space-y-6">
                <div className="border-b border-zinc-200 pb-4">
                  <span className="px-3 py-1 rounded-full bg-[#D81B60] text-white text-[10px] font-bold uppercase tracking-wider">
                    {secoesConfig.secao1.tituloEtapa}
                  </span>
                  <h2 className="text-2xl font-bold uppercase font-condensed text-[#4A041C] mt-2 flex items-center gap-2">
                    <FileText size={22} className="text-[#D81B60]" />{' '}
                    {edital?.titulo || 'Edital nº 01/2027 — Seleção de Bolsistas'}
                  </h2>
                </div>

                <div className="p-5 rounded-2xl bg-zinc-50 border border-zinc-200 text-sm text-zinc-800 leading-relaxed whitespace-pre-line space-y-3">
                  {edital?.textoEdital || TEXTO_EDITAL_PADRAO}

                  <div className="pt-4 mt-4 border-t border-zinc-200 flex flex-col sm:flex-row gap-3">
                    <a
                      href="https://wa.me/5568999816141"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition"
                    >
                      <Phone size={15} /> Dúvidas WhatsApp: (68) 99981-6141
                    </a>
                    <a
                      href="https://instagram.com/nocompasso.acre"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:brightness-110 px-4 py-2.5 text-xs font-bold text-white transition"
                    >
                      <Instagram size={15} /> Instagram: @nocompasso.acre
                    </a>
                  </div>

                  <p className="text-xs font-bold text-[#4A041C] pt-2">
                    Atenciosamente, Direção - Studio de Dança No Compasso
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-pink-50/70 border border-[#D81B60]/30 space-y-3">
                  <p className="text-xs font-bold uppercase text-[#4A041C]">
                    {secoesConfig.secao1.tituloBloco}
                  </p>

                  {(secoesConfig.secao1.aceites || []).map((aceite) => (
                    <label
                      key={aceite.id}
                      className="flex items-start gap-2.5 text-xs text-zinc-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(aceitesMarcados[aceite.id])}
                        onChange={() => toggleAceite(aceite.id)}
                        className="mt-0.5 accent-[#D81B60]"
                      />
                      <span>
                        {interpolarTexto(aceite.texto, mapaVarsTexto)}{' '}
                        {aceite.obrigatorio === false && (
                          <span className="text-zinc-500">(Opcional)</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={avancarParaEtapa2}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#4A041C] hover:bg-[#D81B60] py-3.5 text-xs font-bold uppercase tracking-wider text-white transition shadow-md"
                >
                  {secoesConfig.secao1.textoBotaoAvancar} <ArrowRight size={16} />
                </button>
              </div>
            )}

            {/* =============================================================== */}
            {/* SEÇÃO 2: DADOS PESSOAIS, FOTO & DESBLOQUEIO DE EDIÇÃO           */}
            {/* =============================================================== */}
            {etapa === 2 && (
              <form
                onSubmit={avancarParaEtapa3}
                className="bg-white p-6 sm:p-8 rounded-3xl border border-zinc-200 shadow-sm space-y-5"
              >
                <div className="border-b border-zinc-200 pb-4">
                  <span className="px-3 py-1 rounded-full bg-[#D81B60] text-white text-[10px] font-bold uppercase tracking-wider">
                    {secoesConfig.secao2.tituloEtapa}
                  </span>
                  <h2 className="text-2xl font-bold uppercase font-condensed text-[#4A041C] mt-2 flex items-center gap-2">
                    <User size={22} className="text-[#D81B60]" />{' '}
                    {secoesConfig.secao2.tituloBloco}
                  </h2>
                </div>

                {inscricaoEmEdicao && (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-950 flex items-center gap-2.5">
                    <Edit3 size={18} className="text-emerald-700 shrink-0" />
                    <span>
                      <strong>Modo de Edição Ativado ({inscricaoEmEdicao.protocolo}):</strong>{' '}
                      Altere qualquer informação desejada nas próximas etapas e confirme ao final para atualizar seu cadastro.
                    </span>
                  </div>
                )}

                {inscricaoPendenteDesbloqueio && !inscricaoEmEdicao && (
                  <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <KeyRound size={20} className="text-amber-700 shrink-0 mt-0.5" />
                      <div className="text-xs text-amber-950">
                        <strong className="uppercase block">
                          Você já possui inscrição registrada neste edital (Protocolo:{' '}
                          {inscricaoPendenteDesbloqueio.protocolo})!
                        </strong>
                        <p className="mt-1">
                          Como o edital ainda está aberto, você pode{' '}
                          <strong>editar suas informações</strong>. Para sua segurança, informe
                          sua <strong>Data de Nascimento</strong> ou a <strong>Senha</strong>{' '}
                          criada na inscrição:
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Ex: 2000-03-25 ou sua senha..."
                        value={chaveValidacaoEdicao}
                        onChange={(e) => setChaveValidacaoEdicao(e.target.value)}
                        className="flex-1 rounded-xl border border-amber-400 bg-white px-3 py-2 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={handleConfirmarDesbloqueioEdicao}
                        className="rounded-xl bg-[#4A041C] hover:bg-[#D81B60] px-4 py-2 text-xs font-bold uppercase text-white transition"
                      >
                        Carregar & Editar Meus Dados
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-zinc-50 border border-zinc-200">
                  <div className="w-24 h-24 rounded-2xl bg-zinc-200 border-2 border-dashed border-zinc-400 flex items-center justify-center overflow-hidden shrink-0">
                    {fotoPerfilUrl ? (
                      <img
                        src={fotoPerfilUrl}
                        alt="Foto"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Camera size={28} className="text-zinc-400" />
                    )}
                  </div>
                  <div className="space-y-1.5 text-center sm:text-left">
                    <p className="text-xs font-bold uppercase text-zinc-800">
                      {secoesConfig.secao2.tituloFoto} *
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {secoesConfig.secao2.descricaoFoto}
                    </p>
                    <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#4A041C] hover:bg-[#D81B60] px-4 py-2 text-xs font-bold uppercase text-white cursor-pointer transition">
                      <Camera size={14} />
                      {fotoPerfilUrl ? 'Trocar Foto' : 'Selecionar Foto'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          processarFotoPerfil(e.target.files[0], setFotoPerfilUrl)
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {camposSecao2Ativos.map((campo) => {
                    const larguraTotal =
                      campo.id === 'endereco' || campo.tipo === 'textarea';
                    const valorCampo = obterValorCampoSecao2(campo.id);

                    return (
                      <div
                        key={campo.id}
                        className={larguraTotal ? 'sm:col-span-2' : ''}
                      >
                        <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                          {campo.label} {campo.obrigatorio !== false ? '*' : '(Opcional)'}
                        </label>

                        {campo.id === 'cpf' ? (
                          <>
                            <input
                              type="text"
                              required={campo.obrigatorio !== false}
                              maxLength={14}
                              placeholder={campo.placeholder || '000.000.000-00'}
                              value={valorCampo}
                              onChange={(e) =>
                                atualizarValorCampoSecao2('cpf', e.target.value)
                              }
                              className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-mono"
                            />
                            {verificandoCpf && (
                              <span className="block mt-1 text-[10px] text-zinc-500">
                                Verificando cadastro...
                              </span>
                            )}
                          </>
                        ) : campo.id === 'dataNascimento' ? (
                          <>
                            <input
                              type="date"
                              required={campo.obrigatorio !== false}
                              value={valorCampo}
                              onChange={(e) =>
                                atualizarValorCampoSecao2(
                                  'dataNascimento',
                                  e.target.value
                                )
                              }
                              className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                            />
                            {idadeCalculada !== null && (
                              <span
                                className={`block mt-1 text-[11px] font-bold ${
                                  isMenorDe15
                                    ? 'text-red-600'
                                    : isMenorDe18
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                Idade: {idadeCalculada} anos{' '}
                                {isMenorDe15
                                  ? '(Idade mínima exigida: 15 anos)'
                                  : isMenorDe18
                                  ? '(Menor de 18: informe o responsável abaixo)'
                                  : ''}
                              </span>
                            )}
                          </>
                        ) : campo.id === 'telefone' ? (
                          <input
                            type="text"
                            required={campo.obrigatorio !== false}
                            maxLength={15}
                            placeholder={campo.placeholder || '(00) 00000-0000'}
                            value={valorCampo}
                            onChange={(e) =>
                              atualizarValorCampoSecao2('telefone', e.target.value)
                            }
                            className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                          />
                        ) : campo.id === 'email' ? (
                          <input
                            type="email"
                            required={campo.obrigatorio !== false}
                            placeholder={campo.placeholder || 'seuemail@exemplo.com'}
                            value={valorCampo}
                            onChange={(e) =>
                              atualizarValorCampoSecao2('email', e.target.value)
                            }
                            className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                          />
                        ) : campo.tipo === 'textarea' ? (
                          <textarea
                            rows="2"
                            required={campo.obrigatorio !== false}
                            placeholder={campo.placeholder || ''}
                            value={valorCampo}
                            onChange={(e) =>
                              atualizarValorCampoSecao2(campo.id, e.target.value)
                            }
                            className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                          />
                        ) : (
                          <input
                            type="text"
                            required={campo.obrigatorio !== false}
                            placeholder={campo.placeholder || ''}
                            value={valorCampo}
                            onChange={(e) =>
                              atualizarValorCampoSecao2(campo.id, e.target.value)
                            }
                            className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {isMenorDe18 && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
                    <p className="text-xs font-bold uppercase text-amber-950">
                      Dados do Responsável Legal (Obrigatório para menores de 18 anos)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Nome completo do Pai / Mãe / Responsável"
                        value={nomeResponsavelLegal}
                        onChange={(e) => setNomeResponsavelLegal(e.target.value)}
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs"
                      />
                      <input
                        type="text"
                        required
                        maxLength={15}
                        placeholder="WhatsApp do Responsável"
                        value={telefoneResponsavelLegal}
                        onChange={(e) =>
                          setTelefoneResponsavelLegal(
                            aplicarMascaraTelefone(e.target.value)
                          )
                        }
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEtapa(1)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 px-5 py-3 text-xs font-bold uppercase text-zinc-700 hover:bg-zinc-100"
                  >
                    <ArrowLeft size={15} /> Voltar
                  </button>
                  <button
                    type="submit"
                    disabled={verificandoCpf}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[#4A041C] hover:bg-[#D81B60] py-3 text-xs font-bold uppercase text-white transition disabled:opacity-60"
                  >
                    {secoesConfig.secao2.textoBotaoAvancar} <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            )}

            {/* =============================================================== */}
            {/* SEÇÃO 3: PERGUNTAS DINÂMICAS & DISPONIBILIDADE                  */}
            {/* =============================================================== */}
            {etapa === 3 && (
              <form
                onSubmit={avancarParaEtapa4}
                className="bg-white p-6 sm:p-8 rounded-3xl border border-zinc-200 shadow-sm space-y-5"
              >
                <div className="border-b border-zinc-200 pb-4">
                  <span className="px-3 py-1 rounded-full bg-[#D81B60] text-white text-[10px] font-bold uppercase tracking-wider">
                    {secoesConfig.secao3.tituloEtapa}
                  </span>
                  <h2 className="text-2xl font-bold uppercase font-condensed text-[#4A041C] mt-2 flex items-center gap-2">
                    <Music size={22} className="text-[#D81B60]" />{' '}
                    {secoesConfig.secao3.tituloBloco}
                  </h2>
                </div>

                <div className="space-y-4">
                  {perguntasAtivas.map((p) => {
                    if (p.ocultarSeIniciante && isInicianteSemContato) {
                      return null;
                    }

                    const valorAtual = respostasPerguntas[p.id] || '';
                    const marcouOutro = valorAtual.toLowerCase().startsWith('outro');

                    return (
                      <div key={p.id} className="space-y-2">
                        <label className="block text-xs font-bold uppercase text-zinc-700">
                          {p.enunciado} {p.obrigatoria ? '*' : '(Opcional)'}
                        </label>

                        {p.tipo === 'select' ? (
                          <select
                            required={p.obrigatoria}
                            value={valorAtual}
                            onChange={(e) =>
                              setRespostasPerguntas((prev) => ({
                                ...prev,
                                [p.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-semibold"
                          >
                            {(p.opcoes || []).map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        ) : p.tipo === 'textarea' ? (
                          <textarea
                            rows="2"
                            required={p.obrigatoria}
                            placeholder={p.placeholder || 'Digite sua resposta...'}
                            value={valorAtual}
                            onChange={(e) =>
                              setRespostasPerguntas((prev) => ({
                                ...prev,
                                [p.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                          />
                        ) : (
                          <input
                            type="text"
                            required={p.obrigatoria}
                            placeholder={p.placeholder || 'Digite sua resposta...'}
                            value={valorAtual}
                            onChange={(e) =>
                              setRespostasPerguntas((prev) => ({
                                ...prev,
                                [p.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                          />
                        )}

                        {marcouOutro && (
                          <div className="pl-3 border-l-2 border-[#D81B60]">
                            <input
                              type="text"
                              required
                              placeholder="Especifique aqui..."
                              value={outrosEspecificar[p.id] || ''}
                              onChange={(e) =>
                                setOutrosEspecificar((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-[#D81B60]/50 bg-pink-50/40 p-2.5 text-sm"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="p-4 rounded-2xl bg-cyan-50/70 border border-cyan-300 space-y-3">
                  <p className="text-xs font-bold uppercase text-cyan-950">
                    {secoesConfig.secao3.tituloDisponibilidade} *
                  </p>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-cyan-200 text-xs font-bold text-zinc-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={disponibilidadeSabado}
                      onChange={(e) => setDisponibilidadeSabado(e.target.checked)}
                      className="accent-[#4A041C]"
                    />
                    <span>{secoesConfig.secao3.textoSabado}</span>
                  </label>

                  <div>
                    <span className="block text-[11px] font-bold uppercase text-cyan-900 mb-1.5">
                      {secoesConfig.secao3.textoDiasUteis}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {(secoesConfig.secao3.diasUteisOpcoes || []).map((dia) => {
                        const marcado = diasUteisDisponiveis.includes(dia);
                        return (
                          <button
                            type="button"
                            key={dia}
                            onClick={() => toggleDiaUtil(dia)}
                            className={`py-2 px-3 rounded-xl text-xs font-bold border text-left transition ${
                              marcado
                                ? 'bg-[#4A041C] text-white border-[#4A041C]'
                                : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
                            }`}
                          >
                            {marcado ? '✓ ' : '+ '} {dia}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1.5">
                    {secoesConfig.secao3.tituloEstilos} *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(secoesConfig.secao3.estilosDanca || []).map((est) => {
                      const sel = estilosInteresse.includes(est);
                      return (
                        <button
                          type="button"
                          key={est}
                          onClick={() => toggleEstilo(est)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                            sel
                              ? 'bg-[#D81B60] text-white border-[#D81B60]'
                              : 'bg-zinc-50 text-zinc-700 border-zinc-300 hover:bg-zinc-100'
                          }`}
                        >
                          {est}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEtapa(2)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 px-5 py-3 text-xs font-bold uppercase text-zinc-700 hover:bg-zinc-100"
                  >
                    <ArrowLeft size={15} /> Voltar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[#4A041C] hover:bg-[#D81B60] py-3 text-xs font-bold uppercase text-white transition"
                  >
                    {secoesConfig.secao3.textoBotaoAvancar} <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            )}

            {/* =============================================================== */}
            {/* SEÇÃO 4: CONFIRMAÇÕES NECESSÁRIAS & RESERVA DE SENHA            */}
            {/* =============================================================== */}
            {etapa === 4 && (
              <form
                onSubmit={handleFinalizarInscricao}
                autoComplete="off"
                className="bg-white p-6 sm:p-8 rounded-3xl border border-zinc-200 shadow-sm space-y-5"
              >
                <div className="border-b border-zinc-200 pb-4">
                  <span className="px-3 py-1 rounded-full bg-[#D81B60] text-white text-[10px] font-bold uppercase tracking-wider">
                    {secoesConfig.secao4.tituloEtapa}
                  </span>
                  <h2 className="text-2xl font-bold uppercase font-condensed text-[#4A041C] mt-2 flex items-center gap-2">
                    <ShieldCheck size={22} className="text-[#D81B60]" />{' '}
                    {secoesConfig.secao4.tituloBloco}
                  </h2>
                </div>

                <div className="space-y-3 p-4 rounded-2xl bg-zinc-50 border border-zinc-200">
                  {(secoesConfig.secao4.termos || []).map((termo) => (
                    <label
                      key={termo.id}
                      className="flex items-start gap-2.5 text-xs text-zinc-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        required={termo.obrigatorio !== false}
                        checked={Boolean(termosMarcados[termo.id])}
                        onChange={() => toggleTermo(termo.id)}
                        className="mt-0.5 accent-[#D81B60]"
                      />
                      <span>
                        {termo.titulo && (
                          <strong>
                            {interpolarTexto(termo.titulo, mapaVarsTexto)}:{' '}
                          </strong>
                        )}
                        {interpolarTexto(termo.texto, mapaVarsTexto)}{' '}
                        {termo.obrigatorio === false && (
                          <span className="text-zinc-500">(Opcional)</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-300 space-y-3">
                  <p className="text-xs font-bold uppercase text-[#4A041C] flex items-center gap-1.5">
                    <Lock size={14} className="text-[#D81B60]" />{' '}
                    {secoesConfig.secao4.tituloCredencial}
                  </p>
                  <p className="text-[11px] text-zinc-700 leading-relaxed">
                    {interpolarTexto(
                      secoesConfig.secao4.descricaoCredencial,
                      mapaVarsTexto
                    )}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative">
                      <input
                        type={mostrarSenha ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        placeholder="Crie uma senha (mín. 6 dígitos)"
                        value={senhaAcesso}
                        onChange={(e) => setSenhaAcesso(e.target.value)}
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 pr-10 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setMostrarSenha((prev) => !prev)}
                        className="absolute right-3 top-2.5 text-zinc-500"
                      >
                        {mostrarSenha ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>

                    <input
                      type={mostrarSenha ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      placeholder="Confirme sua senha"
                      value={confirmarSenhaAcesso}
                      onChange={(e) => setConfirmarSenhaAcesso(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEtapa(3)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 px-5 py-3 text-xs font-bold uppercase text-zinc-700 hover:bg-zinc-100"
                  >
                    <ArrowLeft size={15} /> Voltar
                  </button>
                  <button
                    type="submit"
                    disabled={enviando}
                    className="flex-1 rounded-xl bg-gradient-to-r from-[#4A041C] to-[#D81B60] py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:brightness-110 transition shadow-md"
                  >
                    {enviando
                      ? 'Salvando...'
                      : inscricaoEmEdicao
                      ? 'Salvar Alterações da Inscrição'
                      : secoesConfig.secao4.textoBotaoConcluir}
                  </button>
                </div>
              </form>
            )}

            {/* =============================================================== */}
            {/* SEÇÃO 5: COMPROVANTE DE INSCRIÇÃO                               */}
            {/* =============================================================== */}
            {etapa === 5 && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-emerald-300 shadow-md space-y-6">
                <div className="text-center space-y-2 border-b border-zinc-200 pb-5">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 size={36} />
                  </div>
                  <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold uppercase">
                    {inscricaoEmEdicao
                      ? 'Dados da Inscrição Atualizados com Sucesso'
                      : 'Inscrição Registrada com Sucesso'}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold uppercase font-condensed text-[#4A041C]">
                    Comprovante de Inscrição — Seleção de Bolsistas
                  </h2>
                  <p className="text-xs font-mono font-bold text-zinc-600">
                    Protocolo:{' '}
                    <span className="text-[#D81B60] text-sm">{protocoloGerado}</span>
                  </p>
                  {emailComprovanteEnviado && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      <Mail size={14} /> Comprovante enviado para {email}
                    </p>
                  )}
                </div>

                <div className="p-5 rounded-2xl bg-amber-100 border-2 border-amber-500 text-amber-950 shadow-sm animate-pulse space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-red-700">
                    <AlertTriangle size={18} className="shrink-0" />
                    <span>ATENÇÃO OBRIGATÓRIA — NÃO FALTE!</span>
                  </div>
                  <p className="text-sm sm:text-base font-bold text-zinc-900 flex items-center gap-2">
                    <Calendar size={18} className="text-[#D81B60] shrink-0" />
                    Avaliação Presencial: {dataAvaliacaoTexto}
                  </p>
                  <p className="text-xs font-semibold text-amber-950 flex items-center gap-2">
                    <Clock size={16} className="text-amber-800 shrink-0" />
                    Local: Studio de Dança No Compasso (Estrada das Placas, 1909 — Rio Branco/AC). O não comparecimento elimina automaticamente o candidato do certame.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 p-4 rounded-2xl bg-zinc-50 border border-zinc-200 text-xs">
                  {fotoPerfilUrl && (
                    <img
                      src={fotoPerfilUrl}
                      alt={nome}
                      className="w-24 h-24 rounded-2xl object-cover border border-zinc-300 shrink-0"
                    />
                  )}
                  <div className="space-y-1.5 flex-1">
                    <p>
                      <strong className="text-zinc-500 uppercase">Candidato(a):</strong>{' '}
                      <span className="font-bold text-zinc-900 text-sm">{nome}</span>
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">CPF:</strong> {cpf} •{' '}
                      <strong className="text-zinc-500 uppercase">Idade:</strong>{' '}
                      {idadeCalculada} anos
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">Contato:</strong>{' '}
                      {telefone} • {email}
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">Instagram:</strong>{' '}
                      {instagram}
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">
                        Dias Disponíveis:
                      </strong>{' '}
                      Sábado (15h–20h) + {diasUteisDisponiveis.join(', ')}
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">
                        Status do Acesso:
                      </strong>{' '}
                      <span className="font-bold text-amber-700">
                        Aguardando aprovação presencial (será habilitado após aprovação)
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 print:hidden">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[#4A041C] hover:bg-[#2D0210] py-3 text-xs font-bold uppercase text-white transition"
                  >
                    <Printer size={16} /> Imprimir / Salvar Comprovante (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="rounded-xl border border-zinc-300 px-5 py-3 text-xs font-bold uppercase text-zinc-700 hover:bg-zinc-100"
                  >
                    Concluir
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
