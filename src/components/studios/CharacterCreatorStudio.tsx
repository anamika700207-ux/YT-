import React, { useState } from 'react';
import { Loader2, Sparkles, Trash2, Upload, UserCheck, UserPlus, Users } from 'lucide-react';
import { generateCharacterBlueprintApi } from '../../lib/api';
import { deleteCharacter, saveCharacter } from '../../lib/db';
import { useLanguage } from '../../lib/i18n';
import { readAndOptimizeImage, validateImageFile } from '../../lib/validators';
import type { SavedCharacter } from '../../types/studio';

interface CharacterCreatorStudioProps {
  characters: SavedCharacter[];
  onCharactersChanged: () => void;
}

const VOICES: Array<{ value: SavedCharacter['voiceName']; labelEn: string; labelBn: string }> = [
  { value: 'Kore', labelEn: 'Kore (Clear & Natural)', labelBn: 'Kore (স্পষ্ট ও স্বাভাবিক)' },
  { value: 'Puck', labelEn: 'Puck (Young & Energetic)', labelBn: 'Puck (তরুণ ও প্রাণবন্ত)' },
  { value: 'Charon', labelEn: 'Charon (Deep & Mature)', labelBn: 'Charon (গম্ভীর ও পরিণত)' },
  { value: 'Fenrir', labelEn: 'Fenrir (Bold & Action)', labelBn: 'Fenrir (ভরাট ও অ্যাকশন)' },
  { value: 'Zephyr', labelEn: 'Zephyr (Calm & Soft)', labelBn: 'Zephyr (শান্ত ও মৃদু)' },
];

