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
  Award,
  Music,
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
  const [editaisBolsas, setEditaisBolsas] = useState([]);
  const [filtro, setFiltro] = useState('todos'); // 'todos' | 'Dança de Salão' | 'Ballet' | 'ferias'
  const [filtroCategoriaProduto, setFiltroCategoriaProduto] = useState('todos');
  const [eventoDetalhes, setEventoDetalhes] = useState(null);
  const [produtoDetalhes, setProdutoDetalhes] = useState(null);
  const [variacaoEscolhida, setVariacaoEscolhida] = useState('');

  useEffect(() => {
    const carregarDadosPublicos = async () => {
      try {
        const [snapCursos, snapEventos, snapProdutos, snapEditais] = await Promise.all([
          getDocs(query(collection(db, 'cursos'), where('ativo', '==', true))),
          getDocs(collection(db, 'eventos')),
          getDocs(collection(db, 'produtos')),
          getDocs(collection(db, 'editais_bolsas')).catch(() => ({ docs: [] })),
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

        const hojeIso = new Date().toISOString().split('T')[0];
        const listaEditais = (snapEditais.docs || [])
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .filter((ed) => {
            const ativo = ed.ativo !== false && ed.aberto !== false && ed.status !== 'encerrado';
            if (!ativo) return false;
            if (ed.dataEncerramento && ed.dataEncerramento < hojeIso) return false;
            return true;
          });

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
            label: 'Edital Bolsas',
            icone: Award,
            destaque: true,
            onClick: () => irParaSecaoComFiltro('editais-bolsas'),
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

  return (
    <div className="min-h-screen bg-[#0F0F12] text-white relative">
      {/* ÍCONES LATERALIZADOS NO TOPO (DESKTOP) */}
      <aside
        aria-label="Atalhos rápidos de categorias"
        className="hidden xl:flex fixed right-4 top-28 z-40 flex-col gap-2 bg-[#16161C]/90 backdrop-blur-md border border-[#C5A059]/35 p-2 rounded-2xl shadow-2xl"
      >
        {atalhosRapidos.map((item) => {
          const Icone = item.icone;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              title={item.label}
              className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                item.destaque
                  ? 'bg-[#D81B60] text-white hover:bg-[#AD1457]'
                  : 'bg-[#1F1F28] text-zinc-300 hover:text-[#E5C17B] hover:bg-[#272733]'
              }`}
            >
              <Icone size={15} className="shrink-0" />
              <span className="max-w-0 overflow-hidden group-hover:max-w-[120px] transition-all duration-300 whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </aside>

      <section className="relative min-h-[88vh] flex flex-col justify-between px-6 py-8 overflow-hidden border-b border-[#C5A059]/20">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-35"
          style={{ backgroundImage: "url('/hero-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F0F12]/85 via-[#1C040D]/75 to-[#0F0F12]" />

        <header className="relative z-10 flex flex-col items-center text-center mt-1">
          {/* FAIXA DE ATALHOS NO TOPO PARA LEVAR DIRETO À COMPRA / SEÇÕES */}
          <nav
            aria-label="Navegação por categorias"
            className="mb-5 flex flex-wrap items-center justify-center gap-2 bg-black/45 backdrop-blur-sm border border-[#C5A059]/25 px-3 py-2 rounded-2xl"
          >
            {atalhosRapidos.map((item) => {
              const Icone = item.icone;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                    item.destaque
                      ? 'bg-[#D81B60] text-white hover:bg-[#AD1457] shadow'
                      : 'bg-[#1A1A22]/90 text-zinc-200 hover:text-[#E5C17B] border border-white/10'
                  }`}
                >
                  <Icone size={13} className="text-[#E5C17B]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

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

      {/* SEÇÃO OPCIONAL: EDITAIS DE BOLSAS ABERTOS */}
      {editaisBolsas.length > 0 && (
        <section
          id="editais-bolsas"
          className="max-w-6xl mx-auto px-6 pt-14 pb-4"
        >
          <div className="rounded-2xl bg-gradient-to-r from-[#2A0614] via-[#1C1422] to-[#16161F] border border-[#C5A059]/45 p-6 shadow-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#FDE68A]">
                  <Award size={15} /> Seleção & Programa de Bolsas
                </span>
                <h2 className="text-2xl md:text-3xl font-bold uppercase font-condensed text-white mt-1">
                  Editais de Bolsas Abertos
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
                      {thumbEdital && (
                        <img
                          src={thumbEdital}
                          alt={ed.titulo || 'Edital de Bolsas'}
                          className="w-12 h-12 rounded-lg object-cover shrink-0 shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
                        />
                      )}
                      <div>
                        <h3 className="text-base font-bold uppercase font-condensed text-[#E5C17B]">
                          {ed.titulo || 'Edital de Bolsas No Compasso'}
                        </h3>
                        {ed.descricao && (
                          <p className="text-xs text-zinc-300 mt-1 line-clamp-2">
                            {ed.descricao}
                          </p>
                        )}
                        {ed.dataEncerramento && (
                          <p className="text-[11px] text-zinc-400 mt-1">
                            Prazo: <strong>{formatarDataEventoBr(ed.dataEncerramento)}</strong>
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
                          Inscrever-se <ArrowUpRight size={14} />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPerfilSelecionado('bolsista')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#D81B60] hover:bg-[#AD1457] px-3.5 py-2 text-xs font-bold uppercase text-white transition cursor-pointer"
                        >
                          Acessar Portal de Bolsas <ArrowUpRight size={14} />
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
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {cursosFiltrados.map((curso) => (
                <CourseCard key={curso.id} curso={curso} />
              ))}
            </div>

            {/* BLOCO INFERIOR DE CARDZINHOS COM MINI PRÉVIA DISCRETA NO TOPO */}
            <div className="pt-4 border-t border-zinc-800/70">
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-3">
                Acesso Rápido às Turmas em Destaque
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {cursosFiltrados.slice(0, 4).map((curso) => {
                  const miniImg = curso.cardUrl || curso.bannerUrl;
                  return (
                    <div
                      key={`mini_${curso.id}`}
                      onClick={() => navigate(`/inscricao/${curso.id}`)}
                      className="rounded-xl bg-[#16161C] border border-zinc-800/90 hover:border-[#C5A059]/60 p-3 transition cursor-pointer shadow-[0_10px_24px_-10px_rgba(0,0,0,0.75)]"
                    >
                      {miniImg && (
                        <div className="mb-2 flex items-center gap-2">
                          <img
                            src={miniImg}
                            alt={curso.titulo}
                            className="w-11 h-8 rounded-md object-cover shadow-[0_6px_14px_rgba(0,0,0,0.7)]"
                          />
                          <span className="text-[10px] font-bold uppercase text-[#E5C17B] truncate">
                            {curso.frente || 'Turma'}
                          </span>
                        </div>
                      )}
                      <p className="text-xs font-bold text-white truncate">{curso.titulo}</p>
                    </div>
                  );
                })}
              </div>
            </div>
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
          <div className="space-y-8">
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

                    {imagemEvento && (
                      <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-950 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.8)]">
                        <img
                          src={imagemEvento}
                          alt={ev.titulo}
                          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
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

            {/* FAIXA INFERIOR COM CARDZINHOS DE EVENTOS E MINI PRÉVIA DISCRETA NO TOPO */}
            <div className="rounded-2xl bg-[#14141A] border border-zinc-800/90 p-4 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.8)]">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#E5C17B] mb-3">
                Agenda Rápida de Eventos
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {eventos.slice(0, 4).map((ev) => {
                  const miniEventoImg = ev.cardUrl || ev.bannerUrl;
                  return (
                    <div
                      key={`mini_ev_${ev.id}`}
                      onClick={() => handleComprarOuConfirmarEvento(ev)}
                      className="rounded-xl bg-[#1B1B24] border border-zinc-800 hover:border-[#C5A059]/60 p-3 transition cursor-pointer shadow-[0_8px_20px_-8px_rgba(0,0,0,0.7)]"
                    >
                      {miniEventoImg && (
                        <div className="mb-2 flex items-center gap-2">
                          <img
                            src={miniEventoImg}
                            alt={ev.titulo}
                            className="w-11 h-8 rounded-md object-cover shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
                          />
                          <span className="text-[10px] font-bold text-zinc-400">
                            {formatarDataEventoBr(ev.data)}
                          </span>
                        </div>
                      )}
                      <p className="text-xs font-bold text-white truncate">{ev.titulo}</p>
                    </div>
                  );
                })}
              </div>
            </div>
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
          <div className="space-y-8">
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
                    className="group flex flex-col justify-between rounded-2xl bg-[#18181F] border border-[#C5A059]/30 hover:border-[#C5A059] transition-all duration-300 overflow-hidden shadow-[0_14px_34px_-10px_rgba(0,0,0,0.75)]"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.8)]">
                      {fotoProduto ? (
                        <img
                          src={fotoProduto}
                          alt={prod.nome}
                          className={`w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ${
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

            {/* FAIXA INFERIOR COM CARDZINHOS DE PRODUTOS E MINI PRÉVIA DISCRETA NO TOPO */}
            <div className="rounded-2xl bg-[#14141A] border border-zinc-800/90 p-4 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.8)]">
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-3">
                Vitrine Rápida de Produtos
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {produtosFiltrados.slice(0, 4).map((prod) => {
                  const miniProdImg = prod.cardUrl || prod.imagemUrl;
                  return (
                    <div
                      key={`mini_prod_${prod.id}`}
                      onClick={() => abrirDetalhesProduto(prod)}
                      className="rounded-xl bg-[#1B1B24] border border-zinc-800 hover:border-[#C5A059]/60 p-3 transition cursor-pointer shadow-[0_8px_20px_-8px_rgba(0,0,0,0.7)]"
                    >
                      {miniProdImg && (
                        <div className="mb-2 flex items-center gap-2">
                          <img
                            src={miniProdImg}
                            alt={prod.nome}
                            className="w-11 h-8 rounded-md object-cover shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
                          />
                          <span className="text-[10px] font-bold text-[#E5C17B] truncate">
                            R${' '}
                            {Number(prod.precoPromocional || prod.preco || 0)
                              .toFixed(2)
                              .replace('.', ',')}
                          </span>
                        </div>
                      )}
                      <p className="text-xs font-bold text-white truncate">{prod.nome}</p>
                    </div>
                  );
                })}
              </div>
            </div>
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
              <div className="aspect-[16/10] w-full bg-zinc-950 shadow-[0_14px_32px_-10px_rgba(0,0,0,0.85)]">
                <img
                  src={produtoDetalhes.cardUrl || produtoDetalhes.imagemUrl}
                  alt={produtoDetalhes.nome}
                  className="w-full h-full object-cover object-center"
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
              <div className="aspect-[16/10] w-full bg-zinc-950 shadow-[0_14px_32px_-10px_rgba(0,0,0,0.85)]">
                <img
                  src={eventoDetalhes.cardUrl || eventoDetalhes.bannerUrl}
                  alt={eventoDetalhes.titulo}
                  className="w-full h-full object-cover object-center"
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
                        Inteira: R${' '}
                        {obterPrecoInteira(eventoDetalhes).toFixed(2).replace('.', ',')}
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
