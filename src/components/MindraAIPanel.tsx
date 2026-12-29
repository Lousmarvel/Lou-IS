import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Globe,
  Lightbulb,
  Loader2,
  Send,
  Sparkles,
  Swords,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type { MindraAiContext, MindraAiMode, PublicUser } from '../types';
import { RichText } from './RichText';

interface MindraAIPanelProps {
  open: boolean;
  onClose: () => void;
  context: MindraAiContext | null;
  onClearContext: () => void;
  user: PublicUser | null;
  onRequireAuth: () => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  mode?: MindraAiMode;
  text: string;
}

const MODES: Array<{ id: MindraAiMode; label: string; placeholder: string; icon: React.ReactNode }> = [
  { id: 'chat', label: 'Ask', placeholder: 'Ask a sharp question or explore an idea...', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'explain', label: 'Explain', placeholder: 'What concept should I explain clearly?', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'breakdown', label: 'Break down', placeholder: 'Paste a math, science, or logic problem...', icon: <Terminal className="w-3.5 h-3.5" /> },
  { id: 'summarize', label: 'Summarize', placeholder: 'Summarize the attached thread or paste notes...', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'ideate', label: 'Ideate', placeholder: 'What topic do you want fresh angles on?', icon: <Lightbulb className="w-3.5 h-3.5" /> },
  { id: 'challenge', label: 'Challenge', placeholder: 'Share an argument or thesis to stress-test...', icon: <Swords className="w-3.5 h-3.5" /> },
  { id: 'translate', label: 'Translate', placeholder: 'What explanation should I adapt & translate?', icon: <Globe className="w-3.5 h-3.5" /> },
  { id: 'technical', label: 'Decode', placeholder: 'Paste code, notation, or a dense excerpt...', icon: <Terminal className="w-3.5 h-3.5" /> },
];

const LANGUAGES = ['Spanish', 'French', 'German', 'Portuguese', 'Arabic', 'Japanese', 'Mandarin', 'Hindi', 'Yoruba', 'Swahili'];

