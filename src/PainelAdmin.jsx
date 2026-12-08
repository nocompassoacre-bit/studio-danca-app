import { useState, useEffect, useMemo } from 'react';
import {
  collection,
  getDocs,
  updateDoc,
  doc,
} from 'firebase/firestore';
import {
  Users,
  BookOpen,
  Calendar,
  DollarSign,
  Award,
  BarChart3,
  MessageSquare,
  LogOut,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  Clock,
  FileText,
  UserPlus,
  Building2,
} from 'lucide-react';
import { db } from './firebase';
import { useAuth } from './AuthContext';

import AdminUsuarios from './AdminUsuarios';
import AdminCursos from './AdminCursos';
import AdminEventos from './AdminEventos';
import AdminFinanceiro from './AdminFinanceiro';
import AdminBolsistas from './AdminBolsistas';
import AdminRelatorios from './AdminRelatorios';
import AdminSolicitacoesBolsa from './AdminSolicitacoesBolsa';
import AdminCalendario from './AdminCalendario';
import AdminProdutos from './AdminProdutos';
import {
  CentralMensagensCoordenacao,
  GeradorConvitesCadastro,
} from './AdminConvitesMensagens';

export default function PainelAdmin() {
  const { user, userData, logout } = useAuth();
  const [abaAtiva, setAbaAtiva] = useState('cursos');
  const [cursoInicialId, setCursoInicialId] = useState('');
  const [carregando, setCarregando] = useState(true);

  const [usuarios, setUsuarios] = useState([]);
  const [cursos, setCursos] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [matriculas, setMatriculas] = useState([]);
  const [financeiro, setFinanceiro] = useState([]);
  const [solicitacoesBolsa, setSolicitacoesBolsa] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [mensagensCoord, setMensagensCoord] = useState([]);
  const [atividadesCalendario, setAtividadesCalendario] = useState([]);

  const [caixaMensagensAberta, setCaixaMensagensAberta] = useState(false);
  const [modalConvitesAberto, setModalConvitesAberto] = useState(false);

  const carregarTudo = async () => {
    setCarregando(true);
    try {
      const resultados = await Promise.allSettled([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'cursos')),
        getDocs(collection(db, 'eventos')),
        getDocs(collection(db, 'matriculas')),
        getDocs(collection(db, 'financeiro')),
        getDocs(collection(db, 'solicitacoes_bolsa')),
        getDocs(collection(db, 'produtos')),
        getDocs(collection(db, 'mensagens')),
        getDocs(collection(db, 'atividades_calendario')),
      ]);

      const extrair = (res) =>
        res.status === 'fulfilled'
          ? res.value.docs.map((d) => ({ id: d.id, ...d.data() }))
          : [];

      setUsuarios(extrair(resultados[0]));
      setCursos(extrair(resultados[1]));
      setEventos(extrair(resultados[2]));
      setMatriculas(extrair(resultados[3]));
      setFinanceiro(extrair(resultados[4]));
      setSolicitacoesBolsa(extrair(resultados[5]));
      setProdutos(extrair(resultados[6]));

      const todasMsgs = extrair(resultados[7]);
      const msgsParaCoord = todasMsgs
        .filter(
          (m) =>
            m.remetenteTipo !== 'coordenacao' &&
            !m.iniciadoPorCoordenacao &&
            (m.destinoTipo === 'coordenacao' ||
              m.destinatarioId === 'coordenacao' ||
              !m.destinatarioId)
        )
        .sort((a, b) => (b.dataEnvio || '').localeCompare(a.dataEnvio || ''));
      setMensagensCoord(msgsParaCoord);

      setAtividadesCalendario(extrair(resultados[8]));
    } catch (err) {
      console.error('Erro ao carregar painel administrativo:', err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    carregarTudo();
  }, []);

  const temAcessoFinanceiro = useMemo(() => {
    if (userData?.role === 'admin' || userData?.acessoFinanceiro === true) {
      return true;
    }
    const meuPerfil = usuarios.find((u) => u.id === user?.uid) || userData || {};
    return meuPerfil.acessoFinanceiro === true;
  }, [usuarios, user?.uid, userData]);

  const pixPendentesConferencia = useMemo(
    () =>
      (financeiro || []).filter(
        (item) => item.tipo === 'receita' && item.status === 'aguardando_conferencia'
      ).length,
    [financeiro]
  );

  const solicitacoesPendentesCount = useMemo(
    () =>
      (solicitacoesBolsa || []).filter((s) => s.status === 'pendente').length,
    [solicitacoesBolsa]
  );

  const handleAbrirCursoDoCalendario = (cursoId) => {
    setCursoInicialId(cursoId);
    setAbaAtiva('cursos');
  };

  const msgsNaoLidasCoord = mensagensCoord.filter(
    (m) => !m.lida && !m.resposta
  ).length;

  const metricas = useMemo(() => {
    const alunosAtivos = usuarios.filter((u) => {
      if (u.status === 'inativo') return false;
      const papeis = Array.isArray(u.roles) ? u.roles : [u.role];
      return papeis.includes('aluno') || papeis.includes('bolsista');
    }).length;

    const turmasAtivas = cursos.filter((c) => c.ativo !== false).length;
    const eventosAtivos = eventos.filter((e) => e.ativo !== false).length;

    const receitasPagas = financeiro
      .filter((f) => f.tipo === 'receita' && f.status === 'pago')
      .reduce((acc, f) => acc + Number(f.valor || 0), 0);

    return {
      alunosAtivos,
      turmasAtivas,
      eventosAtivos,
      receitasPagas,
    };
  }, [usuarios, cursos, eventos, financeiro]);

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 pb-14">
      {/* Cabeçalho Superior */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo-studio.png"
              alt="No Compasso"
              className="h-10 w-10 object-contain"
            />
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-widest text-[#D81B60]">
                Coordenação & Administração • No Compasso
              </span>
              <h1 className="text-base sm:text-lg font-bold uppercase font-condensed text-[#4A041C]">
                Painel de Gestão do Studio
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setModalConvitesAberto((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold uppercase transition"
              title="Gerar links de convite para cadastro"
            >
              <UserPlus size={15} className="text-[#D81B60]" />
              <span className="hidden md:inline">Convites</span>
            </button>

            <button
              type="button"
              onClick={() => setCaixaMensagensAberta((prev) => !prev)}
              className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold uppercase transition shadow-xs ${
                caixaMensagensAberta
                  ? 'bg-[#D81B60] text-white'
                  : 'bg-[#4A041C] text-white hover:bg-[#D81B60]'
              }`}
            >
              <MessageSquare size={15} />
              <span>Mensagens</span>
              {msgsNaoLidasCoord > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-[10px] font-extrabold">
                  {msgsNaoLidasCoord}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-300 text-xs font-bold uppercase text-zinc-700 hover:bg-zinc-100"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Central de Chats Individuais & Avisos Gerais (Expansível no topo) */}
        {!carregando && caixaMensagensAberta && (
          <div className="space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCaixaMensagensAberta(false)}
                className="text-xs font-bold uppercase text-zinc-500 hover:text-zinc-800 px-3 py-1 rounded-lg bg-white border border-zinc-200"
              >
                Fechar Central de Chats & Avisos ✕
              </button>
            </div>
            <CentralMensagensCoordenacao usuariosProp={usuarios} />
          </div>
        )}

        {/* Gerador de Convites Rápidos (Expansível no topo) */}
        {!carregando && modalConvitesAberto && (
          <div className="space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setModalConvitesAberto(false)}
                className="text-xs font-bold uppercase text-zinc-500 hover:text-zinc-800 px-3 py-1 rounded-lg bg-white border border-zinc-200"
              >
                Fechar Links de Convite ✕
              </button>
            </div>
            <GeradorConvitesCadastro />
          </div>
        )}

        {carregando ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">
            Carregando dados da coordenação...
          </div>
        ) : (
          <>
            {/* Resumo Executivo */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-zinc-400">
                    Alunos & Bolsistas
                  </span>
                  <strong className="block text-2xl font-bold font-condensed text-[#4A041C]">
                    {metricas.alunosAtivos}
                  </strong>
                </div>
                <Users size={24} className="text-[#D81B60] opacity-80" />
              </div>

              <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-zinc-400">
                    Turmas & Cursos
                  </span>
                  <strong className="block text-2xl font-bold font-condensed text-[#4A041C]">
                    {metricas.turmasAtivas}
                  </strong>
                </div>
                <BookOpen size={24} className="text-[#D81B60] opacity-80" />
              </div>

              <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-zinc-400">
                    Eventos & Espetáculos
                  </span>
                  <strong className="block text-2xl font-bold font-condensed text-[#4A041C]">
                    {metricas.eventosAtivos}
                  </strong>
                </div>
                <Sparkles size={24} className="text-[#D81B60] opacity-80" />
              </div>

              <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-zinc-400">
                    PIX Aguardando Conf.
                  </span>
                  <strong className="block text-2xl font-bold font-condensed text-amber-600">
                    {pixPendentesConferencia}
                  </strong>
                </div>
                <Clock size={24} className="text-amber-500 opacity-80" />
              </div>
            </div>

            {/* Navegação Principal por Abas */}
            <div className="bg-white p-2 rounded-2xl border border-zinc-200 shadow-xs flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAbaAtiva('cursos')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                  abaAtiva === 'cursos'
                    ? 'bg-[#4A041C] text-white shadow'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <BookOpen size={15} /> Turmas & Cursos
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('usuarios')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                  abaAtiva === 'usuarios'
                    ? 'bg-[#4A041C] text-white shadow'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Users size={15} /> Usuários
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('eventos')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                  abaAtiva === 'eventos'
                    ? 'bg-[#D81B60] text-white shadow'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Sparkles size={15} /> Eventos & Ingressos
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('calendario')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                  abaAtiva === 'calendario'
                    ? 'bg-[#4A041C] text-white shadow'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Calendar size={15} /> Calendário & Salas
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('bolsistas')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                  abaAtiva === 'bolsistas'
                    ? 'bg-[#4A041C] text-white shadow'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Award size={15} /> Bolsistas
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('solicitacoes_bolsa')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                  abaAtiva === 'solicitacoes_bolsa'
                    ? 'bg-[#4A041C] text-white shadow'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <FileText size={15} />
                Editais / Bolsas
                {solicitacoesPendentesCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-[10px] font-extrabold">
                    {solicitacoesPendentesCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('produtos')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                  abaAtiva === 'produtos'
                    ? 'bg-[#4A041C] text-white shadow'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <ShoppingBag size={15} /> Produtos
              </button>

              {temAcessoFinanceiro && (
                <button
                  type="button"
                  onClick={() => setAbaAtiva('financeiro')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                    abaAtiva === 'financeiro'
                      ? 'bg-emerald-700 text-white shadow'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  }`}
                >
                  <DollarSign size={15} />
                  Financeiro
                  {pixPendentesConferencia > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-[10px] font-extrabold">
                      {pixPendentesConferencia}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setAbaAtiva('relatorios')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase transition ${
                  abaAtiva === 'relatorios'
                    ? 'bg-[#4A041C] text-white shadow'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <BarChart3 size={15} /> Relatórios
              </button>
            </div>

            {/* Conteúdo da Aba Selecionada */}
            <div>
              {abaAtiva === 'cursos' && (
                <AdminCursos
                  cursos={cursos}
                  usuarios={usuarios}
                  matriculas={matriculas}
                  cursoInicialId={cursoInicialId}
                  onLimparCursoInicial={() => setCursoInicialId('')}
                  onAtualizar={carregarTudo}
                />
              )}

              {abaAtiva === 'usuarios' && (
                <AdminUsuarios
                  usuarios={usuarios}
                  cursos={cursos}
                  matriculas={matriculas}
                  onAtualizar={carregarTudo}
                />
              )}

              {abaAtiva === 'eventos' && (
                <AdminEventos
                  eventos={eventos}
                  usuarios={usuarios}
                  financeiro={financeiro}
                  onAtualizar={carregarTudo}
                />
              )}

              {abaAtiva === 'calendario' && (
                <AdminCalendario
                  cursos={cursos}
                  eventos={eventos}
                  atividadesCalendario={atividadesCalendario}
                  onAbrirCurso={handleAbrirCursoDoCalendario}
                  onAtualizar={carregarTudo}
                />
              )}

              {abaAtiva === 'bolsistas' && (
                <AdminBolsistas
                  usuarios={usuarios}
                  cursos={cursos}
                  matriculas={matriculas}
                  onAtualizar={carregarTudo}
                />
              )}

              {abaAtiva === 'solicitacoes_bolsa' && (
                <AdminSolicitacoesBolsa
                  solicitacoes={solicitacoesBolsa}
                  usuarios={usuarios}
                  cursos={cursos}
                  onAtualizar={carregarTudo}
                />
              )}

              {abaAtiva === 'produtos' && (
                <AdminProdutos
                  produtos={produtos}
                  onAtualizar={carregarTudo}
                />
              )}

              {abaAtiva === 'financeiro' && temAcessoFinanceiro && (
                <AdminFinanceiro
                  financeiro={financeiro}
                  usuarios={usuarios}
                  cursos={cursos}
                  eventos={eventos}
                  matriculas={matriculas}
                  onAtualizar={carregarTudo}
                />
              )}

              {abaAtiva === 'relatorios' && (
                <AdminRelatorios
                  usuarios={usuarios}
                  cursos={cursos}
                  eventos={eventos}
                  matriculas={matriculas}
                  financeiro={financeiro}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
