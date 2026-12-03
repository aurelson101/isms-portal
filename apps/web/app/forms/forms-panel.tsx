"use client";
import { useEffect, useRef, useState } from "react";
import { translate } from "../i18n/translate";
import { useInterfaceLocale } from "../i18n/use-locale";
import {
  languages,
  newQuestion,
  request,
  type Content,
  type FormLocale,
  type PortalForm,
  type Question,
  type Results,
  type Submission,
} from "./forms-client";
import { readFormLocation } from "./forms-navigation";
import { useFormNavigation } from "./use-form-navigation";
import { RecipientSearch } from "./recipient-search";
import { matchesSearch } from "./forms-insights";
import { FormOptions } from "./form-options";
import { FormsHelp } from "./forms-help";
import { choicePreset } from "./question-editor";
import { copyQuestion, moveQuestion } from "./question-editor";
import { Questionnaire } from "./questionnaire";
import { FormDelivery, FormsEmailPreview } from "./forms-delivery";
import { FormsResults } from "./forms-results";
import classificationTemplate from "./classification-template.json";
import "./forms.css";
type Summary = {
  id: string;
  title: string;
  status: string;
  questionCount?: number;
  recipientCount?: number;
  languages?: FormLocale[];
};
const empty = (): PortalForm => ({
  id: "",
  revision: 0,
  source: "fr",
  languages: ["fr"],
  content: { title: "", description: "", questions: [newQuestion()] },
  translations: {},
  recipients: [],
  status: "draft",
});
function initialForm(templateLocale?: "fr" | "en"): PortalForm {
  const form = empty();
  if (templateLocale) {
    form.source = templateLocale;
    form.languages = [templateLocale];
    form.content = structuredClone(
      templateLocale === "fr"
        ? classificationTemplate.content
        : classificationTemplate.translations.en,
    ) as Content;
    form.content.title = `${templateLocale === "fr" ? "Exemple" : "Example"} — ${form.content.title}`;
    form.content.description =
      (templateLocale === "fr"
        ? "Exemple de questionnaire à adapter avant diffusion."
        : "Example questionnaire to adapt before sharing.") +
      "\n\n" +
      form.content.description;
  }
  return form;
}
export function FormsPanel({
  embedded = false,
  interfaceLocale,
}: {
  embedded?: boolean;
  interfaceLocale?: FormLocale;
}) {
  const [preferredLocale] = useInterfaceLocale();
  const locale = interfaceLocale ?? preferredLocale;
  const Container = embedded ? "section" : "main";
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [identity, setIdentity] = useState<{
    isAdmin: boolean;
    isModerator: boolean;
  } | null>(null);
  const [list, setList] = useState<Summary[]>([]);
  const [form, setForm] = useState<PortalForm | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error)
      errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [error]);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState(false);
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [results, setResults] = useState<Results | null>(null);
  const [emails, setEmails] = useState("");
  const [filter, setFilter] = useState("active");
  const [listSearch, setListSearch] = useState("");
  const [view, setView] = useState("edit");
  const [sendDate, setSendDate] = useState("");
  const [timezone, setTimezone] = useState("Europe/Paris");
  const [testResult, setTestResult] = useState<Submission | null>(null);
  useEffect(() => {
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);
  useEffect(() => {
    let active = true;
    request<{ isAdmin: boolean; isModerator: boolean }>("me")
      .then(async (me) => {
        if (!active) return;
        setIdentity(me);
        if (!me.isAdmin && !me.isModerator) return;
        const items = await request<Summary[]>("admin/forms");
        if (active) setList(items);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  };
  const changed = (next: PortalForm) => {
    setForm(next);
    setDirty(true);
    setPreview(false);
    setTestResult(null);
  };
  const open = async (
    id: string,
    recordHistory = true,
    requestedView?: string,
    guard = true,
  ) => {
    if (
      guard &&
      dirty &&
      !window.confirm(
        t(
          "Abandonner les modifications non enregistrées ?",
          "Discard unsaved changes?",
        ),
      )
    )
      return;
    await run(async () => {
      const f = await request<PortalForm>(`admin/forms/${id}`);
      const nextView =
        requestedView ?? (f.status === "draft" ? "edit" : "results");
      if (recordHistory)
        navigation.navigate({ kind: "form", id: f.id, view: nextView });
      setForm(f);
      setView(nextView);
      setSendDate("");
      setTestResult(null);
      if (nextView === "results")
        setResults(await request<Results>(`admin/forms/${id}/results`));
      setDirty(false);
      if (nextView !== "results") setResults(null);
      setPreview(nextView === "preview");
    });
  };
  const create = (
    templateLocale?: "fr" | "en",
    recordHistory = true,
    guard = true,
  ) => {
    if (
      guard &&
      dirty &&
      !window.confirm(
        t(
          "Abandonner les modifications non enregistrées ?",
          "Discard unsaved changes?",
        ),
      )
    )
      return;
    const f = initialForm(templateLocale);
    if (recordHistory)
      navigation.navigate({ kind: templateLocale ?? "new", view: "edit" });
    setForm(f);
    setView("edit");
    setTestResult(null);
    setDirty(true);
    setResults(null);
    setPreview(false);
    setError("");
    setNotice(
      templateLocale
        ? t(
            "Exemple chargé : adaptez les questions et les destinataires avant diffusion.",
            "Example loaded: adapt the questions and recipients before sharing.",
          )
        : "",
    );
  };
  const save = async (): Promise<PortalForm> => {
    if (!form) throw new Error("No form selected");
    const saved = await request<PortalForm>(
      form.id ? `admin/forms/${form.id}` : "admin/forms",
      form.id ? "PUT" : "POST",
      {
        revision: form.revision,
        source: form.source,
        languages: form.languages,
        content: form.content,
        translations: form.translations,
        recipients: form.recipients,
        settings: form.settings,
      },
    );
    navigation.navigate({ kind: "form", id: saved.id, view }, true);
    setForm(saved);
    setDirty(false);
    setList(await request<Summary[]>("admin/forms"));
    setNotice(t("Questionnaire enregistré.", "Questionnaire saved."));
    return saved;
  };
  const publish = async () => {
    if (!form) throw new Error("No form selected");
    if (!form.recipients.length)
      throw new Error(
        t(
          "Ajoutez au moins un destinataire avant de publier.",
          "Add at least one recipient before publishing.",
        ),
      );
    const saved = dirty || !form.id ? await save() : form;
    const published = await request<PortalForm>(
      `admin/forms/${saved.id}/publish`,
      "POST",
      { revision: saved.revision },
    );
    setForm(published);
    setView("delivery");
    setList(await request<Summary[]>("admin/forms"));
    setNotice(
      t(
        "Publié. Vous pouvez envoyer les invitations.",
        "Published. You can send invitations.",
      ),
    );
    return published;
  };
  const sendNow = async () => {
    if (!form) return;
    if (form.scheduleState === "pending") {
      const current = await request<PortalForm>(
        `admin/forms/${form.id}/schedule`,
        "PUT",
        { revision: form.revision, at: null, timezone },
      );
      setForm(current);
    }
    setResults(await request<Results>(`admin/forms/${form.id}/send`, "POST"));
    setView("results");
    setPreview(false);
    setNotice(
      t(
        "Envois traités. Consultez le statut de chaque destinataire ci-dessous.",
        "Sending processed. Check each recipient status below.",
      ),
    );
  };
  const navigation = useFormNavigation({
    ready: Boolean(identity?.isAdmin || identity?.isModerator),
    busy,
    dirty,
    confirmDiscard: () =>
      window.confirm(
        t(
          "Abandonner les modifications non enregistrées ?",
          "Discard unsaved changes?",
        ),
      ),
    onHome: () => {
      setForm(null);
      setDirty(false);
      setPreview(false);
      setResults(null);
      setError("");
      setNotice("");
      setFilter("active");
      setListSearch("");
      void request<Summary[]>("admin/forms")
        .then(setList)
        .catch((e: Error) => setError(e.message));
    },
    onOpen: (id, selectedView) => {
      void open(id, false, selectedView, false);
    },
    onNew: (kind) => create(kind === "new" ? undefined : kind, false, false),
    onBusy: () =>
      setNotice(
        t(
          "Opération en cours. Patientez avant de changer de page.",
          "An operation is in progress. Wait before switching pages.",
        ),
      ),
  });
  const recordLocation = navigation.navigate;
  useEffect(() => {
    if (!form) return;
    const location = readFormLocation();
    if (location.kind !== "home") recordLocation({ ...location, view }, true);
  }, [form, view, recordLocation]);
  const displayed = form?.content;
  const editingLocale = form?.source ?? "fr";
  const updateContent = (c: Content) => {
    const questions = c.questions.map((q, index) => {
      if (
        !q.condition ||
        c.questions
          .slice(0, index)
          .some(
            (parent) =>
              parent.id === q.condition!.questionId &&
              parent.options.some(
                (option) => option.id === q.condition!.optionId,
              ),
          )
      )
        return q;
      setNotice(
        t(
          "Les conditions devenues invalides ont été retirées. Vérifiez les questions avant publication.",
          "Invalidated conditions were removed. Review questions before publishing.",
        ),
      );
      return { ...q, condition: undefined };
    });
    if (form)
      changed({ ...form, content: { ...c, questions }, translations: {} });
  };
  const updateQuestion = (index: number, patch: Partial<Question>) => {
    if (displayed)
      updateContent({
        ...displayed,
        questions: displayed.questions.map((q, n) =>
          n === index ? { ...q, ...patch } : q,
        ),
      });
  };
  const recipient = (values: string[]) => {
    if (!form) return;
    const next = [
      ...new Set([
        ...form.recipients,
        ...values.map((email) => email.trim().toLowerCase()).filter(Boolean),
      ]),
    ];
    if (
      next.length > 200 ||
      next.some(
        (email) =>
          email.length > 254 ||
          !/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/u.test(email),
      )
    ) {
      setError(
        t(
          "Saisissez des adresses valides, dans la limite de 200 destinataires.",
          "Enter valid email addresses, with a maximum of 200 recipients.",
        ),
      );
      return false;
    }
    setError("");
    changed({ ...form, recipients: next });
    return true;
  };
  const visibleList = list.filter(
    (item) =>
      (filter === "archived"
        ? item.status === "archived"
        : item.status !== "archived") &&
      matchesSearch(
        `${item.title} ${item.status} ${(item.languages ?? []).join(" ")} ${item.status === "draft" ? t("Brouillon", "Draft") : item.status === "published" ? t("Publié", "Published") : item.status === "archived" ? t("Archivé", "Archived") : t("Clôturé", "Closed")}`,
        listSearch,
      ),
  );
  const draft = form?.status === "draft";
  const sourceEditing = true;
  if (identity && !identity.isAdmin && !identity.isModerator)
    return (
      <Container
        className={`forms-workspace${embedded ? " forms-embedded" : ""}`}
      >
        <h1>{t("Accès réservé", "Restricted access")}</h1>
        <a href="/">ISMS Portal</a>
      </Container>
    );
  return (
    <Container
      className={`forms-workspace${embedded ? " forms-embedded" : ""}`}
    >
      <header className="form-toolbar">
        {!embedded && (
          <a href={identity?.isAdmin ? "/admin" : "/moderator"}>
            ← ISMS Portal
          </a>
        )}
        <h1>{t("Formulaires et questionnaires", "Forms and quizzes")}</h1>
      </header>
      {error && (
        <p className="error" role="alert" ref={errorRef}>
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {!identity ? (
        <p aria-busy="true">…</p>
      ) : (
        <>
          <div className="form-toolbar">
            <button disabled={busy} onClick={() => create()}>
              {t("Nouveau formulaire", "New form")}
            </button>
            <span className="forms-examples-label">
              {t("Exemples à adapter", "Examples to adapt")}
            </span>
            <button disabled={busy} onClick={() => create("fr")}>
              Exemple — Classification en français (10 questions)
            </button>
            <button disabled={busy} onClick={() => create("en")}>
              Example — Classification in English (10 questions)
            </button>
          </div>
          <FormsHelp locale={locale} />
          <div
            className={`forms-columns${form ? " forms-editing" : " forms-overview"}`}
          >
            <aside className="form-card forms-library">
              <h2>{t("Questionnaires", "Questionnaires")}</h2>
              <div className="forms-list-tabs">
                <button
                  className={filter === "active" ? "active" : ""}
                  onClick={() => setFilter("active")}
                >
                  {t("Actifs", "Active")}
                </button>
                <button
                  className={filter === "archived" ? "active" : ""}
                  onClick={() => setFilter("archived")}
                >
                  {t("Archives", "Archives")}
                </button>
              </div>
              <label>
                {t("Rechercher", "Search")}
                <input
                  type="search"
                  value={listSearch}
                  placeholder={t(
                    "Titre, état ou langue",
                    "Title, status or language",
                  )}
                  onChange={(e) => setListSearch(e.target.value)}
                />
              </label>
              <div className="forms-library-grid">
                {visibleList.length ? (
                  visibleList.map((item) => (
                    <button
                      className={`form-list-item${item.id === form?.id ? " active" : ""}`}
                      disabled={busy}
                      key={item.id}
                      onClick={() => void open(item.id)}
                    >
                      <span className="forms-card-cover" aria-hidden="true">
                        <span>▤</span>
                      </span>
                      <strong>{item.title}</strong>
                      <small>
                        {item.status === "draft"
                          ? t("Brouillon", "Draft")
                          : item.status === "published"
                            ? t("Publié", "Published")
                            : item.status === "archived"
                              ? t("Archivé", "Archived")
                              : t("Clôturé", "Closed")}
                      </small>
                    </button>
                  ))
                ) : (
                  <p>{t("Aucun questionnaire.", "No questionnaires.")}</p>
                )}
              </div>
            </aside>
            {form && (
              <section className="form-card forms-editor">
                <div className="form-toolbar forms-editor-heading">
                  <button
                    className="forms-back"
                    disabled={busy}
                    onClick={() => navigation.home()}
                  >
                    ← {t("Mes formulaires", "My forms")}
                  </button>
                  <h2>
                    {form.content.title ||
                      t("Nouveau questionnaire", "New questionnaire")}
                  </h2>
                  {dirty && <span>{t("Non enregistré", "Unsaved")}</span>}
                </div>
                <nav
                  className="form-view-tabs"
                  aria-label={t("Vues du formulaire", "Form views")}
                >
                  <div className="forms-primary-tabs">
                    <button
                      className={view === "edit" ? "active" : ""}
                      onClick={() => {
                        setView("edit");
                        setPreview(false);
                      }}
                    >
                      {t("Questions", "Questions")}
                    </button>
                    <button
                      disabled={busy || !form.id}
                      className={view === "results" ? "active" : ""}
                      onClick={() =>
                        void run(async () => {
                          setResults(
                            await request<Results>(
                              `admin/forms/${form.id}/results`,
                            ),
                          );
                          setView("results");
                          setPreview(false);
                        })
                      }
                    >
                      {t(
                        "Réponses et statistiques",
                        "Responses and statistics",
                      )}
                    </button>
                  </div>
                  <div className="forms-secondary-tools">
                    <button
                      className={view === "preview" ? "active" : ""}
                      onClick={() => {
                        setView("preview");
                        setPreview(true);
                        setTestResult(null);
                      }}
                    >
                      {t("Tester le formulaire", "Test the form")}
                    </button>
                    <button
                      disabled={busy || !form.id || form.status === "draft"}
                      className={view === "delivery" ? "active" : ""}
                      onClick={() => {
                        setView("delivery");
                        setPreview(false);
                      }}
                    >
                      {t("Envoi et lien", "Sending and link")}
                    </button>
                    <button
                      disabled={!form.id || dirty}
                      className={view === "email" ? "active" : ""}
                      onClick={() => {
                        setView("email");
                        setPreview(false);
                      }}
                    >
                      {t("Aperçu de l’e-mail", "Email preview")}
                    </button>
                  </div>
                </nav>
                <div className="forms-question-editor" hidden={view !== "edit"}>
                  <fieldset disabled={busy || !draft}>
                    <label>
                      {t("Langue de rédaction", "Source language")}
                      <select
                        value={form.source}
                        onChange={(e) => {
                          const source = e.target.value as FormLocale;
                          changed({
                            ...form,
                            source,
                            languages: [source],
                            translations: {},
                          });
                        }}
                      >
                        {Object.entries(languages).map(([l, name]) => (
                          <option key={l} value={l}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p>
                      {t(
                        "Un formulaire par langue. Utilisez les modèles français ou anglais, ou dupliquez un formulaire et adaptez ses textes.",
                        "One form per language. Use the French or English templates, or duplicate a form and adapt its text.",
                      )}
                    </p>
                  </fieldset>
                  <FormOptions
                    form={form}
                    locale={locale}
                    disabled={busy || !draft}
                    onChange={changed}
                  />
                  {!displayed ? (
                    <p>…</p>
                  ) : (
                    <fieldset disabled={busy || !draft}>
                      <label>
                        {t("Titre", "Title")}
                        <textarea
                          className="forms-title-input"
                          rows={2}
                          maxLength={200}
                          required
                          value={displayed.title}
                          onChange={(e) =>
                            updateContent({
                              ...displayed,
                              title: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label>
                        {t("Introduction", "Introduction")}
                        <textarea
                          maxLength={4000}
                          value={displayed.description}
                          onChange={(e) =>
                            updateContent({
                              ...displayed,
                              description: e.target.value,
                            })
                          }
                        />
                      </label>
                      {displayed.questions.map((q, index) => (
                        <fieldset
                          className="form-question"
                          key={q.id}
                          data-question-id={q.id}
                        >
                          <legend>
                            {t("Question", "Question")} {index + 1}
                          </legend>
                          {sourceEditing && (
                            <div
                              className="forms-question-actions"
                              role="group"
                              aria-label={`${t("Actions de la question", "Question actions")} ${index + 1}`}
                            >
                              <button
                                type="button"
                                title={t(
                                  "Monter la question",
                                  "Move question up",
                                )}
                                aria-label={`${t("Monter la question", "Move question up")} ${index + 1}`}
                                disabled={index === 0}
                                onClick={() =>
                                  updateContent({
                                    ...displayed,
                                    questions: moveQuestion(
                                      displayed.questions,
                                      q.id,
                                      -1,
                                    ),
                                  })
                                }
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                title={t(
                                  "Descendre la question",
                                  "Move question down",
                                )}
                                aria-label={`${t("Descendre la question", "Move question down")} ${index + 1}`}
                                disabled={
                                  index === displayed.questions.length - 1
                                }
                                onClick={() =>
                                  updateContent({
                                    ...displayed,
                                    questions: moveQuestion(
                                      displayed.questions,
                                      q.id,
                                      1,
                                    ),
                                  })
                                }
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                title={t(
                                  "Dupliquer la question",
                                  "Duplicate question",
                                )}
                                aria-label={`${t("Dupliquer la question", "Duplicate question")} ${index + 1}`}
                                disabled={displayed.questions.length >= 50}
                                onClick={() =>
                                  updateContent({
                                    ...displayed,
                                    questions: [
                                      ...displayed.questions.slice(
                                        0,
                                        index + 1,
                                      ),
                                      copyQuestion(q),
                                      ...displayed.questions.slice(index + 1),
                                    ],
                                  })
                                }
                              >
                                ⧉
                              </button>
                              <button
                                type="button"
                                title={t(
                                  "Supprimer la question",
                                  "Delete question",
                                )}
                                aria-label={`${t("Supprimer la question", "Delete question")} ${index + 1}`}
                                disabled={displayed.questions.length <= 1}
                                onClick={() =>
                                  updateContent({
                                    ...displayed,
                                    questions: displayed.questions.filter(
                                      (item) => item.id !== q.id,
                                    ),
                                  })
                                }
                              >
                                ×
                              </button>
                            </div>
                          )}

                          <label>
                            {t("Intitulé", "Question text")}
                            <textarea
                              maxLength={2000}
                              required
                              value={q.text}
                              onChange={(e) =>
                                updateQuestion(index, { text: e.target.value })
                              }
                            />
                          </label>
                          <div className="form-toolbar">
                            <label>
                              {t("Type", "Type")}
                              <select
                                value={q.type}
                                disabled={!sourceEditing}
                                onChange={(e) => {
                                  const type = e.target
                                    .value as Question["type"];
                                  updateQuestion(index, {
                                    type,
                                    correct: [],
                                    options:
                                      type === "text" || type === "date"
                                        ? []
                                        : type === "rating"
                                          ? [1, 2, 3, 4, 5].map((value) => ({
                                              id: crypto.randomUUID(),
                                              text: `${value} ★`,
                                            }))
                                          : q.options.length
                                            ? q.options
                                            : newQuestion().options,
                                    points: ["text", "date", "rating"].includes(
                                      type,
                                    )
                                      ? 0
                                      : 1,
                                    success: "",
                                    error: "",
                                  });
                                }}
                              >
                                <option value="single">
                                  {t("Choix unique", "Single choice")}
                                </option>
                                <option value="multiple">
                                  {t("Choix multiples", "Multiple choices")}
                                </option>
                                <option value="dropdown">
                                  {t("Liste déroulante", "Dropdown")}
                                </option>
                                <option value="date">
                                  {t("Date", "Date")}
                                </option>
                                <option value="rating">
                                  {t("Note sur 5 étoiles", "Five-star rating")}
                                </option>
                                <option value="text">
                                  {t("Texte libre", "Free text")}
                                </option>
                              </select>
                            </label>
                            <label className="form-choice">
                              <input
                                type="checkbox"
                                disabled={!sourceEditing}
                                checked={q.required}
                                onChange={(e) =>
                                  updateQuestion(index, {
                                    required: e.target.checked,
                                  })
                                }
                              />
                              {t("Obligatoire", "Required")}
                            </label>
                            <label>
                              {t("Points", "Points")}
                              <input
                                type="number"
                                min={0}
                                max={100}
                                disabled={
                                  !sourceEditing ||
                                  ["text", "date", "rating"].includes(q.type)
                                }
                                value={q.points}
                                onChange={(e) =>
                                  updateQuestion(index, {
                                    points: Number(e.target.value),
                                  })
                                }
                              />
                            </label>
                          </div>
                          <label>
                            {t(
                              "Afficher cette question si (facultatif)",
                              "Show this question if (optional)",
                            )}
                            <select
                              aria-label={t(
                                "Condition d’affichage",
                                "Display condition",
                              )}
                              value={
                                q.condition
                                  ? `${q.condition.questionId}:${q.condition.optionId}`
                                  : ""
                              }
                              onChange={(e) => {
                                const [questionId, optionId] =
                                  e.target.value.split(":");
                                updateQuestion(index, {
                                  condition: questionId
                                    ? { questionId, optionId }
                                    : undefined,
                                });
                              }}
                            >
                              <option value="">
                                {t("Toujours afficher", "Always show")}
                              </option>
                              {displayed.questions
                                .slice(0, index)
                                .flatMap((parent) =>
                                  parent.options.map((option) => (
                                    <option
                                      key={`${parent.id}:${option.id}`}
                                      value={`${parent.id}:${option.id}`}
                                    >
                                      {parent.text || "…"} →{" "}
                                      {option.text || "…"}
                                    </option>
                                  )),
                                )}
                            </select>
                          </label>
                          {!["text", "date", "rating"].includes(q.type) && (
                            <>
                              <p>
                                {t(
                                  "Cochez la ou les bonnes réponses. Pour un sondage sans notation, mettez 0 point.",
                                  "Select the correct answer(s). For an unscored survey, set 0 points.",
                                )}
                              </p>
                              <label>
                                {t("Préremplir les choix", "Choice presets")}
                                <select
                                  aria-label={t(
                                    "Préremplir les choix",
                                    "Choice presets",
                                  )}
                                  value=""
                                  disabled={!sourceEditing}
                                  onChange={(e) => {
                                    if (!e.target.value) return;
                                    if (
                                      q.options.some((option) =>
                                        option.text.trim(),
                                      ) &&
                                      !window.confirm(
                                        t(
                                          "Remplacer les choix et remettre la notation à zéro ?",
                                          "Replace choices and reset scoring?",
                                        ),
                                      )
                                    )
                                      return;
                                    const labels =
                                      e.target.value === "yes-no"
                                        ? [t("Oui", "Yes"), t("Non", "No")]
                                        : e.target.value === "true-false"
                                          ? [
                                              t("Vrai", "True"),
                                              t("Faux", "False"),
                                            ]
                                          : [
                                              t(
                                                "Très insatisfait",
                                                "Very dissatisfied",
                                              ),
                                              t("Insatisfait", "Dissatisfied"),
                                              t("Neutre", "Neutral"),
                                              t("Satisfait", "Satisfied"),
                                              t(
                                                "Très satisfait",
                                                "Very satisfied",
                                              ),
                                            ];
                                    updateQuestion(index, choicePreset(labels));
                                  }}
                                >
                                  <option value="">
                                    {t(
                                      "Choisir un modèle de réponses",
                                      "Choose an answer preset",
                                    )}
                                  </option>
                                  <option value="yes-no">
                                    {t("Oui / Non", "Yes / No")}
                                  </option>
                                  <option value="true-false">
                                    {t("Vrai / Faux", "True / False")}
                                  </option>
                                  <option value="satisfaction">
                                    {t(
                                      "Satisfaction — 5 niveaux",
                                      "Satisfaction — 5 levels",
                                    )}
                                  </option>
                                </select>
                              </label>
                              {q.options.map((o) => (
                                <div className="form-option-editor" key={o.id}>
                                  <input
                                    type={
                                      q.type === "single" ||
                                      q.type === "dropdown"
                                        ? "radio"
                                        : "checkbox"
                                    }
                                    name={`correct-${q.id}`}
                                    checked={q.correct.includes(o.id)}
                                    disabled={!sourceEditing}
                                    aria-label={`${t("Bonne réponse", "Correct answer")}: ${o.text}`}
                                    onChange={(e) =>
                                      updateQuestion(index, {
                                        correct:
                                          q.type === "single" ||
                                          q.type === "dropdown"
                                            ? [o.id]
                                            : e.target.checked
                                              ? [...q.correct, o.id]
                                              : q.correct.filter(
                                                  (id) => id !== o.id,
                                                ),
                                      })
                                    }
                                  />
                                  <textarea
                                    rows={2}
                                    maxLength={1000}
                                    value={o.text}
                                    aria-label={t(
                                      "Choix de réponse",
                                      "Answer choice",
                                    )}
                                    onChange={(e) =>
                                      updateQuestion(index, {
                                        options: q.options.map((item) =>
                                          item.id === o.id
                                            ? { ...item, text: e.target.value }
                                            : item,
                                        ),
                                      })
                                    }
                                  />
                                  {sourceEditing && (
                                    <button
                                      disabled={q.options.length <= 2}
                                      onClick={() =>
                                        updateQuestion(index, {
                                          options: q.options.filter(
                                            (item) => item.id !== o.id,
                                          ),
                                          correct: q.correct.filter(
                                            (id) => id !== o.id,
                                          ),
                                        })
                                      }
                                    >
                                      {t("Retirer", "Remove")}
                                    </button>
                                  )}
                                </div>
                              ))}
                              {sourceEditing && (
                                <button
                                  disabled={q.options.length >= 10}
                                  onClick={() =>
                                    updateQuestion(index, {
                                      options: [
                                        ...q.options,
                                        { id: crypto.randomUUID(), text: "" },
                                      ],
                                    })
                                  }
                                >
                                  {t("Ajouter un choix", "Add choice")}
                                </button>
                              )}
                              <label>
                                {t(
                                  "Message si la réponse est correcte",
                                  "Feedback for a correct answer",
                                )}
                                <textarea
                                  maxLength={2000}
                                  value={q.success}
                                  onChange={(e) =>
                                    updateQuestion(index, {
                                      success: e.target.value,
                                    })
                                  }
                                />
                              </label>
                              <label>
                                {t(
                                  "Explication si la réponse est incorrecte",
                                  "Explanation for an incorrect answer",
                                )}
                                <textarea
                                  maxLength={2000}
                                  value={q.error}
                                  onChange={(e) =>
                                    updateQuestion(index, {
                                      error: e.target.value,
                                    })
                                  }
                                />
                              </label>
                            </>
                          )}
                        </fieldset>
                      ))}
                      {sourceEditing && (
                        <button
                          className="forms-add-question"
                          disabled={displayed.questions.length >= 50}
                          onClick={() =>
                            updateContent({
                              ...displayed,
                              questions: [
                                ...displayed.questions,
                                newQuestion(),
                              ],
                            })
                          }
                        >
                          {t("Ajouter une question", "Add question")}
                        </button>
                      )}
                    </fieldset>
                  )}
                  <fieldset disabled={busy || !draft}>
                    <legend>
                      {t("Destinataires", "Recipients")} (
                      {form.recipients.length}
                      /200)
                    </legend>
                    <RecipientSearch
                      key={form.id || "new"}
                      locale={locale}
                      selected={form.recipients}
                      onAdd={recipient}
                      onRemove={(email) =>
                        changed({
                          ...form,
                          recipients: form.recipients.filter(
                            (item) => item !== email,
                          ),
                        })
                      }
                    />
                    <label>
                      {t(
                        "Ou ajouter un ou plusieurs e-mails (séparés par ; ou une nouvelle ligne)",
                        "Or add one or more emails (separated by ; or newlines)",
                      )}
                      <textarea
                        value={emails}
                        onChange={(e) => setEmails(e.target.value)}
                      />
                    </label>
                    <button
                      onClick={() => {
                        if (recipient(emails.split(/[;,\s]+/u))) setEmails("");
                      }}
                    >
                      {t("Ajouter les destinataires", "Add recipients")}
                    </button>
                    <ul>
                      {form.recipients.map((email) => (
                        <li key={email}>
                          {email}{" "}
                          <button
                            aria-label={`${t("Retirer", "Remove")} ${email}`}
                            onClick={() =>
                              changed({
                                ...form,
                                recipients: form.recipients.filter(
                                  (item) => item !== email,
                                ),
                              })
                            }
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p>
                      {t(
                        "Chaque destinataire recevra un e-mail individuel et devra se connecter avec son adresse au portail.",
                        "Each recipient receives an individual email and must sign in to the portal with that address.",
                      )}
                    </p>
                  </fieldset>
                </div>
                {view === "results" && results && (
                  <FormsResults
                    form={form}
                    results={results}
                    locale={locale}
                    busy={busy}
                    onRefresh={() =>
                      void run(async () =>
                        setResults(
                          await request<Results>(
                            `admin/forms/${form.id}/results`,
                          ),
                        ),
                      )
                    }
                  />
                )}
                <div hidden={view !== "edit"}>
                  <div className="form-toolbar">
                    <button
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const source =
                            draft && (dirty || !form.id) ? await save() : form;
                          const suffix = {
                            fr: " (copie)",
                            en: " (copy)",
                            es: " (copia)",
                            sk: " (kópia)",
                          }[source.source];
                          const copy = await request<PortalForm>(
                            "admin/forms",
                            "POST",
                            {
                              source: source.source,
                              languages: [source.source],
                              content: {
                                ...structuredClone(source.content),
                                title:
                                  source.content.title.slice(
                                    0,
                                    200 - suffix.length,
                                  ) + suffix,
                              },
                              translations: {},
                              recipients: [],
                              settings: { ...source.settings, closesAt: null },
                            },
                          );
                          navigation.navigate({
                            kind: "form",
                            id: copy.id,
                            view: "edit",
                          });
                          setForm(copy);
                          setFilter("active");
                          setView("edit");
                          setTestResult(null);
                          setSendDate("");
                          setDirty(false);
                          setPreview(false);
                          setResults(null);
                          setList(await request<Summary[]>("admin/forms"));
                          setNotice(
                            t(
                              "Copie enregistrée. Choisissez ses destinataires.",
                              "Copy saved. Choose its recipients.",
                            ),
                          );
                        })
                      }
                    >
                      {t("Dupliquer", "Duplicate")}
                    </button>
                    {draft && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => void run(() => save())}
                        >
                          {t("Enregistrer le brouillon", "Save draft")}
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => void run(publish)}
                        >
                          {t("Publier", "Publish")}
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (
                              window.confirm(
                                `${t("Publier et envoyer à", "Publish and send to")} ${form.recipients.length} ${t("destinataire(s) ?", "recipient(s)?")}`,
                              )
                            )
                              void run(async () => {
                                const published = await publish();
                                setResults(
                                  await request<Results>(
                                    `admin/forms/${published.id}/send`,
                                    "POST",
                                  ),
                                );
                                setView("results");
                                setPreview(false);
                                setNotice(
                                  t(
                                    "Envois traités. Consultez le statut de chaque destinataire ci-dessous.",
                                    "Sending processed. Check each recipient status below.",
                                  ),
                                );
                              });
                          }}
                        >
                          {t("Publier et envoyer", "Publish and send")}
                        </button>
                      </>
                    )}
                    <button
                      disabled={busy || !displayed}
                      onClick={() => {
                        setView("preview");
                        setPreview(true);
                        setTestResult(null);
                      }}
                    >
                      {t("Aperçu", "Preview")}
                    </button>
                    {form.status === "published" && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              setForm(
                                await request<PortalForm>(
                                  `admin/forms/${form.id}/close`,
                                  "POST",
                                  { revision: form.revision },
                                ),
                              );
                              setList(await request<Summary[]>("admin/forms"));
                            })
                          }
                        >
                          {t("Clôturer", "Close form")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {(view === "delivery" ||
                  view === "edit" ||
                  view === "results") && (
                  <FormDelivery
                    form={form}
                    locale={locale}
                    busy={busy}
                    dirty={dirty}
                    sendDate={sendDate}
                    setSendDate={setSendDate}
                    timezone={timezone}
                    onAction={run}
                    showSchedule={view === "delivery"}
                    onSendNow={sendNow}
                    onChanged={async (next) => {
                      setForm(next);
                      setDirty(false);
                      setResults(null);
                      setPreview(false);
                      if (next?.status !== form.status)
                        setView(next?.status === "draft" ? "edit" : "results");
                      setFilter(
                        next?.status === "archived" ? "archived" : "active",
                      );
                      setList(await request<Summary[]>("admin/forms"));
                      if (next)
                        setResults(
                          await request<Results>(
                            `admin/forms/${next.id}/results`,
                          ),
                        );
                    }}
                  />
                )}
                {view === "email" && <FormsEmailPreview form={form} />}
                {preview && testResult && (
                  <button onClick={() => setTestResult(null)}>
                    {t("Recommencer le test", "Restart test")}
                  </button>
                )}
                {preview && displayed && (
                  <div
                    className="forms-preview-toolbar"
                    role="group"
                    aria-label={t("Format de l’aperçu", "Preview format")}
                  >
                    <button
                      aria-pressed={previewDevice === "desktop"}
                      onClick={() => setPreviewDevice("desktop")}
                    >
                      {t("Ordinateur", "Computer")}
                    </button>
                    <button
                      aria-pressed={previewDevice === "mobile"}
                      onClick={() => setPreviewDevice("mobile")}
                    >
                      {t("Mobile", "Mobile")}
                    </button>
                  </div>
                )}
                {preview && displayed && (
                  <div
                    className={`forms-preview-surface ${previewDevice === "mobile" ? "forms-preview-mobile" : "forms-preview-desktop"}`}
                  >
                    <Questionnaire
                      key={`${editingLocale}-${testResult ? "result" : "edit"}`}
                      content={displayed}
                      locale={editingLocale}
                      available={[form.source]}
                      onLanguage={() => undefined}
                      submission={testResult}
                      onSubmit={async (answers) => {
                        const result = await request<
                          Pick<Submission, "score" | "maximum" | "results">
                        >("admin/forms/preview", "POST", {
                          content: displayed,
                          answers,
                        });
                        setTestResult({
                          ...result,
                          username: "preview",
                          locale: form.source,
                          submittedAt: new Date().toISOString(),
                        });
                      }}
                      preview
                    />
                  </div>
                )}
              </section>
            )}
          </div>
        </>
      )}
    </Container>
  );
}
