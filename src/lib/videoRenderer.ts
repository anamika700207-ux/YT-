import type {
  AspectRatioPreset,
  CameraMovement,
  CharacterMotion,
  EditorClip,
  MusicMood,
  ResolutionPreset,
  SavedCharacter,
  StoryScene,
  TransitionType,
} from '../types/studio';

export function getPixelDimensions(
  aspectRatio: AspectRatioPreset,
  resolution: ResolutionPreset,
  customW = 16,
  customH = 9,
  lowRamMode = false
): { width: number; height: number; cappedNote?: string } {
  const baseShortSide =
    resolution === '480p'
      ? 480
      : resolution === '720p'
        ? 720
        : resolution === '1080p'
          ? 1080
          : resolution === '2K'
            ? 1440
            : 2160;

  // On low-RAM mobile mode, cap rendering safely at 720p so Android Chrome does not crash
  const effectiveShort = lowRamMode ? Math.min(baseShortSide, 720) : Math.min(baseShortSide, 1080);
  const cappedNote =
    lowRamMode && baseShortSide > 720
      ? 'Rendered at 720p to protect mobile RAM'
      : baseShortSide > 1080
        ? 'Browser renderer supports up to 1080p'
        : undefined;

  let rw = 16;
  let rh = 9;
  if (aspectRatio === '9:16') {
    rw = 9;
    rh = 16;
  } else if (aspectRatio === '1:1') {
    rw = 1;
    rh = 1;
  } else if (aspectRatio === '4:5') {
    rw = 4;
    rh = 5;
  } else if (aspectRatio === 'custom') {
    rw = Math.max(1, customW || 16);
    rh = Math.max(1, customH || 9);
  }

  let width: number;
  let height: number;
  if (rw >= rh) {
    height = effectiveShort;
    width = Math.round((effectiveShort * rw) / rh);
  } else {
    width = effectiveShort;
    height = Math.round((effectiveShort * rh) / rw);
  }

  // Ensure even dimensions for H.264 / VP9 encoding
  width = width % 2 === 0 ? width : width + 1;
  height = height % 2 === 0 ? height : height + 1;
  return { width, height, cappedNote };
}

export function detectVideoCapabilities(): {
  hasWebCodecs: boolean;
  preferredMimeType: string;
  nativeMp4: boolean;
} {
  const hasWebCodecs = typeof window !== 'undefined' && 'VideoEncoder' in window;
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];

  let preferredMimeType = 'video/webm';
  if (typeof MediaRecorder !== 'undefined') {
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported(mime)) {
        preferredMimeType = mime;
        break;
      }
    }
  }

  return {
    hasWebCodecs,
    preferredMimeType,
    nativeMp4: preferredMimeType.startsWith('video/mp4'),
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image.'));
    img.src = src;
  });
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function scheduleProceduralMusic(
  ctx: AudioContext,
  dest: MediaStreamAudioDestinationNode,
  mood: MusicMood,
  startTime: number,
  durationSec: number
) {
  if (mood === 'none' || durationSec <= 0) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.14, startTime);
  master.connect(dest);

  const chordMap: Record<Exclude<MusicMood, 'none'>, number[]> = {
    cinematic: [130.81, 164.81, 196.0, 246.94],
    comedy: [261.63, 329.63, 392.0, 440.0],
    emotional: [146.83, 174.61, 220.0, 261.63],
    action: [110.0, 130.81, 164.81, 220.0],
    'islamic-ambient': [146.83, 220.0, 293.66, 329.63],
  };

  const notes = chordMap[mood];
  const stepSec = mood === 'action' ? 0.35 : mood === 'comedy' ? 0.45 : 1.4;
  let t = startTime;
  let idx = 0;

  while (t < startTime + durationSec) {
    const freq = notes[idx % notes.length];
    const osc = ctx.createOscillator();
    const noteGain = ctx.createGain();
    osc.type = mood === 'action' ? 'sawtooth' : mood === 'comedy' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(mood === 'action' ? 900 : 650, t);

    const noteLen = Math.min(stepSec * 1.15, startTime + durationSec - t);
    noteGain.gain.setValueAtTime(0.001, t);
    noteGain.gain.exponentialRampToValueAtTime(0.28, t + Math.min(0.08, noteLen * 0.25));
    noteGain.gain.exponentialRampToValueAtTime(0.001, t + noteLen);

    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(master);

    osc.start(t);
    osc.stop(t + noteLen + 0.02);

    t += stepSec;
    idx++;
  }
}

