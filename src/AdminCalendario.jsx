import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  BookOpen,
  Sparkles,
  Clock,
  Award,
} from 'lucide-react';

function normalizarDataIso(valor) {
  if (!valor) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) {
    const [d, m, y] = valor.split('/');
    return `${y}-${m}-${d}`;
  }
  return null;
}

export default function AdminCalendario({ cursos = [], eventos = [], usuarios = [] }) {
  const hojeIso = new Date().toISOString().slice(0, 10);
  const [mesSelecionado, setMesSelecionado] = useState(hojeIso.slice(0, 7));
  const [tipoFiltro, setTipoFiltro] = useState('todos');

  const itensCalendario = useMemo(() => {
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
      .filter((item) => item.data.startsWith(mesSelecionado))
      .filter((item) => (tipoFiltro === 'todos' ? true : item.tipo === tipoFiltro))
      .sort(
        (a, b) =>
          a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario)
      );
  }, [cursos, eventos, usuarios, mesSelecionado, tipoFiltro]);

  const agrupadoPorDia = useMemo(() => {
    const mapa = new Map();
    for (const item of itensCalendario) {
      if (!mapa.has(item.data)) mapa.set(item.data, []);
      mapa.get(item.data).push(item);
    }
    return Array.from(mapa.entries());
  }, [itensCalendario]);

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-[#4A041C]">
          <CalendarIcon className="text-[#D81B60]" size={20} />
          <h2 className="text-lg font-bold uppercase font-condensed">
            Calendário Geral do Studio
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={mesSelecionado}
            onChange={(e) => setMesSelecionado(e.target.value)}
            className="rounded-xl border border-zinc-300 px-3 py-1.5 text-xs font-bold text-zinc-800"
          />
          {['todos', 'curso', 'evento', 'bolsa'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTipoFiltro(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase transition ${
                tipoFiltro === t
                  ? 'bg-[#4A041C] text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {t === 'todos'
                ? 'Tudo'
                : t === 'curso'
                ? 'Cursos'
                : t === 'evento'
                ? 'Eventos'
                : 'Bolsas'}
            </button>
          ))}
        </div>
      </div>

      {agrupadoPorDia.length === 0 ? (
        <p className="text-sm text-zinc-500 py-10 text-center">
          Nenhum compromisso encontrado para {mesSelecionado} com o filtro
          selecionado.
        </p>
      ) : (
        <div className="space-y-4">
          {agrupadoPorDia.map(([diaIso, compromissos]) => (
            <div
              key={diaIso}
              className="rounded-xl border border-zinc-200 p-4 bg-zinc-50 space-y-2.5"
            >
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#4A041C]">
                {diaIso.split('-').reverse().join('/')}
              </div>
              <div className="space-y-2">
                {compromissos.map((comp) => (
                  <div
                    key={comp.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-white border border-zinc-200 p-3 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      {comp.tipo === 'curso' ? (
                        <BookOpen
                          className="text-[#4A041C] mt-0.5 shrink-0"
                          size={16}
                        />
                      ) : comp.tipo === 'evento' ? (
                        <Sparkles
                          className="text-[#D81B60] mt-0.5 shrink-0"
                          size={16}
                        />
                      ) : (
                        <Award
                          className="text-cyan-700 mt-0.5 shrink-0"
                          size={16}
                        />
                      )}
                      <div>
                        <p className="font-bold text-zinc-900">{comp.titulo}</p>
                        <p className="text-zinc-500">{comp.subtitulo}</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 font-bold text-zinc-700 bg-zinc-100 px-2.5 py-1 rounded-lg self-start sm:self-center">
                      <Clock size={12} /> {comp.horario}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
