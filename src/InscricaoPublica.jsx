import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import {
  doc,
  getDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Calendar,
  Clock,
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  Copy,
  Check,
  ExternalLink,
  MapPin,
  Ticket,
  Users,
  User,
  UserCheck,
  MessageCircle,
  Grid,
  ZoomIn,
  X,
} from 'lucide-react';
import { db } from './firebase';
import { calcularDescontoAtividadeAcumulavel } from './utils/descontoAcumulavel';

// Chave de controle temporária: mude para true quando a conta Mercado Pago do CNPJ estiver regularizada
const MERCADO_PAGO_ATIVO = false;

const DADOS_PIX_STUDIO = {
  chave: '20936547000100',
  chaveFormatada: '20.936.547/0001-00',
  favorecido: '3JMG EVENTOS LTDA',
  banco: 'Banco do Brasil',
  whatsappStudio: '5568999533619',
};

function verificarCursoEncerradoPorData(item) {
  if (!item) return false;
  if (item.ativo === false) return true;

  const hojeIso = new Date().toISOString().split('T')[0];
  const datas = Array.isArray(item.datasAulas)
    ? [...item.datasAulas].filter(Boolean).sort()
    : [];

  if (datas.length > 0) {
    const ultimaData = datas[datas.length - 1];
    return ultimaData < hojeIso;
  }

  return false;
}

function gerarProtocoloPix() {
  const agora = new Date();
  const parteData = agora.toISOString().slice(2, 10).replace(/-/g, '');
  const aleatorio = Math.floor(1000 + Math.random() * 9000);
  return `NC-${parteData}-${aleatorio}`;
}

