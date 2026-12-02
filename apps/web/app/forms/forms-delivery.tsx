"use client";
import { useState } from "react";
import { translate } from "../i18n/translate";
import { request, type FormLocale, type PortalForm } from "./forms-client";
export function FormDelivery({
  form,
  locale,
  busy,
  dirty,
  sendDate,
  setSendDate,
  timezone,
  onAction,
  onChanged,
  showSchedule = true,
}: {
  form: PortalForm;
  locale: FormLocale;
  showSchedule?: boolean;
  busy: boolean;
  dirty: boolean;
  sendDate: string;
  setSendDate: (value: string) => void;
  timezone: string;
  onAction: (work: () => Promise<void>) => Promise<void>;
  onChanged: (value: PortalForm | null) => Promise<void>;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [copied, setCopied] = useState(false);
  const scheduleLabels = {
    pending: t("Programmé", "Scheduled"),
    sending: t("En cours d’envoi", "Sending invitations"),
    completed: t("Envoi terminé", "Sending complete"),
    failed: t("Envoi à vérifier", "Check sending"),
    cancelled: t("Programmation annulée", "Schedule cancelled"),
  };
  return (
    <>
      {form.status === "published" && showSchedule && (
        <section className="form-schedule">
          <h3>{t("Planifier l’envoi", "Schedule sending")}</h3>
          {form.scheduledAt && (
            <p>
              <strong>
                {new Date(form.scheduledAt).toLocaleString(locale, {
                  timeZone: form.scheduleTimezone || timezone,
                })}
              </strong>{" "}
              ({form.scheduleTimezone || timezone}) —{" "}
              {form.scheduleState ? scheduleLabels[form.scheduleState] : ""}
            </p>
          )}
          <label>
            {t("Date et heure d’envoi", "Sending date and time")} ({timezone})
            <input
              type="datetime-local"
              value={sendDate}
              onChange={(e) => setSendDate(e.target.value)}
              disabled={busy || dirty}
            />
          </label>
          <p>
            {t(
              "L’envoi est traité à partir de l’heure choisie, lors du passage du planificateur chaque minute.",
              "Sending is processed from the selected time, when the scheduler runs each minute.",
            )}
          </p>
          <div className="form-toolbar">
            <button
              disabled={
                busy || dirty || !sendDate || form.scheduleState === "sending"
              }
              onClick={() =>
                void onAction(async () => {
                  await onChanged(
                    await request<PortalForm>(
                      `admin/forms/${form.id}/schedule`,
                      "PUT",
                      {
                        revision: form.revision,
                        at: new Date(sendDate).toISOString(),
                        timezone,
                      },
                    ),
                  );
                })
              }
            >
              {t("Programmer l’envoi", "Schedule invitations")}
            </button>
            {form.scheduleState === "pending" && (
              <button
                disabled={busy}
                onClick={() =>
                  void onAction(async () => {
                    await onChanged(
                      await request<PortalForm>(
                        `admin/forms/${form.id}/schedule`,
                        "PUT",
                        { revision: form.revision, at: null, timezone },
                      ),
                    );
                  })
                }
              >
                {t("Annuler la programmation", "Cancel schedule")}
              </button>
            )}
          </div>
        </section>
      )}
      {form.id && form.status !== "draft" && (
        <div className="form-link">
          <a href={`/forms/${form.slug || form.id}`}>
            {typeof window === "undefined" ? "" : window.location.origin}/forms/
            {form.slug || form.id}
          </a>
          <button
            onClick={() =>
              void onAction(async () => {
                await navigator.clipboard.writeText(
                  `${window.location.origin}/forms/${form.slug || form.id}`,
                );
                setCopied(true);
              })
            }
          >
            {copied
              ? t("Lien copié", "Link copied")
              : t("Copier le lien", "Copy link")}
          </button>
        </div>
      )}
      {form.id && (
        <div className="form-lifecycle-actions">
          <button
            disabled={busy || dirty || form.scheduleState === "sending"}
            onClick={() =>
              void onAction(async () => {
                await onChanged(
                  await request<PortalForm>(
                    `admin/forms/${form.id}/${form.status === "archived" ? "restore" : "archive"}`,
                    "POST",
                    { revision: form.revision },
                  ),
                );
              })
            }
          >
            {form.status === "archived"
              ? t("Restaurer", "Restore")
              : t("Archiver", "Archive")}
          </button>
          {(form.status === "draft" || form.status === "archived") && (
            <button
              className="form-danger"
              disabled={busy || dirty}
              onClick={() => {
                if (
                  window.confirm(
                    t(
                      "Supprimer définitivement ce formulaire, ses réponses et son suivi ?",
                      "Permanently delete this form, its responses and tracking?",
                    ),
                  )
                )
                  void onAction(async () => {
                    await request(`admin/forms/${form.id}`, "DELETE", {
                      revision: form.revision,
                    });
                    await onChanged(null);
                  });
              }}
            >
              {t("Supprimer définitivement", "Delete permanently")}
            </button>
          )}
        </div>
      )}
    </>
  );
}
export function FormsEmailPreview({ form }: { form: PortalForm }) {
  const t = (fr: string, en: string) => translate(form.source, fr, en);
  return (
    <section className="form-email-preview">
      <div className="form-email-heading">
        ISMS · {t("Questionnaire", "Questionnaire")}
      </div>
      <div className="form-email-content">
        <h2>{form.content.title}</h2>
        <p>
          {t(
            "Vous êtes invité(e) à compléter ce questionnaire.",
            "You are invited to complete this questionnaire.",
          )}
        </p>
        <p className="form-description">{form.content.description}</p>
        <p>{form.content.questions.length} questions</p>
        <a className="form-email-cta" href={`/forms/${form.slug || form.id}`}>
          {t("Répondre au questionnaire", "Answer the questionnaire")}
        </a>
        <p className="form-email-url">
          {typeof window === "undefined" ? "" : window.location.origin}/forms/
          {form.slug || form.id}
        </p>
      </div>
      <footer>
        {t(
          "Connectez-vous avec l’adresse destinataire de cette invitation.",
          "Sign in with the address that received this invitation.",
        )}
      </footer>
    </section>
  );
}
