import { useMemo, useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  BookOpen,
  Sparkles,
  Clock,
  Award,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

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
}) {
  const hoje = new Date();
  const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(hoje.getDate()).padStart(2, '0')}`;

  const [ano, setAno] = useState(String(hoje.getFullYear()));
  const [mes, setMes] = useState(String(hoje.getMonth() + 1).padStart(2, '0'));
  const [tipoFiltro, setTipoFiltro] = useState('todos');
  const [diaSelecionado, setDiaSelecionado] = useState(null);

  const anoMesAtual = `${ano}-${mes}`;

  const anosDisponiveis = useMemo(() => {
    const setAnos = new Set([
      String(hoje.getFullYear() - 1),
      String(hoje.getFullYear()),
      String(hoje.getFullYear() + 1),
      String(hoje.getFullYear() + 2),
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

    return Array.from(setAnos).sort();
  }, [cursos, eventos, usuarios, ano, hoje]);

  const todosCompromissosFiltradosTipo = useMemo(() => {
    const lista = [];

    for (const c of cursos) {
      const datas = Array.isArray(c.datasAulas) ? c.datasAulas : [];
      for (const dt of datas) {
        const iso = normalizarDataIso(dt);
        if (!iso) continue;
        lista.push({
          id: `curso_${c.id}_${iso}`,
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

    for (const ev of eventos) {
      const sessoes =
        Array.isArray(ev.sessoes) && ev.sessoes.length > 0
          ? ev.sessoes
          : [{ data: ev.data, horaInicio: ev.horaInicio, horaFim: ev.horaFim }];

      sessoes.forEach((s, idx) => {
        const iso = normalizarDataIso(s?.data);
        if (!iso) return;
        lista.push({
          id: `evento_${ev.id}_${idx}_${iso}`,
          data: iso,
          tipo: 'evento',
          titulo: ev.titulo || 'Evento',
          subtitulo: `Local: ${ev.local || 'A definir'}`,
          horario: `${s.horaInicio || '19:00'} – ${s.horaFim || '22:00'}`,
        });
      });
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

    return lista
      .filter((item) => tipoFiltro === 'todos' || item.tipo === tipoFiltro)
      .sort(
        (a, b) =>
          a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario)
      );
  }, [cursos, eventos, usuarios, tipoFiltro]);

  const mapaPorDia = useMemo(() => {
    const mapa = new Map();
    for (const item of todosCompromissosFiltradosTipo) {
      if (!item.data.startsWith(anoMesAtual)) continue;
      if (!mapa.has(item.data)) mapa.set(item.data, []);
      mapa.get(item.data).push(item);
    }
    return mapa;
  }, [todosCompromissosFiltradosTipo, anoMesAtual]);

  useEffect(() => {
    if (mapaPorDia.size === 0) {
      setDiaSelecionado(null);
      return;
    }
    if (!diaSelecionado || !diaSelecionado.startsWith(anoMesAtual)) {
      const primeiroDiaComAtividade = Array.from(mapaPorDia.keys()).sort()[0];
      setDiaSelecionado(primeiroDiaComAtividade);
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

  const compromissosDoDia = diaSelecionado
    ? mapaPorDia.get(diaSelecionado) || []
    : [];

  const nomeMesAtual =
    MESES.find((m) => m.valor === mes)?.nome || mes;

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm space-y-5">
      {/* Cabeçalho + Seletores de Mês, Ano e Filtros */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
        <div className="flex items-center gap-2.5 text-[#4A041C]">
          <CalendarIcon className="text-[#D81B60]" size={22} />
          <div>
            <h2 className="text-lg font-bold uppercase font-condensed leading-tight">
              Calendário Geral do Studio
            </h2>
            <p className="text-xs text-zinc-500">
              {nomeMesAtual} de {ano} • Clique em um dia grifado para ver os
              detalhes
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

      {/* Filtros por tipo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'todos', label: 'Tudo' },
            { id: 'curso', label: 'Cursos' },
            { id: 'evento', label: 'Eventos' },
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
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-600" /> Bolsa
          </span>
        </div>
      </div>

      {/* Grade do Calendário Mensal */}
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
                    className="h-20 sm:h-24 rounded-xl bg-zinc-50/50 border border-transparent"
                  />
                );
              }

              const temAtividade = cel.itens.length > 0;
              const selecionado = diaSelecionado === cel.iso;
              const ehHoje = cel.iso === hojeIso;

              const temCurso = cel.itens.some((i) => i.tipo === 'curso');
              const temEvento = cel.itens.some((i) => i.tipo === 'evento');
              const temBolsa = cel.itens.some((i) => i.tipo === 'bolsa');

              return (
                <button
                  key={cel.key}
                  type="button"
                  onClick={() => setDiaSelecionado(cel.iso)}
                  className={`h-20 sm:h-24 rounded-xl border p-2 flex flex-col justify-between text-left transition ${
                    selecionado
                      ? 'bg-[#4A041C] text-white border-[#4A041C] shadow-sm'
                      : temAtividade
                      ? 'bg-pink-50/80 border-[#D81B60]/50 hover:bg-pink-100/70 text-zinc-900'
                      : 'bg-white border-zinc-200 hover:bg-zinc-50 text-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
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
                    <div className="space-y-1 w-full">
                      <p
                        className={`text-[10px] font-bold truncate ${
                          selecionado ? 'text-pink-100' : 'text-[#4A041C]'
                        }`}
                      >
                        {cel.itens[0].titulo}
                      </p>
                      <div className="flex items-center gap-1">
                        {temCurso && (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              selecionado ? 'bg-amber-300' : 'bg-[#4A041C]'
                            }`}
                          />
                        )}
                        {temEvento && (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              selecionado ? 'bg-pink-300' : 'bg-[#D81B60]'
                            }`}
                          />
                        )}
                        {temBolsa && (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              selecionado ? 'bg-cyan-200' : 'bg-cyan-600'
                            }`}
                          />
                        )}
                      </div>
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

        {/* Painel lateral com atividades do dia selecionado */}
        <div className="xl:col-span-5 bg-zinc-50 rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-3 h-fit">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#4A041C]">
              {diaSelecionado
                ? `Atividades em ${diaSelecionado.split('-').reverse().join('/')}`
                : 'Selecione um dia'}
            </h3>
            <span className="text-xs font-bold text-zinc-500">
              {compromissosDoDia.length}{' '}
              {compromissosDoDia.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          {compromissosDoDia.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center">
              Nenhuma atividade registrada neste dia para {nomeMesAtual} de{' '}
              {ano}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {compromissosDoDia.map((comp) => (
                <div
                  key={comp.id}
                  className="rounded-xl bg-white border border-zinc-200 p-3.5 text-xs space-y-1.5"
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

                    <span className="inline-flex items-center gap-1 font-bold text-zinc-700 bg-zinc-100 px-2 py-1 rounded-lg shrink-0">
                      <Clock size={12} /> {comp.horario}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
