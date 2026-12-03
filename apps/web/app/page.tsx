"use client";
import { fetchWithTimeout as fetch } from "./http-client";
import { responseMessage } from "./request-errors";
import {
  documentFileAccept,
  translationFields,
} from "./moderator/document-model";
import {
  CustomMetadataFields,
  metadataLabel,
  metadataDisplayValue,
  metadataKeywords,
} from "./document-metadata-fields";
import { uploadAttempt, type UploadAttempt } from "./upload-attempt";
import {
  normalizePdfPage,
  parsePdfProgress,
  type PdfZoom,
} from "./pdf-progress";
import { copyDocumentLink, documentShareUrl } from "./document-share";
import {
  DocumentSearchFields,
  readDocumentSearchFields,
} from "./document-management";
import {
  documentLabel,
  metadataFilterKeys,
  readMetadataFilters,
  type MetadataFilters,
} from "./document-management-copy";

import { localizedPair, translate } from "./i18n/translate";
import { DocumentGedPanel } from "./document-ged-panel";
import { PersonalQuestionnaires } from "./forms/personal-questionnaires";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  getCachedPortalIdentity,
  getPortalIdentity,
  loginDestination,
  SessionError,
  type SessionFailure,
} from "./auth-session";
import { Icon } from "./icons";
import { portalCatalog as copy } from "./i18n/catalogs";
import type { Locale, DocumentLocale } from "./i18n/locale";
import { interfaceLocales, isLocale } from "./i18n/locale";
import {
  LanguageButtons,
  LanguageSelect,
  ProfileLanguage,
  useLanguageSettings,
  languageUi,
} from "./language-controls";
import { useInterfaceLocale } from "./i18n/use-locale";
import { useBranding } from "./branding";
import { ArticlesSection } from "./articles";
import { SensitiveShare } from "./sensitive-share";
import { SharedWithMe } from "./shared-with-me";
import { ExternalLinkEditor } from "./external-link-editor";
import { ExternalDocumentLink } from "./external-document-link";
import { documentStatusLabel } from "./document-status";
import { publicationSummary } from "./publication-summary";
import {
  DocumentSourceChoice,
  ExternalSourceFields,
} from "./document-source-fields";
import { prepareBrandLogo } from "./branding";
import {
  SensitiveDepositOption,
  SensitivityToggle,
} from "./sensitive-controls";
import { StorageSelect } from "./storage-select";
import dynamic from "next/dynamic";

const ExcelReader = dynamic(
  () => import("./excel-reader").then((module) => module.ExcelReader),
  { ssr: false },
);
const PdfPreview = dynamic(
  () => import("./pdf-preview").then((module) => module.PdfPreview),
  { ssr: false },
);

const preferenceCopy = {
  fr: {
    view: "Vue par défaut",
    saved: "Préférences enregistrées.",
    failed: "Échec de l’enregistrement. Réessayez.",
    reset: "Rétablir les préférences par défaut",
  },
  en: {
    view: "Default view",
    saved: "Preferences saved.",
    failed: "Unable to save preferences. Try again.",
    reset: "Restore default preferences",
  },
  es: {
    view: "Vista predeterminada",
    saved: "Preferencias guardadas.",
    failed: "No se pudieron guardar las preferencias. Inténtelo de nuevo.",
    reset: "Restaurar preferencias predeterminadas",
  },
  sk: {
    view: "Predvolené zobrazenie",
    saved: "Predvoľby boli uložené.",
    failed: "Predvoľby sa nepodarilo uložiť. Skúste to znova.",
    reset: "Obnoviť predvolené nastavenia",
  },
};

function ReaderInformation({
  summary,
  children,
}: {
  summary: string;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(
    () =>
      typeof window === "undefined" ||
      !window.matchMedia("(max-width: 640px)").matches,
  );
  return (
    <details
      className="document-reader-information"
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary>{summary}</summary>
      {children}
    </details>
  );
}

type ViewMode = "list" | "grid";
type DocumentSort = "recent" | "popular";
type WatermarkPosition = "HEADER" | "CENTER" | "FOOTER";
type SpacePermissions = {
  showMenu: boolean;
  read: boolean;
  search: boolean;
  preview: boolean;
  download: boolean;
  upload: boolean;
  edit: boolean;
  publish: boolean;
  archive: boolean;
};
type Space = {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  permissions?: SpacePermissions;
  categories: Category[];
  accessExplanation?: { type: string; groups: string[] };
};
type Category = {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  spaceId: string;
  parentId?: string | null;
  documentCount?: number;
};

type CategoryTreeItem = Category & { depth: number };

const populatedCategories = (space: Space): CategoryTreeItem[] => {
  const children = new Map<string | null, Category[]>();
  const categories = space.categories || [];
  const categoryIds = new Set(categories.map((category) => category.id));
  for (const category of categories) {
    const parentId =
      category.parentId && categoryIds.has(category.parentId)
        ? category.parentId
        : null;
    children.set(parentId, [...(children.get(parentId) || []), category]);
  }
  const result: CategoryTreeItem[] = [];
  const append = (
    category: Category,
    depth: number,
    trail = new Set<string>(),
  ) => {
    if (trail.has(category.id)) return;
    const nextTrail = new Set(trail).add(category.id);
    result.push({ ...category, depth });
    for (const child of children.get(category.id) || [])
      append(child, depth + 1, nextTrail);
  };
  for (const root of children.get(null) || []) append(root, 0);
  return result;
};

const paginationItems = (
  current: number,
  total: number,
): Array<number | "ellipsis"> => {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  return [...pages]
    .filter((item) => item >= 1 && item <= total)
    .sort((left, right) => left - right)
    .flatMap((item, index, values) =>
      index && item - values[index - 1] > 1
        ? ["ellipsis" as const, item]
        : [item],
    );
};
type Translation = {
  locale: string;
  title: string;
  description?: string | null;
};
type Version = {
  id: string;
  locale: string;
  version: number;
  versionMajor?: number;
  versionMinor?: number;
  createdAt: string;
  changeSummary?: string | null;
  changeDetails?: {
    added?: string[];
    removed?: string[];
    modified?: Array<{ before: string; after: string }>;
  } | null;
  storedFile: {
    mimeType: string;
    originalName: string;
    size: string | number;
    sha256?: string;
  };
};
type ReviewEvidence = {
  id: string;
  owner: string;
  reviewer: string;
  approver: string;
  decisionComment: string | null;
  decidedBy: string | null;
  decidedAt: string;
  dueAt: string;
  version: { locale: string; version: number } | null;
};
function ExternalThumbnail({
  id,
  fallback = "URL",
}: {
  id: string;
  fallback?: string;
}) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <>{fallback}</>
  ) : (
    <img
      src={`/api/documents/${encodeURIComponent(id)}/thumbnail`}
      alt=""
      width={32}
      height={32}
      loading="lazy"
      style={{ objectFit: "cover", borderRadius: 4 }}
      onError={() => setFailed(true)}
    />
  );
}

type PortalDocument = {
  metadata?: Record<string, string>;
  externalUrl?: string | null;
  updatedAt?: string;
  id: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED" | "QUARANTINED";
  sensitive: boolean;
  watermarkPosition: WatermarkPosition;
  publishedAt: string;
  viewCount: number;
  downloadCount: number;
  favorite: boolean;
  space: Space;
  category: { id: string; slug: string; nameFr: string; nameEn: string } | null;
  translations: Translation[];
  versions: Version[];
  reviews: ReviewEvidence[];
  permissions: {
    preview: boolean;
    download: boolean;
    upload: boolean;
    edit: boolean;
    publish: boolean;
    archive: boolean;
  };
};
type ReadingListEntry = {
  id: string;
  slug: string;
  title: string;
  version: number | null;
  addedAt: string;
};
type UserDocumentReport = {
  id: string;
  reason: string;
  message: string | null;
  status: string;
  resolutionComment: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  document: { slug: string; translations: Translation[] };
};
type PaginatedDocuments = {
  items: PortalDocument[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};
type PublishedIncidentReport = {
  id: string;
  year: number;
  totalIncidents: number;
  criticalIncidents: number;
  resolvedIncidents: number;
  summary: string;
  lessonsLearned: string | null;
  updatedAt: string;
};
type Identity = {
  displayName: string;
  username: string;
  isAdmin: boolean;
  isModerator?: boolean;
  locale: Locale | null;
  preferences?: {
    viewMode: ViewMode;
    density: "comfortable" | "compact";
    textScale: number;
    highContrast: boolean;
    reducedMotion: boolean;
  };
  authentication: {
    source: string;
    ssoConnected: boolean;
    sessionExpiresAt: string | null;
    loginUrl: string | null;
    logoutUrl: string | null;
    diagnostics: {
      groupCount: number;
      matchedGroups?: string[];
      mappedSpaceCount: number;
      administrator: boolean;
      administratorAccount: boolean;
    };
  };
  spaces: Space[];
};
type UserActivity = {
  action: string;
  occurredAt: string;
  document: { id: string; translations: Translation[] };
};
type SavedSearch = {
  id: string;
  name: string;
  filters: Record<string, string>;
};
type UserNotification = {
  id: string;
  title: string;
  message: string;
  mandatory: boolean;
  readAt: string | null;
  acknowledgedAt: string | null;
  createdAt: string;
};
type UserAccessRequest = {
  id: string;
  spaceId: string;
  status: string;
  justification: string;
  decision?: string | null;
  requestedUntil?: string | null;
  createdAt: string;
};
type DocumentUpdates = {
  since: string;
  count: number;
  documents: Array<{
    id: string;
    updatedAt: string;
    translations: Translation[];
  }>;
};

const wordMime =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const excelMime =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const pptMime =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

function fileLabel(mimeType?: string) {
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType === wordMime) return "DOCX";
  if (mimeType === excelMime) return "XLSX";
  if (mimeType?.startsWith("image/")) return "IMG";
  if (mimeType === pptMime) return "PPTX";
  if (mimeType === "text/plain") return "TXT";
  if (mimeType === "text/csv") return "CSV";
  return "FILE";
}

function SensitiveWatermark({ position }: { position: WatermarkPosition }) {
  return (
    <span
      className={`sensitive-watermark ${position.toLowerCase()}`}
      aria-hidden="true"
    >
      SENSITIVE DOCUMENT
    </span>
  );
}

function OfficePreview({
  url,
  mimeType,
  locale,
}: {
  url: string;
  mimeType: string;
  locale: Locale;
}) {
  return mimeType === excelMime ? (
    <ExcelReader url={url} locale={locale} />
  ) : (
    <WordPreview url={url} locale={locale} />
  );
}

