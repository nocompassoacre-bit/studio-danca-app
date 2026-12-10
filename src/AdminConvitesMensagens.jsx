import { useState, useEffect } from 'react';
import {
  collection,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
} from 'firebase/firestore';
import {
  Link2,
  Copy,
  Check,
  Trash2,
  MessageSquare,
  Send,
  UserPlus,
  ShieldCheck,
  Clock,
  ExternalLink,
  Mail,
  Megaphone,
  Search,
  Users,
  User,
  Plus,
} from 'lucide-react';
import { db } from './firebase';
import { useAuth } from './AuthContext';

// Função auxiliar para disparar notificação Push na barra do celular
async function dispararNotificacaoCelular({ titulo, corpo, url = '/', userIdDestino = null, publicoAlvo = 'todos' }) {
  try {
    await fetch('/api/enviar-push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titulo, corpo, url, userIdDestino, publicoAlvo }),
    });
  } catch (err) {
    console.error('Falha silenciosa ao disparar push:', err);
  }
}

export function GeradorConvitesCadastro() {
  const { user, userData } = useAuth();
  const [convites, setConvites] = useState([]);
  const [roleDestino, setRoleDestino] = useState('prof');
  const [descricaoConvite, setDescricaoConvite] = useState('');
  const [gerando, setGerando] = useState(false);
  const [copiadoId, setCopiadoId] = useState('');

  const carregarConvites = async () => {
    try {
      const snap = await getDocs(collection(db, 'convites_cadastro'));
      const lista = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
      setConvites(lista);
    } catch (err) {
      console.error('Erro ao carregar convites:', err);
    }
  };

  useEffect(() => {
    carregarConvites();
  }, []);

  const handleGerarConvite = async (e) => {
    e.preventDefault();
    setGerando(true);
    try {
      const token = `${roleDestino.toUpperCase()}-${Date.now()
        .toString(36)
        .toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

      await setDoc(doc(db, 'convites_cadastro', token), {
        token,
        modalidade: roleDestino,
        roleDestino,
        descricao: descricaoConvite.trim() || `Convite ${roleDestino}`,
        nomeSugerido: descricaoConvite.trim() || '',
        usado: false,
        ativo: true,
        status: 'ativo',
        criadoPor: userData?.nome || user?.email || 'Coordenação',
        criadoEm: new Date().toISOString(),
      });

      setDescricaoConvite('');
      await carregarConvites();
    } catch (err) {
      alert('Erro ao gerar convite: ' + err.message);
    } finally {
      setGerando(false);
    }
  };

  const handleExcluirConvite = async (id) => {
    if (!window.confirm('Deseja revogar e excluir este link de convite?')) return;
    try {
      await deleteDoc(doc(db, 'convites_cadastro', id));
      setConvites((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      alert('Erro ao excluir convite: ' + err.message);
    }
  };

  const copiarLink = (convite) => {
    const url = `${window.location.origin}/convite/${convite.token}`;
    navigator.clipboard.writeText(url);
    setCopiadoId(convite.id);
    setTimeout(() => setCopiadoId(''), 2500);
  };

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#D81B60]">
            Acesso Exclusivo
          </span>
          <h3 className="text-lg font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-2">
            <UserPlus size={18} className="text-[#D81B60]" />
            Gerador de Links de Convite para Cadastro
          </h3>
        </div>
      </div>

      <form
        onSubmit={handleGerarConvite}
        className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-zinc-50 border border-zinc-200"
      >
        <div className="md:col-span-4">
          <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
            Perfil do Convidado
          </label>
          <select
            value={roleDestino}
            onChange={(e) => setRoleDestino(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs font-bold text-zinc-900"
          >
            <option value="prof">Professor(a)</option>
            <option value="bolsista">Bolsista</option>
            <option value="aluno">Aluno(a)</option>
            <option value="admin">Coordenação / Admin</option>
          </select>
        </div>

        <div className="md:col-span-5">
          <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
            Identificação / Observação (Opcional)
          </label>
          <input
            type="text"
            placeholder="Ex: Prof. Zouk - Turma Noturna"
            value={descricaoConvite}
            onChange={(e) => setDescricaoConvite(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs"
          />
        </div>

        <div className="md:col-span-3 flex items-end">
          <button
            type="submit"
            disabled={gerando}
            className="w-full rounded-xl bg-[#4A041C] hover:bg-[#D81B60] py-2.5 px-4 text-xs font-bold uppercase text-white transition"
          >
            {gerando ? 'Gerando...' : '+ Gerar Link'}
          </button>
        </div>
      </form>

      {convites.length === 0 ? (
        <p className="text-xs text-zinc-400 text-center py-4">
          Nenhum link de convite gerado ainda.
        </p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {convites.map((c) => (
            <div
              key={c.id}
              className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#4A041C] text-white text-[10px] font-bold uppercase">
                    {c.roleDestino}
                  </span>
                  <strong className="text-zinc-900">{c.descricao}</strong>
                  {c.usado ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      Utilizado
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                      Disponível
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-zinc-500 block mt-0.5">
                  {window.location.origin}/convite/{c.token}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copiarLink(c)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-zinc-300 hover:bg-zinc-100 text-xs font-bold text-zinc-800"
                >
                  {copiadoId === c.id ? (
                    <>
                      <Check size={13} className="text-emerald-600" /> Copiado
                    </>
                  ) : (
                    <>
                      <Copy size={13} /> Copiar Link
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleExcluirConvite(c.id)}
                  className="p-1.5 text-zinc-400 hover:text-red-600 rounded-lg"
                  title="Excluir convite"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CentralMensagensCoordenacao({ usuariosProp = [] }) {
  const { user, userData } = useAuth();
  const [abaCentral, setAbaCentral] = useState('chats'); // 'chats' | 'avisos'
  const [mensagens, setMensagens] = useState([]);
  const [usuarios, setUsuarios] = useState(usuariosProp);
  const [avisos, setAvisos] = useState([]);
  const [carregando, setCarregando] = useState(true);

  // Estados do Chat Individualizado
  const [filtroPerfilChat, setFiltroPerfilChat] = useState('todos'); // 'todos' | 'prof' | 'aluno' | 'bolsista'
  const [buscaContatoChat, setBuscaContatoChat] = useState('');
  const [contatoSelecionadoId, setContatoSelecionadoId] = useState('');
  const [textoNovaMensagemChat, setTextoNovaMensagemChat] = useState('');
  const [enviandoChat, setEnviandoChat] = useState(false);

  // Estados de Avisos Gerais
  const [tituloAviso, setTituloAviso] = useState('');
  const [publicoAviso, setPublicoAviso] = useState('todos'); // 'todos' | 'aluno' | 'bolsista' | 'prof'
  const [mensagemAviso, setMensagemAviso] = useState('');
  const [publicandoAviso, setPublicandoAviso] = useState(false);

  const carregarDadosCentral = async () => {
    setCarregando(true);
    try {
      const promessas = [
        getDocs(collection(db, 'mensagens')),
        getDocs(collection(db, 'avisos_gerais')).catch(() => ({ docs: [] })),
      ];
      if (!usuariosProp || usuariosProp.length === 0) {
        promessas.push(getDocs(collection(db, 'users')));
      }

      const resultados = await Promise.all(promessas);
      const listaMsgs = resultados[0].docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.dataEnvio || '').localeCompare(b.dataEnvio || ''));
      setMensagens(listaMsgs);

      const listaAvisos = resultados[1].docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
      setAvisos(listaAvisos);

      if (resultados[2]) {
        setUsuarios(resultados[2].docs.map((d) => ({ id: d.id, ...d.data() })));
      } else {
        setUsuarios(usuariosProp);
      }
    } catch (err) {
      console.error('Erro ao carregar central de mensagens:', err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (usuariosProp && usuariosProp.length > 0) {
      setUsuarios(usuariosProp);
    }
  }, [usuariosProp]);

  useEffect(() => {
    carregarDadosCentral();
  }, []);

  // Lista de contatos (Professores, Alunos e Bolsistas) com indicadores de chat separado
  const contatosOrdenados = usuarios
    .filter((u) => {
      if (u.status === 'inativo') return false;
      const papeis =
        Array.isArray(u.roles) && u.roles.length > 0 ? u.roles : [u.role || 'aluno'];

      const temPapelNaoAdmin = papeis.some((r) => ['prof', 'aluno', 'bolsista'].includes(r));
      if (!temPapelNaoAdmin) return false;

      if (filtroPerfilChat !== 'todos' && !papeis.includes(filtroPerfilChat)) {
        return false;
      }

      const termo = buscaContatoChat.trim().toLowerCase();
      if (termo) {
        const matchNome = (u.nome || '').toLowerCase().includes(termo);
        const matchEmail = (u.email || '').toLowerCase().includes(termo);
        if (!matchNome && !matchEmail) return false;
      }
      return true;
    })
    .map((u) => {
      const msgsDoContato = mensagens.filter(
        (m) =>
          m.chatUserId === u.id ||
          m.remetenteId === u.id ||
          m.destinatarioId === u.id
      );
      const naoLidas = msgsDoContato.filter(
        (m) =>
          m.remetenteId === u.id &&
          m.remetenteTipo !== 'coordenacao' &&
          !m.lida &&
          !m.resposta
      ).length;
      const ultimaMsg = msgsDoContato[msgsDoContato.length - 1] || null;
      return {
        ...u,
        msgsDoContato,
        naoLidas,
        ultimaData: ultimaMsg?.dataEnvio || '',
        ultimaPrevia: ultimaMsg?.texto || '',
      };
    })
    .sort((a, b) => {
      if (b.naoLidas !== a.naoLidas) return b.naoLidas - a.naoLidas;
      if (b.ultimaData !== a.ultimaData) return b.ultimaData.localeCompare(a.ultimaData);
      return (a.nome || '').localeCompare(b.nome || '');
    });

  const contatoAtivo =
    contatosOrdenados.find((c) => c.id === contatoSelecionadoId) ||
    usuarios.find((u) => u.id === contatoSelecionadoId) ||
    null;

  const obterEtiquetaPerfil = (usuarioObj) => {
    const papeis =
      Array.isArray(usuarioObj?.roles) && usuarioObj.roles.length > 0
        ? usuarioObj.roles
        : [usuarioObj?.role || 'aluno'];

    const badges = [];
    if (papeis.includes('prof')) {
      badges.push({
        label: 'Professor(a)',
        classe: 'bg-pink-100 text-[#D81B60] border-pink-200',
      });
    }
    if (papeis.includes('bolsista')) {
      badges.push({
        label: 'Bolsista',
        classe: 'bg-cyan-100 text-cyan-800 border-cyan-200',
      });
    }
    if (papeis.includes('aluno') || badges.length === 0) {
      badges.push({
        label: 'Aluno(a)',
        classe: 'bg-zinc-200 text-zinc-800 border-zinc-300',
      });
    }
    return badges;
  };

  // Histórico cronológico individualizado do contato selecionado
  const historicoChatAtivo = contatoAtivo
    ? mensagens
        .filter(
          (m) =>
            m.chatUserId === contatoAtivo.id ||
            m.remetenteId === contatoAtivo.id ||
            m.destinatarioId === contatoAtivo.id
        )
        .flatMap((m) => {
          const enviadoPelaCoord =
            m.iniciadoPorCoordenacao ||
            m.remetenteTipo === 'coordenacao' ||
            m.destinatarioId === contatoAtivo.id;

          const itens = [
            {
              id: m.id,
              autor: enviadoPelaCoord ? 'coordenacao' : 'usuario',
              autorNome: enviadoPelaCoord
                ? m.remetenteNome || 'Coordenação Geral'
                : m.remetenteNome || contatoAtivo.nome,
              texto: m.texto,
              data: m.dataEnvio,
              referencia: m.cursoTitulo || '',
            },
          ];

          if (m.resposta) {
            itens.push({
              id: `${m.id}_resp`,
              autor: 'coordenacao',
              autorNome: m.respondidoPor || 'Coordenação Geral',
              texto: m.resposta,
              data: m.dataResposta || m.dataEnvio,
              referencia: '',
            });
          }

          return itens;
        })
        .sort((a, b) => (a.data || '').localeCompare(b.data || ''))
    : [];

  const handleSelecionarChat = async (contato) => {
    setContatoSelecionadoId(contato.id);
    const pendentes = mensagens.filter(
      (m) => m.remetenteId === contato.id && !m.lida
    );
    for (const p of pendentes) {
      updateDoc(doc(db, 'mensagens', p.id), { lida: true }).catch(() => {});
    }
    if (pendentes.length > 0) {
      setMensagens((prev) =>
        prev.map((m) => (m.remetenteId === contato.id ? { ...m, lida: true } : m))
      );
    }
  };

  const handleEnviarMensagemChat = async (e) => {
    e.preventDefault();
    const texto = textoNovaMensagemChat.trim();
    if (!texto || !contatoAtivo) return;

    setEnviandoChat(true);
    try {
      const agoraIso = new Date().toISOString();
      const papeisContato =
        Array.isArray(contatoAtivo.roles) && contatoAtivo.roles.length > 0
          ? contatoAtivo.roles
          : [contatoAtivo.role || 'aluno'];

      const rotaDestino = papeisContato.includes('prof')
        ? '/professor'
        : papeisContato.includes('bolsista')
        ? '/bolsista'
        : '/aluno';

      await addDoc(collection(db, 'mensagens'), {
        chatUserId: contatoAtivo.id,
        remetenteId: user?.uid || 'coordenacao',
        remetenteNome: userData?.nome || 'Coordenação Geral',
        remetenteTipo: 'coordenacao',
        iniciadoPorCoordenacao: true,
        destinoTipo: papeisContato.includes('prof')
          ? 'professor'
          : papeisContato.includes('bolsista')
          ? 'bolsista'
          : 'aluno',
        destinatarioId: contatoAtivo.id,
        destinatarioNome: contatoAtivo.nome,
        cursoId: '',
        cursoTitulo: 'Mensagem Direta da Coordenação',
        assunto: 'Comunicado Individual',
        texto,
        lida: false,
        resposta: '',
        dataEnvio: agoraIso,
      });

      // Dispara notificação push na barra do celular do destinatário
      await dispararNotificacaoCelular({
        titulo: 'Mensagem da Coordenação • No Compasso',
        corpo: texto,
        url: rotaDestino,
        userIdDestino: contatoAtivo.id,
      });

      setTextoNovaMensagemChat('');
      await carregarDadosCentral();
    } catch (err) {
      alert('Erro ao enviar mensagem: ' + err.message);
    } finally {
      setEnviandoChat(false);
    }
  };

  const handlePublicarAvisoGeral = async (e) => {
    e.preventDefault();
    if (!tituloAviso.trim() || !mensagemAviso.trim()) return;

    setPublicandoAviso(true);
    try {
      const tituloLimpo = tituloAviso.trim();
      const mensagemLimpa = mensagemAviso.trim();

      await addDoc(collection(db, 'avisos_gerais'), {
        titulo: tituloLimpo,
        mensagem: mensagemLimpa,
        publicoAlvo: publicoAviso,
        autorNome: userData?.nome || 'Coordenação Geral',
        ativo: true,
        criadoEm: new Date().toISOString(),
      });

      // Dispara notificação push na barra do celular do público-alvo selecionado
      await dispararNotificacaoCelular({
        titulo: `📢 ${tituloLimpo}`,
        corpo: mensagemLimpa,
        url: '/',
        publicoAlvo: publicoAviso,
      });

      setTituloAviso('');
      setMensagemAviso('');
      setPublicoAviso('todos');
      await carregarDadosCentral();
      alert('✅ Aviso geral publicado e enviado para os celulares!');
    } catch (err) {
      alert('Erro ao publicar aviso geral: ' + err.message);
    } finally {
      setPublicandoAviso(false);
    }
  };

  const handleExcluirAviso = async (idAviso) => {
    if (!window.confirm('Deseja remover este aviso geral do mural?')) return;
    try {
      await deleteDoc(doc(db, 'avisos_gerais', idAviso));
      setAvisos((prev) => prev.filter((a) => a.id !== idAviso));
    } catch (err) {
      alert('Erro ao excluir aviso: ' + err.message);
    }
  };

  const totalNaoLidasGeral = mensagens.filter(
    (m) =>
      m.remetenteTipo !== 'coordenacao' &&
      !m.iniciadoPorCoordenacao &&
      !m.lida &&
      !m.resposta
  ).length;

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
      {/* Cabeçalho da Central */}
      <div className="p-5 bg-gradient-to-r from-[#4A041C] to-[#D81B60] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-pink-200 block">
            Comunicação Direta no App • Coordenação
          </span>
          <h3 className="text-xl font-bold uppercase font-condensed flex items-center gap-2">
            <MessageSquare size={20} /> Chats Individuais & Avisos Gerais
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAbaCentral('chats')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold uppercase transition ${
              abaCentral === 'chats'
                ? 'bg-white text-[#4A041C] shadow'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <Users size={14} />
            Chats Individuais
            {totalNaoLidasGeral > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#D81B60] text-white text-[10px]">
                {totalNaoLidasGeral}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAbaCentral('avisos')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold uppercase transition ${
              abaCentral === 'avisos'
                ? 'bg-white text-[#4A041C] shadow'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <Megaphone size={14} />
            Avisos Gerais ({avisos.length})
          </button>
        </div>
      </div>

      {carregando ? (
        <p className="text-xs text-zinc-500 py-10 text-center">
          Carregando conversas e avisos...
        </p>
      ) : abaCentral === 'chats' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[520px]">
          {/* Coluna Esquerda: Lista de Contatos (Chats Separados) */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-zinc-200 bg-zinc-50/70 flex flex-col">
            <div className="p-3.5 border-b border-zinc-200 space-y-2.5 bg-white">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Buscar professor, aluno ou bolsista..."
                  value={buscaContatoChat}
                  onChange={(e) => setBuscaContatoChat(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 pl-8 pr-3 py-1.5 text-xs text-zinc-900"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {[
                  { id: 'todos', label: 'Todos' },
                  { id: 'prof', label: 'Profs' },
                  { id: 'bolsista', label: 'Bolsistas' },
                  { id: 'aluno', label: 'Alunos' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFiltroPerfilChat(tab.id)}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold uppercase border transition ${
                      filtroPerfilChat === tab.id
                        ? 'bg-[#4A041C] text-white border-[#4A041C]'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto max-h-[440px] divide-y divide-zinc-200/70">
              {contatosOrdenados.length === 0 ? (
                <p className="text-xs text-zinc-400 p-6 text-center">
                  Nenhuma pessoa encontrada neste filtro.
                </p>
              ) : (
                contatosOrdenados.map((c) => {
                  const selecionado = contatoAtivo?.id === c.id;
                  const badgesPerfil = obterEtiquetaPerfil(c);

                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelecionarChat(c)}
                      className={`w-full text-left p-3.5 transition flex items-start justify-between gap-2 ${
                        selecionado
                          ? 'bg-pink-100/80 border-l-4 border-l-[#D81B60]'
                          : 'hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <strong className="text-xs font-bold text-zinc-900 truncate">
                            {c.nome}
                          </strong>
                          {badgesPerfil.map((b) => (
                            <span
                              key={b.label}
                              className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${b.classe}`}
                            >
                              {b.label}
                            </span>
                          ))}
                        </div>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                          {c.ultimaPrevia || 'Clique para iniciar conversa individual...'}
                        </p>
                      </div>

                      {c.naoLidas > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#D81B60] text-white text-[10px] font-extrabold shrink-0">
                          {c.naoLidas}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Coluna Direita: Conversa Individualizada */}
          <div className="lg:col-span-8 flex flex-col bg-white">
            {!contatoAtivo ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2 text-zinc-400">
                <MessageSquare size={36} className="text-zinc-300" />
                <p className="text-sm font-bold text-zinc-600">
                  Selecione um Professor, Aluno ou Bolsista à esquerda
                </p>
                <p className="text-xs max-w-sm">
                  Cada pessoa possui um chat individual separado para você enviar mensagens diretas ou responder dúvidas.
                </p>
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#4A041C] text-white flex items-center justify-center font-bold text-xs">
                      {(contatoAtivo.nome || 'U').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-bold text-zinc-900">
                          {contatoAtivo.nome}
                        </h4>
                        {obterEtiquetaPerfil(contatoAtivo).map((b) => (
                          <span
                            key={b.label}
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${b.classe}`}
                          >
                            {b.label}
                          </span>
                        ))}
                      </div>
                      <span className="text-[11px] text-zinc-500">
                        {contatoAtivo.email}
                        {contatoAtivo.telefone ? ` • ${contatoAtivo.telefone}` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[360px] bg-[#F9F9FB]">
                  {historicoChatAtivo.length === 0 ? (
                    <div className="text-center py-12 text-xs text-zinc-400">
                      Nenhuma mensagem trocada com <strong>{contatoAtivo.nome}</strong> ainda. Envie a primeira mensagem abaixo!
                    </div>
                  ) : (
                    historicoChatAtivo.map((item) => {
                      const isCoord = item.autor === 'coordenacao';
                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col max-w-[82%] ${
                            isCoord ? 'ml-auto items-end' : 'mr-auto items-start'
                          }`}
                        >
                          <span className="text-[10px] font-semibold text-zinc-400 mb-0.5 px-1">
                            {item.autorNome} •{' '}
                            {item.data
                              ? new Date(item.data).toLocaleString('pt-BR', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                          <div
                            className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-xs whitespace-pre-line ${
                              isCoord
                                ? 'bg-[#4A041C] text-white rounded-br-sm'
                                : 'bg-white border border-zinc-200 text-zinc-800 rounded-bl-sm'
                            }`}
                          >
                            {item.texto}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handleEnviarMensagemChat}
                  className="p-3.5 border-t border-zinc-200 bg-white flex items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder={`Escreva uma mensagem individual para ${contatoAtivo.nome}...`}
                    value={textoNovaMensagemChat}
                    onChange={(e) => setTextoNovaMensagemChat(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-300 px-3.5 py-2.5 text-xs text-zinc-900 focus:border-[#D81B60] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={enviandoChat || !textoNovaMensagemChat.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] disabled:opacity-50 px-4 py-2.5 text-xs font-bold uppercase text-white transition shadow-xs"
                  >
                    <Send size={14} />
                    {enviandoChat ? 'Enviando...' : 'Enviar'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Aba de Avisos Gerais */
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handlePublicarAvisoGeral}
            className="lg:col-span-5 p-5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-3 h-fit"
          >
            <h4 className="text-base font-bold uppercase font-condensed text-[#4A041C] flex items-center gap-1.5">
              <Plus size={16} className="text-[#D81B60]" /> Novo Aviso Geral no Mural
            </h4>

            <div>
              <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                Público-Alvo *
              </label>
              <select
                value={publicoAviso}
                onChange={(e) => setPublicoAviso(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs font-bold text-zinc-900"
              >
                <option value="todos">Todos (Alunos, Bolsistas, Professores e Visitantes)</option>
                <option value="aluno">Somente Alunos(as)</option>
                <option value="bolsista">Somente Bolsistas</option>
                <option value="prof">Somente Professores(as)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                Título do Aviso *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Novo Curso de Forró / Seleção de Bolsistas"
                value={tituloAviso}
                onChange={(e) => setTituloAviso(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-zinc-600 mb-1">
                Conteúdo do Comunicado *
              </label>
              <textarea
                rows="4"
                required
                placeholder="Digite o comunicado que aparecerá no mural e na barra de notificações do celular..."
                value={mensagemAviso}
                onChange={(e) => setMensagemAviso(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white p-2.5 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={publicandoAviso}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4A041C] hover:bg-[#D81B60] py-2.5 text-xs font-bold uppercase text-white transition"
            >
              <Megaphone size={14} />
              {publicandoAviso ? 'Publicando...' : 'Publicar Aviso & Notificar Celulares'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h4 className="text-base font-bold uppercase font-condensed text-zinc-900">
              Avisos Publicados ({avisos.length})
            </h4>

            {avisos.length === 0 ? (
              <p className="text-xs text-zinc-400 py-8 text-center">
                Nenhum aviso geral publicado ainda.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[440px] overflow-y-auto">
                {avisos.map((av) => (
                  <div
                    key={av.id}
                    className="p-4 rounded-xl border border-zinc-200 bg-zinc-50 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#4A041C] text-white text-[10px] font-bold uppercase">
                          {av.publicoAlvo === 'prof'
                            ? 'Professores'
                            : av.publicoAlvo === 'bolsista'
                            ? 'Bolsistas'
                            : av.publicoAlvo === 'aluno'
                            ? 'Alunos'
                            : 'Geral (Todos)'}
                        </span>
                        <strong className="text-sm text-zinc-900">{av.titulo}</strong>
                        <span className="text-[10px] text-zinc-400">
                          {av.criadoEm ? new Date(av.criadoEm).toLocaleDateString('pt-BR') : ''}
                        </span>
                      </div>
                      <p className="text-zinc-700 whitespace-pre-line">{av.mensagem}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleExcluirAviso(av.id)}
                      className="p-1.5 text-zinc-400 hover:text-red-600 rounded-lg"
                      title="Excluir aviso"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export const GeradorLinkCadastroUnico = GeradorConvitesCadastro;
