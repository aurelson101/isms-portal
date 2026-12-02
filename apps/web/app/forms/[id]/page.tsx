"use client";
import { use, useEffect, useState } from "react";
import { useInterfaceLocale } from "../../i18n/use-locale";
import { Questionnaire } from "../questionnaire";
import {
  request,
  type Content,
  type FormLocale,
  type Submission,
} from "../forms-client";
import "../forms.css";
type Participant = {
  id: string;
  status: string;
  languages: FormLocale[];
  locale: FormLocale;
  content: Content;
  submission: Submission | null;
};
export default function FormResponsePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [locale] = useInterfaceLocale();
  const [selected, setSelected] = useState<FormLocale | null>(null);
  const [data, setData] = useState<Participant | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    request<Participant>(`forms/${id}?locale=${selected ?? locale}`)
      .then((value) => {
        if (active) {
          setData(value);
          setError("");
          void request(`forms/${id}/activity`, "POST", {
            event: "opened",
          }).catch(() => undefined);
        }
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, locale, selected]);
  return (
    <main className="forms-workspace">
      <a href="/">ISMS Portal</a>
      {error ? (
        <p role="alert">{error}</p>
      ) : data ? (
        <Questionnaire
          key={data.id}
          content={data.content}
          locale={data.locale}
          available={data.languages}
          onLanguage={setSelected}
          submission={data.submission}
          onActivity={async (event) => {
            await request(`forms/${id}/activity`, "POST", { event });
          }}
          closed={data.status === "closed"}
          onSubmit={async (answers) => {
            const submission = await request<Submission>(
              `forms/${id}/responses`,
              "POST",
              { locale: data.locale, answers },
            );
            setData((current) => current && { ...current, submission });
          }}
        />
      ) : (
        <p aria-busy="true">…</p>
      )}
    </main>
  );
}
