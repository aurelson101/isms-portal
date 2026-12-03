"use client";

import { useEffect, useState } from "react";
import { Icon } from "../icons";
import type { Locale } from "../i18n/locale";
import { translate } from "../i18n/translate";
import { request, type QuestionnaireHistoryItem } from "./forms-client";

export function PersonalQuestionnaires({ locale }: { locale: Locale }) {
  const [items, setItems] = useState<QuestionnaireHistoryItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void request<QuestionnaireHistoryItem[]>("forms/history/me")
      .then((result) => {
        if (active) setItems(result);
      })
      .catch((failure: Error) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <section>
      <h3>
        <Icon name="documents" />
        {translate(
          locale,
          "Mes réponses aux questionnaires",
          "My questionnaire answers",
        )}
      </h3>
      {error ? (
        <p role="alert">{error}</p>
      ) : items?.length ? (
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <a
                className="personal-tools-link"
                href={`/profile/questionnaires?id=${encodeURIComponent(item.id)}`}
              >
                {item.title}
              </a>
              <small>
                <time dateTime={item.submittedAt}>
                  {new Date(item.submittedAt).toLocaleString(locale)}
                </time>
              </small>
            </li>
          ))}
        </ul>
      ) : items ? (
        <p>
          {translate(
            locale,
            "Vous n’avez envoyé aucune réponse.",
            "You have not submitted any answers.",
          )}
        </p>
      ) : (
        <p role="status">{translate(locale, "Chargement…", "Loading…")}</p>
      )}
    </section>
  );
}
