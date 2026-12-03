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
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { key: { startsWith: string }; value?: { equals: string } };
        }) =>
          [...rows.values()].find(
            (row) =>
              row.key.startsWith(where.key.startsWith) &&
              (!where.value ||
                (row.value as { slug?: string }).slug === where.value.equals),
          ) ?? null,
      ),
      deleteMany: vi.fn(
        async ({
          where,
        }: {
          where: {
            key?: string;
            OR?: { key: string | { startsWith: string } }[];
          };
        }) => {
          let count = 0;
          for (const [key] of rows)
            if (
              key === where.key ||
              where.OR?.some((clause) =>
                typeof clause.key === "string"
                  ? key === clause.key
                  : key.startsWith(clause.key.startsWith),
              )
            ) {
              rows.delete(key);
              count++;
            }
          return { count };
        },
      ),
      findUnique: vi.fn(
        async ({ where }: { where: { key: string } }) =>
          rows.get(where.key) ?? null,
      ),
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: {
            key: { startsWith?: string; endsWith?: string; in?: string[] };
          };
        }) =>
          [...rows.values()].filter(
            ({ key }) =>
              (!where.key.startsWith || key.startsWith(where.key.startsWith)) &&
              (!where.key.endsWith || key.endsWith(where.key.endsWith)) &&
              (!where.key.in || where.key.in.includes(key)),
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
  vi.restoreAllMocks();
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
  it("accepts answers from link holders and freezes published questions", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    const published = await service.status(f.id, f.revision, "published");
    await expect(
      service.participant(published.slug ?? f.id, "stranger@example.test"),
    ).resolves.toMatchObject({
      submission: null,
      draftAnswers: null,
      saveProgress: false,
    });
    const guest = await service.participant(f.id, "stranger@example.test");
    expect(guest.content.questions[0]).not.toHaveProperty("correct");
    await expect(
      service.submit(f.id, "stranger@example.test", {
        locale: "fr",
        answers: { q1: ["b"] },
      }),
    ).resolves.toMatchObject({ score: 1 });
    expect((await service.results(f.id)).stats).toMatchObject({
      completed: 1,
      completionRate: 0,
    });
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
    expect((await service.results(f.id)).stats).toMatchObject({
      completed: 2,
      completionRate: 100,
    });
    await expect(
      service.submit(f.id, "person@example.test", {
        locale: "fr",
        answers: { q1: ["b"] },
      }),
    ).rejects.toThrow(ConflictException);
  });
  it("publishes without recipients for link sharing and blocks empty email delivery", async () => {
    const { service, alerts } = setup();
    const f = await service.save({ ...draft(), recipients: [] }, "admin");
    const published = await service.status(f.id, f.revision, "published");
    await expect(
      service.participant(f.slug!, "reader@example.test"),
    ).resolves.toMatchObject({ status: "published" });
    await expect(service.send(f.id)).rejects.toThrow(BadRequestException);
    await expect(
      service.schedule(
        f.id,
        published.revision,
        new Date(Date.now() + 120000).toISOString(),
        "UTC",
      ),
    ).rejects.toThrow(BadRequestException);
    expect(alerts.sendPreferredTo).not.toHaveBeenCalled();
    await expect(
      service.submit(f.slug!, "reader@example.test", {
        locale: "fr",
        answers: { q1: ["b"] },
      }),
    ).resolves.toMatchObject({ score: 1 });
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

describe("form management, tracking and schedules", () => {
  it("records openings and explicit reading without inventing a read event", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    await service.status(f.id, f.revision, "published");
    await service.activity(f.id, "person@example.test", "opened");
    expect((await service.results(f.id)).stats).toMatchObject({
      opened: 1,
      read: 0,
      completed: 0,
    });
    await service.activity(f.id, "person@example.test", "read");
    await service.activity(f.id, "person@example.test", "opened");
    expect((await service.results(f.id)).stats).toMatchObject({
      opened: 1,
      read: 1,
    });
    await expect(
      service.activity(f.id, "outsider@example.test", "read"),
    ).resolves.toEqual({ recorded: true });
  });
  it("counts campaign visitors once and attributes one response without changing overall totals", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    await service.status(f.id, f.revision, "published");
    const first = await service.createCampaign(f.id, "Newsletter");
    const second = await service.createCampaign(f.id, "Training");
    expect(await service.createCampaign(f.id, "newsletter")).toEqual(first);
    const account = "outsider@example.test";
    await service.activity(f.id, account, "opened", first.id);
    await service.activity(f.id, account, "opened", first.id);
    await service.activity(f.id, account, "opened", second.id);
    await expect(
      service.activity(f.id, "person@example.test", "opened", "unknown"),
    ).rejects.toMatchObject({ status: 410 });
    await service.activity(f.id, "person@example.test", "opened");
    await service.submit(f.id, account, {
      locale: f.source,
      answers: { q1: ["b"] },
      campaign: second.id,
    });
    const results = await service.results(f.id);
    expect(results.stats).toMatchObject({ opened: 2, completed: 1 });
    expect(results.campaigns).toEqual([
      { ...first, opened: 1, completed: 0 },
      { ...second, opened: 1, completed: 1 },
    ]);
  });
  it("invalidates a revoked or deleted campaign URL while preserving questionnaire results", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    await service.status(f.id, f.revision, "published");
    const c = await service.createCampaign(f.id, "Newsletter");
    const user = "reader@example.test";
    await expect(
      service.participant(f.id, user, f.source, c.id),
    ).resolves.toMatchObject({ id: f.id });
    await service.activity(f.id, user, "opened", c.id);
    await service.deactivateCampaign(f.id, c.id, false);
    await expect(
      service.participant(f.id, user, f.source, c.id),
    ).rejects.toMatchObject({ status: 410 });
    await expect(
      service.activity(f.id, user, "read", c.id),
    ).rejects.toMatchObject({ status: 410 });
    const submission = { locale: f.source, answers: { q1: ["b"] } };
    await expect(
      service.submit(f.id, user, { ...submission, campaign: c.id }),
    ).rejects.toMatchObject({ status: 410 });
    expect((await service.results(f.id)).campaigns).toMatchObject([
      { ...c, opened: 1, revokedAt: expect.any(String) },
    ]);
    await service.deactivateCampaign(f.id, c.id, true);
    await expect(
      service.participant(f.id, user, f.source, c.id),
    ).rejects.toMatchObject({ status: 410 });
    await service.submit(f.id, user, submission);
    const results = await service.results(f.id);
    expect(results.campaigns).toEqual([]);
    expect(results.stats).toMatchObject({ opened: 1, completed: 1 });
  });
  it("archives retain responses, restore closed and delete only their own data", async () => {
    const { service, rows } = setup();
    const f = await service.save(draft(), "admin");
    const other = await service.save(draft(), "admin");
    const published = await service.status(f.id, f.revision, "published");
    await service.submit(f.id, "person@example.test", {
      locale: "fr",
      answers: { q1: ["b"] },
    });
    await expect(
      service.lifecycle(f.id, published.revision, "delete"),
    ).rejects.toThrow(ConflictException);
    const archived = await service.lifecycle(
      f.id,
      published.revision,
      "archive",
    );
    expect((await service.results(f.id)).responses).toHaveLength(1);
    await expect(
      service.participant(f.id, "person@example.test"),
    ).rejects.toThrow(ForbiddenException);
    const history = await service.responseHistory("PERSON@example.test");
    expect(history).toEqual([
      expect.objectContaining({ id: f.id, title: f.content.title }),
    ]);
    expect(await service.responseHistory("stranger@example.test")).toEqual([]);
    await expect(
      service.ownResponse(f.id, "stranger@example.test"),
    ).rejects.toThrow();
    await expect(
      service.ownResponse(f.id, "person@example.test"),
    ).resolves.toMatchObject({
      submission: {
        username: "person@example.test",
        results: [expect.objectContaining({ answer: ["b"] })],
      },
    });
    if (!("revision" in archived)) throw Error("Missing form");
    await service.lifecycle(f.id, archived.revision, "delete");
    expect([...rows.keys()].some((key) => key.includes(f.id))).toBe(false);
    expect((await service.read(other.id)).id).toBe(other.id);
  });
  it("restores archived published forms as closed without restarting invitations", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    const published = await service.status(f.id, f.revision, "published");
    const archived = await service.lifecycle(
      f.id,
      published.revision,
      "archive",
    );
    if (!("revision" in archived)) throw Error("Missing form");
    expect(
      await service.lifecycle(f.id, archived.revision, "restore"),
    ).toMatchObject({ status: "closed", scheduleState: "cancelled" });
  });
  it("dispatches at the scheduled time only once and honours cancellations", async () => {
    vi.stubEnv("PUBLIC_URL", "https://isms.example.test");
    const { service, alerts } = setup();
    const f = await service.save(draft(), "admin");
    const published = await service.status(f.id, f.revision, "published");
    const due = Date.now() + 120000;
    await service.schedule(
      f.id,
      published.revision,
      new Date(due).toISOString(),
      "Europe/Paris",
    );
    await service.dispatchDue(due - 1);
    expect(alerts.sendPreferredTo).not.toHaveBeenCalled();
    await service.dispatchDue(due);
    await service.dispatchDue(due + 1);
    expect(alerts.sendPreferredTo).toHaveBeenCalledTimes(1);
    expect(await service.read(f.id)).toMatchObject({
      scheduleState: "completed",
    });
    const second = await service.save(draft(), "admin");
    const p2 = await service.status(second.id, second.revision, "published");
    const scheduled = await service.schedule(
      second.id,
      p2.revision,
      new Date(due).toISOString(),
      "Europe/Paris",
    );
    await service.schedule(second.id, scheduled.revision, null, "Europe/Paris");
    await service.dispatchDue(due + 1);
    expect(alerts.sendPreferredTo).toHaveBeenCalledTimes(1);
  });
  it("uses readable links and blocks duplicate submissions through URL aliases", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    await service.status(f.id, f.revision, "published");
    expect(f.slug).toMatch(/^security-quiz-[a-f0-9]{12}$/);
    expect((await service.participant(f.slug!, "person@example.test")).id).toBe(
      f.id,
    );
    await service.submit(f.slug!, "person@example.test", {
      locale: "fr",
      answers: { q1: ["b"] },
    });
    await expect(
      service.submit(f.id, "person@example.test", {
        locale: "fr",
        answers: { q1: ["b"] },
      }),
    ).rejects.toThrow(ConflictException);
    expect((await service.results(f.id)).stats).toMatchObject({
      completed: 1,
      averageScore: 100,
    });
  });
  it("builds a localized escaped email with a clickable ordinary URL", async () => {
    vi.stubEnv("PUBLIC_URL", "https://isms.example.test");
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    f.content.description = '<script>alert("unsafe")</script>';
    const email = service.invitation(f);
    expect(email.html).toContain('lang="fr"');
    expect(email.html).toContain("Répondre au questionnaire");
    expect(email.html).not.toContain("<script>");
    expect(email.link).toContain("/forms/security-quiz-");
  });
});

