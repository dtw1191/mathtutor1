import { useEffect, useState } from 'react';
import { Check, PencilRuler, RotateCcw } from 'lucide-react';
import { CompletionScreen } from './components/CompletionScreen';
import { FeedbackModal } from './components/FeedbackModal';
import { StartScreen } from './components/StartScreen';
import { StudyScreen } from './components/StudyScreen';
import { STAGES_DATA } from './data/problems';
import type { AppScreen, EvaluationResponse } from './types';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('start');
  const [studentName, setStudentName] = useState('');
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState<EvaluationResponse | null>(null);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const handleStart = (name: string) => {
    setStudentName(name);
    setCurrentStageIndex(0);
    setCurrentProblemIndex(0);
    setScreen('study');
  };

  const handleSubmitSolution = async (imageBase64: string) => {
    const currentStage = STAGES_DATA[currentStageIndex];
    const currentProblem = currentStage.problems[currentProblemIndex];

    setModalOpen(true);
    setIsEvaluating(true);
    setEvaluationResult(null);
    setEvaluationError(null);

    try {
      const response = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemQuestion: currentProblem.q,
          answerInfo: currentProblem.answerInfo,
          imageBase64,
        }),
      });

      const rawText = await response.text();
      let payload: (Partial<EvaluationResponse> & { error?: string }) | null = null;
      try {
        payload = rawText
          ? (JSON.parse(rawText) as Partial<EvaluationResponse> & { error?: string })
          : null;
      } catch {
        payload = null;
      }

      if (!response.ok || !payload) {
        throw new Error(
          payload?.error ||
            '선생님이 풀이 이미지를 확인하는 중에 문제가 발생했어요. 잠시 후 다시 시도해주세요.'
        );
      }

      if (typeof payload.isCorrect !== 'boolean' || typeof payload.feedback !== 'string') {
        throw new Error('채점 결과를 읽는 데 실패했습니다. 다시 한 번 시도해주세요.');
      }

      setEvaluationResult({
        isCorrect: payload.isCorrect,
        feedback: payload.feedback,
      });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : '통신 중 문제가 발생했어요. 다시 시도해주세요.';
      setEvaluationError(msg);
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleModalAction = () => {
    setModalOpen(false);
    if (!evaluationResult) return;

    if (evaluationResult.isCorrect) {
      if (currentStageIndex < STAGES_DATA.length - 1) {
        setCurrentStageIndex((prev) => prev + 1);
        setCurrentProblemIndex(0);
      } else {
        setScreen('completion');
      }
    } else {
      const stageProblems = STAGES_DATA[currentStageIndex].problems;
      if (stageProblems.length > 1) {
        setCurrentProblemIndex((prev) => (prev + 1) % stageProblems.length);
      }
      setToastMsg('같은 단계의 새로운 문제를 준비했어요! 다시 도전해 보세요.');
    }
  };

  const handleRestart = () => {
    setCurrentStageIndex(0);
    setCurrentProblemIndex(0);
    setEvaluationResult(null);
    setEvaluationError(null);
    setModalOpen(false);
    setScreen('start');
  };

  const completedCount =
    screen === 'completion' ? STAGES_DATA.length : currentStageIndex;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[640px]">
        <header className="bg-white border-b border-slate-200 px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <PencilRuler className="w-6 h-6 text-blue-600" />
            <h1 className="font-jua text-xl sm:text-2xl text-slate-900 whitespace-nowrap">
              초6 수학 · 비례배분 마스터
            </h1>
          </div>

          {screen !== 'start' && (
            <div
              aria-label="학습 단계 진행률"
              className="flex items-center gap-1.5 sm:gap-2"
            >
              {STAGES_DATA.map((stage, idx) => {
                const isDone = idx < completedCount;
                const isCurrent = screen === 'study' && idx === currentStageIndex;
                return (
                  <div
                    key={stage.stage}
                    title={stage.title}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold tabular-nums transition ${
                      isDone
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                        ? 'bg-blue-600 text-white ring-2 ring-blue-200'
                        : 'bg-slate-100 text-slate-400 border border-slate-200'
                    }`}
                  >
                    {isDone ? <Check className="w-4 h-4" /> : stage.stage}
                  </div>
                );
              })}
            </div>
          )}

          {screen !== 'start' && (
            <div className="flex items-center gap-3 text-sm shrink-0">
              <span className="font-bold text-slate-700 whitespace-nowrap">
                {studentName} 학생
              </span>
              <button
                type="button"
                onClick={handleRestart}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 text-xs font-medium transition flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>처음으로</span>
              </button>
            </div>
          )}
        </header>

        {screen === 'start' && (
          <StartScreen initialName={studentName} onStart={handleStart} />
        )}

        {screen === 'study' && (
          <StudyScreen
            stage={STAGES_DATA[currentStageIndex]}
            problem={STAGES_DATA[currentStageIndex].problems[currentProblemIndex]}
            problemIndex={currentProblemIndex}
            isSubmitting={isEvaluating}
            onSubmitSolution={handleSubmitSolution}
            onEmptySubmit={() =>
              setToastMsg('먼저 수학 노트에 풀이 과정과 답을 적어주세요!')
            }
          />
        )}

        {screen === 'completion' && (
          <CompletionScreen studentName={studentName} onRestart={handleRestart} />
        )}
      </div>

      <FeedbackModal
        isOpen={modalOpen}
        isLoading={isEvaluating}
        result={evaluationResult}
        errorMessage={evaluationError}
        currentStageIndex={currentStageIndex}
        onAction={handleModalAction}
        onCloseError={() => {
          setModalOpen(false);
          setEvaluationError(null);
        }}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-5 py-3 rounded-full text-sm font-medium shadow-lg z-50"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
