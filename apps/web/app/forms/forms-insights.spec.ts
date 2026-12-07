import { describe, expect, it } from "vitest";
import {
  campaignParticipants,
  formInsights,
  formParticipants,
  matchesSearch,
  questionStats,
} from "./forms-insights";
import { choicePreset, moveQuestion } from "./question-editor";
import type { PortalForm, Results } from "./forms-client";

describe("form reporting and choice presets", () => {
  const question = {
    id: "q",
    text: "Pick",
    required: false,
    ...choicePreset(["Yes", "No"]),
  };
  const form = {
    recipients: ["a@example.test", "b@example.test", "c@example.test"],
  } as PortalForm;
  const results = {
    responses: [
      {
        username: "a@example.test",
        score: 3,
        maximum: 4,
        results: [
          { questionId: "q", answer: [question.options[0].id], correct: true },
        ],
      },
      {
        username: "b@example.test",
        score: 0,
        maximum: 0,
        results: [{ questionId: "q", answer: [], correct: false }],
      },
    ],
    activity: [{ email: "C@example.test", startedAt: "2026-12-03T08:00:00Z" }],
    deliveries: [{ email: "c@example.test", status: "failed" }],
  } as unknown as Results;

  it("includes recorded link visits and older responses outside the invitation list", () => {
    const openedAt = "2026-12-03T08:00:00Z";
    const historicalResponse = {
      ...results.responses[0],
      username: "past@example.test",
    };
    const sharedResults: Results = {
      ...results,
      activity: [
        ...(results.activity ?? []),
        { email: "A@EXAMPLE.TEST", openedAt, lastOpenedAt: openedAt },
        {
          email: "viewer@example.test",
          openedAt,
          lastOpenedAt: openedAt,
          startedAt: openedAt,
        },
      ],
      responses: [...results.responses, historicalResponse],
    };
    const participants = formParticipants(form, sharedResults);
    expect(formInsights(form, sharedResults)).toMatchObject({
      pending: 1,
      inProgress: 2,
    });
    expect(participants).toHaveLength(5);
    expect(
      participants.find((row) => row.email === "a@example.test"),
    ).toMatchObject({
      invited: true,
      activity: { openedAt },
      response: results.responses[0],
    });
    expect(
      participants.find((row) => row.email === "viewer@example.test"),
    ).toMatchObject({
      invited: false,
      activity: { openedAt },
      response: undefined,
    });
    expect(
      participants.find((row) => row.email === "past@example.test"),
    ).toMatchObject({
      invited: false,
      activity: undefined,
      response: historicalResponse,
    });
  });
  it("excludes a response and generic timestamps when filtering a different campaign", () => {
    const openedAt = "2026-12-03T08:00:00Z";
    const response = { ...results.responses[0], campaignId: "campaign-b" };
    const participants = formParticipants(form, {
      ...results,
      responses: [response],
      activity: [
        {
          email: response.username,
          openedAt,
          lastOpenedAt: openedAt,
          startedAt: openedAt,
          campaignIds: ["campaign-a"],
        },
      ],
    });
    expect(campaignParticipants(participants, "campaign-a")).toMatchObject([
      {
        email: response.username,
        opened: true,
        activity: undefined,
        response: undefined,
      },
    ]);
    expect(campaignParticipants(participants, "campaign-b")).toMatchObject([
      {
        email: response.username,
        opened: false,
        activity: undefined,
        response,
      },
    ]);
  });
  it("matches all search terms regardless of accents or case", () => {
    expect(
      matchesSearch(
        "Évaluation sécurité — Français publié",
        " publie EVALUATION ",
      ),
    ).toBe(true);
    expect(matchesSearch("Évaluation", "évaluation anglais")).toBe(false);
  });
  it("excludes skipped questions from distribution denominators", () => {
    const stats = questionStats(question, results);
    expect(stats.answers).toBe(1);
    expect(stats.correct).toBe(1);
    expect(stats.options.map((option) => option.count)).toEqual([1, 0]);
  });
  it("counts pending, incomplete and failed recipients and excludes unscored submissions", () => {
    expect(formInsights(form, results)).toEqual({
      pending: 1,
      inProgress: 1,
      failed: 1,
      scores: expect.any(Array),
    });
    expect(formInsights(form, results).scores.map((bin) => bin.count)).toEqual([
      0, 0, 0, 1,
    ]);
  });
  it("creates unscored presets with fresh option identifiers and cleared correction", () => {
    const first = choicePreset(["True", "False"]),
      second = choicePreset(["True", "False"]);
    expect(first.options[0].id).not.toBe(second.options[0].id);
    expect(first).toMatchObject({
      type: "single",
      points: 0,
      correct: [],
      success: "",
      error: "",
    });
  });
  it("keeps a conditional question after its source when reordering", () => {
    const source = { ...question, id: "source" };
    const child = {
      ...question,
      id: "child",
      condition: { questionId: "source", optionId: source.options[0].id },
    };
    const list = [source, child];
    expect(moveQuestion(list, "child", -1)).toBe(list);
    expect(moveQuestion(list, "source", 1)).toBe(list);
  });
});
