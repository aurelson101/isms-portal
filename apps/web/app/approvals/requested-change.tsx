import { translate } from "../i18n/translate";
import type { Locale } from "../i18n/locale";

// Values bound to a sensitive approval. Anything unexpected is shown as is.
export default function RequestedChange({
  details,
  locale,
}: {
  details: string;
  locale: Locale;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  let value: {
    retentionUntil?: unknown;
    legalHold?: unknown;
    reason?: unknown;
  };
  try {
    value = JSON.parse(details) ?? {};
  } catch {
    value = {};
  }
  if (typeof value.legalHold !== "boolean")
    return <code className="approval-requested">{details}</code>;
  return (
    <dl className="approval-requested">
      <dt>{t("Conserver jusqu’au", "Retention until")}</dt>
      <dd>
        {typeof value.retentionUntil === "string"
          ? value.retentionUntil.slice(0, 10)
          : t("Aucune date", "No date")}
      </dd>
      <dt>{t("Gel juridique", "Legal hold")}</dt>
      <dd>{value.legalHold ? t("Oui", "Yes") : t("Non", "No")}</dd>
      <dt>{t("Motif demandé", "Requested reason")}</dt>
      <dd>{String(value.reason ?? "")}</dd>
    </dl>
  );
}
