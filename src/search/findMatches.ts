import { mapDiffToRanges } from "../compare/rangeMapper";
import {
  DEFAULT_MAX_HIGHLIGHTS,
  SLOW_SEARCH_THRESHOLD_MS,
} from "../shared/constants";
import { buildTextRuns, type TextMap } from "../shared/dom";
import type { HighlightMatch } from "./types";

const __DEV__ = process.env.NODE_ENV === "development";

function escapeRegex(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) {
    throw new Error("escapeRegex: empty or whitespace-only string provided");
  }
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const WORD_CHAR = "[\\p{L}\\p{M}\\p{N}_]";
/** A position without word characters on both sides. Unlike `\b`, it lets a term start or end with punctuation. */
const NOT_INSIDE_WORD = `(?<!${WORD_CHAR}(?=${WORD_CHAR}))`;

function createSearchPattern(
  searchTerm: string,
  caseSensitive: boolean,
  wholeWord: boolean
): RegExp {
  const escaped = escapeRegex(searchTerm);
  const pattern = wholeWord
    ? `${NOT_INSIDE_WORD}${escaped}${NOT_INSIDE_WORD}`
    : escaped;
  // `u` only when needed: it also changes case folding (the Kelvin sign would match "k").
  const flags = `g${caseSensitive ? "" : "i"}${wholeWord ? "u" : ""}`;
  const regex = new RegExp(pattern, flags);

  if (regex.test("")) {
    throw new Error(
      `Invalid search pattern: "${searchTerm}" would match empty string`
    );
  }

  return regex;
}

function compileSearchPatterns(
  searchTerms: string[],
  caseSensitive: boolean,
  wholeWord: boolean
): Array<{ term: string; pattern: RegExp }> {
  return searchTerms
    .filter((term) => term && term.trim().length > 0)
    .map((term) => {
      try {
        return {
          term,
          pattern: createSearchPattern(term, caseSensitive, wholeWord),
        };
      } catch (error) {
        if (__DEV__) {
          console.warn(`[Highlight] Invalid search term: "${term}"`, error);
        }
        return null;
      }
    })
    .filter((item): item is { term: string; pattern: RegExp } => item !== null);
}

function logSlowSearch(
  startTime: number,
  matchCount: number,
  termCount: number
): void {
  if (!__DEV__ || !startTime) return;

  const duration = performance.now() - startTime;
  if (duration > SLOW_SEARCH_THRESHOLD_MS) {
    console.warn(
      `[Highlight] Slow search detected: ${duration.toFixed(2)}ms for ${matchCount} matches across ${termCount} terms`
    );
  }
}

/** One range over a slice of the run, which may span several text nodes */
function createRunRange(
  run: TextMap,
  start: number,
  end: number
): Range | undefined {
  const slices = mapDiffToRanges([{ start, end }], run);
  const range = slices[0];
  const last = slices[slices.length - 1];
  if (range !== last) range.setEnd(last.endContainer, last.endOffset);
  return range;
}

export function normalizeSearchTerms(search: string | string[]): string[] {
  return [search].flat().filter((t) => t?.trim?.());
}

/**
 * Find all text matches in `targetElement` using TreeWalker.
 * A match can span inline elements, but not blocks, `<br>` or ignored tags.
 */
export function findTextMatches(
  targetElement: HTMLElement,
  searchTerms: string[],
  caseSensitive = false,
  wholeWord = false,
  maxHighlights = DEFAULT_MAX_HIGHLIGHTS,
  ignoredTags?: string[]
): HighlightMatch[] {
  const startTime = __DEV__ ? performance.now() : 0;
  const patterns = compileSearchPatterns(searchTerms, caseSensitive, wholeWord);

  if (patterns.length === 0) {
    return [];
  }

  const runs = buildTextRuns(targetElement, ignoredTags);
  const matches: HighlightMatch[] = [];

  for (const { term, pattern } of patterns) {
    for (const run of runs) {
      if (matches.length >= maxHighlights) break;
      pattern.lastIndex = 0;

      let match = pattern.exec(run.text);
      while (match && matches.length < maxHighlights) {
        const text = match[0];
        const range = createRunRange(run, match.index, match.index + text.length);
        if (range) {
          matches.push({ text, range, index: matches.length, searchTerm: term });
        }
        match = pattern.exec(run.text);
      }
    }
  }

  logSlowSearch(startTime, matches.length, searchTerms.length);
  return matches;
}
