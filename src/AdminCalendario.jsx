import { useMemo, useState, useEffect } from 'react';
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore';
import {
  Calendar as CalendarIcon,
  BookOpen,
  Sparkles,
  Clock,
  Award,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
  ClipboardList,
  FolderOpen,
} from 'lucide-react';
import { db } from './firebase';
import { useAuth } from './AuthContext';

const DIAS_SEMANA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

const MESES = [
  { valor: '01', nome: 'Janeiro' },
  { valor: '02', nome: 'Fevereiro' },
  { valor: '03', nome: 'Março' },
  { valor: '04', nome: 'Abril' },
  { valor: '05', nome: 'Maio' },
  { valor: '06', nome: 'Junho' },
  { valor: '07', nome: 'Julho' },
  { valor: '08', nome: 'Agosto' },
  { valor: '09', nome: 'Setembro' },
  { valor: '10', nome: 'Outubro' },
  { valor: '11', nome: 'Novembro' },
  { valor: '12', nome: 'Dezembro' },
];

const CATEGORIAS_ATIVIDADE = [
  'Ensaio / Treino Extra',
  'Reunião de Equipe / Bolsistas',
  'Aula Experimental / Particular',
  'Locação de Sala',
  'Recesso / Feriado',
  'Outro Compromisso',
];

function normalizarDataIso(valor) {
  if (!valor) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) {
    const [d, m, y] = valor.split('/');
    return `${y}-${m}-${d}`;
  }
  return null;
}

