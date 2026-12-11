import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  Loader2,
  Mic,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { generateExternalAiVideoApi, generateTtsApi } from '../../lib/api';
import { saveCreation } from '../../lib/db';
import { useLanguage } from '../../lib/i18n';
import { readAndOptimizeImage, validateImageFile } from '../../lib/validators';
import {
  base64ToBlob,
  extractVideoThumbnailAndDuration,
  getPixelDimensions,
  renderStoryboardToVideo,
} from '../../lib/videoRenderer';
import type {
  AIModelStatus,
  CameraMovement,
  CharacterMotion,
  MusicMood,
  SavedCharacter,
  SavedCreation,
  VideoRenderSettings,
} from '../../types/studio';
import { VideoResultCard } from '../VideoResultCard';
import { VideoSettingsPanel } from '../VideoSettingsPanel';

interface ImageToVideoStudioProps {
  settings: VideoRenderSettings;
  onSettingsChange: (s: VideoRenderSettings) => void;
  models: AIModelStatus[];
  characters: SavedCharacter[];
  onCreationSaved: (creation: SavedCreation) => void;
  onOpenInEditor: (creation: SavedCreation) => void;
}

const CAMERA_OPTIONS: Array<{ value: CameraMovement; labelEn: string; labelBn: string }> = [
  { value: 'ken-burns', labelEn: 'Ken Burns (Cinematic)', labelBn: 'Ken Burns (সিনেমাটিক জুম ও প্যান)' },
  { value: 'zoom-in', labelEn: 'Zoom In', labelBn: 'Zoom In (কাছে আসা)' },
  { value: 'zoom-out', labelEn: 'Zoom Out', labelBn: 'Zoom Out (দূরে যাওয়া)' },
  { value: 'pan-left', labelEn: 'Pan Left', labelBn: 'Pan Left (বামে সরা)' },
  { value: 'pan-right', labelEn: 'Pan Right', labelBn: 'Pan Right (ডানে সরা)' },
  { value: 'action-shake', labelEn: 'Action Shake', labelBn: 'Action Shake (অ্যাকশন কাঁপুনি)' },
  { value: 'static', labelEn: 'Static Camera', labelBn: 'স্থির ক্যামেরা' },
];

const CHARACTER_MOTIONS: Array<{ value: CharacterMotion; labelEn: string; labelBn: string }> = [
  { value: 'gentle-breathe', labelEn: 'Gentle Breathing & Motion', labelBn: 'মৃদু শ্বাস-প্রশ্বাস ও নড়াচড়া' },
  { value: 'walk-pan', labelEn: 'Walking / Forward Stride', labelBn: 'হাঁটা / সামনে এগিয়ে আসা' },
  { value: 'talking-pulse', labelEn: 'Talking / Dialogue Pulse', labelBn: 'কথা বলা ও মুখের অভিব্যক্তি' },
  { value: 'action-dash', labelEn: 'Fast Action Dash', labelBn: 'দ্রুত অ্যাকশন নড়াচড়া' },
  { value: 'none', labelEn: 'No Extra Motion', labelBn: 'অতিরিক্ত নড়াচড়া ছাড়া' },
];

