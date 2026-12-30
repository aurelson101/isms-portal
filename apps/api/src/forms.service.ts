import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { createHash, randomUUID } from "node:crypto";
import { PrismaService } from "./prisma.service";
import { AlertDeliveryService } from "./alert-delivery.service";
import { notificationHtml, portalLink } from "./notification-email";
import {
  content,
  expired,
  formSettings,
  grade,
  locale,
  object,
  participantContent,
  recipients,
  type FormLocale,
  type PortalForm,
} from "./forms-model";

const prefix = "forms.document.";
const json = (value: unknown) => value as Prisma.InputJsonValue;
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
type Delivery = {
  email: string;
  status: "sending" | "accepted" | "failed";
  at: string;
};
type Store = Prisma.TransactionClient | PrismaService;
type Campaign = { id: string; name: string; revokedAt?: string };
type Activity = {
  campaignIds?: string[];
  email: string;
  openedAt: string;
  lastOpenedAt: string;
  startedAt?: string;
  acknowledgedAt?: string;
};
type FormResponse = ReturnType<typeof grade> & {
  username: string;
  locale: FormLocale;
  submittedAt: string;
  campaignId?: string;
  receiptState?: "pending" | "sending" | "accepted" | "failed";
  receiptAttempts?: number;
  receiptNextAt?: string;
};

