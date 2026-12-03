"use client";
import { translate } from "../i18n/translate";
import type { FormLocale, PortalForm } from "./forms-client";
export const defaultFormSettings = {
  reminders: false,
  closesAt: null,
  saveProgress: false,
  campaign: "",
};
export function FormOptions({
  form,
  locale,
  disabled,
  onChange,
}: {
  form: PortalForm;
  locale: FormLocale;
  disabled: boolean;
  onChange: (form: PortalForm) => void;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const settings = { ...defaultFormSettings, ...form.settings };
  const update = (patch: Partial<NonNullable<PortalForm["settings"]>>) =>
    onChange({ ...form, settings: { ...settings, ...patch } });
  const localDate = settings.closesAt
    ? new Date(
        Date.parse(settings.closesAt) -
          new Date(settings.closesAt).getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
  return (
    <fieldset disabled={disabled} className="forms-options">
      <legend>{t("Options du formulaire", "Form options")}</legend>
      <label className="form-choice">
        <input
          type="checkbox"
          checked={settings.reminders}
          onChange={(e) => update({ reminders: e.target.checked })}
        />
        {t(
          "Autoriser les relances ciblées avec aperçu avant envoi",
          "Allow targeted reminders with preview before sending",
        )}
      </label>
      <label>
        {t("Date limite facultative", "Optional response deadline")} (
        {Intl.DateTimeFormat().resolvedOptions().timeZone})
        <input
          type="datetime-local"
          value={localDate}
          onChange={(e) => {
            if (!e.target.value) update({ closesAt: null });
            else if (Number.isFinite(new Date(e.target.value).getTime()))
              update({ closesAt: new Date(e.target.value).toISOString() });
          }}
        />
      </label>
      <p>
        {t(
          "Sans date : pas de clôture automatique. Après l’échéance, aucune nouvelle réponse n’est acceptée.",
          "Without a date: no automatic closure. After the deadline, no new response is accepted.",
        )}
      </p>
      <label className="form-choice">
        <input
          type="checkbox"
          checked={settings.saveProgress}
          onChange={(e) => update({ saveProgress: e.target.checked })}
        />
        {t(
          "Permettre d’enregistrer et reprendre la progression après connexion",
          "Allow saving and resuming progress after signing in",
        )}
      </label>
      <label>
        {t(
          "Campagne pour comparer les sessions (facultatif)",
          "Campaign for comparing sessions (optional)",
        )}
        <input
          maxLength={120}
          value={settings.campaign}
          onChange={(e) => update({ campaign: e.target.value })}
        />
      </label>
      <p>
        {t(
          "Utilisez le même nom de campagne pour les formulaires à comparer. Les conditions se règlent sur chaque question ; les nouveaux types sont disponibles dans Type.",
          "Use the same campaign name for forms to compare. Set conditions on individual questions; new field types are available under Type.",
        )}
      </p>
    </fieldset>
  );
}