describe("localized response receipts", () => {
  it("emails the submitter their score, answers and feedback in the form language", async () => {
    vi.stubEnv("PUBLIC_URL", "https://isms.example.test");
    const { service, alerts } = setup();
    const f = await service.save(draft(), "admin");
    await service.status(f.id, f.revision, "published");
    const response = await service.submit(f.id, "person@example.test", {
      locale: "fr",
      answers: { q1: ["a"] },
    });
    expect(response).toMatchObject({ score: 0, receiptState: "accepted" });
    expect(alerts.sendPreferredTo).toHaveBeenCalledWith(
      ["person@example.test"],
      expect.stringContaining("Résultats du questionnaire"),
      expect.stringContaining("Votre réponse : Public"),
      expect.stringContaining("/forms/security-quiz-"),
      "form-result",
      "fr",
      expect.objectContaining({
        title: "Security quiz",
        score: 0,
        maximum: 1,
        answers: [
          expect.objectContaining({
            answer: "Public",
            expected: "Internal",
            correct: false,
          }),
        ],
      }),
    );
  });
  it("keeps the submitted response on email failure and retries without another submission", async () => {
    vi.stubEnv("PUBLIC_URL", "https://isms.example.test");
    const { service, alerts, rows } = setup();
    const f = await service.save(draft(), "admin");
    await service.status(f.id, f.revision, "published");
    alerts.sendPreferredTo.mockRejectedValueOnce(new Error("Mail unavailable"));
    expect(
      await service.submit(f.id, "person@example.test", {
        locale: "fr",
        answers: { q1: ["b"] },
      }),
    ).toMatchObject({ score: 1, receiptState: "failed" });
    await expect(
      service.submit(f.id, "person@example.test", {
        locale: "fr",
        answers: { q1: ["b"] },
      }),
    ).rejects.toThrow(ConflictException);
    for (const [key, row] of rows)
      if (key.startsWith(`forms.response.${f.id}.`))
        row.value = {
          ...(row.value as Record<string, unknown>),
          receiptNextAt: new Date(0).toISOString(),
        };
    await service.dispatchReceipts();
    expect(alerts.sendPreferredTo).toHaveBeenCalledTimes(2);
    expect((await service.results(f.id)).responses[0].receiptState).toBe(
      "accepted",
    );
  });
});

