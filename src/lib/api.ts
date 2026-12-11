import type { AIModelStatus, SavedCharacter, StoryMoviePlan } from '../types/studio';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Server error (${resp.status})`);
  }
  return data as T;
}

export async function fetchModels(): Promise<AIModelStatus[]> {
  const resp = await fetch('/api/models');
  if (!resp.ok) {
    throw new Error('Could not load model registry.');
  }
  const data = (await resp.json()) as { models: AIModelStatus[] };
  return data.models;
}

export function enhancePromptApi(params: {
  prompt: string;
  style?: string;
  cameraAngle?: string;
  studioType?: string;
  lang?: 'en' | 'bn';
}) {
  return postJson<{
    enhancedPromptBn: string;
    enhancedPromptEn: string;
    suggestedNegativePrompt: string;
    recommendedCamera: string;
    recommendedMoodMusic: string;
  }>('/api/ai/enhance-prompt', params);
}

export function getPromptSuggestionsApi(category: string, lang: 'en' | 'bn' = 'en') {
  return postJson<{
    suggestions: Array<{ titleBn: string; promptBn: string; promptEn: string }>;
  }>('/api/ai/prompt-suggestions', { category, lang });
}

export function storyToMovieApi(params: {
  story: string;
  durationMinutes: number;
  genre?: string;
  lang?: 'en' | 'bn';
  characters?: SavedCharacter[];
}) {
  return postJson<StoryMoviePlan>('/api/ai/story-to-movie', params);
}

export function generateStudioScriptApi(params: {
  studio: 'funny' | 'drama' | 'action';
  subGenre: string;
  idea: string;
  lang?: 'en' | 'bn';
  characters?: SavedCharacter[];
}) {
  return postJson<{
    titleBn: string;
    hookLineBn: string;
    scenes: StoryMoviePlan['scenes'];
  }>('/api/ai/studio-script', params);
}

export function generateCharacterBlueprintApi(params: {
  name: string;
  gender: string;
  age: string;
  outfit: string;
  faceHair: string;
  description: string;
  lang?: 'en' | 'bn';
}) {
  return postJson<{
    personalityBn: string;
    consistencyPromptEn: string;
    recommendedVoice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  }>('/api/ai/character-blueprint', params);
}

export function generateTtsApi(params: {
  text: string;
  voiceName?: string;
  style?: string;
  multiSpeaker?: Array<{ speaker: string; text: string; voiceName: string; style?: string }>;
}) {
  return postJson<{ audioDataUrl: string; mimeType: string }>('/api/ai/tts', params);
}

const LTX_SPACE_BASE = 'https://lightricks-ltx-video-distilled.hf.space/gradio_api';
const FLUX_SPACE_BASE = 'https://black-forest-labs-flux-1-schnell.hf.space/gradio_api';

function getBrowserDimensions(aspectRatio?: string): { width: number; height: number } {
  switch (aspectRatio) {
    case '9:16':
      return { width: 512, height: 768 };
    case '1:1':
      return { width: 576, height: 576 };
    case '4:5':
      return { width: 512, height: 640 };
    case '16:9':
    default:
      return { width: 704, height: 512 };
  }
}

async function runBrowserGradioCall(baseUrl: string, endpoint: string, data: unknown[]): Promise<unknown[]> {
  const postResp = await fetch(`${baseUrl}/call/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data }),
  });
  if (!postResp.ok) {
    throw new Error(`Hugging Face Space returned ${postResp.status}`);
  }
  const { event_id } = (await postResp.json()) as { event_id?: string };
  if (!event_id) {
    throw new Error('Hugging Face Space did not return an event ID.');
  }

  const sseResp = await fetch(`${baseUrl}/call/${endpoint}/${event_id}`);
  if (!sseResp.ok) {
    throw new Error(`Hugging Face Space stream error (${sseResp.status})`);
  }
  const sseText = await sseResp.text();
  for (const block of sseText.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/);
    let eventName = '';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    const rawData = dataLines.join('\n');
    if (eventName === 'complete' && rawData) {
      const parsed = JSON.parse(rawData);
      if (Array.isArray(parsed)) return parsed;
    } else if (eventName === 'error') {
      throw new Error(
        rawData && rawData !== 'null'
          ? rawData.slice(0, 180)
          : 'Hugging Face free GPU quota is currently busy. Please wait a minute or switch to Motion & AI Voice Composer.'
      );
    }
  }
  throw new Error('Hugging Face Space closed before finishing.');
}

async function arrayBufferToBase64(buf: ArrayBuffer): Promise<string> {
  const blob = new Blob([buf]);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(new Error('Could not read downloaded file.'));
    reader.readAsDataURL(blob);
  });
}

