export interface TextDiffSegment {
  text: string;
  kind: 'same' | 'missing' | 'extra';
}

export interface TextEditComparisonResult {
  accuracyPct: number;
  exactMatch: boolean;
  matchedWords: number;
  totalExpectedWords: number;
  missingCount: number;
  extraCount: number;
  segments: TextDiffSegment[];
  userFixesApplied: number;
  totalFaultyTokens: number;
}

function normalizeWhitespace(s: string): string {
  return (s || '').replace(/\s+/g, ' ').trim();
}

function tokenizeWords(s: string): string[] {
  const clean = normalizeWhitespace(s);
  return clean ? clean.split(' ') : [];
}

function stripTrailingPunct(token: string): string {
  return token.replace(/[.,!?;:„“"«»()[\]]+/g, '');
}

/**
 * Word-level LCS comparison for Georgian / Unicode text editing tasks.
 * Compares student's rewritten text (`userText`) against the authoritative `correctText`.
 */
export function compareEditedText(
  incorrectText: string,
  userText: string,
  correctText: string
): TextEditComparisonResult {
  const expTokens = tokenizeWords(correctText);
  const actTokens = tokenizeWords(userText);
  const badTokens = tokenizeWords(incorrectText);

  const m = expTokens.length;
  const n = actTokens.length;

  if (m === 0 && n === 0) {
    return {
      accuracyPct: 100,
      exactMatch: true,
      matchedWords: 0,
      totalExpectedWords: 0,
      missingCount: 0,
      extraCount: 0,
      segments: [],
      userFixesApplied: 0,
      totalFaultyTokens: 0,
    };
  }

  // Build DP table for LCS
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (expTokens[i - 1] === actTokens[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = dp[i - 1][j] >= dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
      }
    }
  }

  // Backtrack segments
  const rawSegments: TextDiffSegment[] = [];
  let i = m;
  let j = n;
  let matchedWords = 0;
  let missingCount = 0;
  let extraCount = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && expTokens[i - 1] === actTokens[j - 1]) {
      rawSegments.push({ text: expTokens[i - 1], kind: 'same' });
      matchedWords += 1;
      i -= 1;
      j -= 1;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      rawSegments.push({ text: actTokens[j - 1], kind: 'extra' });
      extraCount += 1;
      j -= 1;
    } else {
      rawSegments.push({ text: expTokens[i - 1], kind: 'missing' });
      missingCount += 1;
      i -= 1;
    }
  }

  rawSegments.reverse();

  // Soft partial credit if only punctuation differed on unmatched words
  const exactMatch =
    normalizeWhitespace(userText) === normalizeWhitespace(correctText) && m > 0;
  const softMatched = rawSegments.filter((seg) => seg.kind === 'same').length;
  const denom = Math.max(m, n, 1);
  const rawPct = Math.round((softMatched / denom) * 100);
  const accuracyPct = exactMatch ? 100 : Math.min(99, Math.max(0, rawPct));

  // Estimate how many faulty words from incorrectText were fixed
  const expSet = new Set(expTokens.map(stripTrailingPunct));
  const actSet = new Set(actTokens.map(stripTrailingPunct));
  const faultyTokens = badTokens.filter((w) => !expSet.has(stripTrailingPunct(w)));
  let userFixesApplied = 0;
  faultyTokens.forEach((ft) => {
    if (!actSet.has(stripTrailingPunct(ft))) {
      userFixesApplied += 1;
    }
  });

  return {
    accuracyPct,
    exactMatch,
    matchedWords,
    totalExpectedWords: m,
    missingCount,
    extraCount,
    segments: rawSegments,
    userFixesApplied,
    totalFaultyTokens: faultyTokens.length,
  };
}
