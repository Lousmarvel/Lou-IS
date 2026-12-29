import { useRef, useState } from 'react';
import { Bold, Code, Heading2, Italic, List, Paperclip, Quote, X } from 'lucide-react';
import { api, fileToDataUrl, formatBytes } from '../lib/api';
import type { Attachment } from '../types';
import { RichText } from './RichText';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minRows?: number;
  attachments?: Attachment[];
  onAttachmentsChange?: (items: Attachment[]) => void;
  onRequireAuth?: () => void;
  isAuthenticated?: boolean;
  onError?: (msg: string) => void;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write clearly using formatting, lists, quotes, or code blocks...',
  minRows = 5,
  attachments = [],
  onAttachmentsChange,
  onRequireAuth,
  isAuthenticated = true,
  onError,
}: RichTextEditorProps) {
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const wrapSelection = (before: string, after: string, fallbackText: string) => {
    const el = areaRef.current;
    if (!el) {
      onChange(`${value}${before}${fallbackText}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || fallbackText;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const handleAttach = async (file: File | undefined) => {
    if (!file || !onAttachmentsChange) return;
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      onError?.('Attachment must be smaller than 8 MB.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await api.uploadAttachment(dataUrl, file.name);
      onAttachmentsChange([...attachments, res.attachment]);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Could not upload attachment.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="border border-[#E6E4DB] rounded-xl bg-white overflow-hidden focus-within:border-[#7057F5] transition-colors">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F2F1EB] border-b border-[#E6E4DB] flex-wrap">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => wrapSelection('**', '**', 'bold text')}
            title="Bold"
            className="p-1.5 text-[#5C5F66] hover:text-[#202124] hover:bg-white rounded-md"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('*', '*', 'italic text')}
            title="Italic"
            className="p-1.5 text-[#5C5F66] hover:text-[#202124] hover:bg-white rounded-md"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('\n## ', '\n', 'Heading')}
            title="Heading"
            className="p-1.5 text-[#5C5F66] hover:text-[#202124] hover:bg-white rounded-md"
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('\n- ', '', 'List item')}
            title="Bullet list"
            className="p-1.5 text-[#5C5F66] hover:text-[#202124] hover:bg-white rounded-md"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('\n> ', '', 'Quoted note or reference')}
            title="Quote"
            className="p-1.5 text-[#5C5F66] hover:text-[#202124] hover:bg-white rounded-md"
          >
            <Quote className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('`', '`', 'code')}
            title="Inline code"
            className="p-1.5 text-[#5C5F66] hover:text-[#202124] hover:bg-white rounded-md"
          >
            <Code className="h-3.5 w-3.5" />
          </button>
          {onAttachmentsChange && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,text/markdown,text/csv"
                className="hidden"
                onChange={(e) => {
                  void handleAttach(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="ml-1 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#5C5F66] hover:text-[#202124] hover:bg-white rounded-md"
              >
                <Paperclip className="h-3.5 w-3.5" />
                {uploading ? 'Attaching...' : 'Attach'}
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => setPreview(false)}
            className={`px-2 py-1 rounded-md font-medium ${
              !preview ? 'bg-white text-[#202124] shadow-xs' : 'text-[#5C5F66]'
            }`}
          >
            Write
          </button>
          <button
            type="button"
            onClick={() => setPreview(true)}
            className={`px-2 py-1 rounded-md font-medium ${
              preview ? 'bg-white text-[#202124] shadow-xs' : 'text-[#5C5F66]'
            }`}
          >
            Preview
          </button>
        </div>
      </div>

      {preview ? (
        <div className="p-4 min-h-[120px] bg-white">
          {value.trim() ? (
            <RichText content={value} />
          ) : (
            <p className="text-xs text-[#7A7A74]">Nothing to preview yet.</p>
          )}
        </div>
      ) : (
        <textarea
          ref={areaRef}
          rows={minRows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full p-3.5 text-sm text-[#202124] leading-relaxed resize-y focus:outline-none bg-white"
        />
      )}

      {attachments.length > 0 && onAttachmentsChange && (
        <div className="px-3.5 py-2.5 border-t border-[#E6E4DB] bg-[#FAFAF8] flex flex-wrap gap-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-white border border-[#E6E4DB] rounded-lg text-xs text-[#202124]"
            >
              <span className="truncate max-w-[180px]">{att.name}</span>
              <span className="text-[#7A7A74] tabular-nums">{formatBytes(att.sizeBytes)}</span>
              <button
                type="button"
                aria-label={`Remove ${att.name}`}
                onClick={() => onAttachmentsChange(attachments.filter((a) => a.id !== att.id))}
                className="text-[#7A7A74] hover:text-[#8F1D1D]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
