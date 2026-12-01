import { Award, CheckCircle2, RotateCcw } from 'lucide-react';
import { STAGES_DATA } from '../data/problems';

interface CompletionScreenProps {
  studentName: string;
  onRestart: () => void;
}

export function CompletionScreen({ studentName, onRestart }: CompletionScreenProps) {
  const today = new Date();
  const completionDate = `${today.getFullYear()}년 ${today.getMonth() + 1}월 ${today.getDate()}일 수료`;

  return (
    <section className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 text-center bg-gradient-to-b from-slate-50 via-white to-amber-50/40">
      <div className="w-16 h-16 rounded-2xl bg-amber-100 border border-amber-300 text-amber-600 flex items-center justify-center mb-4 animate-float-gentle">
        <Award className="w-9 h-9" />
      </div>

      <p className="text-xs sm:text-sm font-bold text-amber-700 mb-2">
        전체 5단계 완벽 마스터
      </p>

      <h2
        className="font-jua text-3xl sm:text-4xl text-slate-900 mb-3"
        style={{ textWrap: 'balance' }}
      >
        비례배분 과정 수료를 축하합니다!
      </h2>

      <p className="text-slate-600 text-base sm:text-lg max-w-lg leading-relaxed mb-8 break-keep">
        1단계 기본 문제부터 5단계 심화 응용 문제까지 모든 풀이 과정을 스스로의 힘으로
        멋지게 해결해 냈어요.
      </p>

      <div className="w-full max-w-md bg-white border-2 border-amber-300 rounded-2xl p-6 sm:p-7 shadow-sm mb-8">
        <div className="font-jua text-2xl text-amber-600 mb-1">수 료 증</div>
        <p className="text-xs sm:text-sm text-slate-500 mb-5">
          초등학교 6학년 2학기 수학 · 비례배분
        </p>

        <div className="bg-amber-50/80 border border-amber-200 rounded-xl py-3 px-4 mb-5">
          <span className="text-xs font-medium text-amber-700 block mb-0.5">성 명</span>
          <span className="font-jua text-2xl sm:text-3xl text-slate-900 tracking-wide">
            {studentName}
          </span>
          <span className="font-bold text-base sm:text-lg text-slate-700 ml-1.5">
            학생
          </span>
        </div>

        <ul className="border-t border-b border-slate-100 py-4 my-2 text-sm text-slate-700 space-y-2 text-left">
          {STAGES_DATA.map((stage) => (
            <li key={stage.stage} className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {stage.stage}단계: {stage.summary} 통과
              </span>
            </li>
          ))}
        </ul>

        <p className="text-xs text-slate-400 mt-4 tabular-nums">{completionDate}</p>
      </div>

      <button
        type="button"
        onClick={onRestart}
        className="min-h-[48px] px-7 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-jua text-xl rounded-xl shadow-sm transition flex items-center gap-2 whitespace-nowrap"
      >
        <RotateCcw className="w-5 h-5" />
        <span>처음부터 다시 도전하기</span>
      </button>
    </section>
  );
}
