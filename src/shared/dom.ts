import { IGNORED_TAG_NAMES } from "./constants";

/** True when browser globals exist (not SSR-only) */
export function isBrowser(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof window !== "undefined" &&
    typeof document.createTreeWalker === "function"
  );
}

/** Normalizes and merges ignored tag names (uppercase) */
export function normalizeIgnoredTags(ignoredTags?: string[]): string[] {
  return [...IGNORED_TAG_NAMES, ...(ignoredTags ?? [])].map((tag) =>
    tag.toUpperCase()
  );
}

/**
 * Creates a Range for a substring of a single text node
 * @returns Range or null if offsets invalid for the node
 */
export function createTextRangeSlice(
  node: Node,
  startOffset: number,
  endOffset: number
): Range | null {
  try {
    const range = document.createRange();
    range.setStart(node, startOffset);
    range.setEnd(node, endOffset);
    return range;
  } catch {
    return null;
  }
}

/**
 * Segment of flattened text originating from one text node.
 * `length` cached for O(1) overlap in {@link mapDiffToRanges} (equals `node.textContent.length`).
 */
export interface TextMapSegment {
  node: Node;
  /** Flattened string offset where this segment starts */
  start: number;
  /** UTF-16 code units in this segment (may be 0) */
  length: number;
}

/** Flattened text plus segments mapping flat indices to nodes */
export interface TextMap {
  text: string;
  segments: TextMapSegment[];
}

/**
 * Builds flattened text for an element; maps flat indices back to DOM text nodes.
 * Preserves whitespace-only segments for positional alignment.
 */
export function buildTextMap(element: HTMLElement, ignoredTags?: string[]): TextMap {
  const normalizedIgnoredTags = normalizeIgnoredTags(ignoredTags);
  let text = "";

  function acceptNode(node: Node): number {
    const parent = node.parentElement;
    if (!parent) return NodeFilter.FILTER_REJECT;
    if (normalizedIgnoredTags.includes(parent.tagName)) {
      return NodeFilter.FILTER_REJECT;
    }
    return NodeFilter.FILTER_ACCEPT;
  }

  const segments: TextMapSegment[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode,
  });

  let currentNode: Node | null = walker.currentNode;
  while (currentNode !== null) {
    if (currentNode.nodeType === Node.TEXT_NODE) {
      const content = currentNode.textContent ?? "";
      const start = text.length;
      text += content;
      segments.push({ node: currentNode, start, length: content.length });
    }
    currentNode = walker.nextNode();
  }

  return { text, segments };
}

/** Only these displays flow with the text around them. A detached element has no display. */
function isInline(element: Element): boolean {
  if (element.tagName === "BR") return false;
  const { display } = getComputedStyle(element);
  return display === "inline" || display === "contents";
}

/**
 * Splits an element's text into runs that read as continuous text.
 * A run crosses inline elements, and ends at a block, a `<br>` or an ignored tag.
 */
export function buildTextRuns(
  element: HTMLElement,
  ignoredTags?: string[]
): TextMap[] {
  const normalizedIgnoredTags = normalizeIgnoredTags(ignoredTags);
  // SVG tag names are lowercase
  const isIgnored = ({ tagName }: Element) =>
    normalizedIgnoredTags.includes(tagName.toUpperCase());

  const runs: TextMap[] = [];
  /** Closest block of each visited element, or null under an ignored tag */
  const blocks = new Map<Node | null, Element | null>([
    [element, isIgnored(element) ? null : element],
  ]);
  /** Block of the open run, or null when the next text starts a new run */
  let runBlock: Element | null = null;

  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
  );

  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parentBlock = blocks.get(node.parentNode) ?? null;

    if (node.nodeType === Node.TEXT_NODE) {
      if (!parentBlock) continue;
      if (parentBlock !== runBlock) runs.push({ text: "", segments: [] });
      runBlock = parentBlock;

      const run = runs[runs.length - 1];
      const content = node.textContent ?? "";
      run.segments.push({ node, start: run.text.length, length: content.length });
      run.text += content;
      continue;
    }

    const child = node as Element;
    if (!parentBlock || isIgnored(child)) {
      blocks.set(child, null);
      runBlock = null;
    } else if (isInline(child)) {
      blocks.set(child, parentBlock);
    } else {
      blocks.set(child, child);
      runBlock = null;
    }
  }

  return runs;
}
