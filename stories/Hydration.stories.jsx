import { useRef } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, fn, waitFor } from "storybook/test";
import { useHighlight } from "../src";

function Example({ onError }) {
  const targetRef = useRef(null);
  const { isSupported, matchCount, error } = useHighlight({
    search: "React",
    targetRef,
    debounce: 0,
    highlightName: "hydration-regression",
    onError,
  });

  return (
    <section>
      <p>{error ? error.message : "No error"}</p>
      {isSupported ? <p ref={targetRef}>React React</p> : <p>Not supported</p>}
      <output>{matchCount}</output>
    </section>
  );
}

function serverMarkup(onError) {
  // Simulate the server's lack of browser CSS APIs while using React's SSR renderer.
  const css = globalThis.CSS;
  try {
    globalThis.CSS = undefined;
    return renderToString(<Example onError={onError} />);
  } finally {
    globalThis.CSS = css;
  }
}

export default {
  title: "useHighlight Hook/Hydration",
  render: () => <div data-testid="hydration-container" />,
};

export const SupportedBrowser = {
  play: async ({ canvas }) => {
    const container = canvas.getByTestId("hydration-container");
    const onError = fn();
    const onRecoverableError = fn();
    container.innerHTML = serverMarkup(onError);
    await expect(container).toHaveTextContent("Not supported");
    const root = hydrateRoot(container, <Example onError={onError} />, { onRecoverableError });
    try {
      await waitFor(() => expect(container.querySelector("output")).toHaveTextContent("2"));
      await expect(container).toHaveTextContent("React React");
      await expect(onRecoverableError).not.toHaveBeenCalled();
      await expect(onError).not.toHaveBeenCalled();
      await expect(container).toHaveTextContent("No error");
    } finally {
      root.unmount();
    }
  },
};

export const UnsupportedBrowser = {
  play: async ({ canvas }) => {
    const container = canvas.getByTestId("hydration-container");
    const onError = fn();
    const onRecoverableError = fn();
    container.innerHTML = serverMarkup(onError);
    const css = globalThis.CSS;
    globalThis.CSS = undefined;
    const root = hydrateRoot(container, <Example onError={onError} />, { onRecoverableError });
    try {
      await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
      await expect(container).toHaveTextContent("CSS Custom Highlight API is not supported");
      await expect(container.querySelector("output")).toHaveTextContent("0");
      await expect(onRecoverableError).not.toHaveBeenCalled();
    } finally {
      root.unmount();
      globalThis.CSS = css;
    }
  },
};
