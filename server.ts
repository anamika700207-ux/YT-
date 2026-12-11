import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import {
  enhanceVideoPrompt,
  generateCharacterBlueprint,
  generatePromptSuggestions,
  generateSpeechWav,
  generateStoryToMoviePlan,
  generateStudioScript,
  translateVisualPromptToEnglish,
} from './server/gemini.ts';
import { getRegisteredModels, runExternalOpenSourceVideo } from './server/models/registry.ts';

const execFileAsync = promisify(execFile);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'AI MOVIE STUDIO' });
  });

  app.get('/api/models', (_req, res) => {
    res.json({ models: getRegisteredModels() });
  });

  app.post('/api/ai/enhance-prompt', async (req, res) => {
    try {
      const { prompt, style, cameraAngle, studioType, lang } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: lang === 'bn' ? 'অনুগ্রহ করে একটি প্রম্পট লিখুন।' : 'Please enter a prompt.' });
      }
      const data = await enhanceVideoPrompt({ prompt: prompt.trim(), style, cameraAngle, studioType, lang: lang === 'bn' ? 'bn' : 'en' });
      return res.json(data);
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to enhance prompt.',
      });
    }
  });

  app.post('/api/ai/prompt-suggestions', async (req, res) => {
    try {
      const category = typeof req.body?.category === 'string' ? req.body.category : 'General Video';
      const lang = req.body?.lang === 'bn' ? 'bn' : 'en';
      const suggestions = await generatePromptSuggestions(category, lang);
      return res.json({ suggestions });
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate suggestions.',
      });
    }
  });

  app.post('/api/ai/story-to-movie', async (req, res) => {
    try {
      const { story, durationMinutes, genre, characters, lang } = req.body ?? {};
      if (!story || typeof story !== 'string' || story.trim().length < 15) {
        return res.status(400).json({ error: lang === 'bn' ? 'অনুগ্রহ করে কমপক্ষে ২-৩ লাইনের একটি গল্প লিখুন।' : 'Please write a story of at least 2-3 sentences.' });
      }
      const plan = await generateStoryToMoviePlan({
        story: story.trim(),
        durationMinutes: Number(durationMinutes) || 1,
        genre,
        lang: lang === 'bn' ? 'bn' : 'en',
        characters: Array.isArray(characters) ? characters : [],
      });
      return res.json(plan);
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate screenplay from story.',
      });
    }
  });

  app.post('/api/ai/studio-script', async (req, res) => {
    try {
      const { studio, subGenre, idea, characters, lang } = req.body ?? {};
      if (!idea || typeof idea !== 'string' || !idea.trim()) {
        return res.status(400).json({ error: lang === 'bn' ? 'অনুগ্রহ করে আপনার ভিডিওর আইডিয়া লিখুন।' : 'Please enter your video idea.' });
      }
      const validStudio = studio === 'funny' || studio === 'drama' || studio === 'action' ? studio : 'drama';
      const script = await generateStudioScript({
        studio: validStudio,
        subGenre: subGenre || 'General',
        idea: idea.trim(),
        lang: lang === 'bn' ? 'bn' : 'en',
        characters: Array.isArray(characters) ? characters : [],
      });
      return res.json(script);
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate script.',
      });
    }
  });

  app.post('/api/ai/character-blueprint', async (req, res) => {
    try {
      const { name, gender, age, outfit, faceHair, description, lang } = req.body ?? {};
      if (!name || typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ error: lang === 'bn' ? 'অনুগ্রহ করে চরিত্রের নাম লিখুন।' : 'Please enter a character name.' });
      }
      const result = await generateCharacterBlueprint({
        name: name.trim(),
        gender: gender || 'Male',
        age: age || '25 years old',
        outfit: outfit || 'Modern outfit',
        faceHair: faceHair || 'Natural appearance',
        description: description || '',
        lang: lang === 'bn' ? 'bn' : 'en',
      });
      return res.json(result);
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate character blueprint.',
      });
    }
  });

  app.post('/api/ai/tts', async (req, res) => {
    try {
      const { text, voiceName, style, multiSpeaker } = req.body ?? {};
      if ((!text || typeof text !== 'string' || !text.trim()) && !Array.isArray(multiSpeaker)) {
        return res.status(400).json({ error: 'Dialogue or text is required to generate voice audio.' });
      }
      const audio = await generateSpeechWav({
        text: typeof text === 'string' ? text.trim() : '',
        voiceName,
        style,
        multiSpeaker: Array.isArray(multiSpeaker) ? multiSpeaker : undefined,
      });
      return res.json(audio);
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate AI voice.',
      });
    }
  });

  app.post('/api/ai/generate-external-video', async (req, res) => {
    const { modelId, prompt, negativePrompt, imageBase64, aspectRatio, resolution, durationSec } =
      req.body ?? {};

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Video prompt is required.', configured: false });
    }

    const visualPrompt = await translateVisualPromptToEnglish(prompt.trim());

    const result = await runExternalOpenSourceVideo({
      modelId: String(modelId || 'hf-ltx-video'),
      prompt: visualPrompt,
      negativePrompt,
      imageBase64,
      aspectRatio,
      resolution,
      durationSec: Number(durationSec) || 3,
    });

    if (!result.ok) {
      return res.status(result.status).json({
        error: result.messageBn,
        configured: result.configured,
        resolvedPrompt: visualPrompt,
      });
    }

    return res.json({
      mimeType: result.mimeType,
      dataBase64: result.dataBase64,
      modelUsed: result.modelUsed,
      resolvedPrompt: visualPrompt,
    });
  });

  app.post(
    '/api/video/export-mp4',
    express.raw({ type: ['video/webm', 'video/mp4', 'application/octet-stream'], limit: '80mb' }),
    async (req, res) => {
      const rawBuffer = req.body;
      if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length < 100) {
        return res.status(400).json({ error: 'Valid video data not received.' });
      }

      const qualityParam = typeof req.query.quality === 'string' ? req.query.quality : '';
      const shortSideMap: Record<string, number> = {
        '480p': 480,
        '720p': 720,
        '1080p': 1080,
        '2K': 1440,
        '4K': 2160,
      };
      const targetShort = shortSideMap[qualityParam] ?? 0;
      const crf = targetShort >= 1080 ? '20' : targetShort >= 720 ? '22' : '23';

      const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'aimovie-'));
      const inputPath = path.join(tmpDir, 'input.video');
      const outputPath = path.join(tmpDir, 'output.mp4');

      try {
        await fs.promises.writeFile(inputPath, rawBuffer);
        const ffmpegArgs = ['-y', '-i', inputPath];
        if (targetShort > 0) {
          ffmpegArgs.push(
            '-vf',
            `scale=if(gte(iw\\,ih)\\,-2\\,${targetShort}):if(gte(iw\\,ih)\\,${targetShort}\\,-2)`
          );
        }
        ffmpegArgs.push(
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          crf,
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-movflags',
          '+faststart',
          outputPath
        );

        await execFileAsync('ffmpeg', ffmpegArgs, { timeout: 180000 });

        const mp4Buffer = await fs.promises.readFile(outputPath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="ai-movie-studio-${qualityParam || 'hd'}.mp4"`
        );
        return res.send(mp4Buffer);
      } catch (err) {
        return res.status(500).json({
          error:
            err instanceof Error
              ? `MP4 export failed: ${err.message}`
              : 'Could not export MP4.',
        });
      } finally {
        await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`AI MOVIE STUDIO server running at http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
