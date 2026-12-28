import { useEffect, useRef, useState } from 'react';
import { Lock, Trash2, UploadCloud, X } from 'lucide-react';
import { api, fileToDataUrl, formatRelativeTime } from '../lib/api';
import type { Category, Pin, PinVisibility, PublicUser } from '../types';
import { SafeImage } from './SafeImage';

interface UploadDraft {
  id: string;
  file: File;
  previewUrl: string;
  title: string;
  description: string;
  categorySlug: string;
  tags: string;
  visibility: PinVisibility;
  aspectRatio: Pin['aspectRatio'];
}

interface UploadViewProps {
  user: PublicUser | null;
  categories: Category[];
  onRequireAuth: () => void;
  onPinCreated: (pin: Pin) => void;
  onPinDeleted: (pinId: string) => void;
  onOpenPin: (pinId: string) => void;
  onToast: (message: string) => void;
}

export function UploadView({
  user,
  categories,
  onRequireAuth,
  onPinCreated,
  onPinDeleted,
  onOpenPin,
  onToast,
}: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [drafts, setDrafts] = useState<UploadDraft[]>([]);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [history, setHistory] = useState<Pin[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoadingHistory(true);
    api
      .listPins({ uploaderId: user.id, includePrivate: true, sort: 'latest', limit: 48 })
      .then((res) => setHistory(res.items))
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, [user]);

  const addFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const defaultCat = categories[0]?.slug || 'photography';
    const nextDrafts: UploadDraft[] = [];

    for (const file of Array.from(fileList)) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
        setError('Please select JPG, PNG, WebP, or GIF image files.');
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        setError(`"${file.name}" exceeds the 8 MB limit.`);
        continue;
      }
      const previewUrl = await fileToDataUrl(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
      nextDrafts.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
        title: cleanName.slice(0, 80) || 'Untitled photograph',
        description: '',
        categorySlug: defaultCat,
        tags: '',
        visibility: 'public',
        aspectRatio: '3/4',
      });
    }
    setDrafts((prev) => [...prev, ...nextDrafts]);
  };

  const updateDraft = (id: string, patch: Partial<UploadDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || drafts.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const created: Pin[] = [];
      for (const draft of drafts) {
        const uploaded = await api.uploadImage(draft.previewUrl);
        const tags = draft.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
        const res = await api.createPin({
          title: draft.title.trim() || 'Untitled photograph',
          description: draft.description.trim(),
          imageUrl: uploaded.url,
          aspectRatio: draft.aspectRatio,
          categorySlug: draft.categorySlug,
          tags,
          visibility: draft.visibility,
        });
        created.push(res.pin);
        onPinCreated(res.pin);
      }
      setHistory((prev) => [...created, ...prev]);
      setDrafts([]);
      onToast(
        created.length === 1
          ? 'Photograph published successfully.'
          : `${created.length} photographs published successfully.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHistoryPin = async (pinId: string) => {
    try {
      await api.deletePin(pinId);
      setHistory((prev) => prev.filter((p) => p.id !== pinId));
      onPinDeleted(pinId);
      onToast('Photograph deleted from your uploads.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete photograph.');
    }
  };

  if (!user) {
    return (
      <section className="max-w-xl mx-auto py-24 px-4 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#141413]">
          Share your photography
        </h1>
        <p className="mt-3 text-sm text-[#575753] leading-relaxed">
          Sign in or create a creator account to upload multiple photographs, organize tags and visibility, and track your upload history.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg transition-colors"
        >
          Sign In to Upload
        </button>
      </section>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      <section className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141413]">
            Upload Photographs
          </h1>
          <p className="mt-1.5 text-sm text-[#575753]">
            Add one or more images (JPG, PNG, WebP, or GIF up to 8 MB each) and set visibility to public or private.
          </p>
        </div>

        {error && (
          <div className="px-4 py-3 text-sm text-[#8F1D1D] bg-[#FBF2F2] border border-[#ECCACA] rounded-xl">
            {error}
          </div>
        )}

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer border-2 border-dashed rounded-2xl p-10 text-center transition-colors ${
            dragging
              ? 'border-[#1B4D3E] bg-[#EEF5F2]'
              : 'border-[#D9D9D3] bg-[#F6F6F4] hover:border-[#1B4D3E]/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              void addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <UploadCloud className="h-8 w-8 mx-auto text-[#1B4D3E]" strokeWidth={1.6} />
          <p className="mt-3 text-sm font-medium text-[#141413]">
            Choose photographs or drag and drop them here
          </p>
          <p className="mt-1 text-xs text-[#575753]">
            Select multiple files to batch-publish with custom titles, tags, and categories.
          </p>
        </div>

        {/* Draft metadata editors */}
        {drafts.length > 0 && (
          <form onSubmit={handlePublish} className="space-y-6">
            <div className="space-y-5">
              {drafts.map((draft) => (
                <div
                  key={draft.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-5 p-5 bg-white border border-[#E6E6E2] rounded-2xl"
                >
                  <div className="md:col-span-4 relative">
                    <img
                      src={draft.previewUrl}
                      alt={draft.title}
                      className="w-full h-56 object-cover rounded-xl bg-[#F6F6F4]"
                    />
                    <button
                      type="button"
                      onClick={() => removeDraft(draft.id)}
                      aria-label="Remove image"
                      className="absolute top-2.5 right-2.5 p-1.5 bg-white/95 text-[#141413] rounded-lg hover:bg-white shadow-sm"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="md:col-span-8 space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-[#141413] mb-1">
                        Title
                      </label>
                      <input
                        type="text"
                        required
                        value={draft.title}
                        onChange={(e) => updateDraft(draft.id, { title: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#141413] mb-1">
                        Description
                      </label>
                      <textarea
                        rows={2}
                        value={draft.description}
                        onChange={(e) => updateDraft(draft.id, { description: e.target.value })}
                        placeholder="Describe the subject, lighting, or inspiration..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#141413] mb-1">
                          Category
                        </label>
                        <select
                          value={draft.categorySlug}
                          onChange={(e) => updateDraft(draft.id, { categorySlug: e.target.value })}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                        >
                          {categories.map((cat) => (
                            <option key={cat.slug} value={cat.slug}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141413] mb-1">
                          Aspect Frame
                        </label>
                        <select
                          value={draft.aspectRatio}
                          onChange={(e) =>
                            updateDraft(draft.id, {
                              aspectRatio: e.target.value as Pin['aspectRatio'],
                            })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                        >
                          <option value="3/4">Portrait (3:4)</option>
                          <option value="2/3">Tall (2:3)</option>
                          <option value="4/3">Landscape (4:3)</option>
                          <option value="1/1">Square (1:1)</option>
                          <option value="16/9">Wide (16:9)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141413] mb-1">
                          Visibility
                        </label>
                        <select
                          value={draft.visibility}
                          onChange={(e) =>
                            updateDraft(draft.id, {
                              visibility: e.target.value as PinVisibility,
                            })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                        >
                          <option value="public">Public</option>
                          <option value="private">Private</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#141413] mb-1">
                        Tags (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={draft.tags}
                        onChange={(e) => updateDraft(draft.id, { tags: e.target.value })}
                        placeholder="architecture, daylight, minimal"
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDrafts([])}
                className="px-4 py-2.5 text-sm text-[#575753] hover:text-[#141413]"
              >
                Clear All
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] disabled:opacity-60 rounded-lg transition-colors"
              >
                {submitting
                  ? 'Publishing...'
                  : `Publish ${drafts.length} ${drafts.length === 1 ? 'Photograph' : 'Photographs'}`}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Upload History */}
      <section className="pt-10 border-t border-[#E6E6E2] space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-[#141413]">Upload History</h2>
          <span className="text-xs text-[#575753] tabular-nums">
            {history.length} {history.length === 1 ? 'photograph' : 'photographs'}
          </span>
        </div>

        {loadingHistory ? (
          <p className="text-sm text-[#575753]">Loading your uploads...</p>
        ) : history.length === 0 ? (
          <p className="text-sm text-[#575753]">
            Your uploaded photographs will appear here for editing, privacy updates, and management.
          </p>
        ) : (
          <div className="overflow-x-auto border border-[#E6E6E2] rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F6F6F4] text-xs font-medium text-[#575753] border-b border-[#E6E6E2]">
                <tr>
                  <th className="py-3 px-4">Photograph</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-4 text-right">Likes</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E2]">
                {history.map((pin) => (
                  <tr key={pin.id} className="hover:bg-[#FAFAF8]">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenPin(pin.id)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <SafeImage
                          src={pin.imageUrl}
                          alt={pin.title}
                          className="h-11 w-11 rounded-lg object-cover shrink-0 bg-[#F6F6F4]"
                        />
                        <span className="font-medium text-[#141413] group-hover:text-[#1B4D3E] truncate max-w-[220px]">
                          {pin.title}
                        </span>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-[#575753] whitespace-nowrap">
                      {pin.categoryName || pin.categorySlug}
                    </td>
                    <td className="py-3 px-4 text-[#575753] whitespace-nowrap">
                      {pin.visibility === 'private' ? (
                        <span className="inline-flex items-center gap-1 text-[#141413]">
                          <Lock className="h-3.5 w-3.5" /> Private
                        </span>
                      ) : (
                        'Public'
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#575753] whitespace-nowrap tabular-nums">
                      {formatRelativeTime(pin.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right text-[#141413] tabular-nums">
                      {pin.likesCount}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenPin(pin.id)}
                        className="text-xs font-medium text-[#1B4D3E] hover:underline mr-3"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteHistoryPin(pin.id)}
                        aria-label={`Delete ${pin.title}`}
                        className="inline-flex items-center text-[#8F1D1D] hover:opacity-75 align-middle"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
