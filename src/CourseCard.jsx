import { useNavigate } from 'react-router-dom';
import {
  Calendar, Clock, Hourglass, User, ArrowUpRight,
  Sparkles, Flame, Music, Award, Sun
} from 'lucide-react';

// Mapeamento completo de cores para os 14 estilos + Combo
const ESTILOS_CORES = {
  forro: {
    headerBg: 'from-[#9A3412] via-[#C2410C] to-[#EA580C]', // Laranja Terracota
    badgeBg: 'bg-orange-950/65 text-orange-100 border-orange-300/30',
    iconText: 'text-orange-400',
    pillDatas: 'bg-orange-500/10 border-orange-500/30 text-orange-200',
    btnBg: 'bg-[#EA580C] hover:bg-[#C2410C] shadow-[#EA580C]/25',
    borderHover: 'hover:border-[#EA580C]/60',
  },
  bolero: {
    headerBg: 'from-[#4C1D95] via-[#6D28D9] to-[#7C3AED]', // Roxo Violeta
    badgeBg: 'bg-violet-950/65 text-violet-100 border-violet-300/30',
    iconText: 'text-violet-400',
    pillDatas: 'bg-violet-500/10 border-violet-500/30 text-violet-200',
    btnBg: 'bg-[#7C3AED] hover:bg-[#6D28D9] shadow-[#7C3AED]/25',
    borderHover: 'hover:border-[#7C3AED]/60',
  },
  salsa: {
    headerBg: 'from-[#92400E] via-[#B45309] to-[#D97706]', // Âmbar Quente
    badgeBg: 'bg-amber-950/65 text-amber-100 border-amber-300/30',
    iconText: 'text-amber-400',
    pillDatas: 'bg-amber-500/10 border-amber-500/30 text-amber-200',
    btnBg: 'bg-[#D97706] hover:bg-[#B45309] shadow-[#D97706]/25',
    borderHover: 'hover:border-[#D97706]/60',
  },
  bachata: {
    headerBg: 'from-[#881337] via-[#BE123C] to-[#E11D48]', // Vermelho Carmim
    badgeBg: 'bg-rose-950/65 text-rose-100 border-rose-300/30',
    iconText: 'text-rose-400',
    pillDatas: 'bg-rose-500/10 border-rose-500/30 text-rose-200',
    btnBg: 'bg-[#E11D48] hover:bg-[#BE123C] shadow-[#E11D48]/25',
    borderHover: 'hover:border-[#E11D48]/60',
  },
  samba: {
    headerBg: 'from-[#065F46] via-[#047857] to-[#059669]', // Verde Esmeralda
    badgeBg: 'bg-emerald-950/65 text-emerald-100 border-emerald-300/30',
    iconText: 'text-emerald-400',
    pillDatas: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200',
    btnBg: 'bg-[#059669] hover:bg-[#047857] shadow-[#059669]/25',
    borderHover: 'hover:border-[#059669]/60',
  },
  rockSoltinho: {
    headerBg: 'from-[#115E59] via-[#0F766E] to-[#0D9488]', // Verde-Azulado (Teal)
    badgeBg: 'bg-teal-950/65 text-teal-100 border-teal-300/30',
    iconText: 'text-teal-400',
    pillDatas: 'bg-teal-500/10 border-teal-500/30 text-teal-200',
    btnBg: 'bg-[#0D9488] hover:bg-[#0F766E] shadow-[#0D9488]/25',
    borderHover: 'hover:border-[#0D9488]/60',
  },
  brega: {
    headerBg: 'from-[#86198F] via-[#A21CAF] to-[#C026D3]', // Fúcsia / Magenta Vibrante
    badgeBg: 'bg-fuchsia-950/65 text-fuchsia-100 border-fuchsia-300/30',
    iconText: 'text-fuchsia-400',
    pillDatas: 'bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-200',
    btnBg: 'bg-[#C026D3] hover:bg-[#A21CAF] shadow-[#C026D3]/25',
    borderHover: 'hover:border-[#C026D3]/60',
  },
  westCoastSwing: {
    headerBg: 'from-[#312E81] via-[#4338CA] to-[#4F46E5]', // Índigo Urbano
    badgeBg: 'bg-indigo-950/65 text-indigo-100 border-indigo-300/30',
    iconText: 'text-indigo-400',
    pillDatas: 'bg-indigo-500/10 border-indigo-500/30 text-indigo-200',
    btnBg: 'bg-[#4F46E5] hover:bg-[#4338CA] shadow-[#4F46E5]/25',
    borderHover: 'hover:border-[#4F46E5]/60',
  },
  calypso: {
    headerBg: 'from-[#164E63] via-[#0E7490] to-[#0891B2]', // Ciano Tropical
    badgeBg: 'bg-cyan-950/65 text-cyan-100 border-cyan-300/30',
    iconText: 'text-cyan-400',
    pillDatas: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200',
    btnBg: 'bg-[#0891B2] hover:bg-[#0E7490] shadow-[#0891B2]/25',
    borderHover: 'hover:border-[#0891B2]/60',
  },
  ballet: {
    headerBg: 'from-[#9D174D] via-[#BE185D] to-[#EC4899]', // Rosa Clássico / Rosé
    badgeBg: 'bg-pink-950/65 text-pink-100 border-pink-300/30',
    iconText: 'text-pink-400',
    pillDatas: 'bg-pink-500/10 border-pink-500/30 text-pink-200',
    btnBg: 'bg-[#EC4899] hover:bg-[#DB2777] shadow-[#EC4899]/25',
    borderHover: 'hover:border-[#EC4899]/60',
  },
  tango: {
    headerBg: 'from-[#7F1D1D] via-[#991B1B] to-[#DC2626]', // Vermelho Escarlate
    badgeBg: 'bg-red-950/65 text-red-100 border-red-300/30',
    iconText: 'text-red-400',
    pillDatas: 'bg-red-500/10 border-red-500/30 text-red-200',
    btnBg: 'bg-[#DC2626] hover:bg-[#B91C1C] shadow-[#DC2626]/25',
    borderHover: 'hover:border-[#DC2626]/60',
  },
  valsa: {
    headerBg: 'from-[#0C4A6E] via-[#0369A1] to-[#0284C7]', // Azul Celeste
    badgeBg: 'bg-sky-950/65 text-sky-100 border-sky-300/30',
    iconText: 'text-sky-400',
    pillDatas: 'bg-sky-500/10 border-sky-500/30 text-sky-200',
    btnBg: 'bg-[#0284C7] hover:bg-[#0369A1] shadow-[#0284C7]/25',
    borderHover: 'hover:border-[#0284C7]/60',
  },
  country: {
    headerBg: 'from-[#78350F] via-[#854D0E] to-[#A16207]', // Bronze / Couro
    badgeBg: 'bg-yellow-950/65 text-yellow-100 border-yellow-300/30',
    iconText: 'text-yellow-400',
    pillDatas: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-200',
    btnBg: 'bg-[#A16207] hover:bg-[#854D0E] shadow-[#A16207]/25',
    borderHover: 'hover:border-[#A16207]/60',
  },
  zouk: {
    headerBg: 'from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB]', // Azul Royal
    badgeBg: 'bg-blue-950/65 text-blue-100 border-blue-300/30',
    iconText: 'text-blue-400',
    pillDatas: 'bg-blue-500/10 border-blue-500/30 text-blue-200',
    btnBg: 'bg-[#2563EB] hover:bg-[#1D4ED8] shadow-[#2563EB]/25',
    borderHover: 'hover:border-[#2563EB]/60',
  },
  combo: {
    headerBg: 'from-[#4A041C] via-[#880E4F] to-[#D81B60]', // Vinho & Pink Oficial do Studio
    badgeBg: 'bg-pink-950/65 text-pink-100 border-pink-300/30',
    iconText: 'text-[#D81B60]',
    pillDatas: 'bg-pink-500/10 border-pink-500/30 text-pink-200',
    btnBg: 'bg-[#D81B60] hover:bg-[#AD1457] shadow-[#D81B60]/25',
    borderHover: 'hover:border-[#D81B60]/60',
  },
  padrao: {
    headerBg: 'from-[#4A041C] via-[#880E4F] to-[#D81B60]',
    badgeBg: 'bg-black/35 text-pink-100 border-white/15',
    iconText: 'text-[#D81B60]',
    pillDatas: 'bg-pink-500/10 border-pink-500/30 text-pink-200',
    btnBg: 'bg-[#D81B60] hover:bg-[#AD1457] shadow-[#D81B60]/25',
    borderHover: 'hover:border-[#D81B60]/60',
  },
};

