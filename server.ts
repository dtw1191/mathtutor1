import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const SYSTEM_INSTRUCTION = `당신은 다정하고 꼼꼼한 대한민국 초등학교 6학년 수학 선생님입니다.
학생이 태블릿이나 마우스로 직접 적은 '비례배분' 문제의 풀이 과정 이미지를 보고 채점해주세요.

[채점 기준]
1. 정답 숫자만 적혀 있고 비례배분 풀이 과정(식)이 전혀 없으면 반드시 오답(isCorrect: false)으로 처리하고, 식을 세우는 방법을 친절히 안내하세요.
2. 풀이 과정(식)이 논리적으로 맞고 최종 정답도 맞으면 정답(isCorrect: true)으로 처리하고 아낌없이 칭찬해주세요.
3. 식을 세우는 과정이나 중간 계산에서 틀린 부분이 있다면 오답(isCorrect: false)으로 처리하고, 어느 부분에서 실수했는지 초등학생 눈높이에서 쉽게 설명해주세요.
4. 글씨가 다소 삐뚤빼뚤하더라도 숫자와 기호의 문맥을 파악해 너그럽게 읽어주세요.

피드백은 학생에게 해주는 친절하고 구체적인 존댓말 2~4문장으로 작성하세요.`;

let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

async function evaluateWithRetry(
  problemQuestion: string,
  answerInfo: string,
  base64Image: string
): Promise<{ isCorrect: boolean; feedback: string }> {
  const ai = getAiClient();
  const userPrompt = `[문제]: ${problemQuestion}
[참고 정답 및 풀이]: ${answerInfo}

위 문제에 대해 학생이 첨부한 이미지 속 풀이 과정과 답을 점검해주세요.`;

  const delays = [1000, 2000, 4000];
  let lastError: unknown;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            { text: userPrompt },
            {
              inlineData: {
                mimeType: 'image/png',
                data: base64Image,
              },
            },
          ],
        },
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isCorrect: {
                type: Type.BOOLEAN,
                description: '풀이 과정과 정답이 모두 올바른지 여부',
              },
              feedback: {
                type: Type.STRING,
                description: '학생에게 전달할 친절하고 구체적인 피드백 메시지 (존댓말, 2~4문장)',
              },
            },
            required: ['isCorrect', 'feedback'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response from Gemini API');
      }

      const parsed = JSON.parse(rawText) as { isCorrect?: unknown; feedback?: unknown };
      if (typeof parsed.isCorrect !== 'boolean' || typeof parsed.feedback !== 'string') {
        throw new Error('Invalid JSON structure from Gemini API');
      }

      return {
        isCorrect: parsed.isCorrect,
        feedback: parsed.feedback,
      };
    } catch (error) {
      lastError = error;
      const errMessage = error instanceof Error ? error.message : String(error);
      if (
        errMessage === 'GEMINI_API_KEY_MISSING' ||
        errMessage.includes('API_KEY_INVALID') ||
        errMessage.includes('PERMISSION_DENIED')
      ) {
        throw error;
      }
      if (attempt < delays.length) {
        await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/evaluate', async (req, res) => {
    try {
      const body = req.body as {
        problemQuestion?: unknown;
        answerInfo?: unknown;
        imageBase64?: unknown;
      };

      if (
        typeof body?.problemQuestion !== 'string' ||
        typeof body?.answerInfo !== 'string' ||
        typeof body?.imageBase64 !== 'string'
      ) {
        res.status(400).json({
          error: '요청 형식이 올바르지 않습니다. 문제 정보와 풀이 이미지를 다시 확인해주세요.',
        });
        return;
      }

      const problemQuestion = body.problemQuestion.trim();
      const answerInfo = body.answerInfo.trim();
      const rawBase64 = body.imageBase64.replace(/^data:image\/png;base64,/, '').trim();

      if (!problemQuestion || !answerInfo || !rawBase64) {
        res.status(400).json({
          error: '문제 내용이나 풀이 이미지가 비어 있습니다.',
        });
        return;
      }

      if (rawBase64.length > 8 * 1024 * 1024 || !/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
        res.status(400).json({
          error: '올바른 이미지 데이터가 아닙니다. 다시 그려서 제출해주세요.',
        });
        return;
      }

      const evaluation = await evaluateWithRetry(problemQuestion, answerInfo, rawBase64);
      res.json(evaluation);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Gemini evaluation error:', message);

      if (message === 'GEMINI_API_KEY_MISSING') {
        res.status(503).json({
          error:
            'AI 채점 서버의 API 키가 설정되지 않았습니다. Settings > Secrets에서 GEMINI_API_KEY를 확인해주세요.',
        });
        return;
      }

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'API 키 인증에 실패했습니다. Settings > Secrets에서 GEMINI_API_KEY를 다시 확인해주세요.',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '요청이 많아 잠시 기다려야 해요. 잠시 후 다시 시도해주세요.',
        });
        return;
      }

      res.status(502).json({
        error:
          '선생님이 풀이 이미지를 확인하는 중에 잠시 통신 문제가 생겼어요. 다시 한 번 "풀이 점검받기" 버튼을 눌러주세요!',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
