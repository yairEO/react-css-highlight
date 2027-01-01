import { useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import Highlight, { findTextMatches } from "../src";

const meta: Meta = {
  title: "Tests/Cross-element search",
  tags: ["!dev", "!autodocs"],
};

export default meta;
type Story = StoryObj;

type FindOptions = {
  caseSensitive?: boolean;
  wholeWord?: boolean;
  max?: number;
  ignoredTags?: string[];
};

/** Texts of the matches that `search` finds in `html` */
function find(
  root: HTMLElement,
  html: string,
  search: string | string[],
  { caseSensitive, wholeWord, max, ignoredTags }: FindOptions = {}
) {
  root.innerHTML = html;
  const terms = [search].flat();
  const matches = findTextMatches(root, terms, caseSensitive, wholeWord, max, ignoredTags);

  matches.forEach(({ text, range, index }, i) => {
    expect(range.toString()).toBe(text);
    expect(index).toBe(i);
  });

  return matches.map(({ text }) => text);
}

/** React renders `Hello {name}` as two text nodes */
export const PaintsAcrossTextNodes: Story = {
  render: () => {
    const targetRef = useRef<HTMLDivElement>(null);
    const name = "Bob";

    return (
      <div>
        <Highlight search={["Hello Bob", "split"]} targetRef={targetRef} />
        <div ref={targetRef}>
          <p>Hello {name}</p>
          <p>sp<b>l<i>i</i></b>t</p>
        </div>
      </div>
    );
  },
  play: async () => {
    await waitFor(() =>
      expect([...(CSS.highlights.get("highlight") ?? [])].map(String)).toEqual([
        "Hello Bob",
        "split",
      ])
    );
  },
};

export const JoinsInlineElements: Story = {
  render: () => <div />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.appendChild(document.createElement("div"));

    await expect(find(root, "<p>Hel<b>lo</b></p>", "Hello")).toEqual(["Hello"]);
    await expect(find(root, "<b>Hello</b> <b>World</b>", "Hello World")).toEqual([
      "Hello World",
    ]);
    await expect(find(root, "Hel<!-- -->lo", "Hello")).toEqual(["Hello"]);
    await expect(
      find(root, 'Hel<span style="display:contents">lo</span>', "Hello")
    ).toEqual(["Hello"]);
  },
};

export const KeepsBlocksApart: Story = {
  render: () => <div />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.appendChild(document.createElement("div"));

    for (const html of [
      "<p>Hel</p><p>lo</p>",
      "Hel<div>lo</div>",
      "<div>Hel</div>lo",
      "<span>Hel<div></div>lo</span>",
      "<b><div>Hel</div></b>lo",
      "Hel<br>lo",
      "<table><tr><td>Hel</td><td>lo</td></tr></table>",
      'Hel<span style="display:block">lo</span>',
      '<div style="display:flex"><span>Hel</span><span>lo</span></div>',
      "<button>Hel</button><button>lo</button>",
    ]) {
      await expect(find(root, html, "Hello"), html).toEqual([]);
      await expect(find(root, html, ["Hel", "lo"]), html).toEqual(["Hel", "lo"]);
    }
  },
};

export const SkipsIgnoredTags: Story = {
  render: () => <div />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.appendChild(document.createElement("div"));
    const ignoredTags = ["code"];

    await expect(find(root, "Hel<script>x</script>lo", "Hello")).toEqual([]);
    await expect(
      find(root, "Hel<code>x</code>lo", ["Hello", "Helxlo", "x"], { ignoredTags })
    ).toEqual([]);
    await expect(
      find(root, "<code>a<b>x</b></code><b>x</b>", "x", { ignoredTags })
    ).toEqual(["x"]);
    await expect(find(root, "<svg><text>x</text></svg>", "x")).toEqual([]);

    root.innerHTML = "<code>x</code>";
    const code = root.querySelector("code")!;
    await expect(
      findTextMatches(code, ["x"], false, false, 9, ignoredTags)
    ).toEqual([]);
  },
};

export const KeepsOptions: Story = {
  render: () => <div />,
  play: async ({ canvasElement }) => {
    const root = canvasElement.appendChild(document.createElement("div"));
    const html = "<p>c<b>at</b> C<b>at</b> c<b>at</b>s</p><p>cat</p>";

    await expect(find(root, html, "cat")).toEqual(["cat", "Cat", "cat", "cat"]);
    await expect(find(root, html, "cat", { caseSensitive: true })).toHaveLength(3);
    await expect(find(root, html, "cat", { wholeWord: true })).toEqual([
      "cat",
      "Cat",
      "cat",
    ]);
    await expect(find(root, html, ["cats", "cat"], { max: 3 })).toEqual([
      "cats",
      "cat",
      "Cat",
    ]);
  },
};
