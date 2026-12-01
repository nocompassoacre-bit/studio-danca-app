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

export const SECAO1_TERMOS_PADRAO = [
  {
    id: 'aceiteLeituraEdital',
    texto:
      'Declaro que li integralmente o Edital e estou ciente da duração da bolsa (12 meses) e da avaliação presencial obrigatória na data informada acima.',
    obrigatoria: true,
  },
  {
    id: 'aceiteFrentesDuplas',
    texto:
      'Estou ciente de que a atuação é obrigatoriamente dupla: auxílio nas turmas regulares de Dança de Salão E composição do elenco da Mostra de Dança do Studio, com ensaios iniciando na semana seguinte ao encontro presencial.',
    obrigatoria: true,
  },
  {
    id: 'aceiteHorariosObrigatorios',
    texto:
      'Confirmo que possuo disponibilidade aos sábados (15h às 20h), em pelo menos um dia útil (18h às 21h), tenho 15 anos ou mais e arcarei com minha própria locomoção.',
    obrigatoria: true,
  },
];

export const SECAO2_CAMPOS_PADRAO = [];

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
    placeholder:
      'Ex: organização, pontualidade, acolhimento aos alunos iniciantes, redes sociais, dedicação aos ensaios...',
  },
  {
    id: 'observacoesExtras',
    enunciado: 'Alguma restrição física, lesão ou observação importante? (Opcional)',
    tipo: 'text',
    obrigatoria: false,
    placeholder: 'Se não houver, deixe em branco',
  },
];

export const SECAO4_TERMOS_PADRAO = [
  {
    id: 'autorizacaoUsoImagem',
    titulo: 'Autorização de Uso de Imagem e Voz',
    texto:
      'Autorizo o Studio de Dança No Compasso a utilizar minha imagem e voz em fotos e vídeos captados durante o processo seletivo, aulas, ensaios e apresentações da Mostra de Dança para fins institucionais e de divulgação.',
    obrigatoria: true,
  },
  {
    id: 'cienciaDivergenciaEliminacao',
    titulo: 'Ciência de Veracidade e Desclassificação',
    texto:
      'Declaro que todas as informações prestadas são verdadeiras e estou ciente de que qualquer divergência constatada acarretará minha eliminação imediata do certame ou cancelamento da bolsa.',
    obrigatoria: true,
  },
  {
    id: 'cienciaFaltaEliminacao',
    titulo: 'Compromisso com a Avaliação Presencial',
    texto:
      'Estou ciente de que devo comparecer presencialmente na data e horário da avaliação estipulados no edital, sob pena de eliminação automática em caso de falta.',
    obrigatoria: true,
  },
];

