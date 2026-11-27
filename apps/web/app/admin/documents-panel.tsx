"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ComponentType,
} from "react";
import type { Locale } from "../i18n/locale";
import { documentStatuses } from "../document-status";
import { isLocale } from "../i18n/locale";
import { LanguageSelect } from "../language-controls";
import { Icon } from "../icons";
import { StorageSelect } from "../storage-select";
import { BatchImport } from "../batch-import";
import { DocumentMetadataFields } from "../document-metadata-fields";
import { ManagementViewToggle, useManagementView } from "../management-view";
import {
  DocumentBulkEditor,
  DocumentHistory,
  DocumentQuality,
  DocumentSearchForm,
} from "../document-management";
import {
  readMetadataFilters,
  type MetadataFilters,
} from "../document-management-copy";
import { uploadAttempt, type UploadAttempt } from "../upload-attempt";
import {
  translationFields,
  latestVersion,
  validateUpload,
  documentFileAccept,
} from "../moderator/document-model";
import { api } from "./api-client";
import {
  flattenCategories,
  paginationItems,
  type AdminDocument,
  type Space,
} from "./document-model";
import { prepareBrandLogo } from "../branding";
import { ExternalLinkEditor } from "../external-link-editor";
import {
  DocumentSourceChoice,
  ExternalSourceFields,
} from "../document-source-fields";
import { SensitiveShare } from "../sensitive-share";
import { publicationSummary } from "../publication-summary";
import { SensitivityToggle } from "../sensitive-controls";

