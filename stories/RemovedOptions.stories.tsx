import { useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import Highlight from "../src";
import { createHighlight, type HighlightOptions } from "../src/vanilla";

const meta: Meta = {
  title: "Tests/Removed options",
  tags: ["!dev", "!autodocs"],
};

export default meta;
type Story = StoryObj;

const IGNORE_BOLD = ["b"];
const onPaint = fn();
const onSearch = fn();

const getPaintedTexts = (name: string) =>
  [...(CSS.highlights.get(name) ?? [])].map(String);

const expectPainted = (name: string, texts: string[]) =>
  waitFor(() => expect(getPaintedTexts(name)).toEqual(texts));

/** Long enough for a queued search and its idle paint (at most 100ms) */
const settle = () => new Promise((resolve) => setTimeout(resolve, 250));

/** Starts with `before`. The button renders again with `after` instead */
function renderProps(
  before: Omit<HighlightOptions, "debounce">,
  after: Omit<HighlightOptions, "debounce">
): Story["render"] {
  return () => {
    const ref = useRef<HTMLParagraphElement>(null);
    const [changed, setChanged] = useState(false);

    return (
      <>
        <button type="button" onClick={() => setChanged(true)}>Change</button>
        <p ref={ref}>foo <b>foo</b> bar</p>
        <Highlight {...(changed ? after : before)} targetRef={ref} debounce={0} />
      </>
    );
  };
}

export const IgnoredTagsProp: Story = {
  render: renderProps(
    { search: "foo", highlightName: "tags-prop", ignoredTags: IGNORE_BOLD },
    { search: "foo", highlightName: "tags-prop" }
  ),
  play: async ({ canvas, userEvent }) => {
    await expectPainted("tags-prop", ["foo"]);
    await userEvent.click(canvas.getByRole("button"));
    await expectPainted("tags-prop", ["foo", "foo"]);
  },
};

export const OnPaintProp: Story = {
  render: renderProps(
    { search: "foo", highlightName: "paint-prop", onPaint },
    { search: "bar", highlightName: "paint-prop" }
  ),
  play: async ({ canvas, userEvent }) => {
    onPaint.mockClear();
    await expectPainted("paint-prop", ["foo", "foo"]);
    await waitFor(() => expect(onPaint).toHaveBeenCalled());
    onPaint.mockClear();

    await userEvent.click(canvas.getByRole("button"));
    await expectPainted("paint-prop", ["bar"]);
    await settle();
    await expect(onPaint).not.toHaveBeenCalled();
  },
};

/** A new `onPaint` on each render, and a render on each search: must not search again */
export const NoExtraSearches: Story = {
  render: () => {
    const ref = useRef<HTMLParagraphElement>(null);
    const [renders, setRenders] = useState(0);

    return (
      <>
        <button type="button" onClick={() => setRenders((n) => n + 1)}>Render</button>
        <p ref={ref}>foo <b>foo</b> bar</p>
        <Highlight
          search="foo"
          highlightName="no-extra"
          targetRef={ref}
          debounce={0}
          onPaint={() => renders}
          onHighlightChange={(count) => {
            onSearch(count);
            setRenders((n) => n + 1);
          }}
        />
      </>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await expectPainted("no-extra", ["foo", "foo"]);
    await settle();
    onSearch.mockClear();
    await userEvent.click(canvas.getByRole("button"));
    await settle();
    await expect(onSearch).not.toHaveBeenCalled();
  },
};

/** Vanilla: creates with `options`, and runs `test` once that is painted */
function testVanilla(
  options: Omit<HighlightOptions, "search">,
  painted: string[],
  test: (controller: ReturnType<typeof createHighlight>) => Promise<void>
): Story {
  return {
    render: () => <p>foo <b>foo</b> Foo foobar</p>,
    play: async ({ canvasElement }) => {
      onPaint.mockClear();
      const element = canvasElement.querySelector("p") as HTMLElement;
      const controller = createHighlight(element, { search: "foo", ...options });
      try {
        await expectPainted(options.highlightName ?? "highlight", painted);
        await test(controller);
      } finally {
        controller.destroy();
      }
    },
  };
}

export const VanillaIgnoredTags = testVanilla(
  { highlightName: "tags-vanilla", ignoredTags: IGNORE_BOLD },
  ["foo", "Foo", "foo"],
  async (controller) => {
    controller.update({ ignoredTags: undefined });
    await expectPainted("tags-vanilla", ["foo", "foo", "Foo", "foo"]);
  }
);

export const VanillaOnPaint = testVanilla(
  { highlightName: "paint-vanilla", onPaint },
  ["foo", "foo", "Foo", "foo"],
  async (controller) => {
    await waitFor(() => expect(onPaint).toHaveBeenCalled());
    onPaint.mockClear();
    controller.update({ onPaint: undefined });
    controller.update({ search: "foobar" });
    await expectPainted("paint-vanilla", ["foobar"]);
    await settle();
    await expect(onPaint).not.toHaveBeenCalled();
  }
);

export const VanillaOtherOptions = testVanilla(
  { highlightName: "other-vanilla", caseSensitive: true, wholeWord: true, maxHighlights: 1 },
  ["foo"],
  async (controller) => {
    controller.update({ maxHighlights: undefined });
    await expectPainted("other-vanilla", ["foo", "foo"]);
    controller.update({ caseSensitive: undefined });
    await expectPainted("other-vanilla", ["foo", "foo", "Foo"]);
    controller.update({ wholeWord: undefined });
    await expectPainted("other-vanilla", ["foo", "foo", "Foo", "foo"]);
    controller.update({ highlightName: undefined });
    await expectPainted("highlight", ["foo", "foo", "Foo", "foo"]);
    await expect(getPaintedTexts("other-vanilla")).toEqual([]);
    controller.update({ search: undefined });
    await expectPainted("highlight", []);
  }
);

/** An option that the patch leaves out keeps its value */
export const VanillaLeftOut = testVanilla(
  { highlightName: "left-out", ignoredTags: IGNORE_BOLD, caseSensitive: true, onPaint },
  ["foo", "foo"],
  async (controller) => {
    await waitFor(() => expect(onPaint).toHaveBeenCalled());
    onPaint.mockClear();
    controller.update({ wholeWord: true });
    await expectPainted("left-out", ["foo"]);
    await waitFor(() => expect(onPaint).toHaveBeenCalledWith({ matchCount: 1 }));
  }
);