export const CharacterCreatorStudio: React.FC<CharacterCreatorStudioProps> = ({
  characters,
  onCharactersChanged,
}) => {
  const { lang, t } = useLanguage();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [age, setAge] = useState('26');
  const [outfit, setOutfit] = useState('');
  const [faceHair, setFaceHair] = useState('');
  const [description, setDescription] = useState('');
  const [voiceName, setVoiceName] = useState<SavedCharacter['voiceName']>('Puck');
  const [referenceImageDataUrl, setReferenceImageDataUrl] = useState<string | undefined>(undefined);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const errMsg = validateImageFile(file, lang);
    if (errMsg) {
      setError(errMsg);
      return;
    }
    try {
      const dataUrl = await readAndOptimizeImage(file, 720);
      setReferenceImageDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not load image.', 'ছবি লোড করা যায়নি।'));
    }
    e.target.value = '';
  };

  const handleSaveCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!name.trim()) {
      setError(t('Please enter a character name.', 'চরিত্রের নাম লিখুন।'));
      return;
    }

    const finalOutfit =
      outfit.trim() ||
      t('White linen shirt with dark tailored jacket', 'সাদা পাঞ্জাবি ও কালো কটি');
    const finalFaceHair =
      faceHair.trim() ||
      t('Medium dark hair, confident smile', 'মাঝারি কালো চুল, আত্মবিশ্বাসী চেহারা');

    setSaving(true);
    try {
      let personalityBn =
        description.trim() ||
        t(`${name.trim()} — main story character.`, `${name.trim()} — গল্পের প্রধান চরিত্র।`);
      let consistencyPromptEn = `${gender}, ${age}, ${finalFaceHair}, wearing ${finalOutfit}`;
      let recommendedVoice = voiceName;

      try {
        const bp = await generateCharacterBlueprintApi({
          name: name.trim(),
          gender,
          age,
          outfit: finalOutfit,
          faceHair: finalFaceHair,
          description,
          lang,
        });
        personalityBn = bp.personalityBn || personalityBn;
        consistencyPromptEn = bp.consistencyPromptEn || consistencyPromptEn;
        if (bp.recommendedVoice) recommendedVoice = bp.recommendedVoice;
      } catch {
        // Keep local blueprint if offline
      }

      const char: SavedCharacter = {
        id: `char-${Date.now()}`,
        name: name.trim(),
        gender,
        age,
        outfit: finalOutfit,
        faceHair: finalFaceHair,
        description: description.trim(),
        personalityBn,
        consistencyPromptEn,
        voiceName: recommendedVoice,
        referenceImageDataUrl,
        createdAt: Date.now(),
      };

      await saveCharacter(char);
      onCharactersChanged();
      setName('');
      setOutfit('');
      setFaceHair('');
      setDescription('');
      setReferenceImageDataUrl(undefined);
      setSuccessMsg(
        t(
          `"${char.name}" saved! You can now keep this exact look and outfit consistent across all scenes.`,
          `"${char.name}" সংরক্ষণ করা হয়েছে! এখন গল্প বা নাটকের সব দৃশ্যে একই চরিত্র ব্যবহার করতে পারবেন।`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not save character.', 'চরিত্র সেভ করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteCharacter(id);
    onCharactersChanged();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl studio-glass-elevated p-5 sm:p-6 flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-400/20 to-violet-600/25 text-amber-300">
          <Users className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
            {t('Cast & Wardrobe Department', 'কাস্ট ও কস্টিউম স্টুডিও')}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {t('AI Character Creator', 'AI Character Creator — চরিত্র নির্মাতা')}
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            {t(
              'Build custom cast members with locked outfits, facial traits, voice tone, and reference photos for cross-scene consistency.',
              'নিজের পছন্দমতো চরিত্র, পোশাক, ভয়েস ও রেফারেন্স ছবি সেভ করুন যাতে সিনেমার প্রতিটি দৃশ্যে চেহারা এক থাকে।'
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveCharacter}
          className="cinema-frame-corners lg:col-span-6 rounded-3xl studio-glass-elevated p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                {t('Character Name *', 'চরিত্রের নাম *')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('e.g. Liam / Maya', 'যেমন: আরিফ / রাইসা')}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                {t('Gender', 'লিঙ্গ')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { value: 'Male', en: 'Male', bn: 'পুরুষ' },
                  { value: 'Female', en: 'Female', bn: 'নারী' },
                ] as const).map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => setGender(g.value)}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                      gender === g.value
                        ? 'border-amber-400/80 bg-gradient-to-br from-amber-400/20 to-violet-600/30 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    {lang === 'bn' ? g.bn : g.en}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                {t('Age', 'বয়স')}
              </label>
              <input
                type="text"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder={t('e.g. 25 years old', 'যেমন: ২৫ বছর')}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                {t('AI Voice', 'কণ্ঠস্বর (AI Voice)')}
              </label>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value as SavedCharacter['voiceName'])}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-xs text-white"
              >
                {VOICES.map((v) => (
                  <option key={v.value} value={v.value}>
                    {lang === 'bn' ? v.labelBn : v.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              {t('Outfit & Wardrobe Details', 'পোশাক নির্বাচন ও বিবরণ')}
            </label>
            <input
              type="text"
              value={outfit}
              onChange={(e) => setOutfit(e.target.value)}
              placeholder={t(
                'e.g. Blue denim jacket over a white t-shirt',
                'যেমন: নীল ডেনিম জ্যাকেট ও সাদা টি-শার্ট'
              )}
              className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              {t('Face & Hairstyle', 'চেহারা ও চুলের ধরন')}
            </label>
            <input
              type="text"
              value={faceHair}
              onChange={(e) => setFaceHair(e.target.value)}
              placeholder={t(
                'e.g. Long dark hair, round glasses, warm smile',
                'যেমন: লম্বা কালো চুল, চশমা, হাস্যোজ্জ্বল চেহারা'
              )}
              className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              {t('Character Description & Personality', 'চরিত্রের বিস্তারিত বর্ণনা')}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(
                'Describe personality, speaking style, and story role...',
                'চরিত্রের স্বভাব, কথা বলার ধরন ও ভূমিকা লিখুন...'
              )}
              className="w-full rounded-xl border border-white/15 bg-black/50 p-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/20 transition">
              <Upload className="h-4 w-4 text-amber-300" />
              <span>{t('Upload Reference Photo', 'রেফারেন্স ছবি আপলোড')}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
            {referenceImageDataUrl && (
              <img
                src={referenceImageDataUrl}
                alt={t('Character reference', 'রেফারেন্স')}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-xl object-cover border border-amber-400/50"
              />
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs text-emerald-200 flex items-center gap-2">
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="cinema-gold-cta flex w-full min-h-[50px] items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white transition disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            <span>
              {saving
                ? t('Saving Character...', 'চরিত্র সংরক্ষণ হচ্ছে...')
                : t('Save Character to Cast', 'চরিত্র সেভ করুন')}
            </span>
          </button>
        </form>

        {/* Saved Characters Roster */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">
              {t(`Cast Roster (${characters.length})`, `সংরক্ষিত কাস্ট (${characters.length}টি)`)}
            </h3>
          </div>

          {characters.length === 0 ? (
            <div className="rounded-3xl studio-glass p-10 text-center text-sm text-slate-400">
              {t(
                'No characters created yet. Build your first lead character on the left.',
                'এখনো কোনো চরিত্র তৈরি করা হয়নি। বাম পাশ থেকে প্রথম চরিত্র তৈরি করুন।'
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {characters.map((ch) => (
                <div
                  key={ch.id}
                  className="studio-card-3d rounded-2xl studio-glass p-4 flex items-start gap-4"
                >
                  {ch.referenceImageDataUrl ? (
                    <img
                      src={ch.referenceImageDataUrl}
                      alt={ch.name}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 shrink-0 rounded-2xl object-cover border border-amber-400/35"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-400/15 to-violet-600/25 text-xl font-extrabold text-amber-200">
                      {ch.name.slice(0, 1)}
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-base font-bold text-white truncate">
                        {ch.name} ·{' '}
                        <span className="text-xs font-normal text-slate-400">
                          {ch.gender}, {ch.age}
                        </span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleDelete(ch.id)}
                        className="p-2 text-rose-400 hover:text-rose-300"
                        aria-label={t('Delete character', 'মুছে ফেলুন')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-200">
                      {t('Outfit:', 'পোশাক:')} {ch.outfit}
                    </p>
                    <p className="text-xs text-slate-400 line-clamp-2">{ch.personalityBn}</p>
                    <div className="flex items-center gap-1.5 text-[11px] text-amber-300 pt-1">
                      <Sparkles className="h-3 w-3" />
                      <span>
                        {t(
                          `Voice: ${ch.voiceName} · Cross-scene identity locked`,
                          `ভয়েস: ${ch.voiceName} · সব দৃশ্যে কনসিসটেন্ট`
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
