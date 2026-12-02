const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/gu,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );

export function portalLink(path = "/") {
  if (!process.env.PUBLIC_URL)
    throw new Error("PUBLIC_URL is required for notification links");
  const origin = new URL(process.env.PUBLIC_URL);
  if (origin.protocol !== "https:")
    throw new Error("PUBLIC_URL must use HTTPS");
  return new URL(path, origin.origin).href;
}

export type EmailTemplate =
  | "document"
  | "approval"
  | "report"
  | "access"
  | "governance"
  | "review"
  | "sensitive"
  | "form"
  | "form-result"
  | "service";

const templateCopy: Record<
  EmailTemplate,
  { header: string; action: string; footer: string; color: string }
> = {
  "form-result": {
    header: "ISMS questionnaire results",
    action: "View my answers",
    footer: "Your questionnaire response has been recorded.",
    color: "#0866d9",
  },
  form: {
    header: "ISMS questionnaire",
    action: "Answer the questionnaire",
    footer: "Sign in with the address that received this invitation.",
    color: "#0866d9",
  },
  document: {
    header: "Document control",
    action: "Open document",
    footer:
      "This document notification was sent by ISMS Portal. Access permissions still apply.",
    color: "#0866d9",
  },
  approval: {
    header: "Action required",
    action: "Open approvals",
    footer:
      "Open ISMS Portal to review the request and record an authenticated decision. Do not reply to this automated message.",
    color: "#7a5100",
  },
  report: {
    header: "Report notification",
    action: "Open report",
    footer:
      "Use ISMS Portal to review or manage this report. Do not reply to this automated message.",
    color: "#b42318",
  },
  access: {
    header: "Access management",
    action: "Review access request",
    footer:
      "Use ISMS Portal to review this access request. Do not reply to this automated message.",
    color: "#5b3ea8",
  },
  governance: {
    header: "ISMS governance",
    action: "Open ISMS Portal",
    footer:
      "Use ISMS Portal to review the assigned action. Do not reply to this automated message.",
    color: "#005f73",
  },
  review: {
    header: "Document review",
    action: "Open reviews",
    footer:
      "Sign in to ISMS Portal to review the document and record your decision. Access permissions still apply. Do not reply to this automated message.",
    color: "#005f73",
  },
  sensitive: {
    header: "Sensitive document",
    action: "Open sensitive document",
    footer:
      "This sensitive document is confidential. Sign in to ISMS Portal to read it; access is personal, logged and watermarked. Do not forward this message or the content. Do not reply to this automated message.",
    color: "#a11a1a",
  },
  service: {
    header: "ISMS service alert",
    action: "Open ISMS Portal",
    footer: "This is an automated ISMS Portal service notification.",
    color: "#b54708",
  },
};

const lineBreaks = (text: string) => escapeHtml(text).replace(/\n/gu, "<br>");
const paragraphs = (text: string) =>
  text
    .split("\n\n")
    .map(
      (paragraph) => `<p style="margin:0 0 14px">${lineBreaks(paragraph)}</p>`,
    )
    .join("");

