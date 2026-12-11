export type ModelEngineMode = 'studio-motion-renderer' | 'real-ai-model';

export interface AIModelSpec {
  id: string;
  name: string;
  banglaName: string;
  provider: string;
  category: 'video' | 'image' | 'composer';
  engineMode: ModelEngineMode;
  isFreeOpenSource: boolean;
  supportsTextToVideo: boolean;
  supportsImageToVideo: boolean;
  supportedResolutions: Array<'480p' | '720p' | '1080p' | '2K' | '4K'>;
  maxClipSeconds: number;
  descriptionBn: string;
  requirementsBn: string;
  spaceBaseUrl?: string;
}

export interface AIModelStatus extends AIModelSpec {
  available: boolean;
  statusMessageBn: string;
}

const LTX_SPACE_BASE = 'https://lightricks-ltx-video-distilled.hf.space/gradio_api';
const FLUX_SPACE_BASE = 'https://black-forest-labs-flux-1-schnell.hf.space/gradio_api';

const MODEL_SPECS: AIModelSpec[] = [
  {
    id: 'hf-ltx-video',
    name: 'Lightricks/LTX-Video (Free HF Space)',
    banglaName: 'LTX-Video (বিনামূল্যের Hugging Face AI ভিডিও)',
    provider: 'Hugging Face Free Space',
    category: 'video',
    engineMode: 'real-ai-model',
    isFreeOpenSource: true,
    supportsTextToVideo: true,
    supportsImageToVideo: true,
    supportedResolutions: ['480p', '720p', '1080p', '2K', '4K'],
    maxClipSeconds: 5,
    spaceBaseUrl: LTX_SPACE_BASE,
    descriptionBn:
      'Real open-source diffusion AI video model hosted on Hugging Face Free Space (works without tokens or paid credits).',
    requirementsBn: 'Free · No token or credits needed.',
  },
  {
    id: 'hf-flux-schnell',
    name: 'FLUX.1-schnell (Free HF Space)',
    banglaName: 'FLUX.1-schnell (বিনামূল্যের AI দৃশ্য ও ছবি)',
    provider: 'Hugging Face Free Space',
    category: 'image',
    engineMode: 'real-ai-model',
    isFreeOpenSource: true,
    supportsTextToVideo: false,
    supportsImageToVideo: false,
    supportedResolutions: ['480p', '720p', '1080p'],
    maxClipSeconds: 0,
    spaceBaseUrl: FLUX_SPACE_BASE,
    descriptionBn:
      'Free open-source AI image generator on Hugging Face Space for scene artwork and Image-to-Video sources.',
    requirementsBn: 'Free · No token or credits needed.',
  },
  {
    id: 'studio-motion-renderer',
    name: 'Studio Motion & AI Voice Composer',
    banglaName: 'Studio Motion & AI Voice Composer',
    provider: 'Built-in (Gemini Script/TTS + Browser Motion Composer)',
    category: 'composer',
    engineMode: 'studio-motion-renderer',
    isFreeOpenSource: true,
    supportsTextToVideo: true,
    supportsImageToVideo: true,
    supportedResolutions: ['480p', '720p', '1080p'],
    maxClipSeconds: 1800,
    descriptionBn:
      'Combines your uploaded photos or Gemini storyboards with Gemini AI voices, subtitles, and music into downloadable videos.',
    requirementsBn: 'Built-in · Works immediately with no paid credits.',
  },
];

export function getRegisteredModels(): AIModelStatus[] {
  const hasGeminiKey = Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY.trim().length > 0 &&
      process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );

  return MODEL_SPECS.map((spec) => {
    if (spec.id === 'studio-motion-renderer') {
      return {
        ...spec,
        available: true,
        statusMessageBn: hasGeminiKey
          ? 'Ready (Gemini AI script + voice & motion composer active)'
          : 'Motion composer active (GEMINI_API_KEY enables AI script & voice)',
      };
    }

    return {
      ...spec,
      available: true,
      statusMessageBn: 'Ready (Free Hugging Face Space — no token or paid credits required)',
    };
  });
}

export function getModelById(modelId: string): AIModelStatus | undefined {
  return getRegisteredModels().find((m) => m.id === modelId);
}

function getTargetDimensions(aspectRatio?: string): { width: number; height: number } {
  switch (aspectRatio) {
    case '9:16':
      return { width: 512, height: 768 };
    case '1:1':
      return { width: 576, height: 576 };
    case '4:5':
      return { width: 512, height: 640 };
    case '16:9':
    default:
      return { width: 768, height: 512 };
  }
}

