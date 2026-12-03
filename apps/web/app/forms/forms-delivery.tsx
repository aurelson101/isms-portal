"use client";
import { useEffect, useRef, useState } from "react";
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
  onSendNow,
  showSchedule = true,
}: {
  form: PortalForm;
  locale: FormLocale;
  onSendNow: () => Promise<void>;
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
  const [linkDraft, setLinkDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<"now" | "scheduled" | null>(
    form.scheduleState === "pending" ? "scheduled" : null,
  );
  useEffect(() => {
    if (form.scheduleState === "pending") setMode("scheduled");
  }, [form.scheduleState]);
  const deliveryRef = useRef<HTMLElement>(null);
  const hasRecipients = form.recipients.length > 0;
  const showInvitationOptions =
    form.status === "published" && showSchedule && hasRecipients;
  useEffect(() => {
    if (!showSchedule || form.status !== "published") return;
    const frame = window.requestAnimationFrame(() => {
      deliveryRef.current?.scrollIntoView({ block: "start" });
      deliveryRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [showSchedule, form.status]);
  const scheduleLabels = {
    pending: t("Programmé", "Scheduled"),
    sending: t("En cours d’envoi", "Sending invitations"),
    completed: t("Envoi terminé", "Sending complete"),
    failed: t("Envoi à vérifier", "Check sending"),
    cancelled: t("Programmation annulée", "Schedule cancelled"),
  };
  return (
    <>
      {showInvitationOptions && (
        <section
          className="form-schedule"
          ref={deliveryRef}
          tabIndex={-1}
          aria-label={t("Choisir le mode d’envoi", "Choose how to send")}
        >
          <h3>{t("Envoyer le formulaire", "Send the form")}</h3>
          <fieldset
            className="form-send-modes"
            disabled={busy || dirty || form.scheduleState === "sending"}
          >
            <legend>
              {t("Choisir le mode d’envoi", "Choose how to send")}
            </legend>
            <label className={mode === "now" ? "selected" : ""}>
              <input
                type="radio"
                name={`delivery-${form.id}`}
                checked={mode === "now"}
                onChange={() => setMode("now")}
              />
              <span>{t("Envoyer maintenant", "Send now")}</span>
            </label>
            <label className={mode === "scheduled" ? "selected" : ""}>
              <input
                type="radio"
                name={`delivery-${form.id}`}
                checked={mode === "scheduled"}
                onChange={() => setMode("scheduled")}
              />
              <span>{t("À une date précise", "At a specific date")}</span>
            </label>
          </fieldset>
          {mode === "now" && (
            <div className="form-send-now">
              <p>
                {t(
                  "Les invitations seront envoyées immédiatement aux destinataires sélectionnés. Une programmation en attente sera annulée.",
                  "Invitations will be sent immediately to the selected recipients. Any pending schedule will be cancelled.",
                )}
              </p>
              <button
                disabled={busy || dirty || form.scheduleState === "sending"}
                onClick={() => {
                  if (
                    window.confirm(
                      `${t("Envoyer maintenant à", "Send now to")} ${form.recipients.length} ${t("destinataire(s) ?", "recipient(s)?")}`,
                    )
                  )
                    void onAction(onSendNow);
                }}
              >
                {t("Envoyer maintenant", "Send now")}
              </button>
            </div>
          )}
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
          {mode === "scheduled" && (
            <>
              <label>
                {t("Date et heure d’envoi", "Sending date and time")} (
                {timezone})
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
                    busy ||
                    dirty ||
                    !sendDate ||
                    form.scheduleState === "sending"
                  }
                  onClick={() =>
                    void onAction(async () => {
                      if (
                        !Number.isFinite(Date.parse(sendDate)) ||
                        Date.parse(sendDate) < Date.now() + 60000
                      )
                        throw new Error(
                          t(
                            "Choisissez une date au moins une minute dans le futur.",
                            "Choose a time at least one minute in the future.",
                          ),
                        );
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
            </>
          )}
        </section>
      )}
      {form.id && form.status !== "archived" && (
        <fieldset
          disabled={busy || dirty || form.scheduleState === "sending"}
          className="form-custom-link"
        >
          <legend>{t("Personnaliser le lien", "Customize link")}</legend>
          <p>
            {t(
              "Modifiez uniquement le nom après /forms/. Les anciens liens resteront valides.",
              "Change only the name after /forms/. Previous links will remain valid.",
            )}
          </p>
          <label>
            {t("Nom dans l’adresse du formulaire", "Form URL name")}
            <input
              type="text"
              maxLength={90}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={linkDraft ?? form.slug ?? ""}
              onChange={(e) => setLinkDraft(e.target.value)}
              placeholder="classification-protection-en"
            />
          </label>
          <button
            disabled={
              linkDraft === null || linkDraft.trim().toLowerCase() === form.slug
            }
            onClick={() =>
              void onAction(async () => {
                const updated = await request<PortalForm>(
                  `admin/forms/${form.id}/link`,
                  "PUT",
                  { revision: form.revision, slug: linkDraft },
                );
                await onChanged(updated);
                setLinkDraft(null);
                setCopied(false);
              })
            }
          >
            {t("Enregistrer le lien", "Save link")}
          </button>
        </fieldset>
      )}
      {form.id && form.status !== "draft" && (
        <section
          className="form-link"
          ref={hasRecipients ? undefined : deliveryRef}
          tabIndex={hasRecipients ? undefined : -1}
        >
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
        </section>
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