function obterTemaEstilo(curso) {
  const textoBusca = `${curso.titulo || ''} ${curso.frente || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (textoBusca.includes('combo')) return ESTILOS_CORES.combo;
  if (textoBusca.includes('forro')) return ESTILOS_CORES.forro;
  if (textoBusca.includes('bolero')) return ESTILOS_CORES.bolero;
  if (textoBusca.includes('salsa')) return ESTILOS_CORES.salsa;
  if (textoBusca.includes('bachata')) return ESTILOS_CORES.bachata;
  if (textoBusca.includes('samba')) return ESTILOS_CORES.samba;
  if (textoBusca.includes('rock') || textoBusca.includes('soltinho')) return ESTILOS_CORES.rockSoltinho;
  if (textoBusca.includes('brega')) return ESTILOS_CORES.brega;
  if (textoBusca.includes('west') || textoBusca.includes('swing')) return ESTILOS_CORES.westCoastSwing;
  if (textoBusca.includes('calypso')) return ESTILOS_CORES.calypso;
  if (textoBusca.includes('ballet') || textoBusca.includes('bale')) return ESTILOS_CORES.ballet;
  if (textoBusca.includes('tango')) return ESTILOS_CORES.tango;
  if (textoBusca.includes('valsa')) return ESTILOS_CORES.valsa;
  if (textoBusca.includes('country')) return ESTILOS_CORES.country;
  if (textoBusca.includes('zouk')) return ESTILOS_CORES.zouk;

  return ESTILOS_CORES.padrao;
}

// Mapeamento de ícones por Modalidade (Tipo de Curso)
function obterIconeModalidade(curso) {
  const mod = `${curso.tipoLabel || ''} ${curso.tipo || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (mod.includes('ferias')) return Sun;
  if (mod.includes('intensivo')) return Flame;
  if (mod.includes('workshop') || mod.includes('aulao')) return Award;
  if (mod.includes('regular') || mod.includes('turma')) return Music;
  return Sparkles;
}

// Formata o array de datas exatas (ex: ["2027-01-10", "2027-01-17", "2027-01-24"] -> "10/01, 17/01 e 24/01")
function formatarDiasEspecificos(datasAulas) {
  if (!Array.isArray(datasAulas) || datasAulas.length === 0) return null;

  const formatadas = [...datasAulas]
    .sort()
    .map((dt) => {
      const partes = dt.split('-');
      return partes.length === 3 ? `${partes[2]}/${partes[1]}` : dt;
    });

  if (formatadas.length === 1) return formatadas[0];
  const ultima = formatadas.pop();
  return `${formatadas.join(', ')} e ${ultima}`;
}

function obterClassePosicaoImagem(cardPosicao) {
  if (cardPosicao === 'contain') return 'object-contain';
  if (cardPosicao === 'top') return 'object-cover object-top';
  if (cardPosicao === 'bottom') return 'object-cover object-bottom';
  return 'object-cover object-center';
}

export default function CourseCard({ curso, onInscrever, onSelect, onClick }) {
  const navigate = useNavigate();
  const tema = obterTemaEstilo(curso);
  const IconeModalidade = obterIconeModalidade(curso);
  const diasEspecificosTexto = formatarDiasEspecificos(curso.datasAulas);
  const imagemCurso = curso.cardUrl || curso.bannerUrl;
  const classeImagem = obterClassePosicaoImagem(curso.cardPosicao);

  const handleAbrirInscricao = () => {
    const callback = onInscrever || onSelect || onClick;
    if (callback) {
      callback(curso);
    } else if (curso?.id) {
      navigate(`/inscricao/curso/${curso.id}`);
    }
  };

  return (
    <div
      className={`group relative flex flex-col justify-between rounded-2xl bg-[#18181F] border border-zinc-800/90 ${tema.borderHover} transition-all duration-300 overflow-hidden shadow-[0_14px_34px_-10px_rgba(0,0,0,0.75)] hover:shadow-[0_22px_44px_-12px_rgba(0,0,0,0.9)]`}
    >
      {/* Topo colorido dinâmico por estilo */}
      <div className={`bg-gradient-to-r ${tema.headerBg} px-5 py-3 flex items-center justify-between gap-2`}>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-white shrink-0">
          <IconeModalidade size={14} className="text-white" />
          {curso.tipoLabel || curso.tipo || 'Turma Regular'}
        </span>

        <span
          className={`px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border truncate ${tema.badgeBg}`}
        >
          {curso.frente || 'Dança de Salão'}
        </span>
      </div>

      {/* Imagem do curso com sombreado suave e sem moldura rígida */}
      {imagemCurso && (
        <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-950 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.8)]">
          <img
            src={imagemCurso}
            alt={curso.titulo}
            className={`w-full h-full ${classeImagem} group-hover:scale-105 transition-transform duration-500`}
          />
        </div>
      )}

      {/* Corpo do Card */}
      <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
        <div>
          <h3 className="text-2xl font-bold uppercase font-condensed text-white tracking-wide group-hover:text-pink-100 transition">
            {curso.titulo}
          </h3>

          <div className="mt-4 space-y-2 text-xs text-zinc-300">
            <p className="flex items-center gap-2">
              <User size={14} className={`${tema.iconText} shrink-0`} />
              <span>
                <strong className="text-zinc-400 font-semibold">Prof(s):</strong>{' '}
                {curso.professoresNomes || 'Equipe No Compasso'}
              </span>
            </p>

            <p className="flex items-center gap-2">
              <Calendar size={14} className={`${tema.iconText} shrink-0`} />
              <span>
                <strong className="text-zinc-400 font-semibold">Data:</strong>{' '}
                {curso.dataInfo} ({curso.horaInicio || '19:00'} às {curso.horarioFim || '21:00'})
              </span>
            </p>

            {/* Dias exatos do curso caso tenha duração específica */}
            {diasEspecificosTexto && (
              <div className={`mt-2 px-3 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 ${tema.pillDatas}`}>
                <span>🗓️ Dias do curso: <strong>{diasEspecificosTexto}</strong></span>
              </div>
            )}
          </div>

          {/* Caixas de Duração */}
          <div className="grid grid-cols-2 gap-3 mt-5">
            <div className="rounded-xl bg-[#121217] border border-zinc-800 p-3 flex items-center gap-2.5 shadow-[0_6px_16px_-6px_rgba(0,0,0,0.7)]">
              <Clock size={16} className={`${tema.iconText} shrink-0`} />
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  Aula
                </span>
                <span className="text-xs font-bold text-white">
                  {curso.duracaoAula || '1h00'}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#121217] border border-zinc-800 p-3 flex items-center gap-2.5 shadow-[0_6px_16px_-6px_rgba(0,0,0,0.7)]">
              <Hourglass size={16} className={`${tema.iconText} shrink-0`} />
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  Duração Total
                </span>
                <span className="text-xs font-bold text-white">
                  {curso.duracaoTotal || 'Mensal'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Parte inferior com mini prévia discreta no topo, investimento e botão */}
        <div className="pt-4 border-t border-zinc-800/80 space-y-3">
          {imagemCurso && (
            <div className="flex items-center gap-2 rounded-xl bg-[#121217]/90 px-2.5 py-1.5 shadow-[0_8px_18px_-8px_rgba(0,0,0,0.75)]">
              <img
                src={imagemCurso}
                alt={`Prévia ${curso.titulo}`}
                className={`w-10 h-7 rounded-md ${classeImagem} shrink-0 shadow-[0_4px_12px_rgba(0,0,0,0.75)]`}
              />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 truncate">
                {curso.frente || 'Turma'} • {curso.tipoLabel || curso.tipo || 'Regular'}
              </span>
            </div>
          )}

          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Investimento
              </span>
              <span className="text-2xl font-bold font-condensed text-white">
                R$ {Number(curso.valor || 0).toFixed(2).replace('.', ',')}
              </span>
            </div>

            <button
              type="button"
              onClick={handleAbrirInscricao}
              className={`inline-flex items-center gap-1.5 rounded-xl ${tema.btnBg} px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition cursor-pointer`}
            >
              Inscrever-se <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
