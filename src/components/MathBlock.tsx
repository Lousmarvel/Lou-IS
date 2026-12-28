import type { ReactNode } from 'react';

const SYMBOL_MAP: Record<string, string> = {
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\Gamma': 'Γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\epsilon': 'ε',
  '\\theta': 'θ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\pi': 'π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\Sigma': 'Σ',
  '\\phi': 'φ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\int': '∫',
  '\\infty': '∞',
  '\\partial': '∂',
  '\\nabla': '∇',
  '\\cdot': '·',
  '\\times': '×',
  '\\pm': '±',
  '\\neq': '≠',
  '\\leq': '≤',
  '\\geq': '≥',
  '\\approx': '≈',
  '\\rightarrow': '→',
  '\\Rightarrow': '⇒',
  '\\sqrt': '√',
  '>=': '≥',
  '<=': '≤',
  '!=': '≠',
  '->': '→',
};

function normalizeSymbols(raw: string): string {
  let out = raw;
  for (const [token, glyph] of Object.entries(SYMBOL_MAP)) {
    out = out.split(token).join(glyph);
  }
  return out;
}

/** Renders mathematical expressions into clean typographic React nodes (no raw HTML injection). */
function renderMathTokens(expr: string): ReactNode[] {
  const normalized = normalizeSymbols(expr);
  const pattern = /([_^](?:\{[^}]+\}|[a-zA-Z0-9+-]+))/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(normalized.slice(lastIndex, match.index));
    }
    const token = match[0];
    const kind = token[0];
    const rawValue = token.slice(1);
    const value = rawValue.startsWith('{') && rawValue.endsWith('}')
      ? rawValue.slice(1, -1)
      : rawValue;

    if (kind === '_') {
      nodes.push(
        <sub key={`sub-${keyIdx}`} className="text-[0.72em] align-baseline relative -bottom-[0.2em]">
          {value}
        </sub>
      );
    } else {
      nodes.push(
        <sup key={`sup-${keyIdx}`} className="text-[0.72em] align-baseline relative -top-[0.42em]">
          {value}
        </sup>
      );
    }
    lastIndex = pattern.lastIndex;
    keyIdx += 1;
  }

  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }
  return nodes;
}

interface MathBlockProps {
  expression: string;
  compact?: boolean;
}

export function MathBlock({ expression, compact = false }: MathBlockProps) {
  const segments = expression.split('|').map((s) => s.trim()).filter(Boolean);

  return (
    <div
      className={`rounded-xl bg-[#FAFAF8] border border-[#E6E6E2] ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
      } overflow-x-auto`}
      aria-label="Mathematical expression"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-display text-[15px] tracking-[0.01em] text-[#141413]">
        {segments.map((seg, idx) => (
          <span key={idx} className="whitespace-nowrap">
            {renderMathTokens(seg)}
          </span>
        ))}
      </div>
    </div>
  );
}
