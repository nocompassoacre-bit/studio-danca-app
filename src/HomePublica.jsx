import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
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
} from 'lucide-react';
import { db } from './firebase';
import LoginModal from './LoginModal';
import CourseCard from './CourseCard';

function formatarDataEventoBr(dataStr) {
  if (!dataStr) return 'Data a definir';
  if (dataStr.includes('/')) return dataStr;
  const partes = dataStr.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : dataStr;
}

export default function HomePublica() {
  const navigate = useNavigate();
  const [perfilSelecionado, setPerfilSelecionado] = useState(null);
  const [cursos, setCursos] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [filtro, setFiltro] = useState('todos'); // 'todos' | 'Dança de Salão' | 'Ballet' | 'ferias'
  const [filtroCategoriaProduto, setFiltroCategoriaProduto] = useState('todos');
  const [eventoDetalhes, setEventoDetalhes] = useState(null);
  const [produtoDetalhes, setProdutoDetalhes] = useState(null);
  const [variacaoEscolhida, setVariacaoEscolhida] = useState('');

  useEffect(() => {
    const carregarDadosPublicos = async () => {
      try {
        const [snapCursos, snapEventos, snapProdutos] = await Promise.all([
          getDocs(query(collection(db, 'cursos'), where('ativo', '==', true))),
          getDocs(collection(db, 'eventos')),
          getDocs(collection(db, 'produtos')),
        ]);

        const listaCursos = snapCursos.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        const listaEventos = snapEventos.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .filter((ev) => ev.ativo !== false && !ev.apenasEquipeBolsistas)
          .sort((a, b) => (a.data || '').localeCompare(b.data || ''));

        const listaProdutos = snapProdutos.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .filter((p) => p.ativo !== false)
          .sort((a, b) => Number(Boolean(b.destaque)) - Number(Boolean(a.destaque)));

        setCursos(listaCursos);
        setEventos(listaEventos);
        setProdutos(listaProdutos);
      } catch (error) {
        console.error('Erro ao buscar dados públicos:', error);
      }
    };
    carregarDadosPublicos();
  }, []);

  const cursosFiltrados = cursos.filter((c) => {
    if (filtro === 'todos') return true;
    if (filtro === 'ferias') return c.tipo === 'ferias';
    return (c.frente || 'Dança de Salão') === filtro;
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
    setProdutoDetalhes(prod);
    if (prod.temVariacoes && Array.isArray(prod.variacoes) && prod.variacoes.length > 0) {
      const primeiraDisponivel =
        prod.variacoes.find((v) => Number(v.estoque || 0) > 0) || prod.variacoes[0];
      setVariacaoEscolhida(primeiraDisponivel?.rotulo || '');
    } else {
      setVariacaoEscolhida('');
    }
  };

  const handleEncomendarProdutoWhatsapp = (prod, variacao = '') => {
    const precoFinal = Number(prod.precoPromocional || prod.preco || 0)
      .toFixed(2)
      .replace('.', ',');
    const detalheVar = variacao ? ` — Opção/Tamanho: *${variacao}*` : '';
    const texto = `Olá! Tenho interesse no produto *${prod.nome}*${detalheVar} (R$ ${precoFinal}) do catálogo do No Compasso Studio de Dança.`;
    window.open(`https://wa.me/5568999533619?text=${encodeURIComponent(texto)}`, '_blank');
  };

  const obterPrecoInteira = (ev) =>
    Number(ev?.valorInteira ?? ev?.valorIngresso ?? ev?.valor ?? 0);

  const obterPrecoMeia = (ev) => {
    const inteira = obterPrecoInteira(ev);
    return Number(ev?.valorMeia ?? (inteira > 0 ? inteira / 2 : 0));
  };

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

  return (
    <div className="min-h-screen bg-[#0F0F12] text-white">
      <section className="relative min-h-[88vh] flex flex-col justify-between px-6 py-10 overflow-hidden border-b border-[#C5A059]/20">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-35"
          style={{ backgroundImage: "url('/hero-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F0F12]/85 via-[#1C040D]/75 to-[#0F0F12]" />

        <header className="relative z-10 flex flex-col items-center text-center mt-2">
          <img
            src="/logo-studio.png"
            alt="No Compasso Studio de Dança"
            className="h-28 md:h-32 object-contain drop-shadow-2xl"
          />

          <div className="mt-6 flex items-center gap-4">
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

        <main className="relative z-10 max-w-5xl w-full mx-auto my-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {cardsAcesso.map((card) => {
            const Icone = card.icone;
            return (
              <button
                key={card.id}
                onClick={() => setPerfilSelecionado(card.id)}
                className={`group relative flex flex-col items-center justify-center py-10 px-6 rounded-2xl border ${card.border} ${card.bg} shadow-2xl transition-all duration-300 hover:-translate-y-1.5`}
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
            href="https://wa.me/5568999533619"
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

        {cursosFiltrados.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#16161B] p-12 text-center text-zinc-400">
            <p className="text-lg font-semibold text-zinc-200">
              Novas turmas de Dança de Salão e Ballet sendo preparadas!
            </p>
            <p className="text-sm mt-1">
              Acesse o portal acima ou fale conosco pelo WhatsApp para reservar sua vaga.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {cursosFiltrados.map((curso) => (
              <CourseCard key={curso.id} curso={curso} />
            ))}
          </div>
        )}
      </section>

      {/* SEÇÃO 2: EVENTOS, BAILES & ESPETÁCULOS */}
      <section id="eventos" className="max-w-6xl mx-auto px-6 pb-16 pt-10 border-t border-zinc-800/70">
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
            Confira os próximos bailes, workshops e apresentações do No Compasso. Veja os detalhes, compre seu ingresso ou confirme presença online.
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
                  className="group flex flex-col justify-between rounded-2xl bg-[#18181F] border border-[#C5A059]/30 hover:border-[#C5A059] transition-all duration-300 overflow-hidden shadow-xl"
                >
                  <div className="bg-gradient-to-r from-[#3A0618] via-[#6B0A2B] to-[#9E7B32] px-5 py-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#FDE68A]">
                      <Ticket size={14} /> {ev.tipo || 'Evento Especial'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-black/40 text-white border border-white/15">
                      {formatarDataEventoBr(ev.data)}
                    </span>
                  </div>

                  {imagemEvento && (
                    <div className="h-44 w-full overflow-hidden bg-zinc-950">
                      <img
                        src={imagemEvento}
                        alt={ev.titulo}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  )}

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                    <div>
                      <h3 className="text-2xl font-bold uppercase font-condensed text-white tracking-wide group-hover:text-[#E5C17B] transition">
                        {ev.titulo}
                      </h3>

                      {ev.descricao && (
                        <p className="mt-2 text-xs text-zinc-400 line-clamp-2 leading-relaxed">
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
                            {ev.horaInicio || '20:00'} às {ev.horarioFim || ev.horaFim || '23:59'}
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
                            {ehGratuito
                              ? 'Gratuito'
                              : `R$ ${precoInt.toFixed(2).replace('.', ',')}`}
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
                            <Ticket size={15} /> Comprar Ingresso <ArrowUpRight size={15} />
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

      {/* SEÇÃO 3: CATÁLOGO DE PRODUTOS (GARRAFAS, COLLANTS, SAPATILHAS & MAIS) */}
      <section id="catalogo" className="max-w-6xl mx-auto px-6 pb-20 pt-10 border-t border-zinc-800/70">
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
              Nosso catálogo de sapatilhas, collants, garrafas e uniformes está sendo atualizado!
            </p>
            <p className="text-xs mt-1">
              Fale conosco pelo WhatsApp para consultar disponibilidade na recepção do Studio.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {produtosFiltrados.map((prod) => {
              const estoqueTotal =
                prod.temVariacoes && Array.isArray(prod.variacoes)
                  ? prod.variacoes.reduce((acc, v) => acc + Number(v.estoque || 0), 0)
                  : Number(prod.estoque || 0);
              const esgotado = estoqueTotal <= 0;
              const fotoProduto = prod.cardUrl || prod.imagemUrl;
              const temPromo =
                prod.precoPromocional &&
                Number(prod.precoPromocional) > 0 &&
                Number(prod.precoPromocional) < Number(prod.preco);
              const precoExibicao = temPromo
                ? Number(prod.precoPromocional)
                : Number(prod.preco || 0);

              return (
                <div
                  key={prod.id}
                  className="group flex flex-col justify-between rounded-2xl bg-[#18181F] border border-[#C5A059]/30 hover:border-[#C5A059] transition-all duration-300 overflow-hidden shadow-xl"
                >
                  {/* Imagem do Produto */}
                  <div className="relative h-52 w-full overflow-hidden bg-zinc-950">
                    {fotoProduto ? (
                      <img
                        src={fotoProduto}
                        alt={prod.nome}
                        className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
                          esgotado ? 'opacity-50 grayscale' : ''
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#2B0512] to-[#141419] text-[#E5C17B]/60">
                        <ShoppingBag size={42} strokeWidth={1.4} />
                      </div>
                    )}

                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-black/75 text-[#FDE68A] border border-[#C5A059]/40 backdrop-blur-sm">
                        <Tag size={10} /> {prod.categoria || 'Produto'}
                      </span>
                      {prod.destaque && !esgotado && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-[#D81B60] text-white">
                          Destaque
                        </span>
                      )}
                    </div>

                    {esgotado && (
                      <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase bg-red-950/90 text-red-200 border border-red-500/50">
                        Sob Encomenda / Esgotado
                      </span>
                    )}
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h3 className="text-xl font-bold uppercase font-condensed text-white tracking-wide group-hover:text-[#E5C17B] transition">
                        {prod.nome}
                      </h3>

                      {prod.descricao && (
                        <p className="mt-1.5 text-xs text-zinc-400 line-clamp-2 leading-relaxed">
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
                              R$ {precoExibicao.toFixed(2).replace('.', ',')}
                            </span>
                            {temPromo && (
                              <span className="text-xs line-through text-zinc-500">
                                R$ {Number(prod.preco).toFixed(2).replace('.', ',')}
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
                        onClick={() =>
                          prod.temVariacoes && prod.variacoes?.length > 0
                            ? abrirDetalhesProduto(prod)
                            : handleEncomendarProdutoWhatsapp(prod)
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D81B60] to-[#AD1457] hover:from-[#E91E63] hover:to-[#C2185B] px-4 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition cursor-pointer"
                      >
                        <MessageCircle size={15} />
                        {esgotado ? 'Encomendar pelo WhatsApp' : 'Reservar / Comprar'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* MODAL DE DETALHES DO PRODUTO */}
      {produtoDetalhes && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#18181F] border border-[#C5A059]/40 rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl text-white">
            <div className="bg-gradient-to-r from-[#3A0618] via-[#6B0A2B] to-[#9E7B32] px-6 py-4 flex items-center justify-between sticky top-0 z-10">
              <span className="text-xs font-bold uppercase tracking-widest text-[#FDE68A] flex items-center gap-1.5">
                <ShoppingBag size={15} /> {produtoDetalhes.categoria || 'Produto Oficial'}
              </span>
              <button
                type="button"
                onClick={() => setProdutoDetalhes(null)}
                className="p-1 rounded-lg bg-black/30 hover:bg-black/50 text-white transition"
              >
                <X size={18} />
              </button>
            </div>

            {(produtoDetalhes.cardUrl || produtoDetalhes.imagemUrl) && (
              <div className="h-60 w-full bg-zinc-950">
                <img
                  src={produtoDetalhes.cardUrl || produtoDetalhes.imagemUrl}
                  alt={produtoDetalhes.nome}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-6 space-y-4">
              <div>
                <h3 className="text-2xl font-bold uppercase font-condensed text-white">
                  {produtoDetalhes.nome}
                </h3>
                {produtoDetalhes.sku && (
                  <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                    Ref.: {produtoDetalhes.sku}
                  </p>
                )}
              </div>

              {produtoDetalhes.descricao && (
                <p className="text-xs text-zinc-300 whitespace-pre-line leading-relaxed bg-[#121217] p-3.5 rounded-xl border border-zinc-800">
                  {produtoDetalhes.descricao}
                </p>
              )}

              {produtoDetalhes.temVariacoes &&
                Array.isArray(produtoDetalhes.variacoes) &&
                produtoDetalhes.variacoes.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Layers size={13} className="text-[#E5C17B]" /> Escolha o Tamanho / Modelo:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {produtoDetalhes.variacoes.map((v, i) => {
                        const selecionado = variacaoEscolhida === v.rotulo;
                        return (
                          <button
                            key={v.id || i}
                            type="button"
                            onClick={() => setVariacaoEscolhida(v.rotulo)}
                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                              selecionado
                                ? 'bg-[#D81B60] text-white border-[#D81B60]'
                                : 'bg-[#121217] text-zinc-300 border-zinc-700 hover:border-[#C5A059]'
                            }`}
                          >
                            {v.rotulo}{' '}
                            <span className="text-[10px] opacity-80">
                              ({v.estoque} disp.)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-4">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-zinc-400">
                    Valor
                  </span>
                  <strong className="text-2xl font-condensed text-white">
                    R${' '}
                    {Number(
                      produtoDetalhes.precoPromocional || produtoDetalhes.preco || 0
                    )
                      .toFixed(2)
                      .replace('.', ',')}
                  </strong>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleEncomendarProdutoWhatsapp(produtoDetalhes, variacaoEscolhida)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition cursor-pointer"
                >
                  <MessageCircle size={15} /> Reservar no WhatsApp
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE DETALHES DO EVENTO */}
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
              <div className="h-52 w-full bg-zinc-950">
                <img
                  src={eventoDetalhes.cardUrl || eventoDetalhes.bannerUrl}
                  alt={eventoDetalhes.titulo}
                  className="w-full h-full object-cover"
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
                    <span className="block text-[10px] uppercase text-zinc-500">Data</span>
                    <strong>{formatarDataEventoBr(eventoDetalhes.data)}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Clock size={15} className="text-[#E5C17B] shrink-0" />
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-500">Horário</span>
                    <strong>
                      {eventoDetalhes.horaInicio || '20:00'} às{' '}
                      {eventoDetalhes.horarioFim || eventoDetalhes.horaFim || '23:59'}
                    </strong>
                  </div>
                </div>

                <div className="sm:col-span-2 flex items-center gap-2 pt-1 border-t border-zinc-800/80">
                  <MapPin size={15} className="text-[#E5C17B] shrink-0" />
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-500">Local</span>
                    <strong>
                      {eventoDetalhes.local || 'No Compasso Studio de Dança (Estr. das Placas, 1909)'}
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
                        Inteira: R$ {obterPrecoInteira(eventoDetalhes).toFixed(2).replace('.', ',')}
                      </strong>
                      <span>
                        Meia: R$ {obterPrecoMeia(eventoDetalhes).toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`https://wa.me/5568999533619?text=${encodeURIComponent(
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
