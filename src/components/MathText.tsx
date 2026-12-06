import React, { useEffect, useMemo, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export interface MathSnippet {
  id: string;
  label: string;
  latex: string;
  title?: string;
}

export const MATH_SNIPPETS: MathSnippet[] = [
  { id: 'mat2', label: 'მატრიცა 2×2', latex: ' $$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$$ ', title: '2×2 მატრიცა' },
  { id: 'mat3', label: 'მატრიცა 3×3', latex: ' $$\\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{bmatrix}$$ ', title: '3×3 მატრიცა' },
  { id: 'det', label: 'დეტერმინანტი', latex: ' $$\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}$$ ', title: 'დეტერმინანტი' },
  { id: 'frac', label: 'წილადი', latex: '$\\frac{a}{b}$', title: 'წილადი' },
  { id: 'sqrt', label: 'ფესვი', latex: '$\\sqrt{x}$', title: 'კვადრატული ფესვი' },
  { id: 'pow', label: 'ხარისხი', latex: '$x^{2}$', title: 'ხარისხი' },
  { id: 'int', label: 'ინტეგრალი', latex: ' $$\\int_{a}^{b} f(x)\\,dx$$ ', title: 'განსაზღვრული ინტეგრალი' },
  { id: 'sum', label: 'ჯამი ∑', latex: ' $$\\sum_{i=1}^{n} x_i$$ ', title: 'სუმა / ჯამი' },
  { id: 'sys', label: 'სისტემა', latex: ' $$\\begin{cases} x + y = 5 \\\\ x - y = 1 \\end{cases}$$ ', title: 'განტოლებათა სისტემა' },
];

type Token =
  | { kind: 'text'; value: string }
  | { kind: 'math'; expr: string; displayMode: boolean };

const MATH_TOKEN_REGEX =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\begin\{(?:p|b|v|V|B)?matrix\}[\s\S]+?\\end\{(?:p|b|v|V|B)?matrix\}|\\begin\{cases\}[\s\S]+?\\end\{cases\}|\\\([\s\S]+?\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$)/g;

export function containsMathNotation(text: string): boolean {
  if (!text) return false;
  MATH_TOKEN_REGEX.lastIndex = 0;
  return MATH_TOKEN_REGEX.test(text);
}

function tokenizeMathText(input: string): Token[] {
  if (!input) return [];
  const tokens: Token[] = [];
  let lastIndex = 0;
  MATH_TOKEN_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = MATH_TOKEN_REGEX.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('$$') && raw.endsWith('$$')) {
      tokens.push({ kind: 'math', expr: raw.slice(2, -2).trim(), displayMode: true });
    } else if (raw.startsWith('\\[') && raw.endsWith('\\]')) {
      tokens.push({ kind: 'math', expr: raw.slice(2, -2).trim(), displayMode: true });
    } else if (raw.startsWith('\\(') && raw.endsWith('\\)')) {
      tokens.push({ kind: 'math', expr: raw.slice(2, -2).trim(), displayMode: false });
    } else if (raw.startsWith('\\begin{')) {
      tokens.push({ kind: 'math', expr: raw.trim(), displayMode: true });
    } else if (raw.startsWith('$') && raw.endsWith('$')) {
      tokens.push({ kind: 'math', expr: raw.slice(1, -1).trim(), displayMode: false });
    } else {
      tokens.push({ kind: 'text', value: raw });
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < input.length) {
    tokens.push({ kind: 'text', value: input.slice(lastIndex) });
  }
  return tokens;
}

const KatexNode: React.FC<{ expr: string; displayMode: boolean }> = ({ expr, displayMode }) => {
  const hostRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    try {
      katex.render(expr, el, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      el.textContent = expr;
    }
  }, [expr, displayMode]);

  return (
    <span
      ref={hostRef}
      className={
        displayMode
          ? 'block my-2 overflow-x-auto nice-scroll py-1 text-center'
          : 'inline-block align-middle max-w-full overflow-x-auto'
      }
    />
  );
};

interface MathTextProps {
  text?: string | null;
  className?: string;
}

export const MathText: React.FC<MathTextProps> = React.memo(({ text, className = '' }) => {
  const raw = text ?? '';
  const tokens = useMemo(() => tokenizeMathText(raw), [raw]);

  if (!raw) return null;
  if (tokens.length === 1 && tokens[0].kind === 'text') {
    return <span className={`whitespace-pre-wrap ${className}`}>{tokens[0].value}</span>;
  }

  return (
    <span className={`whitespace-pre-wrap ${className}`}>
      {tokens.map((tok, idx) =>
        tok.kind === 'text' ? (
          <React.Fragment key={idx}>{tok.value}</React.Fragment>
        ) : (
          <KatexNode key={idx} expr={tok.expr} displayMode={tok.displayMode} />
        )
      )}
    </span>
  );
});
MathText.displayName = 'MathText';
