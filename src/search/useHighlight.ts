import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { DEFAULT_DEBOUNCE_MS, DEFAULT_MAX_HIGHLIGHTS } from "../shared/constants";
import { isHighlightAPISupported } from "../shared/cssHighlights";
import { createHighlight } from "./create";
import type { HighlightProps, UseHighlightResult } from "./reactTypes";
import type { HighlightController } from "./types";
import { useDebounce } from "./useDebounce";

// Browser support is stable for the lifetime of the page.
const subscribeToSupport = () => () => {};
const getServerSupport = () => null;

export function useHighlight({
  search,
  targetRef,
  highlightName = "highlight",
  caseSensitive = false,
  wholeWord = false,
  maxHighlights = DEFAULT_MAX_HIGHLIGHTS,
  debounce = DEFAULT_DEBOUNCE_MS,
  ignoredTags,
  onHighlightChange,
  onError,
  onPaint,
}: HighlightProps): UseHighlightResult {
  const [matchCount, setMatchCount] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  // The server and first hydration render must agree; null means not yet checked.
  const support = useSyncExternalStore<boolean | null>(
    subscribeToSupport,
    isHighlightAPISupported,
    getServerSupport
  );
  const isSupported = support === true;
  const controllerRef = useRef<HighlightController | null>(null);
  /** The element that the controller was created for. `undefined`: not looked at yet */
  const elementRef = useRef<HTMLElement | null>(undefined);

  const debouncedSearch = useDebounce(search, debounce);

  const handleHighlightChange = useEffectEvent((count: number) => {
    setMatchCount(count);
    onHighlightChange?.(count);
  });

  const handleError = useEffectEvent((err: Error) => {
    setError(err);
    onError?.(err);
  });

  useEffect(() => {
    if (support === null) return;

    if (!support) {
      const err = new Error("CSS Custom Highlight API is not supported");
      setError(err);
      handleError(err);
      return;
    }

    if (!targetRef.current && process.env.NODE_ENV === "development") {
      console.warn(
        "Highlight: targetRef.current is null. " +
          "Make sure the ref is attached to a DOM element."
      );
    }

    // The target can also change without a render of this component.
    const observer = new MutationObserver(() => followTarget());
    observer.observe(document, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      controllerRef.current?.destroy();
      controllerRef.current = null;
      // Strict Mode runs the effects again with the same refs.
      elementRef.current = undefined;
    };
  }, [targetRef, support]);

  // Controller is created once per element. Option changes are applied by update() below.
  const followTarget = useEffectEvent(() => {
    const element = targetRef.current;
    if (!isSupported || element === elementRef.current) return;

    elementRef.current = element;
    controllerRef.current?.destroy();
    controllerRef.current = null;

    if (!element) {
      handleHighlightChange(0);
      return;
    }

    controllerRef.current = createHighlight(element, {
      search: debouncedSearch,
      highlightName,
      caseSensitive,
      wholeWord,
      maxHighlights,
      ignoredTags,
      debounce: 0,
      onHighlightChange: handleHighlightChange,
      onError: handleError,
      onPaint,
    });
  });

  // No dependencies: a new element in targetRef.current leaves the ref object the same.
  useEffect(() => {
    followTarget();
  });

  useEffect(() => {
    if (!controllerRef.current) return;

    controllerRef.current.update({
      search: debouncedSearch,
      highlightName,
      caseSensitive,
      wholeWord,
      maxHighlights,
      ignoredTags,
      onHighlightChange: handleHighlightChange,
      onError: handleError,
      onPaint,
    });
  }, [
    debouncedSearch,
    highlightName,
    caseSensitive,
    wholeWord,
    maxHighlights,
    ignoredTags,
    onPaint,
  ]);

  const refresh = useCallback((searchArg?: string | string[]) => {
    controllerRef.current?.refresh(searchArg);
  }, []);

  return {
    matchCount,
    isSupported,
    error,
    refresh,
  };
}
