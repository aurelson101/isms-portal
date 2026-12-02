"use client";
import { useState } from "react";
import { translate } from "../i18n/translate";
import {
  languages,
  type Content,
  type FormLocale,
  type Submission,
} from "./forms-client";
export function Questionnaire({
  content,
  locale,
  available,
  onLanguage,
  onSubmit,
  submission,
  closed = false,
  preview = false,
}: {
  content: Content;
  locale: FormLocale;
  available: FormLocale[];
  onLanguage: (locale: FormLocale) => void;
  onSubmit?: (answers: Record<string, string | string[]>) => Promise<void>;
  submission?: Submission | null;
  closed?: boolean;
  preview?: boolean;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (id: string, value: string | string[]) =>
    setAnswers((current) => ({ ...current, [id]: value }));
  return (
    <section className="form-card">
      <label>
        {t("Langue du questionnaire", "Questionnaire language")}
        <select
          value={locale}
          disabled={busy || Boolean(submission)}
          onChange={(e) => onLanguage(e.target.value as FormLocale)}
        >
          {available.map((l) => (
            <option key={l} value={l}>
              {languages[l]}
            </option>
          ))}
        </select>
      </label>
      <h1>{content.title}</h1>
      <p className="form-description">{content.description}</p>
      <p>
        {t(
          "Les questions marquées * sont obligatoires.",
          "Questions marked * are required.",
        )}
      </p>
      {preview && (
        <p role="status">
          {t(
            "Aperçu : aucune réponse ne sera enregistrée.",
            "Preview: no response will be recorded.",
          )}
        </p>
      )}
      {submission && (
        <p className="notice" role="status">
          {t("Réponse enregistrée. Score :", "Response recorded. Score:")}{" "}
          {submission.score} / {submission.maximum}
        </p>
      )}
      {closed && !submission && (
        <p>
          {t("Ce questionnaire est clôturé.", "This questionnaire is closed.")}
        </p>
      )}
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!onSubmit || preview) return;
          setBusy(true);
          setError("");
          try {
            await onSubmit(answers);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Error");
          } finally {
            setBusy(false);
          }
        }}
      >
        {content.questions.map((q, index) => {
          const result = submission?.results.find((r) => r.questionId === q.id);
          const value =
            result?.answer ?? answers[q.id] ?? (q.type === "text" ? "" : []);
          return (
            <fieldset
              key={q.id}
              disabled={busy || closed || Boolean(submission)}
              className="form-question"
            >
              <legend>
                {index + 1}. {q.text}
                {q.required ? " *" : ""}{" "}
                {q.points > 0 && (
                  <small>
                    ({q.points} {q.points === 1 ? "point" : "points"})
                  </small>
                )}
              </legend>
              {q.type === "text" ? (
                <textarea
                  maxLength={4000}
                  required={q.required}
                  value={typeof value === "string" ? value : ""}
                  onChange={(e) => set(q.id, e.target.value)}
                  aria-label={q.text}
                />
              ) : (
                q.options.map((o) => (
                  <label key={o.id} className="form-choice">
                    <input
                      type={q.type === "single" ? "radio" : "checkbox"}
                      name={q.id}
                      value={o.id}
                      required={q.type === "single" && q.required}
                      checked={Array.isArray(value) && value.includes(o.id)}
                      onChange={(e) => {
                        const selected = Array.isArray(value) ? value : [];
                        set(
                          q.id,
                          q.type === "single"
                            ? [o.id]
                            : e.target.checked
                              ? [...selected, o.id]
                              : selected.filter((id) => id !== o.id),
                        );
                      }}
                    />
                    {o.text}
                  </label>
                ))
              )}
              {result && result.correct !== null && (
                <div
                  className={result.correct ? "form-correct" : "form-incorrect"}
                >
                  <strong>
                    {result.correct
                      ? t("Bonne réponse", "Correct answer")
                      : t("Réponse incorrecte", "Incorrect answer")}
                  </strong>
                  <p>{result.feedback}</p>
                  {!result.correct && (
                    <p>
                      {t("Réponse attendue :", "Expected answer:")}{" "}
                      {q.options
                        .filter((o) => result.correctAnswers.includes(o.id))
                        .map((o) => o.text)
                        .join(" ; ")}
                    </p>
                  )}
                </div>
              )}
            </fieldset>
          );
        })}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {!submission && !closed && !preview && (
          <button type="submit" disabled={busy}>
            {busy
              ? t("Enregistrement…", "Saving…")
              : t("Envoyer mes réponses", "Submit my answers")}
          </button>
        )}
      </form>
    </section>
  );
}
