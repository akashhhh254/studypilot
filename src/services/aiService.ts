export interface AiStatusResponse {
  available: boolean;
  model?: string;
}

export interface GeneratedQuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export async function checkAiAvailability(): Promise<AiStatusResponse> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return { available: false };
    return (await res.json()) as AiStatusResponse;
  } catch {
    return { available: false };
  }
}

async function postAiJson<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function requestTopicExplanation(params: {
  topic: string;
  subject?: string;
  context?: string;
}): Promise<string> {
  const data = await postAiJson<{ explanation: string }>('/api/ai/explain', params);
  return data.explanation;
}

export async function requestNoteSummary(params: {
  title?: string;
  content: string;
}): Promise<string> {
  const data = await postAiJson<{ summary: string }>('/api/ai/summarize', params);
  return data.summary;
}

export async function requestGeneratedQuiz(params: {
  subject?: string;
  topic: string;
  count?: number;
}): Promise<GeneratedQuizItem[]> {
  const data = await postAiJson<{ questions: GeneratedQuizItem[] }>('/api/ai/generate-quiz', params);
  return data.questions;
}

export async function requestStudyStrategy(summary: string): Promise<string> {
  const data = await postAiJson<{ strategy: string }>('/api/ai/study-strategy', { summary });
  return data.strategy;
}