export type FormEmailResult = {
  title: string;
  score: number;
  maximum: number;
  answers: {
    question: string;
    answer: string;
    expected: string;
    feedback: string;
    correct: boolean | null;
  }[];
};
function formResultCards(
  result: FormEmailResult,
  language: "fr" | "en" | "es" | "sk",
) {
  const copy = {
    fr: {
      score: "Votre score",
      question: "Question",
      answer: "Votre réponse",
      expected: "Bonne réponse",
      correct: "Correct",
      incorrect: "À revoir",
      saved: "Réponse enregistrée",
    },
    en: {
      score: "Your score",
      question: "Question",
      answer: "Your answer",
      expected: "Correct answer",
      correct: "Correct",
      incorrect: "Review",
      saved: "Answer recorded",
    },
    es: {
      score: "Su puntuación",
      question: "Pregunta",
      answer: "Su respuesta",
      expected: "Respuesta correcta",
      correct: "Correcto",
      incorrect: "Revisar",
      saved: "Respuesta registrada",
    },
    sk: {
      score: "Vaše skóre",
      question: "Otázka",
      answer: "Vaša odpoveď",
      expected: "Správna odpoveď",
      correct: "Správne",
      incorrect: "Skontrolovať",
      saved: "Odpoveď uložená",
    },
  }[language];
  const score =
    result.maximum > 0
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 28px;background:#edf5ff;border:1px solid #c9def8;border-radius:12px"><tr><td class="email-pad" style="padding:22px;text-align:center"><p style="margin:0 0 8px;font-size:15px;color:#365776">${copy.score}</p><p style="margin:0;font-size:36px;font-weight:bold;color:#0756b8">${result.score} <span style="font-size:22px;color:#52677f">/ ${result.maximum}</span></p></td></tr></table>`
      : "";
  return (
    score +
    result.answers
      .map((entry, index) => {
        const color =
          entry.correct === null
            ? "#0866d9"
            : entry.correct
              ? "#13734b"
              : "#b42318";
        const label =
          entry.correct === null
            ? copy.saved
            : entry.correct
              ? copy.correct
              : copy.incorrect;
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;border:1px solid #d9e2ef;border-left:4px solid ${color};border-radius:8px;table-layout:fixed"><tr><td class="email-pad" style="padding:20px;word-break:break-word;overflow-wrap:anywhere"><p style="margin:0 0 8px;color:${color};font-size:13px;font-weight:bold">${copy.question} ${index + 1} · ${label}</p><h2 style="margin:0 0 16px;font-size:17px;line-height:1.55;color:#172b4d">${escapeHtml(entry.question)}</h2><p style="margin:0 0 12px;font-size:16px;line-height:1.65"><strong>${copy.answer}</strong><br>${lineBreaks(entry.answer || "—")}</p>${entry.correct === false ? `<p style="margin:0 0 12px;padding:12px;background:#edf8f2;color:#175a3c;font-size:16px;line-height:1.65"><strong>${copy.expected}</strong><br>${lineBreaks(entry.expected)}</p>` : ""}${entry.feedback ? `<p style="margin:14px 0 0;padding-top:12px;border-top:1px solid #e5ebf2;font-size:15px;line-height:1.65;color:#52677f">${lineBreaks(entry.feedback)}</p>` : ""}</td></tr></table>`;
      })
      .join("")
  );
}
function formEmailFrame(
  title: string,
  heading: string,
  body: string,
  footer: string,
  language: string,
) {
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(title)}</title><style>@media only screen and (max-width:600px){.email-outer{padding:12px 6px!important}.email-pad{padding:18px 14px!important}.email-title{font-size:22px!important}.email-cta{display:block!important;text-align:center!important;padding:16px!important}}body{margin:0!important}table{border-collapse:separate}a{overflow-wrap:anywhere}</style></head><body style="margin:0;padding:0;background:#f3f6fa;font-family:Arial,Helvetica,sans-serif;color:#172b4d;-webkit-text-size-adjust:100%"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="email-outer" align="center" style="padding:28px 12px"><!--[if mso]><table role="presentation" width="680"><tr><td><![endif]--><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;background:#fff;border:1px solid #d9e2ef;border-radius:14px;table-layout:fixed"><tr><td class="email-pad" style="padding:22px 28px;border-top:5px solid #0866d9;border-radius:14px 14px 0 0;font-size:14px;font-weight:bold;color:#0756b8">${escapeHtml(heading)}</td></tr><tr><td class="email-pad" style="padding:8px 28px 28px;word-break:break-word;overflow-wrap:anywhere"><h1 class="email-title" style="margin:0 0 18px;font-size:26px;line-height:1.4">${escapeHtml(title)}</h1>${body}</td></tr><tr><td class="email-pad" style="padding:20px 28px;background:#edf3fa;border-radius:0 0 14px 14px;font-size:13px;line-height:1.65;color:#52677f">${escapeHtml(footer)}</td></tr></table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;
}

