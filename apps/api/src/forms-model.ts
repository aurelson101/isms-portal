import { BadRequestException } from "@nestjs/common";

export const formLocales = ["fr", "en", "es", "sk"] as const;
export type FormLocale = (typeof formLocales)[number];
export type Question = {
  id: string;
  type: "single" | "multiple" | "text" | "date" | "dropdown" | "rating";
  condition?: { questionId: string; optionId: string };
  text: string;
  required: boolean;
  points: number;
  options: { id: string; text: string }[];
  correct: string[];
  success: string;
  error: string;
};
export type FormContent = {
  title: string;
  description: string;
  questions: Question[];
};
export type PortalForm = {
  id: string;
  revision: number;
  slug?: string;
  source: FormLocale;
  languages: FormLocale[];
  content: FormContent;
  translations: Partial<Record<FormLocale, FormContent>>;
  recipients: string[];
  settings?: {
    reminders: boolean;
    closesAt: string | null;
    saveProgress: boolean;
    campaign: string;
  };
  status: "draft" | "published" | "closed" | "archived";
  archivedFrom?: "draft" | "published" | "closed";
  scheduledAt?: string | null;
  scheduleTimezone?: string;
  scheduleState?: "pending" | "sending" | "completed" | "failed" | "cancelled";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};
export const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new BadRequestException("Invalid object");
  return value as Record<string, unknown>;
};
function text(value: unknown, max: number, required = false) {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  )
    throw new BadRequestException("Invalid text");
  return value.trim();
}
const identifier = (value: unknown) => {
  const result = text(value, 80, true);
  if (!/^[a-zA-Z0-9_-]+$/u.test(result))
    throw new BadRequestException("Invalid identifier");
  return result;
};
export function locale(value: unknown): FormLocale {
  if (!formLocales.includes(value as FormLocale))
    throw new BadRequestException("Invalid language");
  return value as FormLocale;
}
export function content(value: unknown): FormContent {
  const data = object(value);
  if (
    !Array.isArray(data.questions) ||
    !data.questions.length ||
    data.questions.length > 50
  )
    throw new BadRequestException("A form needs between 1 and 50 questions");
  const questions = data.questions.map((raw): Question => {
    const q = object(raw);
    if (
      !["single", "multiple", "text", "date", "dropdown", "rating"].includes(
        String(q.type),
      ) ||
      typeof q.required !== "boolean"
    )
      throw new BadRequestException("Invalid question type or requirement");
    if (
      !Number.isInteger(q.points) ||
      Number(q.points) < 0 ||
      Number(q.points) > 100
    )
      throw new BadRequestException("Invalid points");
    if (!Array.isArray(q.options) || !Array.isArray(q.correct))
      throw new BadRequestException("Invalid choices");
    const options = q.options.map((raw) => {
      const option = object(raw);
      return { id: identifier(option.id), text: text(option.text, 1000, true) };
    });
    const correct = q.correct.map(identifier);
    if (
      new Set(options.map((o) => o.id)).size !== options.length ||
      new Set(correct).size !== correct.length ||
      correct.some((id) => !options.some((o) => o.id === id))
    )
      throw new BadRequestException("Invalid correct answers");
    if (
      q.type === "text" || q.type === "date"
        ? options.length || correct.length || q.points !== 0
        : options.length < 2 ||
          options.length > 10 ||
          (q.points !== 0 && !correct.length) ||
          (["single", "dropdown", "rating"].includes(String(q.type)) &&
            correct.length > 1) ||
          (q.type === "rating" &&
            (options.length !== 5 || q.points !== 0 || correct.length))
    )
      throw new BadRequestException(
        "Check choices, correct answers and points",
      );
    return {
      id: identifier(q.id),
      type: q.type as Question["type"],
      text: text(q.text, 2000, true),
      required: q.required,
      points: Number(q.points),
      options,
      correct,
      success: text(q.success, 2000),
      error: text(q.error, 2000),
      ...(q.condition == null
        ? {}
        : {
            condition: {
              questionId: identifier(object(q.condition).questionId),
              optionId: identifier(object(q.condition).optionId),
            },
          }),
    };
  });
  if (new Set(questions.map((q) => q.id)).size !== questions.length)
    throw new BadRequestException("Duplicate question");
  for (const [index, q] of questions.entries()) {
    if (!q.condition) continue;
    const parent = questions
      .slice(0, index)
      .find((item) => item.id === q.condition!.questionId);
    if (
      !parent ||
      !parent.options.some((option) => option.id === q.condition!.optionId)
    )
      throw new BadRequestException(
        "Conditions must refer to an option in an earlier question",
      );
  }
  return {
    title: text(data.title, 200, true),
    description: text(data.description, 4000),
    questions,
  };
}
export function recipients(value: unknown) {
  if (!Array.isArray(value) || value.length > 200)
    throw new BadRequestException("Select at most 200 recipients");
  return [
    ...new Set(
      value.map((email) => {
        const result = text(email, 254, true).toLowerCase();
        if (!/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/u.test(result))
          throw new BadRequestException("Invalid email");
        return result;
      }),
    ),
  ];
}
export function validateTranslation(source: FormContent, value: unknown) {
  const translated = content(value);
  const structure = (c: FormContent) =>
    c.questions.map((q) => ({
      id: q.id,
      type: q.type,
      required: q.required,
      condition: q.condition,
      points: q.points,
      correct: q.correct,
      options: q.options.map((o) => o.id),
    }));
  if (
    JSON.stringify(structure(source)) !== JSON.stringify(structure(translated))
  )
    throw new BadRequestException(
      "Translation must preserve questions, choices and scoring",
    );
  return translated;
}
export function participantContent(c: FormContent) {
  return {
    title: c.title,
    description: c.description,
    questions: c.questions.map(
      ({ correct: _correct, success: _success, error: _error, ...q }) => q,
    ),
  };
}
export function grade(c: FormContent, value: unknown) {
  const answers = object(value);
  if (
    Object.keys(answers).some((key) => !c.questions.some((q) => q.id === key))
  )
    throw new BadRequestException("Unknown question");
  const active = visibleQuestions(c.questions, answers);
  const results = active.map((q) => {
    const raw = answers[q.id] ?? (["text", "date"].includes(q.type) ? "" : []);
    if (q.type === "text" || q.type === "date") {
      const answer = text(raw, 4000);
      if (
        q.type === "date" &&
        answer &&
        (!/^\d{4}-\d{2}-\d{2}$/u.test(answer) ||
          !Number.isFinite(Date.parse(answer)) ||
          new Date(answer).toISOString().slice(0, 10) !== answer)
      )
        throw new BadRequestException("Invalid date answer");
      if (q.required && !answer)
        throw new BadRequestException("Complete all required questions");
      return {
        questionId: q.id,
        answer,
        earned: 0,
        correct: null,
        correctAnswers: [] as string[],
        feedback: "",
      };
    }
    if (
      !Array.isArray(raw) ||
      raw.some(
        (id) => typeof id !== "string" || !q.options.some((o) => o.id === id),
      ) ||
      new Set(raw).size !== raw.length ||
      (["single", "dropdown", "rating"].includes(q.type) && raw.length > 1)
    )
      throw new BadRequestException("Invalid answer");
    if (q.required && !raw.length)
      throw new BadRequestException("Complete all required questions");
    const correct = q.correct.length
      ? raw.length === q.correct.length &&
        q.correct.every((id) => raw.includes(id))
      : null;
    return {
      questionId: q.id,
      answer: raw as string[],
      earned: correct ? q.points : 0,
      correct,
      correctAnswers: q.correct,
      feedback: correct === null ? "" : correct ? q.success : q.error,
    };
  });
  return {
    score: results.reduce((sum, r) => sum + r.earned, 0),
    maximum: active.reduce((sum, q) => sum + q.points, 0),
    results,
  };
}

