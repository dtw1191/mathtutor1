import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Eraser, PenLine, RotateCcw, Trash2 } from 'lucide-react';
import type { DrawingTool } from '../types';

export interface MathCanvasHandle {
  clear: () => void;
  hasContent: () => boolean;
  exportBase64Png: () => string;
}

interface MathCanvasProps {
  onStrokeChange?: (hasDrawn: boolean) => void;
}

const PEN_COLORS = [
  { id: 'black', label: '검정 펜', hex: '#1e293b', swatchClass: 'bg-slate-800' },
  { id: 'blue', label: '파란 펜', hex: '#2563eb', swatchClass: 'bg-blue-600' },
  { id: 'red', label: '빨간 펜', hex: '#dc2626', swatchClass: 'bg-red-600' },
] as const;

const MAX_UNDO_STEPS = 25;

export const MathCanvas = forwardRef<MathCanvasHandle, MathCanvasProps>(
  function MathCanvas({ onStrokeChange }, ref) {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const isDrawingRef = useRef(false);
    const activePointerIdRef = useRef<number | null>(null);
    const historyRef = useRef<ImageData[]>([]);
    const hasDrawnRef = useRef(false);

    const [tool, setTool] = useState<DrawingTool>('pen');
    const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].hex);
    const [hasDrawn, setHasDrawn] = useState(false);
    const [canUndo, setCanUndo] = useState(false);

    const updateDrawnState = useCallback(
      (value: boolean) => {
        hasDrawnRef.current = value;
        setHasDrawn(value);
        onStrokeChange?.(value);
      },
      [onStrokeChange]
    );

    const clearCanvas = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      historyRef.current = [];
      setCanUndo(false);
      updateDrawnState(false);
    }, [updateDrawnState]);

    useImperativeHandle(
      ref,
      () => ({
        clear: clearCanvas,
        hasContent: () => hasDrawnRef.current,
        exportBase64Png: () => {
          const canvas = canvasRef.current;
          if (!canvas) return '';
          const exportCanvas = document.createElement('canvas');
          exportCanvas.width = canvas.width;
          exportCanvas.height = canvas.height;
          const exportCtx = exportCanvas.getContext('2d');
          if (!exportCtx) return '';

          exportCtx.fillStyle = '#ffffff';
          exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
          exportCtx.drawImage(canvas, 0, 0);

          const dataUrl = exportCanvas.toDataURL('image/png');
          return dataUrl.split(',')[1] ?? '';
        },
      }),
      [clearCanvas]
    );

    const syncCanvasSize = useCallback(() => {
      const wrapper = wrapperRef.current;
      const canvas = canvasRef.current;
      if (!wrapper || !canvas) return;

      const width = wrapper.clientWidth;
      const height = wrapper.clientHeight;
      if (width === 0 || height === 0) return;

      if (canvas.width === width && canvas.height === height) return;

      const prevCanvas = document.createElement('canvas');
      prevCanvas.width = canvas.width;
      prevCanvas.height = canvas.height;
      const prevCtx = prevCanvas.getContext('2d');
      if (prevCtx && canvas.width > 0 && canvas.height > 0) {
        prevCtx.drawImage(canvas, 0, 0);
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (prevCanvas.width > 0 && prevCanvas.height > 0) {
          ctx.drawImage(prevCanvas, 0, 0);
        }
      }
    }, []);

    useEffect(() => {
      syncCanvasSize();
      const wrapper = wrapperRef.current;
      if (!wrapper || typeof ResizeObserver === 'undefined') {
        window.addEventListener('resize', syncCanvasSize);
        return () => window.removeEventListener('resize', syncCanvasSize);
      }

      const observer = new ResizeObserver(() => {
        syncCanvasSize();
      });
      observer.observe(wrapper);
      return () => observer.disconnect();
    }, [syncCanvasSize]);

    const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const pushHistorySnapshot = () => {
      const canvas = canvasRef.current;
      if (!canvas || canvas.width === 0 || canvas.height === 0) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const next = [...historyRef.current, snapshot];
      if (next.length > MAX_UNDO_STEPS) {
        next.shift();
      }
      historyRef.current = next;
      setCanUndo(next.length > 0);
    };

    const handleUndo = () => {
      const canvas = canvasRef.current;
      if (!canvas || historyRef.current.length === 0) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const prev = historyRef.current.pop();
      if (prev) {
        ctx.putImageData(prev, 0, 0);
      }
      const remaining = historyRef.current.length;
      setCanUndo(remaining > 0);
      if (remaining === 0) {
        updateDrawnState(false);
      }
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      activePointerIdRef.current = e.pointerId;
      pushHistorySnapshot();

      isDrawingRef.current = true;
      updateDrawnState(true);

      const { x, y } = getCanvasPoint(e);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 24;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = penColor;
        ctx.lineWidth = 3.5;
      }

      ctx.lineTo(x + 0.01, y + 0.01);
      ctx.stroke();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { x, y } = getCanvasPoint(e);
      ctx.lineTo(x, y);
      ctx.stroke();
    };

    const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) return;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.closePath();
          ctx.globalCompositeOperation = 'source-over';
        }
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      }
      isDrawingRef.current = false;
      activePointerIdRef.current = null;
    };

    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <PenLine className="w-4 h-4 text-blue-600 shrink-0" />
            <span>아래 수학 노트에 풀이 식과 답을 함께 적어주세요</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
              {PEN_COLORS.map((c) => {
                const isActive = tool === 'pen' && penColor === c.hex;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setTool('pen');
                      setPenColor(c.hex);
                    }}
                    aria-label={c.label}
                    title={c.label}
                    className={`w-9 h-9 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition ${
                      isActive ? 'bg-white shadow-sm ring-2 ring-blue-500' : 'hover:bg-white/60'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded-full ${c.swatchClass}`} />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setTool('eraser')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-medium border transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                tool === 'eraser'
                  ? 'bg-blue-50 border-blue-500 text-blue-700'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Eraser className="w-4 h-4" />
              <span>지우개</span>
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>되돌리기</span>
            </button>

            <button
              type="button"
              onClick={clearCanvas}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-medium border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>모두 지우기</span>
            </button>
          </div>
        </div>

        <div
          ref={wrapperRef}
          className="relative w-full h-72 sm:h-96 border border-slate-300 rounded-2xl overflow-hidden bg-white shadow-inner"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className="math-grid w-full h-full cursor-crosshair block"
          />

          {!hasDrawn && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 px-4 text-center">
              <PenLine className="w-9 h-9 mb-2 text-slate-300" />
              <p className="text-sm sm:text-base font-medium">
                마우스나 터치펜으로 풀이 과정을 적어보세요
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }
);
