"use client";
import { translate } from "../i18n/translate";
import type { FormLocale, PortalForm, Results } from "./forms-client";

export function FormsResults({
  form,
  results,
  locale,
}: {
  form: PortalForm;
  results: Results;
  locale: FormLocale;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const date = (value?: string) =>
    value ? new Date(value).toLocaleString(locale) : "—";
  const stats = results.stats;
  const exportCsv = () => {
    const cell = (value: string | number) =>
      `"${String(value)
        .replace(/^[=+@-]/u, "'$&")
        .replace(/"/gu, '""')}"`;
    const rows = [
      [
        "Email",
        "Opened",
        "Read confirmed",
        "Started",
        "Submitted",
        "Score",
        "Maximum",
      ],
      ...form.recipients.map((email) => {
        const a = results.activity?.find((row) => row.email === email);
        const r = results.responses.find((row) => row.username === email);
        return [
          email,
          a?.openedAt ?? "",
          a?.acknowledgedAt ?? "",
          a?.startedAt ?? "",
          r?.submittedAt ?? "",
          r?.score ?? "",
          r?.maximum ?? "",
        ];
      }),
    ];
    const href = URL.createObjectURL(
      new Blob(
        ["\ufeff" + rows.map((row) => row.map(cell).join(";")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const link = document.createElement("a");
    link.href = href;
    link.download = `${form.slug || form.id}-results.csv`;
    link.click();
    URL.revokeObjectURL(href);
  };
  return (
    <section className="forms-results">
      <div className="form-toolbar">
        <h2>{t("Résultats et envois", "Results and sending")}</h2>
        <button onClick={exportCsv}>
          {t("Exporter les statistiques", "Export statistics")}
        </button>
      </div>
      {stats && (
        <div className="form-stat-grid">
          {[
            [
              t("Invitations envoyées", "Invitations sent"),
              `${stats.sent}/${stats.recipients}`,
            ],
            [t("Formulaires ouverts", "Forms opened"), stats.opened],
            [t("Lectures confirmées", "Confirmed reads"), stats.read],
            [
              t("Réponses reçues", "Responses received"),
              `${stats.completed} (${stats.completionRate}%)`,
            ],
            [
              t("Score moyen", "Average score"),
              stats.averageScore === null ? "—" : `${stats.averageScore}%`,
            ],
            [
              t("Durée moyenne", "Average duration"),
              stats.averageSeconds === null
                ? "—"
                : `${Math.floor(stats.averageSeconds / 60)} min ${stats.averageSeconds % 60} s`,
            ],
          ].map(([label, value]) => (
            <div className="form-stat" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      <p>
        {t(
          "Une ouverture correspond au chargement du formulaire par un destinataire connecté. La lecture est une confirmation volontaire ; elle ne prouve pas une lecture complète ni l’ouverture de l’e-mail.",
          "An opening records the form loading for a signed-in recipient. Reading is voluntarily confirmed; it does not prove complete reading or opening the email.",
        )}
      </p>
      <div className="form-table">
        <table>
          <thead>
            <tr>
              {[
                t("Destinataire", "Recipient"),
                t("Envoi", "Sending"),
                t("Ouvert le", "Opened on"),
                t("Lecture confirmée le", "Reading confirmed on"),
                t("Réponse reçue", "Response received"),
                t("Score", "Score"),
              ].map((heading) => (
                <th key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {form.recipients.map((email) => {
              const d = results.deliveries.find((row) => row.email === email);
              const r = results.responses.find((row) => row.username === email);
              const a = results.activity?.find((row) => row.email === email);
              return (
                <tr key={email}>
                  <td>{email}</td>
                  <td>
                    {d?.status === "accepted"
                      ? t(
                          "Accepté par Microsoft Graph",
                          "Accepted by Microsoft Graph",
                        )
                      : d?.status === "failed"
                        ? t(
                            "Échec : réessayez l’envoi",
                            "Failed: retry sending",
                          )
                        : d?.status === "sending"
                          ? t(
                              "Envoi en cours / à vérifier",
                              "Sending / check status",
                            )
                          : t("Non envoyé", "Not sent")}
                  </td>
                  <td>{date(a?.openedAt)}</td>
                  <td>{date(a?.acknowledgedAt)}</td>
                  <td>{date(r?.submittedAt)}</td>
                  <td>{r ? `${r.score}/${r.maximum}` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {stats?.questions.map((q, index) => (
        <section className="form-question" key={q.id}>
          <h3>
            {index + 1}. {q.text}
          </h3>
          <p>
            {q.answers} {t("réponses", "responses")} · {q.correct}{" "}
            {t("bonnes réponses", "correct answers")}
          </p>
          {q.options.map((o) => (
            <label className="form-distribution" key={o.id}>
              <span>{o.text}</span>
              <meter min={0} max={Math.max(q.answers, 1)} value={o.count} />
              <strong>{o.count}</strong>
            </label>
          ))}
        </section>
      ))}
      <h3>{t("Détail des réponses", "Response details")}</h3>
      {results.responses.map((r) => (
        <details className="form-response-detail" key={r.username}>
          <summary>
            {r.username} — {r.score}/{r.maximum} — {date(r.submittedAt)}
          </summary>
          {r.results.map((result) => {
            const q = form.content.questions.find(
              (item) => item.id === result.questionId,
            );
            return (
              <p key={result.questionId}>
                <strong>{q?.text}</strong>
                <br />
                {Array.isArray(result.answer)
                  ? q?.options
                      .filter((o) => result.answer.includes(o.id))
                      .map((o) => o.text)
                      .join(" ; ")
                  : result.answer}{" "}
                — {result.earned} {t("point(s)", "point(s)")}
              </p>
            );
          })}
        </details>
      ))}
    </section>
  );
}
