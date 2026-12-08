import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  updateDoc,
} from 'firebase/firestore';
import {
  ShoppingBag,
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  Package,
  Tag,
  Layers,
  CheckCircle2,
  XCircle,
  Image as ImageIcon,
  Clock,
  Star,
  ClipboardList,
  RotateCcw,
  Check,
  Phone,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { db } from './firebase';
import { useAuth } from './AuthContext';

const CATEGORIAS_PRODUTO = [
  'Sapatilhas & Calçados',
  'Collants & Moda Dança',
  'Garrafas & Hidratação',
  'Camisetas & Uniformes',
  'Acessórios',
  'Outros',
];

const PRODUTO_VAZIO = {
  nome: '',
  categoria: CATEGORIAS_PRODUTO[0],
  preco: '',
  precoPromocional: '',
  estoque: '0',
  sku: '',
  descricao: '',
  fotos: [],
  ativo: true,
  destaque: false,
  sobEncomenda: false,
  prazoEncomenda: '',
  temVariacoes: false,
  variacoes: [],
};

/**
 * Formata valores numéricos para moeda brasileira (BRL).
 */
function formatarMoeda(valor) {
  const num = Number(valor || 0);
  return num.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

/**
 * Calcula o estoque total de um produto considerando suas variações ou modo sob encomenda.
 */
function calcularEstoqueTotal(produto) {
  if (produto.sobEncomenda) return null;
  if (
    produto.temVariacoes &&
    Array.isArray(produto.variacoes) &&
    produto.variacoes.length > 0
  ) {
    return produto.variacoes.reduce(
      (acc, v) => acc + (Number(v.estoque) || 0),
      0
    );
  }
  return Number(produto.estoque) || 0;
}

/**
 * Retorna a lista normalizada de URLs/imagens de um produto.
 */
function obterFotosProduto(produto) {
  if (Array.isArray(produto.fotos) && produto.fotos.length > 0) {
    return produto.fotos.filter(Boolean);
  }
  const unica = produto.cardUrl || produto.imagemUrl;
  return unica ? [unica] : [];
}

/**
 * Redimensiona e comprime imagens selecionadas localmente antes de salvar.
 */
function processarImagemProduto(file) {
  return new Promise((resolve) => {
    if (!file) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 850;
        const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        resolve(dataUrl);
      };
      img.onerror = () => resolve(null);
      img.src = event.target?.result || '';
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export default function AdminProdutos({
  produtos = [],
  recarregar,
  colecaoFirestore = 'produtos',
  colecaoReservas = 'reservas_produtos',
  colecaoFinanceiro = 'financeiro',
}) {
  const { user, userData } = useAuth();

  // Estados de feedback visual e confirmação modal
  const [avisoTela, setAvisoTela] = useState(null);
  const [confirmacaoAcao, setConfirmacaoAcao] = useState(null);

  const mostrarAviso = (texto, tipo = 'sucesso') => {
    setAvisoTela({ texto, tipo });
    setTimeout(() => {
      setAvisoTela((atual) => (atual?.texto === texto ? null : atual));
    }, 5000);
  };

  // Estados de navegação e filtros
  const [abaAtiva, setAbaAtiva] = useState('catalogo');
  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [filtroStatus, setFiltroStatus] = useState('todos');

  // Estados do modal de produto
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [form, setForm] = useState(PRODUTO_VAZIO);
  const [urlFotoInput, setUrlFotoInput] = useState('');
  const [processandoFotos, setProcessandoFotos] = useState(false);
  const [novaVariacaoRotulo, setNovaVariacaoRotulo] = useState('');
  const [novaVariacaoEstoque, setNovaVariacaoEstoque] = useState('1');
  const [novaVariacaoPreco, setNovaVariacaoPreco] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Estados da aba de pedidos / reservas
  const [reservas, setReservas] = useState([]);
  const [carregandoReservas, setCarregandoReservas] = useState(false);
  const [filtroReserva, setFiltroReserva] = useState('pendentes');
  const [processandoReservaId, setProcessandoReservaId] = useState(null);

  const carregarReservas = async () => {
    setCarregandoReservas(true);
    try {
      const q = query(
        collection(db, colecaoReservas),
        orderBy('criadoEm', 'desc')
      );
      const snap = await getDocs(q);
      setReservas(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error('Erro ao carregar reservas:', err);
      mostrarAviso('Não foi possível carregar os pedidos da loja.', 'erro');
    } finally {
      setCarregandoReservas(false);
    }
  };

  useEffect(() => {
    carregarReservas();
  }, [colecaoReservas]);

  const abrirNovo = () => {
    setEditandoId(null);
    setForm(PRODUTO_VAZIO);
    setUrlFotoInput('');
    setNovaVariacaoRotulo('');
    setNovaVariacaoEstoque('1');
    setNovaVariacaoPreco('');
    setModalAberto(true);
  };

  const abrirEdicao = (produto) => {
    setEditandoId(produto.id);
    setForm({
      nome: produto.nome || '',
      categoria: produto.categoria || CATEGORIAS_PRODUTO[0],
      preco: produto.preco ?? '',
      precoPromocional: produto.precoPromocional ?? '',
      estoque: produto.estoque ?? '0',
      sku: produto.sku || '',
      descricao: produto.descricao || '',
      fotos: obterFotosProduto(produto),
      ativo: produto.ativo !== false,
      destaque: Boolean(produto.destaque),
      sobEncomenda: Boolean(produto.sobEncomenda),
      prazoEncomenda: produto.prazoEncomenda || '',
      temVariacoes: Boolean(produto.temVariacoes),
      variacoes: Array.isArray(produto.variacoes) ? produto.variacoes : [],
    });
    setUrlFotoInput('');
    setNovaVariacaoRotulo('');
    setNovaVariacaoEstoque('1');
    setNovaVariacaoPreco('');
    setModalAberto(true);
  };

  const fecharModal = () => {
    if (salvando) return;
    setModalAberto(false);
    setEditandoId(null);
    setForm(PRODUTO_VAZIO);
    setUrlFotoInput('');
  };

  const handleUploadMultiplasFotos = async (fileList) => {
    const arquivos = Array.from(fileList || []);
    if (arquivos.length === 0) return;

    const espacoRestante = Math.max(0, 6 - form.fotos.length);
    if (espacoRestante === 0) {
      mostrarAviso('Limite máximo de 6 fotos por produto atingido.', 'erro');
      return;
    }

    setProcessandoFotos(true);
    try {
      const selecionados = arquivos.slice(0, espacoRestante);
      const urls = await Promise.all(
        selecionados.map((file) => processarImagemProduto(file))
      );
      const validas = urls.filter(Boolean);
      if (validas.length > 0) {
        setForm((prev) => ({
          ...prev,
          fotos: [...prev.fotos, ...validas].slice(0, 6),
        }));
      }
    } finally {
      setProcessandoFotos(false);
    }
  };

  const adicionarFotoPorUrl = () => {
    const url = urlFotoInput.trim();
    if (!url) return;
    if (form.fotos.length >= 6) {
      mostrarAviso('Limite máximo de 6 fotos por produto atingido.', 'erro');
      return;
    }
    setForm((prev) => ({
      ...prev,
      fotos: [...prev.fotos, url],
    }));
    setUrlFotoInput('');
  };

  const definirFotoCapa = (index) => {
    if (index <= 0 || index >= form.fotos.length) return;
    setForm((prev) => {
      const copia = [...prev.fotos];
      const [selecionada] = copia.splice(index, 1);
      copia.unshift(selecionada);
      return { ...prev, fotos: copia };
    });
  };

  const removerFoto = (index) => {
    setForm((prev) => ({
      ...prev,
      fotos: prev.fotos.filter((_, idx) => idx !== index),
    }));
  };

  const adicionarVariacao = () => {
    const rotulo = novaVariacaoRotulo.trim();
    if (!rotulo) return;

    const nova = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      rotulo,
      estoque: form.sobEncomenda
        ? 0
        : Math.max(0, Number(novaVariacaoEstoque) || 0),
      preco:
        novaVariacaoPreco !== '' && !Number.isNaN(Number(novaVariacaoPreco))
          ? Number(novaVariacaoPreco)
          : null,
    };

    setForm((prev) => ({
      ...prev,
      temVariacoes: true,
      variacoes: [...prev.variacoes, nova],
    }));
    setNovaVariacaoRotulo('');
    setNovaVariacaoEstoque('1');
    setNovaVariacaoPreco('');
  };

  const removerVariacao = (idVar) => {
    setForm((prev) => {
      const restantes = prev.variacoes.filter((v) => v.id !== idVar);
      return {
        ...prev,
        variacoes: restantes,
        temVariacoes: restantes.length > 0 ? prev.temVariacoes : false,
      };
    });
  };

  const handleSalvar = async (e) => {
    e.preventDefault();
    if (!form.nome.trim()) return;

    setSalvando(true);
    try {
      const precoNum = Math.max(0, Number(form.preco) || 0);
      const promoNum =
        form.precoPromocional !== '' &&
        !Number.isNaN(Number(form.precoPromocional))
          ? Math.max(0, Number(form.precoPromocional))
          : null;

      const ehEncomenda = Boolean(form.sobEncomenda);
      const variacoesLimpa = form.temVariacoes
        ? form.variacoes.map((v) => ({
            ...v,
            estoque: ehEncomenda ? 0 : Math.max(0, Number(v.estoque) || 0),
          }))
        : [];

      const estoqueTotal = ehEncomenda
        ? 0
        : form.temVariacoes
          ? variacoesLimpa.reduce((acc, v) => acc + (Number(v.estoque) || 0), 0)
          : Math.max(0, Number(form.estoque) || 0);

      const fotosLimpas = Array.isArray(form.fotos)
        ? form.fotos.map((f) => (f || '').trim()).filter(Boolean)
        : [];
      const fotoPrincipal = fotosLimpas[0] || '';

      const payload = {
        nome: form.nome.trim(),
        categoria: form.categoria,
        preco: precoNum,
        precoPromocional: promoNum,
        estoque: estoqueTotal,
        sku: form.sku.trim().toUpperCase(),
        descricao: form.descricao.trim(),
        fotos: fotosLimpas,
        cardUrl: fotoPrincipal,
        imagemUrl: fotoPrincipal,
        ativo: Boolean(form.ativo),
        destaque: Boolean(form.destaque),
        sobEncomenda: ehEncomenda,
        prazoEncomenda: ehEncomenda ? form.prazoEncomenda.trim() : '',
        temVariacoes: Boolean(form.temVariacoes && variacoesLimpa.length > 0),
        variacoes: variacoesLimpa,
        atualizadoEm: new Date().toISOString(),
        atualizadoPorId: user?.uid || '',
        atualizadoPorNome: userData?.nome || 'Coordenação',
      };

      if (editandoId) {
        await updateDoc(doc(db, colecaoFirestore, editandoId), payload);
        mostrarAviso('Produto atualizado com sucesso!');
      } else {
        await addDoc(collection(db, colecaoFirestore), {
          ...payload,
          criadoEm: new Date().toISOString(),
          criadoPorId: user?.uid || '',
          criadoPorNome: userData?.nome || 'Coordenação',
        });
        mostrarAviso('Produto cadastrado com sucesso!');
      }

      if (recarregar) await recarregar();
      fecharModal();
    } catch (err) {
      mostrarAviso('Erro ao salvar produto: ' + err.message, 'erro');
    } finally {
      setSalvando(false);
    }
  };

  const solicitarExclusaoProduto = (produto) => {
    if (!produto?.id) return;
    setConfirmacaoAcao({
      tipo: 'excluir_produto',
      titulo: 'Excluir Produto',
      mensagem: `Deseja excluir permanentemente o produto "${produto.nome}" do catálogo?`,
      textoConfirmar: 'Excluir Produto',
      corBotao: 'bg-red-600 hover:bg-red-700',
      item: produto,
    });
  };

  const executarExclusaoProduto = async (produto) => {
    try {
      await deleteDoc(doc(db, colecaoFirestore, produto.id));
      mostrarAviso(`Produto "${produto.nome}" excluído.`);
      if (recarregar) await recarregar();
    } catch (err) {
      mostrarAviso('Erro ao excluir produto: ' + err.message, 'erro');
    }
  };

  const handleAlternarAtivo = async (produto) => {
    if (!produto?.id) return;
    try {
      const proximoEstado = produto.ativo === false;
      await updateDoc(doc(db, colecaoFirestore, produto.id), {
        ativo: proximoEstado,
        atualizadoEm: new Date().toISOString(),
      });
      mostrarAviso(
        proximoEstado
          ? `Produto "${produto.nome}" ativado na loja.`
          : `Produto "${produto.nome}" desativado.`
      );
      if (recarregar) await recarregar();
    } catch (err) {
      mostrarAviso('Erro ao alterar status: ' + err.message, 'erro');
    }
  };

  const solicitarConcluirReserva = (reserva) => {
    if (!reserva?.id) return;
    setConfirmacaoAcao({
      tipo: 'concluir_reserva',
      titulo: 'Aprovar PIX & Liberar Pedido',
      mensagem: `Confirmar o recebimento do PIX e liberar "${reserva.produtoNome}" para ${reserva.compradorNome}?`,
      textoConfirmar: 'Confirmar & Liberar',
      corBotao: 'bg-emerald-600 hover:bg-emerald-700',
      item: reserva,
    });
  };

  const executarConcluirReserva = async (reserva) => {
    setProcessandoReservaId(reserva.id);
    try {
      const agora = new Date().toISOString();

      if (
        reserva.status === 'aguardando_conferencia' &&
        !reserva.sobEncomenda &&
        reserva.produtoId
      ) {
        const prodRef = doc(db, colecaoFirestore, reserva.produtoId);
        const qtdBaixar = Math.max(1, Number(reserva.quantidade) || 1);

        await runTransaction(db, async (transaction) => {
          const prodSnap = await transaction.get(prodRef);
          if (!prodSnap.exists()) return;
          const prodData = prodSnap.data();

          if (prodData.temVariacoes && Array.isArray(prodData.variacoes)) {
            const novasVariacoes = prodData.variacoes.map((v) => {
              const match =
                (reserva.variacaoId && v.id === reserva.variacaoId) ||
                (reserva.variacaoRotulo && v.rotulo === reserva.variacaoRotulo);
              if (!match) return v;
              return {
                ...v,
                estoque: Math.max(0, (Number(v.estoque) || 0) - qtdBaixar),
              };
            });
            const novoEstoqueTotal = novasVariacoes.reduce(
              (acc, v) => acc + (Number(v.estoque) || 0),
              0
            );
            transaction.update(prodRef, {
              variacoes: novasVariacoes,
              estoque: novoEstoqueTotal,
              atualizadoEm: agora,
            });
          } else {
            transaction.update(prodRef, {
              estoque: Math.max(0, (Number(prodData.estoque) || 0) - qtdBaixar),
              atualizadoEm: agora,
            });
          }
        });
      }

      await updateDoc(doc(db, colecaoReservas, reserva.id), {
        status: 'concluida',
        concluidoEm: agora,
        concluidoPorNome: userData?.nome || 'Coordenação',
      });

      if (reserva.financeiroId) {
        try {
          await updateDoc(doc(db, colecaoFinanceiro, reserva.financeiroId), {
            status: 'pago',
            dataPagamento: agora.split('T')[0],
            aprovadoEm: agora,
            aprovadoPor: userData?.nome || 'Coordenação',
            metodo: 'PIX Direto (Confirmado)',
            estoqueJaBaixado: true,
          });
        } catch (finErr) {
          console.warn('Não foi possível atualizar lançamento financeiro:', finErr);
        }
      }

      mostrarAviso('Pedido liberado e estoque atualizado com sucesso!');
      if (recarregar) await recarregar();
      await carregarReservas();
    } catch (err) {
      mostrarAviso('Erro ao concluir pedido: ' + err.message, 'erro');
    } finally {
      setProcessandoReservaId(null);
    }
  };

  const solicitarCancelarReserva = (reserva) => {
    if (!reserva?.id) return;
    const deveDevolverEstoque =
      reserva.status === 'reservado' &&
      !reserva.sobEncomenda &&
      Boolean(reserva.produtoId);

    setConfirmacaoAcao({
      tipo: 'cancelar_reserva',
      titulo: 'Cancelar Pedido / Reserva',
      mensagem: deveDevolverEstoque
        ? `Cancelar a reserva de "${reserva.produtoNome}" (${reserva.quantidade} un.) de ${reserva.compradorNome} e devolver as unidades ao estoque?`
        : `Cancelar o pedido de "${reserva.produtoNome}" feito por ${reserva.compradorNome}?`,
      textoConfirmar: 'Confirmar Cancelamento',
      corBotao: 'bg-red-600 hover:bg-red-700',
      item: reserva,
    });
  };

  const executarCancelarReserva = async (reserva) => {
    setProcessandoReservaId(reserva.id);
    try {
      await runTransaction(db, async (transaction) => {
        const reservaRef = doc(db, colecaoReservas, reserva.id);
        const reservaSnap = await transaction.get(reservaRef);
        if (!reservaSnap.exists()) throw new Error('Pedido não encontrado.');
        const dadosReserva = reservaSnap.data();

        if (dadosReserva.status === 'cancelada') {
          throw new Error('Este pedido já está cancelado.');
        }

        if (
          dadosReserva.status === 'reservado' &&
          !dadosReserva.sobEncomenda &&
          dadosReserva.produtoId
        ) {
          const prodRef = doc(db, colecaoFirestore, dadosReserva.produtoId);
          const prodSnap = await transaction.get(prodRef);

          if (prodSnap.exists()) {
            const prodData = prodSnap.data();
            const qtdDevolver = Math.max(1, Number(dadosReserva.quantidade) || 1);

            if (
              prodData.temVariacoes &&
              Array.isArray(prodData.variacoes) &&
              (dadosReserva.variacaoId || dadosReserva.variacaoRotulo)
            ) {
              const novasVariacoes = prodData.variacoes.map((v) =>
                (dadosReserva.variacaoId && v.id === dadosReserva.variacaoId) ||
                (dadosReserva.variacaoRotulo && v.rotulo === dadosReserva.variacaoRotulo)
                  ? { ...v, estoque: (Number(v.estoque) || 0) + qtdDevolver }
                  : v
              );
              const novoEstoqueTotal = novasVariacoes.reduce(
                (acc, v) => acc + (Number(v.estoque) || 0),
                0
              );
              transaction.update(prodRef, {
                variacoes: novasVariacoes,
                estoque: novoEstoqueTotal,
                atualizadoEm: new Date().toISOString(),
              });
            } else {
              transaction.update(prodRef, {
                estoque: (Number(prodData.estoque) || 0) + qtdDevolver,
                atualizadoEm: new Date().toISOString(),
              });
            }
          }
        }

        transaction.update(reservaRef, {
          status: 'cancelada',
          canceladoEm: new Date().toISOString(),
          canceladoPorNome: userData?.nome || 'Coordenação',
        });
      });

      if (reserva.financeiroId) {
        try {
          await updateDoc(doc(db, colecaoFinanceiro, reserva.financeiroId), {
            status: 'nao_reconhecido',
            motivoNaoReconhecido: 'Pedido cancelado na aba Loja & Produtos',
            naoReconhecidoPor: userData?.nome || 'Coordenação',
          });
        } catch (finErr) {
          console.warn('Não foi possível atualizar lançamento financeiro:', finErr);
        }
      }

      mostrarAviso('Pedido cancelado com sucesso.');
      if (recarregar) await recarregar();
      await carregarReservas();
    } catch (err) {
      mostrarAviso('Erro ao cancelar pedido: ' + err.message, 'erro');
    } finally {
      setProcessandoReservaId(null);
    }
  };

  const produtosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return produtos.filter((p) => {
      const matchCategoria =
        filtroCategoria === 'todas' || p.categoria === filtroCategoria;
      const estaAtivo = p.ativo !== false;
      const matchStatus =
        filtroStatus === 'todos' ||
        (filtroStatus === 'ativos' && estaAtivo) ||
        (filtroStatus === 'encomenda' && Boolean(p.sobEncomenda)) ||
        (filtroStatus === 'inativos' && !estaAtivo);

      const matchBusca =
        !termo ||
        (p.nome || '').toLowerCase().includes(termo) ||
        (p.categoria || '').toLowerCase().includes(termo) ||
        (p.sku || '').toLowerCase().includes(termo) ||
        (p.descricao || '').toLowerCase().includes(termo);

      return matchCategoria && matchStatus && matchBusca;
    });
  }, [produtos, busca, filtroCategoria, filtroStatus]);

  const reservasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return reservas.filter((r) => {
      const matchStatus =
        filtroReserva === 'todas' ||
        (filtroReserva === 'pendentes' &&
          (r.status === 'aguardando_conferencia' || r.status === 'reservado')) ||
        r.status === filtroReserva;
      const matchBusca =
        !termo ||
        (r.produtoNome || '').toLowerCase().includes(termo) ||
        (r.compradorNome || '').toLowerCase().includes(termo) ||
        (r.compradorTelefone || '').toLowerCase().includes(termo) ||
        (r.codigoReserva || '').toLowerCase().includes(termo);
      return matchStatus && matchBusca;
    });
  }, [reservas, filtroReserva, busca]);

  const resumo = useMemo(() => {
    const totalProdutos = produtos.length;
    const ativos = produtos.filter((p) => p.ativo !== false).length;
    const unidadesTotal = produtos.reduce((acc, p) => {
      const est = calcularEstoqueTotal(p);
      return acc + (est || 0);
    }, 0);
    const reservasPendentes = reservas.filter(
      (r) => r.status === 'aguardando_conferencia' || r.status === 'reservado'
    ).length;

    return { totalProdutos, ativos, unidadesTotal, reservasPendentes };
  }, [produtos, reservas]);

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm space-y-5">
      {/* Aviso inline */}
      {avisoTela && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-bold ${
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
            <X size={14} />
          </button>
        </div>
      )}

      {/* Cabeçalho */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-pink-50 text-[#D81B60] shrink-0">
            <ShoppingBag size={22} />
          </div>
          <div>
            <h2 className="text-lg font-extrabold uppercase font-condensed text-[#4A041C]">
              Loja, Produtos & Pedidos PIX
            </h2>
            <p className="text-xs text-zinc-500">
              Galeria de fotos, itens sob encomenda e liberação de estoque após conferência do PIX
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-zinc-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setAbaAtiva('catalogo')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition ${
                abaAtiva === 'catalogo'
                  ? 'bg-[#4A041C] text-white'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Package size={14} />
              Catálogo ({produtos.length})
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('reservas')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition ${
                abaAtiva === 'reservas'
                  ? 'bg-[#4A041C] text-white'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <ClipboardList size={14} />
              Pedidos ({resumo.reservasPendentes})
            </button>
          </div>

          <button
            type="button"
            onClick={abrirNovo}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] px-4 py-2.5 text-xs font-bold uppercase text-white shadow-sm transition"
          >
            <Plus size={15} />
            Novo Produto
          </button>
        </div>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-zinc-500">
            Produtos Cadastrados
          </p>
          <p className="text-xl font-extrabold text-[#4A041C] mt-0.5">
            {resumo.totalProdutos}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-zinc-500">
            Ativos na Loja
          </p>
          <p className="text-xl font-extrabold text-emerald-700 mt-0.5">
            {resumo.ativos}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-zinc-500">
            Unidades Pronta Entrega
          </p>
          <p className="text-xl font-extrabold text-zinc-900 mt-0.5">
            {resumo.unidadesTotal}
          </p>
        </div>

        <div
          onClick={() => setAbaAtiva('reservas')}
          className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 cursor-pointer hover:border-amber-400 transition"
        >
          <p className="text-[10px] font-bold uppercase text-amber-800">
            Pedidos Aguardando PIX
          </p>
          <p className="text-xl font-extrabold text-[#D81B60] mt-0.5">
            {resumo.reservasPendentes}
          </p>
        </div>
      </div>

      {abaAtiva === 'catalogo' ? (
        <>
          {/* Filtros e busca do catálogo */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              />
              <input
                type="text"
                placeholder="Buscar por nome, categoria, SKU..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white pl-9 pr-3 py-2 text-xs text-zinc-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                aria-label="Filtrar por categoria"
                className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-bold text-zinc-800"
              >
                <option value="todas">Todas as categorias</option>
                {CATEGORIAS_PRODUTO.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap rounded-xl bg-zinc-100 p-1 gap-1">
                {[
                  { id: 'todos', label: 'Todos' },
                  { id: 'ativos', label: 'Ativos' },
                  { id: 'encomenda', label: 'Sob Encomenda' },
                  { id: 'inativos', label: 'Inativos' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setFiltroStatus(st.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      filtroStatus === st.id
                        ? 'bg-[#4A041C] text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Lista de produtos */}
          {produtosFiltrados.length === 0 ? (
            <div className="text-center py-12 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 space-y-2">
              <Package className="mx-auto text-zinc-400" size={28} />
              <p className="text-xs font-semibold text-zinc-600">
                Nenhum produto encontrado com os filtros atuais.
              </p>
              <button
                type="button"
                onClick={abrirNovo}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#D81B60] hover:underline"
              >
                <Plus size={14} /> Cadastrar primeiro produto
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {produtosFiltrados.map((prod) => {
                const estoqueQtd = calcularEstoqueTotal(prod);
                const ativo = prod.ativo !== false;
                const fotosProd = obterFotosProduto(prod);
                const fotoProduto = fotosProd[0];
                const temPromo =
                  prod.precoPromocional !== null &&
                  prod.precoPromocional !== undefined &&
                  prod.precoPromocional !== '' &&
                  Number(prod.precoPromocional) > 0 &&
                  Number(prod.precoPromocional) < Number(prod.preco);

                return (
                  <div
                    key={prod.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                      ativo
                        ? 'bg-white border-zinc-200 hover:border-[#D81B60]/50'
                        : 'bg-zinc-50 border-zinc-200 opacity-75'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="relative shrink-0">
                          {fotoProduto ? (
                            <img
                              src={fotoProduto}
                              alt={prod.nome}
                              className="w-16 h-16 rounded-xl object-cover border border-zinc-200 bg-zinc-100"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-xl border border-zinc-200 bg-pink-50 flex items-center justify-center text-[#D81B60]">
                              <ShoppingBag size={22} />
                            </div>
                          )}
                          {fotosProd.length > 1 && (
                            <span className="absolute -bottom-1.5 -right-1.5 bg-[#4A041C] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shadow">
                              +{fotosProd.length - 1}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700">
                              <Tag size={10} /> {prod.categoria || 'Geral'}
                            </span>

                            {prod.sobEncomenda && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                                <Clock size={10} /> Sob Encomenda
                              </span>
                            )}

                            {prod.destaque && (
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                Destaque
                              </span>
                            )}

                            <span
                              className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                ativo
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-zinc-200 text-zinc-600'
                              }`}
                            >
                              {ativo ? 'Ativo' : 'Inativo'}
                            </span>
                          </div>

                          <h3 className="text-sm font-extrabold text-zinc-900 truncate">
                            {prod.nome}
                          </h3>

                          {prod.sku && (
                            <p className="text-[11px] font-mono text-zinc-500">
                              SKU: {prod.sku}
                            </p>
                          )}
                        </div>
                      </div>

                      {prod.descricao && (
                        <p className="text-xs text-zinc-600 line-clamp-2">
                          {prod.descricao}
                        </p>
                      )}

                      {prod.temVariacoes &&
                        Array.isArray(prod.variacoes) &&
                        prod.variacoes.length > 0 && (
                          <div className="pt-1 space-y-1">
                            <p className="text-[10px] font-bold uppercase text-zinc-500 flex items-center gap-1">
                              <Layers size={11} /> Variações (
                              {prod.variacoes.length})
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {prod.variacoes.map((v, i) => (
                                <span
                                  key={v.id || i}
                                  className="text-[11px] font-semibold bg-zinc-100 border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded-lg"
                                >
                                  {v.rotulo}
                                  {!prod.sobEncomenda && (
                                    <>
                                      : <strong>{v.estoque ?? 0}</strong> un.
                                    </>
                                  )}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>

                    <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                      <div>
                        {temPromo ? (
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-sm font-extrabold text-[#D81B60]">
                              {formatarMoeda(prod.precoPromocional)}
                            </span>
                            <span className="text-[11px] line-through text-zinc-400">
                              {formatarMoeda(prod.preco)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm font-extrabold text-[#4A041C]">
                            {formatarMoeda(prod.preco)}
                          </span>
                        )}

                        {prod.sobEncomenda ? (
                          <p className="text-[11px] font-semibold text-purple-700">
                            {prod.prazoEncomenda
                              ? `Encomenda (${prod.prazoEncomenda})`
                              : 'Apenas sob encomenda'}
                          </p>
                        ) : (
                          <p
                            className={`text-[11px] font-semibold ${
                              estoqueQtd > 0 ? 'text-zinc-600' : 'text-red-600'
                            }`}
                          >
                            {estoqueQtd > 0
                              ? `${estoqueQtd} em estoque`
                              : 'Sem estoque'}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleAlternarAtivo(prod)}
                          className="p-2 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-zinc-700"
                          title={ativo ? 'Desativar produto' : 'Ativar produto'}
                        >
                          {ativo ? (
                            <XCircle size={15} className="text-zinc-600" />
                          ) : (
                            <CheckCircle2
                              size={15}
                              className="text-emerald-600"
                            />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => abrirEdicao(prod)}
                          className="p-2 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-zinc-700"
                          title="Editar produto"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => solicitarExclusaoProduto(prod)}
                          className="p-2 rounded-xl border border-zinc-200 hover:bg-red-50 text-zinc-500 hover:text-red-600"
                          title="Excluir produto"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* ABA DE PEDIDOS & RESERVAS */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              />
              <input
                type="text"
                placeholder="Buscar por comprador, produto ou código..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white pl-9 pr-3 py-2 text-xs text-zinc-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl bg-zinc-100 p-1 gap-1">
                {[
                  { id: 'pendentes', label: 'Aguardando PIX' },
                  { id: 'concluida', label: 'Liberados' },
                  { id: 'cancelada', label: 'Cancelados' },
                  { id: 'todas', label: 'Todos' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setFiltroReserva(st.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      filtroReserva === st.id
                        ? 'bg-[#4A041C] text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={carregarReservas}
                className="p-2 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-zinc-600"
                title="Atualizar pedidos"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>

          {carregandoReservas ? (
            <p className="text-center py-8 text-xs font-semibold text-zinc-500">
              Carregando pedidos da loja...
            </p>
          ) : reservasFiltradas.length === 0 ? (
            <div className="text-center py-12 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 space-y-1">
              <ClipboardList className="mx-auto text-zinc-400" size={26} />
              <p className="text-xs font-semibold text-zinc-600">
                Nenhum pedido encontrado neste filtro.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reservasFiltradas.map((res) => {
                const isPendente =
                  res.status === 'aguardando_conferencia' ||
                  res.status === 'reservado';
                const isConcluida = res.status === 'concluida';

                return (
                  <div
                    key={res.id}
                    className="rounded-2xl border border-zinc-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-zinc-50/40"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded bg-[#4A041C] text-white">
                          {res.codigoReserva || `#${res.id.slice(0, 6)}`}
                        </span>

                        <span
                          className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                            isPendente
                              ? 'bg-amber-100 text-amber-800'
                              : isConcluida
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {res.status === 'aguardando_conferencia'
                            ? 'Aguardando Conferência PIX'
                            : res.status === 'reservado'
                              ? res.sobEncomenda
                                ? 'Encomenda Solicitada'
                                : 'Reservado'
                              : isConcluida
                                ? 'PIX Confirmado / Liberado'
                                : 'Cancelado'}
                        </span>

                        {(res.usuarioId || res.alunoId) && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-900">
                            Perfil Vinculado
                          </span>
                        )}

                        {res.criadoEm && (
                          <span className="text-[11px] text-zinc-400">
                            {new Date(res.criadoEm).toLocaleString('pt-BR')}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-extrabold text-zinc-900">
                        {res.quantidade}x {res.produtoNome}
                        {res.variacaoRotulo ? ` — ${res.variacaoRotulo}` : ''}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600">
                        <span>
                          Comprador: <strong>{res.compradorNome}</strong>
                        </span>
                        {res.compradorTelefone && (
                          <a
                            href={`https://wa.me/55${res.compradorTelefone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                          >
                            <Phone size={12} /> {res.compradorTelefone}
                          </a>
                        )}
                        <span className="font-extrabold text-[#D81B60]">
                          Total: {formatarMoeda(res.valorTotal)}
                        </span>
                      </div>

                      {res.observacao && (
                        <p className="text-[11px] text-zinc-500 italic">
                          Obs.: {res.observacao}
                        </p>
                      )}
                    </div>

                    {isPendente && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={processandoReservaId === res.id}
                          onClick={() => solicitarConcluirReserva(res)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                        >
                          <Check size={14} /> Aprovar PIX & Liberar
                        </button>

                        <button
                          type="button"
                          disabled={processandoReservaId === res.id}
                          onClick={() => solicitarCancelarReserva(res)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-bold disabled:opacity-50"
                        >
                          <RotateCcw size={14} /> Cancelar
                          {res.status === 'reservado' &&
                            !res.sobEncomenda &&
                            ' & Estornar Estoque'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal de Cadastro / Edição */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl w-full max-w-2xl p-5 sm:p-6 space-y-4 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="text-base font-extrabold uppercase text-[#4A041C]">
                {editandoId ? 'Editar Produto' : 'Cadastrar Novo Produto'}
              </h3>
              <button
                type="button"
                onClick={fecharModal}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSalvar} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Nome do Produto *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Sapatilha Meia Ponta Lona, Collant Regata, Garrafa Térmica..."
                    value={form.nome}
                    onChange={(e) => setForm({ ...form, nome: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-zinc-900"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Categoria
                  </label>
                  <select
                    value={form.categoria}
                    onChange={(e) =>
                      setForm({ ...form, categoria: e.target.value })
                    }
                    className="w-full rounded-xl border border-zinc-300 p-2.5 font-semibold text-zinc-800 bg-white"
                  >
                    {CATEGORIAS_PRODUTO.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Código / SKU (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: SAP-36-PRETO"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-zinc-900"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Preço de Venda (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0.00"
                    value={form.preco}
                    onChange={(e) => setForm({ ...form, preco: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-zinc-900"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Preço Promocional (R$) (Opcional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={form.precoPromocional}
                    onChange={(e) =>
                      setForm({ ...form, precoPromocional: e.target.value })
                    }
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-zinc-900"
                  />
                </div>

                {/* Modo Sob Encomenda */}
                <div className="sm:col-span-2 rounded-xl border border-purple-200 bg-purple-50/60 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                        <Sparkles size={14} className="text-purple-700" />
                        Produto Apenas Sob Encomenda
                      </p>
                      <p className="text-[11px] text-purple-800/80">
                        Não exige saldo em estoque. O cliente solicita a
                        encomenda direto pela loja.
                      </p>
                    </div>

                    <label className="inline-flex items-center gap-1.5 font-bold text-purple-900 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={form.sobEncomenda}
                        onChange={(e) =>
                          setForm({ ...form, sobEncomenda: e.target.checked })
                        }
                        className="rounded border-purple-300 text-[#D81B60]"
                      />
                      Sob encomenda
                    </label>
                  </div>

                  {form.sobEncomenda && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-purple-900 mb-1">
                        Prazo Estimado de Entrega / Confecção (Opcional)
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: 7 a 10 dias úteis, Próximo lote dia 20..."
                        value={form.prazoEncomenda}
                        onChange={(e) =>
                          setForm({ ...form, prazoEncomenda: e.target.value })
                        }
                        className="w-full rounded-xl border border-purple-200 bg-white p-2 text-zinc-900"
                      />
                    </div>
                  )}
                </div>

                {!form.temVariacoes && !form.sobEncomenda && (
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      Quantidade em Estoque (Pronta Entrega)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.estoque}
                      onChange={(e) =>
                        setForm({ ...form, estoque: e.target.value })
                      }
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-zinc-900"
                    />
                  </div>
                )}

                {/* Galeria de Múltiplas Fotos */}
                <div className="sm:col-span-2 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-bold uppercase text-zinc-600">
                      Fotos do Produto ({form.fotos.length}/6 — a 1ª foto é a
                      capa)
                    </label>
                    {processandoFotos && (
                      <span className="text-[11px] font-bold text-[#D81B60]">
                        Processando imagens...
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-pink-50/40 hover:border-[#D81B60] p-2.5 font-bold text-[#4A041C] cursor-pointer transition">
                      <ImageIcon size={15} className="text-[#D81B60]" />
                      <span>Selecionar Fotos do Aparelho</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          handleUploadMultiplasFotos(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Ou cole o link https://..."
                        value={urlFotoInput}
                        onChange={(e) => setUrlFotoInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            adicionarFotoPorUrl();
                          }
                        }}
                        className="flex-1 rounded-xl border border-zinc-300 p-2.5 text-zinc-900"
                      />
                      <button
                        type="button"
                        onClick={adicionarFotoPorUrl}
                        className="px-3 rounded-xl bg-zinc-800 hover:bg-zinc-950 text-white font-bold"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {form.fotos.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                      {form.fotos.map((fotoUrl, idx) => (
                        <div
                          key={idx}
                          className={`relative group rounded-xl overflow-hidden border-2 aspect-square bg-zinc-100 ${
                            idx === 0 ? 'border-[#D81B60]' : 'border-zinc-200'
                          }`}
                        >
                          <img
                            src={fotoUrl}
                            alt={`Foto ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />

                          {idx === 0 ? (
                            <span className="absolute bottom-1 left-1 bg-[#D81B60] text-white text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded">
                              Capa
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => definirFotoCapa(idx)}
                              className="absolute bottom-1 left-1 bg-black/75 text-white text-[9px] font-bold px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 hover:bg-[#D81B60]"
                              title="Definir como foto principal"
                            >
                              <Star size={9} /> Capa
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => removerFoto(idx)}
                            className="absolute top-1 right-1 bg-black/75 text-white p-1 rounded-full hover:bg-red-600"
                            title="Remover foto"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Descrição / Detalhes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Material, numeração, capacidade (ex: 750ml), instruções de encomenda..."
                    value={form.descricao}
                    onChange={(e) =>
                      setForm({ ...form, descricao: e.target.value })
                    }
                    className="w-full rounded-xl border border-zinc-300 p-2.5 text-zinc-900"
                  />
                </div>
              </div>

              {/* Variações (tamanhos, cores, modelos) */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-zinc-800">
                      Variações de Tamanho / Cor / Modelo
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Ideal para collants (P, M, G), sapatilhas (34 ao 40) ou
                      modelos diferentes
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 font-bold text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.temVariacoes}
                      onChange={(e) =>
                        setForm({ ...form, temVariacoes: e.target.checked })
                      }
                      className="rounded border-zinc-300 text-[#D81B60]"
                    />
                    Usar variações
                  </label>
                </div>

                {form.temVariacoes && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="Ex: Tam M - Preto / 500ml"
                        value={novaVariacaoRotulo}
                        onChange={(e) => setNovaVariacaoRotulo(e.target.value)}
                        className={`${
                          form.sobEncomenda ? 'sm:col-span-9' : 'sm:col-span-6'
                        } rounded-xl border border-zinc-300 bg-white p-2 text-xs`}
                      />
                      {!form.sobEncomenda && (
                        <input
                          type="number"
                          min="0"
                          placeholder="Qtd"
                          value={novaVariacaoEstoque}
                          onChange={(e) =>
                            setNovaVariacaoEstoque(e.target.value)
                          }
                          className="sm:col-span-3 rounded-xl border border-zinc-300 bg-white p-2 text-xs"
                        />
                      )}
                      <button
                        type="button"
                        onClick={adicionarVariacao}
                        className="sm:col-span-3 rounded-xl bg-[#4A041C] hover:bg-[#2D0210] text-white font-bold px-3 py-2 text-xs transition"
                      >
                        + Adicionar
                      </button>
                    </div>

                    {form.variacoes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {form.variacoes.map((v) => (
                          <span
                            key={v.id}
                            className="inline-flex items-center gap-1.5 bg-white border border-zinc-300 rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-800"
                          >
                            {v.rotulo}
                            {!form.sobEncomenda && ` (${v.estoque} un.)`}
                            <button
                              type="button"
                              onClick={() => removerVariacao(v.id)}
                              className="text-zinc-400 hover:text-red-600"
                              title="Remover variação"
                            >
                              <X size={13} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Flags de status */}
              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 font-bold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.ativo}
                    onChange={(e) =>
                      setForm({ ...form, ativo: e.target.checked })
                    }
                    className="rounded border-zinc-300 text-[#D81B60]"
                  />
                  Produto ativo na loja
                </label>

                <label className="inline-flex items-center gap-2 font-bold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.destaque}
                    onChange={(e) =>
                      setForm({ ...form, destaque: e.target.checked })
                    }
                    className="rounded border-zinc-300 text-[#D81B60]"
                  />
                  Marcar como destaque
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={fecharModal}
                  className="px-4 py-2 rounded-xl border border-zinc-300 text-zinc-700 font-bold hover:bg-zinc-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="px-5 py-2 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] text-white font-bold uppercase shadow-sm disabled:opacity-50"
                >
                  {salvando ? 'Salvando...' : 'Salvar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Ação */}
      {confirmacaoAcao && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-600 shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <h3 className="text-base font-extrabold uppercase font-condensed text-[#4A041C]">
                  {confirmacaoAcao.titulo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmacaoAcao(null)}
                className="p-1.5 rounded-lg bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-zinc-700 leading-relaxed">
              {confirmacaoAcao.mensagem}
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmacaoAcao(null)}
                className="px-4 py-2 rounded-xl border border-zinc-300 text-zinc-700 text-xs font-bold uppercase hover:bg-zinc-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => {
                  const acao = confirmacaoAcao;
                  setConfirmacaoAcao(null);
                  if (acao.tipo === 'excluir_produto') {
                    executarExclusaoProduto(acao.item);
                  } else if (acao.tipo === 'concluir_reserva') {
                    executarConcluirReserva(acao.item);
                  } else if (acao.tipo === 'cancelar_reserva') {
                    executarCancelarReserva(acao.item);
                  }
                }}
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold uppercase shadow-sm ${confirmacaoAcao.corBotao}`}
              >
                {confirmacaoAcao.textoConfirmar}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
