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
  onActivity,
}: {
  content: Content;
  locale: FormLocale;
  available: FormLocale[];
  onLanguage: (locale: FormLocale) => void;
  onSubmit?: (answers: Record<string, string | string[]>) => Promise<void>;
  submission?: Submission | null;
  closed?: boolean;
  preview?: boolean;
  onActivity?: (event: "started" | "read") => Promise<void>;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const set = (id: string, value: string | string[]) => {
    setAnswers((current) => ({ ...current, [id]: value }));
    if (!started) {
      setStarted(true);
      void onActivity?.("started").catch(() => undefined);
    }
  };
  const answered = content.questions.filter((q) => {
    const value = answers[q.id];
    return Array.isArray(value) ? value.length > 0 : Boolean(value?.trim());
  }).length;
  return (
    <section className="form-card form-questionnaire">
      {available.length === 1 ? (
        <p className="form-language-badge">{languages[locale]}</p>
      ) : (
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
      )}
      <h1>{content.title}</h1>
      <p className="form-description">{content.description}</p>
      <p>
        {t(
          "Les questions marquées * sont obligatoires.",
          "Questions marked * are required.",
        )}
      </p>
      {!submission && (
        <div className="form-progress">
          <span>
            {answered} / {content.questions.length}{" "}
            {t("questions complétées", "questions completed")}
          </span>
          <progress
            max={content.questions.length}
            value={answered}
            aria-label={t("Progression", "Progress")}
          />
        </div>
      )}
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
          {preview
            ? t("Résultat du test :", "Test result:")
            : t(
                "Réponse enregistrée. Score :",
                "Response recorded. Score:",
              )}{" "}
          {submission.score} / {submission.maximum}
        </p>
      )}
      {submission && !preview && (
        <p>
          {submission.receiptState === "accepted"
            ? t(
                "Le récapitulatif de vos réponses a été accepté pour envoi par e-mail.",
                "Your answer summary has been accepted for email sending.",
              )
            : t(
                "Vos réponses sont enregistrées. Le récapitulatif par e-mail est en attente d’envoi.",
                "Your answers are saved. The email summary is waiting to be sent.",
              )}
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
          if (!onSubmit) return;
          const missing = content.questions.find((q) => {
            const value = answers[q.id];
            return (
              q.required &&
              !(Array.isArray(value)
                ? value.length
                : typeof value === "string" && value.trim())
            );
          });
          if (missing) {
            setError(
              t(
                "Répondez à toutes les questions obligatoires avant de continuer.",
                "Answer all required questions before continuing.",
              ),
            );
            document
              .getElementById(`question-${missing.id}`)
              ?.querySelector<HTMLElement>("input, textarea")
              ?.focus();
            return;
          }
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
              id={`question-${q.id}`}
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
              {submission ? (
                <div className="form-answer-summary">
                  <span>{t("Votre réponse", "Your answer")}</span>
                  <p>
                    {Array.isArray(value)
                      ? q.options
                          .filter((o) => value.includes(o.id))
                          .map((o) => o.text)
                          .join(" ; ") || "—"
                      : value || "—"}
                  </p>
                </div>
              ) : q.type === "text" ? (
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
                    <span>{o.text}</span>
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
        {!submission && !closed && (
          <label className="form-choice">
            <input
              type="checkbox"
              checked={acknowledged}
              disabled={busy}
              onChange={(e) => {
                setAcknowledged(e.target.checked);
                if (e.target.checked)
                  void onActivity?.("read").catch(() => undefined);
              }}
            />
            {t(
              "Je confirme avoir lu le questionnaire.",
              "I confirm that I have read the questionnaire.",
            )}
          </label>
        )}
        {!submission && !closed && (
          <button className="form-submit" type="submit" disabled={busy}>
            {busy
              ? t("Enregistrement…", "Saving…")
              : preview
                ? t("Tester mes réponses", "Test my answers")
                : t("Envoyer mes réponses", "Submit my answers")}
          </button>
        )}
      </form>
    </section>
  );
}