async function callHuggingFaceSpaceFromBrowser(params: {
  modelId: string;
  prompt: string;
  negativePrompt?: string;
  imageBase64?: string;
  aspectRatio?: string;
  durationSec?: number;
}): Promise<{ mimeType: string; dataBase64: string; modelUsed: string; resolvedPrompt?: string }> {
  const { width, height } = getBrowserDimensions(params.aspectRatio);
  const negPrompt =
    params.negativePrompt?.trim() ||
    'worst quality, inconsistent motion, blurry, jittery, distorted, watermark';

  if (params.modelId === 'hf-flux-schnell') {
    const payload = await runBrowserGradioCall(FLUX_SPACE_BASE, 'infer', [
      params.prompt,
      0,
      true,
      width,
      height,
      4,
    ]);
    const item = payload[0] as { url?: string; path?: string } | undefined;
    const url = item?.url || (item?.path ? `${FLUX_SPACE_BASE}/file=${item.path}` : undefined);
    if (!url) throw new Error('No image URL returned from FLUX.1-schnell.');
    const resp = await fetch(url);
    const mimeType = resp.headers.get('content-type') || 'image/webp';
    const dataBase64 = await arrayBufferToBase64(await resp.arrayBuffer());
    return { mimeType, dataBase64, modelUsed: 'FLUX.1-schnell (Free HF Space)' };
  }

  let uploadedFile: { path: string; meta: { _type: string } } | null = null;
  let endpoint = 'text_to_video';
  let modeStr = 'text-to-video';
  let targetW = width;
  let targetH = height;

  if (params.imageBase64) {
    const imgBlob = await (await fetch(params.imageBase64)).blob();
    const form = new FormData();
    form.append('files', imgBlob, 'frame.jpg');
    const upResp = await fetch(`${LTX_SPACE_BASE}/upload`, { method: 'POST', body: form });
    if (!upResp.ok) throw new Error('Failed to upload photo to Hugging Face Space.');
    const paths = (await upResp.json()) as string[];
    if (!paths[0]) throw new Error('Invalid upload path from Hugging Face Space.');
    uploadedFile = { path: paths[0], meta: { _type: 'gradio.FileData' } };
    endpoint = 'image_to_video';
    modeStr = 'image-to-video';

    const dims = await runBrowserGradioCall(LTX_SPACE_BASE, 'handle_image_upload_for_dims', [
      uploadedFile,
      targetH,
      targetW,
    ]).catch(() => null);
    if (dims) {
      const hObj = dims[0] as { value?: number } | number | undefined;
      const wObj = dims[1] as { value?: number } | number | undefined;
      const nextH = typeof hObj === 'number' ? hObj : hObj?.value;
      const nextW = typeof wObj === 'number' ? wObj : wObj?.value;
      if (typeof nextH === 'number' && nextH >= 256 && nextH <= 1280) targetH = nextH;
      if (typeof nextW === 'number' && nextW >= 256 && nextW <= 1280) targetW = nextW;
    }
  }

  const clampedDuration = Math.min(5, Math.max(2, Math.round(params.durationSec || 3)));
  const payload = await runBrowserGradioCall(LTX_SPACE_BASE, endpoint, [
    params.prompt,
    negPrompt,
    uploadedFile,
    null,
    targetH,
    targetW,
    modeStr,
    clampedDuration,
    9,
    42,
    true,
    1,
    true,
  ]);

  const wrapper = payload[0] as
    | { video?: { url?: string; path?: string }; url?: string; path?: string }
    | undefined;
  const vf = wrapper?.video ?? wrapper;
  const videoUrl = vf?.url || (vf?.path ? `${LTX_SPACE_BASE}/file=${vf.path}` : undefined);
  if (!videoUrl) throw new Error('No video returned from Hugging Face LTX-Video.');
  const vidResp = await fetch(videoUrl);
  if (!vidResp.ok) throw new Error('Failed to download AI video from Hugging Face Space.');
  const dataBase64 = await arrayBufferToBase64(await vidResp.arrayBuffer());
  return {
    mimeType: 'video/mp4',
    dataBase64,
    modelUsed: 'Lightricks/LTX-Video (Free HF Space)',
    resolvedPrompt: params.prompt,
  };
}

export async function generateExternalAiVideoApi(params: {
  modelId: string;
  prompt: string;
  negativePrompt?: string;
  imageBase64?: string;
  aspectRatio?: string;
  resolution?: string;
  durationSec?: number;
}) {
  const resp = await fetch('/api/ai/generate-external-video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    mimeType?: string;
    dataBase64?: string;
    modelUsed?: string;
    resolvedPrompt?: string;
    error?: string;
  };
  if (resp.ok && data.dataBase64) {
    return {
      mimeType: data.mimeType || 'video/mp4',
      dataBase64: data.dataBase64,
      modelUsed: data.modelUsed || 'Lightricks/LTX-Video (Free HF Space)',
      resolvedPrompt: data.resolvedPrompt,
    };
  }

  // If server shared IP hit Hugging Face ZeroGPU cooldown (503), retry via the user's own browser IP
  if (resp.status === 503) {
    return callHuggingFaceSpaceFromBrowser({
      ...params,
      prompt: data.resolvedPrompt || params.prompt,
    });
  }

  throw new Error(data.error || `Server error (${resp.status})`);
}
