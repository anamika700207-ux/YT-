import { GoogleGenAI, Type } from '@google/genai';

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.');
  }
  return key;
}

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;

export function getAiClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

export function getTtsClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!cachedTtsAi) {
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

export async function enhanceVideoPrompt(params: {
  prompt: string;
  style?: string;
  cameraAngle?: string;
  studioType?: string;
  lang?: 'en' | 'bn';
}) {
  const ai = getAiClient();
  const outLang = params.lang === 'bn' ? 'Bengali (বাংলা)' : 'English';
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `You are an award-winning film director and AI video prompt engineer.
User's raw idea: "${params.prompt}"
Preferred style: "${params.style || 'Cinematic'}"
Camera angle: "${params.cameraAngle || 'Dynamic Medium Shot'}"
Studio category: "${params.studioType || 'General Video'}"

Produce natural outputs:
1. enhancedPromptBn: Rich, vivid description in ${outLang} of the scene with lighting, emotion, movement, and framing.
2. enhancedPromptEn: Professional AI video prompt in English (for diffusion models like LTX-Video / Wan2.1) with lens, lighting, motion, and composition.
3. suggestedNegativePrompt: Clean negative prompt avoiding blur, distortion, watermark, text artifacts.
4. recommendedCamera: Best camera movement from [zoom-in, zoom-out, pan-left, pan-right, ken-burns, action-shake].
5. recommendedMoodMusic: Best mood from [cinematic, comedy, emotional, action, islamic-ambient].`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          enhancedPromptBn: { type: Type.STRING },
          enhancedPromptEn: { type: Type.STRING },
          suggestedNegativePrompt: { type: Type.STRING },
          recommendedCamera: { type: Type.STRING },
          recommendedMoodMusic: { type: Type.STRING },
        },
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  return JSON.parse(text);
}

export async function translateVisualPromptToEnglish(rawPrompt: string): Promise<string> {
  const cleaned = rawPrompt.trim();
  if (!cleaned) return '';
  // If already pure ASCII English, return directly without spending a call
  if (/^[\x20-\x7E\r\n\t]+$/.test(cleaned)) {
    return cleaned;
  }
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Translate and adapt this video/scene description into a vivid, concise English visual prompt (max 60 words) suitable for an AI video diffusion model like LTX-Video. Describe subject, action, lighting, camera motion, and environment. Output ONLY the English prompt text with no quotes or markdown.\n\nInput: "${cleaned}"`,
    });
    const out = (response.text ?? '').trim();
    return out || cleaned;
  } catch {
    return cleaned;
  }
}

export async function generatePromptSuggestions(category: string, lang: 'en' | 'bn' = 'en') {
  const ai = getAiClient();
  const outLang = lang === 'bn' ? 'Bengali (বাংলা)' : 'English';
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Generate 5 creative, high-impact video prompt ideas in ${outLang} (vivid, engaging, cinematic) for the studio category: "${category}".
Each suggestion should have a short catchy title in ${outLang} (titleBn), a full prompt in ${outLang} (promptBn), and a technical AI diffusion prompt in English (promptEn).`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            titleBn: { type: Type.STRING },
            promptBn: { type: Type.STRING },
            promptEn: { type: Type.STRING },
          },
        },
      },
    },
  });

  return JSON.parse((response.text ?? '[]').trim());
}

