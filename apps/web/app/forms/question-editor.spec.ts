import { describe, expect, it } from "vitest";
import { copyQuestion, moveQuestion } from "./question-editor";
import type { Question } from "./forms-client";

const question: Question = {
  id: "original",
  type: "multiple",
  text: "Choose two",
  required: true,
  points: 2,
  options: [
    { id: "a", text: "One" },
    { id: "b", text: "Two" },
    { id: "c", text: "Three" },
  ],
  correct: ["a", "c"],
  success: "Correct",
  error: "Choose one and three",
};
describe("question editing", () => {
  it("duplicates a question with new identifiers and preserves the exact correct choices and grading", () => {
    const before = structuredClone(question);
    const copy = copyQuestion(question);
    expect(copy.id).not.toBe(question.id);
    expect(
      copy.options.every(
        (option) =>
          !question.options.some((original) => original.id === option.id),
      ),
    ).toBe(true);
    expect(
      copy.options
        .filter((option) => copy.correct.includes(option.id))
        .map((option) => option.text),
    ).toEqual(["One", "Three"]);
    expect(copy).toMatchObject({
      required: true,
      points: 2,
      success: "Correct",
      error: "Choose one and three",
      type: "multiple",
    });
    expect(question).toEqual(before);
    copy.options[0].text = "Changed";
    expect(question.options[0].text).toBe("One");
  });
  it("keeps free-text questions unscored and without choices when duplicated", () => {
    const copy = copyQuestion({
      ...question,
      type: "text",
      points: 0,
      options: [],
      correct: [],
    });
    expect(copy).toMatchObject({
      type: "text",
      points: 0,
      options: [],
      correct: [],
      required: true,
    });
  });
  it("reorders without modifying question identifiers or answer mappings, and respects boundaries", () => {
    const second = { ...question, id: "second" };
    const list = [question, second];
    const moved = moveQuestion(list, "original", 1);
    expect(moved.map((q) => q.id)).toEqual(["second", "original"]);
    expect(moved[1]).toBe(question);
    expect(list.map((q) => q.id)).toEqual(["original", "second"]);
    expect(moveQuestion(list, "original", -1)).toBe(list);
    expect(moveQuestion(list, "second", 1)).toBe(list);
  });
});
