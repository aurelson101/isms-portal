import type { Question } from "./forms-client";

export function copyQuestion(question: Question): Question {
  const ids = new Map(
    question.options.map((option) => [option.id, crypto.randomUUID()]),
  );
  return {
    ...question,
    id: crypto.randomUUID(),
    options: question.options.map((option) => ({
      ...option,
      id: ids.get(option.id)!,
    })),
    correct: question.correct.map((id) => ids.get(id)!),
  };
}

export function moveQuestion(
  questions: Question[],
  id: string,
  direction: -1 | 1,
): Question[] {
  const index = questions.findIndex((question) => question.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= questions.length) return questions;
  const next = [...questions];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function choicePreset(
  labels: string[],
): Pick<
  Question,
  "type" | "options" | "correct" | "points" | "success" | "error"
> {
  return {
    type: "single",
    options: labels.map((text) => ({ id: crypto.randomUUID(), text })),
    correct: [],
    points: 0,
    success: "",
    error: "",
  };
}
