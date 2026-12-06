import { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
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
  cardUrl: '',
  ativo: true,
  destaque: false,
  temVariacoes: false,
  variacoes: [], // ex: [{ rotulo: '36 / Preto', preco: '', estoque: 5 }]
};

function formatarMoeda(valor) {
  const num = Number(valor || 0);
  return num.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function calcularEstoqueTotal(produto) {
  if (produto.temVariacoes && Array.isArray(produto.variacoes) && produto.variacoes.length > 0) {
    return produto.variacoes.reduce((acc, v) => acc + (Number(v.estoque) || 0), 0);
  }
  return Number(produto.estoque) || 0;
}

function processarImagemProduto(file, callback) {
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

export default function AdminProdutos({
  produtos = [],
  recarregar,
  colecaoFirestore = 'produtos',
}) {
  const { user, userData } = useAuth();

  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [filtroStatus, setFiltroStatus] = useState('todos'); // todos | ativos | inativos

  const [modalAberto, setModalAberto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [form, setForm] = useState(PRODUTO_VAZIO);
  const [novaVariacaoRotulo, setNovaVariacaoRotulo] = useState('');
  const [novaVariacaoEstoque, setNovaVariacaoEstoque] = useState('1');
  const [novaVariacaoPreco, setNovaVariacaoPreco] = useState('');
  const [salvando, setSalvando] = useState(false);

  const abrirNovo = () => {
    setEditandoId(null);
    setForm(PRODUTO_VAZIO);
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
      cardUrl: produto.cardUrl || produto.imagemUrl || '',
      ativo: produto.ativo !== false,
      destaque: Boolean(produto.destaque),
      temVariacoes: Boolean(produto.temVariacoes),
      variacoes: Array.isArray(produto.variacoes) ? produto.variacoes : [],
    });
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
  };

  const adicionarVariacao = () => {
    const rotulo = novaVariacaoRotulo.trim();
    if (!rotulo) return;

    const nova = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      rotulo,
      estoque: Math.max(0, Number(novaVariacaoEstoque) || 0),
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
        form.precoPromocional !== '' && !Number.isNaN(Number(form.precoPromocional))
          ? Math.max(0, Number(form.precoPromocional))
          : null;

      const variacoesLimpa = form.temVariacoes ? form.variacoes : [];
      const estoqueTotal = form.temVariacoes
        ? variacoesLimpa.reduce((acc, v) => acc + (Number(v.estoque) || 0), 0)
        : Math.max(0, Number(form.estoque) || 0);

      const urlFotoLimpa = (form.cardUrl || '').trim();

      const payload = {
        nome: form.nome.trim(),
        categoria: form.categoria,
        preco: precoNum,
        precoPromocional: promoNum,
        estoque: estoqueTotal,
        sku: form.sku.trim().toUpperCase(),
        descricao: form.descricao.trim(),
        cardUrl: urlFotoLimpa,
        imagemUrl: urlFotoLimpa,
        ativo: Boolean(form.ativo),
        destaque: Boolean(form.destaque),
        temVariacoes: Boolean(form.temVariacoes && variacoesLimpa.length > 0),
        variacoes: variacoesLimpa,
        atualizadoEm: new Date().toISOString(),
        atualizadoPorId: user?.uid || '',
        atualizadoPorNome: userData?.nome || 'Coordenação',
      };

      if (editandoId) {
        await updateDoc(doc(db, colecaoFirestore, editandoId), payload);
      } else {
        await addDoc(collection(db, colecaoFirestore), {
          ...payload,
          criadoEm: new Date().toISOString(),
          criadoPorId: user?.uid || '',
          criadoPorNome: userData?.nome || 'Coordenação',
        });
      }

      if (recarregar) await recarregar();
      fecharModal();
    } catch (err) {
      alert('Erro ao salvar produto: ' + err.message);
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluir = async (produto) => {
    if (!produto?.id) return;
    if (!window.confirm(`Deseja excluir o produto "${produto.nome}"?`)) return;

    try {
      await deleteDoc(doc(db, colecaoFirestore, produto.id));
      if (recarregar) await recarregar();
    } catch (err) {
      alert('Erro ao excluir produto: ' + err.message);
    }
  };

  const handleAlternarAtivo = async (produto) => {
    if (!produto?.id) return;
    try {
      await updateDoc(doc(db, colecaoFirestore, produto.id), {
        ativo: produto.ativo === false ? true : false,
        atualizadoEm: new Date().toISOString(),
      });
      if (recarregar) await recarregar();
    } catch (err) {
      alert('Erro ao alterar status: ' + err.message);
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

  const resumo = useMemo(() => {
    const totalProdutos = produtos.length;
    const ativos = produtos.filter((p) => p.ativo !== false).length;
    const unidadesTotal = produtos.reduce(
      (acc, p) => acc + calcularEstoqueTotal(p),
      0
    );
    const valorEstoque = produtos.reduce((acc, p) => {
      const precoEfetivo =
        p.precoPromocional !== null &&
        p.precoPromocional !== undefined &&
        p.precoPromocional !== ''
          ? Number(p.precoPromocional)
          : Number(p.preco) || 0;
      return acc + precoEfetivo * calcularEstoqueTotal(p);
    }, 0);

    return { totalProdutos, ativos, unidadesTotal, valorEstoque };
  }, [produtos]);

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
        <div className="flex items-center gap-2.5 text-[#4A041C]">
          <ShoppingBag className="text-[#D81B60]" size={22} />
          <div>
            <h2 className="text-lg font-bold uppercase font-condensed leading-tight">
              Loja & Produtos para Venda
            </h2>
            <p className="text-xs text-zinc-500">
              Cadastre sapatilhas, collants, garrafas, uniformes e qualquer item
              da loja
            </p>
          </div>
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
            Disponíveis na Loja
          </p>
          <p className="text-xl font-extrabold text-emerald-700 mt-0.5">
            {resumo.ativos}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-zinc-500">
            Unidades em Estoque
          </p>
          <p className="text-xl font-extrabold text-zinc-900 mt-0.5">
            {resumo.unidadesTotal}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-zinc-500">
            Valor Total em Estoque
          </p>
          <p className="text-xl font-extrabold text-[#D81B60] mt-0.5">
            {formatarMoeda(resumo.valorEstoque)}
          </p>
        </div>
      </div>

      {/* Filtros e busca */}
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

          <div className="flex rounded-xl bg-zinc-100 p-1 gap-1">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'ativos', label: 'Ativos' },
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
            const fotoProduto = prod.cardUrl || prod.imagemUrl;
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
                    {fotoProduto ? (
                      <img
                        src={fotoProduto}
                        alt={prod.nome}
                        className="w-16 h-16 rounded-xl object-cover border border-zinc-200 shrink-0 bg-zinc-100"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl border border-zinc-200 bg-pink-50 flex items-center justify-center text-[#D81B60] shrink-0">
                        <ShoppingBag size={22} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700">
                          <Tag size={10} /> {prod.categoria || 'Geral'}
                        </span>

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

                  {/* Variações (tamanhos/cores) */}
                  {prod.temVariacoes &&
                    Array.isArray(prod.variacoes) &&
                    prod.variacoes.length > 0 && (
                      <div className="pt-1 space-y-1">
                        <p className="text-[10px] font-bold uppercase text-zinc-500 flex items-center gap-1">
                          <Layers size={11} /> Variações ({prod.variacoes.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {prod.variacoes.map((v, i) => (
                            <span
                              key={v.id || i}
                              className="text-[11px] font-semibold bg-zinc-100 border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded-lg"
                            >
                              {v.rotulo}: <strong>{v.estoque ?? 0}</strong> un.
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {/* Preço, estoque e ações */}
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

                    <p
                      className={`text-[11px] font-semibold ${
                        estoqueQtd > 0 ? 'text-zinc-600' : 'text-red-600'
                      }`}
                    >
                      {estoqueQtd > 0
                        ? `${estoqueQtd} em estoque`
                        : 'Sem estoque'}
                    </p>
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
                        <CheckCircle2 size={15} className="text-emerald-600" />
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
                      onClick={() => handleExcluir(prod)}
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

      {/* Modal de Cadastro / Edição */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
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

                {!form.temVariacoes && (
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      Quantidade em Estoque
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

                <div className="sm:col-span-2 space-y-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-600">
                    Foto do Produto (Envie um arquivo ou cole a URL)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-pink-50/40 hover:border-[#D81B60] p-2.5 font-bold text-[#4A041C] cursor-pointer transition">
                      <ImageIcon size={15} className="text-[#D81B60]" />
                      <span>Selecionar Foto do Aparelho</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          processarImagemProduto(e.target.files?.[0], (url) =>
                            setForm((prev) => ({ ...prev, cardUrl: url }))
                          )
                        }
                      />
                    </label>

                    <input
                      type="text"
                      placeholder="Ou cole o link https://..."
                      value={form.cardUrl}
                      onChange={(e) =>
                        setForm({ ...form, cardUrl: e.target.value })
                      }
                      className="w-full rounded-xl border border-zinc-300 p-2.5 text-zinc-900"
                    />
                  </div>

                  {form.cardUrl && (
                    <div className="relative inline-block rounded-xl overflow-hidden border border-zinc-200">
                      <img
                        src={form.cardUrl}
                        alt="Prévia do produto"
                        className="h-24 w-24 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, cardUrl: '' })}
                        className="absolute top-1 right-1 bg-black/70 text-white p-1 rounded-full hover:bg-red-600"
                        title="Remover foto"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Descrição / Detalhes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Material, numeração, capacidade (ex: 750ml), observações..."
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
                      garrafas com estoque separado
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
                        className="sm:col-span-6 rounded-xl border border-zinc-300 bg-white p-2 text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Qtd"
                        value={novaVariacaoEstoque}
                        onChange={(e) => setNovaVariacaoEstoque(e.target.value)}
                        className="sm:col-span-3 rounded-xl border border-zinc-300 bg-white p-2 text-xs"
                      />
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
                            {v.rotulo} ({v.estoque} un.)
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
                    onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
                    className="rounded border-zinc-300 text-[#D81B60]"
                  />
                  Produto ativo para venda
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
    </div>
  );
}
