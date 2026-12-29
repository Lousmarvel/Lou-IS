import { HelpCircle, ImagePlus, Lightbulb, MessageSquareText, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView, Category, PublicUser, Thought } from '../types';
import { ThoughtComposer } from './ThoughtComposer';

type CreateTab = 'thought' | 'visual' | 'question' | 'brainstorm';

interface CreatePostModalProps {
  open: boolean;
  initialTab?: CreateTab;
  user: PublicUser | null;
  categories: Category[];
  onClose: () => void;
  onNavigate: (view: AppView) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
  onThoughtCreated: (thought: Thought) => void;
}

export function CreatePostModal({
  open,
  initialTab = 'thought',
  user,
  categories,
  onClose,
  onNavigate,
  onRequireAuth,
  onToast,
  onThoughtCreated,
}: CreatePostModalProps) {
  const [tab, setTab] = useState<CreateTab>(initialTab);

  if (!open) return null;

  const tabs: Array<{ id: CreateTab; label: string; icon: typeof MessageSquareText }> = [
    { id: 'thought', label: 'Thought', icon: MessageSquareText },
    { id: 'visual', label: 'Visual', icon: ImagePlus },
    { id: 'question', label: 'Question', icon: HelpCircle },
    { id: 'brainstorm', label: 'Brainstorm', icon: Lightbulb },
  ];

  const handleTab = (next: CreateTab) => {
    setTab(next);
  };

  const launchDestination = (view: AppView) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    onClose();
    onNavigate(view);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202124]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create post"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FAFAF7] border border-[#E6E4DB] rounded-2xl shadow-2xl overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E6E4DB] bg-white">
          <h2 className="font-display text-lg font-bold tracking-tight text-[#202124]">
            Create on Mindra
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create dialog"
            className="p-1.5 rounded-lg text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-3 pb-2 flex items-center gap-1.5 border-b border-[#E6E4DB] bg-white overflow-x-auto no-scrollbar">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#202124] text-[#FAFAF7]'
                    : 'text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 max-h-[75vh] overflow-y-auto">
          {tab === 'thought' && (
            <ThoughtComposer
              user={user}
              categories={categories}
              placeholder="Share a quick observation, diagram note, equation, poll, or disagreement..."
              submitLabel="Post thought"
              onPublished={(created) => {
                onThoughtCreated(created);
                onClose();
              }}
              onRequireAuth={() => {
                onClose();
                onRequireAuth();
              }}
              onToast={onToast}
              onCancel={onClose}
            />
          )}

          {tab === 'visual' && (
            <div className="bg-white border border-[#E6E4DB] rounded-2xl p-6 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-xl bg-[#B9D8FF]/45 text-[#202124] flex items-center justify-center">
                <ImagePlus className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#202124]">
                Upload photographs, diagrams &amp; plates
              </h3>
              <p className="text-sm text-[#5C5F66] max-w-md mx-auto">
                Publish single or multiple visual studies with custom aspect ratios, categories, searchable tags, and public or private visibility.
              </p>
              <button
                type="button"
                onClick={() => launchDestination({ kind: 'upload' })}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-sm font-semibold transition-colors"
              >
                Open visual uploader
              </button>
            </div>
          )}

          {tab === 'question' && (
            <div className="bg-white border border-[#E6E4DB] rounded-2xl p-6 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-xl bg-[#C7F36B]/60 text-[#202124] flex items-center justify-center">
                <HelpCircle className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#202124]">
                Ask a focused academic question
              </h3>
              <p className="text-sm text-[#5C5F66] max-w-md mx-auto">
                Attach reference images or PDFs, choose a discipline, and gather peer-voted answers you can mark as accepted.
              </p>
              <button
                type="button"
                onClick={() => launchDestination({ kind: 'questions' })}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#202124] hover:bg-[#32343A] text-white text-sm font-semibold transition-colors"
              >
                Go to Q&amp;A composer
              </button>
            </div>
          )}

          {tab === 'brainstorm' && (
            <div className="bg-white border border-[#E6E4DB] rounded-2xl p-6 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-xl bg-[#7057F5]/15 text-[#7057F5] flex items-center justify-center">
                <Lightbulb className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#202124]">
                Open a collaborative brainstorm
              </h3>
              <p className="text-sm text-[#5C5F66] max-w-md mx-auto">
                Frame an open problem and invite structured proposals, evidence, critiques, and syntheses across disciplines.
              </p>
              <button
                type="button"
                onClick={() => launchDestination({ kind: 'brainstorm' })}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-sm font-semibold transition-colors"
              >
                Start a brainstorm
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
