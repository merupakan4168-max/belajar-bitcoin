import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Lazily initialized v1beta client required by Gemini 3.8 TTS models so server startup
// never fails or emits warnings if GEMINI_API_KEY is unset during deploy healthchecks.
let cachedApiKey = '';
let cachedTtsAi: GoogleGenAI | null = null;

function getTtsClient(apiKey: string): GoogleGenAI {
  if (!cachedTtsAi || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

// Simple bounded in-memory cache for generated WAV clips so replaying steps is instant
const MAX_TTS_CACHE = 80;
const ttsCache = new Map<string, Buffer>();

function getCachedWav(key: string): Buffer | undefined {
  const hit = ttsCache.get(key);
  if (!hit) return undefined;
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setCachedWav(key: string, wav: Buffer): void {
  if (ttsCache.size >= MAX_TTS_CACHE) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(key, wav);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message:
          'Suara Natural membutuhkan GEMINI_API_KEY di panel Secrets (AI Studio). Anda tetap bisa memakai mode Suara Browser sementara waktu.',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({
        error: 'EMPTY_TEXT',
        message: 'Teks narasi tidak boleh kosong.',
      });
      return;
    }

    const clippedText = rawText.slice(0, 3500);
    const cached = getCachedWav(clippedText);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(cached);
      return;
    }

    try {
      const ttsAi = getTtsClient(apiKey);
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: clippedText,
                speechMetadata: {
                  style:
                    'Warm, calm, articulate Indonesian teacher explaining technical concepts clearly at a steady pace.',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: 'EMPTY_AUDIO_RESPONSE',
          message:
            'Server suara tidak mengembalikan data audio. Silakan coba lagi atau gunakan Suara Browser.',
        });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      setCachedWav(clippedText, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(wavBuffer);
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : 'Kesalahan tidak diketahui';
      const statusHint =
        detail.includes('API_KEY') || detail.includes('401') || detail.includes('403')
          ? 401
          : 502;
      res.status(statusHint).json({
        error: 'TTS_UPSTREAM_ERROR',
        message:
          statusHint === 401
            ? 'GEMINI_API_KEY tidak valid atau belum aktif di Secrets. Gunakan Suara Browser atau periksa Secrets.'
            : `Gagal menghasilkan suara natural (${detail}).`,
      });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isDevLifecycle = process.env.npm_lifecycle_event === 'dev';
  const runningUnderTsx = process.execArgv.some((arg) => arg.includes('tsx'));
  const shouldServeStaticProd =
    process.env.NODE_ENV === 'production' ||
    (!isDevLifecycle && !runningUnderTsx && fs.existsSync(distIndexPath));

  if (shouldServeStaticProd) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Laboratorium Bitcoin server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