export const ImageToVideoStudio: React.FC<ImageToVideoStudioProps> = ({
  settings,
  onSettingsChange,
  models,
  characters,
  onCreationSaved,
  onOpenInEditor,
}) => {
  const { lang, t } = useLanguage();
  const [images, setImages] = useState<Array<{ id: string; name: string; dataUrl: string }>>([]);
  const [prompt, setPrompt] = useState('');
  const [cameraMovement, setCameraMovement] = useState<CameraMovement>('ken-burns');
  const [characterMotion, setCharacterMotion] = useState<CharacterMotion>('gentle-breathe');
  const [durationSec, setDurationSec] = useState<number>(10);
  const [musicMood, setMusicMood] = useState<MusicMood>('cinematic');
  const [voiceScript, setVoiceScript] = useState('');
  const [voiceName, setVoiceName] = useState<'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr'>('Kore');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>('');

  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ pct: number; label: string } | null>(null);
  const [result, setResult] = useState<SavedCreation | null>(null);

  const isRealAiMode = settings.modelId === 'hf-ltx-video';

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const added: Array<{ id: string; name: string; dataUrl: string }> = [];
    for (const file of files) {
      const errMsg = validateImageFile(file, lang);
      if (errMsg) {
        setError(errMsg);
        continue;
      }
      try {
        const dataUrl = await readAndOptimizeImage(file, settings.lowRamMode ? 960 : 1440);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          dataUrl,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : t('Failed to read image.', 'ছবি লোড করা যায়নি।'));
      }
    }
    setImages((prev) => [...prev, ...added].slice(0, 12));
    e.target.value = '';
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleGenerate = async () => {
    setError(null);
    if (images.length === 0) {
      setError(t('Please upload at least 1 image.', 'অনুগ্রহ করে কমপক্ষে ১টি ছবি আপলোড করুন।'));
      return;
    }

    try {
      if (isRealAiMode) {
        setProgress({
          pct: 20,
          label: t(
            'Animating photo with Hugging Face LTX-Video AI...',
            'Hugging Face LTX-Video AI দিয়ে ছবি অ্যানিমেট হচ্ছে...'
          ),
        });
        const motionInstruction =
          prompt.trim() ||
          `Subtle natural motion (${characterMotion}), cinematic ${cameraMovement} camera movement, high quality`;

        const aiRes = await generateExternalAiVideoApi({
          modelId: 'hf-ltx-video',
          prompt: `${motionInstruction}, camera: ${cameraMovement}, motion: ${characterMotion}`,
          imageBase64: images[0].dataUrl,
          aspectRatio: settings.aspectRatio,
          resolution: settings.resolution,
          durationSec: Math.min(5, Math.max(2, durationSec)),
        });

        setProgress({
          pct: 85,
          label: t('Finalizing real AI MP4 video...', 'আসল AI MP4 ভিডিও সংরক্ষণ হচ্ছে...'),
        });

        const videoBlob = base64ToBlob(aiRes.dataBase64, aiRes.mimeType || 'video/mp4');
        const meta = await extractVideoThumbnailAndDuration(videoBlob, 3);

        const creation: SavedCreation = {
          id: `ai-${Date.now()}`,
          title:
            prompt.trim().slice(0, 42) ||
            t('AI Image Animation', 'ছবি থেকে AI ভিডিও'),
          type: 'video',
          studio: 'Image to Video',
          prompt: aiRes.resolvedPrompt || motionInstruction,
          aspectRatio:
            settings.aspectRatio === 'custom'
              ? `${settings.customWidthRatio}:${settings.customHeightRatio}`
              : settings.aspectRatio,
          resolution: settings.resolution,
          durationSec: meta.durationSec,
          engineMode: 'real-ai-model',
          modelName: aiRes.modelUsed,
          mimeType: aiRes.mimeType || 'video/mp4',
          blob: videoBlob,
          thumbnailDataUrl: meta.thumbnailDataUrl || images[0].dataUrl,
          createdAt: Date.now(),
        };

        await saveCreation(creation);
        onCreationSaved(creation);
        setResult(creation);
        setProgress(null);
        return;
      }

      setProgress({
        pct: 5,
        label: t('Preparing voice and animation...', 'অডিও ও অ্যানিমেশন প্রস্তুত হচ্ছে...'),
      });
      let ttsAudioDataUrl: string | undefined;
      if (voiceScript.trim()) {
        setProgress({
          pct: 12,
          label: t('Generating AI voiceover...', 'AI ভয়েস তৈরি করা হচ্ছে...'),
        });
        const tts = await generateTtsApi({
          text: voiceScript.trim(),
          voiceName,
          style: 'Expressive cinematic narration',
        });
        ttsAudioDataUrl = tts.audioDataUrl;
      }

      const { width, height } = getPixelDimensions(
        settings.aspectRatio,
        settings.resolution,
        settings.customWidthRatio,
        settings.customHeightRatio,
        settings.lowRamMode
      );

      const perImageSec = Math.max(3, Math.round(durationSec / images.length));
      const attachedChar = characters.find((c) => c.id === selectedCharacterId);

      const scenes = images.map((img, i) => ({
        titleBn: prompt.trim() || `${t('Scene', 'দৃশ্য')} ${i + 1}`,
        dialogueBn: i === 0 ? voiceScript.trim() || prompt.trim() : '',
        durationSec: perImageSec,
        imageDataUrl: img.dataUrl,
        cameraMovement,
        characterMotion,
        musicMood,
        ttsAudioDataUrl: i === 0 ? ttsAudioDataUrl : undefined,
        character: attachedChar,
        transition: 'fade' as const,
      }));

      const rendered = await renderStoryboardToVideo({
        scenes,
        width,
        height,
        fps: settings.lowRamMode ? 20 : 24,
        showSubtitles: Boolean(voiceScript.trim() || prompt.trim()),
        lang,
        onProgress: (pct, label) => setProgress({ pct, label }),
      });

      const creation: SavedCreation = {
        id: `cre-${Date.now()}`,
        title:
          prompt.trim().slice(0, 42) ||
          t(`Image Motion (${images.length} Photos)`, `ছবির ভিডিও (${images.length}টি ছবি)`),
        type: 'video',
        studio: 'Image to Video',
        prompt: prompt.trim(),
        aspectRatio:
          settings.aspectRatio === 'custom'
            ? `${settings.customWidthRatio}:${settings.customHeightRatio}`
            : settings.aspectRatio,
        resolution: settings.resolution,
        durationSec: rendered.totalDurationSec,
        engineMode: 'studio-motion-renderer',
        modelName: 'Studio Motion & Voice Composer',
        mimeType: rendered.mimeType,
        blob: rendered.blob,
        thumbnailDataUrl: rendered.thumbnailDataUrl || images[0].dataUrl,
        createdAt: Date.now(),
      };

      await saveCreation(creation);
      onCreationSaved(creation);
      setResult(creation);
      setProgress(null);
    } catch (err) {
      setProgress(null);
      setError(err instanceof Error ? err.message : t('Could not render video.', 'ভিডিও তৈরি করা যায়নি।'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl studio-glass-elevated p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{t('Motion Photo Stage', 'ফটো মোশন স্টুডিও')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {t('Image to Video Studio', 'Image to Video — ছবি থেকে ভিডিও')}
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            {t(
              'Upload photos and animate them into living cinema with AI diffusion motion, camera sweeps, and voiceover.',
              'ছবি আপলোড করুন, AI ডিফিউশন মোশন, ক্যামেরা মুভমেন্ট ও ভয়েসওভার দিয়ে জীবন্ত ভিডিও বানান।'
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="cinema-frame-corners rounded-3xl studio-glass-elevated p-5 space-y-4">
            <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-amber-400/35 bg-gradient-to-br from-violet-600/10 via-transparent to-amber-400/[0.06] p-7 text-center transition hover:border-amber-400/65 hover:bg-violet-600/15">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300 transition group-hover:scale-105">
                <Upload className="h-7 w-7" />
              </div>
              <span className="mt-3 text-base font-bold text-white">
                {t('Drop or Select Photos', 'ছবি নির্বাচন বা আপলোড করুন')}
              </span>
              <span className="mt-1 text-xs text-slate-400">
                {t(
                  'JPG, PNG, WebP · Max 10 MB per photo (up to 12 photos)',
                  'JPG, PNG, WebP · প্রতি ছবি সর্বোচ্চ ১০ MB (একসাথে ১২টি পর্যন্ত)'
                )}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>

            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    className="group relative overflow-hidden rounded-2xl border border-white/15 bg-black/50"
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      referrerPolicy="no-referrer"
                      className="h-32 w-full object-cover"
                    />
                    <div className="flex items-center justify-between bg-black/80 px-2.5 py-1.5">
                      <span className="text-[11px] font-bold text-amber-300 font-mono-tabular">
                        Shot #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveImage(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30"
                          aria-label={t('Move up', 'উপরে নিন')}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(idx, 1)}
                          disabled={idx === images.length - 1}
                          className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30"
                          aria-label={t('Move down', 'নিচে নিন')}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setImages((p) => p.filter((x) => x.id !== img.id))}
                          className="p-1.5 text-rose-400 hover:text-rose-300"
                          aria-label={t('Remove', 'মুছুন')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl studio-glass p-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-amber-200/90">
                {t('AI Motion Prompt', 'ছবির সাথে AI মোশন প্রম্পট')}
              </label>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={t(
                  'e.g., Camera slowly pushes forward, wind ripples through hair, warm golden sunset light...',
                  'যেমন: ক্যামেরা ধীরে ধীরে সামনে এগিয়ে যাবে, চুলে বাতাস লাগবে, সোনালি সূর্যাস্তের আলো...'
                )}
                className="w-full rounded-2xl border border-white/15 bg-black/45 p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Camera Movement', 'ক্যামেরা মুভমেন্ট')}
                </label>
                <select
                  value={cameraMovement}
                  onChange={(e) => setCameraMovement(e.target.value as CameraMovement)}
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
                >
                  {CAMERA_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {lang === 'bn' ? c.labelBn : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Character Motion', 'চরিত্রের নড়াচড়া')}
                </label>
                <select
                  value={characterMotion}
                  onChange={(e) => setCharacterMotion(e.target.value as CharacterMotion)}
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
                >
                  {CHARACTER_MOTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {lang === 'bn' ? m.labelBn : m.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {isRealAiMode
                    ? t(
                        `AI Clip Duration (${Math.min(5, Math.max(2, durationSec))}s)`,
                        `AI ক্লিপের দৈর্ঘ্য (${Math.min(5, Math.max(2, durationSec))} সেকেন্ড)`
                      )
                    : t(`Video Duration (${durationSec}s)`, `ভিডিওর দৈর্ঘ্য (${durationSec} সেকেন্ড)`)}
                </label>
                <div className={`grid gap-1.5 ${isRealAiMode ? 'grid-cols-4' : 'grid-cols-5'}`}>
                  {(isRealAiMode ? [2, 3, 4, 5] : [5, 10, 15, 20, 30]).map((sec) => {
                    const activeVal = isRealAiMode ? Math.min(5, Math.max(2, durationSec)) : durationSec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setDurationSec(sec)}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold font-mono-tabular transition ${
                          activeVal === sec
                            ? 'border-amber-400/80 bg-gradient-to-br from-amber-400/20 to-violet-600/30 text-white'
                            : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              </div>

              {isRealAiMode ? (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 text-[11px] text-emerald-100 leading-relaxed flex items-center">
                  {t(
                    'Free AI Video animates Shot #1 via Hugging Face LTX-Video. Switch to Motion & AI Voice Composer to merge multiple photos with voiceover.',
                    'ফ্রি AI ভিডিও ১ নম্বর ছবিটি Hugging Face LTX-Video দিয়ে অ্যানিমেট করে। একাধিক ছবি ও ভয়েস যোগ করতে চাইলে Motion & AI Voice Composer বেছে নিন।'
                  )}
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    {t('Background Music', 'ব্যাকগ্রাউন্ড মিউজিক')}
                  </label>
                  <select
                    value={musicMood}
                    onChange={(e) => setMusicMood(e.target.value as MusicMood)}
                    className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
                  >
                    <option value="cinematic">{t('Cinematic Orchestra', 'সিনেমাটিক অর্কেস্ট্রা')}</option>
                    <option value="emotional">{t('Emotional / Drama', 'আবেগপূর্ণ / ড্রামা')}</option>
                    <option value="comedy">{t('Funny / Comedy', 'মজার / কমেডি')}</option>
                    <option value="action">{t('Action Thriller', 'অ্যাকশন থ্রিলার')}</option>
                    <option value="islamic-ambient">{t('Calm / Ambient', 'শান্ত / ইসলামিক অ্যাম্বিয়েন্ট')}</option>
                    <option value="none">{t('No Music', 'মিউজিক ছাড়া')}</option>
                  </select>
                </div>
              )}
            </div>

            {characters.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Attach Saved Character (Optional)', 'সেভ করা চরিত্র যুক্ত করুন (ঐচ্ছিক)')}
                </label>
                <select
                  value={selectedCharacterId}
                  onChange={(e) => setSelectedCharacterId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
                >
                  <option value="">{t('No character overlay', 'চরিত্র ছাড়াই')}</option>
                  {characters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name} ({ch.outfit})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Mic className="h-3.5 w-3.5 text-amber-300" />
                  <span>{t('AI Voiceover & Subtitles (Optional)', 'AI ভয়েস ও সাবটাইটেল (ঐচ্ছিক)')}</span>
                </label>
                <select
                  value={voiceName}
                  onChange={(e) =>
                    setVoiceName(e.target.value as 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr')
                  }
                  className="min-h-[38px] rounded-xl border border-white/15 bg-[#0c081a] px-2.5 py-1 text-xs text-white"
                >
                  <option value="Kore">{t('Kore (Clear Female)', 'Kore (স্পষ্ট নারী)')}</option>
                  <option value="Puck">{t('Puck (Energetic Youth)', 'Puck (প্রাণবন্ত তরুণ)')}</option>
                  <option value="Charon">{t('Charon (Deep Narrator)', 'Charon (গম্ভীর পুরুষ)')}</option>
                  <option value="Fenrir">{t('Fenrir (Bold Action)', 'Fenrir (ভরাট অ্যাকশন)')}</option>
                  <option value="Zephyr">{t('Zephyr (Calm Warm)', 'Zephyr (শান্ত ও কোমল)')}</option>
                </select>
              </div>
              <input
                type="text"
                value={voiceScript}
                onChange={(e) => setVoiceScript(e.target.value)}
                placeholder={t(
                  'Write narration or dialogue to speak over your video...',
                  'ভিডিওতে ভয়েস হিসেবে শোনানোর জন্য বাংলা বা ইংরেজি কথা লিখুন...'
                )}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/45 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <VideoSettingsPanel
            settings={settings}
            onChange={onSettingsChange}
            models={models}
            mode="image"
          />

          {error && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs text-rose-200 leading-relaxed">
              {error}
            </div>
          )}

          {progress && (
            <div className="rounded-2xl studio-glass-elevated p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-amber-200">
                <span className="flex items-center gap-2 font-medium">
                  <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                  {progress.label}
                </span>
                <span className="font-mono-tabular font-bold">{progress.pct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-violet-500 to-blue-500 transition-all"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={Boolean(progress)}
            className="cinema-gold-cta flex w-full min-h-[54px] items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-sm font-bold text-white transition active:scale-[0.99] disabled:opacity-60"
          >
            {progress ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Video className="h-5 w-5" />
            )}
            <span>
              {progress
                ? t('Creating Video...', 'ভিডিও তৈরি হচ্ছে...')
                : t('Generate Video from Images', 'ছবি থেকে ভিডিও তৈরি করুন')}
            </span>
          </button>

          {result && <VideoResultCard creation={result} onOpenInEditor={onOpenInEditor} />}
        </div>
      </div>

      {images.length === 0 && !result && (
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ImageIcon className="h-4 w-4 text-amber-300/70" />
          <span>
            {t(
              'Tip: Uploading multiple photos automatically adds smooth fade transitions between shots.',
              'টিপস: একাধিক ছবি দিলে প্রতিটি শটের মাঝে স্বয়ংক্রিয়ভাবে মসৃণ ফেড ট্রানজিশন যুক্ত হয়।'
            )}
          </span>
        </div>
      )}
    </div>
  );
};