export const MindraAIPanel: React.FC<MindraAIPanelProps> = ({
  open,
  onClose,
  context,
  onClearContext,
  user,
  onRequireAuth,
}) => {
  const [mode, setMode] = useState<MindraAiMode>('chat');
  const [prompt, setPrompt] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      api.aiStatus().then((r) => setConfigured(r.configured)).catch(() => setConfigured(false));
    }
  }, [open]);

  useEffect(() => {
    if (context?.defaultMode) {
      setMode(context.defaultMode);
    }
  }, [context]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, loading]);

  if (!open) return null;

  const activeMeta = MODES.find((m) => m.id === mode) ?? MODES[0];

  const handleSubmit = async (e?: React.FormEvent, quickPrompt?: string) => {
    e?.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const text = (quickPrompt ?? prompt).trim();
    if (!text && !context) return;

    const displayUserText = text || `${activeMeta.label}: ${context?.title || 'Attached discussion'}`;
    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: 'user', mode, text: displayUserText };
    const nextHistory = turns.slice(-8).map((t) => ({ role: t.role, text: t.text }));

    setTurns((prev) => [...prev, userTurn]);
    setPrompt('');
    setError(null);
    setLoading(true);
    try {
      const res = await api.aiAssist({
        mode,
        prompt: text || `Please ${mode} the provided MINDRA content.`,
        context: context?.content,
        targetLanguage: mode === 'translate' ? targetLanguage : undefined,
        history: nextHistory,
      });
      setTurns((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', mode, text: res.text },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Mindra AI right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        className="w-full max-w-[440px] h-full bg-[#FAFAF7] border-l border-[#E6E4DB] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E6E4DB] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#7057F5]/15 text-[#7057F5] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-[#202124] leading-tight">Mindra AI</h2>
              <p className="text-[12px] text-[#7A7A74]">Optional thinking companion</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => setTurns([])}
                className="p-2 rounded-xl text-[#7A7A74] hover:text-[#202124] hover:bg-[#F2F1EB] transition-colors"
                title="Clear conversation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-[#7A7A74] hover:text-[#202124] hover:bg-[#F2F1EB] transition-colors"
              aria-label="Close Mindra AI"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {configured === false && (
          <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-[12px] text-[#202124]">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Mindra AI isn&apos;t configured yet. Add <strong className="font-mono">GEMINI_API_KEY</strong> in Settings &rarr; Secrets to enable live responses.
            </span>
          </div>
        )}

        <div className="px-4 pt-3 pb-2 border-b border-[#E6E4DB] bg-white">
          <div className="flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-medium transition-colors ${
                  mode === m.id
                    ? 'bg-[#7057F5] text-white'
                    : 'bg-[#F2F1EB] text-[#5C5F66] hover:text-[#202124]'
                }`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
          </div>
          {mode === 'translate' && (
            <div className="mt-2.5 flex items-center gap-2">
              <span className="text-[12px] text-[#7A7A74]">Target language:</span>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="px-2.5 py-1 rounded-xl border border-[#E6E4DB] bg-[#FAFAF7] text-[12px] text-[#202124]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {context && (
          <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-2xl bg-[#B9D8FF]/25 border border-[#7057F5]/25 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7057F5]">Attached context</div>
              <div className="text-[13px] font-medium text-[#202124] truncate">{context.title}</div>
            </div>
            <button
              type="button"
              onClick={onClearContext}
              className="p-1 rounded-lg text-[#5C5F66] hover:text-[#202124]"
              title="Remove context"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {turns.length === 0 ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#7057F5]/10 text-[#7057F5] flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-[15px] font-semibold text-[#202124]">Summon Mindra AI when you need it</h3>
                <p className="text-[13px] text-[#7A7A74] max-w-[300px] mx-auto">
                  Keep community conversations human-led. Use AI privately to unpack ideas, summarize threads, or stress-test an argument.
                </p>
              </div>
              <div className="flex flex-col gap-2 text-left max-w-[320px] mx-auto">
                {(context
                  ? [
                      'Summarize the core ideas and open questions.',
                      'Challenge the main assumptions here.',
                      'Explain this in plain intuition with one example.',
                    ]
                  : [
                      'Break down Bayes’ theorem with an intuitive example',
                      'Challenge the idea that remote work boosts creativity',
                      'Explain how WebSockets keep multiplayer games in sync',
                    ]
                ).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSubmit(undefined, q)}
                    className="px-3.5 py-2.5 rounded-2xl bg-white border border-[#E6E4DB] hover:border-[#7057F5]/50 text-[13px] text-[#202124] transition-colors text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-[#7057F5] text-white'
                      : 'bg-white border border-[#E6E4DB] text-[#202124]'
                  }`}
                >
                  {turn.role === 'assistant' ? (
                    <>
                      <RichText content={turn.text} />
                      <div className="mt-2 pt-2 border-t border-[#E6E4DB]/60 flex items-center justify-between text-[11px] text-[#7A7A74]">
                        <span className="capitalize">{turn.mode || 'chat'}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(turn.id, turn.text)}
                          className="inline-flex items-center gap-1 hover:text-[#202124]"
                        >
                          {copiedId === turn.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedId === turn.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="whitespace-pre-wrap">{turn.text}</div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-3 bg-white border border-[#E6E4DB] text-[#5C5F66] text-[13px] inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#7057F5]" />
                Thinking...
              </div>
            </div>
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-[12.5px] text-red-600 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={(e) => handleSubmit(e)} className="p-3 border-t border-[#E6E4DB] bg-white">
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={user ? activeMeta.placeholder : 'Sign in to ask Mindra AI...'}
              className="flex-1 resize-none px-3.5 py-2.5 rounded-2xl bg-[#F2F1EB] border border-transparent focus:border-[#7057F5] focus:outline-none text-[13.5px] text-[#202124] placeholder:text-[#7A7A74]"
            />
            <button
              type="submit"
              disabled={loading || (!prompt.trim() && !context)}
              className="h-10 w-10 rounded-2xl bg-[#7057F5] hover:bg-[#5A40E6] disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors"
              aria-label="Send to Mindra AI"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};
