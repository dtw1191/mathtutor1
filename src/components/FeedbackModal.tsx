import { ArrowRight, CheckCircle2, HelpCircle, Loader2, RefreshCw } from 'lucide-react';
import type { EvaluationResponse } from '../types';

interface FeedbackModalProps {
  isOpen: boolean;
  isLoading: boolean;
  result: EvaluationResponse | null;
  errorMessage: string | null;
  currentStageIndex: number;
  onAction: () => void;
  onCloseError: () => void;
}

export function FeedbackModal({
  isOpen,
  isLoading,
  result,
  errorMessage,
  currentStageIndex,
  onAction,
  onCloseError,
}: FeedbackModalProps) {
  if (!isOpen) return null;

  const isFinalStage = currentStageIndex >= 4;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-xl border border-slate-200">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
            <h3 className="font-jua text-2xl text-slate-900 mb-1.5">
              AI 선생님이 풀이를 살펴보고 있어요
            </h3>
            <p className="text-sm text-slate-500">
              식과 계산 과정이 맞는지 꼼꼼히 확인하는 중입니다...
            </p>
          </div>
        ) : errorMessage ? (
          <div className="flex flex-col items-center text-center">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mb-4">
              <HelpCircle className="w-8 h-8" />
            </div>
            <h3 className="font-jua text-2xl text-slate-900 mb-2">
              잠시 확인이 어려웠어요
            </h3>
            <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-sm sm:text-base text-slate-700 leading-relaxed mb-5 break-keep">
              {errorMessage}
            </div>
            <button
              type="button"
              onClick={onCloseError}
              className="w-full min-h-[48px] py-3 rounded-xl font-jua text-lg text-white bg-slate-800 hover:bg-slate-900 transition"
            >
              돌아가서 다시 제출하기
            </button>
          </div>
        ) : result ? (
          <div className="flex flex-col items-center text-center">
            <div
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-4 ${
                result.isCorrect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  : 'bg-rose-50 border-rose-200 text-rose-600'
              }`}
            >
              {result.isCorrect ? (
                <CheckCircle2 className="w-8 h-8" />
              ) : (
                <HelpCircle className="w-8 h-8" />
              )}
            </div>

            <h3
              className={`font-jua text-2xl mb-3 ${
                result.isCorrect ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {result.isCorrect
                ? '정답입니다! 완벽한 풀이에요!'
                : '조금만 더 생각해 볼까요?'}
            </h3>

            <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-sm sm:text-base text-slate-700 leading-relaxed mb-6 max-h-60 overflow-y-auto break-keep">
              {result.feedback}
            </div>

            <button
              type="button"
              onClick={onAction}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-jua text-lg text-white transition flex items-center justify-center gap-2 whitespace-nowrap ${
                result.isCorrect
                  ? isFinalStage
                    ? 'bg-amber-500 hover:bg-amber-600'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {result.isCorrect ? (
                isFinalStage ? (
                  <>
                    <span>수료증 받으러 가기</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                ) : (
                  <>
                    <span>다음 단계({currentStageIndex + 2}단계)로 가기</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )
              ) : (
                <>
                  <RefreshCw className="w-5 h-5" />
                  <span>같은 단계 새 문제로 다시 풀기</span>
                </>
              )}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
