import { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Sparkles } from 'lucide-react';
import { STAGES_DATA } from '../data/problems';

interface StartScreenProps {
  initialName: string;
  onStart: (studentName: string) => void;
}

export function StartScreen({ initialName, onStart }: StartScreenProps) {
  const [name, setName] = useState(initialName);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('도전할 학생의 이름을 먼저 입력해주세요.');
      return;
    }
    setErrorMsg('');
    onStart(trimmed);
  };

  return (
    <section className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 items-center bg-white">
      <div className="lg:col-span-7 flex flex-col items-start text-left">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-blue-700 mb-3">
          <BookOpen className="w-4 h-4" />
          <span>초등학교 6학년 2학기 수학</span>
          <span aria-hidden="true">·</span>
          <span>비례식과 비례배분</span>
        </div>

        <h2
          className="font-jua text-3xl sm:text-5xl text-slate-900 leading-tight mb-4"
          style={{ textWrap: 'balance' }}
        >
          비례배분 5단계 마스터 도전!
        </h2>

        <p className="text-slate-600 text-base sm:text-lg leading-relaxed max-w-xl mb-8 break-keep">
          태블릿 펜이나 마우스로 풀이 과정을 직접 적고 AI 선생님께 바로 점검받아 보세요.
          5단계를 모두 통과하면 나만의 비례배분 마스터 수료증이 발급됩니다.
        </p>

        <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4">
          <div>
            <label
              htmlFor="student-name-input"
              className="block text-sm font-bold text-slate-700 mb-2"
            >
              도전자 이름
            </label>
            <input
              id="student-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="이름을 입력하세요 (예: 김민준)"
              maxLength={12}
              autoFocus
              className="w-full min-h-[48px] px-4 py-3 text-base sm:text-lg font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white transition"
            />
            {errorMsg && (
              <p role="alert" className="mt-2 text-sm font-medium text-rose-600">
                {errorMsg}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full min-h-[52px] px-6 py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-jua text-xl rounded-xl shadow-sm transition flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>도전 시작하기</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </div>

      <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-7">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-5">
          <div>
            <p className="text-xs font-medium text-slate-500">학습 로드맵</p>
            <h3 className="font-jua text-xl text-slate-900 mt-0.5">단계별 학습 목표</h3>
          </div>
          <Sparkles className="w-5 h-5 text-amber-500" />
        </div>

        <ol className="space-y-3.5">
          {STAGES_DATA.map((stage) => (
            <li key={stage.stage} className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-xs tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                0{stage.stage}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-800">{stage.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">{stage.summary}</p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-slate-300 shrink-0 ml-auto mt-1" />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