function WordPreview({ url, locale }: { url: string; locale: Locale }) {
  const t = copy[locale];
  const [text, setText] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [truncated, setTruncated] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    setText("");
    setTruncated(false);
    void fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("preview");
        const arrayBuffer = await response.arrayBuffer();
        const mammoth = await import("mammoth");
        const result = await mammoth.extractRawText({ arrayBuffer });
        if (controller.signal.aborted) return;
        setTruncated(result.value.length > 200_000);
        setText(result.value.slice(0, 200_000));
        setState("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, [url]);
  if (state === "loading")
    return <p className="loading-state">{t.previewLoading}</p>;
  if (state === "error") return <p className="error-state">{t.previewError}</p>;
  return (
    <div className="office-preview" aria-label={t.readonly}>
      <strong className="readonly-label">{t.readonly}</strong>
      <pre>{text}</pre>
      {truncated && <small>{t.truncated}</small>}
    </div>
  );
}

function PortalContentSkeleton({ label }: { label: string }) {
  return (
    <div className="portal-content-skeleton" role="status" aria-label={label}>
      <span />
      <span />
      <span />
    </div>
  );
}

const documentLocales = (document: PortalDocument): Locale[] =>
  [
    ...new Set(
      (document.externalUrl && !document.versions.length
        ? document.translations
        : document.versions
      ).map((item) => item.locale),
    ),
  ].filter(isLocale);

const versionLabel = (version: Version) =>
  `${version.versionMajor ?? version.version}.${version.versionMinor ?? 0}`;

const titleFor = (document: PortalDocument, locale: Locale) =>
  document.translations.find((translation) => translation.locale === locale)
    ?.title ||
  document.translations[0]?.title ||
  document.id;

const accessRequestStatus = (status: string, locale: Locale) => {
  const labels: Record<string, [string, string]> = {
    PENDING: ["En attente", "Pending"],
    APPROVED: ["Approuvée", "Approved"],
    REJECTED: ["Refusée", "Rejected"],
  };
  const label = labels[status.toUpperCase()];
  return label ? localizedPair(locale, label) : status;
};

const openedReviewLabel = (approved: boolean, locale: Locale) =>
  approved
    ? translate(locale, "Revue approuvée", "Approved review")
    : translate(locale, "Aucune revue approuvée", "No approved review");

function DocumentRows({
  documents,
  locale,
  selectedLocales,
  onLocale,
  onOpen,
  onEdit,
  onNewVersion,
  onTransition,
  onDelete,
  onFavorite,
  viewMode = "list",
}: {
  documents: PortalDocument[];
  locale: Locale;
  selectedLocales: Record<string, Locale>;
  onLocale: (id: string, locale: Locale) => void;
  onOpen: (document: PortalDocument) => void;
  onEdit: (document: PortalDocument) => void;
  onNewVersion: (document: PortalDocument) => void;
  onTransition: (
    document: PortalDocument,
    action: "publish" | "archive" | "restore",
  ) => void;
  onDelete: (document: PortalDocument) => void;
  onFavorite: (document: PortalDocument) => void;
  viewMode?: ViewMode;
}) {
  const t = copy[locale];
  if (documents.length === 0)
    return (
      <div className="empty-state" role="status">
        <Icon name="folder" />
        <strong>{t.empty}</strong>
        <span>{t.emptyHint}</span>
      </div>
    );
  return (
    <section
      className={`documents ${viewMode === "grid" ? "document-grid" : "document-list"}`}
    >
      {viewMode === "list" && (
        <div className="document-list-header" aria-hidden="true">
          <span>{translate(locale, "Type", "Type")}</span>
          <span>{translate(locale, "Titre", "Title")}</span>
          <span>{translate(locale, "Espace", "Section")}</span>
          <span>{translate(locale, "Catégorie", "Category")}</span>
          <span>{translate(locale, "Version", "Version")}</span>
          <span>{translate(locale, "État", "Status")}</span>
          <span>{translate(locale, "Mis à jour", "Updated")}</span>
          <span>{translate(locale, "Langue", "Language")}</span>
          <span>{translate(locale, "Actions", "Actions")}</span>
        </div>
      )}
      {documents.map((document) => {
        const available = documentLocales(document);
        const selected = available.includes(selectedLocales[document.id])
          ? selectedLocales[document.id]
          : available.includes(locale)
            ? locale
            : available[0];
        const translation = document.translations.find(
          (item) => item.locale === selected,
        );
        const documentTitle = translation?.title || titleFor(document, locale);
        const selectedVersion =
          document.versions.find((version) => version.locale === selected) ||
          document.versions[0];
        return (
          <div className="document" key={document.id}>
            <span className="file">
              {document.externalUrl ? (
                <ExternalThumbnail
                  id={document.id}
                  fallback={
                    document.versions[0]
                      ? fileLabel(document.versions[0].storedFile.mimeType)
                      : "URL"
                  }
                />
              ) : (
                fileLabel(document.versions[0]?.storedFile.mimeType)
              )}
            </span>
            <button
              className="document-title"
              title={documentTitle}
              onClick={() => onOpen(document)}
            >
              {documentTitle}
            </button>
            <span className="document-space">
              {locale === "fr" ? document.space.nameFr : document.space.nameEn}
            </span>
            <span className="category">
              {document.category
                ? locale === "fr"
                  ? document.category.nameFr
                  : document.category.nameEn
                : translate(locale, "Sans catégorie", "No category")}
            </span>
            <details className="document-version-details">
              <summary className="document-version-badge">
                {selectedVersion
                  ? `v${versionLabel(selectedVersion)}`
                  : document.externalUrl
                    ? translate(locale, "Lien", "Link")
                    : "—"}
              </summary>
              <div>
                <strong>
                  {document.externalUrl && !selectedVersion
                    ? translate(
                        locale,
                        "Gérée à la source",
                        "Managed at source",
                      )
                    : translate(locale, "Version publiée", "Published version")}
                </strong>
                <span>
                  {selectedVersion?.createdAt
                    ? new Date(selectedVersion.createdAt).toLocaleString(locale)
                    : "—"}
                </span>
                {selectedVersion?.changeSummary && (
                  <span>{selectedVersion.changeSummary}</span>
                )}
                <span>
                  {openedReviewLabel(document.reviews.length > 0, locale)}
                </span>
                {selectedVersion?.storedFile.sha256 && (
                  <code title={selectedVersion.storedFile.sha256}>
                    {selectedVersion.storedFile.sha256.slice(0, 12)}…
                  </code>
                )}
              </div>
            </details>
            <span
              className={`document-status status-${document.status.toLowerCase()}`}
            >
              {documentStatusLabel(locale, document.status)}
            </span>
            <span className="document-updated">
              {selectedVersion?.createdAt
                ? new Date(selectedVersion.createdAt).toLocaleDateString(locale)
                : "—"}
            </span>
            <span className="locales">
              {interfaceLocales
                .filter((item) => available.includes(item))
                .map((item) =>
                  document.externalUrl && !document.versions.length ? (
                    <span className="document-language-label" key={item}>
                      {item.toUpperCase()}
                    </span>
                  ) : (
                    <button
                      className={selected === item ? "selected" : ""}
                      disabled={!available.includes(item)}
                      title={
                        !available.includes(item) ? t.unavailable : undefined
                      }
                      onClick={() => onLocale(document.id, item)}
                      key={item}
                    >
                      {item.toUpperCase()}
                    </button>
                  ),
                )}
            </span>
            <span className="document-row-actions">
              <button
                type="button"
                className="favorite-toggle"
                aria-pressed={document.favorite}
                aria-label={
                  document.favorite ? t.removeFavorite : t.addFavorite
                }
                title={document.favorite ? t.removeFavorite : t.addFavorite}
                onClick={() => onFavorite(document)}
              >
                <span aria-hidden="true">{document.favorite ? "★" : "☆"}</span>
              </button>
              <button
                className="document-open"
                onClick={() => onOpen(document)}
                disabled={!document.permissions.preview}
              >
                {t.open}
              </button>
              {selectedVersion && selected && document.permissions.download && (
                <a
                  className="download"
                  href={`/api/documents/${document.id}/download?locale=${selected}`}
                  aria-label={t.download}
                  title={t.download}
                >
                  <Icon name="download" />
                </a>
              )}
              {(document.permissions.edit ||
                document.permissions.publish ||
                document.permissions.archive) && (
                <span
                  className="document-manage-actions"
                  aria-label={t.permissionsGranted}
                >
                  {document.permissions.edit && (
                    <button type="button" onClick={() => onEdit(document)}>
                      {t.edit}
                    </button>
                  )}
                  {document.permissions.edit && selectedVersion && (
                    <button
                      type="button"
                      onClick={() => onNewVersion(document)}
                    >
                      {translate(locale, "Nouvelle version", "New version")}
                    </button>
                  )}
                  {document.permissions.publish &&
                    document.status !== "PUBLISHED" && (
                      <button
                        type="button"
                        onClick={() => onTransition(document, "publish")}
                      >
                        {t.publish}
                      </button>
                    )}
                  {document.permissions.archive &&
                    document.status !== "ARCHIVED" && (
                      <button
                        type="button"
                        onClick={() => onTransition(document, "archive")}
                      >
                        {t.archive}
                      </button>
                    )}
                  {document.permissions.archive &&
                    document.status === "ARCHIVED" && (
                      <button
                        type="button"
                        onClick={() => onTransition(document, "restore")}
                      >
                        {t.restore}
                      </button>
                    )}
                  {document.permissions.archive && (
                    <button
                      type="button"
                      className="danger"
                      onClick={() => onDelete(document)}
                    >
                      {translate(locale, "Supprimer", "Delete")}
                    </button>
                  )}
                </span>
              )}
            </span>
          </div>
        );
      })}
    </section>
  );
}

export function Portal({
  explorerMode = false,
  reportsMode = false,
  initialDocumentId,
  initialDocumentSlug,
}: {
  explorerMode?: boolean;
  reportsMode?: boolean;
  initialDocumentId?: string;
  initialDocumentSlug?: string;
}) {
  const branding = useBranding();
  const router = useRouter();
  const [locale, setLocale] = useInterfaceLocale();
  const languageSettings = useLanguageSettings();
  const [identity, setIdentity] = useState<Identity | null>(() =>
    getCachedPortalIdentity<Identity>(),
  );
  const [query, setQuery] = useState("");
  const [searchOptionsOpen, setSearchOptionsOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [space, setSpace] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [documentFormat, setDocumentFormat] = useState("");
  const [metadataSearch, setMetadataSearch] = useState<MetadataFilters>({});
  const [documentLanguage, setDocumentLanguage] = useState("");
  const [documentSensitivity, setDocumentSensitivity] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [documents, setDocuments] = useState<PortalDocument[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selectedLocales, setSelectedLocales] = useState<
    Record<string, Locale>
  >({});
  const [opened, setOpened] = useState<PortalDocument | null>(null);
  const [reporting, setReporting] = useState<PortalDocument | null>(null);
  const [reportReason, setReportReason] = useState<
    "OUTDATED" | "INCORRECT" | "SENSITIVE" | "OTHER"
  >("OUTDATED");
  const [reportMessage, setReportMessage] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState("");
  const [copiedDocumentId, setCopiedDocumentId] = useState<string | null>(null);
  const [linkCopyFallback, setLinkCopyFallback] = useState<{
    id: string;
    url: string;
  } | null>(null);
  const [securityReportOpen, setSecurityReportOpen] = useState(false);
  const [securityReportFeedback, setSecurityReportFeedback] = useState("");
  const [editing, setEditing] = useState<PortalDocument | null>(null);
  const [versioning, setVersioning] = useState<PortalDocument | null>(null);
  const uploadRetry = useRef<UploadAttempt | null>(null);
  const uploadInFlight = useRef(false);
  const [editVersionId, setEditVersionId] = useState("");
  const [editLocale, setEditLocale] = useState<DocumentLocale>("fr");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMetadata, setEditMetadata] = useState<Record<string, string>>({});
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositExternal, setDepositExternal] = useState(false);
  const [actionError, setActionError] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [accessRefreshing, setAccessRefreshing] = useState(false);
  const [accessRefreshMessage, setAccessRefreshMessage] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [personalSection, setPersonalSection] = useState<
    | "reading"
    | "recent"
    | "searches"
    | "access"
    | "reports"
    | "notifications"
    | "preferences"
    | "questionnaires"
  >("recent");
  const [readingList, setReadingList] = useState<ReadingListEntry[]>([]);
  const [activities, setActivities] = useState<UserActivity[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [accessRequests, setAccessRequests] = useState<UserAccessRequest[]>([]);
  const [documentReports, setDocumentReports] = useState<UserDocumentReport[]>(
    [],
  );
  const [updates, setUpdates] = useState<DocumentUpdates | null>(null);
  const [density, setDensity] = useState<"comfortable" | "compact">(
    "comfortable",
  );
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [textScale, setTextScale] = useState(100);
  const [highContrast, setHighContrast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [preferenceResult, setPreferenceResult] = useState<
    "saved" | "failed" | null
  >(null);
  const preferenceSaveInFlight = useRef(false);
  useEffect(() => {
    if (
      new URLSearchParams(window.location.search).get("workspace") ===
      "preferences"
    ) {
      setPersonalSection("preferences");
      setToolsOpen(true);
    }
  }, []);
  const [documentSort, setDocumentSort] = useState<DocumentSort>("recent");
  const [viewerExpanded, setViewerExpanded] = useState(false);
  const [pdfZoom, setPdfZoom] = useState<PdfZoom>("page-width");
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfPageCount, setPdfPageCount] = useState<number | null>(null);
  const pdfProgressVersion = useRef<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [authenticationFailure, setAuthenticationFailure] =
    useState<SessionFailure | null>(null);
  const [authenticationAttempt, setAuthenticationAttempt] = useState(0);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const navigationToggleRef = useRef<HTMLButtonElement>(null);
  const [expandedSpaces, setExpandedSpaces] = useState<Set<string>>(
    () => new Set(),
  );
  const [categoryPages, setCategoryPages] = useState<Record<string, number>>(
    {},
  );
  const [spacePage, setSpacePage] = useState(1);
  const [incidentReports, setIncidentReports] = useState<
    PublishedIncidentReport[]
  >([]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const documentsLoadedRef = useRef(false);
  const documentRequestRef = useRef(0);
  const reloadDocumentsRef = useRef<
    ((signal?: AbortSignal) => Promise<void>) | null
  >(null);
  const initialDocumentReferenceRef = useRef<string | null>(null);

  const closeDocument = useCallback(() => {
    setViewerExpanded(false);
    setOpened(null);
    setCopiedDocumentId(null);
    setLinkCopyFallback(null);
    window.history.replaceState(null, "", "/explorer");
  }, []);

  useEffect(() => {
    const modalOpen = Boolean(
      helpOpen ||
        sessionExpired ||
        toolsOpen ||
        opened ||
        reporting ||
        securityReportOpen ||
        editing ||
        depositOpen,
    );
    if (!modalOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      const dialogs = document.querySelectorAll<HTMLElement>(
        '[role="dialog"], [role="alertdialog"]',
      );
      const dialog = dialogs.item(dialogs.length - 1);
      const firstControl = dialog?.querySelector<HTMLElement>(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      firstControl?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      const dialogs = document.querySelectorAll<HTMLElement>(
        '[role="dialog"], [role="alertdialog"]',
      );
      const dialog = dialogs.item(dialogs.length - 1);
      if (!dialog) return;
      if (event.key === "Escape" && !sessionExpired) {
        event.preventDefault();
        if (reporting) setReporting(null);
        else if (editing) setEditing(null);
        else if (depositOpen) setDepositOpen(false);
        else if (opened) closeDocument();
        else if (toolsOpen) setToolsOpen(false);
        else if (helpOpen) setHelpOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((control) => control.getClientRects().length > 0);
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      window.requestAnimationFrame(() => {
        if (
          previousFocus?.isConnected &&
          previousFocus !== document.body &&
          previousFocus.tabIndex >= 0 &&
          previousFocus.getClientRects().length > 0
        ) {
          previousFocus.focus();
        } else {
          document.querySelector<HTMLElement>(".account-button")?.focus();
        }
      });
    };
  }, [
    depositOpen,
    editing,
    helpOpen,
    opened,
    reporting,
    securityReportOpen,
    sessionExpired,
    toolsOpen,
    closeDocument,
  ]);

  useEffect(() => {
    if (!space) return;
    setExpandedSpaces((current) => {
      if (current.has(space)) return current;
      return new Set([...current, space]);
    });
  }, [space]);

  const loadDocuments = useCallback(
    async (signal?: AbortSignal) => {
      const request = ++documentRequestRef.current;
      if (documentsLoadedRef.current) setRefreshing(true);
      else setLoading(true);
      setLoadError(false);
      const parameters = new URLSearchParams();
      for (const [key, value] of Object.entries(metadataSearch))
        if (value) parameters.set(key, value);
      if (query.trim()) parameters.set("q", query.trim());
      if (category) parameters.set("categoryId", category);
      if (space) parameters.set("space", space);
      if (favoritesOnly) parameters.set("favorites", "true");
      if (documentFormat) parameters.set("format", documentFormat);
      if (documentLanguage) parameters.set("locale", documentLanguage);
      if (documentSensitivity) parameters.set("sensitive", documentSensitivity);
      parameters.set("sort", documentSort);
      parameters.set("page", String(page));
      parameters.set("limit", "20");
      try {
        const response = await fetch(`/api/documents?${parameters}`, {
          signal,
        });
        if (!response.ok) throw new Error("documents");
        const result = (await response.json()) as PaginatedDocuments;
        if (signal?.aborted || request !== documentRequestRef.current) return;
        setDocuments(result.items);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        if (result.page !== page) {
          setPage(result.page);
          const currentUrl = new URL(window.location.href);
          if (result.page > 1)
            currentUrl.searchParams.set("page", String(result.page));
          else currentUrl.searchParams.delete("page");
          window.history.replaceState(
            null,
            "",
            `${currentUrl.pathname}${currentUrl.search}`,
          );
        }
      } catch (error) {
        if (
          request === documentRequestRef.current &&
          (error as Error).name !== "AbortError"
        )
          setLoadError(true);
      } finally {
        if (!signal?.aborted && request === documentRequestRef.current) {
          documentsLoadedRef.current = true;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      query,
      category,
      space,
      favoritesOnly,
      documentFormat,
      metadataSearch,
      documentLanguage,
      documentSensitivity,
      page,
      documentSort,
    ],
  );

  useEffect(() => {
    reloadDocumentsRef.current = loadDocuments;
  }, [loadDocuments]);

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search);
    setMetadataSearch(readMetadataFilters(parameters));
    const requestedCategory = parameters.get("categoryId");
    const legacyCategory = parameters.get("category");
    const requestedSpace = parameters.get("space");
    const requestedQuery = parameters.get("q");
    const requestedSort = parameters.get("sort");
    const requestedFavorites = parameters.get("favorites") === "true";
    const requestedFormat = parameters.get("format");
    const requestedLanguage = parameters.get("locale");
    const requestedSensitivity = parameters.get("sensitive");
    setPage(Math.max(1, Number(parameters.get("page")) || 1));
    if (requestedCategory) {
      setCategory(requestedCategory);
      setSpace(requestedSpace || "");
    } else if (legacyCategory) {
      setCategory(legacyCategory);
      setSpace(requestedSpace || "");
    }
    if (requestedSpace && !requestedCategory && !legacyCategory) {
      setSpace(requestedSpace);
      setCategory("");
    }
    if (requestedQuery) {
      setQuery(requestedQuery);
    }
    if (requestedSort === "popular") setDocumentSort("popular");
    setFavoritesOnly(requestedFavorites);
    if (["pdf", "docx", "xlsx"].includes(requestedFormat || ""))
      setDocumentFormat(requestedFormat || "");
    if (isLocale(requestedLanguage))
      setDocumentLanguage(requestedLanguage || "");
    if (["true", "false"].includes(requestedSensitivity || ""))
      setDocumentSensitivity(requestedSensitivity || "");
    const savedView = localStorage.getItem("isms-document-view");
    if (savedView === "grid" || savedView === "list") setViewMode(savedView);
  }, []);

  useEffect(() => {
    const closeNavigation = (event: KeyboardEvent) => {
      if (event.key === "Escape" && navigationOpen) {
        setNavigationOpen(false);
        navigationToggleRef.current?.focus();
      }
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement) &&
        !(event.target instanceof HTMLSelectElement)
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", closeNavigation);
    return () => window.removeEventListener("keydown", closeNavigation);
  }, [navigationOpen]);

  useEffect(() => {
    const checkSession = async () => {
      const response = await fetch("/api/me", { cache: "no-store" }).catch(
        () => null,
      );
      if (!response?.ok) {
        setSessionExpired(true);
        return;
      }
      setIdentity((await response.json()) as Identity);
      setSessionExpired(false);
    };
    const timer = window.setInterval(() => void checkSession(), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setAuthenticationFailure(null);
    getPortalIdentity<Identity>({
      force: authenticationAttempt > 0,
      signal: controller.signal,
    })
      .then((currentIdentity) => {
        setIdentity(currentIdentity);
        setViewMode(currentIdentity.preferences?.viewMode || "list");
        setDensity(currentIdentity.preferences?.density || "comfortable");
        setTextScale(currentIdentity.preferences?.textScale || 100);
        setHighContrast(currentIdentity.preferences?.highContrast || false);
        setReducedMotion(currentIdentity.preferences?.reducedMotion || false);
      })
      .catch((error: unknown) => {
        if ((error as Error).name === "AbortError") return;
        const reason =
          error instanceof SessionError ? error.reason : "unavailable";
        if (reason === "unauthorized") {
          window.location.replace(loginDestination());
          return;
        }
        setAuthenticationFailure(reason);
      });
    return () => controller.abort();
  }, [authenticationAttempt]);

  useEffect(() => {
    if (!explorerMode || !identity) return;
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => void loadDocuments(controller.signal),
      query ? 300 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [explorerMode, identity, loadDocuments, query]);

  useEffect(() => {
    if (!identity) return;
    const controller = new AbortController();
    if (reportsMode) {
      setLoading(true);
      setLoadError(false);
    }
    fetch("/api/incident-reports", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("incident-reports");
        setIncidentReports(
          (await response.json()) as PublishedIncidentReport[],
        );
      })
      .catch((error) => {
        if ((error as Error).name !== "AbortError" && reportsMode)
          setLoadError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted && reportsMode) setLoading(false);
      });
    return () => controller.abort();
  }, [identity, reportsMode]);

  const loadUserTools = useCallback(async () => {
    const responses = await Promise.all([
      fetch("/api/user-tools/recent", { cache: "no-store" }),
      fetch("/api/user-tools/updates", { cache: "no-store" }),
      fetch("/api/user-tools/saved-searches", { cache: "no-store" }),
      fetch("/api/user-tools/notifications", { cache: "no-store" }),
      fetch("/api/user-tools/access-requests", { cache: "no-store" }),
      fetch("/api/user-tools/document-reports", { cache: "no-store" }),
    ]);
    if (responses.some((response) => !response.ok)) return;
    const [recent, documentUpdates, searches, notices, requests, reports] =
      await Promise.all(responses.map((response) => response.json()));
    setActivities(recent as UserActivity[]);
    setUpdates(documentUpdates as DocumentUpdates);
    setSavedSearches(searches as SavedSearch[]);
    setNotifications(notices as UserNotification[]);
    setAccessRequests(requests as UserAccessRequest[]);
    setDocumentReports(reports as UserDocumentReport[]);
  }, []);

  useEffect(() => {
    try {
      setReadingList(
        JSON.parse(
          localStorage.getItem("isms-reading-list") || "[]",
        ) as ReadingListEntry[],
      );
    } catch {
      localStorage.removeItem("isms-reading-list");
    }
  }, []);

  const updateReadingList = useCallback((next: ReadingListEntry[]) => {
    setReadingList(next);
    localStorage.setItem("isms-reading-list", JSON.stringify(next));
  }, []);

  useEffect(() => {
    if (toolsOpen) void loadUserTools();
  }, [toolsOpen, loadUserTools]);

  useEffect(() => {
    if (!category && !space && !query) return;
    const timer = window.setTimeout(() => {
      resultsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [category, space, query]);

  const changeLocale = async (next: Locale) => {
    setLocale(next);
    setSelectedLocales((current) => ({ ...current }));
    const response = await fetch("/api/me/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    }).catch(() => null);
    if (response?.ok)
      setIdentity((current) =>
        current ? { ...current, locale: next } : current,
      );
  };

  const selectCategory = (spaceSlug: string, categoryId: string) => {
    setNavigationOpen(false);
    const categorySlug =
      identity?.spaces
        .flatMap((item) => item.categories)
        .find((item) => item.id === categoryId)?.slug || categoryId;
    if (!explorerMode) {
      router.push(
        `/explorer?space=${encodeURIComponent(spaceSlug)}&category=${encodeURIComponent(categorySlug)}`,
      );
      return;
    }
    setQuery("");
    setCategory(categoryId);
    setSpace(spaceSlug);
    setMetadataSearch({});
    setFavoritesOnly(false);
    setDocumentFormat("");
    setDocumentLanguage("");
    setDocumentSensitivity("");
    setPage(1);
    window.history.replaceState(
      null,
      "",
      `/explorer?space=${encodeURIComponent(spaceSlug)}&category=${encodeURIComponent(categorySlug)}${documentSort === "popular" ? "&sort=popular" : ""}`,
    );
  };
  const saveDisplayPreferences = async (
    changes: Partial<NonNullable<Identity["preferences"]>> & {
      locale?: Locale;
    },
  ) => {
    if (!identity || preferenceSaveInFlight.current) return;
    preferenceSaveInFlight.current = true;
    setSavingPreferences(true);
    setPreferenceResult(null);
    const next = {
      locale,
      viewMode,
      density,
      textScale,
      highContrast,
      reducedMotion,
      ...changes,
    };
    try {
      const response = await fetch("/api/user-tools/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!response.ok) throw new Error("preferences");
      setIdentity((current) =>
        current ? { ...current, locale: next.locale } : current,
      );
      if (next.locale !== locale) setLocale(next.locale);
      setViewMode(next.viewMode);
      setDensity(next.density);
      setTextScale(next.textScale);
      setHighContrast(next.highContrast);
      setReducedMotion(next.reducedMotion);
      try {
        localStorage.setItem("isms-document-view", next.viewMode);
      } catch {
        /* Server preferences remain available when browser storage is blocked. */
      }
      setPreferenceResult("saved");
    } catch {
      setPreferenceResult("failed");
    } finally {
      preferenceSaveInFlight.current = false;
      setSavingPreferences(false);
    }
  };
  const changeViewMode = (next: ViewMode) => {
    void saveDisplayPreferences({ viewMode: next });
  };
  const saveCurrentSearch = async () => {
    const name = window.prompt(
      translate(locale, "Nom de la recherche", "Search name"),
    );
    if (!name?.trim()) return;
    const filters = Object.fromEntries(
      new URLSearchParams(window.location.search).entries(),
    );
    const response = await fetch("/api/user-tools/saved-searches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), filters }),
    });
    if (response.ok) await loadUserTools();
  };
  const requestSpaceAccess = async () => {
    if (!selectedSpace) return;
    const justification = window.prompt(
      translate(
        locale,
        "Justification de la demande d’accès",
        "Access request justification",
      ),
    );
    if (!justification?.trim()) return;
    const response = await fetch("/api/user-tools/access-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        spaceId: selectedSpace.id,
        justification: justification.trim(),
      }),
    });
    setAccessRefreshMessage(
      response.ok
        ? translate(locale, "Demande envoyée.", "Request sent.")
        : translate(
            locale,
            "La demande n’a pas pu être envoyée.",
            "The request could not be sent.",
          ),
    );
  };
  const changeDocumentSort = (next: DocumentSort) => {
    setDocumentSort(next);
    setPage(1);
    const parameters = new URLSearchParams(window.location.search);
    parameters.delete("page");
    if (next === "popular") parameters.set("sort", next);
    else parameters.delete("sort");
    window.history.replaceState(
      null,
      "",
      `/explorer${parameters.size ? `?${parameters}` : ""}`,
    );
  };
  const transitionDocument = async (
    document: PortalDocument,
    action: "publish" | "archive" | "restore",
  ) => {
    if (
      action === "publish" &&
      !window.confirm(publicationSummary(document, locale))
    )
      return;
    setActionError("");
    const response = await fetch(`/api/documents/${document.id}/${action}`, {
      method: "POST",
    });
    if (!response.ok) {
      setActionError(t.error);
      return;
    }
    closeDocument();
    await loadDocuments();
  };
  const deleteDocument = async (document: PortalDocument) => {
    if (
      !window.confirm(
        translate(locale, "Supprimer ce document ?", "Delete this document?"),
      )
    )
      return;
    setActionError("");
    const response = await fetch(`/api/documents/${document.id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setActionError(t.error);
      return;
    }
    closeDocument();
    await loadDocuments();
  };
  const selectSpace = (next: string) => {
    setNavigationOpen(false);
    if (!explorerMode) {
      router.push(`/explorer?space=${encodeURIComponent(next)}`);
      return;
    }
    setQuery("");
    setSpace(next);
    setMetadataSearch({});
    setCategory("");
    setFavoritesOnly(false);
    setDocumentFormat("");
    setDocumentLanguage("");
    setDocumentSensitivity("");
    setPage(1);
    window.history.replaceState(
      null,
      "",
      `/explorer?space=${encodeURIComponent(next)}${documentSort === "popular" ? "&sort=popular" : ""}`,
    );
  };
  const selectHome = () => {
    setNavigationOpen(false);
    router.push("/");
  };
  const selectFavorites = () => {
    setNavigationOpen(false);
    setHelpOpen(false);
    if (!explorerMode) {
      router.push("/explorer?favorites=true");
      return;
    }
    setQuery("");
    setCategory("");
    setSpace("");
    setFavoritesOnly(true);
    setMetadataSearch({});
    setDocumentFormat("");
    setDocumentLanguage("");
    setDocumentSensitivity("");
    setPage(1);
    window.history.replaceState(null, "", "/explorer?favorites=true");
  };
  const clearFilters = () => {
    setMetadataSearch({});
    setQuery("");
    setCategory("");
    setSpace("");
    setFavoritesOnly(false);
    setDocumentFormat("");
    setDocumentLanguage("");
    setDocumentSensitivity("");
    setPage(1);
    setDocumentSort("recent");
    window.history.replaceState(null, "", "/explorer");
  };
  const changePage = (next: number) => {
    const target = Math.min(Math.max(1, next), Math.max(1, totalPages));
    setPage(target);
    const parameters = new URLSearchParams();
    for (const [key, value] of Object.entries(metadataSearch))
      if (value) parameters.set(key, value);
    if (query.trim()) parameters.set("q", query.trim());
    if (category) {
      const selected = identity?.spaces
        .flatMap((item) => item.categories)
        .find((item) => item.id === category || item.slug === category);
      parameters.set("category", selected?.slug || category);
    }
    if (space) parameters.set("space", space);
    if (favoritesOnly) parameters.set("favorites", "true");
    if (documentFormat) parameters.set("format", documentFormat);
    if (documentLanguage) parameters.set("locale", documentLanguage);
    if (documentSensitivity) parameters.set("sensitive", documentSensitivity);
    if (documentSort === "popular") parameters.set("sort", documentSort);
    if (target > 1) parameters.set("page", String(target));
    window.history.replaceState(null, "", `/explorer?${parameters}`);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const toggleFavorite = async (document: PortalDocument) => {
    setActionError("");
    try {
      const response = await fetch(`/api/documents/${document.id}/favorite`, {
        method: document.favorite ? "DELETE" : "POST",
      });
      if (!response.ok) {
        setActionError(t.error);
        return;
      }
      const result = (await response.json()) as { favorite: boolean };
      if (typeof result.favorite !== "boolean") throw new Error("favorite");
      setDocuments((current) =>
        favoritesOnly && !result.favorite
          ? current.filter((item) => item.id !== document.id)
          : current.map((item) =>
              item.id === document.id
                ? { ...item, favorite: result.favorite }
                : item,
            ),
      );
      setOpened((current) =>
        current?.id === document.id
          ? { ...current, favorite: result.favorite }
          : current,
      );
      await reloadDocumentsRef.current?.();
    } catch {
      setActionError(t.error);
    }
  };
  const refreshAccess = async () => {
    setAccessRefreshing(true);
    setAccessRefreshMessage("");
    try {
      const response = await fetch("/api/me?refresh=1", { cache: "no-store" });
      if (!response.ok) throw new Error("refresh-access");
      setIdentity((await response.json()) as Identity);
      if (explorerMode) await loadDocuments();
      setAccessRefreshMessage(t.permissionsRefreshed);
    } catch {
      setAccessRefreshMessage(t.permissionsRefreshFailed);
    } finally {
      setAccessRefreshing(false);
    }
  };
  const changeAdvancedFilter = (
    key: "format" | "locale" | "sensitive",
    value: string,
  ) => {
    if (key === "format") setDocumentFormat(value);
    if (key === "locale") setDocumentLanguage(value);
    if (key === "sensitive") setDocumentSensitivity(value);
    setPage(1);
    const parameters = new URLSearchParams(window.location.search);
    parameters.delete("page");
    if (value) parameters.set(key, value);
    else parameters.delete(key);
    window.history.replaceState(
      null,
      "",
      `/explorer${parameters.size ? `?${parameters}` : ""}`,
    );
  };
  const t = copy[locale];
  const selectedCategory = identity?.spaces
    .flatMap((item) => item.categories)
    .find((item) => item.id === category || item.slug === category);
  const categoryLabel = selectedCategory
    ? locale === "fr"
      ? selectedCategory.nameFr
      : selectedCategory.nameEn
    : category;

  const initials = useMemo(
    () =>
      (identity?.displayName || "ISMS")
        .split(/\s+/)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
    [identity],
  );
  const openedLocales = opened ? documentLocales(opened) : [];
  const openedLocale = opened
    ? openedLocales.includes(selectedLocales[opened.id])
      ? selectedLocales[opened.id]
      : openedLocales.includes(locale)
        ? locale
        : openedLocales[0]
    : null;
  const openedIndex = opened
    ? documents.findIndex((document) => document.id === opened.id)
    : -1;
  const openedVersion = opened?.versions.find(
    (version) => version.locale === openedLocale,
  );
  const openedPdf = openedVersion?.storedFile.mimeType === "application/pdf";
  const openedContentUrl = openedVersion
    ? `/api/documents/${opened?.id}/content?locale=${openedLocale}`
    : "";

  useEffect(() => {
    if (!opened) return;
    const slug = opened.slug;
    window.history.replaceState(
      null,
      "",
      `/documents/${encodeURIComponent(slug)}`,
    );
    setCopiedDocumentId(null);
    setLinkCopyFallback(null);
  }, [opened, openedLocale, locale]);

  useEffect(() => {
    const initialReference = initialDocumentSlug
      ? `slug:${initialDocumentSlug}`
      : initialDocumentId
        ? `id:${initialDocumentId}`
        : null;
    if (
      !initialReference ||
      initialDocumentReferenceRef.current === initialReference
    )
      return;
    initialDocumentReferenceRef.current = initialReference;
    const controller = new AbortController();
    fetch(
      initialDocumentSlug
        ? `/api/documents/by-slug/${encodeURIComponent(initialDocumentSlug)}`
        : `/api/documents/${encodeURIComponent(initialDocumentId!)}`,
      {
        cache: "no-store",
        signal: controller.signal,
      },
    )
      .then(async (response) => {
        if (!response.ok) throw new Error("document");
        setOpened((await response.json()) as PortalDocument);
      })
      .catch((error) => {
        if ((error as Error).name !== "AbortError") setLoadError(true);
      });
    return () => controller.abort();
  }, [initialDocumentId, initialDocumentSlug]);

  useEffect(() => {
    if (opened || documents.length === 0) return;
    const reference = new URLSearchParams(window.location.search).get(
      "document",
    );
    const separator = reference?.lastIndexOf("--") ?? -1;
    const id =
      reference && separator >= 0 ? reference.slice(separator + 2) : undefined;
    const requested = id
      ? documents.find((document) => document.id === id)
      : undefined;
    if (requested) setOpened(requested);
  }, [documents, opened]);
  const selectedSpace = identity?.spaces.find((item) => item.slug === space);
  const incidentReportTotals = incidentReports.reduce(
    (result, report) => ({
      incidents: result.incidents + report.totalIncidents,
      critical: result.critical + report.criticalIncidents,
      resolved: result.resolved + report.resolvedIncidents,
    }),
    { incidents: 0, critical: 0, resolved: 0 },
  );
  const incidentOverallResolution = incidentReportTotals.incidents
    ? Math.round(
        (incidentReportTotals.resolved / incidentReportTotals.incidents) * 100,
      )
    : 0;

  const changePdfZoom = useCallback(
    (direction: -1 | 1) => {
      const current = typeof pdfZoom === "number" ? pdfZoom : 100;
      setPdfZoom(Math.min(200, Math.max(50, current + direction * 25)));
    },
    [pdfZoom],
  );

  useEffect(() => {
    if (!openedVersion) return;
    setPdfPageCount(null);
    try {
      const saved = parsePdfProgress(
        localStorage.getItem(`isms-pdf-progress:${openedVersion.id}`),
      );
      setPdfPage(saved.page);
      setPdfZoom(saved.zoom);
    } catch {
      setPdfPage(1);
      setPdfZoom("page-width");
    }
  }, [openedVersion]);

  const handlePdfPageCount = useCallback((count: number) => {
    setPdfPageCount(count);
    setPdfPage((current) => Math.min(current, count));
  }, []);

  useEffect(() => {
    if (!openedVersion || !openedPdf) return;
    // Wait for restored state before saving a newly opened version.
    if (pdfProgressVersion.current !== openedVersion.id) {
      pdfProgressVersion.current = openedVersion.id;
      return;
    }
    try {
      localStorage.setItem(
        `isms-pdf-progress:${openedVersion.id}`,
        JSON.stringify({ page: pdfPage, zoom: pdfZoom }),
      );
    } catch {
      // Reading remains available when browser storage is blocked or full.
    }
  }, [openedVersion, openedPdf, pdfPage, pdfZoom]);

  useEffect(() => {
    if (!openedPdf) return;
    const handlePdfShortcut = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      )
        return;
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        changePdfZoom(1);
      } else if (event.key === "-") {
        event.preventDefault();
        changePdfZoom(-1);
      } else if (event.key === "0") {
        event.preventDefault();
        setPdfZoom("page-width");
      }
    };
    window.addEventListener("keydown", handlePdfShortcut);
    return () => window.removeEventListener("keydown", handlePdfShortcut);
  }, [openedPdf, changePdfZoom]);

  if (!identity) {
    const authenticationMessage = translate(
      locale,
      authenticationFailure === "timeout"
        ? "La vérification de session prend trop de temps."
        : authenticationFailure === "forbidden"
          ? "Votre session ne permet pas d’accéder à cette page."
          : "Le service d’authentification est temporairement indisponible.",
      authenticationFailure === "timeout"
        ? "The session check is taking too long."
        : authenticationFailure === "forbidden"
          ? "Your session cannot access this page."
          : "The authentication service is temporarily unavailable.",
    );
    return (
      <main className="login-shell" aria-busy={!authenticationFailure}>
        <section className="login-card" aria-live="polite">
          <div className="login-brand">
            {branding.logoDataUrl ? (
              <img className="brand-logo" src={branding.logoDataUrl} alt="" />
            ) : (
              <span aria-hidden="true">🛡️</span>
            )}
            <div>
              <strong>{branding.title}</strong>
              <small>{t.systemName}</small>
            </div>
          </div>
          <p
            className={authenticationFailure ? "error-state" : "loading-state"}
          >
            {authenticationFailure ? authenticationMessage : t.loading}
          </p>
          {authenticationFailure && (
            <button
              type="button"
              className="primary"
              onClick={() => setAuthenticationAttempt((attempt) => attempt + 1)}
            >
              {translate(locale, "Réessayer", "Retry")}
            </button>
          )}
        </section>
      </main>
    );
  }

  const navigationSpaces = identity?.spaces || [];
  const navigationSpacePages = Math.ceil(navigationSpaces.length / 15);
  const visibleNavigationSpaces = navigationSpaces.slice(
    (spacePage - 1) * 15,
    spacePage * 15,
  );

  return (
    <div
      className={`shell density-${density}${highContrast ? " high-contrast" : ""}${reducedMotion ? " reduced-motion" : ""}`}
      style={{ fontSize: `${textScale}%` }}
    >
      <aside className={navigationOpen ? "navigation-open" : ""}>
        <div className="sidebar-heading">
          <div className="brand">
            {branding.logoDataUrl ? (
              <img className="brand-logo" src={branding.logoDataUrl} alt="" />
            ) : (
              <div className="shield">
                <Icon name="shield" />
              </div>
            )}
            <div>
              <strong>{branding.title}</strong>
              <small>{t.systemName}</small>
            </div>
          </div>
          <button
            type="button"
            className="navigation-toggle"
            ref={navigationToggleRef}
            aria-controls="portal-navigation"
            aria-expanded={navigationOpen}
            aria-label={navigationOpen ? t.closeNavigation : t.openNavigation}
            onClick={() => setNavigationOpen((current) => !current)}
          >
            <Icon name={navigationOpen ? "close" : "menu"} />
          </button>
        </div>
        <nav id="portal-navigation" aria-label={t.navigation}>
          <button
            type="button"
            className={!explorerMode && !reportsMode ? "active" : ""}
            onClick={selectHome}
          >
            <Icon name="home" /> <span>{t.home}</span>
          </button>
          <button
            type="button"
            className={favoritesOnly ? "active" : ""}
            onClick={selectFavorites}
          >
            <span className="favorite-navigation-icon" aria-hidden="true">
              ★
            </span>
            <span>{t.favorites}</span>
          </button>
          {incidentReports.length > 0 && (
            <button
              type="button"
              className={reportsMode ? "active" : ""}
              onClick={() => router.push("/incident-reports")}
            >
              <Icon name="audit" /> <span>{t.annualIncidentReports}</span>
            </button>
          )}
          {visibleNavigationSpaces.map((item) => {
            const categories = populatedCategories(item);
            const expanded = expandedSpaces.has(item.slug);
            const submenuId = `space-submenu-${item.id}`;
            const categoryTotalPages = Math.ceil(categories.length / 15);
            const categoryPage = Math.min(
              categoryPages[item.id] || 1,
              Math.max(1, categoryTotalPages),
            );
            const visibleCategories = categories.slice(
              (categoryPage - 1) * 15,
              categoryPage * 15,
            );
            return (
              <div
                className={`navigation-space ${expanded ? "expanded" : ""}`}
                key={item.id}
              >
                <button
                  type="button"
                  className={`space-menu ${space === item.slug && !category ? "active" : ""}`}
                  aria-controls={categories.length ? submenuId : undefined}
                  aria-expanded={categories.length ? expanded : undefined}
                  aria-label={
                    categories.length
                      ? `${locale === "fr" ? item.nameFr : item.nameEn} — ${expanded ? t.hideSubmenus : t.showSubmenus}`
                      : undefined
                  }
                  onClick={() => {
                    if (!categories.length) {
                      selectSpace(item.slug);
                      return;
                    }
                    setExpandedSpaces((current) => {
                      const next = new Set(current);
                      if (next.has(item.slug)) next.delete(item.slug);
                      else next.add(item.slug);
                      return next;
                    });
                  }}
                >
                  <Icon name="folder" />{" "}
                  <span>{locale === "fr" ? item.nameFr : item.nameEn}</span>
                  {categories.length > 0 && (
                    <Icon className="submenu-chevron" name="chevron" />
                  )}
                </button>
                {categories.length > 0 && expanded && (
                  <div className="category-submenu" id={submenuId}>
                    <button
                      type="button"
                      className={`category-menu ${space === item.slug && !category ? "active" : ""}`}
                      onClick={() => selectSpace(item.slug)}
                    >
                      <Icon name="documents" />{" "}
                      <span>{t.allSpaceDocuments}</span>
                    </button>
                    {visibleCategories.map((itemCategory) => (
                      <button
                        type="button"
                        className={`category-menu category-depth-${Math.min(itemCategory.depth, 4)} ${category === itemCategory.id ? "active" : ""}`}
                        onClick={() =>
                          selectCategory(item.slug, itemCategory.id)
                        }
                        key={itemCategory.id}
                      >
                        <Icon name="folder" />{" "}
                        <span>
                          {locale === "fr"
                            ? itemCategory.nameFr
                            : itemCategory.nameEn}
                        </span>
                      </button>
                    ))}
                    {categoryTotalPages > 1 && (
                      <nav
                        className="category-pagination"
                        aria-label={`${translate(locale, "Pages des catégories", "Category pages")} — ${locale === "fr" ? item.nameFr : item.nameEn}`}
                      >
                        {paginationItems(categoryPage, categoryTotalPages).map(
                          (itemPage, index) =>
                            itemPage === "ellipsis" ? (
                              <span
                                key={`ellipsis-${index}`}
                                aria-hidden="true"
                              >
                                …
                              </span>
                            ) : (
                              <button
                                key={itemPage}
                                type="button"
                                className={
                                  itemPage === categoryPage ? "active" : ""
                                }
                                aria-current={
                                  itemPage === categoryPage ? "page" : undefined
                                }
                                onClick={() =>
                                  setCategoryPages((current) => ({
                                    ...current,
                                    [item.id]: itemPage,
                                  }))
                                }
                              >
                                {itemPage}
                              </button>
                            ),
                        )}
                      </nav>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {navigationSpacePages > 1 && (
            <nav
              className="category-pagination navigation-pagination"
              aria-label={translate(locale, "Pages des espaces", "Area pages")}
            >
              {paginationItems(spacePage, navigationSpacePages).map(
                (itemPage, index) =>
                  itemPage === "ellipsis" ? (
                    <span key={`ellipsis-${index}`} aria-hidden="true">
                      …
                    </span>
                  ) : (
                    <button
                      key={itemPage}
                      type="button"
                      className={itemPage === spacePage ? "active" : ""}
                      aria-current={itemPage === spacePage ? "page" : undefined}
                      onClick={() => setSpacePage(itemPage)}
                    >
                      {itemPage}
                    </button>
                  ),
              )}
            </nav>
          )}
        </nav>
        <div className="secure">
          ✓ <span>{t.secured}</span>
        </div>
      </aside>
      <main>
        <header>
          <div
            className="language"
            role="group"
            aria-label={t.interfaceLanguage}
          >
            <LanguageButtons
              locale={locale}
              onChange={(value) => void changeLocale(value)}
            />
          </div>
          <button
            className="help"
            onClick={() => setHelpOpen(true)}
            aria-label={t.help}
          >
            ?
          </button>
          <button
            className="account-button"
            onClick={() => setAccountOpen((current) => !current)}
            aria-expanded={accountOpen}
          >
            <span className="avatar">{initials}</span>
            <span>{identity?.displayName || "…"}⌄</span>
          </button>
          {accountOpen && (
            <div className="account-menu">
              <strong>{identity?.displayName}</strong>
              <small>{identity?.username}</small>
              <ProfileLanguage
                locale={locale}
                defaultLocale={identity?.locale}
                onChange={(next) => {
                  setLocale(next);
                  setIdentity((current) =>
                    current ? { ...current, locale: next } : current,
                  );
                }}
              />
              <span
                className={
                  identity?.authentication.ssoConnected
                    ? "auth-status connected"
                    : "auth-status local"
                }
              >
                {identity?.authentication.ssoConnected
                  ? t.ssoConnected
                  : identity?.authentication.source === "directory-session"
                    ? t.directorySession
                    : t.localAdminSession}
              </span>
              {identity?.isAdmin && <a href="/admin">{t.administration}</a>}
              {identity?.isModerator && (
                <a href="/moderator">
                  {translate(
                    locale,
                    "Espace modérateur",
                    "Moderator workspace",
                  )}
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(false);
                  setToolsOpen(true);
                }}
              >
                {translate(locale, "Mon espace personnel", "My workspace")}
              </button>
              {identity && (
                <dl className="session-diagnostics">
                  {!identity.isAdmin && (
                    <>
                      <dt>{t.groupsDetected}</dt>
                      <dd>{identity.authentication.diagnostics.groupCount}</dd>
                      <dt>{t.groupsRecognized}</dt>
                      <dd>
                        {(identity.authentication.diagnostics.matchedGroups
                          ?.length ?? 0) > 0 ? (
                          <details className="matched-groups">
                            <summary>
                              {
                                identity.authentication.diagnostics
                                  .matchedGroups?.length
                              }
                            </summary>
                            <ul>
                              {identity.authentication.diagnostics.matchedGroups?.map(
                                (group) => (
                                  <li key={group}>{group}</li>
                                ),
                              )}
                            </ul>
                          </details>
                        ) : (
                          t.noRecognizedGroup
                        )}
                      </dd>
                    </>
                  )}
                  <dt>{t.spacesMapped}</dt>
                  <dd>
                    {identity.authentication.diagnostics.mappedSpaceCount}
                  </dd>
                  <dt>{t.sessionExpiry}</dt>
                  <dd>
                    {identity.authentication.sessionExpiresAt
                      ? new Date(
                          identity.authentication.sessionExpiresAt,
                        ).toLocaleString(locale)
                      : t.noExpiry}
                  </dd>
                </dl>
              )}
              {identity?.authentication.logoutUrl && (
                <a href={identity.authentication.logoutUrl}>{t.signOut}</a>
              )}
              {!identity?.isAdmin && (
                <button
                  type="button"
                  disabled={accessRefreshing}
                  onClick={() => void refreshAccess()}
                >
                  {accessRefreshing
                    ? t.refreshingPermissions
                    : t.refreshPermissions}
                </button>
              )}
              {identity &&
                ["directory-session", "local-admin"].includes(
                  identity.authentication.source,
                ) && (
                  <button
                    type="button"
                    onClick={() =>
                      fetch("/api/auth/logout?scope=user", {
                        method: "POST",
                      }).then(() =>
                        window.location.assign("/login?loggedout=1"),
                      )
                    }
                  >
                    {t.signOut}
                  </button>
                )}
            </div>
          )}
        </header>
        <h1>
          {reportsMode
            ? t.annualIncidentReports
            : explorerMode
              ? t.explorer
              : `${t.welcome} ${identity?.displayName || "…"}`}
        </h1>
        <p className="lead">
          {reportsMode
            ? t.incidentReportsIntro
            : explorerMode
              ? translate(
                  locale,
                  "Choisissez une catégorie ou un espace, puis ouvrez vos documents dans le lecteur sécurisé.",
                  "Choose a category or section, then open your documents in the secure viewer.",
                )
              : t.subtitle}
        </p>
        {!reportsMode && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const filters = readDocumentSearchFields(
                new FormData(event.currentTarget),
              );
              const parameters = new URLSearchParams(filters);
              if (query.trim()) parameters.set("q", query.trim());
              if (explorerMode) {
                if (space) parameters.set("space", space);
                if (category) parameters.set("categoryId", category);
                if (documentSort === "popular") {
                  parameters.set("sort", documentSort);
                }
                if (favoritesOnly) parameters.set("favorites", "true");
                if (documentFormat) parameters.set("format", documentFormat);
                if (documentLanguage)
                  parameters.set("locale", documentLanguage);
                if (documentSensitivity)
                  parameters.set("sensitive", documentSensitivity);
                window.history.replaceState(
                  null,
                  "",
                  `/explorer${parameters.size ? `?${parameters}` : ""}`,
                );
                setSearchOptionsOpen(false);
                setPage(1);
                if (
                  page === 1 &&
                  JSON.stringify(filters) === JSON.stringify(metadataSearch)
                )
                  void loadDocuments();
                else setMetadataSearch(filters);
              } else {
                window.location.assign(
                  `/explorer${parameters.size ? `?${parameters}` : ""}`,
                );
              }
            }}
          >
            <div className="search">
              <span>
                <Icon name="search" />
              </span>
              <input
                ref={searchInputRef}
                value={query}
                onChange={(event) => {
                  const value = event.target.value;
                  setQuery(value);
                  setPage(1);
                }}
                placeholder={t.search}
                aria-label={t.search}
              />
              {query && (
                <button
                  className="search-clear"
                  aria-label={t.clearSearch}
                  title={t.clearSearch}
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setPage(1);
                  }}
                >
                  <Icon name="close" />
                </button>
              )}
              <button
                className="search-options-toggle"
                type="button"
                aria-expanded={searchOptionsOpen}
                aria-controls="document-search-options"
                onClick={() => setSearchOptionsOpen((open) => !open)}
              >
                {translate(locale, "Filtres", "Filters")}
                {Object.keys(metadataSearch).length > 0 &&
                  ` (${Object.keys(metadataSearch).length})`}
              </button>
              <button aria-label={t.search} type="submit">
                <Icon name="search" />
              </button>
            </div>
            <div
              id="document-search-options"
              className="document-management document-management-grid"
              hidden={!searchOptionsOpen}
            >
              <DocumentSearchFields
                key={JSON.stringify(metadataSearch)}
                locale={locale}
                value={metadataSearch}
              />
              <div className="button-row">
                <button className="primary" type="submit">
                  {translate(locale, "Appliquer les filtres", "Apply filters")}
                </button>
              </div>
            </div>
          </form>
        )}
        {explorerMode && (query || space || category || favoritesOnly) && (
          <div className="active-context" aria-label={t.activeFilters}>
            <div>
              <span>{t.currentSelection}</span>
              <strong>
                {favoritesOnly
                  ? t.favorites
                  : query
                    ? `“${query}”`
                    : category
                      ? categoryLabel
                      : selectedSpace
                        ? locale === "fr"
                          ? selectedSpace.nameFr
                          : selectedSpace.nameEn
                        : t.explorer}
              </strong>
            </div>
            <button type="button" onClick={clearFilters}>
              {t.clearFilters}
            </button>
          </div>
        )}
        {!explorerMode && !reportsMode && <ArticlesSection label="Articles" />}
        {!explorerMode && !reportsMode && <SharedWithMe locale={locale} />}
        {!explorerMode && !reportsMode && (
          <section className="cards" aria-label={t.spaces}>
            {identity?.spaces.map((item) => {
              const categories = populatedCategories(item);
              const count = categories.reduce(
                (sum, itemCategory) => sum + (itemCategory.documentCount || 0),
                0,
              );
              return (
                <article className="space-card" key={item.id}>
                  <div className="card-icon">
                    <Icon name="folder" />
                  </div>
                  <h2>{locale === "fr" ? item.nameFr : item.nameEn}</h2>
                  <p className="space-card-count">
                    {count} {count === 1 ? t.documentCountOne : t.documentCount}
                  </p>
                  {categories.length > 0 && (
                    <div className="category-links">
                      {categories.slice(0, 4).map((itemCategory) => (
                        <button
                          type="button"
                          key={itemCategory.id}
                          onClick={() =>
                            selectCategory(item.slug, itemCategory.id)
                          }
                        >
                          {locale === "fr"
                            ? itemCategory.nameFr
                            : itemCategory.nameEn}
                          <span>{itemCategory.documentCount || 0}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <button type="button" onClick={() => selectSpace(item.slug)}>
                    {t.browseSpace} <Icon name="chevron" />
                  </button>
                </article>
              );
            })}
          </section>
        )}
        {reportsMode && (
          <section
            className="published-incident-reports"
            aria-label={t.annualIncidentReports}
          >
            {loadError ? (
              <p role="alert" className="error-state">
                {t.incidentReportsError}
              </p>
            ) : loading ? (
              <PortalContentSkeleton label={t.loading} />
            ) : incidentReports.length === 0 ? (
              <div className="incident-reports-empty">
                <Icon name="audit" />
                <h2>{t.noPublishedIncidentReports}</h2>
                <p>{t.noPublishedIncidentReportsHint}</p>
              </div>
            ) : (
              <>
                <div className="incident-register-summary">
                  <div>
                    <strong>{incidentReports.length}</strong>
                    <span>{t.trackedYears}</span>
                  </div>
                  <div>
                    <strong>{incidentReportTotals.incidents}</strong>
                    <span>{t.cumulativeIncidents}</span>
                  </div>
                  <div>
                    <strong>{incidentReportTotals.critical}</strong>
                    <span>{t.criticalIncidents}</span>
                  </div>
                  <div>
                    <strong>{incidentOverallResolution}%</strong>
                    <span>{t.overallResolution}</span>
                  </div>
                </div>
                <div className="annual-report-list-heading" aria-hidden="true">
                  <span>{t.year}</span>
                  <span>{t.totalIncidents}</span>
                  <span>{t.criticalIncidents}</span>
                  <span>{t.resolvedIncidents}</span>
                  <span>{t.resolutionRate}</span>
                  <span>{t.details}</span>
                </div>
                {incidentReports.map((report) => {
                  const resolutionRate = report.totalIncidents
                    ? Math.round(
                        (report.resolvedIncidents / report.totalIncidents) *
                          100,
                      )
                    : 0;
                  return (
                    <article
                      className="published-incident-report"
                      key={report.id}
                    >
                      <div className="annual-report-row public">
                        <h2>{report.year}</h2>
                        <strong data-label={t.totalIncidents}>
                          {report.totalIncidents}
                        </strong>
                        <strong data-label={t.criticalIncidents}>
                          {report.criticalIncidents}
                        </strong>
                        <strong data-label={t.resolvedIncidents}>
                          {report.resolvedIncidents}
                        </strong>
                        <strong data-label={t.resolutionRate}>
                          {resolutionRate}%
                        </strong>
                        <strong className="readonly-label">{t.readonly}</strong>
                      </div>
                      <details className="annual-report-details">
                        <summary>{t.viewAnnualDetails}</summary>
                        <div>
                          <section>
                            <h3>{t.annualSummary}</h3>
                            <p>{report.summary}</p>
                          </section>
                          {report.lessonsLearned && (
                            <section>
                              <h3>{t.lessonsLearned}</h3>
                              <p>{report.lessonsLearned}</p>
                            </section>
                          )}
                          <small>
                            {t.lastUpdated}{" "}
                            {new Date(report.updatedAt).toLocaleDateString(
                              locale,
                            )}
                          </small>
                        </div>
                      </details>
                    </article>
                  );
                })}
              </>
            )}
          </section>
        )}
        {explorerMode && (
          <div ref={resultsRef} className="results-anchor" tabIndex={-1}>
            {loadError && (
              <p role="alert" className="error-state">
                {t.error}
              </p>
            )}
            {loading ? (
              <PortalContentSkeleton label={t.loading} />
            ) : (
              <>
                <nav
                  className="document-breadcrumb"
                  aria-label={translate(locale, "Fil d’Ariane", "Breadcrumb")}
                >
                  <button type="button" onClick={clearFilters}>
                    {translate(locale, "Documents", "Documents")}
                  </button>
                  {selectedSpace && (
                    <>
                      <span>/</span>
                      <button
                        type="button"
                        onClick={() => selectSpace(selectedSpace.slug)}
                      >
                        {locale === "fr"
                          ? selectedSpace.nameFr
                          : selectedSpace.nameEn}
                      </button>
                    </>
                  )}
                  {category && (
                    <>
                      <span>/</span>
                      <strong>{categoryLabel}</strong>
                    </>
                  )}
                </nav>
                <section
                  className="explorer-heading"
                  aria-labelledby="explorer-title"
                  aria-busy={refreshing}
                >
                  <div>
                    <span>{t.explorer}</span>
                    <h2 id="explorer-title">
                      {favoritesOnly
                        ? t.favorites
                        : category
                          ? categoryLabel
                          : query
                            ? t.searchResults
                            : selectedSpace
                              ? locale === "fr"
                                ? selectedSpace.nameFr
                                : selectedSpace.nameEn
                              : t.recent}
                    </h2>
                    <p>
                      {total}{" "}
                      {total === 1 ? t.documentCountOne : t.documentCount}
                    </p>
                  </div>
                  <div className="explorer-controls">
                    {space && selectedSpace?.permissions?.upload && (
                      <button
                        type="button"
                        className="primary"
                        onClick={() => setDepositOpen(true)}
                      >
                        <Icon name="upload" />
                        {t.deposit}
                      </button>
                    )}
                    <button
                      type="button"
                      className="mobile-filter-toggle"
                      aria-expanded={filtersOpen}
                      aria-controls="mobile-document-filters"
                      onClick={() => setFiltersOpen((current) => !current)}
                    >
                      <Icon name="search" />
                      {translate(locale, "Filtrer et trier", "Filter and sort")}
                      {[
                        documentFormat,
                        documentLanguage,
                        documentSensitivity,
                        documentSort === "popular" ? documentSort : "",
                      ].filter(Boolean).length > 0 && (
                        <small>
                          {
                            [
                              documentFormat,
                              documentLanguage,
                              documentSensitivity,
                              documentSort === "popular" ? documentSort : "",
                            ].filter(Boolean).length
                          }
                        </small>
                      )}
                    </button>
                    <div
                      id="mobile-document-filters"
                      className={`mobile-filter-panel${filtersOpen ? " open" : ""}`}
                    >
                      <div
                        className="advanced-document-filters"
                        role="group"
                        aria-label={t.advancedFilters}
                      >
                        <select
                          value={documentFormat}
                          aria-label={t.allFormats}
                          onChange={(event) =>
                            changeAdvancedFilter("format", event.target.value)
                          }
                        >
                          <option value="">{t.allFormats}</option>
                          <option value="pdf">PDF</option>
                          <option value="docx">Word</option>
                          <option value="xlsx">Excel</option>
                          <option value="link">
                            {
                              {
                                fr: "Liens / Vidéos",
                                en: "Links / Videos",
                                es: "Enlaces / Vídeos",
                                sk: "Odkazy / Videá",
                              }[locale]
                            }
                          </option>
                        </select>
                        <select
                          value={documentLanguage}
                          aria-label={t.allLanguages}
                          onChange={(event) =>
                            changeAdvancedFilter("locale", event.target.value)
                          }
                        >
                          <option value="">{t.allLanguages}</option>
                          {languageSettings.enabled.map((value) => (
                            <option key={value} value={value}>
                              {value.toUpperCase()}
                            </option>
                          ))}
                        </select>
                        <select
                          value={documentSensitivity}
                          aria-label={t.allSensitivity}
                          onChange={(event) =>
                            changeAdvancedFilter(
                              "sensitive",
                              event.target.value,
                            )
                          }
                        >
                          <option value="">{t.allSensitivity}</option>
                          <option value="true">{t.sensitiveOnly}</option>
                          <option value="false">{t.standardOnly}</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        className="explorer-secondary-action"
                        onClick={() => void saveCurrentSearch()}
                      >
                        {translate(
                          locale,
                          "Sauvegarder la recherche",
                          "Save search",
                        )}
                      </button>
                      {selectedSpace && (
                        <button
                          type="button"
                          className="explorer-secondary-action"
                          onClick={() => void requestSpaceAccess()}
                        >
                          {translate(
                            locale,
                            "Demander un accès complémentaire",
                            "Request additional access",
                          )}
                        </button>
                      )}
                      <label className="document-sort">
                        <span>{t.sortBy}</span>
                        <select
                          value={documentSort}
                          onChange={(event) =>
                            changeDocumentSort(
                              event.target.value as DocumentSort,
                            )
                          }
                        >
                          <option value="recent">{t.sortRecent}</option>
                          <option value="popular">{t.sortPopular}</option>
                        </select>
                      </label>
                      <div
                        className="view-switcher"
                        role="group"
                        aria-label={t.displayMode}
                      >
                        <button
                          type="button"
                          aria-pressed={viewMode === "grid"}
                          aria-label={t.gridView}
                          title={t.gridView}
                          onClick={() => changeViewMode("grid")}
                        >
                          <Icon name="grid" />
                          <span>
                            {translate(locale, "Fenêtres", "Windows")}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={viewMode === "list"}
                          aria-label={t.listView}
                          title={t.listView}
                          onClick={() => changeViewMode("list")}
                        >
                          <Icon name="list" />
                          <span>{translate(locale, "Liste", "List")}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
                {(query ||
                  category ||
                  space ||
                  documentFormat ||
                  documentLanguage ||
                  documentSensitivity ||
                  Object.keys(metadataSearch).length > 0 ||
                  documentSort !== "recent") && (
                  <div
                    className="active-document-filters"
                    aria-label={translate(
                      locale,
                      "Filtres actifs",
                      "Active filters",
                    )}
                  >
                    {query && (
                      <button type="button" onClick={() => setQuery("")}>
                        {query} <span aria-hidden="true">×</span>
                      </button>
                    )}
                    {space && (
                      <button type="button" onClick={() => setSpace("")}>
                        {selectedSpace
                          ? locale === "fr"
                            ? selectedSpace.nameFr
                            : selectedSpace.nameEn
                          : space}{" "}
                        <span aria-hidden="true">×</span>
                      </button>
                    )}
                    {category && (
                      <button type="button" onClick={() => setCategory("")}>
                        {categoryLabel} <span aria-hidden="true">×</span>
                      </button>
                    )}
                    {documentFormat && (
                      <button
                        type="button"
                        onClick={() => changeAdvancedFilter("format", "")}
                      >
                        {documentFormat.toUpperCase()}{" "}
                        <span aria-hidden="true">×</span>
                      </button>
                    )}
                    {documentLanguage && (
                      <button
                        type="button"
                        onClick={() => changeAdvancedFilter("locale", "")}
                      >
                        {documentLanguage.toUpperCase()}{" "}
                        <span aria-hidden="true">×</span>
                      </button>
                    )}
                    {documentSensitivity && (
                      <button
                        type="button"
                        onClick={() => changeAdvancedFilter("sensitive", "")}
                      >
                        {documentSensitivity === "true"
                          ? t.sensitiveOnly
                          : t.standardOnly}{" "}
                        <span aria-hidden="true">×</span>
                      </button>
                    )}
                    {metadataFilterKeys.map((key) => {
                      const value = metadataSearch[key];
                      if (!value) return null;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            const next = { ...metadataSearch };
                            delete next[key];
                            setMetadataSearch(next);
                            setPage(1);
                            const url = new URL(window.location.href);
                            url.searchParams.delete(key);
                            url.searchParams.delete("page");
                            window.history.replaceState(null, "", url);
                          }}
                        >
                          {documentLabel(locale, key)}: {value}{" "}
                          <span aria-hidden="true">×</span>
                        </button>
                      );
                    })}
                    {documentSort !== "recent" && (
                      <button
                        type="button"
                        onClick={() => changeDocumentSort("recent")}
                      >
                        {t.sortPopular} <span aria-hidden="true">×</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="clear-document-filters"
                      onClick={clearFilters}
                    >
                      {translate(locale, "Réinitialiser", "Reset")}
                    </button>
                  </div>
                )}
                <DocumentRows
                  documents={documents}
                  locale={locale}
                  selectedLocales={selectedLocales}
                  onLocale={(id, next) =>
                    setSelectedLocales((current) => ({
                      ...current,
                      [id]: next,
                    }))
                  }
                  onOpen={setOpened}
                  onEdit={(document) => {
                    const version =
                      document.versions.find(
                        (item) => item.locale === selectedLocales[document.id],
                      ) || document.versions[0];
                    const available = documentLocales(document);
                    const documentLocale = available.includes(
                      selectedLocales[document.id],
                    )
                      ? selectedLocales[document.id]
                      : available.includes(locale)
                        ? locale
                        : available[0] || locale;
                    const translation =
                      document.translations.find(
                        (item) => item.locale === documentLocale,
                      ) || document.translations[0];
                    setEditVersionId(version?.id || "");
                    setEditLocale(documentLocale);
                    setEditTitle(translation?.title || "");
                    setEditDescription(translation?.description || "");
                    setEditMetadata(document.metadata || {});
                    setActionError("");
                    setEditing(document);
                  }}
                  onNewVersion={(document) => {
                    setActionError("");
                    setVersioning(document);
                  }}
                  onTransition={(document, action) =>
                    void transitionDocument(document, action)
                  }
                  onDelete={(document) => void deleteDocument(document)}
                  onFavorite={(document) => void toggleFavorite(document)}
                  viewMode={viewMode}
                />
                {actionError && (
                  <p className="error-state" role="alert">
                    {actionError}
                  </p>
                )}
                {totalPages > 1 && (
                  <nav
                    className="document-pagination"
                    aria-label={t.pagination}
                  >
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => changePage(page - 1)}
                    >
                      ← {t.previous}
                    </button>
                    <div
                      className="page-numbers"
                      aria-label={`${t.page} ${page} ${t.of} ${Math.max(1, totalPages)}`}
                    >
                      {paginationItems(page, totalPages).map(
                        (itemPage, index) =>
                          itemPage === "ellipsis" ? (
                            <span key={`ellipsis-${index}`} aria-hidden="true">
                              …
                            </span>
                          ) : (
                            <button
                              key={itemPage}
                              type="button"
                              className="page-number"
                              aria-current={
                                itemPage === page ? "page" : undefined
                              }
                              onClick={() => changePage(itemPage)}
                            >
                              {itemPage}
                            </button>
                          ),
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => changePage(page + 1)}
                    >
                      {t.next} →
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        )}
      </main>
      {helpOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setHelpOpen(false)}
        >
          <section
            className="modal help-center-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setHelpOpen(false)}
              aria-label={t.close}
            >
              ×
            </button>
            <div className="help-center-heading">
              <span aria-hidden="true">?</span>
              <div>
                <h2 id="help-title">{t.helpCenter}</h2>
                <p>{t.helpIntro}</p>
              </div>
            </div>
            <div className="help-topic-grid">
              {[
                [t.helpFindTitle, t.helpFindText],
                [t.helpReadTitle, t.helpReadText],
                [t.helpPersonalTitle, t.helpPersonalText],
                [t.helpAccessTitle, t.helpAccessText],
              ].map(([title, text]) => (
                <article key={title}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
            <section
              className="help-access-summary"
              aria-label={t.accessSummary}
            >
              <div>
                <h3>{t.accessSummary}</h3>
                <dl>
                  <dt>{t.identitySource}</dt>
                  <dd>{identity?.authentication.source || "—"}</dd>
                  <dt>{t.groupsRecognized}</dt>
                  <dd>
                    {identity?.authentication.diagnostics.matchedGroups
                      ?.length ?? 0}
                  </dd>
                  <dt>{t.spacesMapped}</dt>
                  <dd>
                    {identity?.authentication.diagnostics.mappedSpaceCount ?? 0}
                  </dd>
                  <dt>
                    {translate(locale, "Origine des droits", "Access source")}
                  </dt>
                  <dd>
                    {identity?.spaces.length
                      ? identity.spaces
                          .map((item) => {
                            const label =
                              locale === "fr" ? item.nameFr : item.nameEn;
                            const source = item.accessExplanation;
                            return `${label}: ${source?.type || "rule"}${source?.groups.length ? ` (${source.groups.join(", ")})` : ""}`;
                          })
                          .join(" · ")
                      : "—"}
                  </dd>
                </dl>
              </div>
              <div className="help-actions">
                <button
                  type="button"
                  className="primary"
                  disabled={accessRefreshing}
                  onClick={() => void refreshAccess()}
                >
                  {accessRefreshing
                    ? t.refreshingPermissions
                    : t.refreshPermissions}
                </button>
                <button type="button" onClick={selectFavorites}>
                  {t.openFavorites}
                </button>
              </div>
              {accessRefreshMessage && (
                <p role="status" className="help-refresh-status">
                  {accessRefreshMessage}
                </p>
              )}
            </section>
            <aside className="help-support">
              <strong>{t.helpSupportTitle}</strong>
              <span>{t.helpSupportText}</span>
            </aside>
          </section>
        </div>
      )}
      {sessionExpired && (
        <div className="modal-backdrop">
          <section
            className="modal small-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="session-expired-title"
          >
            <h2 id="session-expired-title">{t.sessionExpired}</h2>
            <button
              className="primary"
              onClick={() =>
                window.location.assign(
                  identity?.authentication.loginUrl || window.location.href,
                )
              }
            >
              {t.reconnect}
            </button>
          </section>
        </div>
      )}
      {toolsOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setToolsOpen(false)}
        >
          <section
            className="modal personal-tools-modal"
            data-personal-section={personalSection}
            role="dialog"
            aria-modal="true"
            aria-labelledby="personal-tools-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              onClick={() => setToolsOpen(false)}
              aria-label={t.close}
            >
              <Icon name="close" />
            </button>
            <header className="personal-tools-heading">
              <span aria-hidden="true">
                <Icon name="home" />
              </span>
              <div>
                <h2 id="personal-tools-title">
                  {translate(locale, "Mon espace personnel", "My workspace")}
                </h2>
                <p>
                  {translate(
                    locale,
                    "Retrouvez vos documents, demandes et préférences.",
                    "Find your documents, requests and preferences.",
                  )}
                </p>
              </div>
              <dl className="personal-tools-summary">
                <div>
                  <dt>{translate(locale, "Activité", "Activity")}</dt>
                  <dd>{activities.length}</dd>
                </div>
                <div>
                  <dt>{translate(locale, "À lire", "To read")}</dt>
                  <dd>{readingList.length}</dd>
                </div>
                <div>
                  <dt>{translate(locale, "Demandes", "Requests")}</dt>
                  <dd>{accessRequests.length}</dd>
                </div>
              </dl>
            </header>
            <div className="personal-tools-content">
              <nav
                className="personal-tools-tabs"
                aria-label={translate(
                  locale,
                  "Rubriques de mon espace personnel",
                  "Personal workspace sections",
                )}
              >
                {(
                  [
                    {
                      key: "reading",
                      label: translate(locale, "À lire", "To read"),
                      count: readingList.length,
                      icon: "documents",
                    },
                    {
                      key: "recent",
                      label: translate(locale, "Récents", "Recent"),
                      count: activities.length,
                      icon: "documents",
                    },
                    {
                      key: "searches",
                      label: translate(locale, "Recherches", "Searches"),
                      count: savedSearches.length,
                      icon: "search",
                    },
                    {
                      key: "access",
                      label: translate(locale, "Demandes", "Requests"),
                      count: accessRequests.length,
                      icon: "rules",
                    },
                    {
                      key: "reports",
                      label: translate(locale, "Signalements", "Issue reports"),
                      count: documentReports.length,
                      icon: "audit",
                    },
                    {
                      key: "notifications",
                      label: translate(
                        locale,
                        "Notifications",
                        "Notifications",
                      ),
                      count: notifications.filter((item) => !item.readAt)
                        .length,
                      icon: "audit",
                    },
                    {
                      key: "questionnaires",
                      label: translate(
                        locale,
                        "Questionnaires",
                        "Questionnaires",
                      ),
                      count: null,
                      icon: "documents",
                    },
                    {
                      key: "preferences",
                      label: translate(locale, "Affichage", "Display"),
                      count: null,
                      icon: "settings",
                    },
                  ] as const
                ).map(({ key, label, count, icon }) => (
                  <button
                    type="button"
                    className={personalSection === key ? "active" : ""}
                    aria-pressed={personalSection === key}
                    key={key}
                    onClick={() =>
                      setPersonalSection(key as typeof personalSection)
                    }
                  >
                    <Icon name={icon} />
                    <span>{label}</span>
                    {typeof count === "number" && <small>{count}</small>}
                  </button>
                ))}
              </nav>
              {personalSection !== "preferences" && (
                <div className="personal-tools-grid">
                  {personalSection === "questionnaires" && (
                    <PersonalQuestionnaires locale={locale} />
                  )}
                  {personalSection === "reading" && (
                    <section>
                      <h3>
                        <Icon name="documents" />{" "}
                        {translate(locale, "Ma file À lire", "My reading list")}
                      </h3>
                      {readingList.length ? (
                        <ul>
                          {readingList.map((item) => (
                            <li key={item.id}>
                              <a
                                className="personal-tools-link"
                                href={`/documents/${encodeURIComponent(item.slug)}`}
                              >
                                {item.title} · v{item.version ?? "—"}
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  updateReadingList(
                                    readingList.filter(
                                      (entry) => entry.id !== item.id,
                                    ),
                                  )
                                }
                              >
                                {translate(locale, "Retirer", "Remove")}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>
                          {translate(
                            locale,
                            "Aucun document dans votre file personnelle.",
                            "Your personal reading list is empty.",
                          )}
                        </p>
                      )}
                    </section>
                  )}
                  {personalSection === "recent" && (
                    <section>
                      <h3>
                        <Icon name="documents" />{" "}
                        {translate(
                          locale,
                          "Consultés récemment",
                          "Recently viewed",
                        )}
                      </h3>
                      {updates && updates.count > 0 && (
                        <div className="document-updates-notice">
                          <strong>
                            {translate(
                              locale,
                              `${updates.count} nouveauté(s) depuis votre dernière visite`,
                              `${updates.count} update(s) since your last visit`,
                            )}
                          </strong>
                          <button
                            type="button"
                            className="personal-tools-action personal-tools-primary"
                            onClick={() =>
                              void fetch("/api/user-tools/updates/seen", {
                                method: "PUT",
                              }).then((response) => {
                                if (response.ok)
                                  setUpdates({
                                    ...updates,
                                    count: 0,
                                    documents: [],
                                  });
                              })
                            }
                          >
                            {translate(
                              locale,
                              "Tout marquer comme vu",
                              "Mark all as seen",
                            )}
                          </button>
                        </div>
                      )}
                      {activities.length > 0 && (
                        <button
                          type="button"
                          className="personal-tools-action danger clear-recent"
                          onClick={() =>
                            void fetch("/api/user-tools/recent", {
                              method: "DELETE",
                            }).then((response) => {
                              if (response.ok) setActivities([]);
                            })
                          }
                        >
                          <Icon name="delete" />{" "}
                          {translate(
                            locale,
                            "Effacer mon historique",
                            "Clear my history",
                          )}
                        </button>
                      )}
                      {activities.length ? (
                        <ul>
                          {activities.map((activity) => (
                            <li
                              key={`${activity.document.id}-${activity.action}`}
                            >
                              <a
                                className="personal-tools-link"
                                href={`/explorer?q=${encodeURIComponent(
                                  activity.document.translations.find(
                                    (item) => item.locale === locale,
                                  )?.title ||
                                    activity.document.translations[0]?.title ||
                                    activity.document.id,
                                )}`}
                              >
                                {activity.document.translations.find(
                                  (item) => item.locale === locale,
                                )?.title ||
                                  activity.document.translations[0]?.title ||
                                  activity.document.id}
                              </a>
                              <small>
                                {new Date(activity.occurredAt).toLocaleString(
                                  locale,
                                )}
                              </small>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>
                          {translate(
                            locale,
                            "Aucune consultation.",
                            "No activity.",
                          )}
                        </p>
                      )}
                    </section>
                  )}
                  {personalSection === "searches" && (
                    <section>
                      <h3>
                        <Icon name="search" />
                        {translate(
                          locale,
                          "Recherches sauvegardées",
                          "Saved searches",
                        )}
                      </h3>
                      {savedSearches.length ? (
                        <ul>
                          {savedSearches.map((search) => (
                            <li key={search.id}>
                              <a
                                className="personal-tools-link"
                                href={`/explorer?${new URLSearchParams(search.filters)}`}
                              >
                                {search.name}
                              </a>
                              <button
                                type="button"
                                className="personal-tools-action danger"
                                onClick={async () => {
                                  await fetch(
                                    `/api/user-tools/saved-searches/${search.id}`,
                                    { method: "DELETE" },
                                  );
                                  await loadUserTools();
                                }}
                              >
                                <Icon name="delete" />
                                <span>
                                  {translate(locale, "Supprimer", "Delete")}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>
                          {translate(
                            locale,
                            "Aucune recherche.",
                            "No saved search.",
                          )}
                        </p>
                      )}
                    </section>
                  )}
                  {personalSection === "access" && (
                    <section>
                      <h3>
                        <Icon name="rules" />
                        {translate(
                          locale,
                          "Demandes d’accès",
                          "Access requests",
                        )}
                      </h3>
                      {accessRequests.length ? (
                        <ul>
                          {accessRequests.map((request) => (
                            <li key={request.id}>
                              <strong
                                className={`personal-request-status ${request.status.toLowerCase()}`}
                              >
                                {accessRequestStatus(request.status, locale)}
                              </strong>{" "}
                              — {request.justification}
                              {request.requestedUntil && (
                                <small>
                                  {translate(
                                    locale,
                                    " · Jusqu’au ",
                                    " · Until ",
                                  )}
                                  {new Date(
                                    request.requestedUntil,
                                  ).toLocaleDateString(locale)}
                                </small>
                              )}
                              {request.decision && <p>{request.decision}</p>}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>
                          {translate(locale, "Aucune demande.", "No request.")}
                        </p>
                      )}
                    </section>
                  )}
                  {personalSection === "reports" && (
                    <section>
                      <h3>
                        <Icon name="audit" />{" "}
                        {translate(
                          locale,
                          "Mes signalements",
                          "My issue reports",
                        )}
                      </h3>
                      {documentReports.length ? (
                        <ul>
                          {documentReports.map((report) => {
                            const translation =
                              report.document.translations.find(
                                (item) => item.locale === locale,
                              ) || report.document.translations[0];
                            return (
                              <li key={report.id}>
                                <a
                                  className="personal-tools-link"
                                  href={`/documents/${encodeURIComponent(report.document.slug)}`}
                                >
                                  {translation?.title || report.document.slug}
                                </a>{" "}
                                <strong
                                  className={`personal-request-status ${report.status.toLowerCase()}`}
                                >
                                  {report.status === "RESOLVED"
                                    ? translate(locale, "Résolu", "Resolved")
                                    : translate(locale, "Ouvert", "Open")}
                                </strong>
                                <p>{report.message || report.reason}</p>
                                {report.resolutionComment && (
                                  <p>
                                    <strong>
                                      {translate(
                                        locale,
                                        "Réponse ISMS :",
                                        "ISMS response:",
                                      )}
                                    </strong>{" "}
                                    {report.resolutionComment}
                                  </p>
                                )}
                                <small>
                                  {new Date(report.createdAt).toLocaleString(
                                    locale,
                                  )}
                                  {report.resolvedAt &&
                                    ` · ${new Date(report.resolvedAt).toLocaleString(locale)}`}
                                </small>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p>
                          {translate(
                            locale,
                            "Aucun signalement documentaire.",
                            "No document issue report.",
                          )}
                        </p>
                      )}
                    </section>
                  )}
                  {personalSection === "notifications" && (
                    <section>
                      <h3>
                        <Icon name="audit" />{" "}
                        {translate(locale, "Notifications", "Notifications")}
                      </h3>
                      {notifications.some(
                        (notification) =>
                          !notification.readAt && !notification.mandatory,
                      ) && (
                        <button
                          type="button"
                          className="mark-all-seen"
                          onClick={async () => {
                            await fetch(
                              "/api/user-tools/notifications/read-all",
                              { method: "PUT" },
                            );
                            await loadUserTools();
                          }}
                        >
                          <Icon name="publish" />
                          {translate(
                            locale,
                            "Tout marquer comme vu",
                            "Mark all as seen",
                          )}
                        </button>
                      )}
                      {notifications.length ? (
                        <ul>
                          {notifications.map((notification) => (
                            <li
                              className={notification.readAt ? "" : "unread"}
                              key={notification.id}
                            >
                              <strong>{notification.title}</strong>
                              <span>{notification.message}</span>
                              <button
                                type="button"
                                className="personal-tools-action"
                                onClick={async () => {
                                  await fetch(
                                    `/api/user-tools/notifications/${notification.id}/${notification.mandatory ? "acknowledge" : "read"}`,
                                    { method: "PUT" },
                                  );
                                  await loadUserTools();
                                }}
                              >
                                <Icon name="publish" />
                                {notification.mandatory
                                  ? translate(
                                      locale,
                                      "Accuser réception",
                                      "Acknowledge",
                                    )
                                  : translate(
                                      locale,
                                      "Marquer comme lu",
                                      "Mark as read",
                                    )}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>
                          {translate(
                            locale,
                            "Aucune notification.",
                            "No notification.",
                          )}
                        </p>
                      )}
                    </section>
                  )}
                </div>
              )}
              {personalSection === "preferences" && (
                <fieldset
                  className="personal-tools-preferences"
                  disabled={savingPreferences}
                  aria-busy={savingPreferences}
                >
                  <legend>
                    {translate(
                      locale,
                      "Préférences d’affichage",
                      "Display preferences",
                    )}
                  </legend>
                  <label>
                    {languageUi[locale].profile}
                    <LanguageSelect
                      value={locale}
                      syncValue={false}
                      onValueChange={(value) =>
                        void saveDisplayPreferences({ locale: value })
                      }
                    />
                  </label>
                  <label>
                    {preferenceCopy[locale].view}
                    <select
                      value={viewMode}
                      onChange={(event) =>
                        void saveDisplayPreferences({
                          viewMode: event.target.value as ViewMode,
                        })
                      }
                    >
                      <option value="list">{t.listView}</option>
                      <option value="grid">{t.gridView}</option>
                    </select>
                  </label>
                  <label>
                    {translate(locale, "Densité", "Density")}
                    <select
                      value={density}
                      onChange={(event) =>
                        void saveDisplayPreferences({
                          density: event.target.value as
                            | "comfortable"
                            | "compact",
                        })
                      }
                    >
                      <option value="comfortable">
                        {translate(locale, "Confortable", "Comfortable")}
                      </option>
                      <option value="compact">
                        {translate(locale, "Compacte", "Compact")}
                      </option>
                    </select>
                  </label>
                  <label>
                    {translate(locale, "Taille du texte", "Text size")}
                    <select
                      value={textScale}
                      onChange={(event) =>
                        void saveDisplayPreferences({
                          textScale: Number(event.target.value),
                        })
                      }
                    >
                      <option value={85}>85 %</option>
                      <option value={100}>100 %</option>
                      <option value={115}>115 %</option>
                      <option value={130}>130 %</option>
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={highContrast}
                      onChange={(event) =>
                        void saveDisplayPreferences({
                          highContrast: event.target.checked,
                        })
                      }
                    />
                    {translate(locale, "Contraste renforcé", "High contrast")}
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={reducedMotion}
                      onChange={(event) =>
                        void saveDisplayPreferences({
                          reducedMotion: event.target.checked,
                        })
                      }
                    />
                    {translate(
                      locale,
                      "Réduire les animations",
                      "Reduce motion",
                    )}
                  </label>
                  <button
                    type="button"
                    className="primary"
                    onClick={() =>
                      void saveDisplayPreferences({
                        viewMode: "list",
                        density: "comfortable",
                        textScale: 100,
                        highContrast: false,
                        reducedMotion: false,
                      })
                    }
                  >
                    {preferenceCopy[locale].reset}
                  </button>
                  {preferenceResult && (
                    <p
                      className={
                        preferenceResult === "failed" ? "error-state" : "notice"
                      }
                      role={preferenceResult === "failed" ? "alert" : "status"}
                    >
                      {preferenceCopy[locale][preferenceResult]}
                    </p>
                  )}
                </fieldset>
              )}
            </div>
            <footer className="personal-tools-footer">
              <button type="button" onClick={() => setToolsOpen(false)}>
                {translate(locale, "Fermer mon espace", "Close my workspace")}
              </button>
            </footer>
          </section>
        </div>
      )}
      {opened && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={closeDocument}
        >
          <section
            className={`modal document-modal ${viewerExpanded ? "expanded" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="viewer-header">
              <h2 id="document-title">
                {titleFor(opened, openedLocale || locale)}
              </h2>
              <div className="viewer-actions">
                <button
                  type="button"
                  className="viewer-copy-link"
                  onClick={async () => {
                    const id = opened.id;
                    const url = documentShareUrl(
                      window.location.origin,
                      opened.slug,
                    );
                    setCopiedDocumentId(null);
                    setLinkCopyFallback(null);
                    if (await copyDocumentLink(url)) setCopiedDocumentId(id);
                    else setLinkCopyFallback({ id, url });
                  }}
                >
                  <Icon name="publish" />
                  <span>
                    {copiedDocumentId === opened.id
                      ? translate(locale, "Lien copié", "Link copied")
                      : translate(locale, "Copier le lien", "Copy link")}
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={opened.favorite}
                  aria-label={
                    opened.favorite
                      ? translate(
                          locale,
                          "Retirer des favoris",
                          "Remove from favorites",
                        )
                      : translate(
                          locale,
                          "Ajouter aux favoris",
                          "Add to favorites",
                        )
                  }
                  title={
                    opened.favorite
                      ? translate(
                          locale,
                          "Retirer des favoris",
                          "Remove from favorites",
                        )
                      : translate(
                          locale,
                          "Ajouter aux favoris",
                          "Add to favorites",
                        )
                  }
                  onClick={() => void toggleFavorite(opened)}
                >
                  {opened.favorite ? "★ FAV" : "☆ FAV"}
                </button>
                <button
                  type="button"
                  disabled={openedIndex <= 0}
                  onClick={() => setOpened(documents[openedIndex - 1])}
                  aria-label={translate(
                    locale,
                    "Document précédent",
                    "Previous document",
                  )}
                  title={translate(
                    locale,
                    "Document précédent",
                    "Previous document",
                  )}
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={
                    openedIndex < 0 || openedIndex >= documents.length - 1
                  }
                  onClick={() => setOpened(documents[openedIndex + 1])}
                  aria-label={translate(
                    locale,
                    "Document suivant",
                    "Next document",
                  )}
                  title={translate(locale, "Document suivant", "Next document")}
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => setViewerExpanded((current) => !current)}
                  aria-label={viewerExpanded ? t.collapse : t.expand}
                  title={viewerExpanded ? t.collapse : t.expand}
                >
                  <Icon name={viewerExpanded ? "collapse" : "expand"} />
                </button>
                <button
                  type="button"
                  className="modal-close"
                  onClick={closeDocument}
                  aria-label={t.close}
                  title={t.close}
                >
                  ×
                </button>
              </div>
            </div>
            {linkCopyFallback?.id === opened.id && (
              <div className="error-state" role="status">
                <label>
                  {
                    {
                      fr: "Copie automatique indisponible. Lien du document :",
                      en: "Automatic copying unavailable. Document link:",
                      es: "Copia automática no disponible. Enlace del documento:",
                      sk: "Automatické kopírovanie nie je dostupné. Odkaz na dokument:",
                    }[locale]
                  }
                  <input
                    type="url"
                    readOnly
                    autoFocus
                    value={linkCopyFallback.url}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </label>
              </div>
            )}
            <div className="modal-locales">
              {interfaceLocales
                .filter((item) => openedLocales.includes(item))
                .map((item) =>
                  opened.externalUrl && !opened.versions.length ? (
                    <span className="document-language-label" key={item}>
                      {item.toUpperCase()}
                    </span>
                  ) : (
                    <button
                      key={item}
                      className={openedLocale === item ? "selected" : ""}
                      onClick={() =>
                        setSelectedLocales((current) => ({
                          ...current,
                          [opened.id]: item,
                        }))
                      }
                    >
                      {item.toUpperCase()}
                    </button>
                  ),
                )}
            </div>
            <ReaderInformation
              key={opened.id}
              summary={translate(
                locale,
                "Informations documentaires",
                "Document information",
              )}
            >
              <dl className="document-reader-meta">
                <div>
                  <dt>{translate(locale, "Emplacement", "Location")}</dt>
                  <dd>
                    {locale === "fr"
                      ? opened.space.nameFr
                      : opened.space.nameEn}
                    {opened.category
                      ? ` / ${locale === "fr" ? opened.category.nameFr : opened.category.nameEn}`
                      : ""}
                  </dd>
                </div>
                <div>
                  <dt>{translate(locale, "Fichier", "File")}</dt>
                  <dd>
                    {opened.externalUrl
                      ? translate(locale, "Lien externe", "External link")
                      : fileLabel(openedVersion?.storedFile.mimeType)}
                  </dd>
                </div>
                <div>
                  <dt>{translate(locale, "Version", "Version")}</dt>
                  <dd>
                    {openedVersion
                      ? versionLabel(openedVersion)
                      : opened.externalUrl
                        ? translate(
                            locale,
                            "Gérée à la source",
                            "Managed at source",
                          )
                        : "—"}
                  </dd>
                </div>
                <div>
                  <dt>{translate(locale, "Langue", "Language")}</dt>
                  <dd>{openedLocale?.toUpperCase() || "—"}</dd>
                </div>
                {Object.entries(opened.metadata || {})
                  .filter(([field, value]) =>
                    field === "ged.keywords"
                      ? metadataKeywords(value).length > 0
                      : value.trim(),
                  )
                  .map(([field, value]) => (
                    <div className="document-reader-custom-field" key={field}>
                      <dt>
                        {metadataLabel(field, (fr, en) =>
                          translate(locale, fr, en),
                        )}
                      </dt>
                      <dd
                        className={
                          field === "ged.keywords"
                            ? "document-metadata-keywords"
                            : undefined
                        }
                      >
                        {field === "ged.keywords"
                          ? metadataKeywords(value).map((keyword) => (
                              <a
                                key={keyword}
                                href={`/explorer?q=${encodeURIComponent(keyword)}`}
                              >
                                {keyword}
                              </a>
                            ))
                          : metadataDisplayValue(
                              field,
                              value,
                              (fr, en) => translate(locale, fr, en),
                              locale,
                            )}
                      </dd>
                    </div>
                  ))}
              </dl>
            </ReaderInformation>
            {openedVersion?.changeDetails &&
              (openedVersion.changeDetails.added?.length || 0) +
                (openedVersion.changeDetails.removed?.length || 0) +
                (openedVersion.changeDetails.modified?.length || 0) >
                0 && (
                <details className="document-change-details">
                  <summary>
                    {translate(
                      locale,
                      "Comparer avec la version précédente",
                      "Compare with the previous version",
                    )}
                  </summary>
                  {openedVersion.changeDetails.modified?.map(
                    (change, index) => (
                      <div
                        className="change-modified"
                        key={`modified-${index}`}
                      >
                        <div>
                          <strong>
                            {
                              {
                                fr: "Avant",
                                en: "Before",
                                es: "Antes",
                                sk: "Predtým",
                              }[locale]
                            }
                          </strong>
                          <del>{change.before}</del>
                        </div>
                        <div>
                          <strong>
                            {
                              {
                                fr: "Après",
                                en: "After",
                                es: "Después",
                                sk: "Potom",
                              }[locale]
                            }
                          </strong>
                          <ins>{change.after}</ins>
                        </div>
                      </div>
                    ),
                  )}
                  {openedVersion.changeDetails.removed?.map((value, index) => (
                    <del key={`removed-${index}`}>{value}</del>
                  ))}
                  {openedVersion.changeDetails.added?.map((value, index) => (
                    <ins key={`added-${index}`}>{value}</ins>
                  ))}
                </details>
              )}
            {/* Viewer on the left, GED tools in a collapsible side column. */}
            <div className="document-reader-layout">
              <div className="document-reader-main">
                {openedPdf && opened?.permissions.preview && (
                  <div
                    className="pdf-toolbar"
                    role="toolbar"
                    aria-label={t.pdfControls}
                  >
                    <div className="pdf-zoom-controls">
                      <button
                        type="button"
                        onClick={() => changePdfZoom(-1)}
                        disabled={pdfZoom === 50}
                        aria-label={t.zoomOut}
                        title={`${t.zoomOut} (-)`}
                      >
                        −
                      </button>
                      <output aria-label={t.zoomLevel}>
                        {typeof pdfZoom === "number"
                          ? `${pdfZoom}%`
                          : t.automaticZoom}
                      </output>
                      <button
                        type="button"
                        onClick={() => changePdfZoom(1)}
                        disabled={pdfZoom === 200}
                        aria-label={t.zoomIn}
                        title={`${t.zoomIn} (+)`}
                      >
                        +
                      </button>
                    </div>
                    <div className="pdf-page-controls">
                      <button
                        type="button"
                        disabled={pdfPage <= 1}
                        aria-label={translate(locale, "Précédent", "Previous")}
                        onClick={() =>
                          setPdfPage((current) => Math.max(1, current - 1))
                        }
                      >
                        <Icon name="chevron" transform="rotate(180)" />
                      </button>
                      <label>
                        <span>{translate(locale, "Page", "Page")}</span>
                        <input
                          type="number"
                          min="1"
                          max={pdfPageCount ?? undefined}
                          value={pdfPage}
                          onChange={(event) =>
                            setPdfPage(
                              Math.min(
                                normalizePdfPage(Number(event.target.value)),
                                pdfPageCount ?? Number.MAX_SAFE_INTEGER,
                              ),
                            )
                          }
                        />
                        <output aria-live="polite">
                          {pdfPageCount !== null ? `/ ${pdfPageCount}` : ""}
                        </output>
                      </label>
                      <button
                        type="button"
                        disabled={
                          pdfPageCount !== null && pdfPage >= pdfPageCount
                        }
                        aria-label={translate(locale, "Suivant", "Next")}
                        onClick={() =>
                          setPdfPage((current) =>
                            Math.min(
                              current + 1,
                              pdfPageCount ?? Number.MAX_SAFE_INTEGER,
                            ),
                          )
                        }
                      >
                        <Icon name="chevron" />
                      </button>
                    </div>
                    <button
                      type="button"
                      className={pdfZoom === "page-width" ? "selected" : ""}
                      onClick={() => setPdfZoom("page-width")}
                      aria-pressed={pdfZoom === "page-width"}
                    >
                      {t.fitWidth}
                    </button>
                    <button
                      type="button"
                      className={pdfZoom === "page-fit" ? "selected" : ""}
                      onClick={() => setPdfZoom("page-fit")}
                      aria-pressed={pdfZoom === "page-fit"}
                    >
                      {t.fitPage}
                    </button>
                    {opened.permissions.download && (
                      <a
                        className="pdf-mobile-action"
                        href={`/api/documents/${opened.id}/download?locale=${openedLocale}`}
                        title={t.download}
                        aria-label={t.download}
                      >
                        <Icon name="download" />
                      </a>
                    )}
                    <button
                      type="button"
                      className="pdf-mobile-action"
                      onClick={closeDocument}
                      aria-label={t.close}
                    >
                      ×
                    </button>
                  </div>
                )}
                {opened.externalUrl && opened.permissions.preview && (
                  <div className="document-external-link">
                    <ExternalThumbnail id={opened.id} fallback="" />
                    <p>
                      {
                        (
                          opened.translations.find(
                            (item) => item.locale === openedLocale,
                          ) || opened.translations[0]
                        )?.description
                      }
                    </p>
                    <ExternalDocumentLink
                      url={opened.externalUrl}
                      title={titleFor(opened, openedLocale || locale)}
                      locale={locale}
                    />
                  </div>
                )}
                {openedVersion && opened.permissions.preview ? (
                  <>
                    <div className="document-preview-frame">
                      {openedPdf ? (
                        <PdfPreview
                          url={openedContentUrl}
                          title={titleFor(opened, openedLocale || locale)}
                          page={pdfPage}
                          zoom={pdfZoom}
                          locale={locale}
                          onPageCount={handlePdfPageCount}
                        />
                      ) : openedVersion.storedFile.mimeType.startsWith(
                          "image/",
                        ) ||
                        openedVersion.storedFile.mimeType === "text/plain" ? (
                        <iframe
                          title={titleFor(opened, openedLocale || locale)}
                          key={openedContentUrl}
                          src={openedContentUrl}
                        />
                      ) : [wordMime, excelMime].includes(
                          openedVersion.storedFile.mimeType,
                        ) ? (
                        <OfficePreview
                          url={`/api/documents/${opened.id}/content?locale=${openedLocale}`}
                          mimeType={openedVersion.storedFile.mimeType}
                          locale={locale}
                        />
                      ) : (
                        <p>{t.previewError}</p>
                      )}
                      {opened.sensitive && (
                        <SensitiveWatermark
                          position={opened.watermarkPosition}
                        />
                      )}
                    </div>
                    <div className="document-viewer-footer">
                      {opened.permissions.download ? (
                        <a
                          className="primary-link"
                          href={`/api/documents/${opened.id}/download?locale=${openedLocale}`}
                        >
                          <Icon name="download" /> {t.download}
                        </a>
                      ) : (
                        <strong className="readonly-label">{t.readonly}</strong>
                      )}
                      <button
                        className="report-document-button"
                        type="button"
                        onClick={() => {
                          setReportReason("OUTDATED");
                          setReportMessage("");
                          setReportFeedback("");
                          setActionError("");
                          setReporting(opened);
                        }}
                      >
                        <Icon name="audit" />
                        {translate(
                          locale,
                          "Signaler un problème",
                          "Report an issue",
                        )}
                      </button>
                    </div>
                    {reportFeedback && (
                      <p className="success-text" role="status">
                        {reportFeedback}
                      </p>
                    )}
                  </>
                ) : openedVersion ? (
                  <p>{t.previewUnavailable}</p>
                ) : opened.externalUrl ? null : (
                  <p>{t.fileUnavailable}</p>
                )}
              </div>
              {opened.sensitive && opened.status === "PUBLISHED" && (
                <SensitiveShare
                  key={`share-${opened.id}`}
                  documentId={opened.id}
                  locale={locale}
                />
              )}
              <DocumentGedPanel
                key={`ged-${opened.id}`}
                documentId={opened.id}
                locale={locale}
                onVersionRestored={() => {
                  const id = opened.id;
                  void fetch(`/api/documents/${encodeURIComponent(id)}`, {
                    cache: "no-store",
                  })
                    .then((response) =>
                      response.ok
                        ? (response.json() as Promise<PortalDocument>)
                        : null,
                    )
                    .then((document) => {
                      if (document)
                        setOpened((current) =>
                          current?.id === id ? document : current,
                        );
                    })
                    .catch(() => undefined);
                }}
              />
            </div>
          </section>
        </div>
      )}
      {securityReportOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setSecurityReportOpen(false)}
        >
          <section
            className="modal small-modal security-report-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="security-report-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label={t.close}
              onClick={() => setSecurityReportOpen(false)}
            >
              ×
            </button>
            <h2 id="security-report-title">
              {translate(
                locale,
                "Signaler un événement de sécurité",
                "Report a security event",
              )}
            </h2>
            <p>
              {translate(
                locale,
                "Un numéro de suivi vous sera remis après l’envoi.",
                "A tracking reference will be provided after submission.",
              )}
            </p>
            <form
              className="admin-form"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const response = await fetch(
                  "/api/user-tools/security-reports",
                  {
                    method: "POST",
                    body: form,
                  },
                );
                if (!response.ok) {
                  setSecurityReportFeedback(
                    translate(
                      locale,
                      "Le signalement n’a pas pu être envoyé.",
                      "The report could not be sent.",
                    ),
                  );
                  return;
                }
                const result = (await response.json()) as {
                  reference: string;
                };
                setSecurityReportFeedback(
                  translate(
                    locale,
                    `Signalement enregistré : ${result.reference}`,
                    `Report recorded: ${result.reference}`,
                  ),
                );
                event.currentTarget.reset();
              }}
            >
              <label>
                {translate(locale, "Type", "Type")}
                <select name="category" required defaultValue="INCIDENT">
                  <option value="INCIDENT">
                    {translate(locale, "Incident", "Incident")}
                  </option>
                  <option value="PHISHING">Phishing</option>
                  <option value="LOST_DEVICE">
                    {translate(locale, "Matériel perdu", "Lost device")}
                  </option>
                  <option value="POLICY_BREACH">
                    {translate(locale, "Écart de politique", "Policy breach")}
                  </option>
                  <option value="OTHER">
                    {translate(locale, "Autre", "Other")}
                  </option>
                </select>
              </label>
              <label>
                {translate(locale, "Urgence", "Urgency")}
                <select name="urgency" required defaultValue="MEDIUM">
                  <option value="LOW">
                    {translate(locale, "Faible", "Low")}
                  </option>
                  <option value="MEDIUM">
                    {translate(locale, "Moyenne", "Medium")}
                  </option>
                  <option value="HIGH">
                    {translate(locale, "Élevée", "High")}
                  </option>
                  <option value="CRITICAL">
                    {translate(locale, "Critique", "Critical")}
                  </option>
                </select>
              </label>
              <label>
                {translate(locale, "Description", "Description")}
                <textarea
                  name="description"
                  required
                  minLength={10}
                  maxLength={4000}
                  rows={6}
                />
              </label>
              <label>
                {translate(
                  locale,
                  "Pièce jointe sûre (facultative)",
                  "Safe attachment (optional)",
                )}
                <input
                  type="file"
                  name="attachment"
                  accept=".pdf,.png,.jpg,.jpeg,.txt"
                />
                <small>
                  {translate(
                    locale,
                    "PDF, PNG, JPEG ou TXT, 10 Mo maximum. Analyse antivirus obligatoire.",
                    "PDF, PNG, JPEG or TXT, 10 MB maximum. Antivirus scanning is mandatory.",
                  )}
                </small>
              </label>
              {securityReportFeedback && (
                <p role="status">{securityReportFeedback}</p>
              )}
              <button className="primary">
                {translate(locale, "Envoyer", "Submit")}
              </button>
            </form>
          </section>
        </div>
      )}
      {reporting && (
        <div
          className="modal-backdrop report-modal-backdrop"
          role="presentation"
          onMouseDown={() => setReporting(null)}
        >
          <section
            className="modal small-modal report-document-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-document-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              onClick={() => setReporting(null)}
              aria-label={t.close}
            >
              ×
            </button>
            <span className="report-modal-icon" aria-hidden="true">
              <Icon name="audit" />
            </span>
            <h2 id="report-document-title">
              {translate(locale, "Signaler un problème", "Report an issue")}
            </h2>
            <p>
              {translate(
                locale,
                `Document : ${titleFor(reporting, locale)}`,
                `Document: ${titleFor(reporting, locale)}`,
              )}
            </p>
            <form
              className="report-document-form"
              onSubmit={async (event) => {
                event.preventDefault();
                setReportSubmitting(true);
                setActionError("");
                const response = await fetch(
                  "/api/user-tools/document-reports",
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      documentId: reporting.id,
                      reason: reportReason,
                      message: reportMessage.trim() || undefined,
                    }),
                  },
                ).catch(() => null);
                setReportSubmitting(false);
                if (!response?.ok) {
                  setActionError(
                    translate(
                      locale,
                      "Le signalement n’a pas pu être envoyé. Réessayez.",
                      "The report could not be sent. Please try again.",
                    ),
                  );
                  return;
                }
                setReportFeedback(
                  translate(
                    locale,
                    "Signalement envoyé à l’équipe ISMS.",
                    "Report sent to the ISMS team.",
                  ),
                );
                setReporting(null);
              }}
            >
              <label>
                {translate(locale, "Type de problème", "Issue type")}
                <select
                  value={reportReason}
                  onChange={(event) =>
                    setReportReason(event.target.value as typeof reportReason)
                  }
                >
                  <option value="OUTDATED">
                    {translate(
                      locale,
                      "Document obsolète",
                      "Outdated document",
                    )}
                  </option>
                  <option value="INCORRECT">
                    {translate(
                      locale,
                      "Information incorrecte",
                      "Incorrect information",
                    )}
                  </option>
                  <option value="SENSITIVE">
                    {translate(locale, "Contenu sensible", "Sensitive content")}
                  </option>
                  <option value="OTHER">
                    {translate(locale, "Autre problème", "Other issue")}
                  </option>
                </select>
              </label>
              <label>
                {translate(locale, "Commentaire", "Comment")}
                <textarea
                  maxLength={2000}
                  rows={5}
                  value={reportMessage}
                  onChange={(event) => setReportMessage(event.target.value)}
                  placeholder={translate(
                    locale,
                    "Décrivez brièvement le problème constaté…",
                    "Briefly describe the issue…",
                  )}
                />
              </label>
              {actionError && (
                <p className="error-state" role="alert">
                  {actionError}
                </p>
              )}
              <div className="report-document-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setReporting(null)}
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="primary"
                  disabled={reportSubmitting}
                >
                  {reportSubmitting
                    ? translate(locale, "Envoi…", "Sending…")
                    : translate(
                        locale,
                        "Envoyer le signalement",
                        "Send report",
                      )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {editing && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="modal small-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-document-title"
          >
            <h2 id="edit-document-title">{t.edit}</h2>
            <form
              className="admin-form"
              onSubmit={async (event) => {
                event.preventDefault();
                setActionError("");
                const values = Object.fromEntries(
                  new FormData(event.currentTarget),
                );
                const categoryId = String(values.categoryId || "") || null;
                const currentCategoryId = editing.category?.id || null;
                const currentTranslation = editing.translations.find(
                  (translation) => translation.locale === editLocale,
                );
                const metadataChanged =
                  String(values.title).trim() !==
                    (currentTranslation?.title || "") ||
                  String(values.description || "").trim() !==
                    (currentTranslation?.description || "") ||
                  JSON.stringify(editMetadata) !==
                    JSON.stringify(editing.metadata || {});
                const categoryChanged = categoryId !== currentCategoryId;
                const languageChanged =
                  editing.versions.find(
                    (version) => version.id === editVersionId,
                  )?.locale !== editLocale;
                const response =
                  metadataChanged || categoryChanged || languageChanged
                    ? await fetch(`/api/documents/${editing.id}/metadata`, {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          expectedUpdatedAt: editing.updatedAt,
                          locale: editLocale,
                          versionId: editVersionId || undefined,
                          title: values.title,
                          description: values.description,
                          categoryId,
                          ...(JSON.stringify(editMetadata) !==
                          JSON.stringify(editing.metadata || {})
                            ? { metadata: editMetadata }
                            : {}),
                        }),
                      })
                    : null;
                if (response && !response.ok) {
                  setActionError(await responseMessage(response, t.error));
                  return;
                }
                const externalUrl = String(values.externalUrl || "").trim();
                if (externalUrl !== (editing.externalUrl || "")) {
                  const linkResponse = await fetch(
                    `/api/documents/${editing.id}/external-link`,
                    {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ url: externalUrl || null }),
                    },
                  );
                  if (!linkResponse.ok) {
                    setActionError(
                      await responseMessage(linkResponse, t.error),
                    );
                    return;
                  }
                }
                setEditing(null);
                await loadDocuments();
              }}
            >
              <label>
                {translate(locale, "Langue", "Language")}
                <LanguageSelect
                  name="locale"
                  value={editLocale}
                  preserveCurrent
                  onValueChange={(selected) => {
                    setEditLocale(selected);
                    const fields = translationFields(editing, selected);
                    setEditTitle(fields.title);
                    setEditDescription(fields.description);
                  }}
                />
              </label>
              <label>
                {translate(locale, "Titre", "Title")}
                <input
                  name="title"
                  required
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                />
              </label>
              <label>
                {translate(locale, "Description", "Description")}
                <textarea
                  name="description"
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                />
              </label>
              <label>
                {translate(locale, "Catégorie", "Category")}
                <select
                  name="categoryId"
                  defaultValue={editing.category?.id || ""}
                >
                  <option value="">
                    {translate(locale, "Sans catégorie", "No category")}
                  </option>
                  {populatedCategories(
                    identity?.spaces.find(
                      (space) => space.id === editing.space.id,
                    ) || editing.space,
                  ).map((category) => (
                    <option key={category.id} value={category.id}>
                      {"  ".repeat(category.depth)}
                      {locale === "fr" ? category.nameFr : category.nameEn}
                    </option>
                  ))}
                </select>
              </label>
              <CustomMetadataFields
                value={editMetadata}
                onChange={setEditMetadata}
                t={(fr, en) => translate(locale, fr, en)}
              />
              <ExternalLinkEditor
                documentId={editing.id}
                externalUrl={editing.externalUrl}
                locale={locale}
                onChanged={async () => {
                  setEditing(null);
                  await loadDocuments();
                }}
              />
              <SensitivityToggle
                documentId={editing.id}
                sensitive={editing.sensitive}
                linkOnly={
                  Boolean(editing.externalUrl) && editing.versions.length === 0
                }
                locale={locale}
                onChanged={async () => {
                  setEditing(null);
                  await loadDocuments();
                }}
              />
              {actionError && (
                <p className="error-state" role="alert">
                  {actionError}
                </p>
              )}
              <div className="button-row">
                <button className="primary">{t.save}</button>
                <button type="button" onClick={() => setEditing(null)}>
                  {t.cancel}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {versioning && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="modal small-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-version-title"
          >
            <h2 id="new-version-title">
              {translate(
                locale,
                "Déposer une nouvelle version",
                "Upload a new version",
              )}
            </h2>
            <form
              className="admin-form"
              onSubmit={async (event) => {
                event.preventDefault();
                setActionError("");
                const data = new FormData(event.currentTarget);
                if (uploadInFlight.current) return;
                uploadInFlight.current = true;
                try {
                  const response = await fetch("/api/documents/upload", {
                    method: "POST",
                    body: uploadAttempt(data, uploadRetry),
                  });
                  if (!response.ok) {
                    setActionError(
                      await responseMessage(response, t.depositError),
                    );
                    return;
                  }
                } catch (error) {
                  setActionError(
                    error instanceof Error ? error.message : t.depositError,
                  );
                  return;
                } finally {
                  uploadInFlight.current = false;
                }
                uploadRetry.current = null;
                setVersioning(null);
                await loadDocuments();
              }}
            >
              <input name="documentId" type="hidden" value={versioning.id} />
              <input name="spaceId" type="hidden" value={versioning.space.id} />
              <fieldset className="document-language-field">
                <legend>{t.documentLanguage}</legend>
                <LanguageSelect
                  name="locale"
                  defaultValue={versioning.versions[0]?.locale || locale}
                  preserveCurrent
                  required
                />
              </fieldset>
              <label>
                {t.title}
                <input
                  name="title"
                  required
                  maxLength={200}
                  defaultValue={
                    translationFields(
                      versioning,
                      isLocale(versioning.versions[0]?.locale)
                        ? versioning.versions[0].locale
                        : locale,
                    ).title
                  }
                />
              </label>
              <label>
                {translate(locale, "Résumé des changements", "Change summary")}
                <textarea name="changeSummary" required maxLength={2000} />
              </label>
              <label>
                {t.file}
                <input
                  name="file"
                  type="file"
                  required
                  accept={documentFileAccept}
                />
              </label>
              <small>{t.acceptedFiles}</small>
              <label className="check">
                <input
                  name="suppressEmailNotifications"
                  value="true"
                  type="checkbox"
                />
                {translate(
                  locale,
                  "Ne pas envoyer d’e-mail",
                  "Do not send email notifications",
                )}
              </label>
              {actionError && (
                <p className="error-state" role="alert">
                  {actionError}
                </p>
              )}
              <div className="button-row">
                <button className="primary">
                  {translate(locale, "Déposer et analyser", "Upload and scan")}
                </button>
                <button type="button" onClick={() => setVersioning(null)}>
                  {t.cancel}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {depositOpen && selectedSpace && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setDepositOpen(false)}
        >
          <section
            className="modal small-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="deposit-document-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="deposit-document-title">{t.depositDocument}</h2>
            <p>
              {locale === "fr" ? selectedSpace.nameFr : selectedSpace.nameEn}
            </p>
            <form
              className="admin-form"
              onSubmit={async (event) => {
                event.preventDefault();
                setActionError("");
                const data = new FormData(event.currentTarget);
                data.set("spaceId", selectedSpace.id);
                if (uploadInFlight.current) return;
                uploadInFlight.current = true;
                let response: Response;
                try {
                  if (depositExternal) {
                    const image = data.get("thumbnail");
                    response = await fetch("/api/documents/external", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        spaceId: selectedSpace.id,
                        categoryId: data.get("categoryId") || undefined,
                        locale: data.get("locale"),
                        title: data.get("title"),
                        description: data.get("description") || undefined,
                        url: data.get("url"),
                        thumbnail:
                          image instanceof File && image.size
                            ? await prepareBrandLogo(image)
                            : null,
                        sensitive: data.get("sensitive") === "true",
                        suppressEmailNotifications:
                          data.get("suppressEmailNotifications") === "true",
                      }),
                    });
                  } else {
                    response = await fetch("/api/documents/upload", {
                      method: "POST",
                      body: uploadAttempt(data, uploadRetry),
                    });
                  }
                } catch (error) {
                  setActionError(
                    error instanceof Error ? error.message : t.depositError,
                  );
                  return;
                } finally {
                  uploadInFlight.current = false;
                }
                if (!response.ok) {
                  setActionError(
                    await responseMessage(response, t.depositError),
                  );
                  return;
                }
                setDepositOpen(false);
                uploadRetry.current = null;
                await loadDocuments();
              }}
            >
              <fieldset className="document-language-field">
                <legend>{t.documentLanguage}</legend>
                <LanguageSelect name="locale" defaultValue={locale} required />
                <small>{t.documentLanguageHint}</small>
              </fieldset>
              <label>
                {t.title}
                <input name="title" required maxLength={200} />
              </label>
              <label>
                {t.description}
                <textarea name="description" maxLength={2000} />
              </label>
              <label>
                {translate(locale, "Catégorie", "Category")}
                <select
                  name="categoryId"
                  defaultValue={
                    selectedSpace.categories.some(
                      (item) => item.id === category,
                    )
                      ? category
                      : ""
                  }
                >
                  <option value="">
                    {translate(locale, "Sans catégorie", "No category")}
                  </option>
                  {populatedCategories(selectedSpace).map((item) => (
                    <option key={item.id} value={item.id}>
                      {`${"— ".repeat(item.depth)}${locale === "fr" ? item.nameFr : item.nameEn}`}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {translate(locale, "Résumé des changements", "Change summary")}
                <textarea name="changeSummary" maxLength={2000} />
              </label>
              <DocumentSourceChoice
                external={depositExternal}
                onChange={setDepositExternal}
                locale={locale}
              />
              {depositExternal ? (
                <ExternalSourceFields locale={locale} />
              ) : (
                <>
                  <label>
                    {t.file}
                    <input
                      name="file"
                      type="file"
                      required
                      accept={documentFileAccept}
                    />
                  </label>
                  <small>{t.acceptedFiles}</small>
                  <StorageSelect spaceId={selectedSpace.id} locale={locale} />
                </>
              )}
              <SensitiveDepositOption
                locale={locale}
                external={depositExternal}
              />
              <label className="check">
                <input
                  name="suppressEmailNotifications"
                  value="true"
                  type="checkbox"
                />
                {translate(
                  locale,
                  "Ne pas envoyer d’alerte e-mail pour ce dépôt ou sa publication",
                  "Do not send email notifications for this upload or publication",
                )}
              </label>
              {actionError && <p className="error-state">{actionError}</p>}
              <div className="button-row">
                <button className="primary">{t.deposit}</button>
                <button type="button" onClick={() => setDepositOpen(false)}>
                  {t.cancel}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return <Portal />;
}
