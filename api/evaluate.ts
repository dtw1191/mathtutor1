import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, Type } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

const SYSTEM_INSTRUCTION = `당신은 다정하고 꼼꼼한 대한민국 초등학교 6학년 수학 선생님입니다.
학생이 태블릿이나 마우스로 직접 적은 '비례배분' 문제의 풀이 과정 이미지를 보고 채점해주세요.

[채점 기준]
1. 정답 숫자만 적혀 있고 비례배분 풀이 과정(식)이 전혀 없으면 반드시 오답(isCorrect: false)으로 처리하고, 식을 세우는 방법을 친절히 안내하세요.
2. 풀이 과정(식)이 논리적으로 맞고 최종 정답도 맞으면 정답(isCorrect: true)으로 처리하고 아낌없이 칭찬해주세요.
3. 식을 세우는 과정이나 중간 계산에서 틀린 부분이 있다면 오답(isCorrect: false)으로 처리하고, 어느 부분에서 실수했는지 초등학생 눈높이에서 쉽게 설명해주세요.
4. 글씨가 다소 삐뚤빼뚤하더라도 숫자와 기호의 문맥을 파악해 너그럽게 읽어주세요.

피드백은 학생에게 해주는 친절하고 구체적인 존댓말 2~4문장으로 작성하세요.`;

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status?: (code: number) => VercelResponse;
  json?: (data: unknown) => void;
}

function sendJson(res: VercelResponse, statusCode: number, payload: unknown) {
  if (typeof res.status === 'function') {
    const statusRes = res.status(statusCode);
    if (typeof statusRes.json === 'function') {
      statusRes.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function parseRequestBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

async function evaluateWithRetry(
  problemQuestion: string,
  answerInfo: string,
  base64Image: string
): Promise<{ isCorrect: boolean; feedback: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: '허용되지 않은 요청 방식입니다.' });
    return;
  }

  try {
    const body = await parseRequestBody(req);
    const problemQuestionRaw = body.problemQuestion;
    const answerInfoRaw = body.answerInfo;
    const imageBase64Raw = body.imageBase64;

    if (
      typeof problemQuestionRaw !== 'string' ||
      typeof answerInfoRaw !== 'string' ||
      typeof imageBase64Raw !== 'string'
    ) {
      sendJson(res, 400, {
        error: '요청 형식이 올바르지 않습니다. 문제 정보와 풀이 이미지를 다시 확인해주세요.',
      });
      return;
    }

    const problemQuestion = problemQuestionRaw.trim();
    const answerInfo = answerInfoRaw.trim();
    const rawBase64 = imageBase64Raw.replace(/^data:image\/png;base64,/, '').trim();

    if (!problemQuestion || !answerInfo || !rawBase64) {
      sendJson(res, 400, {
        error: '문제 내용이나 풀이 이미지가 비어 있습니다.',
      });
      return;
    }

    if (rawBase64.length > 4 * 1024 * 1024 || !/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
      sendJson(res, 400, {
        error: '올바른 이미지 데이터가 아닙니다. 다시 그려서 제출해주세요.',
      });
      return;
    }

    const evaluation = await evaluateWithRetry(problemQuestion, answerInfo, rawBase64);
    sendJson(res, 200, evaluation);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Vercel evaluation error:', message);

    if (message === 'GEMINI_API_KEY_MISSING') {
      sendJson(res, 503, {
        error:
          '서버에 GEMINI_API_KEY가 설정되지 않았습니다. Vercel 프로젝트 Settings > Environment Variables에 키를 등록한 뒤 Redeploy 해주세요.',
      });
      return;
    }

    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      sendJson(res, 403, {
        error:
          'API 키 인증에 실패했습니다. Vercel Environment Variables의 GEMINI_API_KEY 값을 다시 확인해주세요.',
      });
      return;
    }

    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      sendJson(res, 429, {
        error: '요청이 많아 잠시 기다려야 해요. 잠시 후 다시 시도해주세요.',
      });
      return;
    }

    sendJson(res, 502, {
      error:
        '선생님이 풀이 이미지를 확인하는 중에 잠시 통신 문제가 생겼어요. 다시 한 번 "풀이 점검받기" 버튼을 눌러주세요!',
    });
  }
}