export function DocumentsPanel({
  metadataOnly = false,
  locale,
  t,
  confirmAction,
  EmptyState,
  statusLabel,
  spaces,
  search,
  onSearch,
  refreshing,
  onChanged,
  onError,
}: {
  metadataOnly?: boolean;
  locale: Locale;
  t: (fr: string, en?: string) => string;
  confirmAction: (message: string) => Promise<boolean>;
  EmptyState: ComponentType<{ fr: string; en: string; compact?: boolean }>;
  statusLabel: (value: string) => string;
  spaces: Space[];
  search: string;
  onSearch: (value: string) => void;
  refreshing: boolean;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [spaceId, setSpaceId] = useState("");
  const [managementView, changeManagementView] = useManagementView();
  const [metadataSearch, setMetadataSearch] = useState<MetadataFilters>({});
  const [versionUploadDocument, setVersionUploadDocument] =
    useState<AdminDocument | null>(null);
  const [editingMetadataDocument, setEditingMetadataDocument] =
    useState<AdminDocument | null>(null);
  const [editedCategoryId, setEditedCategoryId] = useState("");
  const [editedLocale, setEditedLocale] = useState<Locale>("fr");
  const [editedTitle, setEditedTitle] = useState("");
  const [editedDescription, setEditedDescription] = useState("");
  const [editedMetadata, setEditedMetadata] = useState<Record<string, string>>(
    {},
  );
  const [savingMetadata, setSavingMetadata] = useState(false);
  const metadataInFlight = useRef(false);
  const metadataUpdatedAt = useRef<string | undefined>(undefined);
  const [metadataSaved, setMetadataSaved] = useState(false);
  const uploadInFlight = useRef(false);
  const uploadRetry = useRef<UploadAttempt | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sensitive, setSensitive] = useState(false);
  const [externalOnly, setExternalOnly] = useState(false);
  const [watermarkPosition, setWatermarkPosition] = useState<
    "HEADER" | "CENTER" | "FOOTER"
  >("CENTER");
  const [documentPage, setDocumentPage] = useState(1);
  const [pageDocuments, setPageDocuments] = useState<AdminDocument[]>([]);
  const [documentTotal, setDocumentTotal] = useState(0);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [changingStatus, setChangingStatus] = useState<string | null>(null);
  const statusInFlight = useRef(false);
  const documentRequest = useRef(0);
  const documentController = useRef<AbortController | null>(null);
  const [documentQuery, setDocumentQuery] = useState(
    search.trim().slice(0, 200),
  );
  const [documentSort, setDocumentSort] = useState("updatedAt");
  const [documentStatus, setDocumentStatus] = useState("");
  const [viewReady, setViewReady] = useState(false);
  useEffect(() => {
    const restore = () => {
      const query = new URLSearchParams(window.location.search);
      setMetadataSearch(readMetadataFilters(query));
      const page = Number(query.get("docPage") || 1);
      setDocumentPage(
        Number.isSafeInteger(page) && page > 0 ? Math.min(page, 1000000) : 1,
      );
      const sort = query.get("docSort") || "updatedAt";
      const status = query.get("docStatus") || "";
      setDocumentStatus(
        documentStatuses.some((value) => value === status) ? status : "",
      );
      setDocumentSort(
        ["updatedAt", "publishedAt", "status"].includes(sort)
          ? sort
          : "updatedAt",
      );
      if (query.has("docQ")) {
        const text = (query.get("docQ") || "").trim().slice(0, 200);
        onSearch(text);
        setDocumentQuery(text);
      }
      setViewReady(true);
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [onSearch]);
  useEffect(() => {
    if (!viewReady) return;
    const url = new URL(window.location.href);
    for (const key of [
      "reference",
      "owner",
      "documentType",
      "keywords",
      "reviewFrom",
      "reviewTo",
    ] as const) {
      if (metadataSearch[key]) url.searchParams.set(key, metadataSearch[key]!);
      else url.searchParams.delete(key);
    }
    for (const [key, value] of [
      ["docPage", documentPage > 1 ? String(documentPage) : ""],
      ["docSort", documentSort !== "updatedAt" ? documentSort : ""],
      ["docStatus", documentStatus],
      ["docQ", documentQuery],
    ]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [
    viewReady,
    documentPage,
    documentSort,
    documentStatus,
    documentQuery,
    metadataSearch,
  ]);
  useEffect(() => {
    const query = search.trim().slice(0, 200);
    if (query === documentQuery) return;
    const timer = window.setTimeout(() => {
      setDocumentPage(1);
      setDocumentQuery(query);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, documentQuery]);
  const documentPageSize = 20;
  const documentPageCount = Math.max(
    1,
    Math.ceil(documentTotal / documentPageSize),
  );
  const loadDocuments = useCallback(async () => {
    const request = ++documentRequest.current;
    documentController.current?.abort();
    const controller = new AbortController();
    documentController.current = controller;
    setDocumentsLoading(true);
    setPageDocuments([]);
    try {
      const result = await api<{ items: AdminDocument[]; total: number }>(
        `/api/admin/documents?${new URLSearchParams({ ...metadataSearch, page: String(documentPage), limit: String(documentPageSize), q: documentQuery, sort: documentSort, order: "desc", ...(documentStatus ? { status: documentStatus } : {}) })}`,
        { signal: controller.signal },
      );
      if (request !== documentRequest.current) return;
      setPageDocuments(result.items);
      setDocumentTotal(result.total);
      setDocumentPage((page) =>
        Math.min(page, Math.max(1, Math.ceil(result.total / documentPageSize))),
      );
    } catch (error) {
      if (!controller.signal.aborted && request === documentRequest.current)
        onError((error as Error).message);
    } finally {
      if (request === documentRequest.current) setDocumentsLoading(false);
    }
  }, [
    documentPage,
    documentQuery,
    documentSort,
    documentStatus,
    onError,
    metadataSearch,
  ]);
  useEffect(() => {
    if (refreshing || !viewReady) return;
    const requests = documentRequest;
    void loadDocuments();
    return () => {
      requests.current++;
      documentController.current?.abort();
    };
  }, [loadDocuments, refreshing, viewReady]);
  const selectedSpace = spaces.find((space) => space.id === spaceId);
  const versionTranslation =
    versionUploadDocument?.translations.find(
      (translation) => translation.locale === locale,
    ) ?? versionUploadDocument?.translations[0];
  const nextVersion = versionUploadDocument
    ? Math.max(
        0,
        ...versionUploadDocument.versions.map((version) => version.version),
      ) + 1
    : null;
  const selectMetadataLocale = (
    document: AdminDocument,
    documentLocale: Locale,
  ) => {
    const fields = translationFields(document, documentLocale);
    setEditedLocale(documentLocale);
    setEditedTitle(fields.title);
    setEditedDescription(fields.description);
  };
  const changeStatus = async (document: AdminDocument, status: string) => {
    if (statusInFlight.current || status === document.status) return;
    statusInFlight.current = true;
    setChangingStatus(document.id);
    try {
      if (
        !(await confirmAction(
          status === "PUBLISHED"
            ? publicationSummary(document, locale)
            : `${t("État")} : ${statusLabel(document.status)} → ${statusLabel(status)} ?`,
        ))
      )
        return;
      await api(`/api/admin/documents/${document.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await loadDocuments();
      await onChanged();
    } catch (error) {
      onError((error as Error).message);
    } finally {
      statusInFlight.current = false;
      setChangingStatus(null);
    }
  };
  return (
    <>
      <h1>
        {metadataOnly ? t("Métadonnées GED", "GED metadata") : t("Documents")}
      </h1>
      <DocumentSearchForm
        locale={locale}
        value={metadataSearch}
        onApply={(value) => {
          setMetadataSearch(value);
          setDocumentPage(1);
        }}
      />
      <DocumentQuality locale={locale} admin />
      <div className="admin-management-tools">
        <label>
          {t("État")}
          <select
            value={documentStatus}
            onChange={(event) => {
              setDocumentPage(1);
              setDocumentStatus(event.target.value);
            }}
          >
            <option value="">{t("Tous les états", "All statuses")}</option>
            {documentStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Rechercher un document", "Search documents")}
          <input
            type="search"
            maxLength={200}
            value={search}
            onChange={(event) => onSearch(event.target.value)}
          />
        </label>
        <label>
          {t("Trier par", "Sort by")}
          <select
            value={documentSort}
            onChange={(event) => {
              setDocumentPage(1);
              setDocumentSort(event.target.value);
            }}
          >
            <option value="updatedAt">
              {t("Dernière modification", "Last updated")}
            </option>
            <option value="publishedAt">
              {t("Publication", "Publication")}
            </option>
            <option value="status">{t("État")}</option>
          </select>
        </label>
        <span role="status">
          {documentsLoading
            ? t("Chargement…")
            : `${documentTotal} ${t("documents", "documents")}`}
        </span>
        <ManagementViewToggle
          locale={locale}
          view={managementView}
          onChange={changeManagementView}
        />
      </div>
      <div hidden={metadataOnly}>
        <BatchImport
          locale={locale}
          disabled={refreshing || uploading}
          onComplete={async () => {
            await loadDocuments();
            await onChanged();
          }}
        />
        <form
          key={versionUploadDocument?.id || "new-document"}
          id="document-upload-form"
          className="admin-form upload-form"
          aria-busy={uploading}
          onSubmit={async (event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            if (uploadInFlight.current) return;
            const formElement = event.currentTarget;
            const data = new FormData(formElement);
            const external = externalOnly && !versionUploadDocument;
            try {
              if (!external)
                validateUpload(data, locale, { requireSummary: false });
            } catch (error) {
              onError((error as Error).message);
              return;
            }
            uploadInFlight.current = true;
            setUploading(true);
            await (async () => {
              if (!external)
                return api("/api/admin/documents", {
                  method: "POST",
                  body: uploadAttempt(data, uploadRetry),
                });
              const image = data.get("thumbnail");
              return api("/api/admin/documents/external", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  spaceId: data.get("spaceId"),
                  categoryId: data.get("categoryId") || undefined,
                  locale: data.get("locale"),
                  title: data.get("title"),
                  description: data.get("description") || undefined,
                  url: data.get("url"),
                  thumbnail:
                    image instanceof File && image.size
                      ? await prepareBrandLogo(image)
                      : null,
                  suppressEmailNotifications:
                    data.get("suppressEmailNotifications") === "true",
                  sensitive: data.get("sensitive") === "true",
                }),
              });
            })()
              .then(async () => {
                formElement.reset();
                uploadRetry.current = null;
                setSpaceId("");
                setVersionUploadDocument(null);
                setSensitive(false);
                setExternalOnly(false);
                setWatermarkPosition("CENTER");
                await onChanged();
              })
              .catch((error) => onError(error.message))
              .finally(() => {
                uploadInFlight.current = false;
                setUploading(false);
              });
          }}
        >
          <input
            name="documentId"
            type="hidden"
            value={versionUploadDocument?.id || ""}
          />
          <h2>
            {versionUploadDocument
              ? t("Déposer une nouvelle version")
              : t("Déposer un document", "Upload a document")}
          </h2>
          {!versionUploadDocument && (
            <DocumentSourceChoice
              external={externalOnly}
              onChange={setExternalOnly}
              locale={locale}
            />
          )}
          {versionUploadDocument && (
            <p className="notice">
              {t("Document sélectionné")}:{" "}
              <strong>{versionTranslation?.title}</strong> ·{" "}
              {t("prochaine version")} v{nextVersion}
            </p>
          )}
          <p>
            {t(
              "Formats acceptés : PDF, Word, Excel, PowerPoint, images PNG/JPEG, TXT et CSV (documents sensibles : PDF, DOCX ou XLSX). Les utilisateurs les consultent en lecture seule.",
              "Accepted formats: PDF, Word, Excel, PowerPoint, PNG/JPEG images, TXT and CSV (sensitive documents: PDF, DOCX or XLSX). Users view them in read-only mode.",
            )}
          </p>
          <label>
            {t("Espace")}
            {versionUploadDocument && (
              <input type="hidden" name="spaceId" value={spaceId} />
            )}
            <select
              name={versionUploadDocument ? undefined : "spaceId"}
              required
              value={spaceId}
              disabled={Boolean(versionUploadDocument)}
              onChange={(event) => setSpaceId(event.target.value)}
            >
              <option value="">{t("Sélectionner…")}</option>
              {spaces.map((space) => (
                <option value={space.id} key={space.id}>
                  {locale === "fr" ? space.nameFr : space.nameEn}
                </option>
              ))}
            </select>
          </label>
          {!versionUploadDocument && (
            <label>
              {t("Catégorie")}
              <select name="categoryId">
                <option value="">{t("Sans catégorie")}</option>
                {flattenCategories(selectedSpace?.categories || []).map(
                  ({ item, depth }) => (
                    <option value={item.id} key={item.id}>
                      {`${"— ".repeat(depth)}${locale === "fr" ? item.nameFr : item.nameEn}`}
                    </option>
                  ),
                )}
              </select>
            </label>
          )}
          <fieldset className="document-language-field">
            <legend>{t("Langue du document")}</legend>
            <LanguageSelect
              name="locale"
              defaultValue={versionTranslation?.locale || locale}
              required
            />
            <small>{t("Indique uniquement la langue du fichier.")}</small>
          </fieldset>
          <label>
            {t("Titre")}
            <input
              name="title"
              required
              maxLength={255}
              defaultValue={versionTranslation?.title || ""}
            />
          </label>
          <label>
            {t("Description")}
            <textarea
              name="description"
              maxLength={2000}
              defaultValue={versionTranslation?.description || ""}
            />
          </label>
          <label>
            {t("Résumé des changements")}
            <textarea
              name="changeSummary"
              maxLength={2000}
              placeholder={t("Décrivez ce qui change dans cette version.")}
            />
          </label>
          {externalOnly && !versionUploadDocument ? (
            <ExternalSourceFields locale={locale} />
          ) : (
            <>
              <label>
                {t("Fichier")}
                <input
                  name="file"
                  type="file"
                  required
                  accept={documentFileAccept}
                />
              </label>
              <StorageSelect spaceId={spaceId} locale={locale} admin />
            </>
          )}
          <label className="check">
            <input
              name="suppressEmailNotifications"
              value="true"
              type="checkbox"
            />{" "}
            {t(
              "Ne pas envoyer d’alerte e-mail pour ce dépôt ou sa publication",
            )}
          </label>
          <label className="check">
            <input
              name="sensitive"
              value="true"
              type="checkbox"
              checked={sensitive}
              onChange={(event) => setSensitive(event.target.checked)}
            />{" "}
            {t("Document sensible")}
          </label>
          {sensitive && !externalOnly && (
            <section className="watermark-config">
              <label>
                {t("Position du filigrane")}
                <select
                  name="watermarkPosition"
                  value={watermarkPosition}
                  onChange={(event) =>
                    setWatermarkPosition(
                      event.target.value as "HEADER" | "CENTER" | "FOOTER",
                    )
                  }
                >
                  <option value="HEADER">{t("Haut de page")}</option>
                  <option value="CENTER">{t("Milieu de page")}</option>
                  <option value="FOOTER">{t("Bas de page")}</option>
                </select>
              </label>
              <div>
                <strong>{t("Aperçu du filigrane")}</strong>
                <div className="watermark-preview" aria-live="polite">
                  <span
                    className={`sensitive-watermark ${watermarkPosition.toLowerCase()}`}
                  >
                    SENSITIVE DOCUMENT
                  </span>
                </div>
              </div>
            </section>
          )}
          <div className="button-row">
            <button className="primary" disabled={uploading}>
              {uploading
                ? t("Traitement…", "Processing…")
                : versionUploadDocument
                  ? t("Déposer la nouvelle version")
                  : t("Déposer et analyser")}
            </button>
            {versionUploadDocument && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setVersionUploadDocument(null);
                  setSpaceId("");
                  setSensitive(false);
                  setWatermarkPosition("CENTER");
                }}
              >
                {t("Annuler la modification")}
              </button>
            )}
          </div>
        </form>
      </div>
      {metadataSaved && (
        <p role="status">{t("Métadonnées enregistrées.", "Metadata saved.")}</p>
      )}
      {editingMetadataDocument && (
        <form
          id="document-metadata-form"
          className="admin-form upload-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (metadataInFlight.current) return;
            metadataInFlight.current = true;
            const externalUrl = String(
              new FormData(event.currentTarget).get("externalUrl") || "",
            ).trim();
            setMetadataSaved(false);
            setSavingMetadata(true);
            try {
              const result = await api<{ documentUpdatedAt?: string }>(
                `/api/documents/${editingMetadataDocument.id}/metadata`,
                {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    expectedUpdatedAt:
                      metadataUpdatedAt.current ||
                      editingMetadataDocument.updatedAt,
                    locale: editedLocale,
                    versionId: latestVersion(editingMetadataDocument)?.id,
                    title: editedTitle.trim(),
                    description: editedDescription.trim(),
                    categoryId: editedCategoryId || null,
                    ...(JSON.stringify(editedMetadata) !==
                    JSON.stringify(editingMetadataDocument.metadata || {})
                      ? { metadata: editedMetadata }
                      : {}),
                  }),
                },
              );
              metadataUpdatedAt.current = result.documentUpdatedAt;
              if (externalUrl !== (editingMetadataDocument.externalUrl || "")) {
                await api(
                  `/api/documents/${editingMetadataDocument.id}/external-link`,
                  {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url: externalUrl || null }),
                  },
                );
              }
              await loadDocuments();
              setEditingMetadataDocument(null);
              setMetadataSaved(true);
              await onChanged();
            } catch (error) {
              onError(error instanceof Error ? error.message : String(error));
            } finally {
              metadataInFlight.current = false;
              setSavingMetadata(false);
            }
          }}
        >
          <h2>{t("Éditer les métadonnées")}</h2>
          <p>
            {editingMetadataDocument.translations
              .map((item) => item.title)
              .join(" / ")}
          </p>
          <ExternalLinkEditor
            documentId={editingMetadataDocument.id}
            externalUrl={editingMetadataDocument.externalUrl}
            locale={locale}
            onChanged={async () => {
              setEditingMetadataDocument(null);
              await loadDocuments();
              await onChanged();
            }}
          />
          <SensitivityToggle
            documentId={editingMetadataDocument.id}
            sensitive={editingMetadataDocument.sensitive}
            linkOnly={
              Boolean(editingMetadataDocument.externalUrl) &&
              editingMetadataDocument.versions.length === 0
            }
            locale={locale}
            onChanged={async () => {
              setEditingMetadataDocument(null);
              await loadDocuments();
              await onChanged();
            }}
          />
          {editingMetadataDocument.sensitive &&
            editingMetadataDocument.status === "PUBLISHED" && (
              <SensitiveShare
                documentId={editingMetadataDocument.id}
                locale={locale}
                showUnavailable
              />
            )}
          <DocumentMetadataFields
            t={t}
            disabled={savingMetadata}
            value={{
              locale: editedLocale,
              title: editedTitle,
              description: editedDescription,
              categoryId: editedCategoryId,
              metadata: editedMetadata,
            }}
            onLocaleChange={(selected) =>
              selectMetadataLocale(editingMetadataDocument, selected)
            }
            onChange={(value) => {
              setEditedTitle(value.title);
              setEditedDescription(value.description);
              setEditedCategoryId(value.categoryId);
              setEditedMetadata(value.metadata || {});
            }}
          >
            {flattenCategories(
              spaces.find(
                (space) => space.id === editingMetadataDocument.space.id,
              )?.categories || [],
            ).map(({ item, depth }) => (
              <option
                key={item.id}
                value={item.id}
              >{`${"— ".repeat(depth)}${locale === "fr" ? item.nameFr : item.nameEn}`}</option>
            ))}
          </DocumentMetadataFields>
          <div className="button-row">
            <button
              className="primary"
              disabled={savingMetadata || !editedTitle.trim()}
            >
              {t("Enregistrer")}
            </button>
            <button
              type="button"
              disabled={savingMetadata}
              onClick={() => setEditingMetadataDocument(null)}
            >
              {t("Annuler")}
            </button>
          </div>
        </form>
      )}
      <DocumentBulkEditor
        key={pageDocuments
          .map((document) => document.id + document.updatedAt)
          .join(",")}
        documents={pageDocuments}
        locale={locale}
        admin
        onComplete={async () => {
          await loadDocuments();
          await onChanged();
        }}
      />
      {editingMetadataDocument && (
        <DocumentHistory
          key={editingMetadataDocument.id}
          id={editingMetadataDocument.id}
          locale={locale}
        />
      )}
      <div
        className={`admin-table-wrap management-documents management-documents--${managementView}`}
      >
        <table
          className="admin-actions-table"
          role="table"
          aria-busy={documentsLoading}
        >
          <thead>
            <tr>
              <th>{t("Titre")}</th>
              <th>{t("Espace")}</th>
              <th>{t("Catégorie")}</th>
              <th>{t("Langue du document")}</th>
              <th>
                {metadataOnly
                  ? t("Métadonnées GED", "GED metadata")
                  : t("État")}
              </th>
              <th>{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {documentsLoading && (
              <tr>
                <td colSpan={6}>
                  <p className="loading-state" role="status">
                    {t("Chargement…")}
                  </p>
                </td>
              </tr>
            )}
            {!documentsLoading && pageDocuments.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    compact
                    fr="Aucun document ne correspond à cette recherche."
                    en="No document matches this search."
                  />
                </td>
              </tr>
            )}
            {pageDocuments.map((document) => (
              <tr key={document.id} role="row">
                <td data-label={t("Titre")}>
                  {document.translations.map((item) => item.title).join(" / ")}
                  <details className="document-lifecycle">
                    <summary>{t("Chronologie")}</summary>
                    <ol>
                      <li>
                        {t("Création")}:{" "}
                        {new Date(document.createdAt).toLocaleString(locale)}
                      </li>
                      {document.versions
                        .slice()
                        .sort((left, right) => left.version - right.version)
                        .map((version) => (
                          <li
                            key={
                              version.id ||
                              `${version.locale}-${version.version}`
                            }
                          >
                            v{version.version} · {version.locale.toUpperCase()}{" "}
                            ·{" "}
                            {new Date(version.createdAt).toLocaleString(locale)}
                          </li>
                        ))}
                      {document.publishedAt && (
                        <li>
                          {t("Publication")}:{" "}
                          {new Date(document.publishedAt).toLocaleString(
                            locale,
                          )}
                        </li>
                      )}
                      <li>
                        {t("Dernière modification")}:{" "}
                        {new Date(document.updatedAt).toLocaleString(locale)}
                      </li>
                    </ol>
                  </details>
                </td>
                <td data-label={t("Espace")}>
                  {locale === "fr"
                    ? document.space.nameFr
                    : document.space.nameEn}
                </td>
                <td data-label={t("Catégorie")}>
                  {document.category
                    ? locale === "fr"
                      ? document.category.nameFr
                      : document.category.nameEn
                    : t("Sans catégorie")}
                </td>
                <td data-label={t("Langue du document")}>
                  <div
                    className="document-language-badges"
                    aria-label={t("Langue du document")}
                  >
                    {Array.from(
                      new Set(
                        document.versions.map((version) => version.locale),
                      ),
                    ).map((documentLocale) => (
                      <span
                        className="document-language-badge"
                        key={documentLocale}
                      >
                        {documentLocale.toUpperCase()}
                      </span>
                    ))}
                  </div>
                </td>
                <td
                  data-label={
                    metadataOnly
                      ? t("Métadonnées GED", "GED metadata")
                      : t("État")
                  }
                >
                  {metadataOnly ? (
                    <span>
                      {
                        Object.values(document.metadata || {}).filter((value) =>
                          value.trim(),
                        ).length
                      }
                      /{Object.keys(document.metadata || {}).length}{" "}
                      {t("champs renseignés", "fields completed")}
                    </span>
                  ) : (
                    <select
                      className="document-status-select"
                      aria-label={`${t("État")} : ${document.translations[0]?.title || document.id}`}
                      value={document.status}
                      disabled={
                        !!changingStatus ||
                        refreshing ||
                        document.status === "QUARANTINED"
                      }
                      aria-busy={changingStatus === document.id}
                      onChange={(event) =>
                        void changeStatus(document, event.target.value)
                      }
                    >
                      {[
                        "DRAFT",
                        "PUBLISHED",
                        "ARCHIVED",
                        ...(document.status === "QUARANTINED"
                          ? ["QUARANTINED"]
                          : []),
                      ].map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td data-label={t("Actions")}>
                  <div className="document-actions">
                    <button
                      type="button"
                      className="document-action"
                      onClick={() => {
                        setMetadataSaved(false);
                        metadataUpdatedAt.current = undefined;
                        setEditingMetadataDocument(document);
                        setEditedMetadata(document.metadata || {});
                        setEditedCategoryId(document.category?.id || "");
                        const currentLocale = latestVersion(document)?.locale;
                        selectMetadataLocale(
                          document,
                          isLocale(currentLocale) ? currentLocale : locale,
                        );
                        window.setTimeout(
                          () =>
                            window.document
                              .getElementById("document-metadata-form")
                              ?.scrollIntoView({
                                behavior: "smooth",
                                block: "start",
                              }),
                          0,
                        );
                      }}
                    >
                      <Icon name="documents" />
                      {t("Éditer les métadonnées")}
                    </button>
                    {!metadataOnly && (
                      <button
                        type="button"
                        className="document-action"
                        onClick={() => {
                          if (uploadInFlight.current) return;
                          uploadRetry.current = null;
                          setVersionUploadDocument(document);
                          setSpaceId(document.space.id);
                          setSensitive(document.sensitive);
                          setWatermarkPosition(document.watermarkPosition);
                          window.setTimeout(
                            () =>
                              window.document
                                .getElementById("document-upload-form")
                                ?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "start",
                                }),
                            0,
                          );
                        }}
                      >
                        <Icon name="upload" />
                        {t("Nouvelle version")}
                      </button>
                    )}
                    {!metadataOnly && (
                      <button
                        className="document-action delete"
                        onClick={async () => {
                          if (
                            !(await confirmAction(
                              t(
                                "Supprimer définitivement ce document et tous ses fichiers ?",
                              ),
                            ))
                          )
                            return;
                          await api(`/api/admin/documents/${document.id}`, {
                            method: "DELETE",
                          })
                            .then(onChanged)
                            .catch((error) => onError(error.message));
                        }}
                      >
                        <Icon name="delete" />
                        {t("Supprimer")}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {documentPageCount > 1 && (
        <nav
          className="document-pagination"
          aria-label={t("Pagination des documents")}
        >
          <button
            type="button"
            disabled={documentsLoading || documentPage <= 1}
            onClick={() => setDocumentPage((page) => page - 1)}
          >
            ← {t("Précédent")}
          </button>
          <div
            className="page-numbers"
            aria-label={`${t("Page")} ${documentPage} ${t("sur")} ${documentPageCount}`}
          >
            {paginationItems(documentPage, documentPageCount).map(
              (item, index) =>
                item === "ellipsis" ? (
                  <span key={`ellipsis-${index}`} aria-hidden="true">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className="page-number"
                    aria-current={item === documentPage ? "page" : undefined}
                    disabled={documentsLoading}
                    onClick={() => setDocumentPage(item)}
                  >
                    {item}
                  </button>
                ),
            )}
          </div>
          <button
            type="button"
            disabled={documentsLoading || documentPage >= documentPageCount}
            onClick={() => setDocumentPage((page) => page + 1)}
          >
            {t("Suivant")} →
          </button>
        </nav>
      )}
    </>
  );
}
