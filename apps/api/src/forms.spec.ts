import "reflect-metadata";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { ExecutionContext } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  content,
  grade,
  participantContent,
  validateTranslation,
} from "./forms-model";
import { FormsAdminController } from "./forms.controller";
import { FormsService } from "./forms.service";
import { AdminGuard } from "./security";
import type { PrismaService } from "./prisma.service";
import type { AlertDeliveryService } from "./alert-delivery.service";

const sample = () => ({
  title: "Security quiz",
  description: "Choose one answer",
  questions: [
    {
      id: "q1",
      type: "single",
      text: "Default classification?",
      required: true,
      points: 1,
      options: [
        { id: "a", text: "Public" },
        { id: "b", text: "Internal" },
      ],
      correct: ["b"],
      success: "Correct explanation",
      error: "Please use Internal",
    },
  ],
});
const draft = () => ({
  source: "fr",
  languages: ["fr"],
  content: sample(),
  translations: {},
  recipients: ["person@example.test"],
});
function setup() {
  const rows = new Map<string, { key: string; value: unknown }>();
  const db = {
    applicationSetting: {
      findUnique: vi.fn(
        async ({ where }: { where: { key: string } }) =>
          rows.get(where.key) ?? null,
      ),
      findMany: vi.fn(
        async ({ where }: { where: { key: { startsWith: string } } }) =>
          [...rows.values()].filter((row) =>
            row.key.startsWith(where.key.startsWith),
          ),
      ),
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { key: string };
          create: { key: string; value: unknown };
          update: { value: unknown };
        }) => {
          const row = rows.has(where.key)
            ? { key: where.key, value: update.value }
            : create;
          rows.set(where.key, row);
          return row;
        },
      ),
    },
    $executeRaw: vi.fn(),
    $transaction: async <T>(fn: (value: unknown) => Promise<T>) => fn(db),
  };
  const alerts = { sendPreferredTo: vi.fn(async () => ({ delivered: true })) };
  return {
    service: new FormsService(
      db as unknown as PrismaService,
      alerts as unknown as AlertDeliveryService,
    ),
    rows,
    alerts,
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe("questionnaire validation and grading", () => {
  it("rejects a missing correct answer on a scored quiz", () => {
    const raw = sample();
    raw.questions[0].correct = [];
    expect(() => content(raw)).toThrow(BadRequestException);
  });
  it("rejects duplicate choices and forged answer IDs", () => {
    const raw = sample();
    raw.questions[0].options[1].id = "a";
    expect(() => content(raw)).toThrow();
    expect(() => grade(content(sample()), { q1: ["forged"] })).toThrow();
  });
  it("enforces required questions and awards points only for exact correct answers", () => {
    const c = content(sample());
    expect(() => grade(c, {})).toThrow();
    expect(grade(c, { q1: ["a"] })).toMatchObject({
      score: 0,
      maximum: 1,
      results: [{ correct: false, feedback: "Please use Internal" }],
    });
    expect(grade(c, { q1: ["b"] }).score).toBe(1);
  });
  it("requires all correct choices for multiple choice and supports unscored text", () => {
    const raw = sample();
    raw.questions[0].type = "multiple";
    raw.questions[0].correct = ["a", "b"];
    expect(grade(content(raw), { q1: ["a"] }).score).toBe(0);
    expect(grade(content(raw), { q1: ["b", "a"] }).score).toBe(1);
    const text = content({
      title: "Survey",
      description: "",
      questions: [
        {
          ...raw.questions[0],
          type: "text",
          points: 0,
          correct: [],
          options: [],
        },
      ],
    });
    expect(grade(text, { q1: "Opinion" }).maximum).toBe(0);
  });
  it("never exposes correct answers or feedback before submission", () => {
    const visible = JSON.stringify(participantContent(content(sample())));
    expect(visible).not.toContain('"correct"');
    expect(visible).not.toContain("Please use Internal");
  });
  it("rejects translated answer mappings that change scoring", () => {
    const changed = sample();
    changed.questions[0].correct = ["a"];
    expect(() => validateTranslation(content(sample()), changed)).toThrow();
  });
});
describe("forms role restrictions and lifecycle", () => {
  const context = (
    groups: string[],
    handler = FormsAdminController.prototype.list,
  ) =>
    ({
      getHandler: () => handler,
      getClass: () => FormsAdminController,
      switchToHttp: () => ({ getRequest: () => ({ identity: { groups } }) }),
    }) as unknown as ExecutionContext;
  it("denies readers and permits moderators and administrators", () => {
    const guard = new AdminGuard(new Reflector());
    expect(() => guard.canActivate(context([]))).toThrow(ForbiddenException);
    expect(guard.canActivate(context(["ISMS-MODERATOR-MANAGE"]))).toBe(true);
    expect(guard.canActivate(context(["ISMS-LOCAL-ADMINS"]))).toBe(true);
  });
  it("rejects another user's response and freezes published questions", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    const published = await service.status(f.id, f.revision, "published");
    await expect(
      service.participant(f.id, "stranger@example.test"),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.save({ ...draft(), revision: published.revision }, "admin", f.id),
    ).rejects.toThrow(ConflictException);
    const visible = await service.participant(f.id, "PERSON@example.test");
    expect(visible.content.questions[0]).not.toHaveProperty("correct");
    const response = await service.submit(f.id, "person@example.test", {
      locale: "fr",
      answers: { q1: ["b"] },
    });
    expect(response.score).toBe(1);
    await expect(
      service.submit(f.id, "person@example.test", {
        locale: "fr",
        answers: { q1: ["b"] },
      }),
    ).rejects.toThrow(ConflictException);
  });
  it("requires one language per form and rejects stale draft updates", async () => {
    const { service } = setup();
    await expect(
      service.save({ ...draft(), languages: ["fr", "en"] }, "admin"),
    ).rejects.toThrow(BadRequestException);
    const f = await service.save(draft(), "admin");
    await expect(
      service.save({ ...draft(), revision: 0 }, "admin", f.id),
    ).rejects.toThrow(ConflictException);
  });
  it("sends individually and does not resend Graph-accepted invitations", async () => {
    vi.stubEnv("PUBLIC_URL", "https://isms.example.test");
    const { service, alerts } = setup();
    const f = await service.save(draft(), "admin");
    await service.status(f.id, f.revision, "published");
    await service.send(f.id);
    await service.send(f.id);
    expect(alerts.sendPreferredTo).toHaveBeenCalledTimes(1);
    expect(alerts.sendPreferredTo.mock.calls[0]?.[0]).toEqual([
      "person@example.test",
    ]);
  });
});