describe("optional form features", () => {
  it("grades only visible branches and rejects forward or forged conditions", () => {
    const source = sample();
    const conditional = {
      ...source.questions[0],
      id: "q2",
      condition: { questionId: "q1", optionId: "a" },
    };
    const c = content({
      ...source,
      questions: [...source.questions, conditional],
    });
    expect(grade(c, { q1: ["b"], q2: ["b"] })).toMatchObject({
      maximum: 1,
      results: [{ questionId: "q1" }],
    });
    expect(() => grade(c, { q1: ["a"] })).toThrow(BadRequestException);
    expect(grade(c, { q1: ["a"], q2: ["b"] }).maximum).toBe(2);
    expect(() =>
      content({ ...source, questions: [conditional, ...source.questions] }),
    ).toThrow(BadRequestException);
    expect(() =>
      content({
        ...source,
        questions: [
          source.questions[0],
          {
            ...conditional,
            condition: { questionId: "q1", optionId: "forged" },
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });
  it("validates date, dropdown and rating fields on the server", () => {
    const base = sample();
    const date = {
      ...base.questions[0],
      type: "date",
      points: 0,
      options: [],
      correct: [],
    };
    const dates = content({ ...base, questions: [date] });
    expect(grade(dates, { q1: "2027-02-28" }).results[0].answer).toBe(
      "2027-02-28",
    );
    expect(() => grade(dates, { q1: "2027-02-30" })).toThrow();
    const dropdown = content({
      ...base,
      questions: [{ ...base.questions[0], type: "dropdown" }],
    });
    expect(() => grade(dropdown, { q1: ["a", "b"] })).toThrow();
    const rating = content({
      ...base,
      questions: [
        {
          ...date,
          type: "rating",
          options: [1, 2, 3, 4, 5].map((n) => ({ id: `r${n}`, text: `${n}` })),
        },
      ],
    });
    expect(grade(rating, { q1: ["r5"] })).toMatchObject({
      score: 0,
      maximum: 0,
    });
    expect(() => grade(rating, { q1: ["r1", "r5"] })).toThrow();
  });
  it("enforces deadlines immediately and closes expired forms in the worker", async () => {
    const { service, alerts } = setup();
    const deadline = Date.now() + 3600000;
    const f = await service.save(
      { ...draft(), settings: { closesAt: new Date(deadline).toISOString() } },
      "admin",
    );
    const published = await service.status(f.id, f.revision, "published");
    await expect(
      service.schedule(
        f.id,
        published.revision,
        new Date(deadline + 60000).toISOString(),
        "Europe/Paris",
      ),
    ).rejects.toThrow(BadRequestException);
    vi.spyOn(Date, "now").mockReturnValue(deadline + 1);
    await expect(
      service.submit(f.id, "person@example.test", {
        locale: "fr",
        answers: { q1: ["b"] },
      }),
    ).rejects.toThrow(ConflictException);
    await expect(service.send(f.id)).rejects.toThrow(ConflictException);
    await service.dispatchDue(deadline + 1);
    expect((await service.read(f.id)).status).toBe("closed");
    expect(alerts.sendPreferredTo).not.toHaveBeenCalled();
  });
  it("saves incomplete progress privately and removes it after submission", async () => {
    const { service } = setup();
    const f = await service.save(
      { ...draft(), settings: { saveProgress: true } },
      "admin",
    );
    await service.status(f.id, f.revision, "published");
    await service.saveDraft(f.slug!, "person@example.test", {
      locale: "fr",
      answers: {},
    });
    await expect(
      service.saveDraft(f.id, "outsider@example.test", {
        locale: "fr",
        answers: { q1: ["a"] },
      }),
    ).resolves.toEqual({ saved: true });
    await service.saveDraft(f.id, "person@example.test", {
      locale: "fr",
      answers: { q1: ["b"] },
    });
    expect(
      (await service.participant(f.id, "person@example.test")).draftAnswers,
    ).toMatchObject({ answers: { q1: ["b"] } });
    expect(
      (await service.participant(f.id, "outsider@example.test")).draftAnswers,
    ).toMatchObject({ answers: { q1: ["a"] } });
    await service.submit(f.id, "person@example.test", {
      locale: "fr",
      answers: { q1: ["b"] },
    });
    expect(
      (await service.participant(f.id, "person@example.test")).draftAnswers,
    ).toBeFalsy();
  });
  it("previews and sends reminders only to non-respondents and enforces a 24h cooldown", async () => {
    vi.stubEnv("PUBLIC_URL", "https://portal.example.test");
    const { service, alerts } = setup();
    const f = await service.save(
      {
        ...draft(),
        recipients: ["person@example.test", "other@example.test"],
        settings: { reminders: true },
      },
      "admin",
    );
    await service.status(f.id, f.revision, "published");
    expect((await service.reminderPreview(f.id)).recipients).toEqual([]);
    await service.send(f.id);
    await service.submit(f.id, "person@example.test", {
      locale: "fr",
      answers: { q1: ["b"] },
    });
    expect((await service.reminderPreview(f.id)).recipients).toEqual([
      "other@example.test",
    ]);
    expect(
      await service.remind(f.id, [
        "person@example.test",
        "other@example.test",
        "outsider@example.test",
      ]),
    ).toEqual({ sent: 1, failed: 0 });
    expect(await service.remind(f.id, ["other@example.test"])).toEqual({
      sent: 0,
      failed: 0,
    });
    expect(alerts.sendPreferredTo).toHaveBeenCalledTimes(4);
  });
  it("compares only forms with the selected campaign name", async () => {
    const { service } = setup();
    const first = await service.save(
      { ...draft(), settings: { campaign: "Awareness" } },
      "admin",
    );
    const second = await service.save(
      { ...draft(), settings: { campaign: "Awareness" } },
      "admin",
    );
    await service.save(
      { ...draft(), settings: { campaign: "Other" } },
      "admin",
    );
    expect((await service.comparison(first.id)).map((item) => item.id)).toEqual(
      [first.id, second.id],
    );
  });
  it("renames published links while preserving invitations and participation", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    const published = await service.status(f.id, f.revision, "published");
    const updated = await service.renameLink(
      f.id,
      published.revision,
      "classification-protection-en",
    );
    expect(updated.slug).toBe("classification-protection-en");
    expect((await service.read(f.slug!)).id).toBe(f.id);
    expect((await service.read(updated.slug!)).id).toBe(f.id);
    expect((await service.participant(f.slug!, "person@example.test")).id).toBe(
      f.id,
    );
    await expect(
      service.participant(updated.slug!, "outsider@example.test"),
    ).resolves.toMatchObject({ submission: null });
    await service.status(f.id, updated.revision, "closed");
    await expect(
      service.participant(updated.slug!, "outsider@example.test"),
    ).rejects.toThrow(ForbiddenException);
  });
  it("prevents duplicate names, old-alias reuse and stale link changes", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    const first = await service.renameLink(f.id, f.revision, "awareness-en");
    const second = await service.renameLink(
      f.id,
      first.revision,
      "awareness-2027-en",
    );
    const other = await service.save(draft(), "admin");
    await expect(
      service.renameLink(other.id, other.revision, second.slug),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.renameLink(other.id, other.revision, first.slug),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.renameLink(f.id, f.revision, "stale-update"),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.renameLink(other.id, other.revision, f.slug),
    ).rejects.toThrow(ConflictException);
    expect((await service.read(first.slug!)).id).toBe(f.id);
  });
  it("rejects unsafe link paths and keeps deleted links reserved", async () => {
    const { service } = setup();
    const f = await service.save(draft(), "admin");
    for (const slug of [
      "../admin",
      "https://example.test/quiz",
      "a",
      "a--b",
      "admin",
      f.id,
      "évaluation",
    ])
      await expect(service.renameLink(f.id, f.revision, slug)).rejects.toThrow(
        BadRequestException,
      );
    const renamed = await service.renameLink(f.id, f.revision, "reserved-quiz");
    await service.lifecycle(f.id, renamed.revision, "delete");
    await expect(service.read("reserved-quiz")).rejects.toThrow();
    const other = await service.save(draft(), "admin");
    await expect(
      service.renameLink(other.id, other.revision, "reserved-quiz"),
    ).rejects.toThrow(ConflictException);
  });
});
