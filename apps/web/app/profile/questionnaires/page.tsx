"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useInterfaceLocale } from "../../i18n/use-locale";
import { translate } from "../../i18n/translate";
import {
  request,
  type QuestionnaireHistoryItem,
  type Content,
  type Submission,
} from "../../forms/forms-client";
import { Questionnaire } from "../../forms/questionnaire";
import "../../forms/forms.css";

type Answer = { content: Content; submission: Submission };

export default function QuestionnaireHistoryPage() {
  return (
    <Suspense>
      <QuestionnaireHistory />
    </Suspense>
  );
}

function QuestionnaireHistory() {
  const [locale] = useInterfaceLocale();
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [items, setItems] = useState<QuestionnaireHistoryItem[] | null>(null);
  const selected = useSearchParams().get("id");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const task = selected
      ? request<Answer>(
          `forms/history/me/${encodeURIComponent(selected)}`,
        ).then((value) => {
          if (active) setAnswer(value);
        })
      : request<QuestionnaireHistoryItem[]>("forms/history/me").then(
          (value) => {
            if (active) setItems(value);
          },
        );
    void task.catch((e: Error) => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
    };
  }, [selected]);

  function select(id: string) {
    setError("");
    setAnswer(null);
    const url = new URL(window.location.href);
    url.searchParams.set("id", id);
    window.history.replaceState(null, "", url);
  }

  const renderActions = (position: "top" | "bottom") => (
    <nav
      className="form-completion-actions"
      data-position={position}
      aria-label={t("Navigation", "Navigation")}
    >
      <a className="form-completion-primary" href="/">
        {t("Retour à l’accueil", "Back to home")}
      </a>
      {selected && (
        <a href="/profile/questionnaires">
          {t("Retour à mes réponses", "Back to my answers")}
        </a>
      )}
    </nav>
  );

  return (
    <main className="forms-workspace forms-participant">
      {renderActions("top")}
      {error && <p role="alert">{error}</p>}
      {selected ? (
        answer ? (
          <Questionnaire
            key={selected}
            content={answer.content}
            locale={answer.submission.locale}
            available={[answer.submission.locale]}
            onLanguage={() => undefined}
            submission={answer.submission}
          />
        ) : (
          !error && <p role="status">{t("Chargement…", "Loading…")}</p>
        )
      ) : (
        <section className="form-card">
          <h1>
            {t("Mes réponses aux questionnaires", "My questionnaire answers")}
          </h1>
          {items?.length ? (
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => select(item.id)}>
                    {item.title}
                  </button>{" "}
                  <time dateTime={item.submittedAt}>
                    {new Date(item.submittedAt).toLocaleString(locale)}
                  </time>
                </li>
              ))}
            </ul>
          ) : items ? (
            <p>
              {t(
                "Vous n’avez envoyé aucune réponse.",
                "You have not submitted any answers.",
              )}
            </p>
          ) : (
            !error && <p role="status">{t("Chargement…", "Loading…")}</p>
          )}
        </section>
      )}
      {selected && answer && renderActions("bottom")}
    </main>
  );
}