const ESTILOS_DANCA = [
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

const DIAS_UTEIS_OPCOES = [
  'Segunda-feira (18h às 21h)',
  'Terça-feira (18h às 21h)',
  'Quarta-feira (18h às 21h)',
  'Quinta-feira (18h às 21h)',
  'Sexta-feira (18h às 21h)',
];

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
  const [etapa, setEtapa] = useState(1);

  const [inscricaoEmEdicao, setInscricaoEmEdicao] = useState(null);
  const [inscricaoPendenteDesbloqueio, setInscricaoPendenteDesbloqueio] = useState(null);
  const [chaveValidacaoEdicao, setChaveValidacaoEdicao] = useState('');

  // SEÇÃO 1: Termos dinâmicos de ciência do Edital
  const [aceitesSecao1, setAceitesSecao1] = useState({});

  // SEÇÃO 2: Dados Pessoais & Campos dinâmicos extras
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [instagram, setInstagram] = useState('');
  const [endereco, setEndereco] = useState('');
  const [fotoPerfilUrl, setFotoPerfilUrl] = useState('');
  const [nomeResponsavelLegal, setNomeResponsavelLegal] = useState('');
  const [telefoneResponsavelLegal, setTelefoneResponsavelLegal] = useState('');
  const [respostasSecao2, setRespostasSecao2] = useState({});
  const [outrosSecao2, setOutrosSecao2] = useState({});

  // SEÇÃO 3: Respostas dinâmicas & Disponibilidade
  const [respostasPerguntas, setRespostasPerguntas] = useState({});
  const [outrosEspecificar, setOutrosEspecificar] = useState({});
  const [disponibilidadeSabado, setDisponibilidadeSabado] = useState(true);
  const [diasUteisDisponiveis, setDiasUteisDisponiveis] = useState([]);
  const [estilosInteresse, setEstilosInteresse] = useState(['Forró']);

  // SEÇÃO 4: Termos dinâmicos & Credencial
  const [aceitesSecao4, setAceitesSecao4] = useState({});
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

        // Inicializa estados da Seção 1
        const termosS1 =
          Array.isArray(dados.secao1Termos) && dados.secao1Termos.length > 0
            ? dados.secao1Termos
            : SECAO1_TERMOS_PADRAO;
        const initS1 = {};
        termosS1.forEach((t) => {
          initS1[t.id] = false;
        });
        setAceitesSecao1(initS1);

        // Inicializa campos extras da Seção 2
        const camposS2 = Array.isArray(dados.secao2Campos)
          ? dados.secao2Campos
          : SECAO2_CAMPOS_PADRAO;
        const initS2 = {};
        camposS2.forEach((c) => {
          if (c.tipo === 'select' && Array.isArray(c.opcoes) && c.opcoes.length > 0) {
            initS2[c.id] = c.opcoes[0];
          } else {
            initS2[c.id] = '';
          }
        });
        setRespostasSecao2(initS2);

        // Inicializa perguntas da Seção 3
        const listaPergs =
          Array.isArray(dados.perguntas) && dados.perguntas.length > 0
            ? dados.perguntas
            : PERGUNTAS_PADRAO_EDITAL;

        const iniciais = {};
        listaPergs.forEach((p) => {
          if (p.tipo === 'select' && Array.isArray(p.opcoes) && p.opcoes.length > 0) {
            iniciais[p.id] = p.opcoes[0];
          } else {
            iniciais[p.id] = '';
          }
        });
        setRespostasPerguntas(iniciais);

        // Inicializa termos da Seção 4
        const termosS4 =
          Array.isArray(dados.secao4Termos) && dados.secao4Termos.length > 0
            ? dados.secao4Termos
            : SECAO4_TERMOS_PADRAO;
        const initS4 = {};
        termosS4.forEach((t) => {
          initS4[t.id] = false;
        });
        setAceitesSecao4(initS4);

        setStatusEdital(dados.status === 'encerrado' ? 'encerrado' : 'aberto');
      } catch (err) {
        console.error('Erro ao carregar edital:', err);
        setStatusEdital('invalido');
      }
    };
    carregarEdital();
  }, [editalId]);

  const termosSecao1Ativos =
    Array.isArray(edital?.secao1Termos) && edital.secao1Termos.length > 0
      ? edital.secao1Termos
      : SECAO1_TERMOS_PADRAO;

  const camposSecao2Ativos = Array.isArray(edital?.secao2Campos)
    ? edital.secao2Campos
    : SECAO2_CAMPOS_PADRAO;

  const perguntasAtivas =
    Array.isArray(edital?.perguntas) && edital.perguntas.length > 0
      ? edital.perguntas
      : PERGUNTAS_PADRAO_EDITAL;

  const termosSecao4Ativos =
    Array.isArray(edital?.secao4Termos) && edital.secao4Termos.length > 0
      ? edital.secao4Termos
      : SECAO4_TERMOS_PADRAO;

  const configSecao3 = {
    exibirSabado: edital?.secao3Config?.exibirSabado !== false,
    textoSabado:
      edital?.secao3Config?.textoSabado || 'Sábado (15h às 20h) — Obrigatório',
    exibirDiasUteis: edital?.secao3Config?.exibirDiasUteis !== false,
    textoDiasUteis:
      edital?.secao3Config?.textoDiasUteis ||
      'Marque os dias úteis que você tem livre das 18h às 21h (mínimo 1 dia):',
    exibirEstilos: edital?.secao3Config?.exibirEstilos !== false,
    textoEstilos:
      edital?.secao3Config?.textoEstilos ||
      'Estilos de Dança de Salão que mais quer aprender *',
  };

  const nivelAtual = String(respostasPerguntas.conhecimentoPrevio || '');
  const isInicianteSemContato =
    nivelAtual.toLowerCase().includes('iniciante') ||
    nivelAtual.toLowerCase().includes('nunca fiz');

  const idadeCalculada = calcularIdade(dataNascimento);
  const isMenorDe15 = idadeCalculada !== null && idadeCalculada < 15;
  const isMenorDe18 = idadeCalculada !== null && idadeCalculada >= 15 && idadeCalculada < 18;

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
    setFotoPerfilUrl(sol.fotoPerfilUrl || '');
    setNomeResponsavelLegal(sol.nomeResponsavelLegal || '');
    setTelefoneResponsavelLegal(
      aplicarMascaraTelefone(sol.telefoneResponsavelLegal || '')
    );

    // Restaura campos extras da Seção 2
    const mapaS2Restaurado = { ...respostasSecao2 };
    const outrosS2Restaurados = {};
    camposSecao2Ativos.forEach((c) => {
      const det = Array.isArray(sol.secao2RespostasDetalhadas)
        ? sol.secao2RespostasDetalhadas.find((d) => d.id === c.id)
        : null;
      const valorBruto = det?.resposta || sol[c.id] || '';
      if (valorBruto.toLowerCase().startsWith('outro:')) {
        const partes = valorBruto.split(':');
        mapaS2Restaurado[c.id] = partes[0].trim();
        outrosS2Restaurados[c.id] = partes.slice(1).join(':').trim();
      } else if (valorBruto) {
        mapaS2Restaurado[c.id] = valorBruto;
      }
    });
    setRespostasSecao2(mapaS2Restaurado);
    setOutrosSecao2(outrosS2Restaurados);

    setDisponibilidadeSabado(sol.disponibilidadeSabado !== false);
    setDiasUteisDisponiveis(
      Array.isArray(sol.diasUteisDisponiveis) ? sol.diasUteisDisponiveis : []
    );
    setEstilosInteresse(
      Array.isArray(sol.estilosInteresse) && sol.estilosInteresse.length > 0
        ? sol.estilosInteresse
        : ['Forró']
    );

    // Restaura perguntas da Seção 3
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

    // Marca termos da Seção 4 como aceitos na edição
    const s4Marcados = {};
    termosSecao4Ativos.forEach((t) => {
      s4Marcados[t.id] = true;
    });
    setAceitesSecao4(s4Marcados);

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
      setErroEtapa('Informe sua Data de Nascimento ou a Senha cadastrada para liberar a edição.');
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
    const faltaMarcar = termosSecao1Ativos.some(
      (t) => t.obrigatoria !== false && !aceitesSecao1[t.id]
    );
    if (faltaMarcar) {
      setErroEtapa('Marque todas as declarações de ciência obrigatórias acima para prosseguir.');
      return;
    }
    setEtapa(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const avancarParaEtapa3 = async (e) => {
    e.preventDefault();
    setErroEtapa('');

    if (limparDigitos(cpf).length !== 11) {
      setErroEtapa('Informe um CPF válido com 11 dígitos.');
      return;
    }

    if (inscricaoPendenteDesbloqueio && !inscricaoEmEdicao) {
      setErroEtapa(
        'Já existe uma inscrição para este CPF. Confirme sua data de nascimento ou senha na caixa acima para editar suas informações.'
      );
      return;
    }

    if (isMenorDe15) {
      setErroEtapa('Conforme o edital, a idade mínima para participar da seleção é de 15 anos.');
      return;
    }
    if (!fotoPerfilUrl) {
      setErroEtapa('Por favor, anexe uma foto de perfil nítida para identificação na banca.');
      return;
    }
    if (isMenorDe18 && (!nomeResponsavelLegal.trim() || !telefoneResponsavelLegal.trim())) {
      setErroEtapa('Candidatos menores de 18 anos devem informar o nome e contato do responsável legal.');
      return;
    }

    // Valida campos extras da Seção 2
    for (const c of camposSecao2Ativos) {
      const val = (respostasSecao2[c.id] || '').trim();
      if (c.obrigatoria && !val) {
        setErroEtapa(`Por favor, responda o campo: "${c.enunciado}"`);
        return;
      }
      if (val.toLowerCase().startsWith('outro')) {
        const esp = (outrosSecao2[c.id] || '').trim();
        if (!esp) {
          setErroEtapa(`Por favor, especifique a opção "Outro" em: "${c.enunciado}"`);
          return;
        }
      }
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
          setErroEtapa(`Por favor, especifique a opção "Outro" em: "${p.enunciado}"`);
          return;
        }
      }
    }

    if (configSecao3.exibirSabado && !disponibilidadeSabado) {
      setErroEtapa('A disponibilidade aos sábados (15h às 20h) é pré-requisito obrigatório do edital.');
      return;
    }
    if (configSecao3.exibirDiasUteis && diasUteisDisponiveis.length === 0) {
      setErroEtapa('Selecione pelo menos 1 dia útil disponível (segunda a sexta, das 18h às 21h).');
      return;
    }
    if (configSecao3.exibirEstilos && estilosInteresse.length === 0) {
      setErroEtapa('Selecione pelo menos um estilo de dança que deseja aprender.');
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
          badge: isAtualizacao ? 'Atualização de Cadastro' : 'Comprovante Oficial de Inscrição',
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

    const faltaTermoS4 = termosSecao4Ativos.some(
      (t) => t.obrigatoria !== false && !aceitesSecao4[t.id]
    );
    if (faltaTermoS4) {
      setErroEtapa('Confirme todos os termos obrigatórios antes de enviar sua inscrição.');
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
        : `BOLSA-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
      const dataAvaliacaoTexto =
        edital?.dataAvaliacao || '09 de janeiro de 2027 (sábado), das 14h às 16h';

      // Consolida respostas extras da Seção 2
      const secao2RespostasDetalhadas = [];
      camposSecao2Ativos.forEach((c) => {
        const bruto = (respostasSecao2[c.id] || '').trim();
        const esp = (outrosSecao2[c.id] || '').trim();
        const final =
          bruto.toLowerCase().startsWith('outro') && esp
            ? `${bruto}: ${esp}`
            : bruto;

        secao2RespostasDetalhadas.push({
          id: c.id,
          secao: 2,
          enunciado: c.enunciado,
          resposta: final,
        });
      });

      // Consolida respostas da Seção 3
      const respostasConsolidadas = {};
      const perguntasDetalhadas = [];

      perguntasAtivas.forEach((p) => {
        if (p.ocultarSeIniciante && isInicianteSemContato) {
          respostasConsolidadas[p.id] = 'Não se aplica (Iniciante sem contato prévio)';
          perguntasDetalhadas.push({
            id: p.id,
            secao: 3,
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
          secao: 3,
          enunciado: p.enunciado,
          resposta: final,
        });
      });

      const payloadInscricao = {
        protocolo,
        editalId: edital.id,
        editalTitulo: edital.titulo || 'Edital nº 01/2027 — Bolsas Dança de Salão',
        dataInicioBolsaPrevista: edital.dataInicioBolsa || '2027-01-11',
        dataFimBolsaPrevista: edital.dataFimBolsa || '2028-01-11',
        vigenciaMeses: Number(edital.vigenciaMeses || 12),
        dataAvaliacaoPresencial: dataAvaliacaoTexto,

        // Seção 1
        secao1TermosAceitos: termosSecao1Ativos.map((t) => ({
          id: t.id,
          texto: t.texto,
          aceito: Boolean(aceitesSecao1[t.id]),
        })),

        // Seção 2
        nome: nome.trim(),
        cpf: cpf.trim(),
        cpfLimpo: limparDigitos(cpf),
        dataNascimento,
        idadeInscricao: idadeCalculada,
        isMenorDe18,
        nomeResponsavelLegal: isMenorDe18 ? nomeResponsavelLegal.trim() : '',
        telefoneResponsavelLegal: isMenorDe18 ? telefoneResponsavelLegal.trim() : '',
        telefone: telefone.trim(),
        email: email.trim().toLowerCase(),
        instagram: instagram.trim(),
        endereco: endereco.trim(),
        fotoPerfilUrl,
        secao2RespostasDetalhadas,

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

        // Seção 4 & Credencial
        autorizacaoUsoImagem: true,
        cienciaDivergenciaEliminacao: true,
        cienciaFaltaEliminacao: true,
        secao4TermosAceitos: termosSecao4Ativos.map((t) => ({
          id: t.id,
          titulo: t.titulo || '',
          texto: t.texto,
          aceito: Boolean(aceitesSecao4[t.id]),
        })),
        senhaInicialEscolhida: senhaAcesso,
        acessoPortalHabilitado: false,

        status: 'pendente',
        dataInscricao: isAtualizacao
          ? inscricaoEmEdicao.dataInscricao
          : new Date().toISOString(),
        ...(isAtualizacao ? { ultimaEdicaoEm: new Date().toISOString() } : {}),
      };

      if (isAtualizacao) {
        await updateDoc(doc(db, 'solicitacoes_bolsa', inscricaoEmEdicao.id), payloadInscricao);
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

  const dataAvaliacaoTexto =
    edital?.dataAvaliacao || '09 de janeiro de 2027 (sábado), das 14h às 16h';

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 flex flex-col">
      <div className="h-1.5 bg-gradient-to-r from-[#4A041C] via-[#D81B60] to-[#4A041C]" />

      <header className="bg-white border-b border-zinc-200 py-4 px-4 print:border-none">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo-studio.png" alt="No Compasso" className="h-12 object-contain" />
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
            {/* SEÇÃO 1: EDITAL & ACEITES CONFIGURÁVEIS                         */}
            {/* =============================================================== */}
            {etapa === 1 && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-zinc-200 shadow-sm space-y-6">
                <div className="border-b border-zinc-200 pb-4">
                  <span className="px-3 py-1 rounded-full bg-[#D81B60] text-white text-[10px] font-bold uppercase tracking-wider">
                    Seção 1 de 4 • Leitura Obrigatória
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
                    Confirmação de Leitura e Ciência:
                  </p>

                  {termosSecao1Ativos.map((termo) => (
                    <label
                      key={termo.id}
                      className="flex items-start gap-2.5 text-xs text-zinc-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(aceitesSecao1[termo.id])}
                        onChange={(e) =>
                          setAceitesSecao1((prev) => ({
                            ...prev,
                            [termo.id]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 accent-[#D81B60]"
                      />
                      <span>
                        {termo.texto} {termo.obrigatoria !== false ? '*' : ''}
                      </span>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={avancarParaEtapa2}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#4A041C] hover:bg-[#D81B60] py-3.5 text-xs font-bold uppercase tracking-wider text-white transition shadow-md"
                >
                  Li e Concordo — Avançar para Dados Pessoais <ArrowRight size={16} />
                </button>
              </div>
            )}

            {/* =============================================================== */}
            {/* SEÇÃO 2: DADOS PESSOAIS + PERGUNTAS EXTRAS CONFIGURÁVEIS        */}
            {/* =============================================================== */}
            {etapa === 2 && (
              <form
                onSubmit={avancarParaEtapa3}
                className="bg-white p-6 sm:p-8 rounded-3xl border border-zinc-200 shadow-sm space-y-5"
              >
                <div className="border-b border-zinc-200 pb-4">
                  <span className="px-3 py-1 rounded-full bg-[#D81B60] text-white text-[10px] font-bold uppercase tracking-wider">
                    Seção 2 de 4 • Identificação
                  </span>
                  <h2 className="text-2xl font-bold uppercase font-condensed text-[#4A041C] mt-2 flex items-center gap-2">
                    <User size={22} className="text-[#D81B60]" /> Dados Pessoais & Foto de Perfil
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
                      <img src={fotoPerfilUrl} alt="Foto" className="w-full h-full object-cover" />
                    ) : (
                      <Camera size={28} className="text-zinc-400" />
                    )}
                  </div>
                  <div className="space-y-1.5 text-center sm:text-left">
                    <p className="text-xs font-bold uppercase text-zinc-800">
                      Foto de Perfil do Candidato *
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Envie uma foto nítida do seu rosto para identificação durante a avaliação presencial.
                    </p>
                    <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#4A041C] hover:bg-[#D81B60] px-4 py-2 text-xs font-bold uppercase text-white cursor-pointer transition">
                      <Camera size={14} />
                      {fotoPerfilUrl ? 'Trocar Foto' : 'Selecionar Foto'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => processarFotoPerfil(e.target.files[0], setFotoPerfilUrl)}
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      CPF (Digite para iniciar ou editar) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={14}
                      placeholder="000.000.000-00"
                      value={cpf}
                      onChange={(e) => handleAlterarCpf(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-mono"
                    />
                    {verificandoCpf && (
                      <span className="block mt-1 text-[10px] text-zinc-500">
                        Verificando cadastro...
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Seu nome completo"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Data de Nascimento *
                    </label>
                    <input
                      type="date"
                      required
                      value={dataNascimento}
                      onChange={(e) => setDataNascimento(e.target.value)}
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
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      WhatsApp para Contato *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={15}
                      placeholder="(00) 00000-0000"
                      value={telefone}
                      onChange={(e) => setTelefone(aplicarMascaraTelefone(e.target.value))}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                    />
                  </div>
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
                          setTelefoneResponsavelLegal(aplicarMascaraTelefone(e.target.value))
                        }
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      E-mail (Receberá o Comprovante) *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="seuemail@exemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Instagram (@perfil) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="@seuinstagram"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Endereço Completo (Rua, Número, Bairro) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Rua das Acácias, 120 - Bairro Bosque, Rio Branco/AC"
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                  />
                </div>

                {/* PERGUNTAS EXTRAS CONFIGURÁVEIS DA SEÇÃO 2 */}
                {camposSecao2Ativos.length > 0 && (
                  <div className="pt-3 border-t border-zinc-200 space-y-4">
                    <p className="text-xs font-bold uppercase text-[#4A041C]">
                      Informações Complementares do Candidato
                    </p>
                    {camposSecao2Ativos.map((c) => {
                      const valorAtual = respostasSecao2[c.id] || '';
                      const marcouOutro = valorAtual.toLowerCase().startsWith('outro');

                      return (
                        <div key={c.id} className="space-y-2">
                          <label className="block text-xs font-bold uppercase text-zinc-700">
                            {c.enunciado} {c.obrigatoria ? '*' : ''}
                          </label>

                          {c.tipo === 'select' ? (
                            <select
                              required={c.obrigatoria}
                              value={valorAtual}
                              onChange={(e) =>
                                setRespostasSecao2((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm font-semibold"
                            >
                              {(c.opcoes || []).map((op) => (
                                <option key={op} value={op}>
                                  {op}
                                </option>
                              ))}
                            </select>
                          ) : c.tipo === 'textarea' ? (
                            <textarea
                              rows="2"
                              required={c.obrigatoria}
                              placeholder={c.placeholder || 'Digite sua resposta...'}
                              value={valorAtual}
                              onChange={(e) =>
                                setRespostasSecao2((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                            />
                          ) : (
                            <input
                              type="text"
                              required={c.obrigatoria}
                              placeholder={c.placeholder || 'Digite sua resposta...'}
                              value={valorAtual}
                              onChange={(e) =>
                                setRespostasSecao2((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.value,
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
                                value={outrosSecao2[c.id] || ''}
                                onChange={(e) =>
                                  setOutrosSecao2((prev) => ({
                                    ...prev,
                                    [c.id]: e.target.value,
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
                    Próxima Seção: Dados de Dança <ArrowRight size={16} />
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
                    Seção 3 de 4 • Perfil Artístico & Horários
                  </span>
                  <h2 className="text-2xl font-bold uppercase font-condensed text-[#4A041C] mt-2 flex items-center gap-2">
                    <Music size={22} className="text-[#D81B60]" /> Experiência em Dança & Disponibilidade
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
                          {p.enunciado} {p.obrigatoria ? '*' : ''}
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

                {(configSecao3.exibirSabado || configSecao3.exibirDiasUteis) && (
                  <div className="p-4 rounded-2xl bg-cyan-50/70 border border-cyan-300 space-y-3">
                    <p className="text-xs font-bold uppercase text-cyan-950">
                      Disponibilidade Semanal Confirmada *
                    </p>

                    {configSecao3.exibirSabado && (
                      <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-cyan-200 text-xs font-bold text-zinc-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={disponibilidadeSabado}
                          onChange={(e) => setDisponibilidadeSabado(e.target.checked)}
                          className="accent-[#4A041C]"
                        />
                        <span>{configSecao3.textoSabado}</span>
                      </label>
                    )}

                    {configSecao3.exibirDiasUteis && (
                      <div>
                        <span className="block text-[11px] font-bold uppercase text-cyan-900 mb-1.5">
                          {configSecao3.textoDiasUteis}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {DIAS_UTEIS_OPCOES.map((dia) => {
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
                    )}
                  </div>
                )}

                {configSecao3.exibirEstilos && (
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1.5">
                      {configSecao3.textoEstilos}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ESTILOS_DANCA.map((est) => {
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
                )}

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
                    Próxima Seção: Confirmações Finais <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            )}

            {/* =============================================================== */}
            {/* SEÇÃO 4: CONFIRMAÇÕES CONFIGURÁVEIS & RESERVA DE SENHA          */}
            {/* =============================================================== */}
            {etapa === 4 && (
              <form
                onSubmit={handleFinalizarInscricao}
                autoComplete="off"
                className="bg-white p-6 sm:p-8 rounded-3xl border border-zinc-200 shadow-sm space-y-5"
              >
                <div className="border-b border-zinc-200 pb-4">
                  <span className="px-3 py-1 rounded-full bg-[#D81B60] text-white text-[10px] font-bold uppercase tracking-wider">
                    Seção 4 de 4 • Termos Finais
                  </span>
                  <h2 className="text-2xl font-bold uppercase font-condensed text-[#4A041C] mt-2 flex items-center gap-2">
                    <ShieldCheck size={22} className="text-[#D81B60]" /> Autorizações & Conclusão
                  </h2>
                </div>

                <div className="space-y-3 p-4 rounded-2xl bg-zinc-50 border border-zinc-200">
                  {termosSecao4Ativos.map((termo) => (
                    <label
                      key={termo.id}
                      className="flex items-start gap-2.5 text-xs text-zinc-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        required={termo.obrigatoria !== false}
                        checked={Boolean(aceitesSecao4[termo.id])}
                        onChange={(e) =>
                          setAceitesSecao4((prev) => ({
                            ...prev,
                            [termo.id]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 accent-[#D81B60]"
                      />
                      <span>
                        {termo.titulo ? <strong>{termo.titulo}: </strong> : null}
                        {termo.texto} {termo.obrigatoria !== false ? '*' : ''}
                      </span>
                    </label>
                  ))}
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-300 space-y-3">
                  <p className="text-xs font-bold uppercase text-[#4A041C] flex items-center gap-1.5">
                    <Lock size={14} className="text-[#D81B60]" /> Crie seu Usuário e Senha (Acesso Restrito)
                  </p>
                  <p className="text-[11px] text-zinc-700 leading-relaxed">
                    Seu usuário será o e-mail <strong>{email}</strong>. <strong>Atenção:</strong> enquanto sua inscrição estiver em análise, o acesso ao Portal do Bolsista permanece <strong>bloqueado</strong> e só será habilitado caso você seja aprovado(a) pela banca.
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
                      : 'Confirmar Inscrição & Enviar Comprovante'}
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
                    Protocolo: <span className="text-[#D81B60] text-sm">{protocoloGerado}</span>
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
                      <strong className="text-zinc-500 uppercase">Idade:</strong> {idadeCalculada} anos
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">Contato:</strong> {telefone} • {email}
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">Instagram:</strong> {instagram}
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">Dias Disponíveis:</strong> Sábado (15h–20h) +{' '}
                      {diasUteisDisponiveis.join(', ')}
                    </p>
                    <p>
                      <strong className="text-zinc-500 uppercase">Status do Acesso:</strong>{' '}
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
