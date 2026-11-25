import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { ENV } from '../config/env';

const router = Router();
const contextSchema = z.object({
  period: z.string().max(20),
  revenue: z.number().nonnegative().finite(),
  orderCount: z.number().int().nonnegative(),
  stock: z.array(z.object({ name: z.string().max(80), stock: z.number().finite(), threshold: z.number().finite(), cost: z.number().nonnegative().finite(), price: z.number().nonnegative().finite() })).max(40),
  topSellers: z.array(z.object({ name: z.string().max(80), units: z.number().nonnegative().finite(), revenue: z.number().nonnegative().finite() })).max(5),
  slowMovers: z.array(z.object({ name: z.string().max(80), stock: z.number().nonnegative().finite(), cost: z.number().nonnegative().finite() })).max(10),
  thinMargins: z.array(z.object({ name: z.string().max(80), margin: z.number().finite() })).max(5),
});

const requestsByIp = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 12;

router.post('/business-suggestions', async (req: Request, res: Response) => {
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const current = requestsByIp.get(ip);
  if (!current || current.resetAt <= now) {
    requestsByIp.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else if (current.count >= MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({ error: 'Suggestion limit reached. Try again later.' });
  } else {
    current.count += 1;
  }

  if (!ENV.GROQ_API_KEY) {
    return res.status(503).json({ error: 'AI suggestions are not configured. Add GROQ_API_KEY to the backend environment.' });
  }

  const parsed = contextSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid business summary.' });

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ENV.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        temperature: 0.4,
        max_completion_tokens: 900,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'You are a practical business coach for a small Indian retail shop. Use only the provided anonymized figures. Never invent facts, guarantee outcomes, or recommend changing prices without owner review. Return JSON exactly as {"suggestions":[{"category":"INVENTORY|GROW SALES|FREE UP CASH|PROTECT MARGIN|OPERATIONS","title":"short action","detail":"one evidence-based sentence","automation":"one realistic AI automation idea that requires owner approval","impact":"short metric or label","tone":"amber|green|blue"}]}. Give 2 to 4 specific useful suggestions, prioritizing urgent stock and clear measurable opportunities. If data is sparse, say what data to record. Keep language simple.',
          },
          { role: 'user', content: JSON.stringify(parsed.data) },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      const status = response.status;
      return res.status(status === 429 ? 503 : 502).json({ error: status === 429 ? 'The AI service is busy. Try again shortly.' : 'Could not generate suggestions right now.' });
    }
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return res.status(502).json({ error: 'The AI service returned an empty response.' });
    const output = JSON.parse(content) as { suggestions?: unknown };
    const suggestionsSchema = z.object({ suggestions: z.array(z.object({
      category: z.string().max(32),
      title: z.string().min(1).max(100),
      detail: z.string().min(1).max(280),
      automation: z.string().min(1).max(280),
      impact: z.string().min(1).max(60),
      tone: z.enum(['amber', 'green', 'blue']),
    })).min(1).max(4) });
    const safeOutput = suggestionsSchema.safeParse(output);
    if (!safeOutput.success) return res.status(502).json({ error: 'The AI service returned suggestions in an unexpected format.' });
    return res.json(safeOutput.data);
  } catch {
    return res.status(502).json({ error: 'Could not generate suggestions right now.' });
  }
});

export default router;
