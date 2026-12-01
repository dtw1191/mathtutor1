import { useEffect, useRef, useState } from 'react';
import { Lightbulb, SearchCheck } from 'lucide-react';
import type { ProblemItem, StageData } from '../types';
import { MathCanvas, type MathCanvasHandle } from './MathCanvas';

interface StudyScreenProps {
  stage: StageData;
  problem: ProblemItem;
  problemIndex: number;
  isSubmitting: boolean;
  onSubmitSolution: (imageBase64: string) => void;
  onEmptySubmit: () => void;
}

export function StudyScreen({
  stage,
  problem,
  problemIndex,
  isSubmitting,
  onSubmitSolution,
  onEmptySubmit,
}: StudyScreenProps) {
  const canvasRef = useRef<MathCanvasHandle>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    setShowHint(false);
    canvasRef.current?.clear();
  }, [stage.stage, problemIndex]);

  const handleCheckClick = () => {
    if (!canvasRef.current?.hasContent()) {
      onEmptySubmit();
      return;
    }
    const base64Png = canvasRef.current.exportBase64Png();
    if (!base64Png) {
      onEmptySubmit();
      return;
    }
    onSubmitSolution(base64Png);
  };

  return (
    <main className="flex-1 flex flex-col p-5 sm:p-8 gap-6 bg-white">
      <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-800">
            <span>{stage.title}</span>
            <span aria-hidden="true" className="text-amber-400">
              ·
            </span>
            <span className="tabular-nums text-amber-700 font-medium">
              문제 {problemIndex + 1} / {stage.problems.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowHint((prev) => !prev)}
            aria-expanded={showHint}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-amber-100/70 text-amber-800 border border-amber-300 text-xs sm:text-sm font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Lightbulb className="w-4 h-4 text-amber-600" />
            <span>{showHint ? '힌트 닫기' : '힌트 보기'}</span>
          </button>
        </div>

        <p className="text-lg sm:text-xl font-bold text-slate-900 leading-relaxed break-keep">
          {problem.q}
        </p>

        {showHint && (
          <div className="mt-4 p-4 bg-white border border-amber-200 rounded-xl text-sm text-slate-700 leading-relaxed">
            <span className="font-bold text-amber-700 mr-1.5">선생님의 힌트:</span>
            <span>{problem.hint}</span>
          </div>
        )}
      </div>

      <MathCanvas ref={canvasRef} />

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-slate-100">
        <p className="text-xs sm:text-sm text-slate-500 text-center sm:text-left">
          식 없이 답만 적으면 오답 처리될 수 있어요. 비례배분 식과 계산 과정을 꼭 적어주세요.
        </p>

        <button
          type="button"
          onClick={handleCheckClick}
          disabled={isSubmitting}
          className="w-full sm:w-auto min-h-[48px] px-7 py-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-white font-jua text-lg sm:text-xl rounded-xl shadow-sm transition flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <SearchCheck className="w-5 h-5" />
          <span>풀이 점검받기</span>
        </button>
      </div>
    </main>
  );
}
