import { useRef, useState } from 'react';
import {
  BarChart3,
  Code2,
  ImagePlus,
  Link2,
  Plus,
  Sigma,
  Trash2,
  X,
} from 'lucide-react';
import { api, fileToDataUrl } from '../lib/api';
import type { Category, PublicUser, QuotedThoughtPreview, Thought, ThoughtImage } from '../types';
import { Avatar } from './Avatar';
import { MathBlock } from './MathBlock';
import { SafeImage } from './SafeImage';

interface ThoughtComposerProps {
  user: PublicUser | null;
  categories: Category[];
  placeholder?: string;
  submitLabel?: string;
  defaultCategory?: string;
  quotedThought?: QuotedThoughtPreview | null;
  parentThoughtId?: string | null;
  compact?: boolean;
  onPublished: (thought: Thought) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
  onCancel?: () => void;
}

const CODE_LANGUAGES = ['python', 'typescript', 'javascript', 'css', 'sql', 'rust', 'r', 'text'];

export function ThoughtComposer({
  user,
  categories,
  placeholder = 'Share a discovery, observation, hypothesis, or field note...',
  submitLabel = 'Publish',
  defaultCategory,
  quotedThought = null,
  parentThoughtId = null,
  compact = false,
  onPublished,
  onRequireAuth,
  onToast,
  onCancel,
}: ThoughtComposerProps) {
  const [body, setBody] = useState('');
  const [categorySlug, setCategorySlug] = useState(
    defaultCategory || categories[0]?.slug || 'architecture'
  );
  const [topicsInput, setTopicsInput] = useState('');
  const [images, setImages] = useState<ThoughtImage[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [showMath, setShowMath] = useState(false);
  const [mathExpression, setMathExpression] = useState('');

  const [showCode, setShowCode] = useState(false);
  const [codeLanguage, setCodeLanguage] = useState('python');
  const [codeContent, setCodeContent] = useState('');

  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollDurationDays, setPollDurationDays] = useState(3);

  const [showLink, setShowLink] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkSummary, setLinkSummary] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const remainingChars = 1200 - body.length;

  const handleUploadImages = async (files: FileList | null) => {
    if (!files || !files.length) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    const slotsLeft = 4 - images.length;
    if (slotsLeft <= 0) {
      onToast('You can attach up to 4 images per post.');
      return;
    }
    const selected = Array.from(files).slice(0, slotsLeft);
    setUploadingImage(true);
    setError(null);
    try {
      const uploaded: ThoughtImage[] = [];
      for (const file of selected) {
        const dataUrl = await fileToDataUrl(file);
        const res = await api.uploadImage(dataUrl);
        uploaded.push({
          url: res.url,
          alt: file.name.replace(/\.[^.]+$/, '') || 'Uploaded study image',
        });
      }
      setImages((prev) => [...prev, ...uploaded].slice(0, 4));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setUploadingImage(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const resetAll = () => {
    setBody('');
    setTopicsInput('');
    setImages([]);
    setMathExpression('');
    setShowMath(false);
    setCodeContent('');
    setShowCode(false);
    setPollQuestion('');
    setPollOptions(['', '']);
    setShowPoll(false);
    setLinkUrl('');
    setLinkTitle('');
    setLinkSummary('');
    setShowLink(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (body.trim().length < 2) {
      setError('Write a brief thought before publishing.');
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const topics = topicsInput
        .split(/[,\s]+/)
        .map((t) => t.replace(/^#+/, '').trim())
        .filter(Boolean);

      const cleanPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
      const pollPayload =
        showPoll && cleanPollOptions.length >= 2
          ? {
              question: pollQuestion.trim() || body.trim().slice(0, 140),
              options: cleanPollOptions,
              durationDays: pollDurationDays,
            }
          : null;

      const linkPayload =
        showLink && linkUrl.trim()
          ? {
              url: linkUrl.trim(),
              title: linkTitle.trim() || undefined,
              summary: linkSummary.trim() || undefined,
            }
          : null;

      const res = await api.createThought({
        body: body.trim(),
        categorySlug,
        topics,
        images,
        mathExpression: showMath && mathExpression.trim() ? mathExpression.trim() : null,
        codeSnippet:
          showCode && codeContent.trim()
            ? { language: codeLanguage, code: codeContent }
            : null,
        resourceLink: linkPayload,
        poll: pollPayload,
        quotedThoughtId: quotedThought?.id ?? null,
        parentThoughtId: parentThoughtId ?? null,
      });

      resetAll();
      onPublished(res.thought);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish thought.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white border border-[#E6E6E2] rounded-2xl ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } space-y-4`}
    >
      <div className="flex gap-3.5">
        <div className="shrink-0 pt-0.5">
          <Avatar
            src={user?.avatarUrl ?? null}
            name={user?.displayName || 'Guest'}
            size={compact ? 'sm' : 'md'}
          />
        </div>

        <div className="flex-1 min-w-0 space-y-3">
          <textarea
            value={body}
            onFocus={() => {
              if (!user) onRequireAuth();
            }}
            onChange={(e) => setBody(e.target.value)}
            rows={compact ? 2 : 3}
            maxLength={1200}
            placeholder={placeholder}
            aria-label="Compose a thought"
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#141413] placeholder:text-[#7A7A74] focus:outline-none"
          />

          {/* Attached Images Preview */}
          {images.length > 0 && (
            <div
              className={`grid gap-2 ${
                images.length === 1 ? 'grid-cols-1 max-w-md' : 'grid-cols-2'
              }`}
            >
              {images.map((img, idx) => (
                <div
                  key={`${img.url}-${idx}`}
                  className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#F6F6F4] border border-[#E6E6E2]"
                >
                  <SafeImage src={img.url} alt={img.alt} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove image"
                    className="absolute top-2 right-2 p-1 rounded-full bg-[#141413]/75 text-white hover:bg-[#141413]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Math Expression Input + Live Preview */}
          {showMath && (
            <div className="p-3.5 bg-[#FAFAF8] border border-[#E6E6E2] rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#141413]">
                  Mathematical expression
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowMath(false);
                    setMathExpression('');
                  }}
                  className="text-xs text-[#7A7A74] hover:text-[#141413]"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                value={mathExpression}
                onChange={(e) => setMathExpression(e.target.value)}
                placeholder="e.g. E = mc^2 | \int_0^\infty e^{-x^2} dx = \sqrt{\pi}/2"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
              />
              {mathExpression.trim() && <MathBlock expression={mathExpression} compact />}
            </div>
          )}

          {/* Code Snippet Input */}
          {showCode && (
            <div className="p-3.5 bg-[#FAFAF8] border border-[#E6E6E2] rounded-xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#141413]">Code snippet</span>
                  <select
                    value={codeLanguage}
                    onChange={(e) => setCodeLanguage(e.target.value)}
                    aria-label="Code language"
                    className="px-2 py-1 text-xs bg-white border border-[#E6E6E2] rounded-md focus:outline-none"
                  >
                    {CODE_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowCode(false);
                    setCodeContent('');
                  }}
                  className="text-xs text-[#7A7A74] hover:text-[#141413]"
                >
                  Remove
                </button>
              </div>
              <textarea
                value={codeContent}
                onChange={(e) => setCodeContent(e.target.value)}
                rows={4}
                placeholder="Paste a concise snippet or algorithm..."
                className="w-full px-3 py-2 text-xs font-mono bg-[#191B1A] text-[#F2F1ED] rounded-lg focus:outline-none"
              />
            </div>
          )}

          {/* Poll Builder */}
          {showPoll && (
            <div className="p-3.5 bg-[#FAFAF8] border border-[#E6E6E2] rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#141413]">Community poll</span>
                <button
                  type="button"
                  onClick={() => setShowPoll(false)}
                  className="text-xs text-[#7A7A74] hover:text-[#141413]"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Poll question (optional, defaults to post text)"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((item, i) => (i === idx ? e.target.value : item))
                        )
                      }
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove option"
                        className="p-1.5 text-[#7A7A74] hover:text-[#8F1D1D]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                {pollOptions.length < 4 ? (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ''])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4D3E] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add option
                  </button>
                ) : (
                  <span />
                )}
                <select
                  value={pollDurationDays}
                  onChange={(e) => setPollDurationDays(Number(e.target.value))}
                  aria-label="Poll duration"
                  className="px-2 py-1 text-xs bg-white border border-[#E6E6E2] rounded-md"
                >
                  <option value={1}>1 day</option>
                  <option value={3}>3 days</option>
                  <option value={5}>5 days</option>
                  <option value={7}>7 days</option>
                </select>
              </div>
            </div>
          )}

          {/* Resource Link Input */}
          {showLink && (
            <div className="p-3.5 bg-[#FAFAF8] border border-[#E6E6E2] rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#141413]">Educational resource link</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowLink(false);
                    setLinkUrl('');
                    setLinkTitle('');
                    setLinkSummary('');
                  }}
                  className="text-xs text-[#7A7A74] hover:text-[#141413]"
                >
                  Remove
                </button>
              </div>
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://arxiv.org/abs/..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder="Paper or article title"
                  className="px-3 py-1.5 text-xs bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                />
                <input
                  type="text"
                  value={linkSummary}
                  onChange={(e) => setLinkSummary(e.target.value)}
                  placeholder="One-line takeaway (optional)"
                  className="px-3 py-1.5 text-xs bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                />
              </div>
            </div>
          )}

          {/* Quoted Thought Preview */}
          {quotedThought && (
            <div className="p-3.5 bg-[#FAFAF8] border border-[#E6E6E2] rounded-xl space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-[#575753]">
                <Avatar
                  src={quotedThought.author.avatarUrl}
                  name={quotedThought.author.displayName}
                  size="sm"
                />
                <span className="font-medium text-[#141413]">{quotedThought.author.displayName}</span>
                <span>@{quotedThought.author.username}</span>
              </div>
              <p className="text-xs text-[#3E3E3A] line-clamp-3 leading-relaxed">
                {quotedThought.body}
              </p>
            </div>
          )}

          {/* Category & Topics (hidden on compact reply mode) */}
          {!parentThoughtId && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                aria-label="Subject category"
                className="px-3 py-1.5 text-xs bg-[#F6F6F4] border border-transparent focus:border-[#1B4D3E] focus:bg-white rounded-lg focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={topicsInput}
                onChange={(e) => setTopicsInput(e.target.value)}
                placeholder="Topics (e.g. optics, daylighting, systems)"
                aria-label="Topic tags"
                className="px-3 py-1.5 text-xs bg-[#F6F6F4] border border-transparent focus:border-[#1B4D3E] focus:bg-white rounded-lg focus:outline-none"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-[#8F1D1D] bg-[#FBF2F2] border border-[#ECCACA] rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Toolbar & Publish Action */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E6E6E2]">
            <div className="flex items-center gap-1">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(e) => void handleUploadImages(e.target.files)}
              />
              <button
                type="button"
                disabled={uploadingImage || images.length >= 4}
                onClick={() => fileRef.current?.click()}
                title="Add images (up to 4)"
                className="p-2 text-[#575753] hover:text-[#1B4D3E] hover:bg-[#F6F6F4] rounded-lg transition-colors disabled:opacity-40"
              >
                <ImagePlus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowMath((prev) => !prev)}
                title="Add math expression"
                className={`p-2 rounded-lg transition-colors ${
                  showMath
                    ? 'bg-[#EEF5F2] text-[#1B4D3E]'
                    : 'text-[#575753] hover:text-[#1B4D3E] hover:bg-[#F6F6F4]'
                }`}
              >
                <Sigma className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowCode((prev) => !prev)}
                title="Add code snippet"
                className={`p-2 rounded-lg transition-colors ${
                  showCode
                    ? 'bg-[#EEF5F2] text-[#1B4D3E]'
                    : 'text-[#575753] hover:text-[#1B4D3E] hover:bg-[#F6F6F4]'
                }`}
              >
                <Code2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowPoll((prev) => !prev)}
                title="Create poll"
                className={`p-2 rounded-lg transition-colors ${
                  showPoll
                    ? 'bg-[#EEF5F2] text-[#1B4D3E]'
                    : 'text-[#575753] hover:text-[#1B4D3E] hover:bg-[#F6F6F4]'
                }`}
              >
                <BarChart3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowLink((prev) => !prev)}
                title="Attach educational link"
                className={`p-2 rounded-lg transition-colors ${
                  showLink
                    ? 'bg-[#EEF5F2] text-[#1B4D3E]'
                    : 'text-[#575753] hover:text-[#1B4D3E] hover:bg-[#F6F6F4]'
                }`}
              >
                <Link2 className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`text-xs tabular-nums ${
                  remainingChars < 100 ? 'text-[#8F1D1D]' : 'text-[#7A7A74]'
                }`}
              >
                {remainingChars}
              </span>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-3 py-1.5 text-xs font-medium text-[#575753] hover:text-[#141413]"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={submitting || uploadingImage || body.trim().length < 2}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                {uploadingImage ? 'Uploading...' : submitting ? 'Posting...' : submitLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