function emailFrame(
  subject: string,
  heading: string,
  color: string,
  contentHtml: string,
  footerHtml: string,
  language = "en",
) {
  return `<!doctype html>
<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f6fa;font-family:Arial,Helvetica,sans-serif;color:#172b4d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;font-family:Arial,Helvetica,sans-serif;background:#fff;border:1px solid #d9e2ef;border-radius:8px;table-layout:fixed">
<tr><td style="padding:20px 24px;border-bottom:4px solid ${color};font-size:13px;font-weight:bold;letter-spacing:0;word-break:break-word">${escapeHtml(heading)}</td></tr>
<tr><td style="padding:24px;word-wrap:break-word;overflow-wrap:anywhere"><h1 style="font-size:24px;line-height:1.3;margin:0 0 18px">${escapeHtml(subject.replace(/^\[ISMS Portal\]\s*/u, ""))}</h1>${contentHtml}</td></tr>
<tr><td style="padding:18px 24px;background:#edf3fa;font-size:12px;line-height:1.6;color:#52677f">${footerHtml}</td></tr>
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

export function notificationHtml(
  subject: string,
  text: string,
  link = portalLink(),
  template: EmailTemplate = "service",
  language: "fr" | "en" | "es" | "sk" = "en",
  formResult?: FormEmailResult,
) {
  const url = new URL(link);
  if (url.protocol !== "https:" || url.origin !== new URL(portalLink()).origin)
    throw new Error("Invalid notification link");
  const copy = templateCopy[template];
  const href = escapeHtml(url.href);
  if (template === "form" || template === "form-result") {
    let localized = {
      fr: {
        heading: "ISMS · Questionnaire",
        action: "Répondre au questionnaire",
        intro: "Vous êtes invité(e) à compléter ce questionnaire.",
        footer:
          "Connectez-vous avec l’adresse destinataire de cette invitation. Le lien est personnel à ses destinataires. Ne répondez pas à cet e-mail automatique.",
        fallback: "Si le bouton ne fonctionne pas, ouvrez ce lien :",
      },
      en: {
        heading: "ISMS · Questionnaire",
        action: "Answer the questionnaire",
        intro: "You are invited to complete this questionnaire.",
        footer:
          "Sign in with the address that received this invitation. Access is restricted to the recipients. Do not reply to this automated email.",
        fallback: "If the button does not work, open this link:",
      },
      es: {
        heading: "ISMS · Cuestionario",
        action: "Responder al cuestionario",
        intro: "Le invitamos a completar este cuestionario.",
        footer:
          "Inicie sesión con la dirección que recibió esta invitación. El acceso está reservado a los destinatarios. No responda a este correo automático.",
        fallback: "Si el botón no funciona, abra este enlace:",
      },
      sk: {
        heading: "ISMS · Dotazník",
        action: "Vyplniť dotazník",
        intro: "Pozývame vás na vyplnenie tohto dotazníka.",
        footer:
          "Prihláste sa adresou, na ktorú bola odoslaná pozvánka. Prístup majú iba príjemcovia. Na tento automatický e-mail neodpovedajte.",
        fallback: "Ak tlačidlo nefunguje, otvorte tento odkaz:",
      },
    }[language];
    if (template === "form-result")
      localized = {
        ...localized,
        ...{
          fr: {
            heading: "ISMS · Résultats du questionnaire",
            action: "Voir mes réponses",
            intro:
              "Votre réponse a bien été enregistrée. Retrouvez ci-dessous vos réponses et le corrigé.",
          },
          en: {
            heading: "ISMS · Questionnaire results",
            action: "View my answers",
            intro:
              "Your response has been recorded. Your answers and feedback are shown below.",
          },
          es: {
            heading: "ISMS · Resultados del cuestionario",
            action: "Ver mis respuestas",
            intro:
              "Su respuesta se ha registrado. A continuación encontrará sus respuestas y la corrección.",
          },
          sk: {
            heading: "ISMS · Výsledky dotazníka",
            action: "Zobraziť moje odpovede",
            intro:
              "Vaša odpoveď bola uložená. Nižšie nájdete svoje odpovede a správne riešenia.",
          },
        }[language],
      };
    return formEmailFrame(
      formResult?.title ?? subject,
      localized.heading,
      `<p style="font-size:16px;line-height:1.65;margin:0 0 20px;color:#52677f">${escapeHtml(localized.intro)}</p>${formResult ? formResultCards(formResult, language) : `<div style="font-size:16px;line-height:1.7">${paragraphs(text)}</div>`}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:26px 0"><tr><td bgcolor="#0866d9" style="border-radius:8px;text-align:center"><a class="email-cta" href="${href}" style="display:block;padding:17px 24px;color:#fff;text-decoration:none;font-size:16px;font-weight:bold">${escapeHtml(localized.action)}</a></td></tr></table><p style="font-size:13px;line-height:1.6;color:#52677f">${escapeHtml(localized.fallback)}<br><a href="${href}" style="color:#0756b8;word-break:break-all">${href}</a></p>`,
      localized.footer,
      language,
    );
  }
  text = text.replace(/\r\n?/gu, "\n");
  const separator = text.lastIndexOf("\n---\n");
  const structured = subject.startsWith("[ISMS Portal] ") && separator >= 0;
  if (structured && (template === "approval" || template === "document")) {
    const body = text.slice(0, separator);
    const metadata = text.slice(separator + "\n---\n".length);
    if (template === "approval") {
      const decision = /\b(approved|rejected|decision)\b/iu.test(subject);
      const action = decision ? "Open decision" : "Review request";
      const description = decision
        ? "A decision has been recorded. Open ISMS Portal for the full history."
        : "Your action is required. Open ISMS Portal to review the request and record an authenticated decision.";
      return emailFrame(
        subject,
        `[ISMS Portal] | ${decision ? "DECISION RECORDED" : "ACTION REQUIRED"}`,
        copy.color,
        `<p style="font-size:14px;line-height:1.6;margin:0 0 20px;color:#52677f">${escapeHtml(description)}</p>
<div style="font-size:15px;line-height:1.65">${paragraphs(body)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:22px"><tr><td bgcolor="${copy.color}" style="border-radius:6px"><a href="${href}" style="display:inline-block;padding:13px 18px;color:#fff;font-size:15px;font-weight:bold;text-decoration:none">${action}</a></td></tr></table>
<p style="font-size:12px;color:#52677f;margin:20px 0 0">${escapeHtml(copy.footer)}</p>`,
        lineBreaks(metadata),
      );
    }
    return emailFrame(
      subject,
      subject,
      copy.color,
      `<p style="font-size:14px;line-height:1.6;margin:0 0 14px;color:#52677f">Automated notification from ISMS Portal. You are receiving this message because your organisation account has access to this document.</p>
<p style="font-size:15px;line-height:1.7;margin:0 0 22px">Click <a href="${href}" style="color:${copy.color};font-weight:bold">here to open the document</a>.</p>
<div style="font-size:15px;line-height:1.7">${paragraphs(body)}</div>`,
      lineBreaks(metadata),
    );
  }
  return emailFrame(
    subject,
    `ISMS PORTAL | ${copy.header.toUpperCase()}`,
    copy.color,
    `<div style="font-size:15px;line-height:1.7">${paragraphs(text)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td bgcolor="${copy.color}" style="border-radius:6px"><a href="${href}" style="display:inline-block;padding:14px 20px;color:#fff;font-size:15px;font-weight:bold;text-decoration:none">${escapeHtml(copy.action)}</a></td></tr></table>
<p style="font-size:12px;color:#52677f;margin-top:22px">${escapeHtml(copy.footer)}</p>
<p style="font-size:12px;word-break:break-all"><a href="${href}">${href}</a></p>`,
    "Automated notification from ISMS Portal.",
  );
}
