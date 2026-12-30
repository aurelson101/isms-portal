import { useState } from "react";
import { translate } from "../i18n/translate";
import type { Locale } from "../i18n/locale";

// An approved request can only be used until the date given by the API.
export default function ApprovalValidity({
  expiresAt,
  locale,
}: {
  expiresAt?: string | null;
  locale: Locale;
}) {
  const [now] = useState(() => Date.now());
  if (!expiresAt) return null;
  const t = (fr: string, en: string) => translate(locale, fr, en);
  return (
    <p className="approval-validity">
      {new Date(expiresAt).getTime() < now
        ? t(
            "Expirée : une nouvelle demande est nécessaire",
            "Expired: a new request is required",
          )
        : `${t("Utilisable jusqu’au", "Usable until")} ${expiresAt.slice(0, 10)}`}
    </p>
  );
}
