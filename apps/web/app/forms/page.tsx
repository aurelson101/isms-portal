"use client";
import { useEffect, useState } from "react";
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
} from "./forms-client";
import { Questionnaire } from "./questionnaire";
import classificationTemplate from "./classification-template.json";
import "./forms.css";
type Summary = { id: string; title: string; status: string };
type DirectoryUser = {
  username: string;
  displayName: string;
  email: string | null;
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
export default function FormsPage() {
  const [locale] = useInterfaceLocale();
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
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState(false);
  const [results, setResults] = useState<Results | null>(null);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<DirectoryUser[]>([]);
  const [emails, setEmails] = useState("");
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
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const run = async (fn: () => Promise<void>) => {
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
  };
  const open = async (id: string) => {
    if (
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
      setForm(f);
      setDirty(false);
      setResults(null);
      setPreview(false);
    });
  };
  const create = (templateLocale?: "fr" | "en") => {
    if (
      dirty &&
      !window.confirm(
        t(
          "Abandonner les modifications non enregistrées ?",
          "Discard unsaved changes?",
        ),
      )
    )
      return;
    const f = empty();
    if (templateLocale) {
      f.source = templateLocale;
      f.languages = [templateLocale];
      f.content = structuredClone(
        templateLocale === "fr"
          ? classificationTemplate.content
          : classificationTemplate.translations.en,
      ) as Content;
    }
    setForm(f);
    setDirty(true);
    setResults(null);
    setPreview(false);
    setError("");
    setNotice("");
  };
  const save = async () => {
    if (!form) return;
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
      },
    );
    setForm(saved);
    setDirty(false);
    setList(await request<Summary[]>("admin/forms"));
    setNotice(t("Questionnaire enregistré.", "Questionnaire saved."));
  };
  const displayed = form?.content;
  const editingLocale = form?.source ?? "fr";
  const updateContent = (c: Content) => {
    if (form) changed({ ...form, content: c, translations: {} });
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
    if (form)
      changed({
        ...form,
        recipients: [
          ...new Set([
            ...form.recipients,
            ...values
              .map((email) => email.trim().toLowerCase())
              .filter(Boolean),
          ]),
        ],
      });
  };
  const draft = form?.status === "draft";
  const sourceEditing = true;
  if (identity && !identity.isAdmin && !identity.isModerator)
    return (
      <main className="forms-workspace">
        <h1>{t("Accès réservé", "Restricted access")}</h1>
        <a href="/">ISMS Portal</a>
      </main>
    );
  return (
    <main className="forms-workspace">
      <header className="form-toolbar">
        <a href={identity?.isAdmin ? "/admin" : "/moderator"}>← ISMS Portal</a>
        <h1>{t("Formulaires et questionnaires", "Forms and quizzes")}</h1>
      </header>
      {error && (
        <p className="error" role="alert">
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
            <button disabled={busy} onClick={() => create("fr")}>
              Classification — Français (10 questions)
            </button>
            <button disabled={busy} onClick={() => create("en")}>
              Classification — English (10 questions)
            </button>
          </div>
          <div className="forms-columns">
            <aside className="form-card">
              <h2>{t("Questionnaires", "Questionnaires")}</h2>
              {list.length ? (
                list.map((item) => (
                  <button
                    className="form-list-item"
                    disabled={busy}
                    key={item.id}
                    onClick={() => void open(item.id)}
                  >
                    {item.title}
                    <small>
                      {item.status === "draft"
                        ? t("Brouillon", "Draft")
                        : item.status === "published"
                          ? t("Publié", "Published")
                          : t("Clôturé", "Closed")}
                    </small>
                  </button>
                ))
              ) : (
                <p>{t("Aucun questionnaire.", "No questionnaires.")}</p>
              )}
            </aside>
            {form && (
              <section className="form-card">
                <div className="form-toolbar">
                  <h2>
                    {form.content.title ||
                      t("Nouveau questionnaire", "New questionnaire")}
                  </h2>
                  {dirty && <span>{t("Non enregistré", "Unsaved")}</span>}
                </div>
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
                {!displayed ? (
                  <p>…</p>
                ) : (
                  <fieldset disabled={busy || !draft}>
                    <label>
                      {t("Titre", "Title")}
                      <input
                        maxLength={200}
                        required
                        value={displayed.title}
                        onChange={(e) =>
                          updateContent({ ...displayed, title: e.target.value })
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
                      <fieldset className="form-question" key={q.id}>
                        <legend>
                          {t("Question", "Question")} {index + 1}
                        </legend>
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
                                const type = e.target.value as Question["type"];
                                updateQuestion(index, {
                                  type,
                                  correct: [],
                                  options:
                                    type === "text"
                                      ? []
                                      : q.options.length
                                        ? q.options
                                        : newQuestion().options,
                                  points: type === "text" ? 0 : 1,
                                });
                              }}
                            >
                              <option value="single">
                                {t("Choix unique", "Single choice")}
                              </option>
                              <option value="multiple">
                                {t("Choix multiples", "Multiple choices")}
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
                              disabled={!sourceEditing || q.type === "text"}
                              value={q.points}
                              onChange={(e) =>
                                updateQuestion(index, {
                                  points: Number(e.target.value),
                                })
                              }
                            />
                          </label>
                        </div>
                        {q.type !== "text" && (
                          <>
                            <p>
                              {t(
                                "Cochez la ou les bonnes réponses. Pour un sondage sans notation, mettez 0 point.",
                                "Select the correct answer(s). For an unscored survey, set 0 points.",
                              )}
                            </p>
                            {q.options.map((o) => (
                              <div className="form-option-editor" key={o.id}>
                                <input
                                  type={
                                    q.type === "single" ? "radio" : "checkbox"
                                  }
                                  name={`correct-${q.id}`}
                                  checked={q.correct.includes(o.id)}
                                  disabled={!sourceEditing}
                                  aria-label={`${t("Bonne réponse", "Correct answer")}: ${o.text}`}
                                  onChange={(e) =>
                                    updateQuestion(index, {
                                      correct:
                                        q.type === "single"
                                          ? [o.id]
                                          : e.target.checked
                                            ? [...q.correct, o.id]
                                            : q.correct.filter(
                                                (id) => id !== o.id,
                                              ),
                                    })
                                  }
                                />
                                <input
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
                        {sourceEditing && (
                          <button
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
                            {t("Supprimer la question", "Delete question")}
                          </button>
                        )}
                      </fieldset>
                    ))}
                    {sourceEditing && (
                      <button
                        disabled={displayed.questions.length >= 50}
                        onClick={() =>
                          updateContent({
                            ...displayed,
                            questions: [...displayed.questions, newQuestion()],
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
                    {t("Destinataires", "Recipients")} ({form.recipients.length}
                    /200)
                  </legend>
                  <div className="form-toolbar">
                    <label>
                      {t("Rechercher dans l’annuaire", "Search directory")}
                      <input
                        maxLength={120}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </label>
                    <button
                      disabled={query.trim().length < 2}
                      onClick={() =>
                        void run(async () =>
                          setSuggestions(
                            await request<DirectoryUser[]>(
                              `admin/forms/recipients?q=${encodeURIComponent(query)}`,
                            ),
                          ),
                        )
                      }
                    >
                      {t("Rechercher", "Search")}
                    </button>
                  </div>
                  {suggestions
                    .filter((user) => user.email)
                    .map((user) => (
                      <label className="form-choice" key={user.username}>
                        <input
                          type="checkbox"
                          checked={form.recipients.includes(
                            user.email!.toLowerCase(),
                          )}
                          onChange={(e) =>
                            e.target.checked
                              ? recipient([user.email!])
                              : changed({
                                  ...form,
                                  recipients: form.recipients.filter(
                                    (email) =>
                                      email !== user.email!.toLowerCase(),
                                  ),
                                })
                          }
                        />
                        {user.displayName} — {user.email}
                      </label>
                    ))}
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
                      recipient(emails.split(/[;,\s]+/u));
                      setEmails("");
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
                <div className="form-toolbar">
                  <button
                    disabled={busy || dirty}
                    onClick={() => {
                      const copy = {
                        ...structuredClone(form),
                        id: "",
                        revision: 0,
                        status: "draft" as const,
                        recipients: [],
                      };
                      setForm(copy);
                      setDirty(true);
                      setPreview(false);
                      setResults(null);
                    }}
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
                        disabled={busy || dirty || !form.id}
                        onClick={() =>
                          void run(async () => {
                            const f = await request<PortalForm>(
                              `admin/forms/${form.id}/publish`,
                              "POST",
                              { revision: form.revision },
                            );
                            setForm(f);
                            setList(await request<Summary[]>("admin/forms"));
                            setNotice(
                              t(
                                "Publié. Vous pouvez envoyer les invitations.",
                                "Published. You can send invitations.",
                              ),
                            );
                          })
                        }
                      >
                        {t("Publier", "Publish")}
                      </button>
                    </>
                  )}
                  <button
                    disabled={busy || !displayed}
                    onClick={() => setPreview(!preview)}
                  >
                    {t("Aperçu", "Preview")}
                  </button>
                  {form.status === "published" && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              `${t("Envoyer ce questionnaire à", "Send this questionnaire to")} ${form.recipients.length} ${t("destinataire(s) ?", "recipient(s)?")}`,
                            )
                          )
                            void run(async () => {
                              setResults(
                                await request<Results>(
                                  `admin/forms/${form.id}/send`,
                                  "POST",
                                ),
                              );
                              setNotice(
                                t(
                                  "Envois traités. Consultez le statut de chaque destinataire ci-dessous.",
                                  "Sending processed. Check each recipient status below.",
                                ),
                              );
                            });
                        }}
                      >
                        {t(
                          "Envoyer les invitations / réessayer les échecs",
                          "Send invitations / retry failures",
                        )}
                      </button>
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
                  {form.id && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void run(async () =>
                          setResults(
                            await request<Results>(
                              `admin/forms/${form.id}/results`,
                            ),
                          ),
                        )
                      }
                    >
                      {t(
                        "Réponses et suivi des envois",
                        "Responses and delivery tracking",
                      )}
                    </button>
                  )}
                </div>
                {form.id && form.status !== "draft" && (
                  <p>
                    <a href={`/forms/${form.id}`}>
                      {t("Lien du questionnaire", "Questionnaire link")}
                    </a>
                  </p>
                )}
                {preview && displayed && (
                  <Questionnaire
                    key={editingLocale}
                    content={displayed}
                    locale={editingLocale}
                    available={[form.source]}
                    onLanguage={() => undefined}
                    preview
                  />
                )}
                {results && (
                  <section>
                    <h2>{t("Résultats et envois", "Results and sending")}</h2>
                    <p>
                      {results.responses.length} / {form.recipients.length}{" "}
                      {t("réponses", "responses")}
                    </p>
                    <div className="form-table">
                      <table>
                        <thead>
                          <tr>
                            <th>{t("Destinataire", "Recipient")}</th>
                            <th>{t("Envoi", "Sending")}</th>
                            <th>{t("Score", "Score")}</th>
                            <th>{t("Réponse reçue", "Response received")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {form.recipients.map((email) => {
                            const d = results.deliveries.find(
                              (row) => row.email === email,
                            );
                            const r = results.responses.find(
                              (row) => row.username === email,
                            );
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
                                <td>{r ? `${r.score}/${r.maximum}` : "—"}</td>
                                <td>
                                  {r
                                    ? new Date(r.submittedAt).toLocaleString(
                                        locale,
                                      )
                                    : "—"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {results.responses.map((r) => (
                      <details key={r.username}>
                        <summary>
                          {r.username} — {r.score}/{r.maximum}
                        </summary>
                        {r.results.map((result) => {
                          const c = form.content;
                          const q = c.questions.find(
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
                )}
              </section>
            )}
          </div>
        </>
      )}
    </main>
  );
}