async function decodeAudioDataUrl(ctx: AudioContext, dataUrl: string): Promise<AudioBuffer | null> {
  try {
    const resp = await fetch(dataUrl);
    const arr = await resp.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  } catch {
    return null;
  }
}

export interface RenderSceneInput {
  titleBn: string;
  dialogueBn?: string;
  visualDescriptionBn?: string;
  durationSec: number;
  imageDataUrl?: string;
  cameraMovement?: CameraMovement;
  characterMotion?: CharacterMotion;
  paletteHex?: string;
  accentHex?: string;
  musicMood?: MusicMood;
  ttsAudioDataUrl?: string;
  character?: SavedCharacter;
  transition?: TransitionType;
}

export async function renderStoryboardToVideo(params: {
  scenes: RenderSceneInput[];
  width: number;
  height: number;
  fps?: number;
  showSubtitles?: boolean;
  lang?: 'en' | 'bn';
  onProgress?: (percent: number, label: string) => void;
}): Promise<{ blob: Blob; mimeType: string; thumbnailDataUrl: string; totalDurationSec: number }> {
  const fps = params.fps ?? 24;
  const isBn = params.lang === 'bn';
  const { width, height, scenes } = params;
  const caps = detectVideoCapabilities();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(isBn ? 'ক্যানভাস রেন্ডারার শুরু করা যায়নি।' : 'Could not initialize canvas renderer.');
  }

  // Preload scene images and character images
  params.onProgress?.(4, isBn ? 'ছবি ও দৃশ্য প্রস্তুত করা হচ্ছে...' : 'Preparing images and scenes...');
  const loadedSceneImages = await Promise.all(
    scenes.map((s) => (s.imageDataUrl ? loadImage(s.imageDataUrl).catch(() => null) : Promise.resolve(null)))
  );
  const loadedCharImages = await Promise.all(
    scenes.map((s) =>
      s.character?.referenceImageDataUrl
        ? loadImage(s.character.referenceImageDataUrl).catch(() => null)
        : Promise.resolve(null)
    )
  );

  // Set up Web Audio mixing (TTS voiceover + ambient music)
  const audioCtx = new AudioContext();
  const audioDest = audioCtx.createMediaStreamDestination();

  // Keep audio stream alive even in silent gaps
  const silentOsc = audioCtx.createOscillator();
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0.0001;
  silentOsc.connect(silentGain);
  silentGain.connect(audioDest);
  silentOsc.start();

  const decodedTtsBuffers = await Promise.all(
    scenes.map((s) => (s.ttsAudioDataUrl ? decodeAudioDataUrl(audioCtx, s.ttsAudioDataUrl) : Promise.resolve(null)))
  );

  const sceneDurations = scenes.map((s, idx) => {
    const ttsDur = decodedTtsBuffers[idx]?.duration ?? 0;
    return Math.max(s.durationSec || 5, Math.ceil(ttsDur + 0.6));
  });
  const totalDurationSec = sceneDurations.reduce((acc, d) => acc + d, 0);

  const canvasStream = canvas.captureStream(fps);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: caps.preferredMimeType,
    videoBitsPerSecond: width >= 1080 ? 3_500_000 : 1_800_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const recordingFinished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: caps.preferredMimeType }));
    };
    recorder.onerror = () => reject(new Error('Video recording failed.'));
  });

  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  recorder.start(250);

  // Schedule all scene audio on AudioContext timeline
  let audioOffset = audioCtx.currentTime + 0.08;
  scenes.forEach((scene, idx) => {
    const dur = sceneDurations[idx];
    scheduleProceduralMusic(audioCtx, audioDest, scene.musicMood ?? 'cinematic', audioOffset, dur);
    const ttsBuf = decodedTtsBuffers[idx];
    if (ttsBuf) {
      const src = audioCtx.createBufferSource();
      src.buffer = ttsBuf;
      const g = audioCtx.createGain();
      g.gain.value = 1.15;
      src.connect(g);
      g.connect(audioDest);
      src.start(audioOffset + 0.2);
    }
    audioOffset += dur;
  });

  let thumbnailDataUrl = '';
  const frameIntervalMs = 1000 / fps;
  let elapsedOverall = 0;

  for (let sIdx = 0; sIdx < scenes.length; sIdx++) {
    const scene = scenes[sIdx];
    const dur = sceneDurations[sIdx];
    const totalFrames = Math.max(1, Math.round(dur * fps));
    const sceneImg = loadedSceneImages[sIdx];
    const charImg = loadedCharImages[sIdx];

    for (let f = 0; f < totalFrames; f++) {
      const frameStart = performance.now();
      const t = f / Math.max(1, totalFrames - 1); // 0..1 inside scene

      // Background base
      const bg1 = scene.paletteHex || '#130b2e';
      const accent = scene.accentHex || '#7c3aed';
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, bg1);
      grad.addColorStop(0.55, '#090616');
      grad.addColorStop(1, '#040308');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Draw photo or animated procedural cinema backdrop
      if (sceneImg) {
        const imgAspect = sceneImg.width / sceneImg.height;
        const canvasAspect = width / height;
        let baseW = width;
        let baseH = height;
        if (imgAspect > canvasAspect) {
          baseH = height;
          baseW = height * imgAspect;
        } else {
          baseW = width;
          baseH = width / imgAspect;
        }

        const cam = scene.cameraMovement ?? 'ken-burns';
        let scale = 1.06;
        let offsetX = 0;
        let offsetY = 0;
        if (cam === 'zoom-in') {
          scale = 1.0 + t * 0.18;
        } else if (cam === 'zoom-out') {
          scale = 1.18 - t * 0.18;
        } else if (cam === 'pan-left') {
          scale = 1.16;
          offsetX = (0.5 - t) * width * 0.12;
        } else if (cam === 'pan-right') {
          scale = 1.16;
          offsetX = (t - 0.5) * width * 0.12;
        } else if (cam === 'ken-burns') {
          scale = 1.04 + t * 0.14;
          offsetX = Math.sin(t * Math.PI) * width * 0.04;
          offsetY = -t * height * 0.03;
        } else if (cam === 'action-shake') {
          scale = 1.12;
          offsetX = Math.sin(f * 1.9) * width * 0.015;
          offsetY = Math.cos(f * 2.3) * height * 0.015;
        }

        if (scene.characterMotion === 'gentle-breathe') {
          scale += Math.sin(t * Math.PI * 4) * 0.015;
        } else if (scene.characterMotion === 'walk-pan') {
          offsetY += Math.abs(Math.sin(t * Math.PI * 8)) * height * 0.012;
        } else if (scene.characterMotion === 'action-dash') {
          offsetX += Math.sin(t * Math.PI * 6) * width * 0.025;
        }

        const drawW = baseW * scale;
        const drawH = baseH * scale;
        const dx = (width - drawW) / 2 + offsetX;
        const dy = (height - drawH) / 2 + offsetY;
        ctx.drawImage(sceneImg, dx, dy, drawW, drawH);
      } else {
        // Procedural cinematic motion stage for script-based scenes
        const orbX = width * (0.25 + 0.5 * Math.sin(t * Math.PI + sIdx));
        const orbY = height * (0.3 + 0.2 * Math.cos(t * Math.PI * 1.3));
        const rad = ctx.createRadialGradient(orbX, orbY, 10, orbX, orbY, Math.max(width, height) * 0.6);
        rad.addColorStop(0, `${accent}55`);
        rad.addColorStop(1, 'transparent');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, width, height);

        // Subtle film light rays / particles
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = '#ffffff';
        for (let p = 0; p < 16; p++) {
          const px = ((p * 97 + f * (1.2 + (p % 3))) % (width + 40)) - 20;
          const py = ((p * 131 + f * 0.6) % (height + 40)) - 20;
          const r = 1.5 + (p % 3);
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Center visual description card for non-photo scene
        ctx.save();
        ctx.textAlign = 'center';
        const titleFontSize = Math.max(20, Math.round(width * 0.042));
        ctx.font = `700 ${titleFontSize}px "Hind Siliguri", "Outfit", sans-serif`;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillText(scene.titleBn, width / 2, height * 0.36);

        if (scene.visualDescriptionBn) {
          const descSize = Math.max(15, Math.round(width * 0.026));
          ctx.font = `500 ${descSize}px "Hind Siliguri", sans-serif`;
          ctx.fillStyle = 'rgba(226,232,240,0.82)';
          const lines = wrapTextLines(ctx, scene.visualDescriptionBn, width * 0.78).slice(0, 3);
          lines.forEach((line, lIdx) => {
            ctx.fillText(line, width / 2, height * 0.44 + lIdx * (descSize * 1.45));
          });
        }
        ctx.restore();
      }

      // Character portrait overlay if attached with consistent appearance
      if (charImg && scene.character) {
        const badgeSize = Math.round(Math.min(width, height) * 0.16);
        const bx = Math.round(width * 0.05);
        const by = Math.round(height * 0.05);
        const pulse =
          scene.characterMotion === 'talking-pulse' ? 1 + Math.sin(f * 0.45) * 0.04 : 1;

        ctx.save();
        ctx.beginPath();
        ctx.arc(bx + badgeSize / 2, by + badgeSize / 2, (badgeSize / 2) * pulse, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(charImg, bx, by, badgeSize, badgeSize);
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx + badgeSize / 2, by + badgeSize / 2, (badgeSize / 2) * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Measured bottom contrast scrim & Bengali subtitle rendering
      if (params.showSubtitles !== false && scene.dialogueBn) {
        const scrimGrad = ctx.createLinearGradient(0, height * 0.65, 0, height);
        scrimGrad.addColorStop(0, 'rgba(0,0,0,0)');
        scrimGrad.addColorStop(1, 'rgba(0,0,0,0.84)');
        ctx.fillStyle = scrimGrad;
        ctx.fillRect(0, height * 0.65, width, height * 0.35);

        ctx.save();
        ctx.textAlign = 'center';
        const subSize = Math.max(16, Math.round(width * 0.032));
        ctx.font = `600 ${subSize}px "Hind Siliguri", sans-serif`;
        const subLines = wrapTextLines(ctx, scene.dialogueBn, width * 0.84).slice(0, 3);
        const startY = height - subLines.length * (subSize * 1.38) - height * 0.05;
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#ffffff';
        subLines.forEach((line, lIdx) => {
          ctx.fillText(line, width / 2, startY + lIdx * (subSize * 1.38));
        });
        ctx.restore();
      }

      // Transition fade in/out
      const transition = scene.transition ?? 'fade';
      if (transition === 'fade') {
        if (f < 8) {
          ctx.fillStyle = `rgba(0,0,0,${1 - f / 8})`;
          ctx.fillRect(0, 0, width, height);
        } else if (f > totalFrames - 8) {
          ctx.fillStyle = `rgba(0,0,0,${(f - (totalFrames - 8)) / 8})`;
          ctx.fillRect(0, 0, width, height);
        }
      } else if (transition === 'flash' && f < 6) {
        ctx.fillStyle = `rgba(255,255,255,${1 - f / 6})`;
        ctx.fillRect(0, 0, width, height);
      }

      if (!thumbnailDataUrl && f === Math.min(4, totalFrames - 1)) {
        thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.75);
      }

      elapsedOverall += 1 / fps;
      const pct = Math.min(96, Math.round(10 + (elapsedOverall / totalDurationSec) * 85));
      if (f % 6 === 0) {
        params.onProgress?.(
          pct,
          isBn
            ? `দৃশ্য ${sIdx + 1}/${scenes.length} রেন্ডার হচ্ছে...`
            : `Rendering scene ${sIdx + 1}/${scenes.length}...`
        );
      }

      const spent = performance.now() - frameStart;
      const waitMs = Math.max(4, frameIntervalMs - spent);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  recorder.stop();
  silentOsc.stop();
  const rawBlob = await recordingFinished;
  await audioCtx.close().catch(() => {});

  params.onProgress?.(100, isBn ? 'ভিডিও প্রস্তুত!' : 'Video ready!');
  return {
    blob: rawBlob,
    mimeType: caps.preferredMimeType,
    thumbnailDataUrl,
    totalDurationSec,
  };
}

export async function renderEditorTimeline(params: {
  clips: EditorClip[];
  width: number;
  height: number;
  musicMood: MusicMood;
  customMusicFile?: File | null;
  voiceoverAudioDataUrl?: string | null;
  overlayText?: string;
  overlayPosition?: 'top' | 'center' | 'bottom';
  lang?: 'en' | 'bn';
  onProgress?: (percent: number, label: string) => void;
}): Promise<{ blob: Blob; mimeType: string; thumbnailDataUrl: string; totalDurationSec: number }> {
  const fps = 24;
  const isBn = params.lang === 'bn';
  const { width, height, clips } = params;
  const caps = detectVideoCapabilities();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(isBn ? 'এডিটর ক্যানভাস চালু করা যায়নি।' : 'Could not initialize editor canvas.');
  }

  const audioCtx = new AudioContext();
  const audioDest = audioCtx.createMediaStreamDestination();
  const silentOsc = audioCtx.createOscillator();
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0.0001;
  silentOsc.connect(silentGain);
  silentGain.connect(audioDest);
  silentOsc.start();

  const totalDurationSec = clips.reduce(
    (sum, c) => sum + Math.max(0.5, c.trimEndSec - c.trimStartSec),
    0
  );

  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  // Schedule background music or custom audio
  const startAt = audioCtx.currentTime + 0.1;
  if (params.customMusicFile) {
    try {
      const arr = await params.customMusicFile.arrayBuffer();
      const buf = await audioCtx.decodeAudioData(arr);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = audioCtx.createGain();
      gain.gain.value = 0.45;
      src.connect(gain);
      gain.connect(audioDest);
      src.start(startAt);
      src.stop(startAt + totalDurationSec);
    } catch {
      scheduleProceduralMusic(audioCtx, audioDest, params.musicMood, startAt, totalDurationSec);
    }
  } else {
    scheduleProceduralMusic(audioCtx, audioDest, params.musicMood, startAt, totalDurationSec);
  }

  if (params.voiceoverAudioDataUrl) {
    const voBuf = await decodeAudioDataUrl(audioCtx, params.voiceoverAudioDataUrl);
    if (voBuf) {
      const src = audioCtx.createBufferSource();
      src.buffer = voBuf;
      const g = audioCtx.createGain();
      g.gain.value = 1.2;
      src.connect(g);
      g.connect(audioDest);
      src.start(startAt + 0.15);
    }
  }

  const stream = new MediaStream([
    ...canvas.captureStream(fps).getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);
  const recorder = new MediaRecorder(stream, {
    mimeType: caps.preferredMimeType,
    videoBitsPerSecond: 2_200_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: caps.preferredMimeType }));
    recorder.onerror = () => reject(new Error('Export failed.'));
  });

  recorder.start(250);

  let thumbnailDataUrl = '';
  let elapsed = 0;

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const clipDuration = Math.max(0.5, clip.trimEndSec - clip.trimStartSec);
    const video = document.createElement('video');
    video.src = clip.url;
    video.muted = true;
    video.playsInline = true;

    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error(`Could not load clip "${clip.name}".`));
    });

    video.currentTime = clip.trimStartSec;
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
    });

    await video.play().catch(() => {});

    const frames = Math.max(1, Math.round(clipDuration * fps));
    for (let f = 0; f < frames; f++) {
      const frameStart = performance.now();
      ctx.fillStyle = '#05030a';
      ctx.fillRect(0, 0, width, height);

      // Fit video cover into target aspect ratio
      const vw = video.videoWidth || width;
      const vh = video.videoHeight || height;
      const vAspect = vw / vh;
      const cAspect = width / height;
      let dw = width;
      let dh = height;
      if (vAspect > cAspect) {
        dh = height;
        dw = height * vAspect;
      } else {
        dw = width;
        dh = width / vAspect;
      }

      let dx = (width - dw) / 2;
      if (clip.transition === 'slide' && f < 10) {
        dx += ((10 - f) / 10) * width * 0.4;
      }
      ctx.drawImage(video, dx, (height - dh) / 2, dw, dh);

      if (clip.transition === 'fade' && f < 8) {
        ctx.fillStyle = `rgba(0,0,0,${1 - f / 8})`;
        ctx.fillRect(0, 0, width, height);
      } else if (clip.transition === 'flash' && f < 5) {
        ctx.fillStyle = `rgba(255,255,255,${1 - f / 5})`;
        ctx.fillRect(0, 0, width, height);
      }

      if (params.overlayText?.trim()) {
        ctx.save();
        ctx.textAlign = 'center';
        const fontSize = Math.max(18, Math.round(width * 0.036));
        ctx.font = `700 ${fontSize}px "Hind Siliguri", sans-serif`;
        const yPos =
          params.overlayPosition === 'top'
            ? height * 0.14
            : params.overlayPosition === 'center'
              ? height * 0.52
              : height * 0.86;
        ctx.shadowColor = 'rgba(0,0,0,0.92)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#ffffff';
        const lines = wrapTextLines(ctx, params.overlayText.trim(), width * 0.84).slice(0, 2);
        lines.forEach((l, li) => ctx.fillText(l, width / 2, yPos + li * (fontSize * 1.35)));
        ctx.restore();
      }

      if (!thumbnailDataUrl && f === Math.min(3, frames - 1)) {
        thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.75);
      }

      elapsed += 1 / fps;
      if (f % 6 === 0) {
        params.onProgress?.(
          Math.min(96, Math.round((elapsed / totalDurationSec) * 95)),
          isBn
            ? `ক্লিপ ${i + 1}/${clips.length} প্রসেস হচ্ছে...`
            : `Processing clip ${i + 1}/${clips.length}...`
        );
      }

      const spent = performance.now() - frameStart;
      await new Promise((r) => setTimeout(r, Math.max(4, 1000 / fps - spent)));
    }

    video.pause();
  }

  recorder.stop();
  silentOsc.stop();
  const rawBlob = await finished;
  await audioCtx.close().catch(() => {});

  params.onProgress?.(100, isBn ? 'এক্সপোর্ট সম্পন্ন!' : 'Export complete!');
  return {
    blob: rawBlob,
    mimeType: caps.preferredMimeType,
    thumbnailDataUrl,
    totalDurationSec,
  };
}

