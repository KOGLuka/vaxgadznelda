export type MathAngleMode = 'DEG' | 'RAD';

type CalcToken =
  | { type: 'num'; value: number }
  | { type: 'id'; value: string }
  | { type: 'op'; value: string };

export function tokenizeMath(raw: string): CalcToken[] {
  const s = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/\s+/g, '');
  const tokens: CalcToken[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotSeen = false;
      while (i < s.length && (/[0-9]/.test(s[i]) || (s[i] === '.' && !dotSeen))) {
        if (s[i] === '.') dotSeen = true;
        numStr += s[i];
        i += 1;
      }
      if (i < s.length && (s[i] === 'e' || s[i] === 'E')) {
        const nextCh = s[i + 1];
        if (/[0-9+-]/.test(nextCh || '')) {
          numStr += s[i];
          i += 1;
          if (s[i] === '+' || s[i] === '-') {
            numStr += s[i];
            i += 1;
          }
          while (i < s.length && /[0-9]/.test(s[i])) {
            numStr += s[i];
            i += 1;
          }
        }
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error('არასწორი რიცხვი');
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        id += s[i];
        i += 1;
      }
      tokens.push({ type: 'id', value: id.toLowerCase() });
      continue;
    }
    if ('+-*/^%!(),'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    throw new Error(`უცნობი სიმბოლო: ${ch}`);
  }
  return tokens;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) {
    throw new Error('ფაქტორიალი განსაზღვრულია 0..170 მთელ რიცხვებზე');
  }
  let res = 1;
  for (let k = 2; k <= n; k += 1) res *= k;
  return res;
}

export function evaluateMathExpr(expr: string, angleMode: MathAngleMode, ansVal: number): number {
  const tokens = tokenizeMath(expr);
  if (tokens.length === 0) throw new Error('ცარიელი გამოსახულება');
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRad = (x: number) => (angleMode === 'DEG' ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (angleMode === 'DEG' ? (x * 180) / Math.PI : x);

  const parseExpr = (): number => parseAddSub();

  const parseAddSub = (): number => {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = (consume() as { type: 'op'; value: string }).value;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMulDiv = (): number => {
    let left = parseUnary();
    while (peek()) {
      const t = peek()!;
      if (t.type === 'op' && (t.value === '*' || t.value === '/' || t.value === '%')) {
        consume();
        const right = parseUnary();
        if (t.value === '*') left *= right;
        else if (t.value === '/') {
          if (right === 0) throw new Error('ნულზე გაყოფა შეუძლებელია');
          left /= right;
        } else {
          left %= right;
        }
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): number => {
    const t = peek();
    if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const v = parseUnary();
      return t.value === '-' ? -v : v;
    }
    return parsePower();
  };

  const parsePower = (): number => {
    const base = parsePostfix();
    if (peek()?.type === 'op' && peek()!.value === '^') {
      consume();
      const exp = parseUnary();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parsePostfix = (): number => {
    let val = parsePrimary();
    while (peek()?.type === 'op' && peek()!.value === '!') {
      consume();
      val = factorial(val);
    }
    return val;
  };

  const applyFunc = (name: string, arg: number): number => {
    switch (name) {
      case 'sin': return Math.sin(toRad(arg));
      case 'cos': return Math.cos(toRad(arg));
      case 'tan': return Math.tan(toRad(arg));
      case 'asin': return fromRad(Math.asin(arg));
      case 'acos': return fromRad(Math.acos(arg));
      case 'atan': return fromRad(Math.atan(arg));
      case 'sinh': return Math.sinh(arg);
      case 'cosh': return Math.cosh(arg);
      case 'tanh': return Math.tanh(arg);
      case 'ln':
        if (arg <= 0) throw new Error('ln(>0)');
        return Math.log(arg);
      case 'log':
      case 'log10':
        if (arg <= 0) throw new Error('log(>0)');
        return Math.log10(arg);
      case 'log2':
        if (arg <= 0) throw new Error('log2(>0)');
        return Math.log2(arg);
      case 'sqrt':
        if (arg < 0) throw new Error('√(<0)');
        return Math.sqrt(arg);
      case 'cbrt': return Math.cbrt(arg);
      case 'abs': return Math.abs(arg);
      case 'exp': return Math.exp(arg);
      case 'round': return Math.round(arg);
      case 'floor': return Math.floor(arg);
      case 'ceil': return Math.ceil(arg);
      default:
        throw new Error(`უცნობი ფუნქცია: ${name}`);
    }
  };

  const parsePrimary = (): number => {
    const t = peek();
    if (!t) throw new Error('დაუსრულებელი გამოსახულება');
    if (t.type === 'num') {
      consume();
      return t.value;
    }
    if (t.type === 'op' && t.value === '(') {
      consume();
      const val = parseExpr();
      const close = consume();
      if (!close || close.type !== 'op' || close.value !== ')') {
        throw new Error('აკლია დახურული ფრჩხილი )');
      }
      return val;
    }
    if (t.type === 'id') {
      consume();
      if (t.value === 'pi') return Math.PI;
      if (t.value === 'e') return Math.E;
      if (t.value === 'ans') return ansVal;
      if (peek()?.type === 'op' && peek()!.value === '(') {
        consume();
        const arg = parseExpr();
        const close = consume();
        if (!close || close.type !== 'op' || close.value !== ')') {
          throw new Error('აკლია )');
        }
        return applyFunc(t.value, arg);
      }
      const nextArg = parseUnary();
      return applyFunc(t.value, nextArg);
    }
    throw new Error('სინტაქსური შეცდომა');
  };

  const result = parseExpr();
  if (pos < tokens.length) throw new Error('ზედმეტი სიმბოლოები');
  if (!Number.isFinite(result)) throw new Error('შედეგი განუსაზღვრელია');
  return result;
}
