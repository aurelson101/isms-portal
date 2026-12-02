import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { createHash, randomUUID } from "node:crypto";
import { PrismaService } from "./prisma.service";
import { AlertDeliveryService } from "./alert-delivery.service";
import { portalLink } from "./notification-email";
import {
  content,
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

@Injectable()
export class FormsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertDeliveryService,
  ) {}
  async read(id: string, db: Store = this.prisma): Promise<PortalForm> {
    if (!/^[a-f0-9-]{36}$/u.test(id)) throw new NotFoundException();
    const row = await db.applicationSetting.findUnique({
      where: { key: prefix + id },
    });
    if (!row) throw new NotFoundException("Form not found");
    return row.value as unknown as PortalForm;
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
        revision: (previous?.revision ?? 0) + 1,
        source,
        languages,
        content: c,
        translations,
        recipients: emails,
        status: "draft",
        createdBy: previous?.createdBy ?? username,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      await this.put(db, prefix + formId, form);
      return form;
    });
  }
  async status(id: string, revision: number, status: "published" | "closed") {
    return this.locked(id, async (db) => {
      const f = await this.read(id, db);
      if (
        f.revision !== revision ||
        (status === "published"
          ? f.status !== "draft"
          : f.status !== "published")
      )
        throw new ConflictException("Invalid form state");
      if (status === "published" && !f.recipients.length)
        throw new BadRequestException("Select at least one recipient");
      const next = {
        ...f,
        status,
        revision: f.revision + 1,
        updatedAt: new Date().toISOString(),
      };
      await this.put(db, prefix + id, next);
      return next;
    });
  }
  async send(id: string) {
    const f = await this.read(id);
    if (f.status !== "published")
      throw new ConflictException("Publish before sending");
    for (const email of f.recipients) {
      const deliveryKey = `forms.delivery.${id}.${hash(email)}`;
      const claimed = await this.locked(id, async (db) => {
        if ((await this.read(id, db)).status !== "published") return false;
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
        const link = portalLink(`/forms/${id}`);
        await this.alerts.sendPreferredTo(
          [email],
          f.content.title,
          `${f.content.title}\n\n${f.content.description}\n\n${f.languages.join(" / ").toUpperCase()}\n${link}`,
          link,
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
  async results(id: string) {
    await this.read(id);
    const [responses, deliveries] = await Promise.all([
      this.prisma.applicationSetting.findMany({
        where: { key: { startsWith: `forms.response.${id}.` } },
        take: 200,
      }),
      this.prisma.applicationSetting.findMany({
        where: { key: { startsWith: `forms.delivery.${id}.` } },
        take: 200,
      }),
    ]);
    return {
      responses: responses.map((r) => r.value),
      deliveries: deliveries.map((r) => r.value),
    };
  }
  private authorize(f: PortalForm, username: string) {
    if (
      f.status === "draft" ||
      !f.recipients.includes(username.trim().toLowerCase())
    )
      throw new ForbiddenException("This form is reserved for its recipients");
  }
  async participant(id: string, username: string, requested?: string) {
    const f = await this.read(id);
    this.authorize(f, username);
    const previous = await this.prisma.applicationSetting.findUnique({
      where: {
        key: `forms.response.${id}.${hash(username.trim().toLowerCase())}`,
      },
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
      status: f.status,
      languages: f.languages,
      locale: selected,
      content: participantContent(c),
      submission: previous?.value ?? null,
    };
  }
  async submit(id: string, username: string, raw: unknown) {
    const body = object(raw);
    return this.locked(id, async (db) => {
      const f = await this.read(id, db);
      this.authorize(f, username);
      if (f.status !== "published")
        throw new ConflictException("Form is closed");
      const selected = locale(body.locale);
      if (!f.languages.includes(selected))
        throw new BadRequestException("Language unavailable");
      const key = `forms.response.${id}.${hash(username.trim().toLowerCase())}`;
      if (await db.applicationSetting.findUnique({ where: { key } }))
        throw new ConflictException("Response already submitted");
      const c = selected === f.source ? f.content : f.translations[selected]!;
      const submission = {
        username: username.trim().toLowerCase(),
        locale: selected,
        submittedAt: new Date().toISOString(),
        ...grade(c, body.answers),
      };
      await this.put(db, key, submission);
      return submission;
    });
  }
}
