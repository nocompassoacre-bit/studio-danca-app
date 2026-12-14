import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  DollarSign,
  MapPin,
  ArrowUpRight,
  Users,
  Sparkles,
  GraduationCap,
  Music,
} from 'lucide-react';

function obterDataLocalISO(date = new Date()) {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function calcularDiferencaDias(dataISO, hojeISO) {
  const [a1, m1, d1] = dataISO.split('-').map(Number);
  const [a2, m2, d2] = hojeISO.split('-').map(Number);
  const dtAlvo = new Date(a1, m1 - 1, d1);
  const dtHoje = new Date(a2, m2 - 1, d2);
  return Math.round((dtAlvo - dtHoje) / (1000 * 60 * 60 * 24));
}

export function analisarCronogramaCurso(curso, encerradoProp = false) {
  const hoje = obterDataLocalISO();
  const datas = Array.isArray(curso?.datasAulas)
    ? [...curso.datasAulas].filter(Boolean).sort()
    : [];

  if (encerradoProp || curso?.ativo === false) {
    return {
      status: 'encerrado',
      prioridade: 3,
      dataReferencia: datas[datas.length - 1] || '9999-12-31',
      badgeTexto: 'Finalizado',
    };
  }

  if (datas.length > 0) {
    const primeiraData = datas[0];
    const ultimaData = datas[datas.length - 1];

    if (ultimaData < hoje) {
      return {
        status: 'encerrado',
        prioridade: 3,
        dataReferencia: ultimaData,
        badgeTexto: 'Finalizado',
      };
    }

    if (primeiraData <= hoje && hoje <= ultimaData) {
      const aulasConcluidas = datas.filter((d) => d <= hoje).length;
      const proximaAula = datas.find((d) => d >= hoje) || ultimaData;
      return {
        status: 'em_andamento',
        prioridade: 1,
        dataReferencia: proximaAula,
        badgeTexto: `● Em Andamento • Aula ${aulasConcluidas}/${datas.length}`,
      };
    }

    const diasRestantes = calcularDiferencaDias(primeiraData, hoje);
    const textoContagem =
      diasRestantes === 0
        ? 'Começa hoje'
        : diasRestantes === 1
        ? 'Começa amanhã'
        : `Começa em ${diasRestantes} dias`;

    return {
      status: 'aberto',
      prioridade: 2,
      dataReferencia: primeiraData,
      badgeTexto: textoContagem,
    };
  }

  if (curso?.dataInicioCurso) {
    if (curso.dataInicioCurso <= hoje) {
      return {
        status: 'em_andamento',
        prioridade: 1,
        dataReferencia: curso.dataInicioCurso,
        badgeTexto: '● Em Andamento',
      };
    }

    const diasRestantes = calcularDiferencaDias(curso.dataInicioCurso, hoje);
    const textoContagem =
      diasRestantes === 0
        ? 'Começa hoje'
        : diasRestantes === 1
        ? 'Começa amanhã'
        : `Começa em ${diasRestantes} dias`;

    return {
      status: 'aberto',
      prioridade: 2,
      dataReferencia: curso.dataInicioCurso,
      badgeTexto: textoContagem,
    };
  }

  return {
    status: 'aberto',
    prioridade: 2,
    dataReferencia: '9999-12-31',
    badgeTexto: null,
  };
}

function obterTemaModalidade(curso) {
  const tipo = String(curso?.tipo || '').toLowerCase();
  const frente = String(curso?.frente || '').toLowerCase();
  const titulo = String(curso?.titulo || curso?.nome || '').toLowerCase();

  if (tipo === 'intensivo' || titulo.includes('intensivo') || titulo.includes('férias')) {
    return {
      headerBg: 'from-[#8E1B42] via-[#7A1538] to-[#5E0E2A]',
      badgeBg: 'bg-white/15 text-white border-white/25',
      iconColor: 'text-[#D81B60]',
      btnBg: 'bg-[#7A1538] hover:bg-[#5E0E2A]',
      IconeModalidade: Sparkles,
    };
  }

  if (
    frente.includes('ballet') ||
    frente.includes('infantil') ||
    frente.includes('jazz') ||
    titulo.includes('ballet') ||
    titulo.includes('infantil')
  ) {
    return {
      headerBg: 'from-[#2A1B2E] via-[#3B2240] to-[#221426]',
      badgeBg: 'bg-[#F48FB1]/20 text-[#F8BBD0] border-[#F48FB1]/30',
      iconColor: 'text-[#EC407A]',
      btnBg: 'bg-[#8E244D] hover:bg-[#6D193A]',
      IconeModalidade: GraduationCap,
    };
  }

  return {
    headerBg: 'from-[#1B2232] via-[#242D42] to-[#171D2B]',
    badgeBg: 'bg-white/10 text-zinc-200 border-white/15',
    iconColor: 'text-[#D81B60]',
    btnBg: 'bg-[#7A1538] hover:bg-[#5E0E2A]',
    IconeModalidade: Music,
  };
}

function formatarDataSimples(iso) {
  if (!iso) return '';
  const partes = String(iso).split('-');
  if (partes.length !== 3) return iso;
  return `${partes[2]}/${partes[1]}`;
}

function formatarCronogramaResumo(curso) {
  const diasTexto = curso?.dataInfo || curso?.diasSemana;

  if (Array.isArray(curso?.datasAulas) && curso.datasAulas.length > 0) {
    const ordenadas = [...curso.datasAulas].filter(Boolean).sort();
    const primeira = formatarDataSimples(ordenadas[0]);
    const ultima = formatarDataSimples(ordenadas[ordenadas.length - 1]);

    const periodo =
      ordenadas.length === 1
        ? `Aula única: ${primeira}`
        : `${primeira} a ${ultima} (${ordenadas.length} aulas)`;

    return diasTexto ? `${diasTexto} • ${periodo}` : periodo;
  }

  if (diasTexto) return diasTexto;
  return 'A definir';
}

function formatarHorarioCurso(curso) {
  if (curso?.horario) return curso.horario;
  if (curso?.horaInicio && curso?.horarioFim) {
    return `${curso.horaInicio} às ${curso.horarioFim}`;
  }
  if (curso?.horaInicio) return `A partir das ${curso.horaInicio}`;
  return '';
}

function formatarValorCurso(curso) {
  if (curso?.gratuito || Number(curso?.valor) === 0) {
    return 'Gratuito';
  }

  const valorNum = Number(curso?.valor);
  if (!Number.isNaN(valorNum) && valorNum > 0) {
    const formatado = valorNum.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
    return curso?.tipo === 'fixo' || curso?.cobrancaTipo === 'mensal'
      ? `${formatado}/mês`
      : formatado;
  }

  return 'Consultar';
}

export default function CourseCard({
  curso,
  encerrado = false,
  onInscrever,
  onSelect,
  onClick,
}) {
  const navigate = useNavigate();
  const infoCronograma = analisarCronogramaCurso(curso, encerrado);
  const isEncerrado = infoCronograma.status === 'encerrado';
  const isEmAndamento = infoCronograma.status === 'em_andamento';

  const tema = obterTemaModalidade(curso);
  const IconeModalidade = tema.IconeModalidade;

  const tituloExibicao = curso?.titulo || curso?.nome || 'Curso sem título';
  const descricaoExibicao = curso?.ementa || curso?.descricao || '';
  const horarioExibicao = formatarHorarioCurso(curso);

  const vagasDisponiveis =
    typeof curso?.vagasDisponiveis === 'number'
      ? curso.vagasDisponiveis
      : typeof curso?.vagas === 'number'
      ? curso.vagas
      : null;

  const handleAbrirInscricao = (e) => {
    e?.stopPropagation?.();
    if (isEncerrado) return;

    if (typeof onInscrever === 'function') {
      onInscrever(curso);
      return;
    }
    if (typeof onSelect === 'function') {
      onSelect(curso);
      return;
    }
    if (typeof onClick === 'function') {
      onClick(curso);
      return;
    }
    if (curso?.id) {
      navigate(`/inscricao/curso/${curso.id}`);
    }
  };

  return (
    <article
      onClick={isEncerrado ? undefined : handleAbrirInscricao}
      className={`group rounded-2xl border overflow-hidden transition-all duration-300 flex flex-col justify-between ${
        isEncerrado
          ? 'border-zinc-800/90 bg-[#141418] opacity-80'
          : 'border-zinc-800 bg-[#16161B] hover:border-[#D81B60]/50 hover:-translate-y-1 shadow-xl'
      } ${!isEncerrado ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <div>
        {/* Cabeçalho da Modalidade */}
        <div
          className={`bg-gradient-to-r ${
            isEncerrado
              ? 'from-zinc-800 via-zinc-700 to-zinc-800'
              : tema.headerBg
          } px-4 py-3 flex items-center justify-between gap-2`}
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-white shrink-0">
            <IconeModalidade size={14} className="text-white" />
            {curso?.tipoLabel || curso?.tipo || 'Turma Regular'}
          </span>

          <div className="flex items-center gap-1.5 min-w-0">
            {isEmAndamento && infoCronograma.badgeTexto && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-400 text-zinc-950 shadow-sm shrink-0">
                {infoCronograma.badgeTexto}
              </span>
            )}

            {!isEmAndamento && !isEncerrado && infoCronograma.badgeTexto && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-300/95 text-zinc-950 shadow-sm shrink-0">
                {infoCronograma.badgeTexto}
              </span>
            )}

            {isEncerrado && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-zinc-950/85 text-zinc-300 border border-zinc-600 shrink-0">
                Finalizado
              </span>
            )}

            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border truncate ${tema.badgeBg}`}
            >
              {curso?.frente || 'Dança de Salão'}
            </span>
          </div>
        </div>

        {/* Corpo do Card com Mini-quadrado ao lado do Título */}
        <div className="p-5 space-y-4">
          <div className="flex items-start gap-3.5">
            {curso?.cardUrl && (
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-700/80 shrink-0 shadow-md">
                <img
                  src={curso.cardUrl}
                  alt={tituloExibicao}
                  style={
                    curso?.cardPosicao === 'contain'
                      ? undefined
                      : {
                          objectPosition: curso?.cardPosicaoXY
                            ? `${curso.cardPosicaoXY.x}% ${curso.cardPosicaoXY.y}%`
                            : curso?.cardPosicao === 'top'
                            ? '50% 0%'
                            : curso?.cardPosicao === 'bottom'
                            ? '50% 100%'
                            : '50% 50%',
                        }
                  }
                  className={`w-full h-full ${
                    curso?.cardPosicao === 'contain' ? 'object-contain' : 'object-cover'
                  } ${
                    isEncerrado
                      ? 'grayscale opacity-75'
                      : 'group-hover:scale-105 transition-transform duration-300'
                  }`}
                />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <h3
                className={`text-lg font-bold uppercase font-condensed tracking-wide leading-tight transition-colors ${
                  isEncerrado
                    ? 'text-zinc-400'
                    : 'text-white group-hover:text-[#F48FB1]'
                }`}
              >
                {tituloExibicao}
              </h3>

              {curso?.estilo && (
                <span className="inline-block mt-1 text-[11px] font-bold uppercase tracking-wider text-[#E5C17B]">
                  {curso.estilo}
                </span>
              )}

              {descricaoExibicao && (
                <p className="mt-1.5 text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                  {descricaoExibicao}
                </p>
              )}
            </div>
          </div>

          {/* Informações de Cronograma, Horário e Local */}
          <div className="space-y-2 pt-1 text-xs text-zinc-300">
            <div className="flex items-center gap-2">
              <Calendar
                size={14}
                className={isEncerrado ? 'text-zinc-500 shrink-0' : `${tema.iconColor} shrink-0`}
              />
              <span className="truncate">{formatarCronogramaResumo(curso)}</span>
            </div>

            {horarioExibicao && (
              <div className="flex items-center gap-2">
                <Clock
                  size={14}
                  className={isEncerrado ? 'text-zinc-500 shrink-0' : `${tema.iconColor} shrink-0`}
                />
                <span>{horarioExibicao}</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <MapPin
                size={14}
                className={isEncerrado ? 'text-zinc-500 shrink-0' : `${tema.iconColor} shrink-0`}
              />
              <span className="truncate">
                {curso?.local || 'Studio de Dança No Compasso'}
              </span>
            </div>

            {vagasDisponiveis !== null && !isEncerrado && (
              <div className="flex items-center gap-2">
                <Users size={14} className={`${tema.iconColor} shrink-0`} />
                <span>
                  {vagasDisponiveis > 0
                    ? `${vagasDisponiveis} ${vagasDisponiveis === 1 ? 'vaga disponível' : 'vagas disponíveis'}`
                    : 'Vagas esgotadas'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Rodapé com Valor e Ação */}
      <div className="px-5 py-4 border-t border-zinc-800/80 bg-[#121216] flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <DollarSign
            size={15}
            className={isEncerrado ? 'text-zinc-500' : 'text-emerald-400'}
          />
          <span
            className={`text-sm font-extrabold ${
              isEncerrado ? 'text-zinc-500' : 'text-white'
            }`}
          >
            {formatarValorCurso(curso)}
          </span>
        </div>

        {isEncerrado ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800/90 px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400 border border-zinc-700/80">
            Turma Encerrada
          </span>
        ) : (
          <button
            type="button"
            onClick={handleAbrirInscricao}
            className={`inline-flex items-center gap-1.5 rounded-xl ${tema.btnBg} px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition cursor-pointer`}
          >
            Inscrever-se <ArrowUpRight size={15} />
          </button>
        )}
      </div>
    </article>
  );
}
