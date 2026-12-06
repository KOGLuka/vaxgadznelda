// Supabase Edge Function for Gemini AI (Deno runtime)
// Deploy with:
//   supabase secrets set GEMINI_API_KEY=your_key
//   supabase functions deploy gemini

interface DenoLike {
  env: { get: (key: string) => string | undefined };
  serve: (handler: (req: Request) => Promise<Response> | Response) => void;
}

const deno = (globalThis as unknown as { Deno?: DenoLike }).Deno;
const GEMINI_MODEL = 'gemini-4-hydrogen';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-requested-with',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function stripJsonFences(raw: string): string {
  const t = (raw || '').trim();
  const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : t;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes('base64,') ? b64.split('base64,')[1] || '' : b64;
  const bin = atob(clean.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function isAllowedPublicHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      /^10\./.test(h) ||
      /^127\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function extractTextFromDocxBytes(bytes: Uint8Array): Promise<string> {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;
    const dec = new TextDecoder();
    while (offset + 30 < bytes.length) {
      if (view.getUint32(offset, true) !== 0x04034b50) {
        offset += 1;
        continue;
      }
      const flags = view.getUint16(offset + 6, true);
      const compression = view.getUint16(offset + 8, true);
      const compSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const nameStart = offset + 30;
      const dataStart = nameStart + nameLen + extraLen;
      const entryName = dec.decode(bytes.subarray(nameStart, nameStart + nameLen));

      let entryEnd = dataStart + compSize;
      if ((flags & 0x08) !== 0 && compSize === 0) {
        let scan = dataStart;
        while (scan + 4 < bytes.length) {
          if (bytes[scan] === 0x50 && bytes[scan + 1] === 0x4b && bytes[scan + 2] === 0x03 && bytes[scan + 3] === 0x04) {
            break;
          }
          scan += 1;
        }
        entryEnd = scan;
      }

      if (entryName === 'word/document.xml') {
        const compressed = bytes.subarray(dataStart, entryEnd);
        let xml = '';
        if (compression === 0) {
          xml = dec.decode(compressed);
        } else if (compression === 8 && typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          writer.write(
            compressed.buffer.slice(compressed.byteOffset, compressed.byteOffset + compressed.byteLength) as ArrayBuffer
          );
          writer.close();
          const outBuf = await new Response(ds.readable).arrayBuffer();
          xml = dec.decode(outBuf);
        }
        return xml
          .replace(/<\/w:p>/g, '\n')
          .replace(/<w:tab\/>/g, ' ')
          .replace(/<w:br[^>]*\/>/g, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      }
      offset = Math.max(offset + 4, entryEnd);
    }
  } catch {
    // ignore malformed docx
  }
  return '';
}

async function callGemini(apiKey: string, payload: Record<string, unknown>): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    }
  );
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
  }
  return (data?.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();
}

