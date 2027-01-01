import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { findTextMatches } from "../src/vanilla";

const meta: Meta = {
  title: "Tests/Whole Word",
  tags: ["!dev", "!autodocs"],
  render: () => <p />,
};

export default meta;
type Story = StoryObj;

// Written as escapes, because editors may silently compose the marks.
const E_ACUTE = "e\u0301";
const SHALOM_NIQQUD = "\u05E9\u05C1\u05B8\u05DC\u05D5\u05B9\u05DD";

function findOffsets(text: string, term: string, wholeWord: boolean): number[] {
  const element = document.createElement("p");
  element.textContent = text;
  return findTextMatches(element, [term], false, wholeWord).map(
    ({ range }) => range.startOffset
  );
}

/** Each row: text, term, the offsets where a whole-word match starts. */
function testWholeWord(rows: [text: string, term: string, offsets: number[]][]): Story {
  return {
    play: async ({ step }) => {
      for (const [text, term, offsets] of rows) {
        await step(`"${term}" in "${text}"`, async () => {
          await expect(findOffsets(text, term, true)).toEqual(offsets);
        });
      }
    },
  };
}

export const Ascii = testWholeWord([
  ["x hello y", "hello", [2]],
  ["cat category scatter cat_1 cat2 (Cat)", "cat", [0, 33]],
]);

export const NonAsciiLetters = testWholeWord([
  ["x café y", "café", [2]],
  ["x שלום y", "שלום", [2]],
  ["x мир y", "мир", [2]],
  ["мир мира", "мир", [0]],
  ["cafés café", "café", [6]],
  ["caféteria", "caf", []],
  ["𐐨𐐩 𐐨", "𐐨", [5]], // letters outside the BMP
]);

export const CombiningMarks = testWholeWord([
  [`x caf${E_ACUTE} y`, `caf${E_ACUTE}`, [2]],
  [`x caf${E_ACUTE} y`, "cafe", []],
  [`x ${SHALOM_NIQQUD} y`, SHALOM_NIQQUD, [2]],
  [`x ${SHALOM_NIQQUD} y`, "\u05E9", []],
]);

export const PunctuationAndSpaceAtTheEdges = testWholeWord([
  ["use C++ or C++11, not objC++", "C++", [4, 11]],
  ["the .net and asp.net, not .network", ".net", [4, 16]],
  ["the cat sat", "cat ", [4]],
  ["a.*+?^${}()|[]\\/-b", ".*+?^${}()|[]\\/-", [1]], // escaping is valid with the `u` flag
]);

export const NoSpacesBetweenWords = testWholeWord([
  ["我爱中国人", "中国", []],
  ["我爱「中国」。", "中国", [3]],
]);

export const WholeWordOff: Story = {
  play: async () => {
    await expect(findOffsets("cafés café", "café", false)).toEqual([0, 6]);
    await expect(findOffsets("我爱中国人", "中国", false)).toEqual([2]);
    // With the `u` flag, the Kelvin sign would match "k".
    await expect(findOffsets("\u212A k", "k", false)).toEqual([2]);
  },
};
