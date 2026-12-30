"use client";

import { translate, withLocales } from "../i18n/translate";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../icons";
import { responseMessage } from "../request-errors";
import { useInterfaceLocale } from "../i18n/use-locale";
import { useBranding } from "../branding";
import { getPortalIdentity } from "../auth-session";
import type { Locale } from "../i18n/locale";
import "./approvals.css";
import RequestedChange from "./requested-change";
import ApprovalValidity from "./approval-validity";

type Item = {
  id: string;
  operation: string;
  targetType: string;
  targetId: string;
  requestedBy: string;
  reason: string;
  details?: string | null;
  expiresAt?: string | null;
  status: string;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  review?: boolean;
  canDecide?: boolean;
  slug?: string;
  dueAt?: string;
  reviewer?: string;
  approver?: string;
};
type Review = {
  id: string;
  owner: string;
  reviewer: string;
  approver: string;
  dueAt: string;
  status: string;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
  decisionComment: string | null;
  canDecide: boolean;
  document: {
    slug: string;
    translations: Array<{ title: string; locale: string }>;
  };
};
const itemKey = (item: Item) =>
  `${item.review ? "review" : "approval"}-${item.id}`;
const isPending = (status: string) =>
  status === "PENDING" || status === "IN_REVIEW";
const navigationCopy = {
  fr: {
    menu: "Menu",
    portal: "Portail",
    documents: "Documents",
    administration: "Administration",
    governance: "Gouvernance ISMS",
    moderator: "Espace modérateur",
    search: "Rechercher une demande",
    all: "Toutes les demandes",
    reviews: "Revues documentaires",
    approvals: "Demandes d’approbation",
    language: "Langue",
    details: "Détails de la demande",
    privilege: "Accès privilégié",
    deletion: "Suppression définitive",
    decide: "Examiner et décider",
  },
  en: {
    menu: "Menu",
    portal: "Portal",
    documents: "Documents",
    administration: "Administration",
    governance: "ISMS governance",
    moderator: "Moderator workspace",
    search: "Search requests",
    all: "All requests",
    reviews: "Document reviews",
    approvals: "Approval requests",
    language: "Language",
    details: "Request details",
    privilege: "Privileged access",
    deletion: "Permanent deletion",
    decide: "Review and decide",
  },
  es: {
    menu: "Menú",
    portal: "Portal",
    documents: "Documentos",
    administration: "Administración",
    governance: "Gobernanza ISMS",
    moderator: "Espacio del moderador",
    search: "Buscar solicitudes",
    all: "Todas las solicitudes",
    reviews: "Revisiones documentales",
    approvals: "Solicitudes de aprobación",
    language: "Idioma",
    details: "Detalles de la solicitud",
    privilege: "Acceso privilegiado",
    deletion: "Eliminación permanente",
    decide: "Revisar y decidir",
  },
  sk: {
    menu: "Ponuka",
    portal: "Portál",
    documents: "Dokumenty",
    administration: "Správa",
    governance: "Riadenie ISMS",
    moderator: "Pracovný priestor moderátora",
    search: "Hľadať žiadosti",
    all: "Všetky žiadosti",
    reviews: "Revízie dokumentov",
    approvals: "Žiadosti o schválenie",
    language: "Jazyk",
    details: "Podrobnosti žiadosti",
    privilege: "Privilegovaný prístup",
    deletion: "Trvalé odstránenie",
    decide: "Preskúmať a rozhodnúť",
  },
};
const copy = withLocales({
  fr: {
    title: "Approbations et revues",
    subtitle: "Décidez, suivez et retrouvez l'historique des demandes.",
    portal: "Retour au portail",
    status: "État",
    period: "Période",
    year: "Année",
    month: "Mois",
    allMonths: "Toute l'année",
    all: "Toutes",
    pending: "À traiter",
    approved: "Approuvées",
    rejected: "Refusées",
    refresh: "Actualiser",
    requests: "demandes",
    none: "Aucune demande correspondante.",
    document: "Document",
    operation: "Opération",
    requested: "Demandé par",
    due: "Échéance",
    reviewer: "Relecteur",
    approver: "Approbateur",
    comment: "Commentaire de décision",
    commentHint: "Ajoutez un commentaire pour expliquer la décision.",
    open: "Ouvrir le document",
    approve: "Approuver",
    reject: "Refuser",
    decided: "Décision par",
    history: "Historique",
    pendingAction: "Votre décision est requise.",
    cannotDecide: "Consultation uniquement",
    review: "Revue documentaire",
    loading: "Chargement des demandes…",
    error:
      "Impossible de charger les demandes. Connectez-vous au portail puis réessayez.",
    confirmApprove: "Confirmer l'approbation de cette demande ?",
    confirmReject: "Confirmer le refus de cette demande ?",
  },
  en: {
    title: "Approvals and Reviews",
    subtitle: "Decide, track and review the history of requests.",
    portal: "Back to portal",
    status: "Status",
    period: "Period",
    year: "Year",
    month: "Month",
    allMonths: "Full year",
    all: "All",
    pending: "Action required",
    approved: "Approved",
    rejected: "Rejected",
    refresh: "Refresh",
    requests: "requests",
    none: "No matching requests.",
    document: "Document",
    operation: "Operation",
    requested: "Requested by",
    due: "Due date",
    reviewer: "Reviewer",
    approver: "Approver",
    comment: "Decision comment",
    commentHint: "Add a comment explaining the decision.",
    open: "Open document",
    approve: "Approve",
    reject: "Reject",
    decided: "Decision by",
    history: "History",
    pendingAction: "Your decision is required.",
    cannotDecide: "Read-only",
    review: "Document review",
    loading: "Loading requests…",
    error: "Unable to load requests. Sign in to the portal and try again.",
    confirmApprove: "Approve this request?",
    confirmReject: "Reject this request?",
  },
});

