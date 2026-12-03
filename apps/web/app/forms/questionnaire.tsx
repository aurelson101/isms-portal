"use client";
import { visibleQuestions } from "./forms-insights";
import { useEffect, useState } from "react";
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
  readOnly = false,
  preview = false,
  onActivity,
  initialAnswers,
  onSaveProgress,
  closesAt,
}: {
  initialAnswers?: Record<string, string | string[]>;
  onSaveProgress?: (
    answers: Record<string, string | string[]>,
  ) => Promise<void>;
  closesAt?: string | null;
  content: Content;
  locale: FormLocale;
  available: FormLocale[];
  onLanguage: (locale: FormLocale) => void;
  onSubmit?: (answers: Record<string, string | string[]>) => Promise<void>;
  submission?: Submission | null;
  closed?: boolean;
  readOnly?: boolean;
  preview?: boolean;
  onActivity?: (event: "started" | "read") => Promise<void>;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>(
    initialAnswers ?? {},
  );
  const [deadlinePassed, setDeadlinePassed] = useState(() =>
    Boolean(closesAt && Date.parse(closesAt) <= Date.now()),
  );
  useEffect(() => {
    const timer = window.setInterval(
      () =>
        setDeadlinePassed(
          Boolean(closesAt && Date.parse(closesAt) <= Date.now()),
        ),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [closesAt]);
  closed = closed || deadlinePassed;
  const [progressNotice, setProgressNotice] = useState("");
  const [missingIds, setMissingIds] = useState<string[]>([]);
  const visible = submission
    ? content.questions.filter((q) =>
        submission.results.some((item) => item.questionId === q.id),
      )
    : visibleQuestions(content.questions, answers);
  const focusQuestion = (id: string) =>
    document
      .getElementById(`question-${id}`)
      ?.querySelector<HTMLElement>("input, textarea, select")
      ?.focus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const set = (id: string, value: string | string[]) => {
    setAnswers((current) => {
      const next = { ...current, [id]: value };
      const allowed = new Set(
        visibleQuestions(content.questions, next).map((q) => q.id),
      );
      return Object.fromEntries(
        Object.entries(next).filter(([key]) => allowed.has(key)),
      );
    });
    setMissingIds((current) => current.filter((key) => key !== id));
    setProgressNotice("");
    if (!started) {
      setStarted(true);
      void onActivity?.("started").catch(() => undefined);
    }
  };
  const answered = visible.filter((q) => {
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
      {closesAt && (
        <p>
          {t("Date limite", "Deadline")}:{" "}
          {new Date(closesAt).toLocaleString(locale)}
        </p>
      )}
      {initialAnswers &&
        Object.keys(initialAnswers).length > 0 &&
        !submission && (
          <p role="status">
            {t(
              "Votre progression enregistrée a été reprise.",
              "Your saved progress has been restored.",
            )}
          </p>
        )}
      <p className="form-description">{content.description}</p>
      <p>
        {t(
          "Les questions marquées * sont obligatoires.",
          "Questions marked * are required.",
        )}
      </p>
      {!submission && !readOnly && (
        <div className="form-progress">
          <span>
            {answered} / {visible.length}{" "}
            {t("questions complétées", "questions completed")}
          </span>
          <progress
            max={visible.length}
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
      {readOnly && (
        <p className="notice">
          {t(
            "Vous pouvez consulter ce questionnaire. Seuls ses destinataires peuvent envoyer une réponse.",
            "You can read this questionnaire. Only recipients can submit an answer.",
          )}
        </p>
      )}
      {closed && !submission && (
        <p>
          {t("Ce questionnaire est clôturé.", "This questionnaire is closed.")}
        </p>
      )}
      <form
        noValidate
        onSubmit={async (event) => {
          event.preventDefault();
          if (!onSubmit || readOnly || closed || submission || busy) return;
          const missing = visible.filter((q) => {
            const value = answers[q.id];
            return (
              q.required &&
              !(Array.isArray(value)
                ? value.length
                : typeof value === "string" && value.trim())
            );
          });
          setMissingIds(missing.map((q) => q.id));
          if (missing.length) {
            setError(
              t(
                "Répondez à toutes les questions obligatoires avant de continuer.",
                "Answer all required questions before continuing.",
              ),
            );
            focusQuestion(missing[0].id);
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
        {visible.map((q, index) => {
          const result = submission?.results.find((r) => r.questionId === q.id);
          const value =
            result?.answer ??
            answers[q.id] ??
            (["text", "date"].includes(q.type) ? "" : []);
          return (
            <fieldset
              key={q.id}
              id={`question-${q.id}`}
              disabled={busy || closed || readOnly || Boolean(submission)}
              className={`form-question${q.type === "rating" ? " form-rating" : ""}`}
              aria-invalid={missingIds.includes(q.id) || undefined}
              aria-describedby={
                missingIds.includes(q.id) ? "form-validation-errors" : undefined
              }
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
              ) : q.type === "date" ? (
                <input
                  type="date"
                  aria-label={q.text}
                  required={q.required}
                  value={typeof value === "string" ? value : ""}
                  onChange={(e) => set(q.id, e.target.value)}
                />
              ) : q.type === "dropdown" ? (
                <select
                  aria-label={q.text}
                  required={q.required}
                  value={Array.isArray(value) ? (value[0] ?? "") : ""}
                  onChange={(e) =>
                    set(q.id, e.target.value ? [e.target.value] : [])
                  }
                >
                  <option value="">
                    {t("Choisir une réponse", "Choose an answer")}
                  </option>
                  {q.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.text}
                    </option>
                  ))}
                </select>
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
                      type={
                        q.type === "single" || q.type === "rating"
                          ? "radio"
                          : "checkbox"
                      }
                      name={q.id}
                      value={o.id}
                      required={
                        ["single", "rating"].includes(q.type) && q.required
                      }
                      checked={Array.isArray(value) && value.includes(o.id)}
                      onChange={(e) => {
                        const selected = Array.isArray(value) ? value : [];
                        set(
                          q.id,
                          q.type === "single" || q.type === "rating"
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
          <div role="alert" className="error" id="form-validation-errors">
            <p>{error}</p>
            <ul>
              {visible
                .filter((q) => missingIds.includes(q.id))
                .map((q) => (
                  <li key={q.id}>
                    <button
                      type="button"
                      className="forms-error-link"
                      onClick={() => focusQuestion(q.id)}
                    >
                      {q.text}
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}
        {progressNotice && <p role="status">{progressNotice}</p>}
        {!submission && !closed && !readOnly && onSaveProgress && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await onSaveProgress(answers);
                setProgressNotice(
                  t(
                    "Progression enregistrée. Vous pourrez reprendre après connexion.",
                    "Progress saved. You can resume after signing in.",
                  ),
                );
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t("Enregistrer ma progression", "Save my progress")}
          </button>
        )}
        {!submission && !closed && !readOnly && (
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
        {!submission && !closed && !readOnly && (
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