export function visibleQuestions(
  questions: Question[],
  answers: Record<string, unknown>,
) {
  const visible = new Set<string>();
  return questions.filter((q) => {
    const condition = q.condition;
    const show =
      !condition ||
      (visible.has(condition.questionId) &&
        Array.isArray(answers[condition.questionId]) &&
        (answers[condition.questionId] as unknown[]).includes(
          condition.optionId,
        ));
    if (show) visible.add(q.id);
    return show;
  });
}
export function formSettings(
  value: unknown,
): NonNullable<PortalForm["settings"]> {
  const settings = value === undefined ? {} : object(value);
  for (const key of ["reminders", "saveProgress"])
    if (settings[key] !== undefined && typeof settings[key] !== "boolean")
      throw new BadRequestException("Invalid form option");
  const closesAt =
    settings.closesAt == null ? null : text(settings.closesAt, 40, true);
  if (
    closesAt &&
    (!Number.isFinite(Date.parse(closesAt)) ||
      Date.parse(closesAt) <= Date.now())
  )
    throw new BadRequestException("Choose a future response deadline");
  return {
    reminders: settings.reminders === true,
    saveProgress: settings.saveProgress === true,
    closesAt: closesAt ? new Date(closesAt).toISOString() : null,
    campaign:
      settings.campaign === undefined ? "" : text(settings.campaign, 120),
  };
}
export const expired = (form: PortalForm, now = Date.now()) =>
  Boolean(form.settings?.closesAt && Date.parse(form.settings.closesAt) <= now);
