import { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import {
  LogOut,
  DollarSign,
  Users,
  BookOpen,
  Calendar,
  CalendarDays,
  Award,
  MessageSquare,
  Send,
  FileCheck2,
  ShoppingBag,
} from 'lucide-react';
import { db } from './firebase';
import { useAuth } from './AuthContext';
import AdminFinanceiro from './AdminFinanceiro';
import AdminGestao from './AdminGestao';
import AdminSolicitacoesBolsa from './AdminSolicitacoesBolsa';
import AdminCalendario from './AdminCalendario';
import AdminProdutos from './AdminProdutos';

export default function PainelAdmin() {
  const { user, userData, logout } = useAuth();
  const [abaAtiva, setAbaAtiva] = useState('usuarios');
  const [cursoInicialId, setCursoInicialId] = useState(null);

  const [financeiro, setFinanceiro] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [cursos, setCursos] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [matriculas, setMatriculas] = useState([]);
  const [mensagensCoord, setMensagensCoord] = useState([]);
  const [avaliacoesBolsistas, setAvaliacoesBolsistas] = useState([]);
  const [presencasBolsistas, setPresencasBolsistas] = useState([]);
  const [atividadesCalendario, setAtividadesCalendario] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const [caixaMensagensAberta, setCaixaMensagensAberta] = useState(false);
  const [respostaCoord, setRespostaCoord] = useState({});

  const carregarTudo = async () => {
    setCarregando(true);
    try {
      const resultados = await Promise.allSettled([
        getDocs(collection(db, 'financeiro')),
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'cursos')),
        getDocs(collection(db, 'eventos')),
        getDocs(collection(db, 'avaliacoes_bolsistas')),
        getDocs(collection(db, 'presencas_bolsistas')),
        getDocs(collection(db, 'matriculas')),
        getDocs(collection(db, 'mensagens')),
        getDocs(collection(db, 'calendario_atividades')),
        getDocs(collection(db, 'produtos')),
      ]);

      const extrair = (res) =>
        res.status === 'fulfilled'
          ? res.value.docs.map((d) => ({ id: d.id, ...d.data() }))
          : [];

      setFinanceiro(extrair(resultados[0]));
      setUsuarios(extrair(resultados[1]));
      setCursos(extrair(resultados[2]));
      setEventos(extrair(resultados[3]));
      setAvaliacoesBolsistas(extrair(resultados[4]));
      setPresencasBolsistas(extrair(resultados[5]));
      setMatriculas(extrair(resultados[6]));

      const todasMsgs = extrair(resultados[7]);
      const msgsParaCoord = todasMsgs
        .filter(
          (m) =>
            m.destinoTipo === 'coordenacao' ||
            m.destinatarioId === 'coordenacao' ||
            !m.destinatarioId
        )
        .sort((a, b) => (b.dataEnvio || '').localeCompare(a.dataEnvio || ''));
      setMensagensCoord(msgsParaCoord);

      setAtividadesCalendario(extrair(resultados[8]));
      setProdutos(extrair(resultados[9]));
    } catch (err) {
      console.error('Erro ao carregar dados do admin:', err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    carregarTudo();
  }, []);

  const podeVerFinanceiro = useMemo(() => {
    if (usuarios.length === 0) return true;
    const admins = usuarios.filter((u) =>
      Array.isArray(u.roles) ? u.roles.includes('admin') : u.role === 'admin'
    );
    const algumAdminConfigurado = admins.some((a) => a.acessoFinanceiro === true);
    if (!algumAdminConfigurado) return true;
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

  const handleResponderMensagemCoord = async (msgId) => {
    const texto = (respostaCoord[msgId] || '').trim();
    if (!texto) return;
    try {
      await updateDoc(doc(db, 'mensagens', msgId), {
        resposta: texto,
        respondidoPor: userData?.nome || 'Coordenação Geral',
        dataResposta: new Date().toISOString(),
        lida: true,
      });
      setRespostaCoord((prev) => ({ ...prev, [msgId]: '' }));
      carregarTudo();
    } catch (err) {
      alert('Erro ao responder mensagem: ' + err.message);
    }
  };

  const handleAbrirCursoDoCalendario = (cursoId) => {
    setCursoInicialId(cursoId);
    setAbaAtiva('cursos');
  };

  const msgsNaoLidasCoord = mensagensCoord.filter(
    (m) => !m.lida && !m.resposta
  ).length;

  const abas = [
    { id: 'usuarios', label: 'Alunos, Bolsistas & Profs', icon: Users },
    { id: 'cursos', label: 'Cursos & Turmas', icon: BookOpen },
    { id: 'bolsistas_admin', label: 'Bolsistas & Pareceres', icon: Award },
    { id: 'solicitacoes_bolsa', label: 'Solicitações de Bolsa', icon: FileCheck2 },
    { id: 'eventos', label: 'Eventos', icon: Calendar },
    { id: 'produtos', label: 'Loja & Produtos', icon: ShoppingBag },
    { id: 'calendario', label: 'Calendário', icon: CalendarDays },
    ...(podeVerFinanceiro
      ? [
          {
            id: 'financeiro',
            label: 'Financeiro & Lucros',
            icon: DollarSign,
            badgeCount: pixPendentesConferencia,
          },
        ]
      : []),
  ];

  const abaEfetiva =
    abaAtiva === 'financeiro' && !podeVerFinanceiro ? 'usuarios' : abaAtiva;

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900">
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-30">
        <div className="h-1.5 bg-gradient-to-r from-[#4A041C] via-[#D81B60] to-[#4A041C]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo-studio.png"
              alt="No Compasso"
              className="h-11 object-contain"
            />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#D81B60] block">
                Coordenação Geral
              </span>
              <h1 className="text-lg font-bold uppercase font-condensed text-[#4A041C] leading-none">
                No Compasso Studio de Dança
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCaixaMensagensAberta((prev) => !prev)}
              className="relative inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-zinc-50 hover:bg-pink-50 px-3 py-2 text-xs font-bold uppercase text-[#4A041C] transition"
            >
              <MessageSquare size={15} className="text-[#D81B60]" />
              <span className="hidden sm:inline">Mensagens</span>
              {msgsNaoLidasCoord > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#D81B60] text-white text-[10px] font-extrabold">
                  {msgsNaoLidasCoord}
                </span>
              )}
            </button>

            <span className="hidden md:inline text-xs font-semibold text-zinc-600">
              Olá, <strong>{userData?.nome}</strong>
            </span>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-zinc-50 hover:bg-red-50 hover:text-red-700 hover:border-red-200 px-3 py-2 text-xs font-bold uppercase transition"
            >
              <LogOut size={15} />
              Sair
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-2 overflow-x-auto pb-3 pt-1">
          {abas.map((tab) => {
            const Icone = tab.icon;
            const ativa = abaEfetiva === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setAbaAtiva(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition ${
                  ativa
                    ? 'bg-[#4A041C] text-white shadow-sm'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                <Icone size={15} />
                {tab.label}
                {tab.badgeCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      ativa
                        ? 'bg-amber-300 text-zinc-950'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {tab.badgeCount} PIX
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!carregando && caixaMensagensAberta && (
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-2">
                <MessageSquare size={18} className="text-[#D81B60]" />
                Mensagens dos Alunos para a Coordenação ({mensagensCoord.length})
              </h3>
              <button
                type="button"
                onClick={() => setCaixaMensagensAberta(false)}
                className="text-xs font-bold uppercase text-zinc-400 hover:text-zinc-700"
              >
                Fechar
              </button>
            </div>

            {mensagensCoord.length === 0 ? (
              <p className="text-xs text-zinc-400 py-4">
                Nenhuma mensagem enviada pelos alunos para a coordenação até o
                momento.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                {mensagensCoord.map((msg) => (
                  <div
                    key={msg.id}
                    className="p-4 rounded-xl border border-zinc-200 bg-zinc-50 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-[#4A041C]">
                        {msg.remetenteNome}
                      </strong>
                      <span className="text-[10px] text-zinc-400">
                        {msg.dataEnvio
                          ? new Date(msg.dataEnvio).toLocaleDateString('pt-BR')
                          : ''}
                      </span>
                    </div>
                    <p className="text-zinc-800 bg-white p-2.5 rounded-lg border border-zinc-200">
                      {msg.texto}
                    </p>

                    {msg.resposta ? (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950">
                        <strong>Respondido:</strong> {msg.resposta}
                      </div>
                    ) : (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          placeholder="Escreva a resposta da coordenação..."
                          value={respostaCoord[msg.id] || ''}
                          onChange={(e) =>
                            setRespostaCoord((prev) => ({
                              ...prev,
                              [msg.id]: e.target.value,
                            }))
                          }
                          className="flex-1 rounded-xl border border-zinc-300 px-3 py-1.5 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleResponderMensagemCoord(msg.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#4A041C] px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-[#D81B60]"
                        >
                          <Send size={12} /> Responder
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {carregando ? (
          <div className="text-center py-20 text-zinc-500 font-semibold">
            Carregando dados do Studio...
          </div>
        ) : abaEfetiva === 'financeiro' && podeVerFinanceiro ? (
          <AdminFinanceiro
            financeiro={financeiro}
            cursos={cursos}
            usuarios={usuarios}
            matriculas={matriculas}
            recarregar={carregarTudo}
          />
        ) : abaEfetiva === 'solicitacoes_bolsa' ? (
          <AdminSolicitacoesBolsa recarregarGeral={carregarTudo} />
        ) : abaEfetiva === 'calendario' ? (
          <AdminCalendario
            cursos={cursos}
            eventos={eventos}
            usuarios={usuarios}
            atividadesCalendario={atividadesCalendario}
            recarregar={carregarTudo}
            onAbrirCurso={handleAbrirCursoDoCalendario}
          />
        ) : abaEfetiva === 'produtos' ? (
          <AdminProdutos
            produtos={produtos}
            recarregar={carregarTudo}
            colecaoFirestore="produtos"
          />
        ) : (
          <AdminGestao
            aba={abaEfetiva}
            usuarios={usuarios}
            cursos={cursos}
            eventos={eventos}
            produtos={produtos}
            financeiro={financeiro}
            matriculas={matriculas}
            avaliacoesBolsistas={avaliacoesBolsistas}
            presencasBolsistas={presencasBolsistas}
            cursoInicialId={cursoInicialId}
            limparCursoInicial={() => setCursoInicialId(null)}
            recarregar={carregarTudo}
          />
        )}
      </main>
    </div>
  );
}