export async function generateStoryToMoviePlan(params: {
  story: string;
  durationMinutes: number;
  genre?: string;
  lang?: 'en' | 'bn';
  characters?: Array<{
    name: string;
    gender: string;
    age: string;
    outfit: string;
    faceHair: string;
    description: string;
    voiceName?: string;
  }>;
}) {
  const ai = getAiClient();
  const outLang = params.lang === 'bn' ? 'Bengali (বাংলা)' : 'English';
  const targetScenes =
    params.durationMinutes <= 1
      ? 5
      : params.durationMinutes <= 3
        ? 8
        : params.durationMinutes <= 5
          ? 12
          : params.durationMinutes <= 10
            ? 16
            : params.durationMinutes <= 15
              ? 20
              : 24;

  const charContext =
    params.characters && params.characters.length > 0
      ? `Use these exact user-defined characters and preserve their exact appearance, clothing, and voice across EVERY scene:\n${JSON.stringify(params.characters)}`
      : 'Create 2 to 4 memorable characters with fixed clothing, face, hair, and voice details so they remain visually consistent across all scenes.';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Convert this story into a complete cinematic movie production plan in ${outLang} (including English visual prompts per scene for AI video models).

Story: "${params.story}"
Genre/Style: "${params.genre || 'Cinematic Drama'}"
Target Movie Duration: ${params.durationMinutes} minute(s)
Number of scenes to generate: ${targetScenes}
${charContext}

Requirements:
- All text fields (titles, logline, roles, visual descriptions, and dialogues) must be written in natural ${outLang}.
- Keep character outfits, hairstyles, and appearances 100% consistent across all scenes.
- Every scene must include:
  - sceneNumber (1..${targetScenes})
  - titleBn (short scene title in ${outLang})
  - durationSec (realistic seconds per scene, 6 to 15s)
  - visualDescriptionBn (what happens visually in ${outLang})
  - visualPromptEn (detailed English AI visual prompt including the consistent character appearance & outfit)
  - cameraMovement (one of: zoom-in, zoom-out, pan-left, pan-right, ken-burns, action-shake)
  - paletteHex (hex color like #1e1b4b or #312e81 matching scene lighting)
  - accentHex (hex color like #8b5cf6 or #f59e0b)
  - speakerName (name of character speaking or "Narrator")
  - dialogueBn (natural spoken ${outLang} dialogue or narration, 1-2 crisp sentences suitable for TTS)
  - voiceStyle (emotion instruction for TTS, e.g. "Warm, emotional, dramatic")
  - musicMood (one of: cinematic, comedy, emotional, action, islamic-ambient)`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          movieTitleBn: { type: Type.STRING },
          loglineBn: { type: Type.STRING },
          screenplaySummaryBn: { type: Type.STRING },
          characters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                roleBn: { type: Type.STRING },
                appearanceLock: { type: Type.STRING },
                outfitLock: { type: Type.STRING },
                voiceName: { type: Type.STRING },
              },
            },
          },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                titleBn: { type: Type.STRING },
                durationSec: { type: Type.INTEGER },
                visualDescriptionBn: { type: Type.STRING },
                visualPromptEn: { type: Type.STRING },
                cameraMovement: { type: Type.STRING },
                paletteHex: { type: Type.STRING },
                accentHex: { type: Type.STRING },
                speakerName: { type: Type.STRING },
                dialogueBn: { type: Type.STRING },
                voiceStyle: { type: Type.STRING },
                musicMood: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim());
}

export async function generateStudioScript(params: {
  studio: 'funny' | 'drama' | 'action';
  subGenre: string;
  idea: string;
  lang?: 'en' | 'bn';
  characters?: Array<{ name: string; description: string; outfit: string }>;
}) {
  const ai = getAiClient();
  const outLang = params.lang === 'bn' ? 'Bengali (বাংলা)' : 'English';
  const studioLabel =
    params.studio === 'funny'
      ? 'Comedy & Viral Funny Video'
      : params.studio === 'drama'
        ? 'Emotional/Social/Inspirational Drama & Short Film'
        : 'High-Octane Cinematic Action & Superhero Movie';

  const charNote =
    params.characters && params.characters.length > 0
      ? `Featured Characters: ${params.characters.map((c) => `${c.name} (${c.outfit}, ${c.description})`).join('; ')}`
      : '';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Create a 4-scene short video script in ${outLang} for: ${studioLabel} — Sub-genre: "${params.subGenre}".
User idea: "${params.idea}"
${charNote}

Return JSON with titleBn (title in ${outLang}), hookLineBn (hook in ${outLang}), and 4 tightly paced scenes in ${outLang} (each 6-8 seconds, total ~28 seconds ideal for daily reels/shorts).`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          titleBn: { type: Type.STRING },
          hookLineBn: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                titleBn: { type: Type.STRING },
                durationSec: { type: Type.INTEGER },
                visualDescriptionBn: { type: Type.STRING },
                visualPromptEn: { type: Type.STRING },
                cameraMovement: { type: Type.STRING },
                speakerName: { type: Type.STRING },
                dialogueBn: { type: Type.STRING },
                voiceStyle: { type: Type.STRING },
                musicMood: { type: Type.STRING },
                paletteHex: { type: Type.STRING },
                accentHex: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim());
}

export async function generateCharacterBlueprint(params: {
  name: string;
  gender: string;
  age: string;
  outfit: string;
  faceHair: string;
  description: string;
  lang?: 'en' | 'bn';
}) {
  const ai = getAiClient();
  const outLang = params.lang === 'bn' ? 'Bengali (বাংলা)' : 'English';
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Create a reusable AI character consistency profile for a movie character.
Name: ${params.name}
Gender: ${params.gender}
Age: ${params.age}
Outfit: ${params.outfit}
Face & Hair: ${params.faceHair}
Extra notes: ${params.description}

Return:
- personalityBn: Short character bio & speaking style in ${outLang} (2 sentences).
- consistencyPromptEn: A precise English visual anchor prompt describing exact age, facial features, hairstyle, and outfit so it stays identical across every movie scene.
- recommendedVoice: One of [Puck, Charon, Kore, Fenrir, Zephyr].`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          personalityBn: { type: Type.STRING },
          consistencyPromptEn: { type: Type.STRING },
          recommendedVoice: { type: Type.STRING },
        },
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim());
}

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

export async function generateSpeechWav(params: {
  text: string;
  voiceName?: string;
  style?: string;
  multiSpeaker?: Array<{ speaker: string; text: string; voiceName: string; style?: string }>;
}): Promise<{ audioDataUrl: string; mimeType: string }> {
  const ttsAi = getTtsClient();

  if (params.multiSpeaker && params.multiSpeaker.length === 2) {
    const [s1, s2] = params.multiSpeaker;
    const v1 = ALLOWED_VOICES.has(s1.voiceName) ? s1.voiceName : 'Puck';
    const v2 = ALLOWED_VOICES.has(s2.voiceName) ? s2.voiceName : 'Kore';

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `${s1.speaker}: ${s1.text}`,
              speechMetadata: {
                speaker: s1.speaker,
                style: s1.style || 'Natural expressive dialogue',
              },
            },
            {
              text: `${s2.speaker}: ${s2.text}`,
              speechMetadata: {
                speaker: s2.speaker,
                style: s2.style || 'Natural expressive response',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              {
                speaker: s1.speaker,
                voiceConfig: { prebuiltVoiceConfig: { voiceName: v1 } },
              },
              {
                speaker: s2.speaker,
                voiceConfig: { prebuiltVoiceConfig: { voiceName: v2 } },
              },
            ],
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('Failed to generate voice audio.');
    }
    return {
      audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
      mimeType: 'audio/wav',
    };
  }

  const chosenVoice = params.voiceName && ALLOWED_VOICES.has(params.voiceName) ? params.voiceName : 'Kore';
  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text,
            speechMetadata: {
              style: params.style || 'Clear, cinematic, expressive narration',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: chosenVoice },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Failed to generate voice audio.');
  }
  return {
    audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
    mimeType: 'audio/wav',
  };
}