function montarUrlWhatsappComprovante({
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

function limparDigitos(v) {
  return (v || '').replace(/\D/g, '');
}

function formatarCpf(v) {
  const nums = limparDigitos(v).slice(0, 11);
  return nums
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function formatarWhatsapp(v) {
  const nums = limparDigitos(v).slice(0, 11);
  if (nums.length <= 2) return nums;
  if (nums.length <= 7) return `(${nums.slice(0, 2)}) ${nums.slice(2)}`;
  return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`;
}

async function buscarUsuarioExistente(cpfDigitado, emailDigitado) {
  const cpfLimpo = limparDigitos(cpfDigitado);
  const emailLimpo = (emailDigitado || '').trim().toLowerCase();

  if (cpfLimpo.length === 11) {
    const snapTodos = await getDocs(collection(db, 'users'));
    const porCpf = snapTodos.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .find((u) => limparDigitos(u.cpf) === cpfLimpo);
    if (porCpf) return porCpf;
  }

  if (emailLimpo && emailLimpo.includes('@')) {
    const qEmail = query(collection(db, 'users'), where('email', '==', emailLimpo));
    const snapEmail = await getDocs(qEmail);
    if (!snapEmail.empty) {
      const d = snapEmail.docs[0];
      return { id: d.id, ...d.data() };
    }
  }

  return null;
}

export default function InscricaoPublica() {
  const { tipo, id } = useParams();
  const [searchParams] = useSearchParams();
  const [item, setItem] = useState(null);
  const [vendasExistentes, setVendasExistentes] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const [etapa, setEtapa] = useState('dados');
  const [pixCopiado, setPixCopiado] = useState(false);
  const [gerandoLinkMp, setGerandoLinkMp] = useState(false);

  const [modalidadeInscricao, setModalidadeInscricao] = useState('individual');

  const [sessaoSelecionadaId, setSessaoSelecionadaId] = useState('');
  const [qtdInteira, setQtdInteira] = useState(1);
  const [qtdMeia, setQtdMeia] = useState(0);
  const [mesasSelecionadas, setMesasSelecionadas] = useState([]);
  const [fotoMapaModalUrl, setFotoMapaModalUrl] = useState(null);

  // Dados do inscrito principal
  const [alunoExistente, setAlunoExistente] = useState(null);
  const [matriculasAlunoExistente, setMatriculasAlunoExistente] = useState([]);
  const [todosCursosAcumulaveis, setTodosCursosAcumulaveis] = useState([]);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [cpf, setCpf] = useState('');
  const [endereco, setEndereco] = useState('');

  // Dados do(a) Parceiro(a)
  const [parceiroExistente, setParceiroExistente] = useState(null);
  const [nomeParceiro, setNomeParceiro] = useState('');
  const [cpfParceiro, setCpfParceiro] = useState('');
  const [telefoneParceiro, setTelefoneParceiro] = useState('');
  const [dataNascimentoParceiro, setDataNascimentoParceiro] = useState('');
  const [emailParceiro, setEmailParceiro] = useState('');

  const [metodoPagamento] = useState('PIX Direto');
  const [idTransacao, setIdTransacao] = useState('');

  const [processando, setProcessando] = useState(false);
  const [comprovante, setComprovante] = useState(null);

  useEffect(() => {
    const carregarItem = async () => {
      try {
        const colecao = tipo === 'evento' ? 'eventos' : 'cursos';
        const snap = await getDoc(doc(db, colecao, id));
        if (snap.exists()) {
          const dados = { id: snap.id, ...snap.data() };
          setItem(dados);

          if (tipo === 'curso' && dados.atividadeAcumulavel) {
            const cursosSnap = await getDocs(collection(db, 'cursos'));
            setTodosCursosAcumulaveis(
              cursosSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
            );
          }

          if (tipo === 'evento') {
            const listaSessoes =
              Array.isArray(dados.sessoes) && dados.sessoes.length > 0
                ? dados.sessoes
                : [
                    {
                      id: 'sessao_1',
                      data: dados.data,
                      horaInicio: dados.horaInicio || '19:00',
                      horaFim: dados.horaFim || '22:00',
                      capacidadeTotal: dados.capacidadeGeral || 100,
                      capacidadeMesas: dados.capacidadeMesasGeral || 0,
                    },
                  ];
            setSessaoSelecionadaId(listaSessoes[0].id);
            if ((dados.modalidadeVenda || 'individuais') === 'mesas') {
              setQtdInteira(0);
              setQtdMeia(0);
            }

            const vendasSnap = await getDocs(
              query(collection(db, 'financeiro'), where('eventoId', '==', id))
            );
            setVendasExistentes(
              vendasSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
            );
          }
        }

        const mpStatus = searchParams.get('mp_status');
        const refFinId = searchParams.get('ref');
        if (MERCADO_PAGO_ATIVO && mpStatus === 'approved' && refFinId) {
          const finSnap = await getDoc(doc(db, 'financeiro', refFinId));
          if (finSnap.exists()) {
            const finData = finSnap.data();
            const hoje = new Date().toISOString().split('T')[0];

            if (finData.status !== 'pago') {
              await updateDoc(doc(db, 'financeiro', refFinId), {
                status: 'pago',
                dataPagamento: hoje,
                metodo: 'Mercado Pago (Aprovado Online)',
              });

              if (finData.cursoId && finData.alunoId) {
                await addDoc(collection(db, 'matriculas'), {
                  alunoId: finData.alunoId,
                  alunoNome: finData.alunoNomeAvulso,
                  roleParticipante: 'aluno',
                  cursoId: finData.cursoId,
                  cursoTitulo: finData.tituloItem,
                  modalidadeInscricao: finData.modalidadeInscricao || 'individual',
                  parceiroNome: finData.parceiroNome || '',
                  codigoComprovante: finData.codigoComprovante,
                  dataMatricula: hoje,
                  diasRestantes: 30,
                  status: 'ativa',
                });

                if (finData.modalidadeInscricao === 'casal' && finData.parceiroId) {
                  await addDoc(collection(db, 'matriculas'), {
                    alunoId: finData.parceiroId,
                    alunoNome: finData.parceiroNome,
                    roleParticipante: 'aluno',
                    cursoId: finData.cursoId,
                    cursoTitulo: finData.tituloItem,
                    modalidadeInscricao: 'casal',
                    parceiroNome: finData.alunoNomeAvulso,
                    codigoComprovante: finData.codigoComprovante,
                    dataMatricula: hoje,
                    diasRestantes: 30,
                    status: 'ativa',
                  });
                }
              }
            }

            setComprovante({
              codigo: finData.codigoComprovante,
              nome:
                finData.modalidadeInscricao === 'casal' && finData.parceiroNome
                  ? `${finData.alunoNomeAvulso} & ${finData.parceiroNome}`
                  : finData.alunoNomeAvulso,
              cpf: finData.cpfComprador || '',
              titulo: finData.tituloItem || 'No Compasso Studio',
              data: finData.dataSessao || '',
              horario: finData.horarioSessao || '',
              valor: Number(finData.valor || 0),
              metodo: 'Mercado Pago Online (Confirmado)',
              detalheIngressos:
                finData.modalidadeInscricao === 'casal'
                  ? 'Inscrição em Casal / Dupla'
                  : tipo === 'evento'
                  ? `${finData.qtdInteira || 0} Inteira(s), ${finData.qtdMeia || 0} Meia(s)`
                  : 'Inscrição Individual',
            });
            setEtapa('comprovante');
          }
        }
      } catch (err) {
        console.error('Erro ao carregar inscrição:', err);
      } finally {
        setCarregando(false);
      }
    };
    carregarItem();
  }, [tipo, id, searchParams]);

  const verificarAlunoPrincipal = async (novoCpf, novoEmail) => {
    const encontrado = await buscarUsuarioExistente(novoCpf, novoEmail);
    if (encontrado) {
      setAlunoExistente(encontrado);
      try {
        const matSnap = await getDocs(
          query(collection(db, 'matriculas'), where('alunoId', '==', encontrado.id))
        );
        setMatriculasAlunoExistente(
          matSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((m) => m.status !== 'cancelada')
        );
      } catch (e) {
        console.error('Erro ao buscar matrículas do aluno:', e);
      }
      if (encontrado.nome) setNome(encontrado.nome);
      if (encontrado.email) setEmail(encontrado.email);
      if (encontrado.telefoneRaw || encontrado.telefone) {
        setTelefone(formatarWhatsapp(encontrado.telefoneRaw || encontrado.telefone));
      }
      if (encontrado.dataNascimento) setDataNascimento(encontrado.dataNascimento);
      if (encontrado.cpf) setCpf(formatarCpf(encontrado.cpf));
      if (encontrado.endereco) setEndereco(encontrado.endereco);
    } else {
      setAlunoExistente(null);
      setMatriculasAlunoExistente([]);
    }
  };

  const verificarParceiro = async (novoCpf, novoEmail) => {
    const encontrado = await buscarUsuarioExistente(novoCpf, novoEmail);
    if (encontrado) {
      setParceiroExistente(encontrado);
      if (encontrado.nome) setNomeParceiro(encontrado.nome);
      if (encontrado.email) setEmailParceiro(encontrado.email);
      if (encontrado.telefoneRaw || encontrado.telefone) {
        setTelefoneParceiro(
          formatarWhatsapp(encontrado.telefoneRaw || encontrado.telefone)
        );
      }
      if (encontrado.dataNascimento) {
        setDataNascimentoParceiro(encontrado.dataNascimento);
      }
      if (encontrado.cpf) setCpfParceiro(formatarCpf(encontrado.cpf));
    } else {
      setParceiroExistente(null);
    }
  };

  const sessoesDisponiveis = useMemo(() => {
    if (tipo !== 'evento' || !item) return [];
    return Array.isArray(item.sessoes) && item.sessoes.length > 0
      ? item.sessoes
      : [
          {
            id: 'sessao_1',
            data: item.data,
            horaInicio: item.horaInicio || '19:00',
            horaFim: item.horaFim || '22:00',
            capacidadeTotal: item.capacidadeGeral || 100,
            capacidadeMesas: item.capacidadeMesasGeral || 0,
          },
        ];
  }, [tipo, item]);

  const sessaoAtual =
    sessoesDisponiveis.find((s) => s.id === sessaoSelecionadaId) ||
    sessoesDisponiveis[0];

  const modalidadeEvento = item?.modalidadeVenda || 'individuais';
  const permiteIndividuais =
    tipo === 'evento' &&
    (modalidadeEvento === 'individuais' || modalidadeEvento === 'misto');
  const permiteMesas =
    tipo === 'evento' &&
    (modalidadeEvento === 'mesas' || modalidadeEvento === 'misto');

  const precoInteira = Number(item?.valorInteira ?? item?.valorIngresso ?? 0);
  const precoMeia = Number(
    item?.valorMeia ?? (precoInteira > 0 ? precoInteira / 2 : 0)
  );
  const temMeiaEntrada =
    permiteIndividuais &&
    item?.valorMeia !== undefined &&
    item?.valorMeia !== '' &&
    Number(item.valorMeia) >= 0;

  const precoMesa = Number(item?.valorMesa || 0);
  const lugaresPorMesa = Math.max(1, Number(item?.lugaresPorMesa || 4));
  const totalMesasSessao = Number(
    sessaoAtual?.capacidadeMesas ?? item?.capacidadeMesasGeral ?? 0
  );
  const fotosMapaMesas = Array.isArray(item?.fotosMapaMesas)
    ? item.fotosMapaMesas
    : [];

  const ingressosRestantesSessao = useMemo(() => {
    if (!permiteIndividuais || !sessaoAtual) return 0;
    const vendidosDia = vendasExistentes
      .filter(
        (v) =>
          (v.sessaoId === sessaoAtual.id || v.dataSessao === sessaoAtual.data) &&
          v.status !== 'cancelado' &&
          v.status !== 'estornado' &&
          v.status !== 'nao_reconhecido'
      )
      .reduce((acc, v) => {
        const isApenasMesa =
          Number(v.qtdMesas || 0) > 0 && !v.qtdInteira && !v.qtdMeia;
        if (isApenasMesa) return acc;
        return (
          acc +
          Number(v.qtdInteira ?? (v.tipoIngresso === 'meia' ? 0 : 1)) +
          Number(v.qtdMeia ?? (v.tipoIngresso === 'meia' ? 1 : 0))
        );
      }, 0);
    return Math.max(0, Number(sessaoAtual.capacidadeTotal || 0) - vendidosDia);
  }, [permiteIndividuais, sessaoAtual, vendasExistentes]);

  const mesasOcupadasSessao = useMemo(() => {
    if (!permiteMesas || !sessaoAtual) return [];
    const ocupadas = new Set();
    vendasExistentes
      .filter(
        (v) =>
          (v.sessaoId === sessaoAtual.id || v.dataSessao === sessaoAtual.data) &&
          v.status !== 'cancelado' &&
          v.status !== 'estornado' &&
          v.status !== 'nao_reconhecido'
      )
      .forEach((v) => {
        if (Array.isArray(v.numerosMesas)) {
          v.numerosMesas.forEach((num) => ocupadas.add(Number(num)));
        }
      });
    return Array.from(ocupadas);
  }, [permiteMesas, sessaoAtual, vendasExistentes]);

  const mesasRestantesSessao = Math.max(
    0,
    totalMesasSessao - mesasOcupadasSessao.length
  );

  const toggleNumeroMesa = (numMesa) => {
    if (mesasOcupadasSessao.includes(numMesa)) return;
    setMesasSelecionadas((prev) =>
      prev.includes(numMesa)
        ? prev.filter((n) => n !== numMesa)
        : [...prev, numMesa].sort((a, b) => a - b)
    );
  };

  const precoCursoIndividual = Number(item?.valor || 0);
  const temCursoCasal =
    item?.valorCasal !== undefined &&
    item?.valorCasal !== '' &&
    Number(item.valorCasal) > 0;
  const precoCursoCasal = temCursoCasal
    ? Number(item.valorCasal)
    : precoCursoIndividual * 2;

  const totalIndividuaisSelecionados = permiteIndividuais
    ? Number(qtdInteira) + (temMeiaEntrada ? Number(qtdMeia) : 0)
    : 0;

  const totalIngressosSelecionados =
    tipo === 'evento'
      ? totalIndividuaisSelecionados +
        (permiteMesas ? mesasSelecionadas.length * lugaresPorMesa : 0)
      : modalidadeInscricao === 'casal'
      ? 2
      : 1;

  const resumoItensEvento = useMemo(() => {
    if (tipo !== 'evento') return '';
    const partes = [];
    if (permiteMesas && mesasSelecionadas.length > 0) {
      const listaNums = mesasSelecionadas
        .map((n) => String(n).padStart(2, '0'))
        .join(', ');
      partes.push(
        `Mesa(s) nº ${listaNums} (${mesasSelecionadas.length}x • ${lugaresPorMesa} lug./mesa)`
      );
    }
    if (permiteIndividuais && Number(qtdInteira) > 0) {
      partes.push(`${qtdInteira} Inteira(s)`);
    }
    if (permiteIndividuais && temMeiaEntrada && Number(qtdMeia) > 0) {
      partes.push(`${qtdMeia} Meia(s)`);
    }
    return partes.join(' + ') || 'Nenhum item selecionado';
  }, [
    tipo,
    permiteMesas,
    mesasSelecionadas,
    lugaresPorMesa,
    permiteIndividuais,
    qtdInteira,
    temMeiaEntrada,
    qtdMeia,
  ]);

  const infoDescontoPublico = useMemo(() => {
    if (tipo !== 'curso' || !item) {
      return {
        aplicavel: false,
        posicaoCurso: 1,
        percentualDesconto: 0,
        descricaoRegra: '',
        valorFinalCobrado: 0,
        valorSemDesconto: 0,
        economiaReais: 0,
      };
    }
    const baseCurso =
      modalidadeInscricao === 'casal' ? precoCursoCasal : precoCursoIndividual;
    return calcularDescontoAtividadeAcumulavel({
      curso: item,
      valorBaseAtual: baseCurso,
      matriculasAtivasAluno: matriculasAlunoExistente,
      todosCursos: todosCursosAcumulaveis,
    });
  }, [
    tipo,
    item,
    modalidadeInscricao,
    precoCursoCasal,
    precoCursoIndividual,
    matriculasAlunoExistente,
    todosCursosAcumulaveis,
  ]);

  const valorTotalCalculado =
    tipo === 'evento'
      ? (permiteIndividuais
          ? Number(qtdInteira) * precoInteira +
            (temMeiaEntrada ? Number(qtdMeia) * precoMeia : 0)
          : 0) + (permiteMesas ? mesasSelecionadas.length * precoMesa : 0)
      : infoDescontoPublico.valorFinalCobrado;

  const garantirCadastrosAlunos = async () => {
    const isCurso = tipo === 'curso';
    let titularId = alunoExistente?.id;
    if (!titularId) {
      const refTitular = await addDoc(collection(db, 'users'), {
        nome,
        email: email.trim().toLowerCase(),
        telefone,
        telefoneRaw: limparDigitos(telefone),
        dataNascimento,
        cpf,
        endereco,
        // Apenas inscrição em turma/curso cria cadastro com perfil de aluno na plataforma;
        // compras de ingresso/mesa de evento ficam na base histórica sem acesso de aluno.
        role: isCurso ? 'aluno' : 'comprador_evento',
        roles: isCurso ? ['aluno'] : [],
        tipoCadastro: isCurso ? 'avulso_online' : 'comprador_evento_historico',
        status: isCurso ? 'pendente_ativacao' : 'historico_evento',
        criadoEm: new Date().toISOString(),
      });
      titularId = refTitular.id;
    }

    let parceiroId = null;
    if (isCurso && modalidadeInscricao === 'casal') {
      parceiroId = parceiroExistente?.id;
      if (!parceiroId) {
        const refParc = await addDoc(collection(db, 'users'), {
          nome: nomeParceiro,
          email: (emailParceiro || '').trim().toLowerCase(),
          telefone: telefoneParceiro,
          telefoneRaw: limparDigitos(telefoneParceiro),
          dataNascimento: dataNascimentoParceiro,
          cpf: cpfParceiro,
          endereco,
          role: 'aluno',
          roles: ['aluno'],
          tipoCadastro: 'avulso_online_dupla',
          status: 'pendente_ativacao',
          criadoEm: new Date().toISOString(),
        });
        parceiroId = refParc.id;
      }
    }

    return { titularId, parceiroId };
  };

  const avancarParaPagamento = (e) => {
    e.preventDefault();
    if (limparDigitos(cpf).length !== 11) {
      alert('Informe um CPF válido com 11 números.');
      return;
    }
    if (limparDigitos(telefone).length < 10) {
      alert('Informe um WhatsApp válido com DDD.');
      return;
    }
    if (tipo === 'curso' && modalidadeInscricao === 'casal') {
      if (limparDigitos(cpfParceiro).length !== 11) {
        alert('Informe um CPF válido com 11 números para o(a) parceiro(a).');
        return;
      }
      if (limparDigitos(telefoneParceiro).length < 10) {
        alert('Informe um WhatsApp válido com DDD para o(a) parceiro(a).');
        return;
      }
    }

    if (tipo === 'evento') {
      const qtdIndiv = permiteIndividuais
        ? Number(qtdInteira) + (temMeiaEntrada ? Number(qtdMeia) : 0)
        : 0;
      const qtdMesasSel = permiteMesas ? mesasSelecionadas.length : 0;

      if (qtdIndiv + qtdMesasSel <= 0) {
        alert(
          permiteMesas && !permiteIndividuais
            ? 'Selecione pelo menos 1 mesa disponível.'
            : permiteMesas && permiteIndividuais
            ? 'Selecione pelo menos 1 ingresso individual ou 1 mesa.'
            : 'Selecione pelo menos 1 ingresso.'
        );
        return;
      }

      if (permiteIndividuais && qtdIndiv > ingressosRestantesSessao) {
        alert(
          `Restam apenas ${ingressosRestantesSessao} ingresso(s) individuais disponíveis para este dia.`
        );
        return;
      }

      if (permiteMesas) {
        const conflitoMesa = mesasSelecionadas.find((m) =>
          mesasOcupadasSessao.includes(m)
        );
        if (conflitoMesa) {
          alert(
            `A Mesa nº ${String(conflitoMesa).padStart(
              2,
              '0'
            )} acabou de ser reservada. Escolha outra mesa.`
          );
          return;
        }
      }
    }

    if (valorTotalCalculado === 0) {
      finalizarRegistroPago(true);
    } else {
      setEtapa('pagamento');
    }
  };

  const handlePagarComMercadoPago = async () => {
    if (!MERCADO_PAGO_ATIVO) {
      alert('Pagamento online via Mercado Pago temporariamente suspenso. Utilize o PIX Direto.');
      return;
    }

    setGerandoLinkMp(true);
    try {
      const codigoComprovante = `NC-${Date.now().toString(36).toUpperCase()}-${Math.floor(
        100 + Math.random() * 900
      )}`;
      const hoje = new Date().toISOString().split('T')[0];

      const { titularId, parceiroId } = await garantirCadastrosAlunos();
      const isCasal = tipo === 'curso' && modalidadeInscricao === 'casal';

      const finRef = await addDoc(collection(db, 'financeiro'), {
        tipo: 'receita',
        alunoId: titularId,
        alunoNomeAvulso: nome,
        parceiroId: parceiroId || '',
        parceiroNome: isCasal ? nomeParceiro : '',
        modalidadeInscricao: tipo === 'curso' ? modalidadeInscricao : 'evento',
        compradorEmail: email,
        compradorTelefone: telefone,
        cpfComprador: cpf,
        cursoId: tipo === 'curso' ? id : '',
        eventoId: tipo === 'evento' ? id : '',
        tituloItem: item.titulo,
        sessaoId: sessaoAtual?.id || 'sessao_1',
        dataSessao: sessaoAtual?.data || item.data || item.dataInfo || '',
        horarioSessao: `${sessaoAtual?.horaInicio || item.horaInicio || '19:00'} às ${
          sessaoAtual?.horaFim || item.horarioFim || item.horaFim || '22:00'
        }`,
        qtdInteira: permiteIndividuais ? Number(qtdInteira) : tipo === 'curso' ? 1 : 0,
        qtdMeia: permiteIndividuais && temMeiaEntrada ? Number(qtdMeia) : 0,
        qtdMesas: permiteMesas ? mesasSelecionadas.length : 0,
        numerosMesas: permiteMesas ? mesasSelecionadas : [],
        lugaresPorMesa: permiteMesas ? lugaresPorMesa : 0,
        valorMesa: permiteMesas ? precoMesa : 0,
        valor: valorTotalCalculado,
        dataVencimento: hoje,
        status: 'pendente_mp',
        metodo: 'Mercado Pago Checkout',
        codigoComprovante,
        observacao: isCasal
          ? `Inscrição Casal (${item.titulo}) - ${nome} & ${nomeParceiro}`
          : tipo === 'evento'
          ? `Bilheteria (${item.titulo}) - ${resumoItensEvento} - ${nome}`
          : `Checkout Online (${item.titulo}) - ${nome}`,
        criadoEm: new Date().toISOString(),
      });

      const resp = await fetch('/api/criar-pagamento-mp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inscricaoId: finRef.id,
          tituloEvento: item.titulo,
          descricaoItem: isCasal
            ? `${item.titulo} - Inscrição Casal (${nome} & ${nomeParceiro})`
            : tipo === 'curso'
            ? `${item.titulo} - Inscrição Individual (${nome})`
            : undefined,
          dataSessao: sessaoAtual?.data || item.data || item.dataInfo || '',
          qtdInteira: tipo === 'evento' ? Number(qtdInteira) : 1,
          valorInteira: tipo === 'evento' ? precoInteira : valorTotalCalculado,
          qtdMeia: tipo === 'evento' ? Number(qtdMeia) : 0,
          valorMeia: precoMeia,
          compradorNome: nome,
          compradorEmail: email,
          originUrl: window.location.origin,
          returnPath: `/inscricao/${tipo}/${id}`,
        }),
      });

      const data = await resp.json();
      if (!resp.ok || !data.init_point) {
        throw new Error(
          data.error || 'Não foi possível gerar o checkout do Mercado Pago.'
        );
      }

      window.location.href = data.init_point;
    } catch (err) {
      alert('Erro ao conectar com Mercado Pago: ' + err.message);
    } finally {
      setGerandoLinkMp(false);
    }
  };

  const copiarChavePix = () => {
    navigator.clipboard.writeText(DADOS_PIX_STUDIO.chave);
    setPixCopiado(true);
    setTimeout(() => setPixCopiado(false), 2500);
  };

  const finalizarRegistroPago = async (isGratuito = false) => {
    const observacaoPix = idTransacao.trim();

    setProcessando(true);
    try {
      const protocolo = gerarProtocoloPix();
      const hoje = new Date().toISOString().split('T')[0];
      const agoraIso = new Date().toISOString();

      const { titularId, parceiroId } = await garantirCadastrosAlunos();
      const isCurso = tipo === 'curso';
      const isCasal = isCurso && modalidadeInscricao === 'casal';
      const modalidadeLabel =
        tipo === 'evento'
          ? resumoItensEvento
          : isCasal
          ? `Casal (${nomeParceiro || 'Dupla'})`
          : 'Individual';

      let matriculaTitularId = '';
      if (isCurso) {
        const docMatTitular = await addDoc(collection(db, 'matriculas'), {
          alunoId: titularId,
          alunoNome: nome,
          alunoEmail: email.trim().toLowerCase(),
          alunoTelefone: telefone,
          roleParticipante: 'aluno',
          cursoId: id,
          cursoTitulo: item.titulo,
          itemId: item.id,
          itemTitulo: item.titulo,
          tipoInscricao: 'curso',
          modalidadeInscricao,
          parceiroNome: isCasal ? nomeParceiro : '',
          protocolo,
          codigoComprovante: protocolo,
          dataMatricula: hoje,
          diasRestantes: 30,
          status: isGratuito ? 'ativa' : 'aguardando_pagamento',
        });
        matriculaTitularId = docMatTitular.id;

        if (isCasal && parceiroId) {
          await addDoc(collection(db, 'matriculas'), {
            alunoId: parceiroId,
            alunoNome: nomeParceiro,
            alunoEmail: (emailParceiro || '').trim().toLowerCase(),
            alunoTelefone: telefoneParceiro,
            roleParticipante: 'aluno',
            cursoId: id,
            cursoTitulo: item.titulo,
            itemId: item.id,
            itemTitulo: item.titulo,
            tipoInscricao: 'curso',
            modalidadeInscricao: 'casal',
            parceiroNome: nome,
            protocolo,
            codigoComprovante: protocolo,
            dataMatricula: hoje,
            diasRestantes: 30,
            status: isGratuito ? 'ativa' : 'aguardando_pagamento',
          });
        }
      }

      await addDoc(collection(db, 'financeiro'), {
        tipo: 'receita',
        alunoId: titularId,
        alunoNome: nome,
        alunoNomeAvulso: nome,
        alunoEmail: email.trim().toLowerCase(),
        alunoTelefone: telefone,
        parceiroId: parceiroId || '',
        parceiroNome: isCasal ? nomeParceiro : '',
        modalidadeInscricao: isCurso ? modalidadeInscricao : 'evento',
        compradorEmail: email.trim().toLowerCase(),
        compradorTelefone: telefone,
        cpfComprador: cpf,
        cursoId: isCurso ? id : '',
        eventoId: tipo === 'evento' ? id : '',
        matriculaId: matriculaTitularId,
        itemId: item.id,
        itemTitulo: item.titulo,
        tituloItem: item.titulo,
        sessaoId: sessaoAtual?.id || 'sessao_1',
        dataSessao: sessaoAtual?.data || item.data || '',
        qtdInteira: permiteIndividuais ? Number(qtdInteira) : isCurso ? 1 : 0,
        qtdMeia: permiteIndividuais && temMeiaEntrada ? Number(qtdMeia) : 0,
        qtdMesas: permiteMesas ? mesasSelecionadas.length : 0,
        numerosMesas: permiteMesas ? mesasSelecionadas : [],
        lugaresPorMesa: permiteMesas ? lugaresPorMesa : 0,
        valorMesa: permiteMesas ? precoMesa : 0,
        valor: valorTotalCalculado,
        dataVencimento: hoje,
        dataPagamento: isGratuito ? hoje : null,
        dataCriacao: agoraIso,
        status: isGratuito ? 'pago' : 'aguardando_conferencia',
        metodo: isGratuito ? 'Isento / Gratuito' : 'PIX Direto (WhatsApp / BB)',
        protocolo,
        codigoComprovante: protocolo,
        favorecidoPix: DADOS_PIX_STUDIO.favorecido,
        bancoPix: DADOS_PIX_STUDIO.banco,
        chavePix: DADOS_PIX_STUDIO.chaveFormatada,
        idTransacaoPix: observacaoPix || protocolo,
        formaPagamentoDetalhe:
          'PIX Direto - CNPJ 20.936.547/0001-00 (3JMG Eventos Ltda)',
        registradoPor: 'Inscrição Pública (Envio WhatsApp)',
        observacao: isCasal
          ? `Inscrição Casal (${item.titulo}) - ${nome} & ${nomeParceiro}`
          : tipo === 'evento'
          ? `Bilheteria (${item.titulo}) - ${resumoItensEvento} - ${nome}`
          : `Inscrição Online (${item.titulo}) - ${nome}`,
        criadoEm: agoraIso,
      });

      if (!isGratuito) {
        const urlWhatsapp = montarUrlWhatsappComprovante({
          nome: isCasal ? `${nome} & ${nomeParceiro}` : nome,
          itemTitulo: item.titulo,
          valor: valorTotalCalculado,
          modalidade: modalidadeLabel,
          protocolo,
          observacao: observacaoPix,
        });
        window.open(urlWhatsapp, '_blank', 'noopener,noreferrer');
      }

      setComprovante({
        codigo: protocolo,
        nome: isCasal ? `${nome} & ${nomeParceiro}` : nome,
        cpf,
        titulo: item.titulo,
        data:
          tipo === 'evento'
            ? (sessaoAtual?.data || item.data)?.split('-').reverse().join('/')
            : item.dataInfo,
        horario: `${sessaoAtual?.horaInicio || item.horaInicio || '19:00'} às ${
          sessaoAtual?.horaFim || item.horarioFim || item.horaFim || '21:00'
        }`,
        valor: valorTotalCalculado,
        metodo: isGratuito
          ? 'Gratuito'
          : `PIX Direto • Protocolo ${protocolo} (Aguardando Conferência)`,
        detalheIngressos:
          tipo === 'evento'
            ? resumoItensEvento
            : isCasal
            ? 'Inscrição em Casal / Dupla'
            : 'Inscrição Individual',
      });
      setEtapa('comprovante');
    } catch (err) {
      alert('Erro ao registrar inscrição: ' + err.message);
    } finally {
      setProcessando(false);
    }
  };

  if (carregando) {
    return (
      <div className="min-h-screen bg-[#F4F4F6] flex items-center justify-center text-zinc-600">
        Carregando bilheteria / inscrição...
      </div>
    );
  }

  const cursoEncerrado = tipo === 'curso' && verificarCursoEncerradoPorData(item);

  if (!item || item.apenasEquipeBolsistas || cursoEncerrado) {
    return (
      <div className="min-h-screen bg-[#F4F4F6] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-lg font-bold text-zinc-800">
          {cursoEncerrado
            ? 'Este curso já foi encerrado e não aceita novas inscrições.'
            : 'Link inválido, interno ou bilheteria encerrada.'}
        </p>
        <Link to="/" className="mt-4 text-sm font-bold text-[#D81B60] underline">
          Voltar para o site do Studio
        </Link>
      </div>
    );
  }

  const estiloCard =
    item.cardPosicao === 'contain'
      ? 'w-full h-auto max-h-[480px] object-contain bg-zinc-950'
      : `w-full aspect-[16/10] max-h-[420px] object-cover ${
          item.cardPosicao === 'top'
            ? 'object-top'
            : item.cardPosicao === 'bottom'
            ? 'object-bottom'
            : 'object-center'
        }`;

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 py-8 px-4">
      <div className="max-w-xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-zinc-500 hover:text-[#4A041C] mb-6"
        >
          <ArrowLeft size={15} /> Voltar ao início
        </Link>

        {etapa === 'comprovante' && comprovante && (
          <div className="bg-white rounded-3xl border border-zinc-200 shadow-xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#4A041C] to-[#D81B60] p-6 text-center text-white">
              <CheckCircle2 size={44} className="mx-auto mb-2 text-emerald-300" />
              <h1 className="text-2xl font-bold uppercase font-condensed">
                Solicitação Registrada!
              </h1>
              <p className="text-xs opacity-90 mt-1">
                Envie o comprovante no WhatsApp • Protocolo {comprovante.codigo}
              </p>
            </div>

            <div className="p-8 text-center space-y-5">
              <div className="inline-block p-4 bg-white rounded-2xl border-2 border-dashed border-[#4A041C]/30 shadow-inner">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
                    `PROTOCOLO|${comprovante.codigo}|${comprovante.nome}|${comprovante.detalheIngressos}|${comprovante.titulo}`
                  )}`}
                  alt="QR Code Protocolo"
                  className="w-44 h-44 mx-auto"
                />
                <span className="block mt-2 font-mono text-sm font-bold tracking-widest text-[#4A041C]">
                  {comprovante.codigo}
                </span>
              </div>

              <div className="bg-zinc-50 rounded-2xl p-4 text-left text-sm space-y-2 border border-zinc-200">
                <p>
                  <strong>Titular(es):</strong> {comprovante.nome}
                </p>
                <p>
                  <strong>Atividade:</strong> {comprovante.titulo}
                </p>
                <p>
                  <strong>Modalidade:</strong> {comprovante.detalheIngressos}
                </p>
                <p>
                  <strong>Data / Horário:</strong> {comprovante.data} •{' '}
                  {comprovante.horario}
                </p>
                <p className="text-[#4A041C] font-bold">
                  <strong>Valor:</strong> R${' '}
                  {comprovante.valor.toFixed(2).replace('.', ',')}
                </p>
                <p className="text-xs text-zinc-500">
                  <strong>Status / Pagamento:</strong> {comprovante.metodo}
                </p>
              </div>

              <a
                href={montarUrlWhatsappComprovante({
                  nome: comprovante.nome,
                  itemTitulo: comprovante.titulo,
                  valor: comprovante.valor,
                  modalidade: comprovante.detalheIngressos,
                  protocolo: comprovante.codigo,
                  observacao: idTransacao,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-700"
              >
                <MessageCircle size={16} /> Abrir WhatsApp para Enviar Comprovante
              </a>

              <button
                onClick={() => window.print()}
                className="w-full rounded-xl bg-[#4A041C] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#2D0210]"
              >
                Salvar / Imprimir Protocolo
              </button>
            </div>
          </div>
        )}

        {etapa !== 'comprovante' && (
          <div className="bg-white rounded-3xl border border-zinc-200 shadow-xl overflow-hidden">
            {item.cardUrl && (
              <div className="w-full overflow-hidden bg-zinc-950 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.65)]">
                <img src={item.cardUrl} alt={item.titulo} className={estiloCard} />
              </div>
            )}
            <div className="bg-[#4A041C] p-6 text-white">
              <span className="inline-block px-2.5 py-0.5 rounded bg-[#D81B60] text-[10px] font-bold uppercase tracking-widest mb-2">
                {tipo === 'evento'
                  ? 'Bilheteria Oficial'
                  : item.tipoLabel || 'Inscrição Online'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold uppercase font-condensed">
                {item.titulo}
              </h1>
              <div className="flex flex-wrap gap-4 mt-3 text-xs text-zinc-200">
                {item.local && (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-[#E5C17B]" /> {item.local}
                  </span>
                )}
                {tipo !== 'evento' && (
                  <>
                    <span className="flex items-center gap-1.5">
                      <Calendar size={14} className="text-[#E5C17B]" /> {item.dataInfo}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock size={14} className="text-[#E5C17B]" />{' '}
                      {item.horaInicio || '19:00'} às{' '}
                      {item.horarioFim || item.horaFim || '21:00'}
                    </span>
                  </>
                )}
              </div>

              {Array.isArray(item.datasAulas) && item.datasAulas.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/15 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-pink-200 mr-1">
                    Datas dos Encontros:
                  </span>
                  {item.datasAulas.map((dt) => (
                    <span
                      key={dt}
                      className="px-2 py-0.5 rounded-md bg-white/15 text-[11px] font-bold"
                    >
                      {dt.split('-').reverse().join('/')}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {etapa === 'dados' && (
              <form onSubmit={avancarParaPagamento} className="p-6 sm:p-8 space-y-4">
                {tipo === 'curso' && (
                  <div className="p-3.5 rounded-2xl bg-pink-50/70 border border-[#D81B60]/30 space-y-2">
                    <p className="text-xs font-bold uppercase text-[#4A041C]">
                      Tipo de Inscrição
                    </p>
                    <div
                      className={`grid ${
                        temCursoCasal ? 'grid-cols-2' : 'grid-cols-1'
                      } gap-2.5`}
                    >
                      <button
                        type="button"
                        onClick={() => setModalidadeInscricao('individual')}
                        className={`p-3 rounded-xl border text-left transition ${
                          modalidadeInscricao === 'individual'
                            ? 'bg-[#4A041C] text-white border-[#4A041C]'
                            : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-xs font-bold uppercase">
                          <User size={14} /> Individual
                        </span>
                        <span className="block text-sm font-bold mt-1">
                          R$ {precoCursoIndividual.toFixed(2).replace('.', ',')}
                        </span>
                      </button>

                      {temCursoCasal && (
                        <button
                          type="button"
                          onClick={() => setModalidadeInscricao('casal')}
                          className={`p-3 rounded-xl border text-left transition ${
                            modalidadeInscricao === 'casal'
                              ? 'bg-[#D81B60] text-white border-[#D81B60]'
                              : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-xs font-bold uppercase">
                            <Users size={14} /> Casal / Dupla
                          </span>
                          <span className="block text-sm font-bold mt-1">
                            R$ {precoCursoCasal.toFixed(2).replace('.', ',')}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {tipo === 'evento' && (
                  <div className="p-4 rounded-2xl bg-pink-50/70 border border-[#D81B60]/30 space-y-4">
                    <p className="text-xs font-bold uppercase text-[#4A041C] flex items-center gap-1.5">
                      <Ticket size={16} className="text-[#D81B60]" /> Escolha o Dia &{' '}
                      {permiteMesas && permiteIndividuais
                        ? 'Mesas ou Ingressos'
                        : permiteMesas
                        ? 'Sua(s) Mesa(s)'
                        : 'Seus Ingressos'}
                    </p>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                        Data / Sessão do Evento
                      </label>
                      <select
                        value={sessaoSelecionadaId}
                        onChange={(e) => {
                          setSessaoSelecionadaId(e.target.value);
                          setMesasSelecionadas([]);
                        }}
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm font-bold text-zinc-900"
                      >
                        {sessoesDisponiveis.map((s, idx) => (
                          <option key={s.id} value={s.id}>
                            Dia {idx + 1}: {s.data?.split('-').reverse().join('/')} (
                            {s.horaInicio} às {s.horaFim})
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap gap-3 mt-1.5 text-[11px] font-bold">
                        {permiteIndividuais && (
                          <span className="text-emerald-700">
                            🎟️ {ingressosRestantesSessao} ingresso(s) individuais
                            disponíveis
                          </span>
                        )}
                        {permiteMesas && (
                          <span className="text-amber-800">
                            🪑 {mesasRestantesSessao} de {totalMesasSessao} mesa(s)
                            disponíveis ({lugaresPorMesa} lugares/mesa)
                          </span>
                        )}
                      </div>
                    </div>

                    {permiteMesas && (
                      <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-300 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="flex items-center gap-1.5 text-xs font-bold uppercase text-amber-950">
                              <Grid size={14} className="text-amber-700" /> Reserva de
                              Mesas ({lugaresPorMesa} lugares por mesa)
                            </span>
                            <span className="text-xs font-bold text-[#D81B60]">
                              R$ {precoMesa.toFixed(2).replace('.', ',')} / mesa
                            </span>
                          </div>
                          {mesasSelecionadas.length > 0 && (
                            <span className="px-2.5 py-1 rounded-lg bg-[#4A041C] text-white text-[11px] font-bold">
                              {mesasSelecionadas.length} selecionada(s)
                            </span>
                          )}
                        </div>

                        {fotosMapaMesas.length > 0 ? (
                          <div className="space-y-1.5">
                            <span className="block text-[10px] font-bold uppercase text-zinc-600">
                              Mapa do Salão (clique para ampliar):
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {fotosMapaMesas.map((urlMapa, idxMapa) => (
                                <button
                                  key={idxMapa}
                                  type="button"
                                  onClick={() => setFotoMapaModalUrl(urlMapa)}
                                  className="group relative rounded-xl overflow-hidden shadow-md border border-amber-300"
                                >
                                  <img
                                    src={urlMapa}
                                    alt={`Mapa de Mesas ${idxMapa + 1}`}
                                    className="w-24 h-16 object-cover group-hover:scale-105 transition"
                                  />
                                  <span className="absolute inset-0 bg-black/45 text-white text-[10px] font-bold flex items-center justify-center gap-1 opacity-90 group-hover:opacity-100">
                                    <ZoomIn size={12} /> Mapa {idxMapa + 1}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="text-[11px] text-amber-900/80 bg-white/80 rounded-lg px-2.5 py-1.5 border border-amber-200">
                            Mapa visual ainda não anexado pela organização — escolha abaixo o
                            número da mesa desejada.
                          </p>
                        )}

                        {totalMesasSessao > 0 ? (
                          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-56 overflow-y-auto pr-1">
                            {Array.from(
                              { length: totalMesasSessao },
                              (_, i) => i + 1
                            ).map((numMesa) => {
                              const ocupada = mesasOcupadasSessao.includes(numMesa);
                              const selecionada = mesasSelecionadas.includes(numMesa);
                              const labelNum = String(numMesa).padStart(2, '0');
                              return (
                                <button
                                  key={numMesa}
                                  type="button"
                                  disabled={ocupada}
                                  onClick={() => toggleNumeroMesa(numMesa)}
                                  className={`py-2 px-1.5 rounded-lg border text-center transition ${
                                    ocupada
                                      ? 'bg-zinc-200 border-zinc-300 text-zinc-400 cursor-not-allowed line-through'
                                      : selecionada
                                      ? 'bg-[#D81B60] border-[#D81B60] text-white shadow-sm'
                                      : 'bg-white border-zinc-300 text-zinc-800 hover:border-[#4A041C]'
                                  }`}
                                >
                                  <span className="block text-[11px] font-bold">
                                    Mesa {labelNum}
                                  </span>
                                  <span className="block text-[9px] opacity-85">
                                    {ocupada
                                      ? 'Ocupada'
                                      : selecionada
                                      ? 'Escolhida'
                                      : 'Livre'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-xs text-zinc-500">
                            Nenhuma mesa configurada para esta sessão.
                          </p>
                        )}
                      </div>
                    )}

                    {permiteIndividuais && (
                      <div className="space-y-2">
                        {permiteMesas && (
                          <span className="block text-[11px] font-bold uppercase text-zinc-700">
                            Ingressos Individuais (Opcional)
                          </span>
                        )}
                        <div
                          className={`grid ${
                            temMeiaEntrada ? 'grid-cols-2' : 'grid-cols-1'
                          } gap-3`}
                        >
                          <div className="p-3 rounded-xl bg-white border border-zinc-200">
                            <span className="block text-xs font-bold text-zinc-900">
                              Inteira
                            </span>
                            <span className="block text-xs font-bold text-[#D81B60] mb-1.5">
                              R$ {precoInteira.toFixed(2).replace('.', ',')}
                            </span>
                            <input
                              type="number"
                              min="0"
                              max={ingressosRestantesSessao}
                              value={qtdInteira}
                              onChange={(e) =>
                                setQtdInteira(Math.max(0, Number(e.target.value)))
                              }
                              className="w-full rounded-lg border border-zinc-300 p-1.5 text-center font-bold text-sm"
                            />
                          </div>

                          {temMeiaEntrada && (
                            <div className="p-3 rounded-xl bg-white border border-zinc-200">
                              <span className="block text-xs font-bold text-zinc-900">
                                Meia-Entrada
                              </span>
                              <span className="block text-xs font-bold text-[#D81B60] mb-1.5">
                                R$ {precoMeia.toFixed(2).replace('.', ',')}
                              </span>
                              <input
                                type="number"
                                min="0"
                                max={ingressosRestantesSessao}
                                value={qtdMeia}
                                onChange={(e) =>
                                  setQtdMeia(Math.max(0, Number(e.target.value)))
                                }
                                className="w-full rounded-lg border border-zinc-300 p-1.5 text-center font-bold text-sm"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {alunoExistente && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-950 flex items-center gap-2">
                    <UserCheck size={18} className="text-emerald-600 shrink-0" />
                    <span>
                      <strong>Cadastro de aluno(a) identificado!</strong> Sua matrícula
                      será vinculada diretamente ao seu perfil de{' '}
                      <strong>{alunoExistente.nome}</strong> sem criar duplicidade.
                    </span>
                  </div>
                )}

                {tipo === 'curso' && infoDescontoPublico.aplicavel && (
                  <div
                    className={`p-3 rounded-xl border text-xs space-y-1 ${
                      infoDescontoPublico.economiaReais > 0
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                        : 'bg-pink-50/70 border-[#D81B60]/30 text-[#4A041C]'
                    }`}
                  >
                    <p className="font-bold uppercase text-[11px]">
                      🎯 {infoDescontoPublico.descricaoRegra}
                    </p>
                    {infoDescontoPublico.economiaReais > 0 ? (
                      <p>
                        Valor original:{' '}
                        <span className="line-through">
                          R$ {infoDescontoPublico.valorSemDesconto.toFixed(2).replace('.', ',')}
                        </span>{' '}
                        • Valor com desconto:{' '}
                        <strong className="text-emerald-700">
                          R$ {infoDescontoPublico.valorFinalCobrado.toFixed(2).replace('.', ',')}
                        </strong>{' '}
                        (economia de R$ {infoDescontoPublico.economiaReais.toFixed(2).replace('.', ',')})
                      </p>
                    ) : (
                      <p className="text-[11px]">
                        Este curso faz parte do programa de atividades acumuláveis (descontos progressivos a partir do 2º curso até {item.tetoDescontoPct || 50}%).
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      CPF (Busca cadastro existente)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={14}
                      required
                      placeholder="000.000.000-00"
                      value={cpf}
                      onChange={(e) => {
                        const formatado = formatarCpf(e.target.value);
                        setCpf(formatado);
                        if (limparDigitos(formatado).length === 11) {
                          verificarAlunoPrincipal(formatado, email);
                        }
                      }}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      E-mail
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="seuemail@exemplo.com"
                      value={email}
                      onBlur={() => verificarAlunoPrincipal(cpf, email)}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Nome Completo
                  </label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      WhatsApp
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={15}
                      required
                      placeholder="(68) 99999-9999"
                      value={telefone}
                      onChange={(e) => setTelefone(formatarWhatsapp(e.target.value))}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Data de Nascimento
                    </label>
                    <input
                      type="date"
                      required
                      value={dataNascimento}
                      onChange={(e) => setDataNascimento(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Endereço
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Rua, Número, Bairro"
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-sm"
                  />
                </div>

                {tipo === 'curso' && modalidadeInscricao === 'casal' && (
                  <div className="p-4 rounded-2xl bg-zinc-50 border-2 border-[#D81B60]/40 space-y-3">
                    <p className="text-xs font-bold uppercase text-[#4A041C] flex items-center gap-1.5">
                      <Users size={15} className="text-[#D81B60]" /> Dados do(a)
                      Parceiro(a) da Dupla
                    </p>

                    {parceiroExistente && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-[11px] text-emerald-950 flex items-center gap-2">
                        <UserCheck size={15} className="text-emerald-600 shrink-0" />
                        <span>
                          <strong>Aluno(a) identificado(a):</strong>{' '}
                          {parceiroExistente.nome} já possui cadastro no Studio!
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                          CPF do(a) Parceiro(a)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={14}
                          required
                          placeholder="000.000.000-00"
                          value={cpfParceiro}
                          onChange={(e) => {
                            const formatado = formatarCpf(e.target.value);
                            setCpfParceiro(formatado);
                            if (limparDigitos(formatado).length === 11) {
                              verificarParceiro(formatado, emailParceiro);
                            }
                          }}
                          className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                          E-mail do(a) Parceiro(a)
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="email@exemplo.com"
                          value={emailParceiro}
                          onBlur={() => verificarParceiro(cpfParceiro, emailParceiro)}
                          onChange={(e) => setEmailParceiro(e.target.value)}
                          className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                        Nome Completo do(a) Parceiro(a)
                      </label>
                      <input
                        type="text"
                        required
                        value={nomeParceiro}
                        onChange={(e) => setNomeParceiro(e.target.value)}
                        className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                          WhatsApp do(a) Parceiro(a)
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={15}
                          required
                          placeholder="(68) 99999-9999"
                          value={telefoneParceiro}
                          onChange={(e) =>
                            setTelefoneParceiro(formatarWhatsapp(e.target.value))
                          }
                          className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                          Data de Nascimento
                        </label>
                        <input
                          type="date"
                          required
                          value={dataNascimentoParceiro}
                          onChange={(e) =>
                            setDataNascimentoParceiro(e.target.value)
                          }
                          className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] py-3.5 text-sm font-bold uppercase tracking-wider text-white transition shadow-md"
                  >
                    <CreditCard size={18} />
                    Ir para Pagamento (R${' '}
                    {valorTotalCalculado.toFixed(2).replace('.', ',')})
                  </button>
                </div>
              </form>
            )}

            {etapa === 'pagamento' && (
              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
                  <div>
                    <span className="text-xs font-bold uppercase text-zinc-500">
                      Total a Pagar
                    </span>
                    <p className="text-3xl font-bold font-condensed text-[#4A041C]">
                      R$ {valorTotalCalculado.toFixed(2).replace('.', ',')}
                    </p>
                    {tipo === 'evento' ? (
                      <span className="text-xs text-zinc-500">
                        {resumoItensEvento}
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-500">
                        {modalidadeInscricao === 'casal'
                          ? `Inscrição em Casal (${nome} & ${nomeParceiro})`
                          : `Inscrição Individual (${nome})`}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => setEtapa('dados')}
                    className="text-xs font-bold text-zinc-500 hover:text-zinc-800 underline"
                  >
                    Editar dados
                  </button>
                </div>

                {MERCADO_PAGO_ATIVO && (
                  <div className="p-4 rounded-2xl bg-sky-50 border border-sky-300 space-y-2.5">
                    <p className="text-xs font-bold uppercase text-sky-950">
                      Opção 1: Checkout Automático Mercado Pago (PIX ou Cartão)
                    </p>
                    <button
                      type="button"
                      disabled={gerandoLinkMp}
                      onClick={handlePagarComMercadoPago}
                      className="flex items-center justify-center gap-2 w-full rounded-xl bg-sky-600 hover:bg-sky-700 py-3 text-xs font-bold uppercase text-white shadow-sm transition"
                    >
                      {gerandoLinkMp
                        ? 'Gerando Link Mercado Pago...'
                        : 'Pagar Agora no Mercado Pago'}
                      <ExternalLink size={15} />
                    </button>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex items-center justify-between text-xs text-zinc-600">
                    <span className="font-bold uppercase text-[#4A041C]">
                      {MERCADO_PAGO_ATIVO
                        ? 'Opção 2: Transferência PIX Direta'
                        : 'Pagamento via PIX Direto'}
                    </span>
                    <span className="font-bold text-zinc-800">{DADOS_PIX_STUDIO.banco}</span>
                  </div>

                  <p className="text-xs text-zinc-600">
                    Favorecido: <strong>{DADOS_PIX_STUDIO.favorecido}</strong> • CNPJ:{' '}
                    <strong>{DADOS_PIX_STUDIO.chaveFormatada}</strong>
                  </p>

                  <div className="flex items-center justify-between gap-2 bg-white p-3 rounded-xl border border-zinc-300">
                    <div className="truncate">
                      <span className="block text-[10px] uppercase text-zinc-400">
                        Chave PIX (CNPJ) — {DADOS_PIX_STUDIO.favorecido}
                      </span>
                      <span className="font-mono text-sm font-bold text-zinc-800">
                        {DADOS_PIX_STUDIO.chave}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={copiarChavePix}
                      className="flex items-center gap-1 rounded-lg bg-[#4A041C] px-3 py-2 text-xs font-bold text-white shrink-0"
                    >
                      {pixCopiado ? <Check size={14} /> : <Copy size={14} />}
                      {pixCopiado ? 'Copiado!' : 'Copiar Chave'}
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                    <p className="text-[11px] font-bold uppercase text-amber-900">
                      Realize o PIX para {DADOS_PIX_STUDIO.favorecido} ({DADOS_PIX_STUDIO.banco}) e
                      envie o comprovante no WhatsApp:
                    </p>
                    <input
                      type="text"
                      placeholder="ID da transação ou nome do titular da conta (opcional)"
                      value={idTransacao}
                      onChange={(e) => setIdTransacao(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={processando}
                      onClick={() => finalizarRegistroPago(false)}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3 text-xs font-bold uppercase tracking-wider text-white transition"
                    >
                      <MessageCircle size={16} />
                      {processando
                        ? 'Registrando inscrição...'
                        : 'Concluir & Enviar Comprovante no WhatsApp'}
                    </button>
                  </div>
                </div>

                <p className="text-[11px] text-center text-zinc-500 flex items-center justify-center gap-1">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  {tipo === 'evento'
                    ? 'Sua reserva fica registrada para conferência assim que o comprovante PIX for validado.'
                    : 'Sua inscrição fica registrada para conferência e ativação do acesso de aluno assim que o PIX cair na conta.'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {fotoMapaModalUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setFotoMapaModalUrl(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-zinc-950 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setFotoMapaModalUrl(null)}
              className="absolute top-3 right-3 z-10 bg-black/75 hover:bg-black text-white p-2 rounded-full"
            >
              <X size={18} />
            </button>
            <img
              src={fotoMapaModalUrl}
              alt="Mapa de Mesas Ampliado"
              className="w-full max-h-[82vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
