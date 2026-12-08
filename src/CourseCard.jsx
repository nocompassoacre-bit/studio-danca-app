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

function obterStatusCronogramaCurso(curso, encerradoProp = false) {
  if (encerradoProp || curso?.ativo === false) {
    return 'encerrado';
  }

  const hoje = new Date().toISOString().split('T')[0];
  const datas = Array.isArray(curso?.datasAulas)
    ? [...curso.datasAulas].filter(Boolean).sort()
    : [];

  if (datas.length > 0) {
    const primeiraData = datas[0];
    const ultimaData = datas[datas.length - 1];

    if (ultimaData < hoje) return 'encerrado';
    if (primeiraData <= hoje && hoje <= ultimaData) return 'em_andamento';
    return 'aberto';
  }

  if (curso?.dataInicioCurso && curso.dataInicioCurso <= hoje) {
    return 'em_andamento';
  }

  return 'aberto';
}

function obterTemaModalidade(curso) {
  const tipo = String(curso?.tipo || '').toLowerCase();
  const frente = String(curso?.frente || '').toLowerCase();
  const titulo = String(curso?.titulo || curso?.nome || '').toLowerCase();

  if (tipo === 'intensivo' || titulo.includes('intensivo')) {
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

  if (diasTexto) {
    return diasTexto;
  }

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
  const statusCronograma = obterStatusCronogramaCurso(curso, encerrado);
  const isEncerrado = statusCronograma === 'encerrado';
  const isEmAndamento = statusCronograma === 'em_andamento';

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

  const estiloImagemCard =
    curso?.cardPosicao === 'contain'
      ? 'w-full h-48 object-contain bg-zinc-950'
      : `w-full h-48 object-cover ${
          curso?.cardPosicao === 'top'
            ? 'object-top'
            : curso?.cardPosicao === 'bottom'
            ? 'object-bottom'
            : 'object-center'
        }`;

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
          } px-5 py-3 flex items-center justify-between gap-2`}
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-white shrink-0">
            <IconeModalidade size={14} className="text-white" />
            {curso?.tipoLabel || curso?.tipo || 'Turma Regular'}
          </span>

          <div className="flex items-center gap-1.5 min-w-0">
            {isEmAndamento && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-400 text-zinc-950 shadow-sm shrink-0">
                ● Em Andamento
              </span>
            )}

            {isEncerrado && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-zinc-950/85 text-zinc-300 border border-zinc-600 shrink-0">
                Finalizado
              </span>
            )}

            <span
              className={`px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border truncate ${tema.badgeBg}`}
            >
              {curso?.frente || 'Dança de Salão'}
            </span>
          </div>
        </div>

        {/* Arte / Banner do Curso */}
        {curso?.cardUrl && (
          <div className="w-full overflow-hidden bg-zinc-950 border-b border-zinc-800/80">
            <img
              src={curso.cardUrl}
              alt={tituloExibicao}
              className={`${estiloImagemCard} ${
                isEncerrado ? 'grayscale opacity-75' : 'group-hover:scale-105 transition-transform duration-300'
              }`}
            />
          </div>
        )}

        {/* Corpo do Card */}
        <div className="p-5 space-y-4">
          <div>
            <h3
              className={`text-xl font-bold uppercase font-condensed tracking-wide transition-colors ${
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
                <Users
                  size={14}
                  className={`${tema.iconColor} shrink-0`}
                />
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
