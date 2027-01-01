import { useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
// @ts-expect-error: the project has no types for react-dom
import { hydrateRoot } from "react-dom/client";
// @ts-expect-error: the project has no types for react-dom
import { renderToString } from "react-dom/server";
import { expect, fn, waitFor } from "storybook/test";
import { useHighlight } from "../src/search/useHighlight";

// A page built like the README example: its content depends on `isSupported`.
function Page({ onError }: { onError: (error: Error) => void }) {
  const targetRef = useRef<HTMLDivElement>(null);
  const { isSupported } = useHighlight({
    search: "server",
    targetRef,
    highlightName: "server-rendering",
    debounce: 0,
    onError,
  });
  return isSupported ? <div ref={targetRef}>server text</div> : <p>not supported</p>;
}

/** Renders `Page` as a server does, where `CSS` is missing, then hydrates it. */
async function serverThenBrowser(
  container: HTMLElement,
  browserSupports: boolean,
  check: (onError: ReturnType<typeof fn>) => Promise<void>
) {
  const css = globalThis.CSS;
  const onError = fn();
  const onRecoverableError = fn();
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    Object.assign(globalThis, { CSS: undefined });
    container.innerHTML = renderToString(<Page onError={onError} />);
    await expect(container).toHaveTextContent("server text");
    if (browserSupports) Object.assign(globalThis, { CSS: css });
    root = hydrateRoot(container, <Page onError={onError} />, { onRecoverableError });
    await check(onError);
    await expect(onRecoverableError).not.toHaveBeenCalled();
  } finally {
    root?.unmount();
    Object.assign(globalThis, { CSS: css });
  }
}

const meta: Meta = {
  title: "Tests/Server Rendering",
  tags: ["!dev", "!autodocs"],
  render: () => <div data-testid="page" />,
};
export default meta;

export const SupportedBrowser: StoryObj = {
  play: async ({ canvas }) => {
    const page = canvas.getByTestId("page");
    await serverThenBrowser(page, true, async (onError) => {
      await waitFor(() => expect(CSS.highlights.get("server-rendering")?.size).toBe(1));
      await expect(page).toHaveTextContent("server text");
      await expect(onError).not.toHaveBeenCalled();
    });
  },
};

export const UnsupportedBrowser: StoryObj = {
  play: async ({ canvas }) => {
    const page = canvas.getByTestId("page");
    await serverThenBrowser(page, false, async (onError) => {
      await waitFor(() => expect(page).toHaveTextContent("not supported"));
      await expect(onError).toHaveBeenCalledTimes(1);
    });
  },
};
