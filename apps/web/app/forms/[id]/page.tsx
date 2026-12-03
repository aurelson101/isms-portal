"use client";
import { use, useEffect, useState } from "react";
import { useBranding } from "../../branding";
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
  closesAt?: string | null;
  saveProgress?: boolean;
  draftAnswers?: {
    locale: string;
    answers: Record<string, string | string[]>;
  } | null;
};
export default function FormResponsePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const branding = useBranding();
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
    <main className="forms-workspace forms-participant">
      <header className="forms-participant-header">
        <a href="/">
          {branding.logoDataUrl && <img src={branding.logoDataUrl} alt="" />}
          <span>{branding.title}</span>
        </a>
      </header>
      {error ? (
        <p role="alert">{error}</p>
      ) : data ? (
        <Questionnaire
          key={`${data.id}-${data.locale}`}
          content={data.content}
          locale={data.locale}
          available={data.languages}
          onLanguage={setSelected}
          submission={data.submission}
          closesAt={data.closesAt}
          initialAnswers={
            data.draftAnswers?.locale === data.locale
              ? data.draftAnswers.answers
              : undefined
          }
          onSaveProgress={
            data.saveProgress
              ? async (answers) => {
                  await request(`forms/${id}/draft`, "PUT", {
                    locale: data.locale,
                    answers,
                  });
                }
              : undefined
          }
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