@Injectable()
export class FormsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertDeliveryService,
  ) {}
  async read(id: string, db: Store = this.prisma): Promise<PortalForm> {
    if (!/^[a-z0-9-]{1,120}$/u.test(id)) throw new NotFoundException();
    if (!/^[a-f0-9-]{36}$/u.test(id)) {
      const alias = await db.applicationSetting.findUnique({
        where: { key: `forms.link.${id}` },
      });
      if (alias) {
        const target = (alias.value as { id?: unknown }).id;
        if (typeof target !== "string" || !/^[a-f0-9-]{36}$/u.test(target))
          throw new NotFoundException();
        id = target;
      }
    }
    const row = /^[a-f0-9-]{36}$/u.test(id)
      ? await db.applicationSetting.findUnique({ where: { key: prefix + id } })
      : await db.applicationSetting.findFirst({
          where: {
            key: { startsWith: prefix },
            value: { path: ["slug"], equals: id },
          },
        });
    if (!row) throw new NotFoundException("Form not found");
    return row.value as unknown as PortalForm;
  }
  private async reserveSlug(db: Store, slug: string, id: string) {
    const claimed = await db.applicationSetting.findUnique({
      where: { key: `forms.link.${slug}` },
    });
    const legacy = await db.applicationSetting.findFirst({
      where: {
        key: { startsWith: prefix },
        value: { path: ["slug"], equals: slug },
      },
    });
    if (
      (claimed && (claimed.value as { id: string }).id !== id) ||
      (legacy && legacy.key !== prefix + id)
    )
      throw new ConflictException(
        "Cette adresse est déjà utilisée ou réservée. Choisissez un autre nom.",
      );
    await this.put(db, `forms.link.${slug}`, { id });
  }
  async renameLink(id: string, revision: number, raw: unknown) {
    const slug = typeof raw === "string" ? raw.trim().toLowerCase() : "";
    if (
      slug.length < 3 ||
      slug.length > 90 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(slug) ||
      /^[a-f0-9-]{36}$/u.test(slug) ||
      ["new", "admin", "moderator", "preview", "api"].includes(slug)
    )
      throw new BadRequestException(
        "Utilisez 3 à 90 caractères : lettres sans accent, chiffres et tirets.",
      );
    const original = await this.read(id);
    return this.locked(original.id, async (db) => {
      const form = await this.read(original.id, db);
      if (
        form.revision !== revision ||
        form.status === "archived" ||
        form.scheduleState === "sending"
      )
        throw new ConflictException(
          "Actualisez le formulaire ou attendez la fin de l’envoi.",
        );
      await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('forms.slug.namespace'))`;
      await this.reserveSlug(db, slug, form.id);
      if (form.slug) await this.reserveSlug(db, form.slug, form.id);
      const next = {
        ...form,
        slug,
        revision: form.revision + 1,
        updatedAt: new Date().toISOString(),
      };
      await this.put(db, prefix + form.id, next);
      return next;
    });
  }
  private async put(db: Store, key: string, value: unknown) {
    return db.applicationSetting.upsert({
      where: { key },
      create: { key, value: json(value) },
      update: { value: json(value) },
    });
  }
  private async locked<T>(
    id: string,
    fn: (db: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (db) => {
      await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${prefix + id}))`;
      return fn(db);
    });
  }
  async list() {
    const rows = await this.prisma.applicationSetting.findMany({
      where: { key: { startsWith: prefix } },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
    return rows.map((row) => {
      const f = row.value as unknown as PortalForm;
      return {
        id: f.id,
        title: f.content.title,
        status: f.status,
        languages: f.languages,
        updatedAt: f.updatedAt,
        slug: f.slug,
        questionCount: f.content.questions.length,
        recipientCount: f.recipients.length,
        scheduledAt: f.scheduledAt,
      };
    });
  }
  async save(raw: unknown, username: string, id?: string) {
    const creating = !id;
    id ??= randomUUID();
    if (!/^[a-f0-9-]{36}$/u.test(id)) throw new NotFoundException();
    const formId = id;
    const body = object(raw);
    const source = locale(body.source);
    if (
      !Array.isArray(body.languages) ||
      !body.languages.length ||
      body.languages.length > 4
    )
      throw new BadRequestException("Select languages");
    const languages = [...new Set(body.languages.map(locale))];
    if (!languages.includes(source))
      throw new BadRequestException("Include source language");
    const c = content(body.content);
    if (languages.length !== 1 || languages[0] !== source)
      throw new BadRequestException("Create a separate form for each language");
    const translations = {};
    const emails = recipients(body.recipients);
    const settings = formSettings(body.settings);
    return this.locked(formId, async (db) => {
      const existing = await db.applicationSetting.findUnique({
        where: { key: prefix + formId },
      });
      if (!creating && !existing) throw new NotFoundException("Form not found");
      const previous = existing?.value as unknown as PortalForm | undefined;
      if (
        previous &&
        (previous.status !== "draft" || previous.revision !== body.revision)
      )
        throw new ConflictException("Form changed or is already published");
      const now = new Date().toISOString();
      const form: PortalForm = {
        id: formId,
        slug:
          previous?.slug ??
          `${
            c.title
              .normalize("NFKD")
              .replace(/[\u0300-\u036f]/gu, "")
              .toLowerCase()
              .replace(/[^a-z0-9]+/gu, "-")
              .replace(/^-|-$/gu, "")
              .slice(0, 65) || "questionnaire"
          }-${formId.replace(/-/gu, "").slice(0, 12)}`,
        revision: (previous?.revision ?? 0) + 1,
        source,
        languages,
        content: c,
        translations,
        recipients: emails,
        settings,
        status: "draft",
        createdBy: previous?.createdBy ?? username,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('forms.slug.namespace'))`;
      await this.reserveSlug(db, form.slug!, formId);
      await this.put(db, prefix + formId, form);
      return form;
    });
  }
  async status(id: string, revision: number, status: "published" | "closed") {
    return this.locked(id, async (db) => {
      const f = await this.read(id, db);
      if (
        f.revision !== revision ||
        f.scheduleState === "sending" ||
        (status === "published"
          ? f.status !== "draft"
          : f.status !== "published")
      )
        throw new ConflictException("Invalid form state");
      if (status === "published" && expired(f))
        throw new ConflictException("Response deadline has passed");
      const next = {
        ...f,
        status,
        ...(status === "closed"
          ? { scheduledAt: null, scheduleState: "cancelled" as const }
          : {}),
        revision: f.revision + 1,
        updatedAt: new Date().toISOString(),
      };
      await this.put(db, prefix + id, next);
      return next;
    });
  }
  invitation(f: PortalForm) {
    const link = portalLink(`/forms/${f.slug || f.id}`);
    const deadline = f.settings?.closesAt
      ? `\n${{ fr: "Date limite", en: "Deadline", es: "Fecha límite", sk: "Termín" }[f.source]}: ${new Date(f.settings.closesAt).toLocaleString(f.source, { timeZone: "Europe/Paris", timeZoneName: "short" })}`
      : "";
    const text = `${f.content.description}${deadline}\n\n${f.content.questions.length} ${{ fr: "questions", en: "questions", es: "preguntas", sk: "otázok" }[f.source]}`;
    return {
      subject: f.content.title,
      text,
      link,
      html: notificationHtml(f.content.title, text, link, "form", f.source),
    };
  }
  async send(id: string, scheduled = false) {
    const f = await this.read(id);
    if (f.status !== "published" || expired(f))
      throw new ConflictException(
        "Publish before sending or check the response deadline",
      );
    if (
      !scheduled &&
      (f.scheduleState === "sending" ||
        (f.scheduleState === "pending" &&
          Date.parse(f.scheduledAt!) > Date.now()))
    )
      throw new ConflictException(
        "Cancel the scheduled send before sending now",
      );
    if (!f.recipients.length)
      throw new BadRequestException("Select at least one recipient");
    const invitation = this.invitation(f);
    for (const email of f.recipients) {
      const deliveryKey = `forms.delivery.${id}.${hash(email)}`;
      const claimed = await this.locked(id, async (db) => {
        const current = await this.read(id, db);
        if (current.status !== "published" || expired(current)) return false;
        const row = await db.applicationSetting.findUnique({
          where: { key: deliveryKey },
        });
        const previous = row?.value as Delivery | undefined;
        if (previous?.status === "accepted" || previous?.status === "sending")
          return false;
        await this.put(db, deliveryKey, {
          email,
          status: "sending",
          at: new Date().toISOString(),
        });
        return true;
      });
      if (!claimed) continue;
      let status: Delivery["status"] = "accepted";
      try {
        await this.alerts.sendPreferredTo(
          [email],
          f.content.title,
          invitation.text,
          invitation.link,
          "form",
          f.source,
        );
      } catch {
        status = "failed";
      }
      await this.put(this.prisma, deliveryKey, {
        email,
        status,
        at: new Date().toISOString(),
      });
    }
    return this.results(id);
  }
  async createCampaign(id: string, rawName: unknown) {
    const name = typeof rawName === "string" ? rawName.trim() : "";
    // eslint-disable-next-line no-control-regex -- control characters are what we refuse
    if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/u.test(name))
      throw new BadRequestException("Invalid campaign name");
    const form = await this.read(id);
    return this.locked(form.id, async (db) => {
      const current = await this.read(form.id, db);
      if (current.status !== "published" || expired(current))
        throw new ConflictException("Form is closed");
      const keyPrefix = `forms.campaign.${form.id}.`;
      const rows = await db.applicationSetting.findMany({
        where: { key: { startsWith: keyPrefix } },
        take: 50,
      });
      const existing = rows
        .map((row) => row.value as unknown as Campaign)
        .find(
          (campaign) =>
            !campaign.revokedAt &&
            campaign.name.toLowerCase() === name.toLowerCase(),
        );
      if (existing) return existing;
      if (rows.length >= 50)
        throw new ConflictException("Campaign limit reached");
      const campaign = { id: randomUUID(), name };
      await this.put(db, keyPrefix + campaign.id, campaign);
      return campaign;
    });
  }
  async deactivateCampaign(id: string, campaign: string, remove: boolean) {
    const form = await this.read(id);
    const key = `forms.campaign.${form.id}.${campaign}`;
    await this.locked(form.id, async (db) => {
      const row = await db.applicationSetting.findUnique({ where: { key } });
      if (!row) return;
      if (remove) {
        await db.applicationSetting.deleteMany({ where: { key } });
      } else {
        const value = row.value as unknown as Campaign;
        if (!value.revokedAt)
          await this.put(db, key, {
            ...value,
            revokedAt: new Date().toISOString(),
          });
      }
    });
    return { ok: true };
  }
  private async campaignId(db: Store, id: string, value: unknown) {
    if (value === undefined || value === null) return undefined;
    if (
      typeof value !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u.test(value)
    )
      throw new GoneException("Campaign link is no longer available");
    const row = await db.applicationSetting.findUnique({
      where: { key: `forms.campaign.${id}.${value}` },
    });
    if (!row || (row.value as unknown as Campaign).revokedAt)
      throw new GoneException("Campaign link is no longer available");
    return value;
  }
  async results(id: string) {
    const f = await this.read(id);
    id = f.id;
    const [responseRows, deliveryRows, activityRows, campaignRows] =
      await Promise.all([
        this.prisma.applicationSetting.findMany({
          where: { key: { startsWith: `forms.response.${id}.` } },
        }),
        this.prisma.applicationSetting.findMany({
          where: { key: { startsWith: `forms.delivery.${id}.` } },
          take: 200,
        }),
        this.prisma.applicationSetting.findMany({
          where: { key: { startsWith: `forms.activity.${id}.` } },
        }),
        this.prisma.applicationSetting.findMany({
          where: { key: { startsWith: `forms.campaign.${id}.` } },
        }),
      ]);
    const responses = responseRows.map(
      (r) => r.value as unknown as FormResponse,
    );
    const deliveries = deliveryRows.map((r) => r.value as unknown as Delivery);
    const activity = activityRows.map((r) => r.value as unknown as Activity);
    const scored = responses.filter((r) => r.maximum > 0);
    const invited = new Set(f.recipients);
    const invitedResponses = responses.filter((r) =>
      invited.has(r.username),
    ).length;
    const startedByUser = new Map(activity.map((a) => [a.email, a.startedAt]));
    const durations = responses.flatMap((r) => {
      const start = startedByUser.get(r.username);
      const seconds = start
        ? (Date.parse(r.submittedAt) - Date.parse(start)) / 1000
        : -1;
      return seconds >= 0 ? [seconds] : [];
    });
    return {
      responses,
      deliveries,
      activity,
      campaigns: campaignRows
        .map((row) => {
          const campaign = row.value as unknown as Campaign;
          return {
            ...campaign,
            opened: activity.filter((a) => a.campaignIds?.includes(campaign.id))
              .length,
            completed: responses.filter((r) => r.campaignId === campaign.id)
              .length,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
      stats: {
        recipients: f.recipients.length,
        sent: deliveries.filter((d) => d.status === "accepted").length,
        opened: activity.filter((a) => a.openedAt).length,
        read: activity.filter((a) => a.acknowledgedAt).length,
        started: activity.filter((a) => a.startedAt).length,
        completed: responses.length,
        completionRate: f.recipients.length
          ? Math.round((100 * invitedResponses) / f.recipients.length)
          : 0,
        averageScore: scored.length
          ? Math.round(
              scored.reduce((n, r) => n + (100 * r.score) / r.maximum, 0) /
                scored.length,
            )
          : null,
        averageSeconds: durations.length
          ? Math.round(
              durations.reduce((n, value) => n + value, 0) / durations.length,
            )
          : null,
        questions: f.content.questions.map((q) => {
          const answers = responses.flatMap((r) =>
            r.results.filter(
              (result) =>
                result.questionId === q.id &&
                (Array.isArray(result.answer)
                  ? result.answer.length > 0
                  : result.answer.trim().length > 0),
            ),
          );
          return {
            id: q.id,
            text: q.text,
            answers: answers.length,
            correct: answers.filter((a) => a.correct === true).length,
            options: q.options.map((o) => ({
              id: o.id,
              text: o.text,
              count: answers.filter(
                (a) => Array.isArray(a.answer) && a.answer.includes(o.id),
              ).length,
            })),
          };
        }),
      },
    };
  }
  async lifecycle(
    id: string,
    revision: number,
    action: "archive" | "restore" | "delete",
  ) {
    return this.locked(id, async (db) => {
      const f = await this.read(id, db);
      if (f.revision !== revision || f.scheduleState === "sending")
        throw new ConflictException(
          "Reload the form or wait for sending to finish",
        );
      if (action === "delete") {
        if (f.status !== "draft" && f.status !== "archived")
          throw new ConflictException("Archive the form before deleting it");
        await db.applicationSetting.deleteMany({
          where: {
            OR: [
              { key: prefix + id },
              ...[
                "response",
                "delivery",
                "activity",
                "draft",
                "reminder",
                "campaign",
              ].map((kind) => ({
                key: { startsWith: `forms.${kind}.${id}.` },
              })),
            ],
          },
        });
        return { deleted: true as const };
      }
      if (
        action === "restore" ? f.status !== "archived" : f.status === "archived"
      )
        throw new ConflictException("Invalid archive state");
      const next: PortalForm = {
        ...f,
        status:
          action === "archive"
            ? "archived"
            : f.archivedFrom === "draft"
              ? "draft"
              : "closed",
        archivedFrom:
          action === "archive"
            ? (f.status as "draft" | "published" | "closed")
            : f.archivedFrom,
        scheduledAt: null,
        scheduleState: "cancelled",
        revision: f.revision + 1,
        updatedAt: new Date().toISOString(),
      };
      await this.put(db, prefix + id, next);
      return next;
    });
  }
  async schedule(id: string, revision: number, at: unknown, timezone: unknown) {
    if (
      at !== null &&
      (typeof at !== "string" ||
        !Number.isFinite(Date.parse(at)) ||
        Date.parse(at) < Date.now() + 60000 ||
        Date.parse(at) > Date.now() + 366 * 86400000)
    )
      throw new BadRequestException(
        "Choose a date at least one minute in the future",
      );
    if (typeof timezone !== "string" || timezone.length > 80)
      throw new BadRequestException("Invalid timezone");
    try {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
    } catch {
      throw new BadRequestException("Invalid timezone");
    }
    return this.locked(id, async (db) => {
      const f = await this.read(id, db);
      if (
        f.status !== "published" ||
        f.revision !== revision ||
        f.scheduleState === "sending"
      )
        throw new ConflictException("Publish and reload before scheduling");
      if (
        at !== null &&
        f.settings?.closesAt &&
        Date.parse(at as string) >= Date.parse(f.settings.closesAt)
      )
        throw new BadRequestException(
          "Schedule invitations before the response deadline",
        );
      if (at !== null && !f.recipients.length)
        throw new BadRequestException("Select at least one recipient");
      const accepted = await db.applicationSetting.findMany({
        where: { key: { startsWith: `forms.delivery.${id}.` } },
        take: 200,
      });
      if (
        at !== null &&
        accepted.some(
          (r) => (r.value as unknown as Delivery).status === "accepted",
        )
      )
        throw new ConflictException("Invitations have already been sent");
      const next: PortalForm = {
        ...f,
        scheduledAt: at === null ? null : new Date(at as string).toISOString(),
        scheduleTimezone: timezone,
        scheduleState: at === null ? "cancelled" : "pending",
        revision: f.revision + 1,
        updatedAt: new Date().toISOString(),
      };
      await this.put(db, prefix + id, next);
      return next;
    });
  }
  async dispatchDue(now = Date.now()) {
    const rows = await this.prisma.applicationSetting.findMany({
      where: { key: { startsWith: prefix } },
      take: 200,
    });
    for (const row of rows) {
      const f = row.value as unknown as PortalForm;
      if (f.status === "published" && expired(f, now)) {
        await this.locked(f.id, async (db) => {
          const current = await this.read(f.id, db);
          if (current.status === "published" && expired(current, now))
            await this.put(db, prefix + f.id, {
              ...current,
              status: "closed",
              scheduledAt: null,
              scheduleState: "cancelled",
              revision: current.revision + 1,
              updatedAt: new Date(now).toISOString(),
            });
        });
        continue;
      }
      if (
        f.status !== "published" ||
        f.scheduleState !== "pending" ||
        !f.scheduledAt ||
        Date.parse(f.scheduledAt) > now
      )
        continue;
      const claimed = await this.locked(f.id, async (db) => {
        const current = await this.read(f.id, db);
        if (
          current.status !== "published" ||
          current.scheduleState !== "pending" ||
          Date.parse(current.scheduledAt!) > now
        )
          return false;
        await this.put(db, prefix + f.id, {
          ...current,
          scheduleState: "sending",
          revision: current.revision + 1,
        });
        return true;
      });
      if (!claimed) continue;
      let failed = false;
      try {
        failed = (await this.send(f.id, true)).deliveries.some(
          (d) => d.status !== "accepted",
        );
      } catch {
        failed = true;
      }
      await this.locked(f.id, async (db) => {
        const current = await this.read(f.id, db);
        await this.put(db, prefix + f.id, {
          ...current,
          scheduleState: failed ? "failed" : "completed",
          revision: current.revision + 1,
          updatedAt: new Date().toISOString(),
        });
      });
    }
  }
  async activity(
    id: string,
    username: string,
    event: unknown,
    campaign: unknown = undefined,
  ) {
    if (!["opened", "started", "read"].includes(String(event)))
      throw new BadRequestException("Invalid activity");
    const f = await this.read(id);
    this.authorize(f, username);
    return this.locked(f.id, async (db) => {
      const current = await this.read(f.id, db);
      this.authorize(current, username);
      const key = `forms.activity.${f.id}.${hash(username.trim().toLowerCase())}`;
      const row = await db.applicationSetting.findUnique({ where: { key } });
      const previous = row?.value as unknown as Activity | undefined;
      const now = new Date().toISOString();
      const activeCampaign = await this.campaignId(db, f.id, campaign);
      const campaignId = event === "opened" ? activeCampaign : undefined;
      const campaignIds = previous?.campaignIds ?? [];
      const next: Activity = {
        ...(campaignId && !campaignIds.includes(campaignId)
          ? { campaignIds: [...campaignIds, campaignId] }
          : previous?.campaignIds
            ? { campaignIds }
            : {}),
        email: username.trim().toLowerCase(),
        openedAt: previous?.openedAt ?? now,
        lastOpenedAt: now,
        ...(previous?.startedAt
          ? { startedAt: previous.startedAt }
          : event === "started"
            ? { startedAt: now }
            : {}),
        ...(previous?.acknowledgedAt
          ? { acknowledgedAt: previous.acknowledgedAt }
          : event === "read"
            ? { acknowledgedAt: now }
            : {}),
      };
      await this.put(db, key, next);
      return { recorded: true };
    });
  }
  private authorize(f: PortalForm, username: string) {
    if (
      f.status === "draft" ||
      f.status === "archived" ||
      ((f.status !== "published" || expired(f)) &&
        !f.recipients.includes(username.trim().toLowerCase()))
    )
      throw new ForbiddenException("This questionnaire is unavailable");
  }
  async responseHistory(username: string) {
    const user = username.trim().toLowerCase();
    const responsePrefix = "forms.response.";
    const suffix = "." + hash(user);
    const rows = await this.prisma.applicationSetting.findMany({
      where: { key: { startsWith: responsePrefix, endsWith: suffix } },
      select: { key: true, value: true },
    });
    const submissions = rows
      .map(({ key, value }) => ({
        id: key.slice(responsePrefix.length, -suffix.length),
        response: value as unknown as FormResponse,
      }))
      .filter(({ response }) => response.username === user);
    if (!submissions.length) return [];
    const forms = await this.prisma.applicationSetting.findMany({
      where: { key: { in: submissions.map(({ id }) => prefix + id) } },
      select: { value: true },
    });
    const byId = new Map(
      forms.map(({ value }) => {
        const form = value as unknown as PortalForm;
        return [form.id, form];
      }),
    );
    return submissions
      .flatMap(({ id, response }) => {
        const form = byId.get(id);
        if (!form) return [];
        const translated = form.translations[response.locale];
        return [
          {
            id,
            title: translated?.title ?? form.content.title,
            submittedAt: response.submittedAt,
          },
        ];
      })
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }

  async ownResponse(id: string, username: string) {
    if (!/^[a-f0-9-]{36}$/u.test(id)) throw new NotFoundException();
    const user = username.trim().toLowerCase();
    const row = await this.prisma.applicationSetting.findUnique({
      where: { key: `forms.response.${id}.${hash(user)}` },
    });
    const submission = row?.value as unknown as FormResponse | undefined;
    if (!submission || submission.username !== user)
      throw new NotFoundException();
    const form = await this.read(id);
    return {
      content: participantContent(
        form.translations[submission.locale] ?? form.content,
      ),
      submission,
    };
  }

  async participant(
    id: string,
    username: string,
    requested?: string,
    campaign?: string,
  ) {
    const f = await this.read(id);
    const user = username.trim().toLowerCase();
    this.authorize(f, user);
    id = f.id;
    await this.campaignId(this.prisma, id, campaign);
    const previous = await this.prisma.applicationSetting.findUnique({
      where: { key: `forms.response.${id}.${hash(user)}` },
    });
    const submitted = previous?.value as { locale: FormLocale } | undefined;
    const selected =
      submitted?.locale ??
      (f.languages.includes(requested as FormLocale)
        ? (requested as FormLocale)
        : f.source);
    const c = selected === f.source ? f.content : f.translations[selected]!;
    return {
      id,
      status: f.status === "published" && expired(f) ? "closed" : f.status,
      closesAt: f.settings?.closesAt ?? null,
      saveProgress: f.settings?.saveProgress === true,
      draftAnswers: f.settings?.saveProgress
        ? ((
            await this.prisma.applicationSetting.findUnique({
              where: {
                key: `forms.draft.${id}.${hash(username.trim().toLowerCase())}`,
              },
            })
          )?.value as { locale?: string; answers?: unknown } | null)
        : null,
      languages: f.languages,
      locale: selected,
      content: participantContent(c),
      submission: previous?.value ?? null,
    };
  }
  async submit(id: string, username: string, raw: unknown) {
    id = (await this.read(id)).id;
    const body = object(raw);
    const submission = await this.locked(id, async (db) => {
      const f = await this.read(id, db);
      this.authorize(f, username);
      if (f.status !== "published" || expired(f))
        throw new ConflictException("Form is closed");
      const selected = locale(body.locale);
      if (!f.languages.includes(selected))
        throw new BadRequestException("Language unavailable");
      const key = `forms.response.${id}.${hash(username.trim().toLowerCase())}`;
      if (await db.applicationSetting.findUnique({ where: { key } }))
        throw new ConflictException("Response already submitted");
      const c = selected === f.source ? f.content : f.translations[selected]!;
      const campaignId = await this.campaignId(db, id, body.campaign);
      const submission = {
        ...(campaignId ? { campaignId } : {}),
        username: username.trim().toLowerCase(),
        locale: selected,
        submittedAt: new Date().toISOString(),
        receiptState: "pending" as const,
        receiptAttempts: 0,
        ...grade(c, body.answers),
      };
      await this.put(db, key, submission);
      await db.applicationSetting.deleteMany({
        where: {
          OR: [
            { key: `forms.draft.${id}.${hash(username.trim().toLowerCase())}` },
          ],
        },
      });
      return submission;
    });
    const receiptState = await this.sendReceipt(id, username).catch(
      () => "pending" as const,
    );
    return { ...submission, receiptState };
  }
  async sendReceipt(id: string, username: string) {
    const key = `forms.response.${id}.${hash(username.trim().toLowerCase())}`;
    const claimed = await this.locked(id, async (db) => {
      const row = await db.applicationSetting.findUnique({ where: { key } });
      const response = row?.value as unknown as FormResponse | undefined;
      if (
        !response ||
        !["pending", "failed"].includes(response.receiptState ?? "") ||
        (response.receiptAttempts ?? 0) >= 3 ||
        (response.receiptNextAt &&
          Date.parse(response.receiptNextAt) > Date.now())
      )
        return null;
      const next = {
        ...response,
        receiptState: "sending",
        receiptAttempts: (response.receiptAttempts ?? 0) + 1,
      };
      await this.put(db, key, next);
      return { response: next as FormResponse, form: await this.read(id, db) };
    });
    if (!claimed) return "pending" as const;
    const { response, form } = claimed;
    const copy = {
      fr: {
        subject: "Résultats du questionnaire",
        answer: "Votre réponse",
        correct: "Réponse attendue",
        score: "Score",
        feedback: "Explication",
      },
      en: {
        subject: "Questionnaire results",
        answer: "Your answer",
        correct: "Expected answer",
        score: "Score",
        feedback: "Explanation",
      },
      es: {
        subject: "Resultados del cuestionario",
        answer: "Su respuesta",
        correct: "Respuesta esperada",
        score: "Puntuación",
        feedback: "Explicación",
      },
      sk: {
        subject: "Výsledky dotazníka",
        answer: "Vaša odpoveď",
        correct: "Správna odpoveď",
        score: "Skóre",
        feedback: "Vysvetlenie",
      },
    }[form.source];
    const text = [
      `${form.content.title}${response.maximum ? `\n${copy.score} : ${response.score} / ${response.maximum}` : ""}`,
      ...response.results.map((result, index) => {
        const q = form.content.questions.find(
          (item) => item.id === result.questionId,
        )!;
        const answer = Array.isArray(result.answer)
          ? q.options
              .filter((o) => result.answer.includes(o.id))
              .map((o) => o.text)
              .join(" ; ")
          : result.answer;
        return `${index + 1}. ${q.text}\n${copy.answer} : ${answer || "—"}${
          result.correct !== null
            ? `\n${copy.correct} : ${q.options
                .filter((o) => result.correctAnswers.includes(o.id))
                .map((o) => o.text)
                .join(" ; ")}`
            : ""
        }${result.feedback ? `\n${copy.feedback} : ${result.feedback}` : ""}`;
      }),
    ].join("\n\n");
    let state: "accepted" | "failed" = "accepted";
    try {
      await this.alerts.sendPreferredTo(
        [response.username],
        `${copy.subject} — ${form.content.title}`,
        text,
        this.invitation(form).link,
        "form-result",
        form.source,
        {
          title: form.content.title,
          score: response.score,
          maximum: response.maximum,
          answers: response.results.map((result) => {
            const question = form.content.questions.find(
              (item) => item.id === result.questionId,
            )!;
            return {
              question: question.text,
              answer: Array.isArray(result.answer)
                ? question.options
                    .filter((o) => result.answer.includes(o.id))
                    .map((o) => o.text)
                    .join(" ; ")
                : result.answer,
              expected: question.options
                .filter((o) => result.correctAnswers.includes(o.id))
                .map((o) => o.text)
                .join(" ; "),
              feedback: result.feedback,
              correct: result.correct,
            };
          }),
        },
      );
    } catch {
      state = "failed";
    }
    await this.locked(id, async (db) => {
      const row = await db.applicationSetting.findUnique({ where: { key } });
      if (row)
        await this.put(db, key, {
          ...(row.value as unknown as FormResponse),
          receiptState: state,
          receiptNextAt: new Date(Date.now() + 300000).toISOString(),
        });
    });
    return state;
  }
  async dispatchReceipts() {
    const rows = await this.prisma.applicationSetting.findMany({
      where: {
        key: { startsWith: "forms.response." },
        AND: [{ value: { path: ["receiptAttempts"], lt: 3 } }],
        OR: [
          { value: { path: ["receiptState"], equals: "pending" } },
          {
            AND: [
              { value: { path: ["receiptState"], equals: "failed" } },
              { updatedAt: { lte: new Date(Date.now() - 300000) } },
            ],
          },
        ],
      },
      orderBy: { updatedAt: "asc" },
      take: 50,
    });
    for (const row of rows) {
      const response = row.value as unknown as FormResponse;
      if (!["pending", "failed"].includes(response.receiptState ?? ""))
        continue;
      const id = row.key.slice("forms.response.".length).split(".")[0];
      await this.sendReceipt(id, response.username).catch(() => undefined);
    }
  }
  async saveDraft(id: string, username: string, raw: unknown) {
    const original = await this.read(id);
    const body = object(raw);
    return this.locked(original.id, async (db) => {
      const f = await this.read(original.id, db);
      this.authorize(f, username);
      await this.campaignId(db, f.id, body.campaign);
      if (!f.settings?.saveProgress || f.status !== "published" || expired(f))
        throw new ConflictException("Progress saving unavailable");
      if (locale(body.locale) !== f.source)
        throw new BadRequestException("Language unavailable");
      const user = username.trim().toLowerCase();
      if (
        await db.applicationSetting.findUnique({
          where: { key: `forms.response.${f.id}.${hash(user)}` },
        })
      )
        throw new ConflictException("Response already submitted");
      const partial = {
        ...f.content,
        questions: f.content.questions.map((q) => ({ ...q, required: false })),
      };
      const answers = Object.fromEntries(
        grade(partial, body.answers).results.map((item) => [
          item.questionId,
          item.answer,
        ]),
      );
      await this.put(db, `forms.draft.${f.id}.${hash(user)}`, {
        locale: f.source,
        answers,
      });
      return { saved: true };
    });
  }
  async reminderPreview(id: string) {
    const f = await this.read(id);
    if (!f.settings?.reminders || f.status !== "published" || expired(f))
      throw new ConflictException("Reminders unavailable");
    const data = await this.results(id);
    const history = await this.prisma.applicationSetting.findMany({
      where: { key: { startsWith: `forms.reminder.${id}.` } },
      take: 200,
    });
    const recent = new Set(
      history
        .filter(
          (row) =>
            Date.parse((row.value as { at: string }).at) >
            Date.now() - 86400000,
        )
        .map((row) => (row.value as { email: string }).email),
    );
    return {
      recipients: f.recipients.filter(
        (email) =>
          !data.responses.some((r) => r.username === email) &&
          data.deliveries.some(
            (d) => d.email === email && d.status === "accepted",
          ) &&
          !recent.has(email),
      ),
      cooldownHours: 24,
    };
  }
  async remind(id: string, requested: unknown) {
    const selected = recipients(requested);
    const preview = await this.reminderPreview(id);
    const f = await this.read(id);
    const invitation = this.invitation(f);
    let sent = 0,
      failed = 0;
    for (const email of preview.recipients.filter((email) =>
      selected.includes(email),
    )) {
      const key = `forms.reminder.${id}.${hash(email)}`;
      const claimed = await this.locked(id, async (db) => {
        const current = await this.read(id, db);
        if (
          !current.settings?.reminders ||
          current.status !== "published" ||
          expired(current)
        )
          return false;
        if (
          await db.applicationSetting.findUnique({
            where: { key: `forms.response.${id}.${hash(email)}` },
          })
        )
          return false;
        const previous = await db.applicationSetting.findUnique({
          where: { key },
        });
        if (
          previous &&
          Date.parse((previous.value as { at: string }).at) >
            Date.now() - 86400000
        )
          return false;
        await this.put(db, key, {
          email,
          status: "sending",
          at: new Date().toISOString(),
        });
        return true;
      });
      if (!claimed) continue;
      let status = "accepted";
      try {
        await this.alerts.sendPreferredTo(
          [email],
          `${{ fr: "Rappel", en: "Reminder", es: "Recordatorio", sk: "Pripomenutie" }[f.source]} — ${f.content.title}`,
          invitation.text,
          invitation.link,
          "form",
          f.source,
        );
        sent++;
      } catch {
        status = "failed";
        failed++;
      }
      await this.put(this.prisma, key, {
        email,
        status,
        at: new Date().toISOString(),
      });
    }
    return { sent, failed };
  }
  async comparison(id: string) {
    const current = await this.read(id);
    const campaign = current.settings?.campaign;
    if (!campaign) return [];
    const rows = await this.prisma.applicationSetting.findMany({
      where: {
        key: { startsWith: prefix },
        value: { path: ["settings", "campaign"], equals: campaign },
      },
      take: 20,
      orderBy: { updatedAt: "desc" },
    });
    return Promise.all(
      rows
        .filter(
          (row) =>
            (row.value as unknown as PortalForm).settings?.campaign ===
            campaign,
        )
        .map(async (row) => {
          const form = row.value as unknown as PortalForm;
          const result = await this.results(form.id);
          return { id: form.id, title: form.content.title, ...result.stats };
        }),
    );
  }
}