export async function convertBlobToMp4IfPossible(
  blob: Blob,
  onStatus?: (msg: string) => void,
  targetQuality?: ResolutionPreset,
  lang: 'en' | 'bn' = 'en'
): Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> {
  const isBn = lang === 'bn';
  if (blob.type.startsWith('video/mp4') && !targetQuality) {
    return { blob, ext: 'mp4' };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { blob, ext: blob.type.startsWith('video/mp4') ? 'mp4' : 'webm' };
  }

  try {
    const qualityLabel =
      targetQuality === '720p'
        ? '720p HD'
        : targetQuality === '1080p'
          ? '1080p Full HD'
          : targetQuality || 'MP4';
    onStatus?.(
      isBn
        ? `${qualityLabel} MP4 ফরম্যাটে প্রস্তুত করা হচ্ছে...`
        : `Preparing ${qualityLabel} MP4...`
    );
    const query = targetQuality ? `?quality=${encodeURIComponent(targetQuality)}` : '';
    const resp = await fetch(`/api/video/export-mp4${query}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: blob,
    });
    if (!resp.ok) {
      return { blob, ext: blob.type.startsWith('video/mp4') ? 'mp4' : 'webm' };
    }
    const mp4Blob = await resp.blob();
    return { blob: mp4Blob, ext: 'mp4' };
  } catch {
    return { blob, ext: blob.type.startsWith('video/mp4') ? 'mp4' : 'webm' };
  }
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function extractVideoThumbnailAndDuration(
  blob: Blob,
  fallbackDurationSec = 3
): Promise<{ thumbnailDataUrl: string; durationSec: number }> {
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = url;

      const finish = (thumb: string, dur: number) => {
        resolve({
          thumbnailDataUrl: thumb,
          durationSec: Number.isFinite(dur) && dur > 0 ? Math.round(dur * 10) / 10 : fallbackDurationSec,
        });
      };

      const timeout = setTimeout(() => finish('', fallbackDurationSec), 5000);

      video.onloadeddata = () => {
        try {
          video.currentTime = Math.min(0.2, (video.duration || 1) * 0.2);
        } catch {
          clearTimeout(timeout);
          finish('', video.duration || fallbackDurationSec);
        }
      };

      video.onseeked = () => {
        clearTimeout(timeout);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 360;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            finish(canvas.toDataURL('image/jpeg', 0.78), video.duration || fallbackDurationSec);
            return;
          }
        } catch {
          // Ignore canvas error
        }
        finish('', video.duration || fallbackDurationSec);
      };

      video.onerror = () => {
        clearTimeout(timeout);
        finish('', fallbackDurationSec);
      };
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 6000);
  }
}
