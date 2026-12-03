"use client";
import { useState } from "react";
import { translate } from "../i18n/translate";
import { request, type FormLocale, type PortalForm } from "./forms-client";
type Comparison = {
  id: string;
  title: string;
  recipients: number;
  completed: number;
  completionRate: number;
  averageScore: number | null;
};
export function FormFollowUp({
  form,
  locale,
}: {
  form: PortalForm;
  locale: FormLocale;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [recipients, setRecipients] = useState<string[] | null>(null);
  const [comparison, setComparison] = useState<Comparison[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="forms-follow-up">
      {form.settings?.closesAt && (
        <p>
          {t("Date limite", "Deadline")}:{" "}
          {new Date(form.settings.closesAt).toLocaleString(locale)}
        </p>
      )}
      <div className="form-toolbar">
        {form.settings?.reminders && form.status === "published" && (
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const preview = await request<{ recipients: string[] }>(
                  `admin/forms/${form.id}/reminders`,
                );
                setRecipients(preview.recipients);
                setMessage("");
              })
            }
          >
            {t("Préparer une relance", "Prepare a reminder")}
          </button>
        )}
        {form.settings?.campaign && (
          <button
            disabled={busy}
            onClick={() =>
              void run(async () =>
                setComparison(
                  await request<Comparison[]>(
                    `admin/forms/${form.id}/comparison`,
                  ),
                ),
              )
            }
          >
            {t("Comparer les sessions", "Compare sessions")}
          </button>
        )}
      </div>
      {recipients !== null && (
        <div className="form-question">
          <h3>{t("Aperçu de la relance", "Reminder preview")}</h3>
          <p>
            {t(
              "Uniquement les invités sans réponse dont l’invitation a été acceptée. Une tentative de relance au maximum par personne et par 24 heures.",
              "Only invited non-respondents whose invitation was accepted. At most one reminder attempt per person every 24 hours.",
            )}
          </p>
          <p>
            {translate(form.source, "Rappel", "Reminder")} —{" "}
            {form.content.title}
          </p>
          <p>{form.content.description}</p>
          <p>
            <a
              href={`/forms/${form.slug || form.id}`}
              target="_blank"
              rel="noopener noreferrer"
            >{`${window.location.origin}/forms/${form.slug || form.id}`}</a>
          </p>
          <p>
            {recipients.length} {t("destinataire(s)", "recipient(s)")}
          </p>
          <ul>
            {recipients.map((email) => (
              <li key={email}>{email}</li>
            ))}
          </ul>
          <button
            disabled={busy || !recipients.length}
            onClick={() => {
              if (
                !window.confirm(
                  t(
                    "Envoyer cette relance aux destinataires affichés ?",
                    "Send this reminder to the displayed recipients?",
                  ),
                )
              )
                return;
              void run(async () => {
                const result = await request<{ sent: number; failed: number }>(
                  `admin/forms/${form.id}/reminders`,
                  "POST",
                  { recipients },
                );
                setMessage(
                  `${t("Acceptés", "Accepted")}: ${result.sent} · ${t("Échecs", "Failures")}: ${result.failed}`,
                );
                setRecipients(null);
              });
            }}
          >
            {t("Envoyer la relance", "Send reminder")}
          </button>
        </div>
      )}
      {comparison && (
        <div className="form-table">
          <h3>
            {t("Comparaison de campagne", "Campaign comparison")} —{" "}
            {form.settings?.campaign}
          </h3>
          <p>
            {t(
              "20 sessions maximum. Comparez des questionnaires et des populations équivalents.",
              "Up to 20 sessions. Compare equivalent questionnaires and populations.",
            )}
          </p>
          <table>
            <thead>
              <tr>
                {[
                  t("Formulaire", "Form"),
                  t("Réponses reçues", "Responses received"),
                  t("Participation", "Participation"),
                  t("Score moyen", "Average score"),
                ].map((label) => (
                  <th key={label}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.map((item) => (
                <tr key={item.id}>
                  <td>{item.title}</td>
                  <td>
                    {item.completed}/{item.recipients}
                  </td>
                  <td>{item.completionRate}%</td>
                  <td>
                    {item.averageScore === null ? "—" : `${item.averageScore}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