function parseDataUrlToBytes(dataUrlOrBase64: string): { buffer: Buffer; mimeType: string; ext: string } {
  const trimmed = dataUrlOrBase64.trim();
  const match = /^data:([^;]+);base64,(.+)$/i.exec(trimmed);
  if (match) {
    const mimeType = match[1];
    const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
    return { buffer: Buffer.from(match[2], 'base64'), mimeType, ext };
  }
  return { buffer: Buffer.from(trimmed, 'base64'), mimeType: 'image/jpeg', ext: 'jpg' };
}

async function runGradioCall(
  spaceBaseUrl: string,
  endpointName: string,
  data: unknown[],
  timeoutMs = 120_000
): Promise<{ ok: true; payload: unknown[] } | { ok: false; status: number; error: string }> {
  const postResp = await fetch(`${spaceBaseUrl}/call/${endpointName}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!postResp.ok) {
    const txt = await postResp.text();
    return {
      ok: false,
      status: postResp.status,
      error: `Hugging Face Space returned ${postResp.status}: ${txt.slice(0, 180)}`,
    };
  }

  const postJson = (await postResp.json()) as { event_id?: string };
  if (!postJson.event_id) {
    return {
      ok: false,
      status: 502,
      error: 'Hugging Face Space did not return a job event_id.',
    };
  }

  const sseResp = await fetch(`${spaceBaseUrl}/call/${endpointName}/${postJson.event_id}`, {
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!sseResp.ok) {
    const txt = await sseResp.text();
    return {
      ok: false,
      status: sseResp.status,
      error: `Hugging Face Space stream error (${sseResp.status}): ${txt.slice(0, 180)}`,
    };
  }

  const sseText = await sseResp.text();
  const blocks = sseText.split(/\r?\n\r?\n/);

  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    let eventName = '';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    const rawData = dataLines.join('\n');
    if (eventName === 'complete' && rawData) {
      try {
        const parsed = JSON.parse(rawData);
        if (Array.isArray(parsed)) {
          return { ok: true, payload: parsed };
        }
      } catch {
        // Ignore parse failures and continue
      }
    } else if (eventName === 'error') {
      return {
        ok: false,
        status: 503,
        error:
          rawData && rawData !== 'null'
            ? `Hugging Face Space execution error: ${rawData.slice(0, 180)}`
            : 'Hugging Face free GPU queue is currently busy or hit its shared limit. Please try again in a moment or switch to Studio Motion & Voice Composer.',
      };
    }
  }

  return {
    ok: false,
    status: 502,
    error: 'Hugging Face Space closed without returning a completed output.',
  };
}

async function uploadImageToGradioSpace(
  spaceBaseUrl: string,
  imageBase64: string
): Promise<{ ok: true; fileData: { path: string; meta: { _type: string } } } | { ok: false; status: number; error: string }> {
  const { buffer, mimeType, ext } = parseDataUrlToBytes(imageBase64);
  if (buffer.length < 100) {
    return { ok: false, status: 400, error: 'Invalid uploaded image data.' };
  }

  const form = new FormData();
  form.append('files', new Blob([new Uint8Array(buffer)], { type: mimeType }), `frame.${ext}`);

  const uploadResp = await fetch(`${spaceBaseUrl}/upload`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(30_000),
  });

  if (!uploadResp.ok) {
    const txt = await uploadResp.text();
    return {
      ok: false,
      status: uploadResp.status,
      error: `Failed to upload image to Hugging Face Space (${uploadResp.status}): ${txt.slice(0, 160)}`,
    };
  }

  const paths = (await uploadResp.json()) as unknown;
  if (!Array.isArray(paths) || typeof paths[0] !== 'string') {
    return {
      ok: false,
      status: 502,
      error: 'Unexpected upload response from Hugging Face Space.',
    };
  }

  return {
    ok: true,
    fileData: {
      path: paths[0],
      meta: { _type: 'gradio.FileData' },
    },
  };
}

export async function runExternalOpenSourceVideo(params: {
  modelId: string;
  prompt: string;
  negativePrompt?: string;
  imageBase64?: string;
  aspectRatio?: string;
  resolution?: string;
  durationSec?: number;
}): Promise<
  | { ok: true; mimeType: string; dataBase64: string; modelUsed: string }
  | { ok: false; status: number; messageBn: string; configured: boolean }
> {
  const model = getModelById(params.modelId);
  if (!model || model.engineMode !== 'real-ai-model' || !model.spaceBaseUrl) {
    return {
      ok: false,
      status: 400,
      configured: false,
      messageBn: 'Please select a valid free Hugging Face AI model.',
    };
  }

  const { width, height } = getTargetDimensions(params.aspectRatio);
  const negPrompt =
    params.negativePrompt?.trim() ||
    'worst quality, inconsistent motion, blurry, jittery, distorted, watermark';

  try {
    // 1. Free FLUX.1-schnell AI scene image generator
    if (model.id === 'hf-flux-schnell') {
      const fluxResult = await runGradioCall(model.spaceBaseUrl, 'infer', [
        params.prompt,
        0,
        true,
        width,
        height,
        4,
      ]);

      if (!fluxResult.ok) {
        return {
          ok: false,
          status: fluxResult.status,
          configured: true,
          messageBn: fluxResult.error,
        };
      }

      const firstItem = fluxResult.payload[0] as { url?: string; path?: string } | undefined;
      const fileUrl =
        firstItem?.url ||
        (firstItem?.path ? `${model.spaceBaseUrl}/file=${firstItem.path}` : undefined);

      if (!fileUrl) {
        return {
          ok: false,
          status: 502,
          configured: true,
          messageBn: 'No image URL returned from FLUX.1-schnell.',
        };
      }

      const fileResp = await fetch(fileUrl, { signal: AbortSignal.timeout(30_000) });
      if (!fileResp.ok) {
        return {
          ok: false,
          status: 502,
          configured: true,
          messageBn: 'Failed to download generated image from Hugging Face Space.',
        };
      }

      const contentType = fileResp.headers.get('content-type') || 'image/webp';
      const buf = Buffer.from(await fileResp.arrayBuffer());
      return {
        ok: true,
        mimeType: contentType,
        dataBase64: buf.toString('base64'),
        modelUsed: model.name,
      };
    }

    // 2. Free Lightricks/LTX-Video-Distilled AI Video (Text-to-Video & Image-to-Video)
    const clampedDuration = Math.min(5, Math.max(2, Math.round(params.durationSec || 3)));
    let targetW = width;
    let targetH = height;
    let endpoint = 'text_to_video';
    let modeStr = 'text-to-video';
    let uploadedFileData: { path: string; meta: { _type: string } } | null = null;

    if (params.imageBase64 && model.supportsImageToVideo) {
      const up = await uploadImageToGradioSpace(model.spaceBaseUrl, params.imageBase64);
      if (!up.ok) {
        return {
          ok: false,
          status: up.status,
          configured: true,
          messageBn: up.error,
        };
      }
      uploadedFileData = up.fileData;
      endpoint = 'image_to_video';
      modeStr = 'image-to-video';

      // Align dimensions automatically to the uploaded image using the Space's own helper
      const dimCheck = await runGradioCall(
        model.spaceBaseUrl,
        'handle_image_upload_for_dims',
        [uploadedFileData, targetH, targetW],
        30_000
      );
      if (dimCheck.ok && Array.isArray(dimCheck.payload)) {
        const hObj = dimCheck.payload[0] as { value?: number } | number | undefined;
        const wObj = dimCheck.payload[1] as { value?: number } | number | undefined;
        const nextH = typeof hObj === 'number' ? hObj : hObj?.value;
        const nextW = typeof wObj === 'number' ? wObj : wObj?.value;
        if (typeof nextH === 'number' && nextH >= 256 && nextH <= 1280) targetH = nextH;
        if (typeof nextW === 'number' && nextW >= 256 && nextW <= 1280) targetW = nextW;
      }
    }

    const callResult = await runGradioCall(model.spaceBaseUrl, endpoint, [
      params.prompt,
      negPrompt,
      uploadedFileData,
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

    if (!callResult.ok) {
      return {
        ok: false,
        status: callResult.status,
        configured: true,
        messageBn: callResult.error,
      };
    }

    const videoWrapper = callResult.payload[0] as
      | { video?: { url?: string; path?: string }; url?: string; path?: string }
      | undefined;
    const videoFile = videoWrapper?.video ?? videoWrapper;
    const videoUrl =
      videoFile?.url ||
      (videoFile?.path ? `${model.spaceBaseUrl}/file=${videoFile.path}` : undefined);

    if (!videoUrl) {
      return {
        ok: false,
        status: 502,
        configured: true,
        messageBn: 'No AI video file was returned by Hugging Face LTX-Video.',
      };
    }

    const mp4Resp = await fetch(videoUrl, { signal: AbortSignal.timeout(45_000) });
    if (!mp4Resp.ok) {
      return {
        ok: false,
        status: 502,
        configured: true,
        messageBn: `Could not download generated video file (${mp4Resp.status}).`,
      };
    }

    const buf = Buffer.from(await mp4Resp.arrayBuffer());
    if (buf.length < 1000) {
      return {
        ok: false,
        status: 502,
        configured: true,
        messageBn: 'Incomplete video file received from Hugging Face model.',
      };
    }

    return {
      ok: true,
      mimeType: 'video/mp4',
      dataBase64: buf.toString('base64'),
      modelUsed: model.name,
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      configured: true,
      messageBn: `Free Hugging Face AI request failed: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  }
}
