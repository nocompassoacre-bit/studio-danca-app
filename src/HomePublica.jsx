import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  getDocs,
  doc,
  addDoc,
  runTransaction,
} from 'firebase/firestore';
import {
  User,
  GraduationCap,
  Presentation,
  Users,
  ArrowRight,
  MessageCircle,
  Sparkles,
  Calendar,
  Clock,
  MapPin,
  Ticket,
  Info,
  X,
  CheckCircle2,
  ArrowUpRight,
  ShoppingBag,
  Tag,
  Layers,
  Award,
  Music,
  ZoomIn,
  ShieldCheck,
  Bell,
} from 'lucide-react';
import { db } from './firebase';
import LoginModal from './LoginModal';
import CourseCard, { analisarCronogramaCurso } from './CourseCard';

const WHATSAPP_STUDIO = '5568999533619';

function obterDataLocalISO(date = new Date()) {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function formatarDataEventoBr(dataStr) {
  if (!dataStr) return 'Data a definir';
  if (dataStr.includes('/')) return dataStr;
  const partes = dataStr.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : dataStr;
}

function formatarMoedaBr(valor) {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

function obterFotosProduto(prod) {
  if (!prod) return [];
  if (Array.isArray(prod.fotos) && prod.fotos.length > 0) {
    return prod.fotos.filter(Boolean);
  }
  const unica = prod.cardUrl || prod.imagemUrl;
  return unica ? [unica] : [];
}

function obterPrecoUnitarioProduto(prod) {
  if (!prod) return 0;
  const precoBase = Number(prod.preco || 0);
  const precoPromo = Number(prod.precoPromocional || 0);
  const temPromo = precoPromo > 0 && precoPromo < precoBase;
  return temPromo ? precoPromo : precoBase;
}

function verificarCursoFinalizado(curso, hojeIso) {
  if (curso?.ativo === false) return true;
  const datas = Array.isArray(curso?.datasAulas)
    ? [...curso.datasAulas].filter(Boolean).sort()
    : [];
  if (datas.length > 0) {
    const ultimaData = datas[datas.length - 1];
    return ultimaData < hojeIso;
  }
  return false;
}

function ordenarCursosPorExecucao(a, b) {
  const infoA = analisarCronogramaCurso(a);
  const infoB = analisarCronogramaCurso(b);

  if (infoA.prioridade !== infoB.prioridade) {
    return infoA.prioridade - infoB.prioridade;
  }

  if (infoA.dataReferencia !== infoB.dataReferencia) {
    return infoA.dataReferencia.localeCompare(infoB.dataReferencia);
  }

  const horaA = String(a.horaInicio || '99:99');
  const horaB = String(b.horaInicio || '99:99');
  if (horaA !== horaB) {
    return horaA.localeCompare(horaB);
  }

  return String(a.titulo || '').localeCompare(String(b.titulo || ''));
}

export default function HomePublica() {
  const navigate = useNavigate();
  const [perfilSelecionado, setPerfilSelecionado] = useState(null);
  const [cursos, setCursos] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [editaisBolsas, setEditaisBolsas] = useState([]);
  const [filtro, setFiltro] = useState('todos'); // 'todos' | 'Dança de Salão' | 'Ballet' | 'ferias'
  const [filtroCategoriaProduto, setFiltroCategoriaProduto] = useState('todos');
  const [eventoDetalhes, setEventoDetalhes] = useState(null);
  const [rolouPagina, setRolouPagina] = useState(false);

  // Estados do modal de produto, galeria, zoom e reserva/verificação de compra
  const [produtoDetalhes, setProdutoDetalhes] = useState(null);
  const [fotoAtivaIndex, setFotoAtivaIndex] = useState(0);
  const [fotoExpandidaUrl, setFotoExpandidaUrl] = useState(null);
  const [variacaoEscolhida, setVariacaoEscolhida] = useState('');
  const [quantidadeCompra, setQuantidadeCompra] = useState(1);
  const [compradorNome, setCompradorNome] = useState('');
  const [compradorTelefone, setCompradorTelefone] = useState('');
  const [compradorObservacao, setCompradorObservacao] = useState('');
  const [etapaCompra, setEtapaCompra] = useState('detalhes'); // 'detalhes' | 'verificacao' | 'concluida'
  const [erroCompra, setErroCompra] = useState('');
  const [reservandoProduto, setReservandoProduto] = useState(false);
  const [reservaConfirmada, setReservaConfirmada] = useState(null);

  useEffect(() => {
    const aoRolar = () => {
      setRolouPagina(window.scrollY > 140);
    };
    aoRolar();
    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => window.removeEventListener('scroll', aoRolar);
  }, []);

  const buscarProdutosAtivos = async () => {
    const snapProdutos = await getDocs(collection(db, 'produtos'));
    return snapProdutos.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => p.ativo !== false)
      .sort((a, b) => Number(Boolean(b.destaque)) - Number(Boolean(a.destaque)));
  };

  useEffect(() => {
    const carregarDadosPublicos = async () => {
      try {
        const [
          snapCursos,
          snapEventos,
          listaProdutos,
          snapEditais,
          snapEditaisLegado,
        ] = await Promise.all([
          getDocs(collection(db, 'cursos')).catch(() => ({ docs: [] })),
          getDocs(collection(db, 'eventos')).catch(() => ({ docs: [] })),
          buscarProdutosAtivos().catch(() => []),
          getDocs(collection(db, 'editais_bolsa')).catch(() => ({ docs: [] })),
          getDocs(collection(db, 'editais_bolsas')).catch(() => ({ docs: [] })),
        ]);

        const listaCursos = snapCursos.docs
          .map((d) => ({
            id: d.id,
            ...d.data(),
          }))
          .filter((c) => c.visivelHome !== false)
          .sort(ordenarCursosPorExecucao);

        const listaEventos = snapEventos.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter(
            (ev) =>
              ev.ativo !== false &&
              !ev.apenasEquipeBolsistas &&
              ev.visivelHome !== false
          )
          .sort((a, b) => (a.data || '').localeCompare(b.data || ''));

        const hojeIso = obterDataLocalISO();
        const mapaEditais = new Map();
        [...(snapEditais.docs || []), ...(snapEditaisLegado.docs || [])].forEach((d) => {
          mapaEditais.set(d.id, { id: d.id, ...d.data() });
        });

        const listaEditais = Array.from(mapaEditais.values())
          .filter((ed) => {
            const status = String(ed.status || '').trim().toLowerCase();
            const encerrado =
              ed.ativo === false ||
              ed.aberto === false ||
              ['encerrado', 'encerrada', 'fechado', 'fechada', 'inativo', 'inativa'].includes(status);
            if (encerrado) return false;
            const encerramento = String(ed.dataEncerramento || '').slice(0, 10);
            if (/^\d{4}-\d{2}-\d{2}$/.test(encerramento) && encerramento < hojeIso) return false;
            return true;
          })
          .sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));

        setCursos(listaCursos);
        setEventos(listaEventos);
        setProdutos(listaProdutos);
        setEditaisBolsas(listaEditais);
      } catch (error) {
        console.error('Erro ao buscar dados públicos:', error);
      }
    };
    carregarDadosPublicos();
  }, []);

  const irParaSecaoComFiltro = (idSecao, novoFiltroCurso = null) => {
    if (novoFiltroCurso) {
      setFiltro(novoFiltroCurso);
    }
    const el = document.getElementById(idSecao);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Ação ao clicar no ícone/notificação "Seja um Bolsista" no topo
  const handleAbrirInscricaoBolsista = () => {
    if (editaisBolsas.length === 1) {
      const unicoEdital = editaisBolsas[0];
      if (unicoEdital.linkInscricao) {
        window.open(unicoEdital.linkInscricao, '_blank', 'noopener,noreferrer');
      } else {
        navigate(`/selecao-bolsa/${unicoEdital.id}`);
      }
      return;
    }
    irParaSecaoComFiltro('editais-bolsas');
  };

  const hojeIso = obterDataLocalISO();

  const cursosFiltrados = cursos.filter((c) => {
    if (filtro === 'todos') return true;
    if (filtro === 'ferias') return c.tipo === 'ferias';
    return (c.frente || 'Dança de Salão') === filtro;
  });

  const cursosAtivosHome = cursosFiltrados
    .filter((c) => !verificarCursoFinalizado(c, hojeIso))
    .sort(ordenarCursosPorExecucao);

  const cursosArquivadosHome = cursosFiltrados
    .filter((c) => verificarCursoFinalizado(c, hojeIso))
    .sort((a, b) => {
      const ultimaA = Array.isArray(a.datasAulas)
        ? [...a.datasAulas].filter(Boolean).sort().pop() || ''
        : '';
      const ultimaB = Array.isArray(b.datasAulas)
        ? [...b.datasAulas].filter(Boolean).sort().pop() || ''
        : '';
      return ultimaB.localeCompare(ultimaA);
    });

  const categoriasProdutosDisponiveis = Array.from(
    new Set(produtos.map((p) => p.categoria).filter(Boolean))
  );

  const produtosFiltrados = produtos.filter((p) =>
    filtroCategoriaProduto === 'todos'
      ? true
      : p.categoria === filtroCategoriaProduto
  );

  const handleComprarOuConfirmarEvento = (evento) => {
    setEventoDetalhes(null);
    navigate(`/inscricao/evento/${evento.id}`);
  };

  const abrirDetalhesProduto = (prod) => {
    const ehEncomenda = Boolean(prod.sobEncomenda);
    const temVar =
      prod.temVariacoes && Array.isArray(prod.variacoes) && prod.variacoes.length > 0;

    setProdutoDetalhes(prod);
    setFotoAtivaIndex(0);
    setQuantidadeCompra(1);
    setEtapaCompra('detalhes');
    setErroCompra('');
    setReservaConfirmada(null);

    if (temVar) {
      const primeiraDisponivel = ehEncomenda
        ? prod.variacoes[0]
        : prod.variacoes.find((v) => Number(v.estoque || 0) > 0) || prod.variacoes[0];
      setVariacaoEscolhida(primeiraDisponivel?.rotulo || '');
    } else {
      setVariacaoEscolhida('');
    }
  };

  const fecharModalProduto = () => {
    if (reservandoProduto) return;
    setProdutoDetalhes(null);
    setFotoAtivaIndex(0);
    setEtapaCompra('detalhes');
    setErroCompra('');
    setReservaConfirmada(null);
  };

  const avancarParaVerificacaoCompra = () => {
    if (!produtoDetalhes) return;
    setErroCompra('');

    const ehEncomenda = Boolean(produtoDetalhes.sobEncomenda);
    const temVar =
      produtoDetalhes.temVariacoes &&
      Array.isArray(produtoDetalhes.variacoes) &&
      produtoDetalhes.variacoes.length > 0;

    if (temVar && !variacaoEscolhida) {
      setErroCompra('Selecione uma opção de tamanho ou modelo.');
      return;
    }

    const qtd = Math.max(1, Number(quantidadeCompra) || 1);
    if (!ehEncomenda) {
      const disp = temVar
        ? Number(
            produtoDetalhes.variacoes.find((v) => v.rotulo === variacaoEscolhida)
              ?.estoque || 0
          )
        : Number(produtoDetalhes.estoque || 0);

      if (disp <= 0) {
        setErroCompra('Este item está sem estoque para reserva imediata.');
        return;
      }
      if (qtd > disp) {
        setErroCompra(`Quantidade indisponível. Máximo disponível: ${disp} unidade(s).`);
        return;
      }
    }

    if (!compradorNome.trim() || !compradorTelefone.trim()) {
      setErroCompra('Preencha seu nome e WhatsApp para verificar e confirmar a reserva.');
      return;
    }

    setEtapaCompra('verificacao');
  };

  const handleConfirmarReservaEBaixaEstoque = async () => {
    if (!produtoDetalhes) return;
    setErroCompra('');

    const ehEncomenda = Boolean(produtoDetalhes.sobEncomenda);
    const temVar =
      produtoDetalhes.temVariacoes &&
      Array.isArray(produtoDetalhes.variacoes) &&
      produtoDetalhes.variacoes.length > 0;
    const qtd = Math.max(1, Number(quantidadeCompra) || 1);
    const precoUnitario = obterPrecoUnitarioProduto(produtoDetalhes);

    setReservandoProduto(true);
    try {
      const codigoReserva = `RES-${Math.random()
        .toString(36)
        .substring(2, 7)
        .toUpperCase()}`;
      const agora = new Date().toISOString();
      let variacaoEncontrada = null;

      await runTransaction(db, async (transaction) => {
        const prodRef = doc(db, 'produtos', produtoDetalhes.id);
        const prodSnap = await transaction.get(prodRef);

        if (!prodSnap.exists()) {
          throw new Error('Produto não encontrado no catálogo.');
        }

        const dadosAtuais = prodSnap.data();
        if (dadosAtuais.ativo === false) {
          throw new Error('Este produto não está mais disponível na loja.');
        }

        const produtoEhEncomenda = Boolean(dadosAtuais.sobEncomenda);
        const produtoTemVar =
          dadosAtuais.temVariacoes && Array.isArray(dadosAtuais.variacoes);

        if (produtoTemVar && variacaoEscolhida) {
          variacaoEncontrada = dadosAtuais.variacoes.find(
            (v) => v.rotulo === variacaoEscolhida
          );
          if (!variacaoEncontrada) {
            throw new Error('A variação selecionada não existe mais.');
          }
        }

        // Baixa no estoque somente quando o produto NÃO for apenas sob encomenda
        if (!produtoEhEncomenda) {
          if (produtoTemVar && variacaoEscolhida) {
            const saldoAtualVar = Number(variacaoEncontrada.estoque || 0);
            if (saldoAtualVar < qtd) {
              throw new Error(
                `Estoque insuficiente para "${variacaoEscolhida}". Disponível: ${saldoAtualVar} un.`
              );
            }
            const novasVariacoes = dadosAtuais.variacoes.map((v) =>
              v.rotulo === variacaoEscolhida
                ? { ...v, estoque: saldoAtualVar - qtd }
                : v
            );
            const novoEstoqueGeral = novasVariacoes.reduce(
              (acc, v) => acc + Number(v.estoque || 0),
              0
            );
            transaction.update(prodRef, {
              variacoes: novasVariacoes,
              estoque: novoEstoqueGeral,
              atualizadoEm: agora,
            });
          } else {
            const saldoAtualGeral = Number(dadosAtuais.estoque || 0);
            if (saldoAtualGeral < qtd) {
              throw new Error(
                `Estoque insuficiente. Restam apenas ${saldoAtualGeral} unidade(s).`
              );
            }
            transaction.update(prodRef, {
              estoque: saldoAtualGeral - qtd,
              atualizadoEm: agora,
            });
          }
        }
      });

      const valorTotal = precoUnitario * qtd;

      const lancamentoFinanceiro = await addDoc(collection(db, 'financeiro'), {
        descricao: `Loja (${codigoReserva}): ${qtd}x ${produtoDetalhes.nome}${
          variacaoEscolhida ? ` [${variacaoEscolhida}]` : ''
        } - ${compradorNome.trim()}`,
        valor: valorTotal,
        tipo: 'receita',
        tipoItem: 'produto',
        produtoId: produtoDetalhes.id,
        status: 'pendente',
        dataVencimento: agora.split('T')[0],
        criadoEm: agora,
      });

      const registroReserva = {
        codigoReserva,
        produtoId: produtoDetalhes.id,
        produtoNome: produtoDetalhes.nome,
        variacaoId: variacaoEncontrada?.id || null,
        variacaoRotulo: variacaoEscolhida || '',
        quantidade: qtd,
        precoUnitario,
        valorTotal,
        sobEncomenda: ehEncomenda,
        compradorNome: compradorNome.trim(),
        compradorTelefone: compradorTelefone.trim(),
        observacao: compradorObservacao.trim(),
        financeiroId: lancamentoFinanceiro.id,
        status: 'reservado',
        criadoEm: agora,
      };

      await addDoc(collection(db, 'reservas_produtos'), registroReserva);

      const produtosAtualizados = await buscarProdutosAtivos();
      setProdutos(produtosAtualizados);
      const itemAtualizado =
        produtosAtualizados.find((p) => p.id === produtoDetalhes.id) ||
        produtoDetalhes;
      setProdutoDetalhes(itemAtualizado);

      setReservaConfirmada(registroReserva);
      setEtapaCompra('concluida');
      setCompradorObservacao('');
    } catch (err) {
      setErroCompra(err.message || 'Erro ao reservar produto.');
    } finally {
      setReservandoProduto(false);
    }
  };

  const montarLinkWhatsappReserva = (reserva) => {
    const tipoTexto = reserva.sobEncomenda ? 'encomenda' : 'reserva';
    const detalheVar = reserva.variacaoRotulo
      ? `\n• Opção: ${reserva.variacaoRotulo}`
      : '';
    const detalheObs = reserva.observacao
      ? `\n• Obs.: ${reserva.observacao}`
      : '';
    const texto = `Olá! Acabei de registrar uma ${tipoTexto} na loja do Studio No Compasso:\n• Código: *${reserva.codigoReserva}*\n• Produto: ${reserva.quantidade}x *${reserva.produtoNome}*${detalheVar}\n• Total: *${formatarMoedaBr(reserva.valorTotal)}*\n• Comprador: ${reserva.compradorNome} (${reserva.compradorTelefone})${detalheObs}`;
    return `https://wa.me/${WHATSAPP_STUDIO}?text=${encodeURIComponent(texto)}`;
  };

  const obterPrecoInteira = (ev) =>
    Number(ev?.valorInteira ?? ev?.valorIngresso ?? ev?.valor ?? 0);

  const obterPrecoMeia = (ev) => {
    const inteira = obterPrecoInteira(ev);
    return Number(ev?.valorMeia ?? (inteira > 0 ? inteira / 2 : 0));
  };

  const atalhosRapidos = [
    {
      id: 'salao',
      label: 'Dança de Salão',
      icone: Music,
      onClick: () => irParaSecaoComFiltro('cursos', 'Dança de Salão'),
    },
    {
      id: 'ballet',
      label: 'Ballet',
      icone: Sparkles,
      onClick: () => irParaSecaoComFiltro('cursos', 'Ballet'),
    },
    {
      id: 'eventos',
      label: 'Eventos',
      icone: Ticket,
      onClick: () => irParaSecaoComFiltro('eventos'),
    },
    {
      id: 'catalogo',
      label: 'Produtos',
      icone: ShoppingBag,
      onClick: () => irParaSecaoComFiltro('catalogo'),
    },
    ...(editaisBolsas.length > 0
      ? [
          {
            id: 'bolsas',
            label: 'Seja um Bolsista',
            icone: GraduationCap,
            destaque: true,
            onClick: handleAbrirInscricaoBolsista,
          },
        ]
      : []),
  ];

  const cardsAcesso = [
    {
      id: 'aluno',
      titulo: 'ALUNOS',
      icone: User,
      bg: 'bg-gradient-to-b from-[#3A0618] to-[#1F030D]',
      border: 'border-[#C5A059]/60 hover:border-[#E91E63]',
    },
    {
      id: 'bolsista',
      titulo: 'BOLSISTA',
      icone: GraduationCap,
      bg: 'bg-gradient-to-b from-[#1F1F24] to-[#121216]',
      border: 'border-[#C5A059]/60 hover:border-[#22D3EE]',
    },
    {
      id: 'prof',
      titulo: 'PROFESSOR',
      icone: Presentation,
      bg: 'bg-gradient-to-b from-[#6B0A2B] to-[#360415]',
      border: 'border-[#C5A059]/60 hover:border-[#D81B60]',
    },
    {
      id: 'admin',
      titulo: 'COORDENAÇÃO',
      icone: Users,
      bg: 'bg-gradient-to-b from-[#18181C] to-[#0D0D10]',
      border: 'border-[#C5A059]/60 hover:border-[#C5A059]',
    },
  ];

  const fotosModalProduto = obterFotosProduto(produtoDetalhes);
  const fotoAtualModal =
    fotosModalProduto[fotoAtivaIndex] || fotosModalProduto[0] || null;
  const modalEhEncomenda = Boolean(produtoDetalhes?.sobEncomenda);
  const modalTemVariacoes = Boolean(
    produtoDetalhes?.temVariacoes &&
      Array.isArray(produtoDetalhes?.variacoes) &&
      produtoDetalhes.variacoes.length > 0
  );
  const variacaoAtualObj = modalTemVariacoes
    ? produtoDetalhes.variacoes.find((v) => v.rotulo === variacaoEscolhida)
    : null;
  const estoqueDisponivelModal = !produtoDetalhes
    ? 0
    : modalEhEncomenda
      ? 99
      : modalTemVariacoes
        ? variacaoAtualObj
          ? Number(variacaoAtualObj.estoque || 0)
          : produtoDetalhes.variacoes.reduce(
              (acc, v) => acc + Number(v.estoque || 0),
              0
            )
        : Number(produtoDetalhes.estoque || 0);
  const precoUnitarioModal = obterPrecoUnitarioProduto(produtoDetalhes);
  const totalEstimadoModal =
    precoUnitarioModal * Math.max(1, Number(quantidadeCompra) || 1);

  return (
    <div className="min-h-screen bg-[#0F0F12] text-white relative">
      {/* BARRA EMPILHADA NA LATERAL DIREITA — APARECE SOMENTE AO ROLAR A PÁGINA */}
      <aside
        aria-label="Atalhos rápidos flutuantes"
        className={`fixed right-3 sm:right-4 top-28 z-40 flex flex-col gap-2 bg-[#16161C]/92 backdrop-blur-md border border-[#C5A059]/35 p-2 rounded-2xl shadow-2xl transition-all duration-300 ${
          rolouPagina
            ? 'opacity-100 translate-x-0 pointer-events-auto'
            : 'opacity-0 translate-x-6 pointer-events-none'
        }`}
      >
        {atalhosRapidos.map((item) => {
          const Icone = item.icone;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              title={item.label}
              className={`group relative flex items-center gap-2 px-2.5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                item.destaque
                  ? 'bg-gradient-to-r from-[#D81B60] to-[#AD1457] text-white hover:brightness-110 shadow-lg'
                  : 'bg-[#1F1F28] text-zinc-300 hover:text-[#E5C17B] hover:bg-[#272733]'
              }`}
            >
              {item.destaque && (
                <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FDE68A] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#E5C17B]" />
                </span>
              )}
              <Icone size={15} className="shrink-0" />
              <span className="max-w-0 overflow-hidden group-hover:max-w-[140px] transition-all duration-300 whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </aside>

      <section className="relative min-h-[88vh] flex flex-col justify-between px-6 py-6 overflow-hidden border-b border-[#C5A059]/20">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-35"
          style={{ backgroundImage: "url('/hero-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F0F12]/85 via-[#1C040D]/75 to-[#0F0F12]" />

        {/* BARRA SUPERIOR (NOTIFICAÇÃO DE BOLSISTA + NAVEGAÇÃO POR CATEGORIAS) */}
        <div
          className={`relative z-20 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 transition-all duration-300 ${
            rolouPagina
              ? 'opacity-0 -translate-y-2 pointer-events-none'
              : 'opacity-100 translate-y-0'
          }`}
        >
          {/* NOTIFICAÇÃO / ÍCONE "SEJA UM BOLSISTA" QUANDO HOUVER INSCRIÇÕES ABERTAS */}
          <div>
            {editaisBolsas.length > 0 && (
              <button
                type="button"
                onClick={handleAbrirInscricaoBolsista}
                title={editaisBolsas[0]?.titulo || 'Inscrições abertas para bolsistas'}
                className="group relative inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#3A0618]/95 via-[#6B0A2B]/95 to-[#D81B60]/95 hover:brightness-110 border border-[#E5C17B]/70 px-3.5 py-2 text-left shadow-[0_10px_28px_-6px_rgba(216,27,96,0.65)] backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 cursor-pointer"
              >
                <span className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-black/35 border border-[#E5C17B]/50 text-[#FDE68A] shrink-0">
                  <GraduationCap size={17} />
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FDE68A] opacity-80" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-[#E5C17B] border border-[#3A0618]" />
                  </span>
                </span>

                <div className="leading-tight">
                  <span className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#FDE68A]">
                    <Bell size={10} className="animate-bounce" /> Inscrições Abertas
                  </span>
                  <span className="block text-xs font-bold uppercase tracking-wider text-white">
                    Seja um Bolsista
                  </span>
                </div>

                <ArrowUpRight
                  size={15}
                  className="text-[#FDE68A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform ml-0.5"
                />
              </button>
            )}
          </div>

          <nav
            aria-label="Navegação por categorias"
            className="ml-auto flex flex-wrap items-center justify-end gap-1.5 bg-black/50 backdrop-blur-md border border-[#C5A059]/30 px-2.5 py-1.5 rounded-2xl shadow-lg"
          >
            {atalhosRapidos
              .filter((item) => item.id !== 'bolsas')
              .map((item) => {
                const Icone = item.icone;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition cursor-pointer bg-[#1A1A22]/90 text-zinc-200 hover:text-[#E5C17B] border border-white/10"
                  >
                    <Icone size={13} className="text-[#E5C17B]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
          </nav>
        </div>

        <header className="relative z-10 flex flex-col items-center text-center mt-2">
          <img
            src="/logo-studio.png"
            alt="No Compasso Studio de Dança"
            className="h-24 md:h-28 object-contain drop-shadow-2xl"
          />

          <div className="mt-5 flex items-center gap-4">
            <span className="hidden sm:block h-[1px] w-16 bg-gradient-to-r from-transparent to-[#C5A059]" />
            <p className="text-2xl md:text-3xl italic font-serif text-[#E5C17B]">
              Seja bem-vindo(a)!
            </p>
            <span className="hidden sm:block h-[1px] w-16 bg-gradient-to-l from-transparent to-[#C5A059]" />
          </div>

          <p className="mt-2 text-xs md:text-sm tracking-[0.28em] uppercase text-zinc-300 font-semibold">
            ESCOLHA O SEU ACESSO
          </p>
        </header>

        <main className="relative z-10 max-w-5xl w-full mx-auto my-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {cardsAcesso.map((card) => {
            const Icone = card.icone;
            return (
              <button
                key={card.id}
                onClick={() => setPerfilSelecionado(card.id)}
                className={`group relative flex flex-col items-center justify-center py-9 px-6 rounded-2xl border ${card.border} ${card.bg} shadow-2xl transition-all duration-300 hover:-translate-y-1.5`}
              >
                <div className="w-16 h-16 rounded-full border border-[#C5A059] flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                  <Icone size={28} className="text-[#E5C17B]" strokeWidth={1.6} />
                </div>

                <span className="text-base font-bold tracking-[0.22em] text-white font-condensed">
                  {card.titulo}
                </span>

                <span className="w-8 h-[1px] bg-[#C5A059]/60 my-3" />

                <ArrowRight
                  size={18}
                  className="text-[#E5C17B] group-hover:translate-x-1.5 transition-transform"
                />
              </button>
            );
          })}
        </main>

        <footer className="relative z-10 max-w-6xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs tracking-[0.2em] text-zinc-400 uppercase">
          <div>
            <p>DANÇA É ENCONTRO,</p>
            <p>MOVIMENTO E CONEXÃO.</p>
            <span className="block w-8 h-[1px] bg-[#C5A059] mt-2" />
          </div>

          <a
            href={`https://wa.me/${WHATSAPP_STUDIO}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 text-[#E5C17B] hover:text-white transition"
          >
            <span className="p-2 rounded-full border border-[#C5A059]/60">
              <MessageCircle size={18} />
            </span>
            <span className="border-b border-[#C5A059]/50 pb-1">FALE CONOSCO</span>
            <ArrowRight size={14} />
          </a>
        </footer>
      </section>

      {/* SEÇÃO OPCIONAL: EDITAIS DE BOLSAS ABERTOS */}
      {editaisBolsas.length > 0 && (
        <section id="editais-bolsas" className="max-w-6xl mx-auto px-6 pt-14 pb-4">
          <div className="rounded-2xl bg-gradient-to-r from-[#2A0614] via-[#1C1422] to-[#16161F] border border-[#C5A059]/45 p-6 shadow-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#FDE68A]">
                  <Award size={15} /> Seleção & Programa de Bolsas
                </span>
                <h2 className="text-2xl md:text-3xl font-bold uppercase font-condensed text-white mt-1">
                  Seja um Bolsista • Processos Seletivos Abertos
                </h2>
              </div>
              <span className="self-start sm:self-center px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold uppercase">
                Inscrições Abertas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {editaisBolsas.map((ed) => {
                const thumbEdital = ed.cardUrl || ed.bannerUrl || ed.imagemUrl;
                return (
                  <div
                    key={ed.id}
                    className="rounded-xl bg-[#121217]/90 border border-zinc-800 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      {thumbEdital ? (
                        <img
                          src={thumbEdital}
                          alt={ed.titulo || 'Edital de Bolsas'}
                          className="w-12 h-12 rounded-lg object-cover shrink-0 shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#3A0618] to-[#1F030D] border border-[#C5A059]/40 flex items-center justify-center text-[#E5C17B] shrink-0">
                          <GraduationCap size={22} />
                        </div>
                      )}
                      <div>
                        <h3 className="text-base font-bold uppercase font-condensed text-[#E5C17B]">
                          {ed.titulo || 'Edital de Bolsas No Compasso'}
                        </h3>
                        {ed.dataAvaliacao && (
                          <p className="text-xs text-zinc-300 mt-1">
                            Avaliação presencial: <strong>{ed.dataAvaliacao}</strong>
                          </p>
                        )}
                        {ed.vigenciaMeses && (
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            Vigência da bolsa: <strong>{ed.vigenciaMeses} meses (100% integral)</strong>
                          </p>
                        )}
                        {ed.descricao && (
                          <p className="text-xs text-zinc-300 mt-1 line-clamp-2">
                            {ed.descricao}
                          </p>
                        )}
                        {ed.dataEncerramento && (
                          <p className="text-[11px] text-zinc-400 mt-1">
                            Prazo:{' '}
                            <strong>{formatarDataEventoBr(ed.dataEncerramento)}</strong>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
                      {ed.linkInscricao ? (
                        <a
                          href={ed.linkInscricao}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#D81B60] hover:bg-[#AD1457] px-3.5 py-2 text-xs font-bold uppercase text-white transition"
                        >
                          Inscrever-se Agora <ArrowUpRight size={14} />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate(`/selecao-bolsa/${ed.id}`)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#D81B60] hover:bg-[#AD1457] px-3.5 py-2 text-xs font-bold uppercase text-white transition cursor-pointer"
                        >
                          Inscrever-se Agora <ArrowUpRight size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* SEÇÃO 1: TURMAS FIXAS & CURSOS ESPECIAIS */}
      <section id="cursos" className="max-w-6xl mx-auto px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#D81B60]">
              Dança de Salão & Ballet
            </span>
            <h2 className="text-3xl md:text-4xl font-bold uppercase font-condensed mt-1">
              Turmas Fixas & Cursos Especiais
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'Dança de Salão', label: 'Dança de Salão' },
              { id: 'Ballet', label: 'Ballet' },
              { id: 'ferias', label: 'Cursos de Férias', icon: Sparkles },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFiltro(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                  filtro === tab.id
                    ? 'bg-[#D81B60] text-white'
                    : 'bg-[#18181F] text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {cursosAtivosHome.length === 0 && (filtro === 'todos' || cursosArquivadosHome.length === 0) ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#16161B] p-12 text-center text-zinc-400">
            <p className="text-lg font-semibold text-zinc-200">
              Novas turmas de Dança de Salão e Ballet sendo preparadas!
            </p>
            <p className="text-sm mt-1">
              Acesse o portal acima ou fale conosco pelo WhatsApp para reservar sua vaga.
            </p>
          </div>
        ) : (
          <div className="space-y-12">
            {cursosAtivosHome.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {cursosAtivosHome.map((curso) => (
                  <CourseCard key={curso.id} curso={curso} />
                ))}
              </div>
            )}

            {filtro !== 'todos' && cursosArquivadosHome.length > 0 && (
              <div className="pt-8 border-t border-zinc-800/80 space-y-5">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">
                    Histórico de Turmas
                  </span>
                  <h3 className="text-xl font-bold uppercase font-condensed text-zinc-400 mt-0.5">
                    Cursos & Turmas Finalizados ({cursosArquivadosHome.length})
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 opacity-80">
                  {cursosArquivadosHome.map((curso) => (
                    <CourseCard key={curso.id} curso={curso} encerrado />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* SEÇÃO 2: EVENTOS, BAILES & ESPETÁCULOS */}
      <section
        id="eventos"
        className="max-w-6xl mx-auto px-6 pb-16 pt-10 border-t border-zinc-800/70"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#E5C17B] flex items-center gap-2">
              <Ticket size={14} /> Bilheteria & Programação Cultural
            </span>
            <h2 className="text-3xl md:text-4xl font-bold uppercase font-condensed mt-1">
              Eventos, Bailes & Espetáculos
            </h2>
          </div>
          <p className="text-xs text-zinc-400 max-w-md">
            Confira os próximos bailes, workshops e apresentações do No Compasso. Veja os
            detalhes, compre seu ingresso ou confirme presença online.
          </p>
        </div>

        {eventos.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#16161B] p-10 text-center text-zinc-400">
            <p className="text-base font-semibold text-zinc-200">
              Nenhum evento aberto no momento.
            </p>
            <p className="text-xs mt-1">
              Em breve divulgaremos nossos próximos bailes, vivências e espetáculos!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {eventos.map((ev) => {
              const precoInt = obterPrecoInteira(ev);
              const ehGratuito = precoInt <= 0;
              const imagemEvento = ev.cardUrl || ev.bannerUrl;

              return (
                <div
                  key={ev.id}
                  className="group flex flex-col justify-between rounded-2xl bg-[#18181F] border border-[#C5A059]/30 hover:border-[#C5A059] transition-all duration-300 overflow-hidden shadow-[0_14px_34px_-10px_rgba(0,0,0,0.75)]"
                >
                  <div className="bg-gradient-to-r from-[#3A0618] via-[#6B0A2B] to-[#9E7B32] px-5 py-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#FDE68A]">
                      <Ticket size={14} /> {ev.tipo || 'Evento Especial'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-black/40 text-white border border-white/15">
                      {formatarDataEventoBr(ev.data)}
                    </span>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                    <div>
                      <div className="flex items-start gap-3.5">
                        {imagemEvento && (
                          <button
                            type="button"
                            onClick={() => setEventoDetalhes(ev)}
                            title="Ver arte completa do evento"
                            className="w-14 h-14 rounded-xl overflow-hidden bg-zinc-950 shrink-0 shadow-[0_8px_20px_rgba(0,0,0,0.8)] cursor-pointer"
                          >
                            <img
                              src={imagemEvento}
                              alt={ev.titulo}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                            />
                          </button>
                        )}
                        <h3 className="text-2xl font-bold uppercase font-condensed text-white tracking-wide leading-tight group-hover:text-[#E5C17B] transition">
                          {ev.titulo}
                        </h3>
                      </div>

                      {ev.descricao && (
                        <p className="mt-3 text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                          {ev.descricao}
                        </p>
                      )}

                      <div className="mt-4 space-y-2 text-xs text-zinc-300">
                        <p className="flex items-center gap-2">
                          <Calendar size={14} className="text-[#E5C17B] shrink-0" />
                          <span>
                            <strong className="text-zinc-400">Data:</strong>{' '}
                            {formatarDataEventoBr(ev.data)}
                          </span>
                        </p>

                        <p className="flex items-center gap-2">
                          <Clock size={14} className="text-[#E5C17B] shrink-0" />
                          <span>
                            <strong className="text-zinc-400">Horário:</strong>{' '}
                            {ev.horaInicio || '20:00'} às{' '}
                            {ev.horarioFim || ev.horaFim || '23:59'}
                          </span>
                        </p>

                        <p className="flex items-center gap-2">
                          <MapPin size={14} className="text-[#E5C17B] shrink-0" />
                          <span className="truncate">
                            <strong className="text-zinc-400">Local:</strong>{' '}
                            {ev.local || 'No Compasso Studio de Dança'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-zinc-800/80 space-y-3">
                      <div className="flex items-end justify-between">
                        <div>
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            {ehGratuito ? 'Entrada' : 'Ingresso Inteira'}
                          </span>
                          <span className="text-2xl font-bold font-condensed text-white">
                            {ehGratuito ? 'Gratuito' : formatarMoedaBr(precoInt)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setEventoDetalhes(ev)}
                          className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#E5C17B] hover:text-white transition cursor-pointer"
                        >
                          <Info size={14} /> Ver Detalhes
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleComprarOuConfirmarEvento(ev)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D81B60] to-[#AD1457] hover:from-[#E91E63] hover:to-[#C2185B] px-4 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition cursor-pointer"
                      >
                        {ehGratuito ? (
                          <>
                            <CheckCircle2 size={15} /> Confirmar Presença
                          </>
                        ) : (
                          <>
                            <Ticket size={15} /> Comprar Ingresso{' '}
                            <ArrowUpRight size={15} />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SEÇÃO 3: CATÁLOGO DE PRODUTOS */}
      <section
        id="catalogo"
        className="max-w-6xl mx-auto px-6 pb-20 pt-10 border-t border-zinc-800/70"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#D81B60] flex items-center gap-2">
              <ShoppingBag size={14} /> Loja Oficial No Compasso
            </span>
            <h2 className="text-3xl md:text-4xl font-bold uppercase font-condensed mt-1">
              Catálogo de Produtos & Acessórios
            </h2>
          </div>

          {categoriasProdutosDisponiveis.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFiltroCategoriaProduto('todos')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                  filtroCategoriaProduto === 'todos'
                    ? 'bg-[#D81B60] text-white'
                    : 'bg-[#18181F] text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                Todos
              </button>
              {categoriasProdutosDisponiveis.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFiltroCategoriaProduto(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                    filtroCategoriaProduto === cat
                      ? 'bg-[#D81B60] text-white'
                      : 'bg-[#18181F] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {produtosFiltrados.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#16161B] p-10 text-center text-zinc-400">
            <p className="text-base font-semibold text-zinc-200">
              Nosso catálogo de sapatilhas, collants, garrafas e uniformes está sendo
              atualizado!
            </p>
            <p className="text-xs mt-1">
              Fale conosco pelo WhatsApp para consultar disponibilidade na recepção do
              Studio.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {produtosFiltrados.map((prod) => {
              const ehEncomenda = Boolean(prod.sobEncomenda);
              const estoqueTotal = ehEncomenda
                ? null
                : prod.temVariacoes && Array.isArray(prod.variacoes)
                  ? prod.variacoes.reduce((acc, v) => acc + Number(v.estoque || 0), 0)
                  : Number(prod.estoque || 0);
              const esgotado = !ehEncomenda && Number(estoqueTotal || 0) <= 0;

              const fotosCard = obterFotosProduto(prod);
              const fotoProduto = fotosCard[0] || null;
              const temPromo =
                prod.precoPromocional &&
                Number(prod.precoPromocional) > 0 &&
                Number(prod.precoPromocional) < Number(prod.preco);
              const precoExibicao = obterPrecoUnitarioProduto(prod);

              return (
                <div
                  key={prod.id}
                  className="group flex flex-col justify-between rounded-2xl bg-[#18181F] border border-[#C5A059]/30 hover:border-[#C5A059] transition-all duration-300 overflow-hidden shadow-[0_14px_34px_-10px_rgba(0,0,0,0.75)]"
                >
                  <div className="px-5 py-3 bg-[#121218] border-b border-zinc-800/80 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#FDE68A]">
                      <Tag size={11} /> {prod.categoria || 'Produto'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {prod.destaque && !esgotado && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-[#D81B60] text-white">
                          Destaque
                        </span>
                      )}
                      {ehEncomenda ? (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-purple-950/90 text-purple-200 border border-purple-400/40">
                          Sob Encomenda
                        </span>
                      ) : esgotado ? (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-red-950/90 text-red-200 border border-red-500/50">
                          Esgotado
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
                          {estoqueTotal} disp.
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-start gap-3.5">
                        {fotoProduto ? (
                          <button
                            type="button"
                            onClick={() => abrirDetalhesProduto(prod)}
                            title="Ver fotos e detalhes do produto"
                            className="relative w-14 h-14 rounded-xl overflow-hidden bg-zinc-950 shrink-0 shadow-[0_8px_20px_rgba(0,0,0,0.8)] cursor-pointer"
                          >
                            <img
                              src={fotoProduto}
                              alt={prod.nome}
                              className={`w-full h-full object-cover group-hover:scale-110 transition-transform duration-300 ${
                                esgotado ? 'opacity-50 grayscale' : ''
                              }`}
                            />
                            {fotosCard.length > 1 && (
                              <span className="absolute bottom-0.5 right-0.5 bg-black/80 text-[#E5C17B] text-[9px] font-extrabold px-1 rounded">
                                {fotosCard.length} fotos
                              </span>
                            )}
                          </button>
                        ) : (
                          <div className="w-14 h-14 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#2B0512] to-[#141419] text-[#E5C17B]/60 shrink-0">
                            <ShoppingBag size={22} strokeWidth={1.6} />
                          </div>
                        )}

                        <h3 className="text-xl font-bold uppercase font-condensed text-white tracking-wide leading-tight group-hover:text-[#E5C17B] transition">
                          {prod.nome}
                        </h3>
                      </div>

                      {prod.descricao && (
                        <p className="mt-3 text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                          {prod.descricao}
                        </p>
                      )}

                      {prod.temVariacoes &&
                        Array.isArray(prod.variacoes) &&
                        prod.variacoes.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {prod.variacoes.slice(0, 4).map((v, i) => (
                              <span
                                key={v.id || i}
                                className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] font-semibold text-zinc-300"
                              >
                                {v.rotulo}
                              </span>
                            ))}
                            {prod.variacoes.length > 4 && (
                              <span className="px-2 py-0.5 rounded bg-zinc-900 text-[10px] font-bold text-[#E5C17B]">
                                +{prod.variacoes.length - 4} opções
                              </span>
                            )}
                          </div>
                        )}
                    </div>

                    <div className="pt-4 border-t border-zinc-800/80 space-y-3">
                      <div className="flex items-end justify-between">
                        <div>
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Valor Unitário
                          </span>
                          <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-bold font-condensed text-white">
                              {formatarMoedaBr(precoExibicao)}
                            </span>
                            {temPromo && (
                              <span className="text-xs line-through text-zinc-500">
                                {formatarMoedaBr(prod.preco)}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => abrirDetalhesProduto(prod)}
                          className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#E5C17B] hover:text-white transition cursor-pointer"
                        >
                          <Info size={14} /> Detalhes
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={esgotado}
                        onClick={() => abrirDetalhesProduto(prod)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D81B60] to-[#AD1457] hover:from-[#E91E63] hover:to-[#C2185B] disabled:opacity-40 disabled:cursor-not-allowed px-4 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition cursor-pointer"
                      >
                        <ShoppingBag size={15} />
                        {esgotado
                          ? 'Sem Estoque'
                          : ehEncomenda
                            ? 'Encomendar Item'
                            : 'Verificar & Reservar'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* MODAL DE DETALHES DO PRODUTO (GALERIA, ZOOM, SOB ENCOMENDA & RESERVA COM BAIXA DE ESTOQUE) */}
      {produtoDetalhes && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#18181F] border border-[#C5A059]/40 rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl text-white">
            <div className="bg-gradient-to-r from-[#3A0618] via-[#6B0A2B] to-[#9E7B32] px-6 py-4 flex items-center justify-between sticky top-0 z-10">
              <span className="text-xs font-bold uppercase tracking-widest text-[#FDE68A] flex items-center gap-1.5">
                <ShoppingBag size={15} />{' '}
                {produtoDetalhes.categoria || 'Produto Oficial'}
              </span>
              <button
                type="button"
                onClick={fecharModalProduto}
                className="p-1 rounded-lg bg-black/30 hover:bg-black/50 text-white transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Galeria de Fotos + Botão de Expandir / Zoom */}
            <div className="bg-zinc-950 border-b border-zinc-800">
              <div className="relative w-full h-72 flex items-center justify-center overflow-hidden">
                {fotoAtualModal ? (
                  <>
                    <img
                      src={fotoAtualModal}
                      alt={`${produtoDetalhes.nome} - foto ${fotoAtivaIndex + 1}`}
                      onClick={() => setFotoExpandidaUrl(fotoAtualModal)}
                      className="w-full h-full object-contain cursor-zoom-in"
                    />
                    <button
                      type="button"
                      onClick={() => setFotoExpandidaUrl(fotoAtualModal)}
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl bg-black/75 hover:bg-black border border-white/15 px-3 py-1.5 text-[11px] font-bold uppercase text-[#E5C17B] transition cursor-pointer"
                    >
                      <ZoomIn size={14} /> Expandir Foto
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center text-zinc-500 gap-2">
                    <ShoppingBag size={36} />
                    <span className="text-xs">Sem imagem cadastrada</span>
                  </div>
                )}
              </div>

              {fotosModalProduto.length > 1 && (
                <div className="flex items-center gap-2 px-4 py-2.5 bg-[#121217] overflow-x-auto">
                  {fotosModalProduto.map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFotoAtivaIndex(idx)}
                      className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                        idx === fotoAtivaIndex
                          ? 'border-[#D81B60] scale-105'
                          : 'border-zinc-700 opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={url}
                        alt={`Miniatura ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-6 space-y-4">
              {erroCompra && (
                <div className="rounded-xl bg-red-950/80 border border-red-500/50 p-3 text-xs text-red-200">
                  {erroCompra}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-2xl font-bold uppercase font-condensed text-white">
                    {produtoDetalhes.nome}
                  </h3>
                  {modalEhEncomenda && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-purple-950 text-purple-200 border border-purple-400/40">
                      Apenas Sob Encomenda
                    </span>
                  )}
                </div>

                {produtoDetalhes.sku && (
                  <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                    Ref.: {produtoDetalhes.sku}
                  </p>
                )}

                {modalEhEncomenda && produtoDetalhes.prazoEncomenda && (
                  <p className="text-xs font-semibold text-purple-300 mt-1">
                    Prazo estimado: {produtoDetalhes.prazoEncomenda}
                  </p>
                )}
              </div>

              {produtoDetalhes.descricao && etapaCompra === 'detalhes' && (
                <p className="text-xs text-zinc-300 whitespace-pre-line leading-relaxed bg-[#121217] p-3.5 rounded-xl border border-zinc-800">
                  {produtoDetalhes.descricao}
                </p>
              )}

              {etapaCompra === 'detalhes' && (
                <>
                  {modalTemVariacoes && (
                    <div className="space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                        <Layers size={13} className="text-[#E5C17B]" /> Escolha o
                        Tamanho / Modelo:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {produtoDetalhes.variacoes.map((v, i) => {
                          const qtdVar = Number(v.estoque || 0);
                          const semEstoqueVar = !modalEhEncomenda && qtdVar <= 0;
                          const selecionado = variacaoEscolhida === v.rotulo;
                          return (
                            <button
                              key={v.id || i}
                              type="button"
                              disabled={semEstoqueVar}
                              onClick={() => {
                                setVariacaoEscolhida(v.rotulo);
                                setQuantidadeCompra(1);
                              }}
                              className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                                semEstoqueVar
                                  ? 'bg-zinc-900/50 text-zinc-600 border-zinc-800 line-through cursor-not-allowed'
                                  : selecionado
                                    ? 'bg-[#D81B60] text-white border-[#D81B60]'
                                    : 'bg-[#121217] text-zinc-300 border-zinc-700 hover:border-[#C5A059]'
                              }`}
                            >
                              {v.rotulo}
                              {!modalEhEncomenda && (
                                <span className="text-[10px] opacity-80 ml-1">
                                  ({qtdVar} disp.)
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#121217] p-4 rounded-xl border border-zinc-800 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
                        Quantidade
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={
                          modalEhEncomenda
                            ? 50
                            : Math.max(1, estoqueDisponivelModal)
                        }
                        value={quantidadeCompra}
                        onChange={(e) =>
                          setQuantidadeCompra(
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        }
                        className="w-full rounded-xl border border-zinc-700 bg-[#18181F] px-3 py-2 text-white font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
                        Seu WhatsApp *
                      </label>
                      <input
                        type="tel"
                        placeholder="(68) 99999-9999"
                        value={compradorTelefone}
                        onChange={(e) => setCompradorTelefone(e.target.value)}
                        className="w-full rounded-xl border border-zinc-700 bg-[#18181F] px-3 py-2 text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
                        Seu Nome Completo *
                      </label>
                      <input
                        type="text"
                        placeholder="Nome para identificação da reserva"
                        value={compradorNome}
                        onChange={(e) => setCompradorNome(e.target.value)}
                        className="w-full rounded-xl border border-zinc-700 bg-[#18181F] px-3 py-2 text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        placeholder="Observação opcional (ex: tamanho de preferência, dia da aula)"
                        value={compradorObservacao}
                        onChange={(e) => setCompradorObservacao(e.target.value)}
                        className="w-full rounded-xl border border-zinc-700 bg-[#18181F] px-3 py-2 text-xs text-zinc-200"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-zinc-800 flex items-center justify-between gap-4">
                    <div>
                      <span className="block text-[10px] font-bold uppercase text-zinc-400">
                        Total Estimado
                      </span>
                      <strong className="text-2xl font-condensed text-white">
                        {formatarMoedaBr(totalEstimadoModal)}
                      </strong>
                    </div>

                    <button
                      type="button"
                      disabled={
                        (!modalEhEncomenda && estoqueDisponivelModal <= 0) ||
                        (modalTemVariacoes && !variacaoEscolhida)
                      }
                      onClick={avancarParaVerificacaoCompra}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] disabled:opacity-40 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition cursor-pointer"
                    >
                      <ShieldCheck size={15} /> Verificar Compra
                    </button>
                  </div>
                </>
              )}

              {/* ETAPA DE VERIFICAÇÃO ANTES DE DAR BAIXA NO ESTOQUE */}
              {etapaCompra === 'verificacao' && (
                <div className="rounded-2xl bg-[#121217] border border-[#C5A059]/45 p-4 space-y-3 text-xs">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#E5C17B]">
                    Verificação da {modalEhEncomenda ? 'Encomenda' : 'Reserva'}
                  </p>

                  <div className="space-y-1 text-zinc-200">
                    <p>
                      <strong className="text-zinc-400">Produto:</strong>{' '}
                      {quantidadeCompra}x {produtoDetalhes.nome}
                    </p>
                    {variacaoEscolhida && (
                      <p>
                        <strong className="text-zinc-400">Opção:</strong>{' '}
                        {variacaoEscolhida}
                      </p>
                    )}
                    <p>
                      <strong className="text-zinc-400">Comprador:</strong>{' '}
                      {compradorNome} ({compradorTelefone})
                    </p>
                    <p>
                      <strong className="text-zinc-400">Valor Total:</strong>{' '}
                      <span className="text-base font-extrabold text-[#E5C17B]">
                        {formatarMoedaBr(totalEstimadoModal)}
                      </span>
                    </p>
                  </div>

                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    {modalEhEncomenda
                      ? 'Ao confirmar, sua encomenda ficará registrada para organização do lote e envio pelo WhatsApp.'
                      : 'Ao confirmar, as unidades selecionadas serão reservadas e abatidas do estoque imediatamente.'}
                  </p>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEtapaCompra('detalhes')}
                      className="flex-1 py-2.5 rounded-xl border border-zinc-700 text-zinc-300 hover:text-white font-bold uppercase text-xs transition cursor-pointer"
                    >
                      Voltar
                    </button>
                    <button
                      type="button"
                      disabled={reservandoProduto}
                      onClick={handleConfirmarReservaEBaixaEstoque}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold uppercase text-xs disabled:opacity-50 transition cursor-pointer"
                    >
                      {reservandoProduto
                        ? 'Confirmando...'
                        : modalEhEncomenda
                          ? 'Confirmar Encomenda'
                          : 'Confirmar & Dar Baixa'}
                    </button>
                  </div>
                </div>
              )}

              {/* ETAPA CONCLUÍDA */}
              {etapaCompra === 'concluida' && reservaConfirmada && (
                <div className="rounded-2xl bg-emerald-950/50 border border-emerald-500/40 p-4 space-y-3 text-center">
                  <CheckCircle2
                    size={28}
                    className="mx-auto text-emerald-400"
                  />
                  <p className="text-sm font-extrabold text-emerald-200">
                    {reservaConfirmada.sobEncomenda
                      ? 'Encomenda registrada com sucesso!'
                      : 'Reserva confirmada e estoque atualizado!'}
                  </p>
                  <p className="text-xs text-zinc-300">
                    Código da reserva:{' '}
                    <strong className="font-mono text-[#E5C17B]">
                      {reservaConfirmada.codigoReserva}
                    </strong>
                  </p>

                  <a
                    href={montarLinkWhatsappReserva(reservaConfirmada)}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition"
                  >
                    <MessageCircle size={15} /> Enviar Comprovante no WhatsApp
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX DE ZOOM NA FOTO DO PRODUTO */}
      {fotoExpandidaUrl && (
        <div
          onClick={() => setFotoExpandidaUrl(null)}
          className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setFotoExpandidaUrl(null)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/30 text-white transition"
            title="Fechar ampliação"
          >
            <X size={20} />
          </button>
          <img
            src={fotoExpandidaUrl}
            alt="Foto ampliada do produto"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl cursor-default"
          />
        </div>
      )}

      {/* MODAL DE DETALHES DO EVENTO (COM A IMAGEM GRANDE NO CABEÇALHO) */}
      {eventoDetalhes && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#18181F] border border-[#C5A059]/40 rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl text-white">
            <div className="bg-gradient-to-r from-[#3A0618] via-[#6B0A2B] to-[#9E7B32] px-6 py-4 flex items-center justify-between sticky top-0 z-10">
              <span className="text-xs font-bold uppercase tracking-widest text-[#FDE68A] flex items-center gap-1.5">
                <Ticket size={15} /> Detalhes do Evento
              </span>
              <button
                type="button"
                onClick={() => setEventoDetalhes(null)}
                className="p-1 rounded-lg bg-black/30 hover:bg-black/50 text-white transition"
              >
                <X size={18} />
              </button>
            </div>

            {(eventoDetalhes.cardUrl || eventoDetalhes.bannerUrl) && (
              <div className="w-full bg-zinc-950 shadow-[0_14px_32px_-10px_rgba(0,0,0,0.85)]">
                <img
                  src={eventoDetalhes.cardUrl || eventoDetalhes.bannerUrl}
                  alt={eventoDetalhes.titulo}
                  className="w-full max-h-80 object-contain mx-auto"
                />
              </div>
            )}

            <div className="p-6 space-y-4">
              <div>
                <h3 className="text-2xl font-bold uppercase font-condensed text-white">
                  {eventoDetalhes.titulo}
                </h3>
                <p className="text-xs text-[#E5C17B] font-semibold mt-0.5">
                  {eventoDetalhes.tipo || 'Evento No Compasso'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#121217] p-4 rounded-xl border border-zinc-800 text-xs">
                <div className="flex items-center gap-2">
                  <Calendar size={15} className="text-[#E5C17B] shrink-0" />
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-500">
                      Data
                    </span>
                    <strong>{formatarDataEventoBr(eventoDetalhes.data)}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Clock size={15} className="text-[#E5C17B] shrink-0" />
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-500">
                      Horário
                    </span>
                    <strong>
                      {eventoDetalhes.horaInicio || '20:00'} às{' '}
                      {eventoDetalhes.horarioFim || eventoDetalhes.horaFim || '23:59'}
                    </strong>
                  </div>
                </div>

                <div className="sm:col-span-2 flex items-center gap-2 pt-1 border-t border-zinc-800/80">
                  <MapPin size={15} className="text-[#E5C17B] shrink-0" />
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-500">
                      Local
                    </span>
                    <strong>
                      {eventoDetalhes.local ||
                        'No Compasso Studio de Dança (Estr. das Placas, 1909)'}
                    </strong>
                  </div>
                </div>
              </div>

              {eventoDetalhes.descricao && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Sobre o Evento / Programação
                  </span>
                  <p className="text-xs text-zinc-300 whitespace-pre-line leading-relaxed bg-[#121217] p-3.5 rounded-xl border border-zinc-800">
                    {eventoDetalhes.descricao}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-4">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-zinc-400">
                    Ingressos
                  </span>
                  {obterPrecoInteira(eventoDetalhes) <= 0 ? (
                    <strong className="text-2xl font-condensed text-white">
                      Entrada Gratuita
                    </strong>
                  ) : (
                    <div className="text-xs text-zinc-300">
                      <strong className="text-xl font-condensed text-white block">
                        Inteira: {formatarMoedaBr(obterPrecoInteira(eventoDetalhes))}
                      </strong>
                      <span>
                        Meia: {formatarMoedaBr(obterPrecoMeia(eventoDetalhes))}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`https://wa.me/${WHATSAPP_STUDIO}?text=${encodeURIComponent(
                      `Olá! Gostaria de mais informações sobre o evento "${eventoDetalhes.titulo}" (${formatarDataEventoBr(eventoDetalhes.data)}).`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2.5 rounded-xl border border-zinc-700 hover:border-emerald-500 text-xs font-bold uppercase text-zinc-300 hover:text-emerald-400 transition"
                  >
                    Dúvidas
                  </a>

                  <button
                    type="button"
                    onClick={() => handleComprarOuConfirmarEvento(eventoDetalhes)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition cursor-pointer"
                  >
                    {obterPrecoInteira(eventoDetalhes) <= 0
                      ? 'Confirmar Presença'
                      : 'Comprar Ingresso'}{' '}
                    <ArrowUpRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <LoginModal
        perfil={perfilSelecionado}
        onClose={() => setPerfilSelecionado(null)}
      />
    </div>
  );
}
