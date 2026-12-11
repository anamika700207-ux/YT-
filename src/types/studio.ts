export type StudioPageId =
  | 'home'
  | 'movie-maker'
  | 'funny'
  | 'drama'
  | 'action'
  | 'image-to-video'
  | 'text-to-video'
  | 'story-to-movie'
  | 'characters'
  | 'editor'
  | 'creations';

export type AspectRatioPreset = '9:16' | '16:9' | '1:1' | '4:5' | 'custom';
export type ResolutionPreset = '480p' | '720p' | '1080p' | '2K' | '4K';

export type CameraMovement =
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'ken-burns'
  | 'action-shake'
  | 'static';

export type CharacterMotion =
  | 'none'
  | 'gentle-breathe'
  | 'walk-pan'
  | 'talking-pulse'
  | 'action-dash';

export type MusicMood =
  | 'none'
  | 'cinematic'
  | 'comedy'
  | 'emotional'
  | 'action'
  | 'islamic-ambient';

export type TransitionType = 'cut' | 'fade' | 'slide' | 'zoom' | 'flash';

export interface VideoRenderSettings {
  aspectRatio: AspectRatioPreset;
  customWidthRatio: number;
  customHeightRatio: number;
  resolution: ResolutionPreset;
  modelId: string;
  lowRamMode: boolean;
}

export interface AIModelStatus {
  id: string;
  name: string;
  banglaName: string;
  provider: string;
  category: 'video' | 'image' | 'composer';
  engineMode: 'studio-motion-renderer' | 'real-ai-model';
  isFreeOpenSource: boolean;
  supportsTextToVideo: boolean;
  supportsImageToVideo: boolean;
  supportedResolutions: ResolutionPreset[];
  maxClipSeconds: number;
  descriptionBn: string;
  requirementsBn: string;
  available: boolean;
  statusMessageBn: string;
}

export interface SavedCharacter {
  id: string;
  name: string;
  gender: string;
  age: string;
  outfit: string;
  faceHair: string;
  description: string;
  personalityBn: string;
  consistencyPromptEn: string;
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  referenceImageDataUrl?: string;
  createdAt: number;
}

export interface SavedCreation {
  id: string;
  title: string;
  type: 'video' | 'movie' | 'image';
  studio: string;
  prompt: string;
  aspectRatio: string;
  resolution: ResolutionPreset;
  durationSec: number;
  engineMode: 'studio-motion-renderer' | 'real-ai-model';
  modelName: string;
  mimeType: string;
  blob: Blob;
  thumbnailDataUrl: string;
  createdAt: number;
}

export interface StoryScene {
  sceneNumber: number;
  titleBn: string;
  durationSec: number;
  visualDescriptionBn: string;
  visualPromptEn: string;
  cameraMovement: CameraMovement;
  paletteHex: string;
  accentHex: string;
  speakerName: string;
  dialogueBn: string;
  voiceStyle: string;
  musicMood: MusicMood;
  customImageDataUrl?: string;
  ttsAudioDataUrl?: string;
  characterId?: string;
  transition?: TransitionType;
}

export interface StoryMoviePlan {
  movieTitleBn: string;
  loglineBn: string;
  screenplaySummaryBn: string;
  characters: Array<{
    name: string;
    roleBn: string;
    appearanceLock: string;
    outfitLock: string;
    voiceName: string;
  }>;
  scenes: StoryScene[];
}

export interface DailyGoalStats {
  dateKey: string;
  videoCount: number;
  totalSeconds: number;
}

export interface EditorClip {
  id: string;
  name: string;
  blob: Blob;
  url: string;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  transition: TransitionType;
  thumbnailDataUrl?: string;
}
