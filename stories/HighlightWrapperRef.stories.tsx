import { StrictMode, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { HighlightWrapper } from "../src";

const meta: Meta<typeof HighlightWrapper> = {
  title: "HighlightWrapper/Child ref",
  component: HighlightWrapper,
  tags: ["!dev", "!autodocs"],
};

export default meta;
type Story = StoryObj<typeof HighlightWrapper>;

const createCallbackRef = (log: string[]) => (element: HTMLElement | null) => {
  log.push(element ? `attach ${element.textContent}` : "detach");
};

const createCleanupRef = (log: string[]) => (element: HTMLElement | null) => {
  log.push(element ? `attach ${element.textContent}` : "detach");
  return () => {
    log.push(`cleanup ${element?.textContent}`);
  };
};

/** What the refs received. `plain`: the same child without a wrapper, for comparison */
const callbackLog = { wrapped: [] as string[], plain: [] as string[] };
const cleanupLog = { wrapped: [] as string[], plain: [] as string[] };

const callbackRef = createCallbackRef(callbackLog.wrapped);
const plainCallbackRef = createCallbackRef(callbackLog.plain);
const cleanupRef = createCleanupRef(cleanupLog.wrapped);
const plainCleanupRef = createCleanupRef(cleanupLog.plain);

const getPaintedCount = () =>
  [...(CSS.highlights.get("highlight") ?? [])].filter(
    (range) => range.startContainer.isConnected
  ).length;

const CHILD_KEYS = [null, "first", "first", "second", null];

/**
 * Test only: in Strict Mode, a child with its own ref mounts, renders again, is replaced,
 * and is removed. The refs must act as they do without the wrapper
 */
export const KeepsChildRef: Story = {
  render: () => {
    const objectRef = useRef<HTMLParagraphElement>(null);
    const [step, setStep] = useState(0);
    const [received, setReceived] = useState("");
    const key = CHILD_KEYS[step];

    return (
      <StrictMode>
        <button type="button" onClick={() => setStep(step + 1)}>Next</button>
        <button
          type="button"
          onClick={() => setReceived(objectRef.current?.textContent ?? "null")}
        >
          Read ref
        </button>
        <output>{received}</output>
        {key && (
          <>
            <HighlightWrapper search="important">
              <p key={key} ref={objectRef}>{key} important</p>
            </HighlightWrapper>
            <HighlightWrapper search="important">
              <p key={key} ref={callbackRef}>{key} important</p>
            </HighlightWrapper>
            <HighlightWrapper search="important">
              <p key={key} ref={cleanupRef}>{key} important</p>
            </HighlightWrapper>
            <p key={`${key}-callback`} ref={plainCallbackRef}>{key} important</p>
            <p key={`${key}-cleanup`} ref={plainCleanupRef}>{key} important</p>
          </>
        )}
      </StrictMode>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const next = canvas.getByRole("button", { name: "Next" });
    const readRef = canvas.getByRole("button", { name: "Read ref" });
    const output = canvas.getByRole("status");

    for (const log of [callbackLog, cleanupLog]) {
      log.wrapped.length = 0;
      log.plain.length = 0;
    }

    for (const key of CHILD_KEYS.slice(1)) {
      await userEvent.click(next);
      await userEvent.click(readRef);
      await expect(output).toHaveTextContent(key ? `${key} important` : "null");
      await expect(callbackLog.wrapped).toEqual(callbackLog.plain);
      await expect(cleanupLog.wrapped).toEqual(cleanupLog.plain);
      await waitFor(() => expect(getPaintedCount()).toBe(key ? 3 : 0));
    }

    await expect(callbackLog.plain).toContain("attach second important");
    await expect(cleanupLog.plain).toContain("cleanup second important");
  },
};
