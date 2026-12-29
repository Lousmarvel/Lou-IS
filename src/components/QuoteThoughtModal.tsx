import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { Category, PublicUser, Thought } from '../types';
import { ThoughtComposer } from './ThoughtComposer';

interface QuoteThoughtModalProps {
  thought: Thought | null;
  user: PublicUser | null;
  categories: Category[];
  onClose: () => void;
  onPublished: (created: Thought) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}

export function QuoteThoughtModal({
  thought,
  user,
  categories,
  onClose,
  onPublished,
  onRequireAuth,
  onToast,
}: QuoteThoughtModalProps) {
  useEffect(() => {
    if (!thought) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [thought, onClose]);

  if (!thought) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E6E4DB] shadow-xl overflow-hidden animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6E4DB]">
          <h2 id="quote-modal-title" className="text-sm font-semibold text-[#202124]">
            Quote Thought with Commentary
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote composer"
            className="p-1.5 text-[#5C5F66] hover:text-[#202124] rounded-lg hover:bg-[#F2F1EB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-4 sm:p-5 max-h-[80vh] overflow-y-auto">
          <ThoughtComposer
            user={user}
            categories={categories}
            defaultCategory={thought.categorySlug}
            placeholder="Add your perspective, critique, or connection..."
            submitLabel="Post Quote"
            quotedThought={{
              id: thought.id,
              author: thought.author,
              body: thought.body,
              categorySlug: thought.categorySlug,
              categoryName: thought.categoryName,
              images: thought.images.slice(0, 2),
              createdAt: thought.createdAt,
            }}
            onPublished={(created) => {
              onPublished(created);
              onClose();
              onToast('Quote thought published.');
            }}
            onRequireAuth={onRequireAuth}
            onToast={onToast}
            onCancel={onClose}
          />
        </div>
      </div>
    </div>
  );
}