export default function AdminCalendario({
  cursos = [],
  eventos = [],
  usuarios = [],
  atividadesCalendario = [],
  recarregar,
  onAbrirCurso,
}) {
  const { user, userData } = useAuth();
  const hoje = new Date();
  const anoAtualNum = hoje.getFullYear();
  const hojeIso = `${anoAtualNum}-${String(hoje.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(hoje.getDate()).padStart(2, '0')}`;

  const [ano, setAno] = useState(String(anoAtualNum));
  const [mes, setMes] = useState(String(hoje.getMonth() + 1).padStart(2, '0'));
  const [tipoFiltro, setTipoFiltro] = useState('todos');
  const [diaSelecionado, setDiaSelecionado] = useState(hojeIso);

  const [formAberto, setFormAberto] = useState(false);
  const [tituloNovaAtiv, setTituloNovaAtiv] = useState('');
  const [categoriaNovaAtiv, setCategoriaNovaAtiv] = useState(
    CATEGORIAS_ATIVIDADE[0]
  );
  const [horaInicioNovaAtiv, setHoraInicioNovaAtiv] = useState('19:00');
  const [horaFimNovaAtiv, setHoraFimNovaAtiv] = useState('20:30');
  const [localNovaAtiv, setLocalNovaAtiv] = useState(
    'No Compasso Studio de Dança'
  );
  const [obsNovaAtiv, setObsNovaAtiv] = useState('');
  const [salvandoAtiv, setSalvandoAtiv] = useState(false);

  const anoMesAtual = `${ano}-${mes}`;

  const anosDisponiveis = useMemo(() => {
    const setAnos = new Set([
      String(anoAtualNum - 1),
      String(anoAtualNum),
      String(anoAtualNum + 1),
      String(anoAtualNum + 2),
      ano,
    ]);

    const adicionarAnoDeData = (dt) => {
      const iso = normalizarDataIso(dt);
      if (iso) setAnos.add(iso.slice(0, 4));
    };

    cursos.forEach((c) => (c.datasAulas || []).forEach(adicionarAnoDeData));
    eventos.forEach((ev) => {
      adicionarAnoDeData(ev.data);
      (ev.sessoes || []).forEach((s) => adicionarAnoDeData(s?.data));
    });
    usuarios.forEach((u) => adicionarAnoDeData(u.dataFimBolsa));
    atividadesCalendario.forEach((a) => adicionarAnoDeData(a.data));

    return Array.from(setAnos).sort();
  }, [cursos, eventos, usuarios, atividadesCalendario, ano, anoAtualNum]);

  const todosCompromissosFiltradosTipo = useMemo(() => {
    const lista = [];

    for (const c of cursos) {
      const datas = Array.isArray(c.datasAulas) ? c.datasAulas : [];
      for (const dt of datas) {
        const iso = normalizarDataIso(dt);
        if (iso) {
          lista.push({
            id: `curso_${c.id}_${iso}`,
            cursoId: c.id,
            data: iso,
            tipo: 'curso',
            titulo: c.titulo || 'Curso',
            subtitulo: `${c.frente || 'Studio'} • ${c.estilo || ''} • Prof: ${
              c.professoresNomes || 'Equipe'
            }`,
            horario: `${c.horaInicio || '19:00'} – ${c.horarioFim || '21:00'}`,
          });
        }
      }
    }

    for (const ev of eventos) {
      const sessoes =
        Array.isArray(ev.sessoes) && ev.sessoes.length > 0
          ? ev.sessoes
          : [{ data: ev.data, horaInicio: ev.horaInicio, horaFim: ev.horaFim }];

      for (let idx = 0; idx < sessoes.length; idx++) {
        const s = sessoes[idx];
        const iso = normalizarDataIso(s?.data);
        if (iso) {
          lista.push({
            id: `evento_${ev.id}_${idx}_${iso}`,
            data: iso,
            tipo: 'evento',
            titulo: ev.titulo || 'Evento',
            subtitulo: `Local: ${ev.local || 'A definir'}`,
            horario: `${s.horaInicio || '19:00'} – ${s.horaFim || '22:00'}`,
          });
        }
      }
    }

    for (const u of usuarios) {
      const papeis = Array.isArray(u.roles) ? u.roles : [u.role];
      const fimIso = normalizarDataIso(u.dataFimBolsa);
      if (papeis.includes('bolsista') && fimIso) {
        lista.push({
          id: `bolsa_${u.id}_${fimIso}`,
          data: fimIso,
          tipo: 'bolsa',
          titulo: `Fim da vigência: ${u.nome}`,
          subtitulo: 'Bolsista',
          horario: 'Prazo',
        });
      }
    }

    for (const at of atividadesCalendario) {
      const iso = normalizarDataIso(at.data);
      if (iso) {
        lista.push({
          id: `ativ_${at.id}`,
          docId: at.id,
          data: iso,
          tipo: 'atividade',
          titulo: at.titulo || 'Atividade',
          subtitulo: `${at.categoria || 'Agenda'} • ${at.local || 'Studio'}${
            at.observacoes ? ` — ${at.observacoes}` : ''
          }`,
          horario: `${at.horaInicio || '19:00'} – ${at.horaFim || '20:30'}`,
        });
      }
    }

    return lista
      .filter((item) => tipoFiltro === 'todos' || item.tipo === tipoFiltro)
      .sort(
        (a, b) =>
          a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario)
      );
  }, [cursos, eventos, usuarios, atividadesCalendario, tipoFiltro]);

  const mapaPorDia = useMemo(() => {
    const mapa = new Map();
    for (const item of todosCompromissosFiltradosTipo) {
      if (item.data.startsWith(anoMesAtual)) {
        if (!mapa.has(item.data)) mapa.set(item.data, []);
        mapa.get(item.data).push(item);
      }
    }
    return mapa;
  }, [todosCompromissosFiltradosTipo, anoMesAtual]);

  useEffect(() => {
    if (!diaSelecionado || !diaSelecionado.startsWith(anoMesAtual)) {
      if (mapaPorDia.size > 0) {
        const primeiroDiaComAtividade = Array.from(mapaPorDia.keys()).sort()[0];
        setDiaSelecionado(primeiroDiaComAtividade);
      } else {
        setDiaSelecionado(`${anoMesAtual}-01`);
      }
    }
  }, [anoMesAtual, mapaPorDia, diaSelecionado]);

  const gradeDias = useMemo(() => {
    const anoNum = Number(ano);
    const mesIndex = Number(mes) - 1;
    const primeiroDiaSemana = new Date(anoNum, mesIndex, 1).getDay();
    const totalDiasMes = new Date(anoNum, mesIndex + 1, 0).getDate();

    const celulas = [];
    for (let i = 0; i < primeiroDiaSemana; i++) {
      celulas.push({ tipo: 'vazio', key: `empty_${i}` });
    }
    for (let dia = 1; dia <= totalDiasMes; dia++) {
      const iso = `${ano}-${mes}-${String(dia).padStart(2, '0')}`;
      celulas.push({
        tipo: 'dia',
        key: iso,
        dia,
        iso,
        itens: mapaPorDia.get(iso) || [],
      });
    }
    return celulas;
  }, [ano, mes, mapaPorDia]);

  const mudarMes = (delta) => {
    const base = new Date(Number(ano), Number(mes) - 1 + delta, 1);
    setAno(String(base.getFullYear()));
    setMes(String(base.getMonth() + 1).padStart(2, '0'));
  };

  const irParaHoje = () => {
    setAno(hojeIso.slice(0, 4));
    setMes(hojeIso.slice(5, 7));
    setDiaSelecionado(hojeIso);
  };

  const handleSalvarNovaAtividade = async (e) => {
    e.preventDefault();
    if (!diaSelecionado || !tituloNovaAtiv.trim()) return;
    setSalvandoAtiv(true);
    try {
      await addDoc(collection(db, 'calendario_atividades'), {
        data: diaSelecionado,
        titulo: tituloNovaAtiv.trim(),
        categoria: categoriaNovaAtiv,
        horaInicio: horaInicioNovaAtiv,
        horaFim: horaFimNovaAtiv,
        local: localNovaAtiv.trim(),
        observacoes: obsNovaAtiv.trim(),
        criadoPorId: user?.uid || '',
        criadoPorNome: userData?.nome || 'Coordenação',
        criadoEm: new Date().toISOString(),
      });
      setTituloNovaAtiv('');
      setObsNovaAtiv('');
      setFormAberto(false);
      if (recarregar) await recarregar();
    } catch (err) {
      alert('Erro ao adicionar atividade: ' + err.message);
    } finally {
      setSalvandoAtiv(false);
    }
  };

  const handleExcluirAtividade = async (docId) => {
    if (!docId) return;
    if (!window.confirm('Deseja remover esta atividade do calendário?')) return;
    try {
      await deleteDoc(doc(db, 'calendario_atividades', docId));
      if (recarregar) await recarregar();
    } catch (err) {
      alert('Erro ao remover atividade: ' + err.message);
    }
  };

  const compromissosDoDia = diaSelecionado
    ? mapaPorDia.get(diaSelecionado) || []
    : [];

  const nomeMesAtual = MESES.find((m) => m.valor === mes)?.nome || mes;

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
        <div className="flex items-center gap-2.5 text-[#4A041C]">
          <CalendarIcon className="text-[#D81B60]" size={22} />
          <div>
            <h2 className="text-lg font-bold uppercase font-condensed leading-tight">
              Calendário Geral do Studio
            </h2>
            <p className="text-xs text-zinc-500">
              {nomeMesAtual} de {ano} • Clique em qualquer dia para ver ou
              marcar uma atividade
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => mudarMes(-1)}
            className="p-2 rounded-xl border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-zinc-700"
            title="Mês anterior"
          >
            <ChevronLeft size={16} />
          </button>

          <select
            value={mes}
            onChange={(e) => setMes(e.target.value)}
            aria-label="Selecionar mês"
            className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-bold text-zinc-800"
          >
            {MESES.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.nome}
              </option>
            ))}
          </select>

          <select
            value={ano}
            onChange={(e) => setAno(e.target.value)}
            aria-label="Selecionar ano"
            className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-bold text-zinc-800"
          >
            {anosDisponiveis.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => mudarMes(1)}
            className="p-2 rounded-xl border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-zinc-700"
            title="Próximo mês"
          >
            <ChevronRight size={16} />
          </button>

          <button
            type="button"
            onClick={irParaHoje}
            className="px-3 py-2 rounded-xl border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-bold text-[#4A041C]"
          >
            Hoje
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'todos', label: 'Tudo' },
            { id: 'curso', label: 'Cursos' },
            { id: 'evento', label: 'Eventos' },
            { id: 'atividade', label: 'Atividades' },
            { id: 'bolsa', label: 'Bolsas' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTipoFiltro(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase transition ${
                tipoFiltro === t.id
                  ? 'bg-[#4A041C] text-white shadow-sm'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-zinc-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4A041C]" /> Curso
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D81B60]" /> Evento
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />{' '}
            Atividade
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-600" /> Bolsa
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
            {DIAS_SEMANA.map((d) => (
              <div
                key={d}
                className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500 py-1"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {gradeDias.map((cel) => {
              if (cel.tipo === 'vazio') {
                return (
                  <div
                    key={cel.key}
                    className="h-24 sm:h-28 rounded-xl bg-zinc-50/50 border border-transparent"
                  />
                );
              }

              const temAtividade = cel.itens.length > 0;
              const selecionado = diaSelecionado === cel.iso;
              const ehHoje = cel.iso === hojeIso;
              const previewItens = cel.itens.slice(0, 3);
              const extrasCount = cel.itens.length - previewItens.length;

              return (
                <button
                  key={cel.key}
                  type="button"
                  onClick={() => setDiaSelecionado(cel.iso)}
                  className={`min-h-24 sm:min-h-28 rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between text-left transition ${
                    selecionado
                      ? 'bg-[#4A041C] text-white border-[#4A041C] shadow-sm'
                      : temAtividade
                      ? 'bg-pink-50/80 border-[#D81B60]/50 hover:bg-pink-100/70 text-zinc-900'
                      : 'bg-white border-zinc-200 hover:bg-zinc-50 text-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span
                      className={`text-xs sm:text-sm font-extrabold ${
                        ehHoje && !selecionado
                          ? 'px-1.5 py-0.5 rounded-md bg-[#D81B60] text-white'
                          : ''
                      }`}
                    >
                      {cel.dia}
                    </span>

                    {temAtividade && (
                      <span
                        className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                          selecionado
                            ? 'bg-white/20 text-white'
                            : 'bg-[#D81B60] text-white'
                        }`}
                      >
                        {cel.itens.length}
                      </span>
                    )}
                  </div>

                  {temAtividade ? (
                    <div className="space-y-0.5 w-full overflow-hidden">
                      {previewItens.map((item) => {
                        const dotCor = selecionado
                          ? item.tipo === 'curso'
                            ? 'bg-amber-300'
                            : item.tipo === 'evento'
                            ? 'bg-pink-300'
                            : item.tipo === 'atividade'
                            ? 'bg-emerald-300'
                            : 'bg-cyan-200'
                          : item.tipo === 'curso'
                          ? 'bg-[#4A041C]'
                          : item.tipo === 'evento'
                          ? 'bg-[#D81B60]'
                          : item.tipo === 'atividade'
                          ? 'bg-emerald-600'
                          : 'bg-cyan-600';

                        return (
                          <div
                            key={item.id}
                            className="flex items-center gap-1 w-full min-w-0"
                            title={`${item.horario} — ${item.titulo}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotCor}`}
                            />
                            <span
                              className={`text-[10px] font-bold truncate leading-tight ${
                                selecionado ? 'text-pink-50' : 'text-zinc-800'
                              }`}
                            >
                              {item.titulo}
                            </span>
                          </div>
                        );
                      })}

                      {extrasCount > 0 && (
                        <p
                          className={`text-[9px] font-extrabold pl-2.5 leading-tight ${
                            selecionado ? 'text-pink-200' : 'text-[#D81B60]'
                          }`}
                        >
                          +{extrasCount} mais
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="text-[10px] text-zinc-400 hidden sm:block">
                      —
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-5 bg-zinc-50 rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-4 h-fit">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#4A041C]">
                {diaSelecionado
                  ? `Dia ${diaSelecionado.split('-').reverse().join('/')}`
                  : 'Selecione um dia'}
              </h3>
              <span className="text-[11px] font-semibold text-zinc-500">
                {compromissosDoDia.length}{' '}
                {compromissosDoDia.length === 1
                  ? 'atividade marcada'
                  : 'atividades marcadas'}
              </span>
            </div>

            {diaSelecionado && (
              <button
                type="button"
                onClick={() => setFormAberto((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D81B60] hover:bg-[#AD1457] px-3 py-2 text-xs font-bold uppercase text-white shadow-sm transition"
              >
                {formAberto ? <X size={14} /> : <Plus size={14} />}
                {formAberto ? 'Fechar' : 'Nova Atividade'}
              </button>
            )}
          </div>

          {formAberto && diaSelecionado && (
            <form
              onSubmit={handleSalvarNovaAtividade}
              className="p-4 rounded-xl bg-white border border-[#D81B60]/40 shadow-sm space-y-3"
            >
              <p className="text-xs font-extrabold uppercase text-[#4A041C]">
                Marcar em {diaSelecionado.split('-').reverse().join('/')}
              </p>

              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                  Título da Atividade *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Ensaio Geral / Reunião Bolsistas"
                  value={tituloNovaAtiv}
                  onChange={(e) => setTituloNovaAtiv(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2 text-xs text-zinc-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Categoria
                  </label>
                  <select
                    value={categoriaNovaAtiv}
                    onChange={(e) => setCategoriaNovaAtiv(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-xs font-semibold text-zinc-800"
                  >
                    {CATEGORIAS_ATIVIDADE.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Local
                  </label>
                  <input
                    type="text"
                    value={localNovaAtiv}
                    onChange={(e) => setLocalNovaAtiv(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-xs text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Início
                  </label>
                  <input
                    type="time"
                    required
                    value={horaInicioNovaAtiv}
                    onChange={(e) => setHoraInicioNovaAtiv(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                    Término
                  </label>
                  <input
                    type="time"
                    required
                    value={horaFimNovaAtiv}
                    onChange={(e) => setHoraFimNovaAtiv(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 p-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-600 mb-1">
                  Observações (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Detalhes, sala, participantes..."
                  value={obsNovaAtiv}
                  onChange={(e) => setObsNovaAtiv(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 p-2 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={salvandoAtiv}
                className="w-full rounded-xl bg-[#4A041C] hover:bg-[#2D0210] py-2.5 text-xs font-bold uppercase text-white transition disabled:opacity-50"
              >
                {salvandoAtiv ? 'Salvando...' : 'Salvar Atividade no Dia'}
              </button>
            </form>
          )}

          {compromissosDoDia.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <p className="text-xs text-zinc-500">
                Nenhuma atividade registrada neste dia.
              </p>
              {!formAberto && diaSelecionado && (
                <button
                  type="button"
                  onClick={() => setFormAberto(true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#D81B60] hover:underline"
                >
                  <Plus size={14} /> Clique aqui para marcar uma atividade
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {compromissosDoDia.map((comp) => (
                <div
                  key={comp.id}
                  className="rounded-xl bg-white border border-zinc-200 p-3.5 text-xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      {comp.tipo === 'curso' ? (
                        <BookOpen
                          className="text-[#4A041C] mt-0.5 shrink-0"
                          size={15}
                        />
                      ) : comp.tipo === 'evento' ? (
                        <Sparkles
                          className="text-[#D81B60] mt-0.5 shrink-0"
                          size={15}
                        />
                      ) : comp.tipo === 'atividade' ? (
                        <ClipboardList
                          className="text-emerald-600 mt-0.5 shrink-0"
                          size={15}
                        />
                      ) : (
                        <Award
                          className="text-cyan-700 mt-0.5 shrink-0"
                          size={15}
                        />
                      )}
                      <div>
                        <p className="font-bold text-sm text-zinc-900">
                          {comp.titulo}
                        </p>
                        <p className="text-zinc-500">{comp.subtitulo}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 font-bold text-zinc-700 bg-zinc-100 px-2 py-1 rounded-lg">
                        <Clock size={12} /> {comp.horario}
                      </span>

                      {comp.tipo === 'atividade' && comp.docId && (
                        <button
                          type="button"
                          onClick={() => handleExcluirAtividade(comp.docId)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50"
                          title="Excluir atividade"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {comp.tipo === 'curso' && comp.cursoId && onAbrirCurso && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onAbrirCurso(comp.cursoId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#4A041C] px-3 py-1.5 text-[11px] font-bold uppercase text-white hover:bg-[#2D0210] transition"
                      >
                        <FolderOpen size={13} />
                        Abrir Curso
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
