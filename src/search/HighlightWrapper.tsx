import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type Ref,
  useCallback,
  useRef,
} from "react";
import Highlight from "./Highlight";
import type { HighlightWrapperProps } from "./reactTypes";

/**
 * Wrapper that injects a ref into a single child for highlighting.
 * The child's own ref, if any, keeps working.
 */
export default function HighlightWrapper({
  children,
  ...highlightProps
}: HighlightWrapperProps): ReactElement {
  const contentRef = useRef<HTMLElement>(null);
  const child = isValidElement<{ ref?: Ref<HTMLElement> }>(children)
    ? children
    : null;
  const childRef = child?.props.ref;

  // Stable, so that React doesn't detach and reattach the child's ref on every render.
  const mergedRef = useCallback(
    (element: HTMLElement | null) => {
      contentRef.current = element;
      const cleanup = typeof childRef === "function" ? childRef(element) : undefined;
      if (childRef && typeof childRef === "object") childRef.current = element;

      return () => {
        contentRef.current = null;
        if (typeof cleanup === "function") cleanup();
        else if (typeof childRef === "function") childRef(null);
        else if (childRef) childRef.current = null;
      };
    },
    [childRef]
  );

  if (!child) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "HighlightWrapper: children must be a single valid React element that accepts a ref"
      );
    }
    return <>{children}</>;
  }

  return (
    <>
      <Highlight {...highlightProps} targetRef={contentRef} />
      {cloneElement(child, { ref: mergedRef })}
    </>
  );
}
