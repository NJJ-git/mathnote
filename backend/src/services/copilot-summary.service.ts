import { env } from '../config/env';
import type { CounselingSummaryResponse, CounselingType } from '../contracts';

interface SummarySourceRecord {
  title: string;
  content: string;
  type: CounselingType;
  counselingDate: string;
  scoreSummary?: string | null;
  strengths?: string | null;
  weaknesses?: string | null;
  actionItems?: string | null;
}

type SummaryResult =
  | { ok: true; data: CounselingSummaryResponse }
  | { ok: false; error: string };

const extractJson = (raw: string): CounselingSummaryResponse => {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  const candidate = jsonMatch ? jsonMatch[0] : raw;
  const parsed = JSON.parse(candidate) as CounselingSummaryResponse;

  if (
    typeof parsed.summary !== 'string' ||
    !Array.isArray(parsed.keyTrends) ||
    !Array.isArray(parsed.scoreChanges) ||
    !Array.isArray(parsed.risks) ||
    !Array.isArray(parsed.recommendedActions) ||
    typeof parsed.disclaimer !== 'string'
  ) {
    throw new Error('Invalid summary payload');
  }

  return parsed;
};

export const generateCounselingSummaryWithCopilot = async (
  records: SummarySourceRecord[]
): Promise<SummaryResult> => {
  if (!env.GITHUB_TOKEN) {
    return { ok: false, error: 'GITHUB_TOKEN 환경변수가 설정되지 않았습니다' };
  }

  try {
    const moduleName = '@github/copilot-sdk';
    const sdk = (await import(moduleName)) as {
      CopilotClient: new (options: Record<string, unknown>) => {
        start: () => Promise<void>;
        stop: () => Promise<void>;
        createSession: (config: Record<string, unknown>) => Promise<{
          sendAndWait: (
            options: Record<string, unknown>,
            timeout?: number
          ) => Promise<{ data?: { content?: string }; content?: string } | undefined>;
          disconnect: () => Promise<void>;
        }>;
      };
      approveAll?: (...args: unknown[]) => unknown;
    };

    const client = new sdk.CopilotClient({
      mode: 'empty',
      gitHubToken: env.GITHUB_TOKEN,
      workingDirectory: process.cwd(),
      logLevel: 'error'
    });

    await client.start();

    const session = await client.createSession({
      model: env.COPILOT_MODEL ?? 'gpt-4o',
      onPermissionRequest: sdk.approveAll
    });

    const prompt = [
      '다음 상담기록 배열만 사용해 학생 상담 요약 JSON을 생성하세요.',
      '민감정보나 입력에 없는 정보는 절대 추가하지 마세요.',
      '반드시 JSON만 반환하세요.',
      '형식:',
      JSON.stringify({
        summary: 'string',
        keyTrends: ['string'],
        scoreChanges: ['string'],
        risks: ['string'],
        recommendedActions: ['string'],
        sourceRecordCount: records.length,
        disclaimer: '이 요약은 참고용이며 최종 판단은 담당자가 해야 합니다.'
      }),
      '상담기록:',
      JSON.stringify(records)
    ].join('\n');

    try {
      const response = await session.sendAndWait({ prompt }, 60000);
      const content = response?.data?.content ?? response?.content;

      if (!content) {
        return { ok: false, error: 'Copilot 요약 응답이 비어 있습니다' };
      }

      const parsed = extractJson(content);
      parsed.sourceRecordCount = records.length;
      return { ok: true, data: parsed };
    } finally {
      await session.disconnect();
      await client.stop();
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Copilot 요약 생성에 실패했습니다'
    };
  }
};