if (deno) {
  deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: CORS_HEADERS });
    }

    const apiKey = deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return jsonResponse(
        { error: 'GEMINI_API_KEY არ არის დაყენებული Supabase Edge Function Secrets-ში.' },
        500
      );
    }

    try {
      const body = (await req.json()) as Record<string, any>;
      const action = String(body.action || 'chat');

      if (action === 'chat') {
        const messages = Array.isArray(body.messages) ? body.messages : [];
        const ctx = body.context || {};
        const trackLabel = ctx.track === 'abiturient' ? 'აბიტურიენტი' : 'ბსსა სტუდენტი';
        let sys = `შენ ხარ Gemini AI სასწავლო ასისტენტი (${trackLabel}). საგანი: ${ctx.subjectName || 'ზოგადი'}. უპასუხე ქართულ ენაზე.`;
        if (ctx.currentQuestion?.question) {
          sys += `\nმიმდინარე კითხვა (#${ctx.currentQuestion.num ?? ''}): ${ctx.currentQuestion.question}`;
          if (ctx.currentQuestion.correctAnswer) {
            sys += `\nსწორი პასუხი: ${ctx.currentQuestion.correctAnswer}`;
          }
        }
        const contents = messages
          .filter((m: any) => m && typeof m.text === 'string' && m.text.trim())
          .slice(-16)
          .map((m: any) => ({
            role: m.role === 'model' ? 'model' : 'user',
            parts: [{ text: m.text }],
          }));
        const text = await callGemini(apiKey, {
          systemInstruction: { parts: [{ text: sys }] },
          contents,
        });
        return jsonResponse({ text });
      }

      if (action === 'explain') {
        const lines = [
          `საგანი: ${body.subjectName || 'ზოგადი'}`,
          `კითხვა: ${body.question || ''}`,
        ];
        if (Array.isArray(body.options)) lines.push(`ვარიანტები: ${body.options.join(' | ')}`);
        if (body.selectedOption) lines.push(`არჩეული: ${body.selectedOption}`);
        if (body.correctAnswer || body.answer) {
          lines.push(`სწორი პასუხი: ${body.correctAnswer || body.answer}`);
        }
        const text = await callGemini(apiKey, {
          systemInstruction: {
            parts: [
              {
                text: 'უპასუხე მხოლოდ JSON ფორმატში ქართულად 3 ველით: whyWrong, correctRule, memoryTip.',
              },
            ],
          },
          contents: [{ role: 'user', parts: [{ text: lines.join('\n') }] }],
          generationConfig: {
            thinkingConfig: { thinkingLevel: 'LOW' },
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                whyWrong: { type: 'STRING' },
                correctRule: { type: 'STRING' },
                memoryTip: { type: 'STRING' },
              },
              required: ['whyWrong', 'correctRule', 'memoryTip'],
            },
          },
        });
        return jsonResponse(JSON.parse(stripJsonFences(text) || '{}'));
      }

      if (action === 'generate-quiz') {
        const safeCount = Math.min(20, Math.max(2, Number(body.count) || 5));
        const quizFormat = body.format === 'ticket' ? 'ticket' : 'mc';
        const parts: Record<string, unknown>[] = [];
        let pdfB64 = typeof body.pdfBase64 === 'string' ? body.pdfBase64.replace(/^.*base64,/, '') : '';
        let cleanText = typeof body.sourceText === 'string' ? body.sourceText.trim() : '';

        if (!pdfB64 && typeof body.pdfUrl === 'string' && isAllowedPublicHttpsUrl(body.pdfUrl)) {
          try {
            const fetched = await fetch(body.pdfUrl);
            if (fetched.ok) {
              const ab = await fetched.arrayBuffer();
              if (ab.byteLength > 0 && ab.byteLength <= 14 * 1024 * 1024) {
                pdfB64 = bytesToBase64(new Uint8Array(ab));
              }
            }
          } catch {
            // ignore
          }
        }

        if (typeof body.fileBase64 === 'string' && body.fileBase64.trim()) {
          const rawB64 = body.fileBase64.includes('base64,')
            ? body.fileBase64.split('base64,')[1]
            : body.fileBase64;
          const lower = String(body.fileName || '').toLowerCase();
          const mime = String(body.fileMimeType || '').toLowerCase();
          if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
            pdfB64 = rawB64;
          } else if (mime.startsWith('image/')) {
            parts.push({ inlineData: { mimeType: mime, data: rawB64 } });
          } else if (mime.includes('wordprocessingml') || lower.endsWith('.docx')) {
            const docxText = await extractTextFromDocxBytes(base64ToBytes(rawB64));
            if (docxText.length < 20) {
              return jsonResponse(
                { error: 'DOCX ფაილიდან ტექსტის ამოღება ვერ მოხერხდა. სცადე PDF ან TXT ფორმატი.' },
                400
              );
            }
            cleanText = (cleanText ? cleanText + '\n\n' : '') + docxText;
          } else {
            cleanText = (cleanText ? cleanText + '\n\n' : '') + new TextDecoder().decode(base64ToBytes(rawB64));
          }
        }

        if (pdfB64) parts.push({ inlineData: { mimeType: 'application/pdf', data: pdfB64 } });
        if (cleanText) parts.push({ text: cleanText.slice(0, 45000) });
        parts.push({
          text:
            quizFormat === 'mc'
              ? `საგანი: ${body.subjectName || 'ზოგადი'}. შექმენი ზუსტად ${safeCount} კითხვა 4 ვარიანტით (options) და correct_answer ველით ქართულად.`
              : `საგანი: ${body.subjectName || 'ზოგადი'}. შექმენი ზუსტად ${safeCount} ბილეთის კითხვა და პასუხი (answer) ქართულად.`,
        });

        const text = await callGemini(apiKey, {
          systemInstruction: { parts: [{ text: 'შექმენი ზუსტი საგამოცდო კითხვები JSON მასივად.' }] },
          contents: [{ role: 'user', parts }],
          generationConfig: {
            thinkingConfig: { thinkingLevel: 'LOW' },
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  question: { type: 'STRING' },
                  topic: { type: 'STRING' },
                  options: { type: 'ARRAY', items: { type: 'STRING' } },
                  correct_answer: { type: 'STRING' },
                  answer: { type: 'STRING' },
                },
                required:
                  quizFormat === 'mc'
                    ? ['question', 'options', 'correct_answer']
                    : ['question', 'answer'],
              },
            },
          },
        });
        const list = JSON.parse(stripJsonFences(text) || '[]');
        return jsonResponse({ questions: Array.isArray(list) ? list : [] });
      }

      return jsonResponse({ error: 'უცნობი action.' }, 400);
    } catch (err: any) {
      return jsonResponse({ error: err?.message || 'Gemini Edge Function შეცდომა.' }, 500);
    }
  });
}
