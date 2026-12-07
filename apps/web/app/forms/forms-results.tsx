"use client";
import { FormFollowUp } from "./form-follow-up";
import { useState } from "react";
import {
  campaignParticipants,
  formInsights,
  formParticipants,
  matchesSearch,
  questionStats,
} from "./forms-insights";
import { translate } from "../i18n/translate";
import {
  request,
  type FormLocale,
  type PortalForm,
  type Results,
} from "./forms-client";

export function FormsResults({
  form,
  results,
  locale,
  onRefresh,
  busy,
}: {
  form: PortalForm;
  results: Results;
  locale: FormLocale;
  onRefresh?: () => void;
  busy?: boolean;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const date = (value?: string) =>
    value ? new Date(value).toLocaleString(locale) : "—";
  const stats = results.stats;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [campaignName, setCampaignName] = useState("");
  const [creating, setCreating] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [campaignStatus, setCampaignStatus] = useState("");
  const campaignLink = (id: string) =>
    new URL(`/forms/${form.id}?campaign=${id}`, window.location.origin).href;
  const copyCampaign = async (id: string) => {
    try {
      await navigator.clipboard.writeText(campaignLink(id));
      setCampaignStatus(t("Lien de campagne copié.", "Campaign link copied."));
    } catch {
      setCampaignStatus(campaignLink(id));
    }
  };
  const createCampaign = async () => {
    if (creating || !campaignName.trim()) return;
    setCreating(true);
    try {
      const campaign = await request<{ id: string }>(
        `admin/forms/${form.id}/campaigns`,
        "POST",
        { name: campaignName },
      );
      setCampaignName("");
      setCampaignStatus(campaignLink(campaign.id));
      onRefresh?.();
    } catch (error) {
      setCampaignStatus(
        error instanceof Error
          ? error.message
          : t("Création impossible.", "Unable to create campaign."),
      );
    } finally {
      setCreating(false);
    }
  };
  const deactivateCampaign = async (id: string, remove: boolean) => {
    const confirmed = window.confirm(
      remove
        ? t(
            "Supprimer ce lien et ses statistiques de campagne ? Les réponses au questionnaire seront conservées.",
            "Delete this link and its campaign statistics? Questionnaire responses will be kept.",
          )
        : t(
            "Révoquer ce lien ? Ses statistiques seront conservées.",
            "Revoke this link? Its statistics will be kept.",
          ),
    );
    if (!confirmed) return;
    setUpdating(true);
    try {
      await request(
        `admin/forms/${form.id}/campaigns/${id}${remove ? "" : "/revoke"}`,
        remove ? "DELETE" : "POST",
      );
      if (remove && filter === id) setFilter("all");
      setCampaignStatus(
        remove
          ? t("Lien supprimé.", "Link deleted.")
          : t("Lien révoqué.", "Link revoked."),
      );
      onRefresh?.();
    } catch (error) {
      setCampaignStatus(
        error instanceof Error
          ? error.message
          : t("Modification impossible.", "Unable to update link."),
      );
    } finally {
      setUpdating(false);
    }
  };
  const insights = formInsights(form, results);
  const participants = formParticipants(form, results);
  const campaign = results.campaigns?.find((item) => item.id === filter);
  const campaignRows = campaign
    ? campaignParticipants(participants, campaign.id)
    : null;
  const rows = (campaignRows ?? participants).filter(
    (row) =>
      matchesSearch(row.email, query) &&
      (campaign ||
        filter === "all" ||
        (filter === "completed" && Boolean(row.response)) ||
        (filter === "pending" && row.invited && !row.response) ||
        (filter === "failed" && row.delivery?.status === "failed") ||
        (filter === "opened" && Boolean(row.activity?.openedAt)) ||
        (filter === "outside-invitations" && !row.invited)),
  );
  const responses = rows.flatMap(({ response }) =>
    response ? [response] : [],
  );
  const answerText = (questionId: string, answer: string | string[]) =>
    Array.isArray(answer)
      ? (form.content.questions
          .find((item) => item.id === questionId)
          ?.options.filter((option) => answer.includes(option.id))
          .map((option) => option.text)
          .join(" ; ") ?? "")
      : answer;
  const exportCsv = (detailed = false) => {
    const cell = (value: string | number) =>
      `"${String(value)
        .replace(/^\s*[=+@-]/u, "'$&")
        .replace(/"/gu, '""')}"`;
    const summaryRows = [
      [
        "Email",
        "Invitation list",
        campaign ? "Opened in campaign" : "Opened",
        "Read confirmed",
        "Started",
        "Submitted",
        "Score",
        "Maximum",
      ],
      ...rows.map((row) => {
        const { email, invited, activity: a, response: r } = row;
        return [
          email,
          invited ? "Yes" : "No",
          "opened" in row ? (row.opened ? "Yes" : "No") : (a?.openedAt ?? ""),
          a?.acknowledgedAt ?? "",
          a?.startedAt ?? "",
          r?.submittedAt ?? "",
          r?.score ?? "",
          r?.maximum ?? "",
        ];
      }),
    ];
    const exported = detailed
      ? [
          ["Email", "Submitted", "Question", "Answer", "Earned", "Maximum"],
          ...responses.flatMap((r) =>
            r.results.map((item) => [
              r.username,
              r.submittedAt,
              form.content.questions.find((q) => q.id === item.questionId)
                ?.text ?? item.questionId,
              answerText(item.questionId, item.answer),
              item.earned,
              form.content.questions.find((q) => q.id === item.questionId)
                ?.points ?? "",
            ]),
          ),
        ]
      : summaryRows;
    const href = URL.createObjectURL(
      new Blob(
        [
          "\ufeff" +
            exported.map((row) => row.map(cell).join(";")).join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const link = document.createElement("a");
    link.href = href;
    link.download = `${form.slug || form.id}-${detailed ? "answers" : "results"}.csv`;
    link.click();
    URL.revokeObjectURL(href);
  };
  return (
    <section className="forms-results">
      <div className="form-toolbar">
        <h2>{t("Résultats et envois", "Results and sending")}</h2>
        <button onClick={() => exportCsv()}>
          {t("Exporter les statistiques", "Export statistics")}
        </button>
        <button onClick={() => exportCsv(true)} disabled={!responses.length}>
          {t("Exporter les réponses détaillées", "Export detailed answers")}
        </button>
        {onRefresh && (
          <button onClick={onRefresh} disabled={busy}>
            {t("Actualiser", "Refresh")}
          </button>
        )}
      </div>
      <FormFollowUp key={form.id} form={form} locale={locale} />
      <section className="form-question">
        <h3>{t("Campagnes de diffusion", "Distribution campaigns")}</h3>
        <p>
          {t(
            "Partagez un lien par campagne. Les ouvertures comptent les comptes connectés, une fois par campagne. Une réponse est attribuée au lien utilisé pour l’envoyer.",
            "Share one link per campaign. Openings count signed-in accounts once per campaign. A response is attributed to the link used to submit it.",
          )}
        </p>
        {form.status === "published" && (
          <div className="form-toolbar">
            <label>
              {t("Nom de la campagne", "Campaign name")}
              <input
                maxLength={100}
                value={campaignName}
                onChange={(event) => setCampaignName(event.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={creating || !campaignName.trim()}
              onClick={() => void createCampaign()}
            >
              {t("Créer un lien de campagne", "Create campaign link")}
            </button>
          </div>
        )}
        <p role="status">
          {campaignStatus.startsWith("https://") ||
          campaignStatus.startsWith("http://") ? (
            <input
              aria-label={t("Lien de campagne", "Campaign link")}
              readOnly
              value={campaignStatus}
              onFocus={(event) => event.target.select()}
            />
          ) : (
            campaignStatus
          )}
        </p>
        {Boolean(results.campaigns?.length) && (
          <div className="form-table">
            <table>
              <thead>
                <tr>
                  <th>{t("Campagne", "Campaign")}</th>
                  <th>{t("Ouvertures enregistrées", "Recorded openings")}</th>
                  <th>{t("Réponses reçues", "Responses received")}</th>
                  <th>{t("Actions", "Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {results.campaigns?.map((campaign) => (
                  <tr key={campaign.id}>
                    <td>{campaign.name}</td>
                    <td>{campaign.opened}</td>
                    <td>{campaign.completed}</td>
                    <td>
                      <div className="form-toolbar">
                        {campaign.revokedAt ? (
                          <span>{t("Révoqué", "Revoked")}</span>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={updating || busy}
                              onClick={() => void copyCampaign(campaign.id)}
                            >
                              {t("Copier le lien", "Copy link")}
                            </button>
                            <button
                              type="button"
                              disabled={updating || busy}
                              onClick={() =>
                                void deactivateCampaign(campaign.id, false)
                              }
                            >
                              {t("Révoquer le lien", "Revoke link")}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={updating || busy}
                          onClick={() =>
                            void deactivateCampaign(campaign.id, true)
                          }
                        >
                          {t("Supprimer le lien", "Delete link")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {stats && (
        <div className="form-stat-grid">
          {[
            [
              t("Invitations envoyées", "Invitations sent"),
              `${stats.sent}/${stats.recipients}`,
            ],
            [t("Sans réponse", "Awaiting response"), insights.pending],
            [t("En cours", "In progress"), insights.inProgress],
            [t("Échecs d’envoi", "Sending failures"), insights.failed],
            [t("Formulaires ouverts", "Forms opened"), stats.opened],
            [t("Lectures confirmées", "Confirmed reads"), stats.read],
            [t("Réponses reçues", "Responses received"), stats.completed],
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
          "Une ouverture est enregistrée lorsqu’un compte connecté charge le formulaire. ISMS ne connaît pas les membres qui n’ont pas ouvert un lien partagé par une liste de distribution.",
          "An opening is recorded when a signed-in account loads the form. ISMS cannot identify members who never opened a link shared through a distribution list.",
        )}
      </p>
      {results.responses.some((r) => r.maximum > 0) && (
        <section className="form-question">
          <h3>{t("Répartition des scores", "Score distribution")}</h3>
          {insights.scores.map((bin) => (
            <div className="form-distribution" key={bin.label}>
              <span>{bin.label}</span>
              <meter
                min={0}
                max={Math.max(
                  results.responses.filter((r) => r.maximum > 0).length,
                  1,
                )}
                value={bin.count}
              />
              <strong>{bin.count}</strong>
            </div>
          ))}
        </section>
      )}
      <div className="form-toolbar forms-search-toolbar">
        <label>
          {t("Rechercher un participant", "Search participants")}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          {t("Suivi des réponses", "Response tracking")}
          <select
            aria-label={t("Suivi des réponses", "Response tracking")}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">{t("Tous", "All")}</option>
            {results.campaigns?.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {t("Campagne", "Campaign")} · {campaign.name}
              </option>
            ))}
            <option value="opened">
              {t("Ouvertures enregistrées", "Recorded openings")}
            </option>
            <option value="outside-invitations">
              {t("Hors liste d’invitation", "Outside the invitation list")}
            </option>
            <option value="pending">
              {t("Sans réponse", "Awaiting response")}
            </option>
            <option value="completed">
              {t("Réponses reçues", "Responses received")}
            </option>
            <option value="failed">
              {t("Échecs d’envoi", "Sending failures")}
            </option>
          </select>
        </label>
        <span role="status">
          {rows.length} / {participants.length}
        </span>
      </div>
      <p>
        {t(
          "Les exports suivent les filtres. Les indicateurs et graphiques portent sur tout le formulaire.",
          "Exports follow the filters. Indicators and charts cover the entire form.",
        )}
      </p>
      <div className="form-table">
        <table>
          <thead>
            <tr>
              {[
                t("Participant", "Participant"),
                t("Invitation", "Invitation"),
                campaign
                  ? t("Ouvertures enregistrées", "Recorded openings")
                  : t("Ouvert le", "Opened on"),
                t("Lecture confirmée le", "Reading confirmed on"),
                t("Réponse reçue", "Response received"),
                t("Score", "Score"),
              ].map((heading) => (
                <th key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!rows.length && (
              <tr>
                <td colSpan={6}>
                  {t(
                    "Aucun résultat avec ces filtres.",
                    "No results with these filters.",
                  )}
                </td>
              </tr>
            )}
            {rows.map((row) => {
              const {
                email,
                invited,
                delivery: d,
                response: r,
                activity: a,
              } = row;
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
                          : invited
                            ? t("Non envoyé", "Not sent")
                            : t(
                                "Hors liste d’invitation",
                                "Outside the invitation list",
                              )}
                  </td>
                  <td>
                    {"opened" in row
                      ? row.opened
                        ? t("Oui", "Yes")
                        : "—"
                      : date(a?.openedAt)}
                  </td>
                  <td>{date(a?.acknowledgedAt)}</td>
                  <td>{date(r?.submittedAt)}</td>
                  <td>{r ? `${r.score}/${r.maximum}` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <section className="form-question">
        <h3>{t("Questions à revoir", "Questions to review")}</h3>
        <ol>
          {form.content.questions
            .filter((q) => q.points > 0)
            .map((q) => ({ ...q, measured: questionStats(q, results) }))
            .filter((q) => q.measured.answers > 0)
            .sort(
              (a, b) =>
                a.measured.correct / a.measured.answers -
                b.measured.correct / b.measured.answers,
            )
            .slice(0, 3)
            .map((q) => (
              <li key={q.id}>
                {q.text} —{" "}
                {Math.round((100 * q.measured.correct) / q.measured.answers)}%{" "}
                {t("bonnes réponses", "correct answers")}
              </li>
            ))}
        </ol>
      </section>
      {form.content.questions.map((question, index) => {
        const q = { ...question, ...questionStats(question, results) };
        return (
          <section className="form-question" key={q.id}>
            <h3>
              {index + 1}. {q.text}
            </h3>
            <p>
              {q.answers} {t("réponses", "responses")} ·{" "}
              {q.points > 0 ? `${q.correct} / ${q.answers} ` : ""}
              {q.points > 0
                ? t("bonnes réponses", "correct answers")
                : t("Sans notation", "Unscored")}
            </p>
            {q.options.map((o) => (
              <label className="form-distribution" key={o.id}>
                <span>{o.text}</span>
                <meter min={0} max={Math.max(q.answers, 1)} value={o.count} />
                <strong>
                  {o.count} (
                  {q.answers ? Math.round((100 * o.count) / q.answers) : 0}%)
                </strong>
              </label>
            ))}
          </section>
        );
      })}
      <h3>{t("Détail des réponses", "Response details")}</h3>
      {responses.map((r) => (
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
                {answerText(result.questionId, result.answer)} — {result.earned}{" "}
                {t("point(s)", "point(s)")}
              </p>
            );
          })}
        </details>
      ))}
    </section>
  );
}