export default function ApprovalsPanel({
  embedded = false,
  interfaceLocale,
}: {
  embedded?: boolean;
  interfaceLocale?: Locale;
}) {
  const Content = embedded ? "section" : "main";
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [comments, setComments] = useState<Record<string, string>>({});
  const [expandedDecision, setExpandedDecision] = useState<string | null>(null);
  const [filter, setFilter] = useState("PENDING");
  const [kind, setKind] = useState("ALL");
  const [search, setSearch] = useState("");
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [viewer, setViewer] = useState<{
    username?: string;
    isAdmin?: boolean;
    isModerator?: boolean;
  }>({});
  const branding = useBranding();
  useEffect(() => {
    let active = true;
    void getPortalIdentity<typeof viewer>()
      .then((identity) => {
        if (active) setViewer(identity);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const [year, setYear] = useState(() => String(new Date().getFullYear()));
  const [month, setMonth] = useState("ALL");
  const [page, setPage] = useState(1);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const request = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const deciding = useRef(false);
  const [preferredLocale, changeLocale] = useInterfaceLocale();
  const locale = interfaceLocale ?? preferredLocale;
  const t = copy[locale];
  const n = navigationCopy[locale];
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(translate(locale, "fr-FR", "en-GB"), {
        dateStyle: "short",
        timeStyle: "short",
      }),
    [locale],
  );
  const date = (value: string) => {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "-" : dateFormatter.format(parsed);
  };
  const reload = useCallback(async () => {
    const current = ++request.current;
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({
        year,
        ...(month === "ALL" ? {} : { month }),
      });
      const [approvals, reviews] = await Promise.all([
        fetch(`/api/approvals?${query}`, {
          cache: "no-store",
          signal: next.signal,
        }),
        fetch(`/api/reviews?${query}`, {
          cache: "no-store",
          signal: next.signal,
        }),
      ]);
      if (!reviews.ok) throw new Error(t.error);
      if (!approvals.ok && approvals.status !== 403) throw new Error(t.error);
      const sensitive = approvals.ok
        ? ((await approvals.json()) as Item[])
        : [];
      const assigned = (await reviews.json()) as Review[];
      if (current !== request.current) return;
      setItems(
        [
          ...sensitive,
          ...assigned.map((r) => ({
            id: r.id,
            operation: t.review,
            targetType: t.document,
            targetId:
              r.document.translations.find((item) => item.locale === locale)
                ?.title ||
              r.document.translations.find((item) => item.locale === "en")
                ?.title ||
              r.document.translations[0]?.title ||
              r.document.slug,
            requestedBy: r.owner,
            reason:
              r.decisionComment ||
              translate(
                locale,
                "Examinez le document et enregistrez votre décision.",
                "Review the document and record your decision.",
              ),
            status: r.status,
            approvedBy: r.decidedBy,
            approvedAt: r.decidedAt,
            createdAt: r.createdAt,
            review: true,
            canDecide: r.canDecide,
            slug: r.document.slug,
            dueAt: r.dueAt,
            reviewer: r.reviewer,
            approver: r.approver,
          })),
        ].sort((a, b) => {
          const priority = (item: Item) =>
            isPending(item.status) ? (item.canDecide ? 0 : 1) : 2;
          return (
            priority(a) - priority(b) ||
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }),
      );
    } catch (reason) {
      if (current === request.current)
        setError(reason instanceof Error ? reason.message : t.error);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [locale, month, t.error, t.review, t.document, year]);
  useEffect(() => {
    const requests = request;
    const active = controller;
    void reload();
    return () => {
      requests.current++;
      active.current?.abort();
    };
  }, [reload]);
  useEffect(() => {
    setPage(1);
  }, [month, year]);
  const changeFilter = (status: string) => {
    setFilter(status);
    setPage(1);
  };
  const decide = async (item: Item, status: "APPROVED" | "REJECTED") => {
    if (
      deciding.current ||
      loading ||
      !item.canDecide ||
      !isPending(item.status)
    )
      return;
    deciding.current = true;
    setBusy(itemKey(item));
    setError("");
    try {
      const response = await fetch(
        `/api/${item.review ? "reviews" : "approvals"}/${item.id}/decision`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            item.review
              ? { status, comment: comments[itemKey(item)]?.trim() || "" }
              : { status },
          ),
        },
      );
      if (!response.ok)
        throw new Error(await responseMessage(response, t.error));
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      deciding.current = false;
      setBusy("");
    }
  };
  const visible = useMemo(
    () =>
      items.filter(
        (item) =>
          (kind === "ALL" ||
            (kind === "REVIEW" ? item.review : !item.review)) &&
          (!search.trim() ||
            [item.targetId, item.operation, item.requestedBy, item.reason]
              .join(" ")
              .toLocaleLowerCase(locale)
              .includes(search.trim().toLocaleLowerCase(locale))) &&
          (filter === "ALL" ||
            (filter === "PENDING"
              ? isPending(item.status)
              : item.status === filter)),
      ),
    [items, filter, kind, search, locale],
  );
  const counts = useMemo(
    () =>
      items.reduce<Record<string, number>>((result, item) => {
        const status = isPending(item.status) ? "PENDING" : item.status;
        result[status] = (result[status] || 0) + 1;
        return result;
      }, {}),
    [items],
  );
  const totalPages = Math.max(1, Math.ceil(visible.length / 20));
  const currentPage = Math.min(page, totalPages);
  const pageItems = visible.slice((currentPage - 1) * 20, currentPage * 20);
  useEffect(() => {
    let frame = 0;
    const followHash = () => {
      const id = embedded
        ? new URLSearchParams(window.location.search).get("request") || ""
        : window.location.hash.slice(1);
      const index = items.findIndex((item) => itemKey(item) === id);
      if (index < 0) return;
      setFilter("ALL");
      setKind("ALL");
      setSearch("");
      setPage(Math.floor(index / 20) + 1);
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() =>
        window.document.getElementById(id)?.scrollIntoView({ block: "start" }),
      );
    };
    followHash();
    window.addEventListener("hashchange", followHash);
    return () => {
      window.removeEventListener("hashchange", followHash);
      window.cancelAnimationFrame(frame);
    };
  }, [items, embedded]);
  useEffect(() => {
    if (!loading)
      window.document
        .getElementById(
          embedded
            ? new URLSearchParams(window.location.search).get("request") || ""
            : window.location.hash.slice(1),
        )
        ?.scrollIntoView({ block: "start" });
  }, [loading, currentPage, embedded]);
  const statusLabel = (status: string) =>
    isPending(status)
      ? t.pending
      : status === "APPROVED"
        ? t.approved
        : status === "REJECTED"
          ? t.rejected
          : status.replace(/_/gu, " ");
  const years = useMemo(
    () =>
      Array.from({ length: new Date().getFullYear() - 2019 }, (_, index) =>
        String(new Date().getFullYear() - index),
      ),
    [],
  );
  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => ({
        value: String(index + 1),
        label: new Intl.DateTimeFormat(translate(locale, "fr-FR", "en-GB"), {
          month: "long",
        }).format(new Date(2026, index, 1)),
      })),
    [locale],
  );
  return (
    <div
      className={
        embedded ? "approvals-shell approvals-embedded" : "approvals-shell"
      }
    >
      {!embedded && (
        <aside
          className="approvals-navigation"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setNavigationOpen(false);
              event.currentTarget
                .querySelector<HTMLButtonElement>(".approvals-menu-toggle")
                ?.focus();
            }
          }}
        >
          <a className="approvals-brand" href="/">
            {branding.logoDataUrl ? (
              <img src={branding.logoDataUrl} alt="" />
            ) : (
              <Icon name="shield" />
            )}
            <strong>{branding.title}</strong>
          </a>
          <button
            type="button"
            className="approvals-menu-toggle"
            aria-expanded={navigationOpen}
            aria-controls="approvals-navigation-links"
            onClick={() => setNavigationOpen(!navigationOpen)}
          >
            <Icon name="menu" /> {n.menu}
          </button>
          <nav
            id="approvals-navigation-links"
            aria-label={n.menu}
            className={navigationOpen ? "is-open" : ""}
          >
            <a href="/">
              <Icon name="home" />
              {n.portal}
            </a>
            <a href="/explorer">
              <Icon name="documents" />
              {n.documents}
            </a>
            <a href="/approvals" aria-current="page">
              <Icon name="check" />
              {t.title}
              <span>{counts.PENDING || 0}</span>
            </a>
            {viewer.isAdmin && (
              <>
                <a href="/admin">
                  <Icon name="shield" />
                  {n.administration}
                </a>
                <a href="/admin#governance">
                  <Icon name="audit" />
                  {n.governance}
                </a>
              </>
            )}
            {!viewer.isAdmin && viewer.isModerator && (
              <a href="/moderator">
                <Icon name="shield" />
                {n.moderator}
              </a>
            )}
          </nav>
        </aside>
      )}
      <Content className="approvals-panel">
        {!embedded && (
          <div className="approvals-topbar">
            <a href="/">{n.portal}</a>
            <div className="approvals-account">
              <div
                className="approvals-languages"
                role="group"
                aria-label={n.language}
              >
                {(branding.languages?.enabled || ["fr", "en", "es", "sk"]).map(
                  (language) => (
                    <button
                      type="button"
                      key={language}
                      aria-pressed={language === locale}
                      onClick={() => changeLocale(language)}
                    >
                      {language.toUpperCase()}
                    </button>
                  ),
                )}
              </div>
              {viewer.username && <span>{viewer.username}</span>}
            </div>
          </div>
        )}
        <div className="approvals-heading">
          <div>
            <span className="approvals-eyebrow">{branding.title}</span>
            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>
          <button
            className="approvals-refresh"
            type="button"
            disabled={!!busy || loading}
            onClick={() => void reload()}
          >
            <Icon name="sync" />
            {t.refresh}
          </button>
        </div>
        <div className="approvals-kind" role="group" aria-label={n.all}>
          {(["ALL", "REVIEW", "APPROVAL"] as const).map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={kind === value}
              onClick={() => {
                setKind(value);
                setPage(1);
              }}
            >
              {value === "ALL"
                ? n.all
                : value === "REVIEW"
                  ? n.reviews
                  : n.approvals}
              <span>
                {value === "ALL"
                  ? items.length
                  : items.filter((item) =>
                      value === "REVIEW" ? item.review : !item.review,
                    ).length}
              </span>
            </button>
          ))}
        </div>
        <div className="approval-summary" aria-label={t.title}>
          {(["PENDING", "APPROVED", "REJECTED"] as const).map((status) => (
            <button
              key={status}
              type="button"
              className={filter === status ? "selected" : ""}
              aria-pressed={filter === status}
              onClick={() => changeFilter(status)}
            >
              <span>{statusLabel(status)}</span>
              <strong>{counts[status] || 0}</strong>
            </button>
          ))}
        </div>
        <div className="approval-toolbar">
          <label className="approvals-search">
            <span>{n.search}</span>
            <input
              type="search"
              value={search}
              placeholder={n.search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <div className="approval-period">
            <label>
              {t.period}
              <select
                disabled={!!busy}
                value={year}
                aria-label={t.year}
                onChange={(e) => setYear(e.target.value)}
              >
                {years.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t.month}
              <select
                disabled={!!busy}
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              >
                <option value="ALL">{t.allMonths}</option>
                {months.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div>
            <label>
              {t.status}
              <select
                value={filter}
                onChange={(e) => changeFilter(e.target.value)}
              >
                <option value="ALL">{t.all}</option>
                <option value="PENDING">{t.pending}</option>
                <option value="APPROVED">{t.approved}</option>
                <option value="REJECTED">{t.rejected}</option>
              </select>
            </label>
          </div>
        </div>
        <p className="approval-result-count" role="status">
          {visible.length} {t.requests}
        </p>
        {error && (
          <p className="admin-alert error" role="alert">
            {error}
          </p>
        )}
        {loading ? (
          <p role="status">{t.loading}</p>
        ) : (
          <section className="approvals-list">
            {!visible.length && <p className="approvals-empty">{t.none}</p>}
            {pageItems.map((item) => (
              <article
                className="approval-card"
                key={itemKey(item)}
                id={itemKey(item)}
              >
                <div>
                  <strong>
                    {item.review
                      ? item.targetId
                      : item.operation === "BROAD_PRIVILEGE"
                        ? n.privilege
                        : item.operation === "PERMANENT_DELETE"
                          ? n.deletion
                          : item.operation.replace(/_/gu, " ")}
                  </strong>
                  <span
                    className={`approval-status ${item.status.toLowerCase()}`}
                  >
                    {statusLabel(item.status)}
                  </span>
                </div>
                <span className="approval-target">
                  {item.review
                    ? t.review
                    : `${item.targetType.replace(/_/gu, " ")}: ${item.targetId}`}
                </span>
                <p>{item.reason}</p>
                {item.details && (
                  <RequestedChange details={item.details} locale={locale} />
                )}
                {item.dueAt && (
                  <small className="approval-due">
                    {t.due}: {date(item.dueAt)}
                  </small>
                )}
                <details className="approval-metadata">
                  <summary>{n.details}</summary>
                  <dl className="approval-details">
                    <div>
                      <dt>{t.requested}</dt>
                      <dd>{item.requestedBy}</dd>
                    </div>
                    <div>
                      <dt>{item.review ? t.due : t.history}</dt>
                      <dd>
                        {date(
                          item.review && item.dueAt
                            ? item.dueAt
                            : item.createdAt,
                        )}
                      </dd>
                    </div>
                    {item.review && (
                      <>
                        <div>
                          <dt>{t.reviewer}</dt>
                          <dd>{item.reviewer || "-"}</dd>
                        </div>
                        <div>
                          <dt>{t.approver}</dt>
                          <dd>{item.approver || "-"}</dd>
                        </div>
                      </>
                    )}
                  </dl>
                </details>
                {item.approvedBy && (
                  <p className="approval-decision">
                    <strong>{t.decided}:</strong> {item.approvedBy}
                    {item.approvedAt && ` · ${date(item.approvedAt)}`}
                  </p>
                )}
                <ApprovalValidity expiresAt={item.expiresAt} locale={locale} />
                {isPending(item.status) &&
                  item.dueAt &&
                  new Date(item.dueAt).getTime() < now && (
                    <p className="approval-overdue">
                      {translate(locale, "En retard", "Overdue")}
                    </p>
                  )}
                {item.slug && (
                  <div className="approval-document-actions">
                    <a
                      className="approval-document-link"
                      href={`/documents/${encodeURIComponent(item.slug)}`}
                    >
                      {t.open}
                    </a>
                    {item.review &&
                      item.canDecide &&
                      isPending(item.status) && (
                        <button
                          type="button"
                          className="approval-review-toggle"
                          aria-expanded={expandedDecision === itemKey(item)}
                          aria-controls={`decision-${itemKey(item)}`}
                          onClick={() =>
                            setExpandedDecision(
                              expandedDecision === itemKey(item)
                                ? null
                                : itemKey(item),
                            )
                          }
                        >
                          <Icon name="check" />
                          {n.decide}
                        </button>
                      )}
                  </div>
                )}
                {["PENDING", "IN_REVIEW"].includes(item.status) &&
                  item.canDecide && (
                    <>
                      <p className="approval-action-note">{t.pendingAction}</p>
                      <div
                        id={`decision-${itemKey(item)}`}
                        hidden={
                          !!item.review && expandedDecision !== itemKey(item)
                        }
                      >
                        {item.review && (
                          <label>
                            {t.comment}
                            <textarea
                              disabled={!!busy}
                              placeholder={t.commentHint}
                              maxLength={1000}
                              value={comments[itemKey(item)] || ""}
                              onChange={(e) =>
                                setComments((current) => ({
                                  ...current,
                                  [itemKey(item)]: e.target.value,
                                }))
                              }
                            />
                          </label>
                        )}
                        <div className="button-row">
                          <button
                            type="button"
                            disabled={
                              !!busy ||
                              (!!item.review &&
                                (comments[itemKey(item)]?.trim().length || 0) <
                                  3)
                            }
                            onClick={() => {
                              if (window.confirm(t.confirmApprove))
                                void decide(item, "APPROVED");
                            }}
                          >
                            <Icon name="check" /> {t.approve}
                          </button>
                          <button
                            type="button"
                            className="danger"
                            disabled={
                              !!busy ||
                              (!!item.review &&
                                (comments[itemKey(item)]?.trim().length || 0) <
                                  3)
                            }
                            onClick={() => {
                              if (window.confirm(t.confirmReject))
                                void decide(item, "REJECTED");
                            }}
                          >
                            <Icon name="close" /> {t.reject}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                {["PENDING", "IN_REVIEW"].includes(item.status) &&
                  !item.canDecide && (
                    <p className="approval-readonly">{t.cannotDecide}</p>
                  )}
              </article>
            ))}
          </section>
        )}
        {!loading && totalPages > 1 && (
          <nav
            className="document-pagination"
            aria-label={translate(
              locale,
              "Pagination des demandes",
              "Request pagination",
            )}
          >
            <button
              type="button"
              disabled={!!busy || currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              {translate(locale, "Précédent", "Previous")}
            </button>
            <span aria-live="polite">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={!!busy || currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              {translate(locale, "Suivant", "Next")}
            </button>
          </nav>
        )}
      </Content>
    </div>
  );
}
