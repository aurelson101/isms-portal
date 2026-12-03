import { fetchWithTimeout } from "../http-client";
import { responseMessage } from "../request-errors";
import { loginDestination } from "../auth-navigation";
export type FormLocale = "fr" | "en" | "es" | "sk";
export const languages: Record<FormLocale, string> = {
  fr: "Français",
  en: "English",
  es: "Español",
  sk: "Slovenčina",
};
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
export type Content = {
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
  content: Content;
  translations: Partial<Record<FormLocale, Content>>;
  recipients: string[];
  settings?: {
    reminders: boolean;
    closesAt: string | null;
    saveProgress: boolean;
    campaign: string;
  };
  status: "draft" | "published" | "closed" | "archived";
  scheduledAt?: string | null;
  scheduleTimezone?: string;
  scheduleState?: "pending" | "sending" | "completed" | "failed" | "cancelled";
};
export type QuestionnaireHistoryItem = {
  id: string;
  title: string;
  submittedAt: string;
};
export type Submission = {
  campaignId?: string;
  receiptState?: "pending" | "sending" | "accepted" | "failed";
  username: string;
  locale: FormLocale;
  submittedAt: string;
  score: number;
  maximum: number;
  results: {
    questionId: string;
    answer: string | string[];
    earned: number;
    correct: boolean | null;
    correctAnswers: string[];
    feedback: string;
  }[];
};
export type Results = {
  campaigns?: {
    id: string;
    name: string;
    opened: number;
    completed: number;
    revokedAt?: string;
  }[];
  responses: Submission[];
  deliveries: {
    email: string;
    status: "sending" | "accepted" | "failed";
    at: string;
  }[];
  activity?: {
    campaignIds?: string[];
    email: string;
    openedAt: string;
    lastOpenedAt: string;
    startedAt?: string;
    acknowledgedAt?: string;
  }[];
  stats?: {
    recipients: number;
    sent: number;
    opened: number;
    read: number;
    started: number;
    completed: number;
    completionRate: number;
    averageScore: number | null;
    averageSeconds: number | null;
    questions: {
      id: string;
      text: string;
      answers: number;
      correct: number;
      options: { id: string; text: string; count: number }[];
    }[];
  };
};
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetchWithTimeout(
    `/api/${path}`,
    {
      method,
      cache: "no-store",
      ...(body === undefined
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    },
    path.endsWith("/send") ? 120000 : 60000,
  );
  if (response.status === 401) window.location.assign(loginDestination());
  if (!response.ok)
    throw new Error(await responseMessage(response, response.statusText));
  return response.json() as Promise<T>;
}
export function newQuestion(): Question {
  return {
    id: crypto.randomUUID(),
    type: "single",
    text: "",
    required: true,
    points: 1,
    options: [0, 1, 2, 3].map(() => ({ id: crypto.randomUUID(), text: "" })),
    correct: [],
    success: "",
    error: "",
  };
}
