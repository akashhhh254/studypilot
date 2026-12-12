import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleAiError(res: Response, error: unknown): void {
  console.error('StudyPilot AI endpoint error:', error);
  const message = error instanceof Error ? error.message : 'Unexpected AI service error';
  const status = message.includes('403') || message.includes('PERMISSION_DENIED')
    ? 403
    : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : 500;
  res.status(status).json({
    available: Boolean(getGeminiClient()),
    error: message,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const client = getGeminiClient();
    res.json({
      available: Boolean(client),
      model: 'gemini-4-hydrogen',
    });
  });

  app.post('/api/ai/explain', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        available: false,
        error: 'Optional AI assistant is not configured in this environment. Core StudyPilot features remain fully available.',
      });
      return;
    }

    const { topic, subject, context } = req.body as {
      topic?: string;
      subject?: string;
      context?: string;
    };

    if (!topic || !topic.trim()) {
      res.status(400).json({ error: 'Topic is required.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Explain the academic topic "${topic.trim()}"${subject ? ` in the subject "${subject.trim()}"` : ''}.${context ? ` Additional student context: ${context.trim()}` : ''}`,
        config: {
          systemInstruction:
            'You are an expert university tutor. Provide a structured, accurate, concise explanation with: (1) Core Concept, (2) Key Mechanism or Formula, (3) Practical Example, and (4) Common Exam Pitfalls. Keep under 350 words. Use clear plain text headings and bullet points.',
        },
      });
      res.json({ explanation: response.text ?? '' });
    } catch (error) {
      handleAiError(res, error);
    }
  });

  app.post('/api/ai/summarize', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        available: false,
        error: 'Optional AI assistant is not configured in this environment.',
      });
      return;
    }

    const { title, content } = req.body as { title?: string; content?: string };
    if (!content || !content.trim()) {
      res.status(400).json({ error: 'Document or note text is required to summarize.' });
      return;
    }

    try {
      const clipped = content.trim().slice(0, 16000);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Summarize these study notes${title ? ` titled "${title.trim()}"` : ''}:\n\n${clipped}`,
        config: {
          systemInstruction:
            'Summarize academic notes into: (1) High-level Summary (2-3 sentences), (2) Key Definitions & Takeaways (bullet points), and (3) Active Recall Questions (3 short review prompts). Keep concise and factual based only on the provided text.',
        },
      });
      res.json({ summary: response.text ?? '' });
    } catch (error) {
      handleAiError(res, error);
    }
  });

  app.post('/api/ai/generate-quiz', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        available: false,
        error: 'Optional AI assistant is not configured in this environment.',
      });
      return;
    }

    const { subject, topic, count } = req.body as {
      subject?: string;
      topic?: string;
      count?: number;
    };

    if (!topic || !topic.trim()) {
      res.status(400).json({ error: 'Topic is required to generate quiz questions.' });
      return;
    }

    const questionCount = Math.min(Math.max(Number(count) || 4, 1), 8);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate ${questionCount} rigorous multiple-choice practice questions on "${topic.trim()}"${subject ? ` for ${subject.trim()}` : ''}. Each question must have exactly 4 distinct options, a valid correctIndex (0-3), and a concise explanation.`,
        config: {
          systemInstruction:
            'You create university-level multiple-choice practice questions with clear, unambiguous single correct answers and helpful academic explanations.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctIndex', 'explanation'],
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      res.json({ questions: Array.isArray(parsed) ? parsed : [] });
    } catch (error) {
      handleAiError(res, error);
    }
  });

  app.post('/api/ai/study-strategy', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        available: false,
        error: 'Optional AI assistant is not configured in this environment.',
      });
      return;
    }

    const { summary } = req.body as { summary?: string };
    if (!summary || !summary.trim()) {
      res.status(400).json({ error: 'Academic snapshot summary is required.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Based on this student's real academic data snapshot, recommend concrete revision priorities and study strategies:\n\n${summary.trim().slice(0, 6000)}`,
        config: {
          systemInstruction:
            'You are an academic study coach. Give specific, actionable recommendations grounded strictly in the subjects, weak quiz topics, pending syllabus items, and upcoming deadlines provided. Keep under 280 words.',
        },
      });
      res.json({ strategy: response.text ?? '' });
    } catch (error) {
      handleAiError(res, error);
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyPilot server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudyPilot server:', err);
  process.exit(1);
});
