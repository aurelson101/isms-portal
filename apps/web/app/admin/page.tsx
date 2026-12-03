"use client";
import { documentStatuses, documentStatusLabel } from "../document-status";
import { EmailTraces } from "../email-traces";
import { fetchWithTimeout as fetch } from "../http-client";
import { api } from "./api-client";
import { DocumentsPanel } from "./documents-panel";
import { LanguagesPanel } from "./languages-panel";
import {
  pushManagementSection,
  requestFormsNavigation,
} from "../forms/forms-navigation";
import { FormsPanel } from "../forms/forms-panel";
import { GedPanel } from "./ged-panel";
import { LanguageButtons, ProfileLanguage } from "../language-controls";
import {
  flattenCategories,
  type Space,
  type AdminDocument,
} from "./document-model";

import { localizedPair, localizeRecord, translate } from "../i18n/translate";

import {
  createContext,
  FormEvent,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Icon, type IconName } from "../icons";
import { adminEnglishCatalog } from "../i18n/catalogs";
import type { Locale } from "../i18n/locale";
import { useInterfaceLocale } from "../i18n/use-locale";
import {
  defaultBranding,
  prepareBrandLogo,
  updateBrandingCache,
  useBranding,
  type PortalBranding,
} from "../branding";
import { ArticlesAdmin } from "../articles";
import { SensitivePanel } from "./sensitive-panel";
import { GovernancePanel } from "./governance-panel";
import ApprovalsPanel from "../approvals/approvals-panel";
import { ReviewTicketEmailSettings } from "./review-ticket-email-settings";
import { StoragePanel } from "./storage-panel";
import { HelpPanel } from "./help-panel";
import { loginDestination, ssoDestination } from "../auth-navigation";

type Authentication = {
  source: string;
  ssoConnected: boolean;
  sessionExpiresAt: string | null;
  loginUrl: string | null;
  logoutUrl: string | null;
  diagnostics: {
    groupCount: number;
    mappedSpaceCount: number;
    administrator: boolean;
    administratorAccount: boolean;
  };
};
type Health = {
  services?: Record<string, boolean>;
  storage?: {
    availableBytes: number;
    totalBytes: number;
    usedBytes: number;
    usedPercent: number;
  };
  [key: string]: unknown;
};
const AdminLocaleContext = createContext<Locale>("fr");
const ConfirmContext = createContext<(message: string) => Promise<boolean>>(
  async () => false,
);
const useAdminI18n = () => {
  const locale = useContext(AdminLocaleContext);
  return {
    locale,
    t: (fr: string, en?: string) =>
      translate(
        locale,
        fr,
        en || adminEnglishCatalog[fr as keyof typeof adminEnglishCatalog] || fr,
      ),
  };
};
const localizedStatus = (locale: Locale, value: string) => {
  if (documentStatuses.some((status) => status === value.toUpperCase()))
    return documentStatusLabel(locale, value.toUpperCase());
  const labels: Record<string, [string, string]> = {
    ACTIVE: ["Actif", "Active"],
    INACTIVE: ["Inactif", "Inactive"],
    CLEAN: ["Sain", "Clean"],
    SUCCESS: ["Succès", "Success"],
    ERROR: ["Erreur", "Error"],
    VALID: ["Valide", "Valid"],
    EXPIRED: ["Expiré", "Expired"],
    PENDING: ["En attente", "Pending"],
    OPEN: ["Ouvert", "Open"],
    APPROVED: ["Approuvée", "Approved"],
    REJECTED: ["Refusée", "Rejected"],
    RESOLVED: ["Traité", "Resolved"],
  };
  const label = labels[value.toUpperCase()];
  return label ? localizedPair(locale, label) : value;
};

type Tab =
  | "forms"
  | "help"
  | "dashboard"
  | "groups"
  | "rules"
  | "spaces"
  | "documents"
  | "metadata"
  | "trash"
  | "ged"
  | "sensitive"
  | "incidents"
  | "requests"
  | "governance"
  | "approvals"
  | "directory"
  | "sso"
  | "certificates"
  | "audit"
  | "observability"
  | "health"
  | "settings"
  | "languages"
  | "profile"
  | "administrators"
  | "advanced-settings"
  | "integrations"
  | "alert-channels"
  | "alert-policy"
  | "storage"
  | "moderators";
type Group = {
  id: string;
  name: string;
  distinguishedName: string;
  description?: string;
  memberCount: number;
  active: boolean;
  lastSyncedAt?: string;
  accessRules: Array<{ space: Space }>;
};
type DirectoryGroupSuggestion = {
  connectionId: string;
  connectionName: string;
  name: string;
  distinguishedName: string;
  description: string | null;
  memberCount: number;
};

function ModeratorsPanel({
  onError,
  onNotice,
}: {
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { t } = useAdminI18n();
  type Moderator = {
    id: string;
    username: string;
    displayName: string;
    source: string;
    role?: string;
    justification: string | null;
    canManageDocuments: boolean;
    canPublishDocuments: boolean;
    canDeleteDocuments: boolean;
  };
  type ModeratorGroup = {
    id: string;
    name: string;
    distinguishedName: string;
    role?: string;
    justification: string;
    canManageDocuments: boolean;
    canPublishDocuments: boolean;
    canDeleteDocuments: boolean;
  };
  const [accounts, setAccounts] = useState<Moderator[]>([]);
  const [groups, setGroups] = useState<ModeratorGroup[]>([]);
  const [users, setUsers] = useState<
    Array<{ username: string; displayName: string; email: string | null }>
  >([]);
  const [directoryQuery, setDirectoryQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<{
    username: string;
    displayName: string;
    email: string | null;
  } | null>(null);
  const [directoryJustification, setDirectoryJustification] = useState("");
  const [groupQuery, setGroupQuery] = useState("");
  const [groupSuggestions, setGroupSuggestions] = useState<
    DirectoryGroupSuggestion[]
  >([]);
  const [selectedGroup, setSelectedGroup] =
    useState<DirectoryGroupSuggestion | null>(null);
  const [groupJustification, setGroupJustification] = useState("");
  const load = useCallback(() => {
    void api<Moderator[]>("/api/admin/accounts")
      .then((items) =>
        setAccounts(items.filter((item) => item.role === "MODERATOR")),
      )
      .catch((error) => onError(error.message));
    void api<ModeratorGroup[]>("/api/admin/accounts/groups")
      .then((items) =>
        setGroups(items.filter((item) => item.role === "MODERATOR")),
      )
      .catch((error) => onError(error.message));
  }, [onError]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (directoryQuery.trim().length < 2) {
      setUsers([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void api<typeof users>(
        `/api/admin/accounts/directory-users/${encodeURIComponent(directoryQuery)}`,
      )
        .then(setUsers)
        .catch((error) => onError(error.message));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [directoryQuery, onError]);
  useEffect(() => {
    if (groupQuery.trim().length < 2) {
      setGroupSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void api<DirectoryGroupSuggestion[]>(
        `/api/admin/accounts/directory-groups/${encodeURIComponent(groupQuery)}`,
      )
        .then(setGroupSuggestions)
        .catch((error) => onError(error.message));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [groupQuery, onError]);
  const create = async (payload: Record<string, unknown>) => {
    await api("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, role: "MODERATOR" }),
    });
    load();
    onNotice(t("Modérateur ajouté.", "Moderator added."));
  };
  return (
    <>
      <h1>{t("Comptes modérateurs", "Moderator accounts")}</h1>
      <p className="lead">
        {t(
          "Les modérateurs peuvent gérer, publier, versionner, archiver et supprimer les documents. Ils n'ont pas accès à la configuration administrative.",
          "Moderators can manage, publish, version, archive and delete documents. They cannot access administrative configuration.",
        )}
      </p>
      <section className="admin-card">
        <h2>{t("Modérateurs configurés", "Configured moderators")}</h2>
        <div className="admin-account-list">
          {accounts.map((account) => (
            <form
              key={account.id}
              onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                void api(`/api/admin/accounts/${account.id}/permissions`, {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    canManageDocuments: values.get("manage") === "on",
                    canPublishDocuments: values.get("publish") === "on",
                    canDeleteDocuments: values.get("archive") === "on",
                  }),
                })
                  .then(() => {
                    load();
                    onNotice(
                      t(
                        "Droits du modérateur mis à jour.",
                        "Moderator permissions updated.",
                      ),
                    );
                  })
                  .catch((error) => onError(error.message));
              }}
            >
              <span>
                <strong>{account.displayName}</strong>
                <small>
                  {account.username} · {account.source}
                </small>
              </span>
              <label>
                <input
                  name="manage"
                  type="checkbox"
                  defaultChecked={account.canManageDocuments}
                />{" "}
                {t("Gérer", "Manage")}
              </label>
              <label>
                <input
                  name="publish"
                  type="checkbox"
                  defaultChecked={account.canPublishDocuments}
                />{" "}
                {t("Publier", "Publish")}
              </label>
              <label>
                <input
                  name="archive"
                  type="checkbox"
                  defaultChecked={account.canDeleteDocuments}
                />{" "}
                {t("Archiver / supprimer", "Archive / delete")}
              </label>
              <button type="submit">{t("Enregistrer", "Save")}</button>
              <button
                className="danger"
                type="button"
                onClick={() =>
                  void api(`/api/admin/accounts/${account.id}`, {
                    method: "DELETE",
                  })
                    .then(() => {
                      load();
                      onNotice(t("Modérateur retiré.", "Moderator removed."));
                    })
                    .catch((error) => onError(error.message))
                }
              >
                {t("Retirer", "Remove")}
              </button>
            </form>
          ))}
          {groups.map((group) => (
            <form
              key={group.id}
              onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                void api(`/api/admin/accounts/groups/${group.id}/permissions`, {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    canManageDocuments: values.get("manage") === "on",
                    canPublishDocuments: values.get("publish") === "on",
                    canDeleteDocuments: values.get("archive") === "on",
                  }),
                })
                  .then(() => {
                    load();
                    onNotice(
                      t(
                        "Droits du groupe de modérateurs mis à jour.",
                        "Moderator group permissions updated.",
                      ),
                    );
                  })
                  .catch((error) => onError(error.message));
              }}
            >
              <span>
                <strong>{group.name}</strong>
                <small>
                  {t("Groupe Active Directory", "Active Directory group")}
                </small>
              </span>
              <label>
                <input
                  name="manage"
                  type="checkbox"
                  defaultChecked={group.canManageDocuments}
                />{" "}
                {t("Gérer", "Manage")}
              </label>
              <label>
                <input
                  name="publish"
                  type="checkbox"
                  defaultChecked={group.canPublishDocuments}
                />{" "}
                {t("Publier", "Publish")}
              </label>
              <label>
                <input
                  name="archive"
                  type="checkbox"
                  defaultChecked={group.canDeleteDocuments}
                />{" "}
                {t("Archiver / supprimer", "Archive / delete")}
              </label>
              <button type="submit">{t("Enregistrer", "Save")}</button>
              <button
                className="danger"
                type="button"
                onClick={() =>
                  void api(`/api/admin/accounts/groups/${group.id}`, {
                    method: "DELETE",
                  })
                    .then(() => {
                      load();
                      onNotice(
                        t(
                          "Groupe de modérateurs retiré.",
                          "Moderator group removed.",
                        ),
                      );
                    })
                    .catch((error) => onError(error.message))
                }
              >
                {t("Retirer", "Remove")}
              </button>
            </form>
          ))}
          {!accounts.length && !groups.length && (
            <p className="admin-empty compact">
              {t("Aucun modérateur configuré.", "No moderator configured.")}
            </p>
          )}
        </div>
      </section>
      <section className="admin-grid two-columns">
        <form
          className="admin-card admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            const element = event.currentTarget;
            const form = new FormData(element);
            void create({
              displayName: form.get("displayName"),
              username: form.get("username"),
              password: form.get("password"),
              source: "LOCAL",
              justification: form.get("justification"),
            })
              .then(() => element.reset())
              .catch((error) => onError(error.message));
          }}
        >
          <h2>{t("Ajouter un modérateur local", "Add a local moderator")}</h2>
          <label>
            {t("Nom affiché", "Display name")}
            <input name="displayName" required />
          </label>
          <label>
            {t("Identifiant", "Username")}
            <input name="username" required />
          </label>
          <label>
            {t("Mot de passe fort", "Strong password")}
            <input name="password" type="password" minLength={14} required />
          </label>
          <label>
            {t("Justification des privilèges", "Privilege justification")}
            <textarea name="justification" minLength={3} required />
          </label>
          <button className="primary">
            {t("Ajouter le modérateur", "Add moderator")}
          </button>
        </form>
        <form
          className="admin-card admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!selectedUser) {
              onError(
                t(
                  "Sélectionnez un utilisateur Active Directory.",
                  "Select an Active Directory user.",
                ),
              );
              return;
            }
            void create({
              displayName: selectedUser.displayName,
              username: selectedUser.email || selectedUser.username,
              source: "DIRECTORY",
              justification: directoryJustification,
            })
              .then(() => {
                setDirectoryQuery("");
                setSelectedUser(null);
                setDirectoryJustification("");
              })
              .catch((error) => onError(error.message));
          }}
        >
          <h2>
            {t(
              "Ajouter un utilisateur Active Directory",
              "Add an Active Directory user",
            )}
          </h2>
          <label>
            {t("Rechercher dans Active Directory", "Search Active Directory")}
            <input
              value={
                selectedUser
                  ? `${selectedUser.displayName} (${selectedUser.email || selectedUser.username})`
                  : directoryQuery
              }
              onChange={(event) => {
                setSelectedUser(null);
                setDirectoryQuery(event.target.value);
              }}
              placeholder={t("Nom ou e-mail", "Name or email")}
            />
          </label>
          {!selectedUser &&
            users.map((user) => (
              <button
                className="directory-suggestion"
                type="button"
                key={user.username}
                onClick={() => {
                  setSelectedUser(user);
                  setUsers([]);
                }}
              >
                <strong>{user.displayName}</strong>
                <small>{user.email || user.username}</small>
              </button>
            ))}
          <label>
            {t("Justification des privilèges", "Privilege justification")}
            <textarea
              minLength={3}
              required
              value={directoryJustification}
              onChange={(event) =>
                setDirectoryJustification(event.target.value)
              }
            />
          </label>
          <button className="primary">
            {t("Ajouter le modérateur", "Add moderator")}
          </button>
        </form>
        <form
          className="admin-card admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!selectedGroup) {
              onError(
                t(
                  "Sélectionnez un groupe Active Directory.",
                  "Select an Active Directory group.",
                ),
              );
              return;
            }
            const submit = async () => {
              if (
                selectedGroup.memberCount > 100 &&
                !window.confirm(
                  t(
                    `Ce groupe contient ${selectedGroup.memberCount} membres. Continuer ?`,
                    `This group contains ${selectedGroup.memberCount} members. Continue?`,
                  ),
                )
              )
                return;
              await api("/api/admin/accounts/groups", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: selectedGroup.name,
                  distinguishedName: selectedGroup.distinguishedName,
                  justification: groupJustification,
                  largeGroupConfirmed: selectedGroup.memberCount > 100,
                  role: "MODERATOR",
                }),
              });
              load();
              setGroupQuery("");
              setSelectedGroup(null);
              setGroupJustification("");
              onNotice(
                t("Groupe de modérateurs ajouté.", "Moderator group added."),
              );
            };
            void submit().catch((error) => onError(error.message));
          }}
        >
          <h2>
            {t(
              "Ajouter un groupe Active Directory",
              "Add an Active Directory group",
            )}
          </h2>
          <label>
            {t("Rechercher dans Active Directory", "Search Active Directory")}
            <input
              value={selectedGroup ? selectedGroup.name : groupQuery}
              onChange={(event) => {
                setSelectedGroup(null);
                setGroupQuery(event.target.value);
              }}
              placeholder={t("Nom du groupe", "Group name")}
            />
          </label>
          {!selectedGroup &&
            groupSuggestions.map((group) => (
              <button
                className="directory-suggestion"
                type="button"
                key={group.distinguishedName}
                onClick={() => {
                  setSelectedGroup(group);
                  setGroupSuggestions([]);
                }}
              >
                <strong>{group.name}</strong>
                <small>
                  {group.memberCount} {t("membres", "members")}
                </small>
              </button>
            ))}
          <label>
            {t("Justification des privilèges", "Privilege justification")}
            <textarea
              minLength={3}
              required
              value={groupJustification}
              onChange={(event) => setGroupJustification(event.target.value)}
            />
          </label>
          <button className="primary">
            {t("Ajouter le groupe de modérateurs", "Add moderator group")}
          </button>
        </form>
      </section>
    </>
  );
}
type Rule = {
  id: string;
  groupId: string;
  spaceId: string;
  categoryId?: string | null;
  category?: { id: string; nameFr: string; nameEn: string } | null;
  group: Group;
  space: Space;
  showMenu: boolean;
  read: boolean;
  search: boolean;
  preview: boolean;
  download: boolean;
  upload: boolean;
  edit: boolean;
  publish: boolean;
  archive: boolean;
  validFrom?: string | null;
  validUntil?: string | null;
  lifetime?: boolean;
  justification?: string | null;
};
type Certificate = {
  id: string;
  name: string;
  subject: string;
  issuer: string;
  fingerprintSha256: string;
  validFrom: string;
  validTo: string;
  status: string;
  inUse: boolean;
  connections: Array<{ id: string; name: string; enabled: boolean }>;
};
type DirectoryConnection = {
  id: string;
  name: string;
  domain: string;
  primaryHost: string;
  secondaryHost?: string;
  port: number;
  protocol: "LDAP" | "LDAPS";
  baseDn: string;
  userBaseDn?: string;
  groupBaseDn?: string;
  bindDn: string;
  userFilter: string;
  groupFilter: string;
  loginAttribute: string;
  usernameAttribute: string;
  groupAttribute: string;
  emailAttribute: string;
  nestedGroups: boolean;
  syncIntervalMinutes: number;
  timeoutMs: number;
  retries: number;
  enabled: boolean;
  lastTestStatus?: string;
  lastTestAt?: string;
  caCertificateId?: string;
  syncJobs?: Array<{
    id: string;
    status: string;
    details?: {
      groups?: number;
      selectedGroups?: number;
      removedGroups?: number;
      removedRules?: number;
      error?: string;
    };
    startedAt: string;
    finishedAt?: string;
  }>;
};
type Dashboard = {
  groups: number;
  rules: number;
  spaces: number;
  documents: number;
  syncErrors: number;
  attention: {
    total: number;
    syncErrors: number;
    failingConnections: number;
    expiringCertificates: number;
    quarantined: number;
    drafts: number;
  };
};
type Audit = {
  id: string;
  occurredAt: string;
  identity: string;
  action: string;
  resource: string;
  result: string;
  correlationId: string;
};
type AnnualIncidentReport = {
  id: string;
  year: number;
  totalIncidents: number;
  criticalIncidents: number;
  resolvedIncidents: number;
  summary: string;
  lessonsLearned: string | null;
  status: "DRAFT" | "PUBLISHED";
  updatedAt: string;
  audience: Array<{ group: { id: string; name: string } }>;
};
type AnnualIncidentReportDraft = Omit<
  AnnualIncidentReport,
  "id" | "updatedAt" | "audience"
> & { audienceGroupIds: string[] };

const tabs: Array<[Tab, IconName, string, string]> = [
  ["forms", "documents", "Formulaires et questionnaires", "Forms and quizzes"],
  ["dashboard", "home", "Tableau de bord", "Dashboard"],
  ["help", "documents", "Aide", "Help"],
  ["groups", "groups", "Groupes Active Directory", "Active Directory groups"],
  ["rules", "rules", "Règles d’accès", "Access rules"],
  ["spaces", "folder", "Espaces documentaires", "Document spaces"],
  ["documents", "documents", "Documents", "Documents"],
  ["metadata", "documents", "Métadonnées GED", "GED metadata"],
  ["trash", "archive", "Corbeille", "Document trash"],
  ["ged", "archive", "GED : export et preuves", "GED: export and evidence"],
  ["sensitive", "shield", "Documents sensibles", "Sensitive documents"],
  ["incidents", "audit", "Rapports d’incidents", "Incident reports"],
  ["requests", "rules", "Demandes utilisateurs", "User requests"],
  ["governance", "shield", "Gouvernance ISMS", "ISMS governance"],
  ["approvals", "check", "Approbations et revues", "Approvals and Reviews"],
  ["directory", "sync", "Synchronisation LDAP", "LDAP synchronization"],
  ["sso", "shield", "Connexion SSO", "SSO sign-in"],
  ["certificates", "certificate", "Certificats CA", "CA certificates"],
  ["health", "health", "Santé des services", "Service health"],
  ["observability", "health", "Observabilité", "Observability"],
  ["audit", "audit", "Journal d’audit", "Audit log"],
  ["settings", "settings", "Identité visuelle", "Branding"],
  ["languages", "settings", "Langues", "Languages"],
  ["profile", "settings", "Profil administrateur", "Administrator profile"],
  [
    "administrators",
    "groups",
    "Comptes administrateurs",
    "Administrator accounts",
  ],
  ["moderators", "groups", "Comptes modérateurs", "Moderator accounts"],
  ["advanced-settings", "settings", "Paramètres avancés", "Advanced settings"],
  ["integrations", "sync", "Intégrations", "Integrations"],
  ["alert-channels", "settings", "Canaux d’alerte", "Alert channels"],
  ["alert-policy", "shield", "Seuils d’alerte", "Alert thresholds"],
  ["storage", "folder", "Stockage", "Storage"],
];
const navigationGroups: Array<[string, string, typeof tabs]> = [
  [
    "overview",
    "Vue d’ensemble",
    tabs.filter(([key]) => ["dashboard", "help"].includes(key)),
  ],
  [
    "content",
    "Contenu et accès",
    tabs.filter(([key]) =>
      [
        "groups",
        "rules",
        "spaces",
        "documents",
        "metadata",
        "trash",
        "ged",
        "sensitive",
        "incidents",
        "forms",
        "requests",
      ].includes(key),
    ),
  ],
  [
    "infrastructure",
    "Infrastructure",
    tabs.filter(([key]) =>
      ["governance", "approvals", "directory", "sso", "certificates"].includes(
        key,
      ),
    ),
  ],
  [
    "system",
    "Supervision",
    tabs.filter(([key]) => ["health", "observability", "audit"].includes(key)),
  ],
  [
    "configuration",
    "Configuration",
    tabs.filter(([key]) =>
      [
        "settings",
        "languages",
        "profile",
        "administrators",
        "advanced-settings",
        "integrations",
        "alert-channels",
        "alert-policy",
        "moderators",
        "storage",
      ].includes(key),
    ),
  ],
];
const normalizeNavigationQuery = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const permissionKeys = [
  "showMenu",
  "read",
  "search",
  "preview",
  "download",
  "upload",
  "edit",
  "publish",
  "archive",
] as const;
const permissionLabels: Record<
  (typeof permissionKeys)[number],
  [string, string]
> = {
  showMenu: ["Menu", "Menu"],
  read: ["Consulter", "View"],
  search: ["Rechercher", "Search"],
  preview: ["Prévisualiser", "Preview"],
  download: ["Télécharger", "Download"],
  upload: ["Déposer", "Upload"],
  edit: ["Modifier", "Edit"],
  publish: ["Publier", "Publish"],
  archive: ["Archiver", "Archive"],
};

const emptyRule = (
  groupId = "",
  spaceId = "",
): Omit<Rule, "id" | "group" | "space"> => ({
  groupId,
  spaceId,
  categoryId: null,
  showMenu: false,
  read: false,
  search: false,
  preview: false,
  download: false,
  upload: false,
  edit: false,
  publish: false,
  archive: false,
  validFrom: null,
  validUntil: null,
  lifetime: true,
  justification: "",
});

export default function Admin() {
  const branding = useBranding();
  const [locale, setLocale] = useInterfaceLocale();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [connections, setConnections] = useState<DirectoryConnection[]>([]);
  const [documents, setDocuments] = useState<
    Pick<AdminDocument, "id" | "translations" | "versions">[]
  >([]);
  const [incidentReports, setIncidentReports] = useState<
    AnnualIncidentReport[]
  >([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [selectedRule, setSelectedRule] = useState<Rule | null>(null);
  const [ruleEditorOpen, setRuleEditorOpen] = useState(false);
  const [ruleDraft, setRuleDraft] = useState(emptyRule());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [identity, setIdentity] = useState<{
    username: string;
    displayName: string;
    profilePhoto: string | null;
    primaryAdmin: boolean;
    locale: Locale | null;
    authentication: Authentication;
  } | null>(null);
  const [confirmation, setConfirmation] = useState<{
    message: string;
    resolve: (accepted: boolean) => void;
  } | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [navigationSearch, setNavigationSearch] = useState("");
  const navigationQuery = normalizeNavigationQuery(navigationSearch);
  const visibleNavigationGroups = useMemo(
    () =>
      navigationGroups
        .map(([id, label, items]): [string, string, typeof tabs] => [
          id,
          label,
          navigationQuery
            ? items.filter(([, , fr, en]) =>
                normalizeNavigationQuery(
                  `${fr} ${en} ${translate(locale, fr, en)}`,
                ).includes(navigationQuery),
              )
            : items,
        ])
        .filter(([, , items]) => items.length > 0),
    [navigationQuery, locale],
  );
  const navigationToggle = useRef<HTMLButtonElement>(null);
  const [expandedNavigationGroups, setExpandedNavigationGroups] = useState<
    Set<string>
  >(() => new Set(["overview"]));
  const adminLoadedRef = useRef(false);
  useEffect(() => {
    const annotateTables = () => {
      document
        .querySelectorAll<HTMLTableElement>(".admin-table-wrap table")
        .forEach((table) => {
          const labels = Array.from(table.querySelectorAll("thead th")).map(
            (header) => header.textContent?.trim() || "",
          );
          table.querySelectorAll("tbody tr").forEach((row) => {
            Array.from(row.children).forEach((cell, index) => {
              if (cell instanceof HTMLTableCellElement)
                cell.dataset.label = labels[index] || "";
            });
          });
        });
    };
    annotateTables();
    const observer = new MutationObserver(annotateTables);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  const t = (fr: string, en?: string) =>
    translate(
      locale,
      fr,
      en || adminEnglishCatalog[fr as keyof typeof adminEnglishCatalog] || fr,
    );
  useEffect(() => {
    const activeGroup =
      navigationGroups.find(([, , groupTabs]) =>
        groupTabs.some(([key]) => key === tab),
      )?.[0] || "overview";
    setExpandedNavigationGroups((current) =>
      current.has(activeGroup) ? current : new Set([...current, activeGroup]),
    );
  }, [tab]);
  const confirmAction = useCallback(
    (message: string) =>
      new Promise<boolean>((resolve) => {
        setConfirmation({ message, resolve });
      }),
    [],
  );
  const closeConfirmation = (accepted: boolean) => {
    confirmation?.resolve(accepted);
    setConfirmation(null);
  };

  const refresh = useCallback(async () => {
    if (adminLoadedRef.current) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const me = await api<{
        isAdmin: boolean;
        username: string;
        displayName: string;
        profilePhoto: string | null;
        primaryAdmin: boolean;
        locale: Locale | null;
        authentication: Authentication;
      }>("/api/admin/check");
      if (!me.isAdmin) {
        setIsAdmin(false);
        window.location.replace(loginDestination("admin"));
        return;
      }
      setIsAdmin(true);
      setIdentity(me);
      const [
        dashboardResult,
        groupsResult,
        spacesResult,
        rulesResult,
        certificatesResult,
        connectionsResult,
        incidentReportsResult,
        auditResult,
        healthResult,
      ] = await Promise.all([
        api<Dashboard>("/api/admin/dashboard"),
        api<Group[]>("/api/admin/groups"),
        api<Space[]>("/api/admin/spaces"),
        api<Rule[]>("/api/admin/access-rules"),
        api<Certificate[]>("/api/admin/certificates"),
        api<DirectoryConnection[]>("/api/admin/directory-connections"),
        api<AnnualIncidentReport[]>("/api/admin/incident-reports"),
        api<{ items: Audit[] }>("/api/admin/audit?limit=100"),
        api<Health>("/api/health/details"),
      ]);
      setDashboard(dashboardResult);
      setGroups(groupsResult);
      setSpaces(spacesResult);
      setRules(rulesResult);
      setCertificates(certificatesResult);
      setConnections(connectionsResult);
      setIncidentReports(incidentReportsResult);
      setAudit(auditResult.items);
      setHealth(healthResult);
    } catch (currentError) {
      setError((currentError as Error).message);
    } finally {
      adminLoadedRef.current = true;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== "governance" || !isAdmin || loading || refreshing) return;
    let active = true;
    const controller = new AbortController();
    void (async () => {
      const items: typeof documents = [];
      for (let page = 1; active; page++) {
        const result = await api<
          { items: typeof documents; total: number } | typeof documents
        >(`/api/admin/documents?summary=true&page=${page}&limit=200`, {
          signal: controller.signal,
        });
        if (!active) return;
        if (Array.isArray(result)) {
          items.push(...result);
          break;
        }
        items.push(...result.items);
        if (items.length >= result.total || !result.items.length) break;
      }
      if (active)
        setDocuments([
          ...new Map(items.map((item) => [item.id, item])).values(),
        ]);
    })().catch((error) => {
      if (active) setError(error.message);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [tab, isAdmin, loading, refreshing]);

  const refreshAccessRules = useCallback(async () => {
    setRules(await api<Rule[]>("/api/admin/access-rules"));
  }, []);

  const changeLocale = async (next: Locale) => {
    setLocale(next);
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

  const activateTab = useCallback((requested: string) => {
    const next = tabs.find(([key]) => key === requested)?.[0] || "dashboard";
    setTab(next);
    const group = navigationGroups.find(([, , items]) =>
      items.some(([key]) => key === next),
    );
    if (group)
      setExpandedNavigationGroups((current) =>
        current.has(group[0]) ? current : new Set([...current, group[0]]),
      );
    setNavigationOpen(false);
    setNavigationSearch("");
    setError("");
    setNotice("");
  }, []);
  useEffect(() => {
    const synchronizeTabWithLocation = () =>
      activateTab(window.location.hash.slice(1));
    synchronizeTabWithLocation();
    window.addEventListener("hashchange", synchronizeTabWithLocation);
    void refresh();
    return () =>
      window.removeEventListener("hashchange", synchronizeTabWithLocation);
  }, [refresh, activateTab]);
  useEffect(() => {
    const closeNavigation = (event: KeyboardEvent) => {
      if (event.key === "Escape" && navigationOpen) {
        setNavigationOpen(false);
        navigationToggle.current?.focus();
      }
    };
    window.addEventListener("keydown", closeNavigation);
    const mobile = window.matchMedia("(max-width: 900px)");
    const resetNavigation = () => {
      if (!mobile.matches) setNavigationOpen(false);
    };
    mobile.addEventListener("change", resetNavigation);
    return () => {
      window.removeEventListener("keydown", closeNavigation);
      mobile.removeEventListener("change", resetNavigation);
    };
  }, [navigationOpen]);
  useEffect(() => {
    const current = document.querySelector<HTMLButtonElement>(
      '#admin-navigation [aria-current="page"]',
    );
    const nav = document.getElementById("admin-navigation");
    if (!current?.offsetParent || !nav) return;
    const item = current.getBoundingClientRect();
    const bounds = nav.getBoundingClientRect();
    if (item.top < bounds.top) nav.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom)
      nav.scrollTop += item.bottom - bounds.bottom;
  }, [tab, navigationOpen, expandedNavigationGroups, navigationQuery]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const checkSession = async () => {
      const response = await fetch("/api/admin/check", {
        cache: "no-store",
        signal: controller.signal,
      }).catch(() => null);
      if (!active || !response) return;
      if (response.status === 401 || response.status === 403) {
        setSessionExpired(true);
        return;
      }
      if (!response.ok) return;
      const currentIdentity = (await response.json().catch(() => null)) as
        | (typeof identity & {
            isAdmin: boolean;
          })
        | null;
      if (!active || typeof currentIdentity?.isAdmin !== "boolean") return;
      if (!currentIdentity.isAdmin) {
        window.location.replace(loginDestination("admin"));
        return;
      }
      setIdentity(currentIdentity);
      setSessionExpired(false);
    };
    const timer = window.setInterval(() => void checkSession(), 60_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);
  const selectTab = (next: Tab) => {
    if (!requestFormsNavigation(next === "forms" ? "home" : "leave")) return;
    activateTab(next);
    pushManagementSection(`#${next}`);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };
  const selectRule = (rule: Rule) => {
    setSelectedRule(rule);
    setRuleEditorOpen(true);
    setRuleDraft(
      permissionKeys.reduce((draft, key) => ({ ...draft, [key]: rule[key] }), {
        groupId: rule.groupId,
        spaceId: rule.spaceId,
        categoryId: rule.categoryId || null,
        validFrom: rule.validFrom || null,
        validUntil: rule.validUntil || null,
        lifetime: rule.lifetime !== false,
        justification: rule.justification || "",
      }) as Omit<Rule, "id" | "group" | "space">,
    );
  };
  const filteredRules = useMemo(
    () =>
      rules.filter((rule) =>
        `${rule.group.name} ${rule.space.nameFr} ${rule.space.nameEn} ${rule.category?.nameFr || ""} ${rule.category?.nameEn || ""}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [rules, search],
  );

  const saveRule = async () => {
    try {
      if (!ruleDraft.groupId || !ruleDraft.spaceId)
        throw new Error(
          t(
            "Sélectionnez un groupe et un espace.",
            "Select a group and a space.",
          ),
        );
      if (selectedRule) {
        await api(`/api/admin/access-rules/${selectedRule.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ruleDraft),
        });
      } else {
        await api("/api/admin/access-rules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ruleDraft),
        });
      }
      setNotice(
        t(
          "Règle enregistrée et immédiatement appliquée.",
          "Rule saved and applied immediately.",
        ),
      );
      setSelectedRule(null);
      setRuleDraft(emptyRule());
      setRuleEditorOpen(false);
      await refresh();
    } catch (currentError) {
      setError((currentError as Error).message);
    }
  };

  if (isAdmin === false)
    return (
      <main className="access-denied">
        <h1>{t("Accès refusé")}</h1>
        <p>
          {t(
            "Votre identité ne possède pas le rôle administrateur.",
            "Your identity does not have the administrator role.",
          )}
        </p>
        <a href="/">{t("Retour au portail")}</a>
      </main>
    );

  if (isAdmin === null)
    return (
      <main className="login-shell" aria-busy="true">
        <section className="login-card" aria-live="polite">
          <div className="login-brand">
            {branding.logoDataUrl ? (
              <img className="brand-logo" src={branding.logoDataUrl} alt="" />
            ) : (
              <span aria-hidden="true">🛡️</span>
            )}
            <div>
              <strong>{branding.title}</strong>
              <small>{t("Administration sécurisée")}</small>
            </div>
          </div>
          <p className="loading-state">{t("Chargement…")}</p>
        </section>
      </main>
    );

  return (
    <AdminLocaleContext.Provider value={locale}>
      <ConfirmContext.Provider value={confirmAction}>
        <div className="admin-shell" aria-busy={refreshing}>
          <aside className={navigationOpen ? "navigation-open" : ""}>
            <div className="sidebar-heading">
              <div className="brand">
                {branding.logoDataUrl ? (
                  <img
                    className="brand-logo"
                    src={branding.logoDataUrl}
                    alt=""
                  />
                ) : (
                  <div className="shield">
                    <Icon name="shield" />
                  </div>
                )}
                <div>
                  <strong>{branding.title}</strong>
                  <small>{t("Administration sécurisée")}</small>
                </div>
              </div>
              <button
                type="button"
                ref={navigationToggle}
                className="navigation-toggle"
                aria-controls="admin-navigation"
                aria-expanded={navigationOpen}
                aria-label={
                  navigationOpen
                    ? t("Masquer la navigation", "Hide navigation")
                    : t("Afficher la navigation", "Show navigation")
                }
                title={
                  navigationOpen
                    ? t("Masquer la navigation", "Hide navigation")
                    : t("Afficher la navigation", "Show navigation")
                }
                onClick={() => setNavigationOpen((current) => !current)}
              >
                <Icon name={navigationOpen ? "close" : "menu"} />
              </button>
            </div>
            <nav id="admin-navigation" aria-label="Administration">
              <label className="admin-menu-search">
                <span>{t("Rechercher un menu", "Find a menu")}</span>
                <input
                  type="search"
                  value={navigationSearch}
                  onChange={(event) => setNavigationSearch(event.target.value)}
                />
              </label>
              {!visibleNavigationGroups.length && (
                <p role="status" className="admin-menu-empty">
                  {t("Aucun menu trouvé", "No matching menu")}
                </p>
              )}
              {visibleNavigationGroups.map(
                ([groupId, groupLabel, groupTabs]) => (
                  <div
                    className={`admin-navigation-group ${navigationQuery || expandedNavigationGroups.has(groupId) ? "expanded" : ""}`}
                    key={groupId}
                  >
                    <button
                      type="button"
                      className="admin-navigation-heading"
                      aria-controls={`admin-navigation-${groupId}`}
                      aria-expanded={
                        Boolean(navigationQuery) ||
                        expandedNavigationGroups.has(groupId)
                      }
                      disabled={Boolean(navigationQuery)}
                      onClick={() =>
                        setExpandedNavigationGroups((current) => {
                          const next = new Set(current);
                          if (next.has(groupId)) next.delete(groupId);
                          else next.add(groupId);
                          return next;
                        })
                      }
                    >
                      <span>{t(groupLabel)}</span>
                      <Icon className="submenu-chevron" name="chevron" />
                    </button>
                    <div
                      className="admin-navigation-submenu"
                      id={`admin-navigation-${groupId}`}
                      hidden={
                        !navigationQuery &&
                        !expandedNavigationGroups.has(groupId)
                      }
                    >
                      {groupTabs.map(([key, icon, labelFr, labelEn]) => (
                        <button
                          type="button"
                          aria-current={tab === key ? "page" : undefined}
                          className={tab === key ? "active" : ""}
                          key={key}
                          onClick={() => selectTab(key)}
                        >
                          <Icon name={icon} />{" "}
                          <span>{translate(locale, labelFr, labelEn)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ),
              )}
            </nav>
            <a className="back-link" href="/">
              ← {t("Retour au portail")}
            </a>
          </aside>
          <main>
            <header>
              <div className="admin-search">
                <Icon name="search" />
                <input
                  aria-label={t("Rechercher dans la section…")}
                  list={tab === "groups" ? "ad-group-suggestions" : undefined}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={
                    tab === "groups"
                      ? t(
                          "Rechercher ou sélectionner un groupe AD…",
                          "Search or select an AD group…",
                        )
                      : t("Rechercher dans la section…")
                  }
                />
                {search && (
                  <button
                    type="button"
                    className="admin-search-clear"
                    aria-label={t("Effacer la recherche")}
                    onClick={() => setSearch("")}
                  >
                    ×
                  </button>
                )}
              </div>
              {tab === "groups" && (
                <datalist id="ad-group-suggestions">
                  {groups.map((group) => (
                    <option value={group.name} key={group.id}>
                      {group.distinguishedName}
                    </option>
                  ))}
                </datalist>
              )}
              <div
                className="admin-language"
                role="group"
                aria-label={t("Langue de l’interface")}
              >
                <LanguageButtons
                  locale={locale}
                  onChange={(value) => void changeLocale(value)}
                />
              </div>
              <button className="refresh-button" onClick={() => void refresh()}>
                <Icon name="sync" /> <span>{t("Actualiser")}</span>
              </button>
              <div className="admin-profile">
                <button
                  type="button"
                  className="admin-profile-button"
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  onClick={() => setProfileOpen((current) => !current)}
                >
                  {identity?.profilePhoto ? (
                    <img src={identity.profilePhoto} alt="" />
                  ) : (
                    <span className="admin-avatar" aria-hidden="true">
                      {(identity?.displayName || "Admin")
                        .split(/\s+/u)
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                  )}
                  <span className="admin-identity">
                    <strong>
                      {identity?.displayName || t("Administrateur ISMS")}
                    </strong>
                    <small>{identity?.username || "…"}</small>
                  </span>
                  <span aria-hidden="true">⌄</span>
                </button>
                {profileOpen && (
                  <div className="account-menu admin-profile-menu" role="menu">
                    <strong>
                      {identity?.displayName || t("Administrateur ISMS")}
                    </strong>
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
                        ? t("SSO connecté")
                        : t("Administrateur local")}
                    </span>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        selectTab("profile");
                      }}
                    >
                      {t("Mon profil")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="danger"
                      onClick={() =>
                        api("/api/auth/logout?scope=admin", {
                          method: "POST",
                        }).then(() =>
                          window.location.assign("/admin/login?loggedout=1"),
                        )
                      }
                    >
                      {t("Se déconnecter")}
                    </button>
                  </div>
                )}
              </div>
            </header>
            {error && (
              <div className="admin-alert error" role="alert">
                <span>{error}</span>
                <div>
                  <button onClick={() => void refresh()}>
                    {t("Réessayer")}
                  </button>
                  <button onClick={() => setError("")} aria-label={t("Fermer")}>
                    ×
                  </button>
                </div>
              </div>
            )}
            {notice && (
              <div className="admin-alert success" role="status">
                {notice}
                <button onClick={() => setNotice("")}>×</button>
              </div>
            )}
            {loading ? (
              <AdminSkeleton
                label={t(
                  "Chargement de l’administration…",
                  "Loading administration…",
                )}
              />
            ) : (
              <>
                {tab === "dashboard" && (
                  <DashboardPanel
                    dashboard={dashboard}
                    onNavigate={selectTab}
                  />
                )}
                {tab === "forms" && (
                  <FormsPanel embedded interfaceLocale={locale} />
                )}
                {tab === "help" && (
                  <HelpPanel locale={locale} onNavigate={selectTab} />
                )}
                {tab === "groups" && (
                  <GroupsPanel
                    groups={groups}
                    search={search}
                    onChanged={refresh}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "rules" && (
                  <RulesPanel
                    rules={filteredRules}
                    groups={groups}
                    spaces={spaces}
                    selected={selectedRule}
                    onSelect={selectRule}
                    onNew={() => {
                      setSelectedRule(null);
                      setRuleDraft(emptyRule());
                      setRuleEditorOpen(true);
                    }}
                    onChanged={refresh}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "spaces" && (
                  <SpacesPanel
                    spaces={spaces}
                    onChanged={refresh}
                    onError={setError}
                  />
                )}
                {(tab === "documents" || tab === "metadata") && (
                  <DocumentsPanel
                    metadataOnly={tab === "metadata"}
                    locale={locale}
                    t={t}
                    confirmAction={confirmAction}
                    EmptyState={EmptyState}
                    statusLabel={(value) => localizedStatus(locale, value)}
                    spaces={spaces}
                    search={search}
                    onSearch={setSearch}
                    refreshing={refreshing}
                    onChanged={refresh}
                    onError={setError}
                  />
                )}
                {tab === "ged" && (
                  <GedPanel
                    locale={locale}
                    spaces={spaces}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "sensitive" && (
                  <SensitivePanel
                    locale={locale}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "trash" && (
                  <DocumentTrashPanel onChanged={refresh} onError={setError} />
                )}
                {tab === "incidents" && (
                  <IncidentReportsPanel
                    reports={incidentReports}
                    groups={groups}
                    search={search}
                    onChanged={refresh}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "requests" && (
                  <RequestsPanel onError={setError} onNotice={setNotice} />
                )}
                {tab === "governance" && (
                  <GovernancePanel
                    locale={locale}
                    documents={documents}
                    rules={rules}
                    onChanged={refreshAccessRules}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "approvals" && (
                  <ApprovalsPanel embedded interfaceLocale={locale} />
                )}
                {tab === "directory" && (
                  <DirectoryPanel
                    connections={connections}
                    certificates={certificates}
                    onChanged={refresh}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "sso" && <SsoPanel identity={identity} />}
                {tab === "languages" && <LanguagesPanel locale={locale} />}
                {tab === "certificates" && (
                  <CertificatesPanel
                    certificates={certificates}
                    onChanged={refresh}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "audit" && <AuditPanel events={audit} />}
                {[
                  "observability",
                  "integrations",
                  "alert-channels",
                  "alert-policy",
                ].includes(tab) && (
                  <ObservabilityPanel
                    key={tab}
                    view={
                      tab === "integrations"
                        ? "integrations"
                        : tab === "alert-channels"
                          ? "channels"
                          : tab === "alert-policy"
                            ? "policy"
                            : "overview"
                    }
                    dashboard={dashboard}
                    events={audit}
                    health={health}
                    onNotice={setNotice}
                  />
                )}
                {tab === "health" && <HealthPanel health={health} />}
                {tab === "storage" && <StoragePanel locale={locale} />}
                {[
                  "settings",
                  "profile",
                  "administrators",
                  "advanced-settings",
                ].includes(tab) && (
                  <SettingsPanel
                    key={tab}
                    section={
                      tab === "profile"
                        ? "profile"
                        : tab === "administrators"
                          ? "administrators"
                          : tab === "advanced-settings"
                            ? "advanced"
                            : "branding"
                    }
                    identity={identity}
                    onError={setError}
                    onNotice={setNotice}
                  />
                )}
                {tab === "moderators" && (
                  <ModeratorsPanel onError={setError} onNotice={setNotice} />
                )}
              </>
            )}
          </main>
          {tab === "rules" && ruleEditorOpen && (
            <section className="drawer" aria-label={t("Éditeur de règle")}>
              <h2>
                {selectedRule
                  ? `Règle ${selectedRule.group.name} → ${selectedRule.space.nameFr}`
                  : t("Nouvelle règle")}
              </h2>
              <label>
                {t("Groupe AD")}
                <select
                  autoFocus
                  value={ruleDraft.groupId}
                  onChange={(event) =>
                    setRuleDraft({ ...ruleDraft, groupId: event.target.value })
                  }
                >
                  <option value="">{t("Sélectionner…")}</option>
                  {groups.map((group) => (
                    <option value={group.id} key={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Espace")}
                <select
                  value={ruleDraft.spaceId}
                  onChange={(event) =>
                    setRuleDraft({
                      ...ruleDraft,
                      spaceId: event.target.value,
                      categoryId: null,
                    })
                  }
                >
                  <option value="">{t("Sélectionner…")}</option>
                  {spaces.map((spaceItem) => (
                    <option value={spaceItem.id} key={spaceItem.id}>
                      {locale === "fr" ? spaceItem.nameFr : spaceItem.nameEn}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Catégorie")}
                <select
                  value={ruleDraft.categoryId || ""}
                  disabled={!ruleDraft.spaceId}
                  onChange={(event) =>
                    setRuleDraft({
                      ...ruleDraft,
                      categoryId: event.target.value || null,
                    })
                  }
                >
                  <option value="">
                    {t(
                      "Tout l’espace (héritage)",
                      "Entire space (inheritance)",
                    )}
                  </option>
                  {flattenCategories(
                    spaces.find((space) => space.id === ruleDraft.spaceId)
                      ?.categories || [],
                  ).map(({ item, depth }) => (
                    <option
                      key={item.id}
                      value={item.id}
                    >{`${"— ".repeat(depth)}${locale === "fr" ? item.nameFr : item.nameEn}`}</option>
                  ))}
                </select>
              </label>
              <p>
                {t(
                  "Les droits du parent sont hérités sauf si une règle existe pour cette catégorie.",
                  "Parent permissions are inherited unless this category has its own rules.",
                )}
              </p>
              <h3>{t("Permissions accordées")}</h3>
              {permissionKeys.map((key) => (
                <label className="toggle" key={key}>
                  {localizedPair(locale, permissionLabels[key])}
                  <input
                    type="checkbox"
                    checked={ruleDraft[key]}
                    onChange={(event) =>
                      setRuleDraft({
                        ...ruleDraft,
                        [key]: event.target.checked,
                      })
                    }
                  />
                </label>
              ))}
              <label>
                {t("Justification")}
                <textarea
                  maxLength={500}
                  value={ruleDraft.justification || ""}
                  onChange={(event) =>
                    setRuleDraft({
                      ...ruleDraft,
                      justification: event.target.value,
                    })
                  }
                />
              </label>
              <label>
                {t("Début de validité")}
                <input
                  type="datetime-local"
                  value={ruleDraft.validFrom?.slice(0, 16) || ""}
                  onChange={(event) =>
                    setRuleDraft({
                      ...ruleDraft,
                      validFrom: event.target.value
                        ? new Date(event.target.value).toISOString()
                        : null,
                    })
                  }
                />
              </label>
              <label>
                <span>{t("Durée d’accès")}</span>
                <select
                  value={ruleDraft.lifetime === false ? "DATED" : "LIFETIME"}
                  onChange={(event) =>
                    setRuleDraft({
                      ...ruleDraft,
                      lifetime: event.target.value === "LIFETIME",
                      validUntil:
                        event.target.value === "LIFETIME"
                          ? null
                          : ruleDraft.validUntil,
                    })
                  }
                >
                  <option value="LIFETIME">
                    {t("Lifetime — sans expiration")}
                  </option>
                  <option value="DATED">
                    {t("Temporaire — avec expiration")}
                  </option>
                </select>
              </label>
              <label>
                {t("Expiration")}
                <input
                  type="datetime-local"
                  disabled={ruleDraft.lifetime !== false}
                  value={ruleDraft.validUntil?.slice(0, 16) || ""}
                  onChange={(event) =>
                    setRuleDraft({
                      ...ruleDraft,
                      validUntil: event.target.value
                        ? new Date(event.target.value).toISOString()
                        : null,
                    })
                  }
                />
              </label>
              <div className="notice">
                {t(
                  "Les changements s’appliquent immédiatement aux membres du groupe.",
                  "Changes apply immediately to group members.",
                )}
              </div>
              <div className="actions">
                {selectedRule && (
                  <button
                    className="danger"
                    onClick={async () => {
                      if (!(await confirmAction(t("Supprimer cette règle ?"))))
                        return;
                      await api(`/api/admin/access-rules/${selectedRule.id}`, {
                        method: "DELETE",
                      })
                        .then(async () => {
                          setSelectedRule(null);
                          setRuleDraft(emptyRule());
                          setRuleEditorOpen(false);
                          await refresh();
                        })
                        .catch((currentError) =>
                          setError((currentError as Error).message),
                        );
                    }}
                  >
                    {t("Supprimer")}
                  </button>
                )}
                <button
                  onClick={() => {
                    setSelectedRule(null);
                    setRuleDraft(emptyRule());
                    setRuleEditorOpen(false);
                  }}
                >
                  {t("Annuler")}
                </button>
                <button className="primary" onClick={() => void saveRule()}>
                  {t("Enregistrer")}
                </button>
              </div>
            </section>
          )}
          {sessionExpired && (
            <div className="confirmation-backdrop">
              <section
                className="confirmation-dialog"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="admin-session-expired"
              >
                <h2 id="admin-session-expired">{t("Session expirée")}</h2>
                <p>
                  {t(
                    "Reconnectez-vous pour poursuivre l’administration.",
                    "Sign in again to continue administration.",
                  )}
                </p>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    const requested = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                    const authentication = identity?.authentication;
                    const ssoUrl = authentication?.ssoConnected
                      ? ssoDestination(
                          authentication.loginUrl || "/oauth2/start",
                          requested,
                          "/admin",
                        )
                      : null;
                    window.location.assign(ssoUrl || loginDestination("admin"));
                  }}
                >
                  {t("Se reconnecter")}
                </button>
              </section>
            </div>
          )}
        </div>
        {confirmation && (
          <ConfirmationDialog
            message={confirmation.message}
            title={t("Confirmer l’action")}
            cancelLabel={t("Annuler")}
            confirmLabel={t("Confirmer")}
            onClose={closeConfirmation}
          />
        )}
      </ConfirmContext.Provider>
    </AdminLocaleContext.Provider>
  );
}

function ConfirmationDialog({
  message,
  title,
  cancelLabel,
  confirmLabel,
  onClose,
}: {
  message: string;
  title: string;
  cancelLabel: string;
  confirmLabel: string;
  onClose: (accepted: boolean) => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose(false);
      }
      if (event.key !== "Tab") return;
      const dialog = cancelRef.current?.closest<HTMLElement>(
        '[role="alertdialog"]',
      );
      const controls = dialog
        ? Array.from(
            dialog.querySelectorAll<HTMLElement>("button:not(:disabled)"),
          )
        : [];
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
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [onClose]);
  return (
    <div
      className="confirmation-backdrop"
      role="presentation"
      onMouseDown={() => onClose(false)}
    >
      <section
        className="confirmation-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmation-title"
        aria-describedby="confirmation-message"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="confirmation-title">{title}</h2>
        <p id="confirmation-message">{message}</p>
        <div className="confirmation-actions">
          <button ref={cancelRef} type="button" onClick={() => onClose(false)}>
            {cancelLabel}
          </button>
          <button
            className="danger solid-danger"
            type="button"
            onClick={() => onClose(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}

function AdminSkeleton({ label }: { label: string }) {
  return (
    <div className="admin-skeleton" role="status" aria-label={label}>
      <span>{label}</span>
      <div className="skeleton-line wide" />
      <div className="skeleton-grid">
        <div />
        <div />
        <div />
      </div>
      <div className="skeleton-line" />
      <div className="skeleton-line wide" />
    </div>
  );
}

function EmptyState({
  fr,
  en,
  compact = false,
}: {
  fr: string;
  en: string;
  compact?: boolean;
}) {
  const { t } = useAdminI18n();
  return (
    <p className={`admin-empty ${compact ? "compact" : ""}`}>{t(fr, en)}</p>
  );
}

function DashboardPanel({
  dashboard,
  onNavigate,
}: {
  dashboard: Dashboard | null;
  onNavigate: (tab: Tab) => void;
}) {
  const { t } = useAdminI18n();
  const stats = [
    [t("Groupes AD synchronisés"), dashboard?.groups ?? 0],
    [t("Règles actives"), dashboard?.rules ?? 0],
    [t("Espaces protégés"), dashboard?.spaces ?? 0],
    [t("Documents"), dashboard?.documents ?? 0],
    [t("Erreurs de synchronisation"), dashboard?.syncErrors ?? 0],
  ];
  return (
    <>
      <h1>{t("Tableau de bord")}</h1>
      <p className="lead">{t("État réel de la plateforme ISMS.")}</p>
      <div className="stats">
        {stats.map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      <section
        className="dashboard-attention"
        aria-labelledby="attention-title"
      >
        <div className="dashboard-attention-heading">
          <div>
            <h2 id="attention-title">{t("À traiter")}</h2>
            <p>{t("Signaux nécessitant une vérification administrative.")}</p>
          </div>
          <strong>{dashboard?.attention.total ?? 0}</strong>
        </div>
        <div className="dashboard-attention-grid">
          {[
            [
              "directory",
              t("Échecs LDAP/LDAPS"),
              dashboard?.attention.failingConnections ?? 0,
            ],
            [
              "directory",
              t("Erreurs de synchronisation"),
              dashboard?.attention.syncErrors ?? 0,
            ],
            [
              "certificates",
              t("Certificats à renouveler sous 30 jours"),
              dashboard?.attention.expiringCertificates ?? 0,
            ],
            [
              "documents",
              t("Documents en quarantaine"),
              dashboard?.attention.quarantined ?? 0,
            ],
            [
              "documents",
              t("Brouillons en attente"),
              dashboard?.attention.drafts ?? 0,
            ],
          ].map(([target, label, value]) => (
            <button
              type="button"
              key={label}
              className={Number(value) > 0 ? "warning" : "clear"}
              onClick={() => onNavigate(target as Tab)}
            >
              <span>{label}</span>
              <strong>{value}</strong>
            </button>
          ))}
        </div>
      </section>
      <section
        className="dashboard-shortcuts"
        aria-labelledby="shortcuts-title"
      >
        <div>
          <h2 id="shortcuts-title">{t("Actions fréquentes")}</h2>
          <p>{t("Accédez directement aux principales gestions ISMS.")}</p>
        </div>
        <div>
          <button type="button" onClick={() => onNavigate("documents")}>
            <Icon name="documents" /> {t("Gérer les documents")}
          </button>
          <button type="button" onClick={() => onNavigate("rules")}>
            <Icon name="rules" /> {t("Gérer les accès")}
          </button>
          <button type="button" onClick={() => onNavigate("directory")}>
            <Icon name="sync" /> {t("Synchroniser l’annuaire")}
          </button>
        </div>
      </section>
    </>
  );
}

function GroupsPanel({
  groups,
  search,
  onChanged,
  onError,
  onNotice,
}: {
  groups: Group[];
  search: string;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const confirmAction = useContext(ConfirmContext);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [directoryQuery, setDirectoryQuery] = useState("");
  const [directorySuggestions, setDirectorySuggestions] = useState<
    DirectoryGroupSuggestion[]
  >([]);
  const [selectedDirectoryGroup, setSelectedDirectoryGroup] =
    useState<DirectoryGroupSuggestion | null>(null);
  const [directorySearchLoading, setDirectorySearchLoading] = useState(false);
  const [directorySearchComplete, setDirectorySearchComplete] = useState(false);
  const [form, setForm] = useState({
    name: "",
    distinguishedName: "",
    description: "",
  });
  const filtered = groups.filter(
    (group) =>
      normalizeNavigationQuery(
        `${group.name} ${group.distinguishedName} ${group.description || ""}`,
      ).includes(normalizeNavigationQuery(search)) &&
      (!statusFilter || group.active === (statusFilter === "active")),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pageCount);
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);
  useEffect(() => {
    const query = directoryQuery.trim();
    if (query.length < 2 || selectedDirectoryGroup) {
      setDirectorySuggestions([]);
      setDirectorySearchLoading(false);
      setDirectorySearchComplete(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setDirectorySearchLoading(true);
      void api<DirectoryGroupSuggestion[]>(
        `/api/admin/directory-connections/groups/search?q=${encodeURIComponent(query)}`,
        { signal: controller.signal },
      )
        .then(setDirectorySuggestions)
        .catch((error) => {
          if ((error as Error).name !== "AbortError")
            onError((error as Error).message);
        })
        .finally(() => {
          setDirectorySearchLoading(false);
          setDirectorySearchComplete(true);
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [directoryQuery, onError, selectedDirectoryGroup]);
  return (
    <>
      <h1>{t("Groupes Active Directory")}</h1>
      <p className="lead">
        {t(
          "Seuls les groupes recherchés puis ajoutés ici sont conservés et actualisés lors des synchronisations.",
          "Only groups searched for and added here are retained and refreshed during synchronization.",
        )}
      </p>
      <form
        className="admin-form inline-form directory-group-form"
        onSubmit={async (event) => {
          event.preventDefault();
          const endpoint = selectedDirectoryGroup
            ? "/api/admin/groups/import"
            : "/api/admin/groups";
          const body = selectedDirectoryGroup
            ? {
                connectionId: selectedDirectoryGroup.connectionId,
                distinguishedName: selectedDirectoryGroup.distinguishedName,
              }
            : form;
          await api(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          })
            .then(async () => {
              setForm({ name: "", distinguishedName: "", description: "" });
              setDirectoryQuery("");
              setSelectedDirectoryGroup(null);
              onNotice(
                selectedDirectoryGroup
                  ? t("Groupe importé depuis Active Directory.")
                  : t(
                      "Référence de groupe AD ajoutée.",
                      "AD group reference added.",
                    ),
              );
              await onChanged();
            })
            .catch((error) => onError(error.message));
        }}
      >
        <h2>{t("Ajouter un groupe AD")}</h2>
        <input
          aria-label={t("Nom du groupe AD")}
          required
          placeholder={t("Nom du groupe")}
          value={form.name}
          onChange={(event) => {
            setSelectedDirectoryGroup(null);
            setForm({ ...form, name: event.target.value });
          }}
        />
        <div className="directory-group-picker">
          <input
            aria-label={t("Rechercher ou saisir le DN du groupe AD")}
            required
            placeholder={t("Rechercher dans AD (ex. Skill) ou saisir un DN")}
            value={directoryQuery}
            onChange={(event) => {
              const value = event.target.value;
              setDirectoryQuery(value);
              setSelectedDirectoryGroup(null);
              setDirectorySearchComplete(false);
              setForm({ ...form, distinguishedName: value });
            }}
          />
          {directorySearchLoading && (
            <small>{t("Recherche dans Active Directory…")}</small>
          )}
          {!directorySearchLoading &&
            directoryQuery.trim().length >= 2 &&
            !selectedDirectoryGroup &&
            directorySearchComplete &&
            directorySuggestions.length === 0 && (
              <small>{t("Aucun groupe AD trouvé.")}</small>
            )}
          {directorySuggestions.length > 0 && !selectedDirectoryGroup && (
            <div
              className="directory-group-suggestions"
              role="listbox"
              aria-label={t("Groupes trouvés dans Active Directory")}
            >
              {directorySuggestions.map((suggestion) => (
                <button
                  type="button"
                  role="option"
                  key={`${suggestion.connectionId}:${suggestion.distinguishedName}`}
                  onClick={() => {
                    setSelectedDirectoryGroup(suggestion);
                    setDirectoryQuery(suggestion.name);
                    setForm({
                      name: suggestion.name,
                      distinguishedName: suggestion.distinguishedName,
                      description: suggestion.description || "",
                    });
                  }}
                >
                  <strong>{suggestion.name}</strong>
                  <span>{suggestion.distinguishedName}</span>
                  <small>
                    {suggestion.connectionName} · {suggestion.memberCount}{" "}
                    {t("membre(s)")}
                  </small>
                </button>
              ))}
            </div>
          )}
          {selectedDirectoryGroup && (
            <small className="success-text">
              {t("Sélection AD")} : {selectedDirectoryGroup.distinguishedName}
            </small>
          )}
        </div>
        <input
          aria-label={t("Description du groupe AD")}
          placeholder={t("Description")}
          value={form.description}
          onChange={(event) =>
            setForm({ ...form, description: event.target.value })
          }
        />
        <button className="primary">{t("Ajouter")}</button>
      </form>
      <div className="admin-management-tools">
        <label>
          {t("État")}
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">{t("Tous les groupes", "All groups")}</option>
            <option value="active">{t("Actif")}</option>
            <option value="inactive">{t("Inactif")}</option>
          </select>
        </label>
        <span role="status">
          {filtered.length} / {groups.length} {t("groupes", "groups")}
        </span>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-actions-table">
          <thead>
            <tr>
              <th>{t("Nom")}</th>
              <th>DN</th>
              <th>{t("Source")}</th>
              <th>{t("Membres")}</th>
              <th>{t("Dernière synchro")}</th>
              <th>{t("Espaces")}</th>
              <th>{t("État")}</th>
              <th>{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8}>
                  <EmptyState
                    compact
                    fr="Aucun groupe ne correspond à cette recherche."
                    en="No group matches this search."
                  />
                </td>
              </tr>
            )}
            {filtered
              .slice((currentPage - 1) * 20, currentPage * 20)
              .map((group) => (
                <tr key={group.id}>
                  <td data-label={t("Nom")}>
                    <strong>{group.name}</strong>
                    <small>{group.description}</small>
                  </td>
                  <td data-label="DN">{group.distinguishedName}</td>
                  <td data-label={t("Source")}>
                    {group.lastSyncedAt
                      ? t("Synchronisé AD")
                      : t("Ajout local")}
                  </td>
                  <td data-label={t("Membres")}>{group.memberCount}</td>
                  <td data-label={t("Dernière synchro")}>
                    {group.lastSyncedAt
                      ? new Date(group.lastSyncedAt).toLocaleString(locale)
                      : t("Jamais")}
                  </td>
                  <td data-label={t("Espaces")}>
                    {group.accessRules
                      .map((rule) =>
                        locale === "fr" ? rule.space.nameFr : rule.space.nameEn,
                      )
                      .join(", ") || "—"}
                  </td>
                  <td data-label={t("État")}>
                    <mark>{group.active ? t("Actif") : t("Inactif")}</mark>
                  </td>
                  <td data-label={t("Actions")}>
                    <button
                      className="danger"
                      onClick={async () => {
                        const warning = t(
                          `${group.lastSyncedAt ? "Ce groupe synchronisé pourra revenir à la prochaine synchronisation. " : ""}${group.accessRules.length} règle(s) associée(s) seront supprimée(s). Continuer ?`,
                          group.lastSyncedAt
                            ? `This synchronized group may return during the next synchronization. ${group.accessRules.length} associated rule(s) will be deleted. Continue?`
                            : `${group.accessRules.length} associated rule(s) will be deleted. Continue?`,
                        );
                        if (!(await confirmAction(warning))) return;
                        await api(`/api/admin/groups/${group.id}`, {
                          method: "DELETE",
                        })
                          .then(async () => {
                            onNotice(t("Groupe supprimé."));
                            await onChanged();
                          })
                          .catch((error) => onError(error.message));
                      }}
                    >
                      {t("Supprimer")}
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <ManagementPagination
        page={currentPage}
        pages={pageCount}
        onPage={setPage}
        label={t("Pagination des groupes", "Group pagination")}
      />
    </>
  );
}

function ManagementPagination({
  page,
  pages,
  onPage,
  label,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  label: string;
}) {
  const { t } = useAdminI18n();
  if (pages <= 1) return null;
  return (
    <nav className="document-pagination" aria-label={label}>
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        {t("Précédent")}
      </button>
      <span aria-live="polite">
        {t("Page")} {page} {t("sur")} {pages}
      </span>
      <button
        type="button"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        {t("Suivant")}
      </button>
    </nav>
  );
}

function RulesPanel({
  rules,
  groups,
  spaces,
  selected,
  onSelect,
  onNew,
  onChanged,
  onError,
  onNotice,
}: {
  rules: Rule[];
  groups: Group[];
  spaces: Space[];
  selected: Rule | null;
  onSelect: (rule: Rule) => void;
  onNew: () => void;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const [groupFilter, setGroupFilter] = useState("");
  const [spaceFilter, setSpaceFilter] = useState("");
  const [page, setPage] = useState(1);
  const [filterSpaceId, filterCategoryId] = spaceFilter.split(":");
  const filtered = rules.filter(
    (rule) =>
      (!groupFilter || rule.group.id === groupFilter) &&
      (!filterSpaceId || rule.space.id === filterSpaceId) &&
      (!filterCategoryId || rule.categoryId === filterCategoryId),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pageCount);
  useEffect(() => {
    setPage(1);
  }, [rules, groupFilter, spaceFilter]);
  return (
    <>
      <h1>{t("Gestion des droits d’accès")}</h1>
      <p className="lead">
        {t(
          "L’administrateur conserve tous les droits ; cette matrice s’applique aux utilisateurs standards.",
          "Administrators retain all rights; this matrix applies to standard users.",
        )}
      </p>
      <section className="matrix">
        <div className="matrix-heading">
          <h2>{t("Matrice des autorisations")}</h2>
          <button type="button" className="primary" onClick={onNew}>
            <Icon name="add" /> {t("Ajouter une règle")}
          </button>
        </div>
        <div className="admin-management-tools">
          <label>
            {t("Groupe")}
            <select
              value={groupFilter}
              onChange={(event) => setGroupFilter(event.target.value)}
            >
              <option value="">{t("Tous les groupes", "All groups")}</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Espace")}
            <select
              value={spaceFilter}
              onChange={(event) => setSpaceFilter(event.target.value)}
            >
              <option value="">{t("Tous les espaces", "All spaces")}</option>
              {spaces.map((space) => (
                <optgroup
                  key={space.id}
                  label={locale === "fr" ? space.nameFr : space.nameEn}
                >
                  <option value={space.id}>
                    {locale === "fr" ? space.nameFr : space.nameEn} —{" "}
                    {t(
                      "Tout l’espace (héritage)",
                      "Entire space (inheritance)",
                    )}
                  </option>
                  {flattenCategories(space.categories || []).map(
                    ({ item, depth }) => (
                      <option key={item.id} value={`${space.id}:${item.id}`}>
                        {"— ".repeat(depth + 1)}
                        {locale === "fr" ? item.nameFr : item.nameEn}
                      </option>
                    ),
                  )}
                </optgroup>
              ))}
            </select>
          </label>
          <span role="status">
            {filtered.length} / {rules.length} {t("règles", "rules")}
          </span>
        </div>
        <div className="admin-table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("Groupe")}</th>
                <th>{t("Espace")}</th>
                {permissionKeys.map((key) => (
                  <th key={key}>
                    {localizedPair(locale, permissionLabels[key])}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={2 + permissionKeys.length}>
                    <EmptyState
                      compact
                      fr="Aucune règle d’accès ne correspond à cette recherche."
                      en="No access rule matches this search."
                    />
                  </td>
                </tr>
              )}
              {filtered
                .slice((currentPage - 1) * 20, currentPage * 20)
                .map((rule) => (
                  <tr
                    className={selected?.id === rule.id ? "selected-row" : ""}
                    key={rule.id}
                    onClick={() => onSelect(rule)}
                  >
                    <td data-label={t("Groupe")}>
                      <button
                        type="button"
                        aria-label={`${t("Éditer", "Edit")} ${rule.group.name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelect(rule);
                        }}
                      >
                        <Icon name="rules" />
                        {rule.group.name}
                      </button>
                    </td>
                    <td data-label={t("Espace")}>
                      {locale === "fr" ? rule.space.nameFr : rule.space.nameEn}
                      {rule.category && (
                        <small>
                          {" "}
                          /{" "}
                          {locale === "fr"
                            ? rule.category.nameFr
                            : rule.category.nameEn}
                        </small>
                      )}
                    </td>
                    {permissionKeys.map((key) => (
                      <td
                        key={key}
                        data-label={localizedPair(
                          locale,
                          permissionLabels[key],
                        )}
                      >
                        {rule[key] ? "✓" : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <ManagementPagination
          page={currentPage}
          pages={pageCount}
          onPage={setPage}
          label={t("Pagination des règles", "Rule pagination")}
        />
      </section>
      <AccessGovernancePanel
        rules={rules}
        groups={groups}
        spaces={spaces}
        onChanged={onChanged}
        onError={onError}
        onNotice={onNotice}
      />
    </>
  );
}

function AccessGovernancePanel({
  rules,
  groups,
  spaces,
  onChanged,
  onError,
  onNotice,
}: {
  rules: Rule[];
  groups: Group[];
  spaces: Space[];
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const [anomalies, setAnomalies] = useState<
    Array<{
      ruleId: string;
      group: string;
      space: string;
      severity: string;
      message: string;
    }>
  >([]);
  const [attention, setAttention] = useState<{
    total: number;
    high: number;
    spacesWithoutOwner: number;
    snapshotMissing: boolean;
  } | null>(null);
  const [snapshots, setSnapshots] = useState<
    Array<{
      id: string;
      label: string;
      sha256: string;
      createdAt: string;
    }>
  >([]);
  const [simulationIdentity, setSimulationIdentity] = useState("");
  const [simulationGroups, setSimulationGroups] = useState("");
  const [simulation, setSimulation] = useState<{
    groups: string[];
    spaces: Array<
      Space & { permissions: Record<(typeof permissionKeys)[number], boolean> }
    >;
  } | null>(null);
  const [matrixRules, setMatrixRules] = useState<Rule[]>(rules);
  const [diff, setDiff] = useState<
    Array<{
      groupId: string;
      spaceId: string;
      newRule: boolean;
      changes: Array<{ permission: string; before: boolean; after: boolean }>;
    }>
  >([]);
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [compareFrom, setCompareFrom] = useState("");
  const [compareTo, setCompareTo] = useState("");
  const [comparison, setComparison] = useState<{
    changed: boolean;
    summary: { ruleChanges: number; ownerChanges: number };
  } | null>(null);

  const loadGovernance = useCallback(async () => {
    try {
      const [nextAnomalies, nextAttention, nextSnapshots] = await Promise.all([
        api<typeof anomalies>("/api/admin/access-rules/anomalies"),
        api<NonNullable<typeof attention>>("/api/admin/access-attention"),
        api<typeof snapshots>("/api/admin/access-snapshots"),
      ]);
      setAnomalies(nextAnomalies);
      setAttention(nextAttention);
      setSnapshots(nextSnapshots);
    } catch (error) {
      onError((error as Error).message);
    }
  }, [onError]);

  useEffect(() => {
    setMatrixRules(rules);
  }, [rules]);
  useEffect(() => {
    void loadGovernance();
  }, [loadGovernance]);

  const serializableRule = (rule: Rule) => ({
    groupId: rule.groupId,
    spaceId: rule.spaceId,
    ...Object.fromEntries(permissionKeys.map((key) => [key, rule[key]])),
    validFrom: rule.validFrom || undefined,
    validUntil: rule.validUntil || undefined,
    justification: rule.justification || undefined,
  });

  return (
    <section className="access-governance">
      <h2>{t("Gouvernance des accès")}</h2>
      <div className="summary-grid">
        <article>
          <strong>{attention?.total ?? "—"}</strong>
          <span>{t("éléments à examiner")}</span>
        </article>
        <article>
          <strong>{attention?.high ?? "—"}</strong>
          <span>{t("alertes prioritaires")}</span>
        </article>
        <article>
          <strong>{attention?.spacesWithoutOwner ?? "—"}</strong>
          <span>{t("espaces sans propriétaire")}</span>
        </article>
      </div>

      <details open>
        <summary>{t("Simuler les droits effectifs")}</summary>
        <div className="admin-form inline-form">
          <input
            aria-label={t("Identité utilisateur")}
            placeholder="alice@example.com"
            value={simulationIdentity}
            onChange={(event) => setSimulationIdentity(event.target.value)}
          />
          <input
            aria-label={t(
              "Groupes séparés par des virgules",
              "Comma-separated groups",
            )}
            placeholder="Finance Readers, ISO Owners"
            value={simulationGroups}
            onChange={(event) => setSimulationGroups(event.target.value)}
          />
          <button
            type="button"
            className="primary"
            onClick={() =>
              void api<NonNullable<typeof simulation>>(
                "/api/admin/access-rules/simulate",
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    identity: simulationIdentity || undefined,
                    groups: simulationGroups
                      .split(",")
                      .map((value) => value.trim())
                      .filter(Boolean),
                  }),
                },
              )
                .then(setSimulation)
                .catch((error) => onError(error.message))
            }
          >
            {t("Simuler")}
          </button>
        </div>
        {simulation && (
          <div className="admin-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("Espace")}</th>
                  {permissionKeys.map((key) => (
                    <th key={key}>
                      {localizedPair(locale, permissionLabels[key])}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {simulation.spaces.map((space) => (
                  <tr key={space.id}>
                    <td>{locale === "fr" ? space.nameFr : space.nameEn}</td>
                    {permissionKeys.map((key) => (
                      <td key={key}>{space.permissions[key] ? "✓" : "—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>

      <details>
        <summary>{t("Matrice modifiable et aperçu")}</summary>
        <div className="admin-table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("Groupe")}</th>
                <th>{t("Espace")}</th>
                {permissionKeys.map((key) => (
                  <th key={key}>
                    {localizedPair(locale, permissionLabels[key])}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrixRules.map((rule, index) => (
                <tr key={rule.id}>
                  <td>{rule.group.name}</td>
                  <td>
                    {locale === "fr" ? rule.space.nameFr : rule.space.nameEn}
                  </td>
                  {permissionKeys.map((key) => (
                    <td key={key}>
                      <input
                        type="checkbox"
                        aria-label={`${rule.group.name} ${rule.space.slug} ${key}`}
                        checked={rule[key]}
                        onChange={(event) =>
                          setMatrixRules((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, [key]: event.target.checked }
                                : item,
                            ),
                          )
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="button-row">
          <button
            type="button"
            onClick={() =>
              void api<typeof diff>("/api/admin/access-rules/diff", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  rules: matrixRules.map(serializableRule),
                }),
              })
                .then(setDiff)
                .catch((error) => onError(error.message))
            }
          >
            {t("Prévisualiser les changements")}
          </button>
          <button
            type="button"
            className="primary"
            disabled={diff.length === 0}
            onClick={() =>
              void api("/api/admin/access-rules/bulk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  rules: matrixRules.map(serializableRule),
                }),
              })
                .then(async () => {
                  setDiff([]);
                  onNotice(t("Matrice enregistrée."));
                  await onChanged();
                  await loadGovernance();
                })
                .catch((error) => onError(error.message))
            }
          >
            {t("Enregistrer en lot")}
          </button>
        </div>
        {diff.length > 0 && (
          <p>
            {diff.length} {t("règle(s) modifiée(s)")}
          </p>
        )}
      </details>

      <details>
        <summary>{t("Propriétaires d’espace")}</summary>
        {spaces.map((space) => (
          <label key={space.id} className="owner-row">
            <span>{locale === "fr" ? space.nameFr : space.nameEn}</span>
            <select
              value={space.ownerGroup?.id || ""}
              onChange={(event) =>
                void api(`/api/admin/spaces/${space.id}/owner`, {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    groupId: event.target.value || undefined,
                  }),
                })
                  .then(onChanged)
                  .catch((error) => onError(error.message))
              }
            >
              <option value="">{t("Sans propriétaire")}</option>
              {groups
                .filter((group) => group.active)
                .map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </details>

      <details>
        <summary>{t("Historique signé des droits")}</summary>
        <div className="admin-form inline-form">
          <input
            aria-label={t("Libellé de l’instantané")}
            value={snapshotLabel}
            onChange={(event) => setSnapshotLabel(event.target.value)}
          />
          <button
            type="button"
            disabled={snapshotLabel.trim().length < 2}
            onClick={() =>
              void api("/api/admin/access-snapshots", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ label: snapshotLabel }),
              })
                .then(async () => {
                  setSnapshotLabel("");
                  await loadGovernance();
                })
                .catch((error) => onError(error.message))
            }
          >
            {t("Créer un instantané")}
          </button>
          <select
            value={compareFrom}
            onChange={(event) => setCompareFrom(event.target.value)}
          >
            <option value="">{t("État initial")}</option>
            {snapshots.map((snapshot) => (
              <option value={snapshot.id} key={snapshot.id}>
                {snapshot.label}
              </option>
            ))}
          </select>
          <select
            value={compareTo}
            onChange={(event) => setCompareTo(event.target.value)}
          >
            <option value="">{t("État final")}</option>
            {snapshots.map((snapshot) => (
              <option value={snapshot.id} key={snapshot.id}>
                {snapshot.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!compareFrom || !compareTo}
            onClick={() =>
              void api<NonNullable<typeof comparison>>(
                `/api/admin/access-snapshots/compare?from=${encodeURIComponent(compareFrom)}&to=${encodeURIComponent(compareTo)}`,
              )
                .then(setComparison)
                .catch((error) => onError(error.message))
            }
          >
            {t("Comparer")}
          </button>
        </div>
        {comparison && (
          <p>
            {comparison.changed
              ? t("Les droits ont changé.")
              : t("Aucun changement.")}{" "}
            {comparison.summary.ruleChanges} {t("règle(s) modifiée(s)")},{" "}
            {comparison.summary.ownerChanges} {t("propriétaire(s) modifié(s)")}
          </p>
        )}
        <ul>
          {snapshots.map((snapshot) => (
            <li key={snapshot.id}>
              {snapshot.label} — {new Date(snapshot.createdAt).toLocaleString()}{" "}
              <a href={`/api/admin/access-snapshots/${snapshot.id}/export`}>
                {t("Exporter l’instantané signé")}
              </a>
            </li>
          ))}
        </ul>
      </details>

      <details>
        <summary>
          {t("Anomalies détectées")} ({anomalies.length})
        </summary>
        <ul className="attention-list">
          {anomalies.map((anomaly, index) => (
            <li key={`${anomaly.ruleId}:${anomaly.message}:${index}`}>
              <mark>{anomaly.severity}</mark> {anomaly.group} → {anomaly.space}:{" "}
              {anomaly.message}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function SpacesPanel({
  spaces,
  onChanged,
  onError,
}: {
  spaces: Space[];
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const confirmAction = useContext(ConfirmContext);
  const [form, setForm] = useState({ slug: "", nameFr: "", nameEn: "" });
  const [category, setCategory] = useState({
    spaceId: "",
    parentId: "",
    slug: "",
    nameFr: "",
    nameEn: "",
  });
  const [editedCategoryId, setEditedCategoryId] = useState("");
  const [collapsedBranches, setCollapsedBranches] = useState<Set<string>>(
    () => new Set(),
  );
  const categoryParents = useMemo(
    () =>
      new Map(
        spaces.flatMap((space) =>
          (space.categories || []).map(
            (item) => [item.id, item.parentId] as const,
          ),
        ),
      ),
    [spaces],
  );
  const toggleBranch = (id: string) =>
    setCollapsedBranches((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const [creationMode, setCreationMode] = useState<"space" | "category" | null>(
    null,
  );
  const editorRef = useRef<HTMLDivElement>(null);
  const categoryCount = spaces.reduce(
    (total, space) => total + (space.categories?.length || 0),
    0,
  );
  const documentCount = spaces.reduce(
    (total, space) => total + (space._count?.documents || 0),
    0,
  );
  const resetCategory = () => {
    setEditedCategoryId("");
    setCategory({
      spaceId: "",
      parentId: "",
      slug: "",
      nameFr: "",
      nameEn: "",
    });
    setCreationMode(null);
  };
  return (
    <>
      <div className="content-management-heading">
        <div>
          <h1>{t("Espaces documentaires")}</h1>
          <p className="lead">
            {t("Organisez les documents par espace puis par catégorie.")}
          </p>
        </div>
        <div className="content-management-actions">
          <button
            type="button"
            onClick={() => {
              setCreationMode("space");
              setEditedCategoryId("");
            }}
          >
            <Icon name="add" /> {t("Nouvel espace")}
          </button>
          <button
            type="button"
            className="primary"
            disabled={spaces.length === 0}
            onClick={() => {
              setCreationMode("category");
              setEditedCategoryId("");
              setCategory({
                spaceId: "",
                parentId: "",
                slug: "",
                nameFr: "",
                nameEn: "",
              });
            }}
          >
            <Icon name="add" /> {t("Nouvelle catégorie")}
          </button>
        </div>
      </div>

      <section className="content-summary" aria-label={t("Résumé du contenu")}>
        <div>
          <strong>{spaces.length}</strong>
          <span>{t("espaces")}</span>
        </div>
        <div>
          <strong>{categoryCount}</strong>
          <span>{t("catégories")}</span>
        </div>
        <div>
          <strong>{documentCount}</strong>
          <span>{t("documents")}</span>
        </div>
      </section>

      <div ref={editorRef}>
        {creationMode === "space" && (
          <form
            className="admin-form content-editor"
            onSubmit={async (event) => {
              event.preventDefault();
              await api("/api/admin/spaces", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
              })
                .then(async () => {
                  setForm({ slug: "", nameFr: "", nameEn: "" });
                  setCreationMode(null);
                  await onChanged();
                })
                .catch((error) => onError(error.message));
            }}
          >
            <div className="content-editor-heading">
              <div>
                <Icon name="folder" />
                <h2>{t("Créer un espace")}</h2>
              </div>
              <button
                type="button"
                onClick={() => setCreationMode(null)}
                aria-label={t("Fermer")}
              >
                <Icon name="close" />
              </button>
            </div>
            <label>
              {t("Identifiant technique")}
              <input
                required
                placeholder="ex: finance"
                value={form.slug}
                onChange={(event) =>
                  setForm({ ...form, slug: event.target.value })
                }
              />
            </label>
            <label>
              {t("Nom français")}
              <input
                required
                value={form.nameFr}
                onChange={(event) =>
                  setForm({ ...form, nameFr: event.target.value })
                }
              />
            </label>
            <label>
              {t("Nom anglais")}
              <input
                required
                value={form.nameEn}
                onChange={(event) =>
                  setForm({ ...form, nameEn: event.target.value })
                }
              />
            </label>
            <div className="content-editor-actions">
              <button type="button" onClick={() => setCreationMode(null)}>
                {t("Annuler")}
              </button>
              <button className="primary">{t("Créer")}</button>
            </div>
          </form>
        )}
        {creationMode === "category" && (
          <form
            className="admin-form content-editor category-editor"
            onSubmit={async (event) => {
              event.preventDefault();
              const url = editedCategoryId
                ? `/api/admin/categories/${editedCategoryId}`
                : "/api/admin/categories";
              await api(url, {
                method: editedCategoryId ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...category,
                  parentId: category.parentId || null,
                }),
              })
                .then(async () => {
                  resetCategory();
                  await onChanged();
                })
                .catch((error) => onError(error.message));
            }}
          >
            <div className="content-editor-heading">
              <div>
                <Icon name="folder" />
                <h2>
                  {editedCategoryId
                    ? t("Modifier la catégorie")
                    : t("Créer une catégorie")}
                </h2>
              </div>
              <button
                type="button"
                onClick={resetCategory}
                aria-label={t("Fermer")}
              >
                <Icon name="close" />
              </button>
            </div>
            <label>
              {t("Espace de la catégorie")}
              <select
                required
                value={category.spaceId}
                onChange={(event) =>
                  setCategory({
                    ...category,
                    spaceId: event.target.value,
                    parentId:
                      event.target.value === category.spaceId
                        ? category.parentId
                        : "",
                  })
                }
              >
                <option value="">{t("Espace…")}</option>
                {spaces.map((space) => (
                  <option key={space.id} value={space.id}>
                    {locale === "fr" ? space.nameFr : space.nameEn}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Catégorie parente (facultatif)")}
              <select
                value={category.parentId}
                onChange={(event) => {
                  const parentId = event.target.value;
                  const parent = spaces
                    .flatMap((space) => space.categories || [])
                    .find((item) => item.id === parentId);
                  setCategory({
                    ...category,
                    parentId,
                    spaceId: parent?.spaceId || category.spaceId,
                  });
                }}
              >
                <option value="">{t("Aucune — catégorie racine")}</option>
                {spaces
                  .filter(
                    (space) =>
                      !category.spaceId || space.id === category.spaceId,
                  )
                  .map((space) => {
                    const options = flattenCategories(
                      space.categories || [],
                    ).filter(({ item }) => item.id !== editedCategoryId);
                    if (options.length === 0) return null;
                    return (
                      <optgroup
                        key={space.id}
                        label={locale === "fr" ? space.nameFr : space.nameEn}
                      >
                        {options.map(({ item, depth }) => (
                          <option key={item.id} value={item.id}>
                            {`${"— ".repeat(depth)}${locale === "fr" ? item.nameFr : item.nameEn}`}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
              </select>
            </label>
            <label>
              {t("Identifiant technique")}
              <input
                required
                placeholder="ex: procedures"
                value={category.slug}
                onChange={(event) =>
                  setCategory({ ...category, slug: event.target.value })
                }
              />
            </label>
            <label>
              {t("Nom français de la catégorie")}
              <input
                required
                value={category.nameFr}
                onChange={(event) =>
                  setCategory({ ...category, nameFr: event.target.value })
                }
              />
            </label>
            <label>
              {t("Nom anglais de la catégorie")}
              <input
                required
                value={category.nameEn}
                onChange={(event) =>
                  setCategory({ ...category, nameEn: event.target.value })
                }
              />
            </label>
            <div className="content-editor-actions">
              <button type="button" onClick={resetCategory}>
                {t("Annuler")}
              </button>
              <button className="primary">
                {editedCategoryId ? t("Enregistrer") : t("Créer")}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="space-management-list">
        {spaces.length === 0 && (
          <EmptyState
            fr="Aucun espace documentaire n’est configuré."
            en="No document space is configured."
          />
        )}
        {spaces.map((space) => (
          <article className="space-management-card" key={space.id}>
            <header>
              <span className="space-management-icon">
                <Icon name="folder" />
              </span>
              <div className="space-management-title">
                <h2>
                  <button
                    type="button"
                    className="space-branch-toggle"
                    aria-expanded={!collapsedBranches.has(space.id)}
                    aria-controls={`space-children-${space.id}`}
                    onClick={() => toggleBranch(space.id)}
                  >
                    <span aria-hidden="true">
                      {collapsedBranches.has(space.id) ? "▸" : "▾"}
                    </span>{" "}
                    {locale === "fr" ? space.nameFr : space.nameEn}
                  </button>
                </h2>
                <code>{space.slug}</code>
              </div>
              <div className="space-management-counts">
                <span>
                  <strong>{space._count?.documents || 0}</strong>{" "}
                  {t("documents")}
                </span>
                <span>
                  <strong>{space.categories?.length || 0}</strong>{" "}
                  {t("catégories")}
                </span>
                <span>
                  <strong>{space._count?.accessRules || 0}</strong>{" "}
                  {t("règles")}
                </span>
              </div>
              <div className="space-management-header-actions">
                <button
                  type="button"
                  onClick={() => {
                    setCreationMode("category");
                    setEditedCategoryId("");
                    setCategory({
                      spaceId: space.id,
                      parentId: "",
                      slug: "",
                      nameFr: "",
                      nameEn: "",
                    });
                    requestAnimationFrame(() =>
                      editorRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      }),
                    );
                  }}
                >
                  <Icon name="add" /> {t("Ajouter une catégorie")}
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    if (
                      await confirmAction(
                        t(
                          `Archiver ${space.nameFr} ?`,
                          `Archive ${space.nameEn}?`,
                        ),
                      )
                    )
                      await api(`/api/admin/spaces/${space.id}`, {
                        method: "DELETE",
                      })
                        .then(onChanged)
                        .catch((error) => onError(error.message));
                  }}
                >
                  <Icon name="archive" />
                  <span>{t("Archiver")}</span>
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={
                    Boolean(space._count?.documents) ||
                    Boolean(space.categories?.length) ||
                    Boolean(space._count?.accessRules)
                  }
                  title={
                    space._count?.documents ||
                    space.categories?.length ||
                    space._count?.accessRules
                      ? t(
                          "Retirez d’abord les documents, catégories et règles d’accès.",
                          "Remove documents, categories and access rules first.",
                        )
                      : t(
                          "Supprimer définitivement cet espace vide",
                          "Permanently delete this empty space",
                        )
                  }
                  onClick={async () => {
                    if (
                      !(await confirmAction(
                        t(
                          `Supprimer définitivement l’espace vide ${space.nameFr} ? Cette action est irréversible.`,
                          `Permanently delete the empty space ${space.nameEn}? This action cannot be undone.`,
                        ),
                      ))
                    )
                      return;
                    await api(`/api/admin/spaces/${space.id}/permanent`, {
                      method: "DELETE",
                    })
                      .then(onChanged)
                      .catch((error) => onError(error.message));
                  }}
                >
                  <Icon name="delete" />
                  <span>{t("Supprimer")}</span>
                </button>
              </div>
            </header>
            <div
              className="space-category-list"
              id={`space-children-${space.id}`}
              hidden={collapsedBranches.has(space.id)}
            >
              {!space.categories?.length && (
                <EmptyState
                  compact
                  fr="Aucune catégorie dans cet espace."
                  en="No category in this space."
                />
              )}
              {flattenCategories(space.categories || [])
                .filter(({ item }) => {
                  const visited = new Set<string>();
                  let parent = item.parentId;
                  while (parent && !visited.has(parent)) {
                    if (collapsedBranches.has(parent)) return false;
                    visited.add(parent);
                    parent = categoryParents.get(parent);
                  }
                  return true;
                })
                .map(({ item, depth }) => (
                  <div
                    className={`space-category-row category-depth-${Math.min(depth, 4)}`}
                    key={item.id}
                  >
                    {(space.categories || []).some(
                      (category) => category.parentId === item.id,
                    ) ? (
                      <button
                        type="button"
                        className="space-category-icon space-branch-toggle"
                        aria-label={`${t("Catégorie", "Category")} : ${locale === "fr" ? item.nameFr : item.nameEn}`}
                        aria-expanded={!collapsedBranches.has(item.id)}
                        onClick={() => toggleBranch(item.id)}
                      >
                        {collapsedBranches.has(item.id) ? "▸" : "▾"}
                      </button>
                    ) : (
                      <span className="space-category-icon">
                        <Icon name="folder" />
                      </span>
                    )}
                    <span className="space-category-name">
                      <strong>
                        {locale === "fr" ? item.nameFr : item.nameEn}
                      </strong>
                      <small>
                        {locale === "fr" ? item.nameEn : item.nameFr}
                      </small>
                    </span>
                    <code>{item.slug}</code>
                    <span className="button-row">
                      <button
                        type="button"
                        onClick={() => {
                          setEditedCategoryId("");
                          setCategory({
                            spaceId: space.id,
                            parentId: item.id,
                            slug: "",
                            nameFr: "",
                            nameEn: "",
                          });
                          setCreationMode("category");
                          requestAnimationFrame(() =>
                            editorRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "center",
                            }),
                          );
                        }}
                      >
                        {t("Ajouter une sous-catégorie")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditedCategoryId(item.id);
                          setCategory({
                            spaceId: item.spaceId,
                            parentId: item.parentId || "",
                            slug: item.slug,
                            nameFr: item.nameFr,
                            nameEn: item.nameEn,
                          });
                          setCreationMode("category");
                          requestAnimationFrame(() =>
                            editorRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "center",
                            }),
                          );
                        }}
                      >
                        {t("Modifier")}
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={async () => {
                          if (
                            !(await confirmAction(
                              t(
                                `Supprimer la catégorie ${item.nameFr} ? Les documents associés seront conservés sans catégorie.`,
                                `Delete category ${item.nameEn}? Associated documents will be kept without a category.`,
                              ),
                            ))
                          )
                            return;
                          await api(`/api/admin/categories/${item.id}`, {
                            method: "DELETE",
                          })
                            .then(async () => {
                              if (editedCategoryId === item.id) resetCategory();
                              await onChanged();
                            })
                            .catch((error) => onError(error.message));
                        }}
                      >
                        {t("Supprimer")}
                      </button>
                    </span>
                  </div>
                ))}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function SsoPanel({
  identity,
}: {
  identity: { authentication: Authentication } | null;
}) {
  const { t } = useAdminI18n();
  const [config, setConfig] = useState<{
    ssoLoginUrl: string | null;
    ssoPilotUrl: string | null;
    directoryLoginEnabled: boolean;
  } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [testing, setTesting] = useState<"entra" | "proxy" | null>(null);
  const [testResults, setTestResults] = useState<
    Partial<Record<"entra" | "proxy", boolean>>
  >({});
  const [tenantId, setTenantId] = useState("");
  const validTenantId =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      tenantId,
    );

  useEffect(() => {
    fetch("/api/auth/config", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("SSO configuration unavailable");
        return response.json();
      })
      .then(setConfig)
      .catch(() => setLoadFailed(true));
  }, []);

  const runTest = async (target: "entra" | "proxy") => {
    setTesting(target);
    try {
      const result = await api<{ ok: boolean }>(
        `/api/auth/sso/test?target=${target}&tenant=${tenantId}`,
      );
      setTestResults((current) => ({ ...current, [target]: result.ok }));
    } catch {
      setTestResults((current) => ({ ...current, [target]: false }));
    } finally {
      setTesting(null);
    }
  };

  const mode = config?.ssoLoginUrl
    ? t("Connexion automatique")
    : config?.ssoPilotUrl
      ? t("Pilote")
      : t("Désactivé");

  return (
    <>
      <h1>{t("Connexion SSO")}</h1>
      <section className="admin-card sso-diagnostic">
        <h2>{t("État de la connexion")}</h2>
        {loadFailed ? (
          <p role="alert">{t("État indisponible")}</p>
        ) : !config ? (
          <p>{t("Chargement…")}</p>
        ) : (
          <dl>
            <dt>{t("Mode Entra")}</dt>
            <dd>{mode}</dd>
            <dt>{t("Connexion AD directe")}</dt>
            <dd>
              {config.directoryLoginEnabled ? t("Activée") : t("Désactivée")}
            </dd>
            <dt>{t("Identité de cette session")}</dt>
            <dd>{identity?.authentication.source || "—"}</dd>
            <dt>{t("Groupes associés")}</dt>
            <dd>{identity?.authentication.diagnostics.groupCount ?? "—"}</dd>
            <dt>{t("Espaces associés")}</dt>
            <dd>
              {identity?.authentication.diagnostics.mappedSpaceCount ?? "—"}
            </dd>
          </dl>
        )}
      </section>
      <section className="admin-card sso-diagnostic">
        <h2>{t("Configuration Entra ID")}</h2>
        <dl>
          <dt>Tenant ID</dt>
          <dd>
            <input
              aria-label="Tenant ID"
              value={tenantId}
              onChange={(event) => setTenantId(event.target.value.trim())}
              placeholder="00000000-0000-0000-0000-000000000000"
            />
          </dd>
          <dt>{t("URL de retour")}</dt>
          <dd>
            <code>/oauth2/callback</code>
          </dd>
          <dt>{t("Application Entra")}</dt>
          <dd>ISMS Portal SSO</dd>
          <dt>{t("Affectations")}</dt>
          <dd>{t("À gérer dans Entra ID")}</dd>
          <dt>{t("Identifiants et secret")}</dt>
          <dd>{t("À configurer sur le serveur ISMS")}</dd>
          <dt>{t("Permissions demandées")}</dt>
          <dd>
            <code>openid profile email offline_access</code> ·{" "}
            {t("Aucun accès aux données Microsoft Graph")}
          </dd>
          <dt>{t("Authentification du client")}</dt>
          <dd>
            {t(
              "Secret client actuellement. Certificat non pris en charge par le proxy SSO actuel.",
            )}
          </dd>
        </dl>
        <div className="administrator-row-actions">
          <button
            type="button"
            disabled={testing !== null || !validTenantId}
            onClick={() => void runTest("entra")}
          >
            {testing === "entra" ? t("Test en cours…") : t("Tester Entra ID")}
          </button>
          <button
            type="button"
            disabled={testing !== null}
            onClick={() => void runTest("proxy")}
          >
            {testing === "proxy"
              ? t("Test en cours…")
              : t("Tester le proxy SSO")}
          </button>
        </div>
        {(Object.keys(testResults) as Array<"entra" | "proxy">).map(
          (target) => (
            <p key={target} role="status">
              {target === "entra" ? "Entra ID" : t("Proxy SSO")}:{" "}
              {testResults[target] ? t("Joignable") : t("Indisponible")}
            </p>
          ),
        )}
        <p>
          {t(
            "L'activation nécessite une affectation pilote, un secret client installé sur le serveur et un déploiement contrôlé. Aucun secret n'est saisi ou affiché ici.",
          )}
        </p>
      </section>
    </>
  );
}

function DirectoryPanel({
  connections,
  certificates,
  onChanged,
  onError,
  onNotice,
}: {
  connections: DirectoryConnection[];
  certificates: Certificate[];
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const confirmAction = useContext(ConfirmContext);
  const [editing, setEditing] = useState<DirectoryConnection | null>(null);
  const [synchronizingId, setSynchronizingId] = useState<string | null>(null);
  const [disablingId, setDisablingId] = useState<string | null>(null);
  const [selectedProtocol, setSelectedProtocol] = useState<"LDAP" | "LDAPS">(
    "LDAPS",
  );
  useEffect(() => {
    setSelectedProtocol(editing?.protocol || "LDAPS");
  }, [editing]);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const values = Object.fromEntries(new FormData(formElement));
    const body = {
      name: values.name,
      domain: values.domain,
      primaryHost: values.primaryHost,
      secondaryHost: values.secondaryHost || undefined,
      port: Number(values.port),
      protocol: values.protocol,
      baseDn: values.baseDn,
      userBaseDn: values.userBaseDn || undefined,
      groupBaseDn: values.groupBaseDn || undefined,
      bindDn: values.bindDn,
      bindSecret: values.bindSecret,
      userFilter: values.userFilter,
      groupFilter: values.groupFilter,
      loginAttribute: values.loginAttribute,
      usernameAttribute: values.usernameAttribute,
      groupAttribute: values.groupAttribute,
      emailAttribute: values.emailAttribute,
      nestedGroups: values.nestedGroups === "on",
      syncIntervalMinutes: Number(values.syncIntervalMinutes),
      timeoutMs: Number(values.timeoutMs),
      retries: Number(values.retries),
      enabled: values.enabled === "on",
      caCertificateId: values.caCertificateId || null,
    };
    await api(
      editing
        ? `/api/admin/directory-connections/${editing.id}`
        : "/api/admin/directory-connections",
      {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    )
      .then(async () => {
        formElement.reset();
        setEditing(null);
        onNotice(
          editing ? t("Connecteur modifié.") : t("Connecteur enregistré."),
        );
        await onChanged();
      })
      .catch((error) => onError(error.message));
  };
  return (
    <>
      <h1>{t("Synchronisation LDAP/LDAPS")}</h1>
      <form
        key={editing?.id || "new"}
        className="admin-form directory-form"
        onSubmit={submit}
      >
        <h2>
          {editing ? t("Modifier le connecteur") : t("Nouveau connecteur")}
        </h2>
        <label>
          {t("Nom")}
          <input
            name="name"
            required
            defaultValue={editing?.name || "Active Directory"}
          />
        </label>
        <label>
          {t("Domaine")}
          <input
            name="domain"
            required
            defaultValue={editing?.domain}
            placeholder="corp.example.local"
          />
        </label>
        <label>
          {t("Contrôleur primaire")}
          <input
            name="primaryHost"
            required
            defaultValue={editing?.primaryHost}
            placeholder={
              selectedProtocol === "LDAP" ? "10.1.1.4" : "dc04.example.com"
            }
          />
          <small className="field-hint">
            {selectedProtocol === "LDAP"
              ? t("LDAP : adresse IP ou nom d’hôte.")
              : t(
                  "LDAPS : nom d’hôte complet obligatoire, identique au certificat.",
                )}
          </small>
        </label>
        <label>
          {t("Contrôleur secondaire")}
          <input
            name="secondaryHost"
            defaultValue={editing?.secondaryHost}
            placeholder={
              selectedProtocol === "LDAP" ? "10.1.1.5" : "dc05.example.com"
            }
          />
        </label>
        <label>
          {t("Protocole")}
          <select
            name="protocol"
            value={selectedProtocol}
            onChange={(event) =>
              setSelectedProtocol(event.target.value as "LDAP" | "LDAPS")
            }
          >
            <option>LDAPS</option>
            <option>LDAP</option>
          </select>
        </label>
        <label>
          Port
          <input
            name="port"
            type="number"
            defaultValue={editing?.port || 636}
          />
        </label>
        <label>
          Base DN
          <input
            name="baseDn"
            required
            defaultValue={editing?.baseDn}
            placeholder="DC=corp,DC=example,DC=local"
          />
        </label>
        <label>
          User Base DN
          <input name="userBaseDn" defaultValue={editing?.userBaseDn} />
        </label>
        <label>
          Group Base DN
          <input name="groupBaseDn" defaultValue={editing?.groupBaseDn} />
        </label>
        <label>
          Bind DN
          <input name="bindDn" required defaultValue={editing?.bindDn} />
        </label>
        <label>
          {t("Secret du compte de service")}
          <input
            name="bindSecret"
            type="password"
            required={!editing}
            minLength={12}
            autoComplete="new-password"
            placeholder={
              editing
                ? t(
                    "Laisser vide pour conserver le secret",
                    "Leave blank to keep the current secret",
                  )
                : undefined
            }
          />
        </label>
        <label>
          {t("Filtre utilisateurs")}
          <input
            name="userFilter"
            defaultValue={editing?.userFilter || "(objectClass=user)"}
          />
        </label>
        <label>
          {t("Filtre groupes")}
          <input
            name="groupFilter"
            defaultValue={editing?.groupFilter || "(objectClass=group)"}
          />
        </label>
        <label>
          {t("Attribut du login court")}
          <input
            name="loginAttribute"
            defaultValue={editing?.loginAttribute || "sAMAccountName"}
          />
        </label>
        <label>
          {t("Attribut utilisateur")}
          <input
            name="usernameAttribute"
            defaultValue={editing?.usernameAttribute || "mail"}
          />
        </label>
        <label>
          {t("Attribut groupe")}
          <input
            name="groupAttribute"
            defaultValue={editing?.groupAttribute || "cn"}
          />
        </label>
        <label>
          {t("Attribut email")}
          <input
            name="emailAttribute"
            defaultValue={editing?.emailAttribute || "mail"}
          />
        </label>
        <label>
          {t("Certificat CA")}
          <select
            name="caCertificateId"
            defaultValue={editing?.caCertificateId || ""}
          >
            <option value="">{t("Aucun (LDAP uniquement)")}</option>
            {certificates.map((certificate) => (
              <option value={certificate.id} key={certificate.id}>
                {certificate.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Intervalle (minutes)")}
          <input
            name="syncIntervalMinutes"
            type="number"
            defaultValue={editing?.syncIntervalMinutes || 60}
          />
        </label>
        <label>
          Timeout (ms)
          <input
            name="timeoutMs"
            type="number"
            defaultValue={editing?.timeoutMs || 5000}
          />
        </label>
        <label>
          {t("Tentatives")}
          <input
            name="retries"
            type="number"
            defaultValue={editing?.retries ?? 2}
          />
        </label>
        <label className="check">
          <input
            name="nestedGroups"
            type="checkbox"
            defaultChecked={editing?.nestedGroups ?? true}
          />{" "}
          {t("Groupes imbriqués")}
        </label>
        <label className="check">
          <input
            name="enabled"
            type="checkbox"
            defaultChecked={editing?.enabled ?? false}
          />{" "}
          {t("Activer après validation")}
        </label>
        <button className="primary">
          {editing ? t("Enregistrer les modifications") : t("Enregistrer")}
        </button>
        {editing && (
          <button type="button" onClick={() => setEditing(null)}>
            {t("Annuler")}
          </button>
        )}
      </form>
      <div className="admin-card directory-purge-card">
        <div>
          <h2>{t("Changer d’Active Directory")}</h2>
          <p>
            {t(
              "Supprime tous les groupes synchronisés et leurs règles d’accès avant de configurer un autre annuaire. Les groupes ajoutés localement sont conservés.",
            )}
          </p>
        </div>
        <button
          type="button"
          className="danger"
          onClick={async () => {
            if (
              !(await confirmAction(
                t(
                  "Purger tous les groupes synchronisés et leurs règles d’accès ? Cette action ne modifie pas Active Directory.",
                ),
              ))
            )
              return;
            await api<{ groups: number; rules: number }>(
              "/api/admin/directory-connections/purge",
              { method: "POST" },
            )
              .then(async (result) => {
                onNotice(
                  t(
                    `Purge terminée : ${result.groups} groupe(s) et ${result.rules} règle(s) supprimé(s).`,
                    `Purge complete: ${result.groups} group(s) and ${result.rules} rule(s) deleted.`,
                  ),
                );
                await onChanged();
              })
              .catch((error) => onError(error.message));
          }}
        >
          <Icon name="delete" />
          {t("Purger les données AD")}
        </button>
      </div>
      <div className="card-grid">
        {connections.length === 0 && (
          <EmptyState
            fr="Aucun connecteur LDAP/LDAPS n’est configuré. Utilisez le formulaire ci-dessus pour en créer un."
            en="No LDAP/LDAPS connector is configured. Use the form above to create one."
          />
        )}
        {connections.map((connection) => {
          const latestSync = connection.syncJobs?.[0];
          return (
            <article className="admin-card" key={connection.id}>
              <h2>{connection.name}</h2>
              <p>
                {connection.protocol}://{connection.primaryHost}:
                {connection.port}
              </p>
              <p>
                {t("Test")}:{" "}
                {connection.lastTestStatus
                  ? localizedStatus(locale, connection.lastTestStatus)
                  : t("Jamais")}{" "}
                · {connection.enabled ? t("Actif") : t("Inactif")}
              </p>
              <div
                className={`directory-sync-status ${latestSync?.status === "ERROR" ? "error" : ""}`}
                aria-live="polite"
              >
                <strong>{t("Dernière synchronisation")} :</strong>{" "}
                {latestSync ? (
                  <>
                    {localizedStatus(locale, latestSync.status)} ·{" "}
                    {new Date(
                      latestSync.finishedAt || latestSync.startedAt,
                    ).toLocaleString(locale)}
                    {latestSync.status === "SUCCESS" &&
                      latestSync.details?.groups !== undefined && (
                        <small>
                          {t(
                            `${latestSync.details.groups} groupe(s) sélectionné(s) actualisé(s).`,
                            `${latestSync.details.groups} selected group(s) refreshed.`,
                          )}
                        </small>
                      )}
                    {latestSync.details?.error && (
                      <small>{latestSync.details.error}</small>
                    )}
                  </>
                ) : (
                  t("Jamais")
                )}
              </div>
              <div className="button-row">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(connection);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  {t("Modifier")}
                </button>
                <button
                  onClick={() =>
                    api<{ status: string }>(
                      `/api/admin/directory-connections/${connection.id}/test`,
                      { method: "POST" },
                    )
                      .then(async (result) => {
                        onNotice(`${t("Test")} ${result.status}`);
                        await onChanged();
                      })
                      .catch((error) => onError(error.message))
                  }
                >
                  {t("Tester")}
                </button>
                <button
                  disabled={synchronizingId !== null}
                  onClick={async () => {
                    setSynchronizingId(connection.id);
                    try {
                      const result = await api<{
                        status: string;
                        groups?: number;
                        selectedGroups?: number;
                        error?: string;
                      }>(
                        `/api/admin/directory-connections/${connection.id}/synchronize`,
                        { method: "POST" },
                      );
                      if (result.status !== "SUCCESS") {
                        onError(
                          result.error ||
                            t(
                              "La synchronisation de l’annuaire a échoué.",
                              "Directory synchronization failed.",
                            ),
                        );
                      } else {
                        onNotice(
                          t(
                            `Synchronisation réussie : ${result.groups || 0} groupe(s) sélectionné(s) actualisé(s).`,
                            `Synchronization successful: ${result.groups || 0} selected group(s) refreshed.`,
                          ),
                        );
                      }
                      await onChanged();
                    } catch (error) {
                      onError((error as Error).message);
                    } finally {
                      setSynchronizingId(null);
                    }
                  }}
                >
                  {synchronizingId === connection.id
                    ? t("Synchronisation en cours…")
                    : t("Synchroniser")}
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={!connection.enabled || disablingId !== null}
                  onClick={async () => {
                    setDisablingId(connection.id);
                    try {
                      await api(
                        `/api/admin/directory-connections/${connection.id}`,
                        { method: "DELETE" },
                      );
                      onNotice(
                        t(
                          `Le connecteur ${connection.name} est désactivé. Les synchronisations automatiques et les connexions LDAP sont arrêtées.`,
                          `Connector ${connection.name} is disabled. Automatic synchronization and LDAP sign-in are stopped.`,
                        ),
                      );
                      await onChanged();
                    } catch (error) {
                      onError((error as Error).message);
                    } finally {
                      setDisablingId(null);
                    }
                  }}
                >
                  {t("Désactiver")}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function CertificatesPanel({
  certificates,
  onChanged,
  onError,
  onNotice,
}: {
  certificates: Certificate[];
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const confirmAction = useContext(ConfirmContext);
  const [contentBase64, setContentBase64] = useState("");
  const [name, setName] = useState("");
  const readCertificate = async (file?: File) => {
    if (!file) {
      setContentBase64("");
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length > 48 * 1024) {
      throw new Error(t("Le certificat dépasse la taille maximale de 48 Kio."));
    }
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    setContentBase64(window.btoa(binary));
  };
  return (
    <>
      <h1>{t("Certificats CA")}</h1>
      <p className="lead">
        {t(
          "Un ou deux certificats publics maximum, stockés dans PostgreSQL et séparés des documents.",
          "A maximum of one or two public certificates, stored in PostgreSQL and kept separate from documents.",
        )}
      </p>
      <form
        className="admin-form inline-form"
        onSubmit={async (event) => {
          event.preventDefault();
          await api("/api/admin/certificates", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, contentBase64 }),
          })
            .then(async () => {
              setName("");
              setContentBase64("");
              onNotice(t("Certificat importé."));
              await onChanged();
            })
            .catch((error) => onError(error.message));
        }}
      >
        <input
          required
          placeholder={t("Nom convivial")}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <input
          type="file"
          required
          accept=".pem,.crt,.cer,.p7b,.p7c,application/x-x509-ca-cert,application/pkix-cert,application/pkcs7-mime"
          onChange={(event) => {
            const inputElement = event.currentTarget;
            void readCertificate(inputElement.files?.[0]).catch((error) => {
              setContentBase64("");
              inputElement.value = "";
              onError((error as Error).message);
            });
          }}
        />
        <small className="field-hint">
          {t(
            "Formats acceptés : certificat ou chaîne ADCS X.509 PEM, DER ou PKCS#7 (.pem, .crt, .cer, .p7b, .p7c), sans clé privée.",
          )}
        </small>
        <button className="primary" disabled={certificates.length >= 2}>
          {t("Importer")}
        </button>
      </form>
      <div className="card-grid">
        {certificates.length === 0 && (
          <EmptyState
            fr="Aucun certificat CA public n’est importé."
            en="No public CA certificate has been imported."
          />
        )}
        {certificates.map((certificate) => (
          <article className="admin-card" key={certificate.id}>
            <h2>{certificate.name}</h2>
            <p>
              <mark>{localizedStatus(locale, certificate.status)}</mark>{" "}
              {certificate.inUse ? t("· utilisé") : ""}
            </p>
            <small>
              {t("Sujet")}: {certificate.subject}
            </small>
            <small>
              {t("Émetteur")}: {certificate.issuer}
            </small>
            <small>
              {t("Expire")}:{" "}
              {new Date(certificate.validTo).toLocaleDateString(locale)}
            </small>
            <small>SHA-256 : {certificate.fingerprintSha256}</small>
            <div className="button-row">
              <button
                onClick={() =>
                  api<{ status: string }>(
                    `/api/admin/certificates/${certificate.id}/test`,
                    { method: "POST" },
                  )
                    .then((result) => onNotice(`Certificat ${result.status}`))
                    .catch((error) => onError(error.message))
                }
              >
                {t("Tester")}
              </button>
              <a href={`/api/admin/certificates/${certificate.id}/public`}>
                {t("Télécharger")}
              </a>
              <button
                className="danger"
                onClick={async () => {
                  const warning = certificate.inUse
                    ? t(
                        "Les connecteurs actifs associés seront désactivés. Continuer ?",
                        "Associated active connectors will be disabled. Continue?",
                      )
                    : t(
                        "Supprimer ce certificat ?",
                        "Delete this certificate?",
                      );
                  if (await confirmAction(warning))
                    await api(`/api/admin/certificates/${certificate.id}`, {
                      method: "DELETE",
                    })
                      .then(onChanged)
                      .catch((error) => onError(error.message));
                }}
              >
                {t("Supprimer")}
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function DocumentTrashPanel({
  onChanged,
  onError,
}: {
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const confirmAction = useContext(ConfirmContext);
  const [trash, setTrash] = useState<
    Array<{
      id: string;
      slug: string;
      deletedAt: string;
      translations: Array<{ title: string }>;
    }>
  >([]);
  const loadTrash = useCallback(
    () =>
      api<typeof trash>("/api/admin/documents/trash")
        .then(setTrash)
        .catch((error) => onError(error.message)),
    [onError],
  );
  useEffect(() => {
    void loadTrash();
  }, [loadTrash]);
  return (
    <>
      <h1>{t("Corbeille documentaire")}</h1>
      <section className="admin-card">
        <p>
          {t(
            "Les documents supprimés peuvent être restaurés ou supprimés définitivement.",
          )}
        </p>
        {!trash.length && (
          <p className="admin-empty compact">{t("Aucun document supprimé.")}</p>
        )}
        <div className="admin-account-list">
          {trash.map((document) => (
            <div key={document.id}>
              <span>
                <strong>
                  {document.translations[0]?.title || document.slug}
                </strong>
                <small>
                  {new Date(document.deletedAt).toLocaleString(locale)}
                </small>
              </span>
              <button
                type="button"
                onClick={() =>
                  void api(
                    `/api/admin/documents/${document.id}/trash/restore`,
                    { method: "POST" },
                  )
                    .then(async () => {
                      await loadTrash();
                      await onChanged();
                    })
                    .catch((error) => onError(error.message))
                }
              >
                {t("Restaurer")}
              </button>
              <button
                className="danger"
                type="button"
                onClick={() =>
                  void confirmAction(
                    t("Supprimer définitivement ce document et ses fichiers ?"),
                  )
                    .then(async (confirmed) => {
                      if (!confirmed) return;
                      await api(`/api/admin/documents/${document.id}`, {
                        method: "DELETE",
                      });
                      await loadTrash();
                      await onChanged();
                    })
                    .catch((error) => onError(error.message))
                }
              >
                {t("Supprimer définitivement")}
              </button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function IncidentReportsPanel({
  reports,
  groups,
  search,
  onChanged,
  onError,
  onNotice,
}: {
  reports: AnnualIncidentReport[];
  groups: Group[];
  search: string;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const confirmAction = useContext(ConfirmContext);
  const emptyDraft = (): AnnualIncidentReportDraft => ({
    year: new Date().getFullYear(),
    totalIncidents: 0,
    criticalIncidents: 0,
    resolvedIncidents: 0,
    summary: "",
    lessonsLearned: "",
    status: "DRAFT",
    audienceGroupIds: [],
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const filtered = reports.filter((report) =>
    `${report.year} ${report.summary} ${report.lessonsLearned || ""}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const totals = filtered.reduce(
    (result, report) => ({
      incidents: result.incidents + report.totalIncidents,
      critical: result.critical + report.criticalIncidents,
      resolved: result.resolved + report.resolvedIncidents,
    }),
    { incidents: 0, critical: 0, resolved: 0 },
  );
  const overallResolutionRate = totals.incidents
    ? Math.round((totals.resolved / totals.incidents) * 100)
    : 0;
  const reset = () => {
    setEditingId(null);
    setDraft(emptyDraft());
  };
  const edit = (report: AnnualIncidentReport) => {
    setEditingId(report.id);
    setDraft({
      year: report.year,
      totalIncidents: report.totalIncidents,
      criticalIncidents: report.criticalIncidents,
      resolvedIncidents: report.resolvedIncidents,
      summary: report.summary,
      lessonsLearned: report.lessonsLearned || "",
      status: report.status,
      audienceGroupIds: report.audience.map(({ group }) => group.id),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const save = async () => {
    setSaving(true);
    try {
      await api(
        editingId
          ? `/api/admin/incident-reports/${editingId}`
          : "/api/admin/incident-reports",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        },
      );
      onNotice(
        editingId ? t("Rapport annuel mis à jour.") : t("Rapport annuel créé."),
      );
      reset();
      await onChanged();
    } catch (error) {
      onError((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="incident-reports-panel">
      <h1>{t("Rapports d’incidents annuels")}</h1>
      <p className="lead">
        {t(
          "Consolidez les incidents, leur résolution et les enseignements de chaque année.",
        )}
      </p>
      <form
        className="admin-form incident-report-form"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <h2>
          {editingId ? t("Modifier le rapport") : t("Nouveau rapport annuel")}
        </h2>
        <div className="incident-metrics-form">
          <label>
            {t("Année")}
            <input
              type="number"
              min="2000"
              max="2100"
              value={draft.year}
              onChange={(event) =>
                setDraft({ ...draft, year: Number(event.target.value) })
              }
              required
            />
          </label>
          {[
            ["totalIncidents", t("Incidents totaux")],
            ["criticalIncidents", t("Incidents critiques")],
            ["resolvedIncidents", t("Incidents résolus")],
          ].map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min="0"
                max="1000000"
                value={draft[key as keyof typeof draft] as number}
                onChange={(event) =>
                  setDraft({ ...draft, [key]: Number(event.target.value) })
                }
                required
              />
            </label>
          ))}
          <label>
            {t("Statut")}
            <select
              value={draft.status}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  status: event.target.value as "DRAFT" | "PUBLISHED",
                })
              }
            >
              <option value="DRAFT">{t("Brouillon")}</option>
              <option value="PUBLISHED">{t("Publié")}</option>
            </select>
          </label>
        </div>
        <label>
          {t("Synthèse annuelle")}
          <textarea
            minLength={3}
            maxLength={10000}
            value={draft.summary}
            onChange={(event) =>
              setDraft({ ...draft, summary: event.target.value })
            }
            required
          />
        </label>
        <label>
          {t("Enseignements et actions d’amélioration")}
          <textarea
            maxLength={10000}
            value={draft.lessonsLearned || ""}
            onChange={(event) =>
              setDraft({ ...draft, lessonsLearned: event.target.value })
            }
          />
        </label>
        <fieldset>
          <legend>{t("Groupes autorisés à consulter le rapport")}</legend>
          <p className="field-help">
            {t(
              "Sans groupe sélectionné, le rapport est visible par tous les utilisateurs authentifiés.",
            )}
          </p>
          <div className="permissions-grid">
            {groups
              .filter((group) => group.active)
              .map((group) => (
                <label key={group.id}>
                  <input
                    type="checkbox"
                    checked={draft.audienceGroupIds.includes(group.id)}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        audienceGroupIds: event.target.checked
                          ? [...draft.audienceGroupIds, group.id]
                          : draft.audienceGroupIds.filter(
                              (groupId) => groupId !== group.id,
                            ),
                      })
                    }
                  />
                  {group.name}
                </label>
              ))}
          </div>
        </fieldset>
        <div className="button-row">
          <button className="primary" disabled={saving}>
            {saving ? t("Enregistrement…") : t("Enregistrer le rapport")}
          </button>
          {editingId && (
            <button type="button" onClick={reset}>
              {t("Annuler")}
            </button>
          )}
        </div>
      </form>
      <section
        className="incident-register-summary"
        aria-label={t("Synthèse du registre annuel")}
      >
        <div>
          <strong>{filtered.length}</strong>
          <span>{t("Années suivies")}</span>
        </div>
        <div>
          <strong>{totals.incidents}</strong>
          <span>{t("Incidents cumulés")}</span>
        </div>
        <div>
          <strong>{totals.critical}</strong>
          <span>{t("Incidents critiques")}</span>
        </div>
        <div>
          <strong>{overallResolutionRate}%</strong>
          <span>{t("Résolution globale")}</span>
        </div>
      </section>
      <div className="annual-report-list-heading" aria-hidden="true">
        <span>{t("Année")}</span>
        <span>{t("Statut")}</span>
        <span>{t("Total")}</span>
        <span>{t("Critiques")}</span>
        <span>{t("Résolus")}</span>
        <span>{t("Résolution")}</span>
        <span>{t("Actions")}</span>
      </div>
      <div className="incident-report-list">
        {filtered.map((report) => {
          const resolutionRate = report.totalIncidents
            ? Math.round(
                (report.resolvedIncidents / report.totalIncidents) * 100,
              )
            : 0;
          return (
            <article className="incident-report-card" key={report.id}>
              <div className="annual-report-row">
                <h2>{report.year}</h2>
                <mark>{localizedStatus(locale, report.status)}</mark>
                <strong data-label={t("Total")}>{report.totalIncidents}</strong>
                <strong data-label={t("Critiques")}>
                  {report.criticalIncidents}
                </strong>
                <strong data-label={t("Résolus")}>
                  {report.resolvedIncidents}
                </strong>
                <strong data-label={t("Résolution")}>{resolutionRate}%</strong>
                <div className="annual-report-actions">
                  <button
                    className="incident-action edit"
                    onClick={() => edit(report)}
                  >
                    <Icon name="settings" /> {t("Modifier")}
                  </button>
                  <button
                    className="incident-action delete"
                    onClick={async () => {
                      if (
                        !(await confirmAction(
                          t("Supprimer ce rapport annuel ?"),
                        ))
                      )
                        return;
                      await api(`/api/admin/incident-reports/${report.id}`, {
                        method: "DELETE",
                      })
                        .then(async () => {
                          if (editingId === report.id) reset();
                          onNotice(t("Rapport annuel supprimé."));
                          await onChanged();
                        })
                        .catch((error) => onError(error.message));
                    }}
                  >
                    <Icon name="delete" /> {t("Supprimer")}
                  </button>
                </div>
              </div>
              <details className="annual-report-details">
                <summary>
                  {t("Afficher la synthèse et les enseignements")}
                </summary>
                <div>
                  <section>
                    <h3>{t("Synthèse annuelle")}</h3>
                    <p>{report.summary}</p>
                  </section>
                  {report.lessonsLearned && (
                    <section>
                      <h3>{t("Enseignements")}</h3>
                      <p>{report.lessonsLearned}</p>
                    </section>
                  )}
                  <section>
                    <h3>{t("Accès au rapport")}</h3>
                    <p>
                      {report.audience.length
                        ? report.audience
                            .map(({ group }) => group.name)
                            .join(", ")
                        : t("Tous les utilisateurs authentifiés")}
                    </p>
                  </section>
                  <small>
                    {t("Dernière mise à jour")} :{" "}
                    {new Date(report.updatedAt).toLocaleString(locale)}
                  </small>
                </div>
              </details>
            </article>
          );
        })}
        {!filtered.length && (
          <p className="admin-empty">{t("Aucun rapport annuel.")}</p>
        )}
      </div>
    </div>
  );
}

type OperationsWorkItems = {
  accessRequests: Array<{
    id: string;
    identity: string;
    justification: string;
    status: string;
    createdAt?: string;
  }>;
  reports: Array<{
    id: string;
    identity: string;
    reason: string;
    message?: string | null;
    status: string;
    resolutionComment?: string | null;
    resolvedBy?: string | null;
    resolvedAt?: string | null;
    createdAt?: string;
    document?: { translations?: Array<{ locale: string; title: string }> };
  }>;
  securityReports: Array<{
    id: string;
    identity: string;
    reference: string;
    category: string;
    urgency: string;
    description: string;
    status: string;
    createdAt: string;
    attachmentOriginalName?: string | null;
  }>;
  reviews: Array<{
    id: string;
    owner: string;
    reviewer: string;
    approver: string;
    dueAt: string;
    document?: {
      slug: string;
      translations?: Array<{ locale: string; title: string }>;
    };
  }>;
  approvals: Array<{
    id: string;
    operation: string;
    requestedBy: string;
    reason: string;
    createdAt: string;
  }>;
};

function RequestsPanel({
  onError,
  onNotice,
}: {
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const confirmAction = useContext(ConfirmContext);
  const [items, setItems] = useState<OperationsWorkItems>({
    accessRequests: [],
    reports: [],
    securityReports: [],
    reviews: [],
    approvals: [],
  });
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState("");
  const [resolutionComments, setResolutionComments] = useState<
    Record<string, string>
  >({});
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/operations/work-items", {
        cache: "no-store",
      });
      if (!response.ok)
        throw new Error(
          translate(
            locale,
            "Impossible de charger les demandes.",
            "Unable to load requests.",
          ),
        );
      setItems(await response.json());
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : translate(locale, "Erreur inattendue.", "Unexpected error."),
      );
    } finally {
      setLoading(false);
    }
  }, [locale, onError]);
  useEffect(() => {
    void load();
  }, [load]);
  const pendingRequests = items.accessRequests.filter(
    (item) => item.status === "PENDING",
  );
  const openReports = items.reports.filter((item) => item.status === "OPEN");
  const openSecurityReports = items.securityReports.filter(
    (item) => item.status === "OPEN",
  );
  const update = async (
    kind: "access" | "report" | "security",
    id: string,
    status: string,
    decision?: string,
  ) => {
    setProcessing(id);
    try {
      const endpoint =
        kind === "access"
          ? `/api/admin/operations/access-requests/${id}`
          : kind === "report"
            ? `/api/admin/operations/document-reports/${id}`
            : `/api/admin/operations/security-reports/${id}`;
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, decision }),
      });
      if (!response.ok) throw new Error(t("La mise à jour a échoué."));
      onNotice(t("La demande a été mise à jour."));
      await load();
    } catch (error) {
      onError(error instanceof Error ? error.message : t("Erreur inattendue."));
    } finally {
      setProcessing("");
    }
  };
  const deleteDocumentReport = async (id: string) => {
    if (
      !(await confirmAction(
        t(
          "Supprimer définitivement ce signalement ?",
          "Permanently delete this issue report?",
        ),
      ))
    )
      return;
    setProcessing(id);
    try {
      const response = await fetch(
        `/api/admin/operations/document-reports/${id}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error(t("La suppression a échoué."));
      onNotice(t("Le signalement a été supprimé."));
      await load();
    } catch (error) {
      onError(error instanceof Error ? error.message : t("Erreur inattendue."));
    } finally {
      setProcessing("");
    }
  };
  const deleteAllRequests = async () => {
    if (
      !(await confirmAction(
        t(
          "Supprimer définitivement toutes les demandes utilisateurs, tous les signalements et leurs notifications ?",
          "Permanently delete all user requests, issue reports and their notifications?",
        ),
      ))
    )
      return;
    setProcessing("all");
    try {
      const response = await fetch("/api/admin/operations/work-items", {
        method: "DELETE",
      });
      if (!response.ok) throw new Error(t("La suppression globale a échoué."));
      onNotice(
        t(
          "Toutes les demandes utilisateurs ont été supprimées.",
          "All user requests have been deleted.",
        ),
      );
      setResolutionComments({});
      await load();
    } catch (error) {
      onError(error instanceof Error ? error.message : t("Erreur inattendue."));
    } finally {
      setProcessing("");
    }
  };

  const totalRequests =
    items.accessRequests.length +
    items.reports.length +
    items.securityReports.length;

  return (
    <section className="requests-panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{t("Validation et suivi")}</span>
          <h1>{t("Demandes utilisateurs")}</h1>
          <p>
            {t(
              "Traitez les demandes d’accès et les signalements sans quitter cette page.",
            )}
          </p>
        </div>
        <div className="section-heading-actions">
          <button
            type="button"
            className="secondary"
            onClick={() => void load()}
            disabled={loading || processing === "all"}
          >
            <Icon name="sync" /> {t("Actualiser")}
          </button>
          <button
            type="button"
            className="danger solid-danger"
            onClick={() => void deleteAllRequests()}
            disabled={!totalRequests || processing === "all"}
          >
            <Icon name="delete" />
            {processing === "all" ? t("Suppression…") : t("Tout supprimer")}
          </button>
        </div>
      </div>
      <div className="summary-grid">
        <article>
          <strong>{pendingRequests.length}</strong>
          <span>{t("demandes d’accès en attente")}</span>
        </article>
        <article>
          <strong>{openReports.length}</strong>
          <span>{t("signalements ouverts")}</span>
        </article>
        <article>
          <strong>{openSecurityReports.length}</strong>
          <span>{t("incidents de sécurité ouverts")}</span>
        </article>
      </div>
      {loading ? (
        <AdminSkeleton label={t("Chargement des demandes…")} />
      ) : pendingRequests.length +
          items.reports.length +
          openSecurityReports.length ===
        0 ? (
        <p className="admin-empty">{t("Aucune demande à traiter.")}</p>
      ) : (
        <div className="request-work-list">
          {openSecurityReports.map((item) => (
            <article className="request-work-card" key={item.id}>
              <header>
                <span className="status-pill warning">{item.urgency}</span>
                <strong>
                  {item.reference} · {t("Incident de sécurité")}
                </strong>
              </header>
              <p>{item.description}</p>
              <small>
                {item.identity} · {item.category} ·{" "}
                {new Date(item.createdAt).toLocaleString(locale)}
              </small>
              {item.attachmentOriginalName && (
                <a
                  className="button-link"
                  href={`/api/admin/operations/security-reports/${item.id}/attachment`}
                >
                  <Icon name="download" /> {t("Télécharger la pièce jointe")}
                </a>
              )}
              <button
                type="button"
                disabled={processing === item.id}
                onClick={() => void update("security", item.id, "RESOLVED")}
              >
                {t("Marquer comme traité")}
              </button>
            </article>
          ))}
          {pendingRequests.map((item) => (
            <article className="request-work-card" key={item.id}>
              <header>
                <span className="status-pill warning">
                  {localizedStatus(locale, item.status)}
                </span>
                <strong>{t("Demande d’accès")}</strong>
              </header>
              <dl>
                <div>
                  <dt>{t("Utilisateur")}</dt>
                  <dd>{item.identity}</dd>
                </div>
                <div>
                  <dt>{t("Motif")}</dt>
                  <dd>{item.justification}</dd>
                </div>
                {item.createdAt && (
                  <div>
                    <dt>{t("Reçue le")}</dt>
                    <dd>{new Date(item.createdAt).toLocaleString(locale)}</dd>
                  </div>
                )}
              </dl>
              <footer>
                <button
                  disabled={processing === item.id}
                  onClick={() => void update("access", item.id, "APPROVED")}
                >
                  {t("Approuver")}
                </button>
                <button
                  className="danger"
                  disabled={processing === item.id}
                  onClick={() => void update("access", item.id, "REJECTED")}
                >
                  {t("Refuser")}
                </button>
              </footer>
            </article>
          ))}
          {items.reports.map((item) => (
            <article className="request-work-card" key={item.id}>
              <header>
                <span
                  className={`status-pill ${item.status === "RESOLVED" ? "success" : "warning"}`}
                >
                  {localizedStatus(locale, item.status)}
                </span>
                <strong>{t("Signalement documentaire")}</strong>
              </header>
              <dl>
                <div>
                  <dt>{t("Utilisateur")}</dt>
                  <dd>{item.identity}</dd>
                </div>
                <div>
                  <dt>{t("Motif")}</dt>
                  <dd>{item.reason}</dd>
                </div>
                <div className="request-comment user-comment">
                  <dt>{t("Commentaire utilisateur")}</dt>
                  <dd>
                    {item.message ||
                      t(
                        "Aucun commentaire fourni.",
                        "No comment was provided.",
                      )}
                  </dd>
                </div>
                {item.resolutionComment && (
                  <div className="request-comment resolution-comment">
                    <dt>{t("Réponse de résolution")}</dt>
                    <dd>{item.resolutionComment}</dd>
                    {(item.resolvedBy || item.resolvedAt) && (
                      <dd className="request-resolution-meta">
                        {item.resolvedBy}
                        {item.resolvedBy && item.resolvedAt ? " · " : ""}
                        {item.resolvedAt &&
                          new Date(item.resolvedAt).toLocaleString(locale)}
                      </dd>
                    )}
                  </div>
                )}
                {item.createdAt && (
                  <div>
                    <dt>{t("Reçu le")}</dt>
                    <dd>{new Date(item.createdAt).toLocaleString(locale)}</dd>
                  </div>
                )}
              </dl>
              {item.status === "OPEN" && (
                <label>
                  {t("Commentaire de résolution")}
                  <textarea
                    value={resolutionComments[item.id] || ""}
                    maxLength={1000}
                    required
                    onChange={(event) =>
                      setResolutionComments((current) => ({
                        ...current,
                        [item.id]: event.target.value,
                      }))
                    }
                  />
                </label>
              )}
              <footer>
                {item.status === "OPEN" && (
                  <button
                    disabled={
                      processing === item.id ||
                      !(resolutionComments[item.id] || "").trim()
                    }
                    onClick={() =>
                      void update(
                        "report",
                        item.id,
                        "RESOLVED",
                        resolutionComments[item.id]?.trim(),
                      )
                    }
                  >
                    <Icon name="check" />
                    {t("Résoudre avec ce commentaire")}
                  </button>
                )}
                <button
                  type="button"
                  className="danger"
                  disabled={processing === item.id}
                  onClick={() => void deleteDocumentReport(item.id)}
                >
                  <Icon name="delete" /> {t("Supprimer")}
                </button>
              </footer>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ObservabilityPanel({
  view,
  dashboard,
  events,
  health,
  onNotice,
}: {
  view: "overview" | "integrations" | "channels" | "policy";
  dashboard: Dashboard | null;
  events: Audit[];
  health: Health | null;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const [operationsLoading, setOperationsLoading] = useState(true);
  const [operationsBusy, setOperationsBusy] = useState(false);
  const [operationsError, setOperationsError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [liveHealth, setLiveHealth] = useState(health);
  const [liveDashboard, setLiveDashboard] = useState(dashboard);
  const operationLock = useRef(false);
  const settingsLoaded = useRef(false);
  const [settingsReady, setSettingsReady] = useState(false);
  const operationsRequest = useRef(0);
  const operationsController = useRef<AbortController | null>(null);
  const [workFilter, setWorkFilter] = useState("ALL");
  const [workPage, setWorkPage] = useState(1);
  const [emailPage, setEmailPage] = useState(1);
  const emailRequest = useRef(0);
  const emailController = useRef<AbortController | null>(null);
  const [emailLoaded, setEmailLoaded] = useState(false);
  const [emailSearch, setEmailSearch] = useState("");
  const [operations, setOperations] = useState<{
    failures: number;
    denied: number;
    accessRequests: number;
    reports: number;
    unreadNotifications: number;
  } | null>(null);
  const [workItems, setWorkItems] = useState<{
    accessRequests: Array<{
      id: string;
      identity: string;
      justification: string;
      status: string;
    }>;
    reports: Array<{
      id: string;
      identity: string;
      reason: string;
      status: string;
    }>;
    reviews: Array<{
      id: string;
      owner: string;
      reviewer: string;
      approver: string;
      dueAt: string;
      document?: {
        slug: string;
        translations?: Array<{ locale: string; title: string }>;
      };
    }>;
    approvals: Array<{
      id: string;
      operation: string;
      requestedBy: string;
      reason: string;
      createdAt: string;
    }>;
  }>({ accessRequests: [], reports: [], reviews: [], approvals: [] });
  const [integrationState, setIntegrationState] = useState<
    Record<string, boolean>
  >({});
  const [portalOrigin, setPortalOrigin] = useState("");
  const [integrationTests, setIntegrationTests] = useState<
    Record<string, "testing" | "ready" | "failed">
  >({});
  const integrationDownloads: Record<
    string,
    Array<{ variant: string; fr: string; en: string }>
  > = {
    prometheus: [
      { variant: "alerts", fr: "Règles d’alerte", en: "Alert rules" },
    ],
    wazuh: [
      {
        variant: "agent",
        fr: "Configuration de l’agent",
        en: "Agent configuration",
      },
      { variant: "samples", fr: "Événements de test", en: "Test events" },
    ],
    syslog: [
      {
        variant: "compose",
        fr: "Configuration Docker TLS",
        en: "Docker TLS configuration",
      },
    ],
  };
  const [alertPolicy, setAlertPolicy] = useState({
    enabled: false,
    channel: "none",
    destinationReference: "",
    fiveXxPercent: "5",
    deniedPerMinute: "20",
  });
  const [alertChannels, setAlertChannels] = useState({
    smtpHost: "",
    smtpPort: "587",
    smtpSecure: false,
    smtpStartTls: true,
    smtpUsername: "",
    smtpPassword: "",
    smtpFrom: "",
    smtpRecipients: "",
    teamsWebhookUrl: "",
    slackWebhookUrl: "",
    genericWebhookUrl: "",
    genericWebhookSecret: "",
    configured: {
      email: false,
      teams: false,
      slack: false,
      webhook: false,
    },
  });
  const [testingAlertChannel, setTestingAlertChannel] = useState<
    "email" | "teams" | "slack" | "webhook" | null
  >(null);
  const [emailDeliveries, setEmailDeliveries] = useState<
    Array<{
      id: string;
      action: string;
      resource: string;
      status:
        | "WAITING"
        | "ACTIVE"
        | "DELAYED"
        | "ACCEPTED"
        | "SKIPPED"
        | "FAILED";
      attempts: number;
      createdAt: string;
      finishedAt: string | null;
      accepted: number;
      error: string | null;
    }>
  >([]);
  const [emailStatusFilter, setEmailStatusFilter] = useState("ALL");
  const [emailError, setEmailError] = useState("");
  const [emailQueueCounts, setEmailQueueCounts] = useState({
    waiting: 0,
    active: 0,
    delayed: 0,
    completed: 0,
    failed: 0,
    pendingOutbox: 0,
  });
  const [emailTestRecipient, setEmailTestRecipient] = useState("");
  const [emailTestType, setEmailTestType] = useState<
    "document" | "approval" | "review" | "report"
  >("approval");
  const [emailBusy, setEmailBusy] = useState(false);
  const emailCopy =
    locale === "fr"
      ? {
          all: "Tous les états",
          attempts: "Tentatives",
          resource: "Ressource",
          refresh: "Actualiser les e-mails",
          refreshFailed: "Impossible de charger le suivi des e-mails.",
          retryFailed:
            "La relance a échoué. Actualisez le suivi avant de réessayer.",
          title: "Suivi des e-mails",
          recipient: "Destinataire",
          template: "Modèle d’e-mail",
          document: "Publication documentaire",
          approval: "Demande d’approbation",
          review: "Revue documentaire",
          report: "Signalement",
          sending: "Envoi…",
          test: "Envoyer un e-mail de test",
          event: "Événement",
          status: "État",
          recipients: "Acceptés",
          completed: "Date",
          action: "Action",
          empty: "Aucun envoi récent.",
          retry: "Relancer",
          accepted: "Accepté par le service d’envoi",
          waiting: "En attente",
          active: "En cours",
          delayed: "Différé",
          skipped: "Non envoyé",
          failed: "Échoué",
          deliveryNote:
            "L’acceptation par le service d’envoi ne garantit pas la réception. Vérifiez les journaux du fournisseur.",
        }
      : localizeRecord(locale, {
          all: "All statuses",
          attempts: "Attempts",
          resource: "Resource",
          refresh: "Refresh email history",
          refreshFailed: "Unable to load email history.",
          retryFailed: "Retry failed. Refresh the history before trying again.",
          title: "Email delivery",
          recipient: "Recipient",
          template: "Email template",
          document: "Document publication",
          approval: "Approval request",
          review: "Document review",
          report: "Issue report",
          sending: "Sending…",
          test: "Send template test",
          event: "Event",
          status: "Status",
          recipients: "Accepted",
          completed: "Date",
          action: "Action",
          empty: "No recent email deliveries.",
          retry: "Retry",
          accepted: "Accepted by mail provider",
          waiting: "Waiting",
          active: "Processing",
          delayed: "Delayed",
          skipped: "Not sent",
          failed: "Failed",
          deliveryNote:
            "Mail provider acceptance does not guarantee inbox delivery. Check the provider delivery logs.",
        });
  const ui =
    locale === "fr"
      ? {
          refresh: "Actualiser les données",
          loading: "Chargement des données…",
          updated: "Dernière actualisation",
          loadError:
            "Chargement incomplet. Les dernières données disponibles sont conservées. Réessayez.",
          actionError:
            "L’opération a échoué. Vérifiez la configuration puis réessayez.",
          search: "Rechercher un événement ou une ressource",
          previous: "Précédent",
          next: "Suivant",
          page: "Page",
          of: "sur",
          all: "Tous les types",
          type: "Type",
          items: "éléments",
          unknown: "—",
        }
      : localizeRecord(locale, {
          refresh: "Refresh data",
          loading: "Loading data…",
          updated: "Last refreshed",
          loadError:
            "Incomplete refresh. The last available data is preserved. Try again.",
          actionError:
            "The operation failed. Check the configuration and try again.",
          search: "Search events or resources",
          previous: "Previous",
          next: "Next",
          page: "Page",
          of: "of",
          all: "All types",
          type: "Type",
          items: "items",
          unknown: "—",
        });
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short",
      }),
    [locale],
  );
  const formatDate = (value: string) =>
    Number.isFinite(Date.parse(value))
      ? dateFormatter.format(new Date(value))
      : ui.unknown;
  const filteredEmailDeliveries = useMemo(() => {
    const query = emailSearch.trim().toLocaleLowerCase(locale);
    return emailDeliveries.filter(
      (delivery) =>
        (emailStatusFilter === "ALL" ||
          delivery.status === emailStatusFilter) &&
        (!query ||
          [delivery.action, delivery.resource, delivery.error || ""].some(
            (value) => value.toLocaleLowerCase(locale).includes(query),
          )),
    );
  }, [emailDeliveries, emailStatusFilter, emailSearch, locale]);
  const emailTotalPages = Math.max(
    1,
    Math.ceil(filteredEmailDeliveries.length / 20),
  );
  const currentEmailPage = Math.min(emailPage, emailTotalPages);
  const visibleEmailDeliveries = filteredEmailDeliveries.slice(
    (currentEmailPage - 1) * 20,
    currentEmailPage * 20,
  );
  const runOperation = async (operation: () => Promise<void>) => {
    if (operationLock.current) return;
    operationLock.current = true;
    setOperationsBusy(true);
    setOperationsError("");
    try {
      await operation();
    } catch {
      setOperationsError(ui.actionError);
    } finally {
      operationLock.current = false;
      setOperationsBusy(false);
    }
  };
  const reloadEmailDeliveries = useCallback(async () => {
    const request = ++emailRequest.current;
    emailController.current?.abort();
    const controller = new AbortController();
    emailController.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setEmailBusy(true);
    setEmailError("");
    try {
      const [history, counts] = await Promise.all([
        api<typeof emailDeliveries>("/api/admin/operations/email-deliveries", {
          cache: "no-store",
          signal: controller.signal,
        }),
        api<typeof emailQueueCounts>(
          "/api/admin/operations/email-deliveries/counts",
          { cache: "no-store", signal: controller.signal },
        ),
      ]);
      if (request !== emailRequest.current) return;
      if (
        !Array.isArray(history) ||
        !counts ||
        !["waiting", "active", "delayed", "completed", "failed"].every(
          (key) =>
            Number.isFinite(counts[key as keyof typeof counts]) &&
            counts[key as keyof typeof counts] >= 0,
        )
      )
        throw new Error("Invalid email response");
      setEmailDeliveries(history);
      setEmailQueueCounts(counts);
      setEmailLoaded(true);
    } catch {
      if (request === emailRequest.current)
        setEmailError(emailCopy.refreshFailed);
    } finally {
      window.clearTimeout(timeout);
      if (request === emailRequest.current) setEmailBusy(false);
    }
  }, [emailCopy.refreshFailed]);
  const reloadOperations = useCallback(async () => {
    const request = ++operationsRequest.current;
    operationsController.current?.abort();
    const controller = new AbortController();
    operationsController.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setOperationsLoading(true);
    setOperationsError("");
    try {
      const options = { cache: "no-store" as const, signal: controller.signal };
      const [
        summary,
        work,
        integrations,
        nextHealth,
        nextDashboard,
        policy,
        channels,
      ] = await Promise.all([
        api<NonNullable<typeof operations>>(
          "/api/admin/operations/summary",
          options,
        ),
        api<typeof workItems>("/api/admin/operations/work-items", options),
        api<{ settings: Array<{ key: string; value: { enabled?: boolean } }> }>(
          "/api/admin/operations/integrations",
          options,
        ),
        api<Health>("/api/health/details", options),
        api<Dashboard>("/api/admin/dashboard", options),
        settingsLoaded.current
          ? Promise.resolve(null)
          : api<typeof alertPolicy>(
              "/api/admin/operations/alert-policy",
              options,
            ),
        settingsLoaded.current
          ? Promise.resolve(null)
          : api<typeof alertChannels>(
              "/api/admin/operations/alert-channels",
              options,
            ),
      ]);
      if (request !== operationsRequest.current) return;
      if (
        !summary ||
        !work ||
        !["accessRequests", "reports", "reviews", "approvals"].every((key) =>
          Array.isArray(work[key as keyof typeof work]),
        ) ||
        !integrations ||
        !Array.isArray(integrations.settings)
      )
        throw new Error("Invalid operations response");
      setOperations(summary);
      setWorkItems(work);
      setLiveHealth(nextHealth);
      setLiveDashboard(nextDashboard);
      setIntegrationState(
        Object.fromEntries(
          integrations.settings.map((setting) => [
            setting.key.replace("observability.", ""),
            setting.value.enabled === true,
          ]),
        ),
      );
      // Refresh operational data without replacing unsaved channel/policy fields.
      if (policy && channels) {
        setAlertPolicy(policy);
        setAlertChannels((current) => ({ ...current, ...channels }));
        settingsLoaded.current = true;
        setSettingsReady(true);
      }
      setLastUpdated(new Date());
    } catch {
      if (request === operationsRequest.current)
        setOperationsError(
          translate(
            locale,
            "Chargement incomplet. Les dernières données disponibles sont conservées. Réessayez.",
            "Incomplete refresh. The last available data is preserved. Try again.",
          ),
        );
    } finally {
      window.clearTimeout(timeout);
      if (request === operationsRequest.current) setOperationsLoading(false);
    }
  }, [locale, setAlertPolicy, setAlertChannels]);
  useEffect(() => {
    void reloadOperations();
    const requests = operationsRequest;
    const controller = operationsController;
    return () => {
      requests.current++;
      controller.current?.abort();
    };
  }, [reloadOperations]);
  useEffect(() => {
    if (view === "overview") void reloadEmailDeliveries();
    const requests = emailRequest;
    const controller = emailController;
    return () => {
      requests.current++;
      controller.current?.abort();
    };
  }, [reloadEmailDeliveries, view]);
  useEffect(() => {
    setPortalOrigin(window.location.origin);
  }, []);
  const failures = events.filter((event) => event.result !== "success").length;
  const services =
    liveHealth && typeof liveHealth.services === "object" && liveHealth.services
      ? Object.values(liveHealth.services as Record<string, boolean>)
      : [];
  const healthyServices = services.filter(Boolean).length;
  const storage = liveHealth?.storage;
  const formatBytes = (bytes: number) =>
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "gigabyte",
      unitDisplay: "short",
      maximumFractionDigits: 1,
    }).format(bytes / 1024 ** 3);
  const detectedPortalUrl = portalOrigin || "<URL_PUBLIQUE_DU_PORTAIL>";
  const detectedHost = portalOrigin ? new URL(portalOrigin).hostname : "<HOTE>";
  const hostType =
    detectedHost === "localhost" ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/u.test(detectedHost) ||
    detectedHost.includes(":")
      ? t("adresse IP du serveur")
      : t("domaine publié par Nginx");
  const integrations = [
    {
      name: "Prometheus / Grafana",
      description: t(
        "Collecte des métriques privées et création de tableaux de bord.",
      ),
      config: `# Portail détecté : ${detectedPortalUrl}\n# Collecteur connecté au réseau Docker privé uniquement\nscrape_configs:\n  - job_name: isms-api\n    metrics_path: /metrics\n    static_configs:\n      - targets: ["api:3001"]\nrule_files:\n  - /etc/prometheus/isms-alerts.yml`,
    },
    {
      name: "Syslog / rsyslog",
      description: t("Centralisation des journaux JSON Docker via TLS."),
      config: `# Configuration limitée aux services du portail\nSYSLOG_ADDRESS=tcp+tls://<SYSLOG_HOST>:6514 \\\n  docker compose -f docker-compose.yml \\\n  -f deploy/compose/observability-syslog.yml up -d`,
    },
    {
      name: "Wazuh",
      description: t(
        "Décodage des événements JSON, corrélation et alertes SIEM.",
      ),
      config: `<!-- Portail détecté : ${detectedPortalUrl} -->\n<localfile>\n  <log_format>json</log_format>\n  <location>/var/log/isms-portal/events.json</location>\n</localfile>\n<!-- Importer deploy/monitoring/wazuh-isms-rules.xml -->`,
    },
    {
      name: "Zabbix",
      description: t(
        "Supervision de disponibilité, capacité et erreurs applicatives.",
      ),
      config: `Importer deploy/monitoring/zabbix-isms-template.yaml\n{$ISMS.URL}=${detectedPortalUrl}\n{$ISMS.METRICS.URL}=http://api:3001/metrics\n# Le serveur/proxy Zabbix doit rejoindre le réseau privé.`,
    },
  ];
  const copy = (downloadUrl: string) =>
    runOperation(async () => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 10000);
      const configuration = fetch(downloadUrl, {
        signal: controller.signal,
        cache: "no-store",
        redirect: "error",
      }).then(async (response) => {
        if (!response.ok) throw new Error("Configuration download failed");
        const content = await response.text();
        if (!content.trim()) throw new Error("Empty integration configuration");
        return new Blob([content], { type: "text/plain" });
      });
      try {
        if (
          typeof ClipboardItem === "undefined" ||
          !navigator.clipboard?.write
        ) {
          await navigator.clipboard.writeText(
            await (await configuration).text(),
          );
        } else {
          // Request clipboard access during the click, before awaiting the download.
          await Promise.all([
            configuration,
            navigator.clipboard.write([
              new ClipboardItem({ "text/plain": configuration }),
            ]),
          ]);
        }
        onNotice(t("Configuration copiée."));
      } finally {
        controller.abort();
        window.clearTimeout(timeout);
        await configuration.catch(() => undefined);
      }
    });
  const saveAlertChannels = async () => {
    const { configured: _configured, ...payload } = alertChannels;
    const response = await fetch("/api/admin/operations/alert-channels", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) return null;
    const channels = await response.json();
    setAlertChannels((current) => ({
      ...current,
      ...channels,
      smtpPassword: "",
      genericWebhookSecret: "",
    }));
    return channels;
  };
  const testAlertChannel = async (
    channel: "email" | "teams" | "slack" | "webhook",
  ) =>
    runOperation(async () => {
      setTestingAlertChannel(channel);
      try {
        const saved = await saveAlertChannels();
        if (!saved) {
          onNotice(t("Configuration des canaux invalide."));
          return;
        }
        const response = await fetch(
          `/api/admin/operations/alert-channels/${channel}/test`,
          { method: "POST" },
        );
        onNotice(
          response.ok
            ? channel === "email"
              ? t("E-mail de test envoyé aux destinataires configurés.")
              : t("Alerte de test envoyée vers le canal configuré.")
            : t(
                "Échec de l’envoi de test. Vérifiez la configuration et les journaux.",
              ),
        );
      } finally {
        setTestingAlertChannel(null);
      }
    });
  const testEmailTemplate = async (event: FormEvent) => {
    event.preventDefault();
    await runOperation(async () => {
      setEmailBusy(true);
      try {
        const response = await fetch(
          `/api/admin/operations/email-tests/${emailTestType}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ recipient: emailTestRecipient.trim() }),
          },
        );
        onNotice(
          response.ok
            ? t("E-mail de test envoyé.")
            : t("Échec de l’envoi de test."),
        );
        if (response.ok) await reloadEmailDeliveries();
      } finally {
        setEmailBusy(false);
      }
    });
  };
  const retryEmailDelivery = async (id: string) =>
    runOperation(async () => {
      setEmailBusy(true);
      setEmailError("");
      try {
        const response = await fetch(
          `/api/admin/operations/email-deliveries/${encodeURIComponent(id)}/retry`,
          { method: "POST" },
        );
        if (!response.ok) {
          setEmailError(emailCopy.retryFailed);
          return;
        }
        onNotice(t("Relance de l’e-mail enregistrée."));
        await reloadEmailDeliveries();
      } catch {
        setEmailError(emailCopy.retryFailed);
      } finally {
        setEmailBusy(false);
      }
    });

  const workRows = [
    ...workItems.accessRequests
      .filter((item) => item.status === "PENDING")
      .map((item) => ({
        key: `access:${item.id}`,
        type: "access",
        label: t("Demande d’accès"),
        identity: item.identity,
        reason: item.justification,
        id: item.id,
      })),
    ...workItems.reports
      .filter((item) => item.status === "OPEN")
      .map((item) => ({
        key: `report:${item.id}`,
        type: "report",
        label: t("Signalement"),
        identity: item.identity,
        reason: item.reason,
        id: item.id,
      })),
    ...workItems.reviews.map((item) => ({
      key: `review:${item.id}`,
      type: "review",
      label: t("Revue documentaire"),
      identity: item.approver,
      reason: `${item.document?.translations?.find((translation) => translation.locale === locale)?.title || item.document?.translations?.[0]?.title || item.document?.slug || "—"} · ${t("Échéance")} ${formatDate(item.dueAt)}`,
      id: item.id,
    })),
    ...workItems.approvals.map((item) => ({
      key: `approval:${item.id}`,
      type: "approval",
      label: t("Approbation sensible"),
      identity: item.requestedBy,
      reason: `${item.operation} · ${item.reason}`,
      id: item.id,
    })),
  ].filter((item) => workFilter === "ALL" || item.type === workFilter);
  const workTotalPages = Math.max(1, Math.ceil(workRows.length / 20));
  const currentWorkPage = Math.min(workPage, workTotalPages);
  const decideAccess = (id: string, status: "APPROVED" | "REJECTED") =>
    runOperation(async () => {
      const response = await fetch(
        `/api/admin/operations/access-requests/${encodeURIComponent(id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      if (!response.ok) throw new Error("Access decision failed");
      await reloadOperations();
    });

  return (
    <section className="observability-panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{t("Exploitation et SIEM")}</span>
          <h1>
            {view === "integrations"
              ? t("Intégrations", "Integrations")
              : view === "channels"
                ? t("Canaux d’alerte", "Alert channels")
                : view === "policy"
                  ? t("Seuils d’alerte", "Alert thresholds")
                  : t("Observabilité")}
          </h1>
          <p>
            {t(
              "Visualisez les signaux essentiels et préparez les intégrations sans exposer les métriques sur Internet.",
            )}
          </p>
        </div>
        <div className="observability-refresh">
          <button
            type="button"
            disabled={operationsLoading || operationsBusy || emailBusy}
            onClick={() => {
              void reloadOperations();
              if (view === "overview") void reloadEmailDeliveries();
            }}
          >
            <Icon name="sync" />
            {ui.refresh}
          </button>
          <small role="status">
            {operationsLoading
              ? ui.loading
              : lastUpdated
                ? `${ui.updated}: ${dateFormatter.format(lastUpdated)}`
                : ui.unknown}
          </small>
        </div>
      </div>
      {operationsError && (
        <p className="error-state" role="alert">
          {operationsError}
        </p>
      )}
      <fieldset
        className="observability-controls"
        disabled={
          operationsLoading || operationsBusy || emailBusy || !settingsReady
        }
      >
        {view === "overview" && (
          <>
            <div className="summary-grid">
              <article>
                <strong>
                  {healthyServices}/{services.length || "—"}
                </strong>
                <span>{t("services disponibles")}</span>
              </article>
              <article>
                <strong>{failures}</strong>
                <span>{t("échecs dans le journal chargé")}</span>
              </article>
              <article>
                <strong>{liveDashboard?.syncErrors ?? "—"}</strong>
                <span>{t("erreurs de synchronisation")}</span>
              </article>
              <article>
                <strong>{operations?.denied ?? "—"}</strong>
                <span>{t("refus sur les dernières 24 heures")}</span>
              </article>
            </div>
            <div className="summary-grid">
              <article>
                <strong>
                  {storage ? formatBytes(storage.availableBytes) : "—"}
                </strong>
                <span>{t("espace documentaire disponible")}</span>
              </article>
              <article>
                <strong>{storage ? `${storage.usedPercent} %` : "—"}</strong>
                <span>
                  {storage
                    ? `${t("stockage utilisé")} · ${formatBytes(storage.totalBytes)}`
                    : t("stockage utilisé")}
                </span>
              </article>
              <article>
                <strong>{operations?.accessRequests ?? "—"}</strong>
                <span>{t("demandes d’accès en attente")}</span>
              </article>
              <article>
                <strong>{operations?.reports ?? "—"}</strong>
                <span>{t("signalements documentaires ouverts")}</span>
              </article>
              <article>
                <strong>{operations?.unreadNotifications ?? "—"}</strong>
                <span>{t("notifications non lues")}</span>
              </article>
              <article>
                <strong>{operations?.failures ?? "—"}</strong>
                <span>{t("échecs applicatifs sur 24 heures")}</span>
              </article>
            </div>
            <section className="operations-work-items">
              <p className="muted">{emailCopy.deliveryNote}</p>
              <EmailTraces locale={locale} />
              <div className="section-heading">
                <h2>{emailCopy.title}</h2>
                <div className="email-history-tools">
                  <label>
                    {ui.search}
                    <input
                      type="search"
                      maxLength={200}
                      value={emailSearch}
                      onChange={(event) => {
                        setEmailSearch(event.target.value);
                        setEmailPage(1);
                      }}
                    />
                  </label>
                  <label>
                    {emailCopy.status}
                    <select
                      value={emailStatusFilter}
                      onChange={(event) => {
                        setEmailStatusFilter(event.target.value);
                        setEmailPage(1);
                      }}
                    >
                      <option value="ALL">{emailCopy.all}</option>
                      {(
                        [
                          "WAITING",
                          "ACTIVE",
                          "DELAYED",
                          "ACCEPTED",
                          "SKIPPED",
                          "FAILED",
                        ] as const
                      ).map((status) => (
                        <option key={status} value={status}>
                          {
                            emailCopy[
                              status.toLowerCase() as
                                | "waiting"
                                | "active"
                                | "delayed"
                                | "accepted"
                                | "skipped"
                                | "failed"
                            ]
                          }
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    title={emailCopy.refresh}
                    aria-label={emailCopy.refresh}
                    disabled={emailBusy}
                    onClick={() => void reloadEmailDeliveries()}
                  >
                    <Icon name="sync" />
                  </button>
                </div>
              </div>
              {emailError && (
                <p className="error-message" role="alert">
                  {emailError}
                </p>
              )}
              <p>
                {emailCopy.waiting}:{" "}
                {emailLoaded
                  ? emailQueueCounts.waiting +
                    (emailQueueCounts.pendingOutbox || 0)
                  : "—"}{" "}
                · {emailCopy.active}:{" "}
                {emailLoaded ? emailQueueCounts.active : "—"} ·{" "}
                {emailCopy.delayed}:{" "}
                {emailLoaded ? emailQueueCounts.delayed : "—"} ·{" "}
                {emailCopy.failed}:{" "}
                {emailLoaded ? emailQueueCounts.failed : "—"}
              </p>
              <form
                className="admin-form observability-policy"
                onSubmit={(event) => void testEmailTemplate(event)}
              >
                <label>
                  {emailCopy.recipient}
                  <input
                    required
                    type="email"
                    value={emailTestRecipient}
                    onChange={(event) =>
                      setEmailTestRecipient(event.target.value)
                    }
                  />
                </label>
                <label>
                  {emailCopy.template}
                  <select
                    value={emailTestType}
                    onChange={(event) =>
                      setEmailTestType(
                        event.target.value as typeof emailTestType,
                      )
                    }
                  >
                    <option value="document">{emailCopy.document}</option>
                    <option value="approval">{emailCopy.approval}</option>
                    <option value="review">{emailCopy.review}</option>
                    <option value="report">{emailCopy.report}</option>
                  </select>
                </label>
                <button disabled={emailBusy}>
                  {emailBusy ? emailCopy.sending : emailCopy.test}
                </button>
              </form>
              <div className="admin-table-wrap">
                <table aria-busy={emailBusy}>
                  <thead>
                    <tr>
                      <th>{emailCopy.event}</th>
                      <th>{emailCopy.resource}</th>
                      <th>{emailCopy.status}</th>
                      <th>{emailCopy.attempts}</th>
                      <th>{emailCopy.recipients}</th>
                      <th>{emailCopy.completed}</th>
                      <th>{emailCopy.action}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!filteredEmailDeliveries.length && (
                      <tr>
                        <td colSpan={7}>{emailCopy.empty}</td>
                      </tr>
                    )}
                    {visibleEmailDeliveries.map((delivery) => (
                      <tr key={delivery.id}>
                        <td data-label={emailCopy.event}>{delivery.action}</td>
                        <td data-label={emailCopy.resource}>
                          {delivery.resource}
                        </td>
                        <td data-label={emailCopy.status}>
                          {delivery.status === "ACCEPTED" ? (
                            <span title={emailCopy.deliveryNote}>
                              {emailCopy.accepted}
                            </span>
                          ) : (
                            `${emailCopy[delivery.status.toLowerCase() as "waiting" | "active" | "delayed" | "skipped" | "failed"]}${delivery.error ? `: ${delivery.error}` : ""}`
                          )}
                        </td>
                        <td data-label={emailCopy.attempts}>
                          {delivery.attempts}
                        </td>
                        <td data-label={emailCopy.recipients}>
                          {delivery.accepted}
                        </td>
                        <td data-label={emailCopy.completed}>
                          {formatDate(
                            delivery.finishedAt || delivery.createdAt,
                          )}
                        </td>
                        <td data-label={emailCopy.action}>
                          {delivery.status === "FAILED" && (
                            <button
                              type="button"
                              disabled={emailBusy}
                              onClick={() =>
                                void retryEmailDelivery(delivery.id)
                              }
                            >
                              {emailCopy.retry}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {emailTotalPages > 1 && (
                <nav
                  className="document-pagination"
                  aria-label={translate(
                    locale,
                    "Pagination des e-mails",
                    "Email history pagination",
                  )}
                >
                  <button
                    type="button"
                    disabled={currentEmailPage <= 1}
                    onClick={() => setEmailPage(currentEmailPage - 1)}
                  >
                    {ui.previous}
                  </button>
                  <span aria-live="polite">
                    {ui.page} {currentEmailPage} {ui.of} {emailTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentEmailPage >= emailTotalPages}
                    onClick={() => setEmailPage(currentEmailPage + 1)}
                  >
                    {ui.next}
                  </button>
                </nav>
              )}
            </section>
            <section className="operations-work-items">
              <div className="section-heading">
                <h2>{t("Demandes et signalements à traiter")}</h2>
                <label>
                  {ui.type}
                  <select
                    value={workFilter}
                    onChange={(event) => {
                      setWorkFilter(event.target.value);
                      setWorkPage(1);
                    }}
                  >
                    <option value="ALL">{ui.all}</option>
                    <option value="access">{t("Demande d’accès")}</option>
                    <option value="report">{t("Signalement")}</option>
                    <option value="review">{t("Revue documentaire")}</option>
                    <option value="approval">
                      {t("Approbation sensible")}
                    </option>
                  </select>
                </label>
              </div>
              <p role="status">
                {workRows.length} {ui.items}
              </p>
              {!workRows.length ? (
                <p>{t("Aucun élément en attente.")}</p>
              ) : (
                <div className="admin-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>{t("Type")}</th>
                        <th>{t("Identité")}</th>
                        <th>{t("Motif")}</th>
                        <th>{t("Action")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {workRows
                        .slice((currentWorkPage - 1) * 20, currentWorkPage * 20)
                        .map((item) => (
                          <tr key={item.key}>
                            <td data-label={t("Type")}>{item.label}</td>
                            <td data-label={t("Identité")}>{item.identity}</td>
                            <td data-label={t("Motif")}>{item.reason}</td>
                            <td data-label={t("Action")}>
                              <div className="button-row">
                                {item.type === "access" ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void decideAccess(item.id, "APPROVED")
                                      }
                                    >
                                      {t("Approuver")}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void decideAccess(item.id, "REJECTED")
                                      }
                                    >
                                      {t("Refuser")}
                                    </button>
                                  </>
                                ) : item.type === "report" ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      window.location.hash = "requests";
                                    }}
                                  >
                                    {t("Ouvrir le traitement")}
                                  </button>
                                ) : (
                                  <a className="button-link" href="/approvals">
                                    {item.type === "review"
                                      ? t("Ouvrir la revue")
                                      : t("Ouvrir l’approbation")}
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
              {workTotalPages > 1 && (
                <nav
                  className="document-pagination"
                  aria-label={translate(
                    locale,
                    "Pagination des éléments à traiter",
                    "Work item pagination",
                  )}
                >
                  <button
                    type="button"
                    disabled={currentWorkPage <= 1}
                    onClick={() => setWorkPage(currentWorkPage - 1)}
                  >
                    {ui.previous}
                  </button>
                  <span aria-live="polite">
                    {ui.page} {currentWorkPage} {ui.of} {workTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentWorkPage >= workTotalPages}
                    onClick={() => setWorkPage(currentWorkPage + 1)}
                  >
                    {ui.next}
                  </button>
                </nav>
              )}
            </section>
          </>
        )}
        {view === "integrations" && (
          <div className="observability-settings">
            <div className="admin-alert observability-warning">
              {t("Adresse du portail détectée automatiquement")}:{" "}
              <strong>{detectedPortalUrl}</strong> ({hostType}).
            </div>
            <div className="admin-alert warning observability-warning">
              {t(
                "Le point /metrics reste accessible uniquement depuis le réseau privé de l’API. Les secrets et certificats doivent rester dans le gestionnaire de secrets de l’infrastructure.",
              )}
            </div>
            <div className="admin-alert observability-warning">
              {t(
                "Architecture recommandée : Prometheus ou Zabbix collecte les métriques sur le réseau privé ; rsyslog normalise les journaux ; Wazuh les corrèle. Évitez de faire collecter le même signal par plusieurs agents.",
              )}
            </div>
            <div className="admin-alert observability-warning">
              {t(
                "Le réseau isms-portal_observability est dédié aux collecteurs autorisés. Il n’est pas interne et n’expose aucun port hôte : un collecteur Docker externe peut le rejoindre explicitement.",
              )}
            </div>
            <div className="integration-grid">
              {integrations.map((integration) => {
                const tool = integration.name
                  .toLowerCase()
                  .includes("prometheus")
                  ? "prometheus"
                  : integration.name.toLowerCase().includes("syslog")
                    ? "syslog"
                    : integration.name.toLowerCase();
                const downloadUrl = `/api/admin/operations/integrations/${tool}/download?portalUrl=${encodeURIComponent(detectedPortalUrl)}`;
                return (
                  <article className="integration-card" key={integration.name}>
                    <h2>{integration.name}</h2>
                    <label className="toggle-line">
                      <input
                        type="checkbox"
                        checked={Boolean(integrationState[tool])}
                        onChange={(event) => {
                          const enabled = event.target.checked;
                          void runOperation(async () => {
                            const response = await fetch(
                              `/api/admin/operations/integrations/${tool}`,
                              {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ enabled }),
                              },
                            );
                            if (!response.ok)
                              throw new Error("Integration update failed");
                            {
                              setIntegrationState((current) => ({
                                ...current,
                                [tool]: enabled,
                              }));
                              onNotice(
                                enabled
                                  ? t("Intégration optionnelle activée.")
                                  : t("Intégration optionnelle désactivée."),
                              );
                            }
                          });
                        }}
                      />
                      {t(
                        "Enregistrer l’intégration comme activée",
                        "Mark integration as enabled",
                      )}
                    </label>
                    <p>{integration.description}</p>
                    <pre>
                      <code>{integration.config}</code>
                    </pre>
                    <button
                      type="button"
                      onClick={() => void copy(downloadUrl)}
                    >
                      {t("Copier la configuration")}
                    </button>
                    <a href={downloadUrl}>
                      {t("Télécharger la configuration")}
                    </a>
                    {(integrationDownloads[tool] || []).map((download) => (
                      <a
                        key={download.variant}
                        href={`/api/admin/operations/integrations/${tool}/download?artifact=${download.variant}`}
                      >
                        {translate(locale, download.fr, download.en)}
                      </a>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        void runOperation(async () => {
                          setIntegrationTests((current) => ({
                            ...current,
                            [tool]: "testing",
                          }));
                          const controller = new AbortController();
                          const timeout = window.setTimeout(
                            () => controller.abort(),
                            10000,
                          );
                          try {
                            const response = await fetch(
                              `/api/admin/operations/integrations/${tool}/test`,
                              { signal: controller.signal, cache: "no-store" },
                            );
                            if (!response.ok)
                              throw new Error("Integration preparation failed");
                            const result = (await response.json()) as {
                              applicationHealthy?: boolean;
                              metricsAvailable?: boolean;
                              artifactsAvailable?: boolean;
                            };
                            const ready =
                              result.applicationHealthy === true &&
                              result.metricsAvailable === true &&
                              result.artifactsAvailable === true;
                            setIntegrationTests((current) => ({
                              ...current,
                              [tool]: ready ? "ready" : "failed",
                            }));
                          } catch (error) {
                            setIntegrationTests((current) => ({
                              ...current,
                              [tool]: "failed",
                            }));
                            throw error;
                          } finally {
                            window.clearTimeout(timeout);
                          }
                        })
                      }
                    >
                      {t("Tester la préparation")}
                    </button>
                    {Object.hasOwn(integrationTests, tool) && (
                      <p role="status">
                        {integrationTests[tool] === "testing"
                          ? t("Test en cours", "Test in progress")
                          : integrationTests[tool] === "ready"
                            ? t(
                                "Préparation locale validée",
                                "Local readiness verified",
                              )
                            : t(
                                "Préparation locale en échec",
                                "Local readiness failed",
                              )}
                        {" · "}
                        {t(
                          "Collecte externe non vérifiée",
                          "External collection unverified",
                        )}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
        {view === "channels" && (
          <form
            className="admin-form observability-policy"
            onSubmit={async (event) => {
              event.preventDefault();
              await runOperation(async () => {
                const channels = await saveAlertChannels();
                if (channels) {
                  onNotice(
                    t("Canaux d’alerte enregistrés et secrets chiffrés."),
                  );
                } else onNotice(t("Configuration des canaux invalide."));
              });
            }}
          >
            <h2>{t("Configuration des canaux d’alerte")}</h2>
            <p>
              {t(
                "Les valeurs secrètes déjà enregistrées restent masquées. Un test effectue un envoi réel vers le canal sélectionné.",
              )}
            </p>
            <p>
              {t(
                "Les demandes, signalements et événements de gouvernance utilisent automatiquement le SMTP. Si l’envoi échoue ou si SMTP n’est pas configuré, ISMS essaie Teams, puis Slack, puis le webhook générique.",
              )}
            </p>
            <fieldset>
              <legend>SMTP / E-mail</legend>
              <label>
                {t("Serveur SMTP")}
                <input
                  value={alertChannels.smtpHost}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      smtpHost: e.target.value,
                    })
                  }
                  placeholder="smtp.example.com"
                />
              </label>
              <label>
                {t("Port SMTP")}
                <input
                  inputMode="numeric"
                  type="number"
                  min={1}
                  max={65535}
                  step={1}
                  value={alertChannels.smtpPort}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      smtpPort: e.target.value,
                    })
                  }
                />
              </label>
              <label className="toggle-line">
                <input
                  type="checkbox"
                  checked={alertChannels.smtpSecure}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      smtpSecure: e.target.checked,
                    })
                  }
                />
                {t("TLS implicite (port 465)")}
              </label>
              <label className="toggle-line">
                <input
                  type="checkbox"
                  checked={alertChannels.smtpStartTls}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      smtpStartTls: e.target.checked,
                    })
                  }
                />
                STARTTLS
              </label>
              <label>
                {t("Utilisateur SMTP")}
                <input
                  autoComplete="off"
                  value={alertChannels.smtpUsername}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      smtpUsername: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                {t("Mot de passe SMTP")}
                <input
                  type="password"
                  autoComplete="new-password"
                  value={alertChannels.smtpPassword}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      smtpPassword: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                {t("Adresse expéditrice")}
                <input
                  type="email"
                  value={alertChannels.smtpFrom}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      smtpFrom: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                {t("Destinataires (séparés par des virgules)")}
                <input
                  value={alertChannels.smtpRecipients}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      smtpRecipients: e.target.value,
                    })
                  }
                />
              </label>
              <button
                type="button"
                disabled={testingAlertChannel !== null}
                onClick={() => void testAlertChannel("email")}
              >
                {testingAlertChannel === "email"
                  ? t("Envoi du test…")
                  : t("Enregistrer et envoyer un e-mail de test")}
              </button>
            </fieldset>
            <fieldset>
              <legend>Microsoft Teams</legend>
              <label>
                {t("URL du webhook Teams")}
                <input
                  type="password"
                  autoComplete="off"
                  value={alertChannels.teamsWebhookUrl}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      teamsWebhookUrl: e.target.value,
                    })
                  }
                />
              </label>
              <button
                type="button"
                disabled={testingAlertChannel !== null}
                onClick={() => void testAlertChannel("teams")}
              >
                {testingAlertChannel === "teams"
                  ? t("Envoi du test…")
                  : t("Enregistrer et envoyer une alerte Teams")}
              </button>
            </fieldset>
            <fieldset>
              <legend>Slack</legend>
              <label>
                {t("URL du webhook Slack")}
                <input
                  type="password"
                  autoComplete="off"
                  value={alertChannels.slackWebhookUrl}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      slackWebhookUrl: e.target.value,
                    })
                  }
                />
              </label>
              <button
                type="button"
                disabled={testingAlertChannel !== null}
                onClick={() => void testAlertChannel("slack")}
              >
                {testingAlertChannel === "slack"
                  ? t("Envoi du test…")
                  : t("Enregistrer et envoyer une alerte Slack")}
              </button>
            </fieldset>
            <fieldset>
              <legend>Webhook</legend>
              <label>
                {t("URL du webhook HTTPS")}
                <input
                  type="password"
                  autoComplete="off"
                  value={alertChannels.genericWebhookUrl}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      genericWebhookUrl: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                {t("Jeton Bearer (facultatif)")}
                <input
                  type="password"
                  autoComplete="new-password"
                  value={alertChannels.genericWebhookSecret}
                  onChange={(e) =>
                    setAlertChannels({
                      ...alertChannels,
                      genericWebhookSecret: e.target.value,
                    })
                  }
                />
              </label>
              <button
                type="button"
                disabled={testingAlertChannel !== null}
                onClick={() => void testAlertChannel("webhook")}
              >
                {testingAlertChannel === "webhook"
                  ? t("Envoi du test…")
                  : t("Enregistrer et tester le webhook")}
              </button>
            </fieldset>
            <button>{t("Enregistrer les canaux")}</button>
          </form>
        )}
        {view === "policy" && (
          <form
            className="admin-form observability-policy"
            onSubmit={async (event) => {
              event.preventDefault();
              await runOperation(async () => {
                const response = await fetch(
                  "/api/admin/operations/alert-policy",
                  {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(alertPolicy),
                  },
                );
                onNotice(
                  response.ok
                    ? t("Politique d’alerte enregistrée.")
                    : t("Politique d’alerte invalide."),
                );
              });
            }}
          >
            <h2>{t("Seuils et canal d’alerte")}</h2>
            <label className="toggle-line">
              <input
                type="checkbox"
                checked={alertPolicy.enabled}
                onChange={(event) =>
                  setAlertPolicy((current) => ({
                    ...current,
                    enabled: event.target.checked,
                  }))
                }
              />
              {t("Activer les alertes externes")}
            </label>
            <label>
              {t("Taux maximal d’échecs d’audit (%)")}
              <input
                inputMode="decimal"
                type="number"
                min={0}
                max={100}
                step="0.1"
                required
                value={alertPolicy.fiveXxPercent}
                onChange={(event) =>
                  setAlertPolicy((current) => ({
                    ...current,
                    fiveXxPercent: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              {t("Refus maximaux par minute")}
              <input
                inputMode="numeric"
                type="number"
                min={0}
                step={1}
                required
                value={alertPolicy.deniedPerMinute}
                onChange={(event) =>
                  setAlertPolicy((current) => ({
                    ...current,
                    deniedPerMinute: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              {t("Canal")}
              <select
                value={alertPolicy.channel}
                onChange={(event) =>
                  setAlertPolicy((current) => ({
                    ...current,
                    channel: event.target.value,
                  }))
                }
              >
                <option value="none">—</option>
                <option value="graph">Microsoft Graph</option>
                <option value="email">E-mail</option>
                <option value="teams">Teams</option>
                <option value="teams-graph">Teams → Microsoft Graph</option>
                <option value="slack">Slack</option>
                <option value="webhook">Webhook</option>
              </select>
            </label>
            <button>{t("Enregistrer la politique")}</button>
          </form>
        )}
        {view === "integrations" && (
          <p className="lead">
            {t(
              "Les exemples complets et les règles d’alerte se trouvent dans deploy/monitoring.",
            )}
          </p>
        )}
      </fieldset>
    </section>
  );
}

function AuditPanel({ events }: { events: Audit[] }) {
  const { t } = useAdminI18n();
  const [privilegedOnly, setPrivilegedOnly] = useState(false);
  const privilegedEvents = privilegedOnly
    ? events.filter((event) =>
        /^(admin-|access-|retention-|governance-|incident-|corrective-|space\.|category\.|document\.(publish|archive|delete|restore))/u.test(
          event.action,
        ),
      )
    : events;
  return (
    <>
      <div className="section-actions">
        <div>
          <h1>{t("Journal d’audit")}</h1>
          <p className="lead">{t("Événements UTC sans secrets.")}</p>
          <small className="retention-note">
            {t("Conservation automatique des 50 événements les plus récents.")}
          </small>
        </div>
        <a href="/api/admin/audit/export?format=csv">{t("Exporter CSV")}</a>
        <a href="/api/admin/audit/export?format=json">{t("Exporter JSON")}</a>
      </div>
      <label className="audit-privilege-filter">
        <input
          type="checkbox"
          checked={privilegedOnly}
          onChange={(event) => setPrivilegedOnly(event.target.checked)}
        />
        {t("Afficher uniquement les opérations privilégiées")}
      </label>
      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date UTC</th>
              <th>{t("Identité")}</th>
              <th>{t("Action")}</th>
              <th>{t("Ressource")}</th>
              <th>{t("Résultat")}</th>
              <th>{t("Corrélation")}</th>
            </tr>
          </thead>
          <tbody>
            {privilegedEvents.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    compact
                    fr="Aucun événement d’audit n’est disponible."
                    en="No audit event is available."
                  />
                </td>
              </tr>
            )}
            {privilegedEvents.map((event) => (
              <tr key={event.id}>
                <td>{new Date(event.occurredAt).toISOString()}</td>
                <td>{event.identity}</td>
                <td>{event.action}</td>
                <td>{event.resource}</td>
                <td>{event.result}</td>
                <td>{event.correlationId}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function HealthPanel({ health }: { health: Health | null }) {
  const { t } = useAdminI18n();
  return (
    <>
      <h1>{t("Santé des services")}</h1>
      <pre className="health-output">{JSON.stringify(health, null, 2)}</pre>
      <p className="retention-note">
        {t("Métriques Prometheus disponibles sur le réseau API privé.")}
      </p>
    </>
  );
}

function SettingsPanel({
  section,
  identity,
  onError,
  onNotice,
}: {
  section: "branding" | "profile" | "administrators" | "advanced";
  identity: {
    username: string;
    displayName: string;
    profilePhoto: string | null;
    primaryAdmin: boolean;
    authentication: Authentication;
  } | null;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const { locale, t } = useAdminI18n();
  const confirmAction = useContext(ConfirmContext);
  const [key, setKey] = useState("certificates.expiry-alert-days");
  const [value, setValue] = useState('{"days":[90,60,30,15,7]}');
  const [accounts, setAccounts] = useState<
    Array<{
      id: string;
      username: string;
      displayName: string;
      source: string;
      mfaEnabled: boolean;
      primary: boolean;
      justification: string | null;
      validFrom: string | null;
      validUntil: string | null;
      lastAuthorizedAt: string | null;
      lastReviewedAt: string | null;
      reviewDueAt: string | null;
    }>
  >([]);
  const [profilePhoto, setProfilePhoto] = useState(
    identity?.profilePhoto || "",
  );
  const [portalBranding, setPortalBranding] =
    useState<PortalBranding>(defaultBranding);
  const [logoProcessing, setLogoProcessing] = useState(false);
  const [mfaSetup, setMfaSetup] = useState<{
    secret: string;
    otpauthUrl: string;
  } | null>(null);
  const [directoryQuery, setDirectoryQuery] = useState("");
  const [directoryUsersLoading, setDirectoryUsersLoading] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState<
    Array<{ username: string; displayName: string; email: string | null }>
  >([]);
  const [selectedDirectoryUser, setSelectedDirectoryUser] = useState<{
    username: string;
    displayName: string;
    email: string | null;
  } | null>(null);
  const [adminGroups, setAdminGroups] = useState<
    Array<{
      id: string;
      name: string;
      distinguishedName: string;
      justification: string;
      validFrom: string | null;
      validUntil: string | null;
      lastAuthorizedAt: string | null;
      reviewDueAt: string | null;
    }>
  >([]);
  const [adminGroupQuery, setAdminGroupQuery] = useState("");
  const [adminGroupsLoading, setAdminGroupsLoading] = useState(false);
  const [adminGroupSuggestions, setAdminGroupSuggestions] = useState<
    DirectoryGroupSuggestion[]
  >([]);
  const [selectedAdminGroup, setSelectedAdminGroup] =
    useState<DirectoryGroupSuggestion | null>(null);
  const [administratorFilter, setAdministratorFilter] = useState("");
  const [directoryAdminJustification, setDirectoryAdminJustification] =
    useState("");
  const [directoryAdminValidFrom, setDirectoryAdminValidFrom] = useState("");
  const [directoryAdminValidUntil, setDirectoryAdminValidUntil] = useState("");
  const [groupAdminJustification, setGroupAdminJustification] = useState("");
  const [groupAdminValidFrom, setGroupAdminValidFrom] = useState("");
  const [groupAdminValidUntil, setGroupAdminValidUntil] = useState("");
  const [administratorGrantPending, setAdministratorGrantPending] = useState<
    "user" | "group" | null
  >(null);
  const [adminSessions, setAdminSessions] = useState<
    Array<{
      id: string;
      createdAt: string;
      lastUsedAt: string;
      expiresAt: string;
      sourceIp: string | null;
      userAgent: string | null;
      adminAccount: { username: string; displayName: string; source: string };
    }>
  >([]);
  const filteredAccounts = useMemo(() => {
    const query = administratorFilter.trim().toLowerCase();
    if (!query) return accounts;
    return accounts.filter((account) =>
      `${account.displayName} ${account.username} ${account.source}`
        .toLowerCase()
        .includes(query),
    );
  }, [accounts, administratorFilter]);
  const deviceLabel = (userAgent: string | null) => {
    if (!userAgent) return t("Appareil inconnu");
    const browser = /Edg\//u.test(userAgent)
      ? "Edge"
      : /Firefox\//u.test(userAgent)
        ? "Firefox"
        : /Chrome\//u.test(userAgent)
          ? "Chrome"
          : /Safari\//u.test(userAgent)
            ? "Safari"
            : t("Navigateur inconnu");
    const system = /Windows/u.test(userAgent)
      ? "Windows"
      : /Android/u.test(userAgent)
        ? "Android"
        : /iPhone|iPad/u.test(userAgent)
          ? "iOS"
          : /Mac OS/u.test(userAgent)
            ? "macOS"
            : /Linux/u.test(userAgent)
              ? "Linux"
              : t("Système inconnu");
    return `${browser} · ${system}`;
  };
  const localAdministratorCount = accounts.filter(
    (account) => account.source === "LOCAL",
  ).length;
  const directoryAdministratorCount = accounts.filter(
    (account) => account.source === "DIRECTORY",
  ).length;
  const loadAccounts = useCallback(
    () =>
      api<typeof accounts>("/api/admin/accounts")
        .then(setAccounts)
        .catch((error) => onError(error.message)),
    [onError],
  );
  useEffect(() => {
    if (section === "administrators") void loadAccounts();
  }, [loadAccounts, section]);
  useEffect(() => {
    if (section === "branding")
      void api<PortalBranding>("/api/branding")
        .then(setPortalBranding)
        .catch((error) => onError(error.message));
  }, [onError, section]);
  const loadAdminGroups = useCallback(
    () =>
      api<typeof adminGroups>("/api/admin/accounts/groups")
        .then(setAdminGroups)
        .catch((error) => onError(error.message)),
    [onError],
  );
  useEffect(() => {
    if (identity && section === "administrators") {
      void loadAdminGroups();
      void api<typeof adminSessions>("/api/admin/accounts/sessions/active")
        .then(setAdminSessions)
        .catch((error) => onError(error.message));
    }
  }, [identity, loadAdminGroups, onError, section]);
  useEffect(() => {
    setSelectedDirectoryUser(null);
    if (directoryQuery.trim().length < 2) {
      setDirectoryUsers([]);
      setDirectoryUsersLoading(false);
      return;
    }
    const controller = new AbortController();
    setDirectoryUsersLoading(true);
    const timer = window.setTimeout(() => {
      api<typeof directoryUsers>(
        `/api/admin/accounts/directory-users/${encodeURIComponent(directoryQuery)}`,
        { signal: controller.signal },
      )
        .then(setDirectoryUsers)
        .catch((error) => {
          if ((error as Error).name !== "AbortError") onError(error.message);
        })
        .finally(() => {
          if (!controller.signal.aborted) setDirectoryUsersLoading(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [directoryQuery, onError]);
  useEffect(() => {
    setSelectedAdminGroup(null);
    if (adminGroupQuery.trim().length < 2) {
      setAdminGroupSuggestions([]);
      setAdminGroupsLoading(false);
      return;
    }
    const controller = new AbortController();
    setAdminGroupsLoading(true);
    const timer = window.setTimeout(() => {
      api<DirectoryGroupSuggestion[]>(
        `/api/admin/accounts/directory-groups/${encodeURIComponent(adminGroupQuery)}`,
        { signal: controller.signal },
      )
        .then(setAdminGroupSuggestions)
        .catch((error) => {
          if ((error as Error).name !== "AbortError") onError(error.message);
        })
        .finally(() => {
          if (!controller.signal.aborted) setAdminGroupsLoading(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [adminGroupQuery, onError]);
  const addDirectoryAdministrator = async () => {
    if (administratorGrantPending) return;
    if (!selectedDirectoryUser) {
      onError(t("Sélectionnez d’abord un utilisateur AD dans les résultats."));
      return;
    }
    if (directoryAdminJustification.trim().length < 3) {
      onError(t("Renseignez une justification d’au moins trois caractères."));
      return;
    }
    setAdministratorGrantPending("user");
    try {
      await api("/api/admin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Directory sessions use the normalized mail attribute as their
          // stable identity. Persist the same value for administrator grants
          // so a selected sAMAccountName can actually match after sign-in.
          username:
            selectedDirectoryUser.email?.trim().toLowerCase() ||
            selectedDirectoryUser.username,
          displayName: selectedDirectoryUser.displayName,
          source: "DIRECTORY",
          justification: directoryAdminJustification.trim(),
          validFrom: directoryAdminValidFrom || undefined,
          validUntil: directoryAdminValidUntil || undefined,
        }),
      });
      setDirectoryQuery("");
      setDirectoryUsers([]);
      setSelectedDirectoryUser(null);
      setDirectoryAdminJustification("");
      setDirectoryAdminValidFrom("");
      setDirectoryAdminValidUntil("");
      await loadAccounts();
      onNotice(t("Administrateur ajouté."));
    } catch (error) {
      onError((error as Error).message);
    } finally {
      setAdministratorGrantPending(null);
    }
  };
  const addDirectoryAdministratorGroup = async () => {
    if (administratorGrantPending) return;
    if (!selectedAdminGroup) {
      onError(t("Sélectionnez d’abord un groupe AD dans les résultats."));
      return;
    }
    if (groupAdminJustification.trim().length < 3) {
      onError(t("Renseignez une justification d’au moins trois caractères."));
      return;
    }
    const largeGroupConfirmed =
      selectedAdminGroup.memberCount <= 100 ||
      (await confirmAction(
        t(
          `Ce groupe contient ${selectedAdminGroup.memberCount} membres. Confirmer l’attribution de droits administratifs complets ?`,
          `This group contains ${selectedAdminGroup.memberCount} members. Confirm full administrative privileges?`,
        ),
      ));
    if (!largeGroupConfirmed) return;
    setAdministratorGrantPending("group");
    try {
      await api("/api/admin/accounts/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: selectedAdminGroup.name,
          distinguishedName: selectedAdminGroup.distinguishedName,
          justification: groupAdminJustification.trim(),
          validFrom: groupAdminValidFrom || undefined,
          validUntil: groupAdminValidUntil || undefined,
          largeGroupConfirmed,
        }),
      });
      setAdminGroupQuery("");
      setAdminGroupSuggestions([]);
      setSelectedAdminGroup(null);
      setGroupAdminJustification("");
      setGroupAdminValidFrom("");
      setGroupAdminValidUntil("");
      await loadAdminGroups();
      onNotice(t("Groupe administrateur ajouté."));
    } catch (error) {
      onError((error as Error).message);
    } finally {
      setAdministratorGrantPending(null);
    }
  };
  return (
    <>
      <h1>
        {section === "profile"
          ? t("Profil administrateur")
          : section === "administrators"
            ? t("Comptes administrateurs")
            : section === "advanced"
              ? t("Paramètres avancés", "Advanced settings")
              : t("Identité visuelle du portail")}
      </h1>
      {section === "branding" && (
        <section className="admin-card profile-settings">
          <h2>{t("Identité visuelle du portail")}</h2>
          <p>
            {t(
              "Le titre et le logo sont affichés sur la connexion, le portail utilisateur et l’administration.",
            )}
          </p>
          <div className="branding-preview" aria-label={t("Aperçu du portail")}>
            {portalBranding.logoDataUrl ? (
              <img
                className="brand-logo"
                src={portalBranding.logoDataUrl}
                alt=""
              />
            ) : (
              <span aria-hidden="true">◇</span>
            )}
            <strong>{portalBranding.title}</strong>
          </div>
          <form
            className="admin-form"
            onSubmit={async (event) => {
              event.preventDefault();
              try {
                const saved = await api<PortalBranding>("/api/branding", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    title: portalBranding.title,
                    logoDataUrl: portalBranding.logoDataUrl,
                  }),
                });
                setPortalBranding(saved);
                updateBrandingCache(saved);
                onNotice(t("Identité visuelle enregistrée."));
              } catch (currentError) {
                onError((currentError as Error).message);
              }
            }}
          >
            <label>
              {t("Titre du portail")}
              <input
                required
                minLength={3}
                maxLength={60}
                value={portalBranding.title}
                onChange={(event) =>
                  setPortalBranding((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              {t("Logo du portail")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  setLogoProcessing(true);
                  try {
                    const logoDataUrl = await prepareBrandLogo(file);
                    setPortalBranding((current) => ({
                      ...current,
                      logoDataUrl,
                    }));
                    onNotice(t("Logo redimensionné et optimisé."));
                  } catch {
                    onError(
                      t(
                        "Le logo doit être une image PNG, JPEG ou WebP valide de moins de 20 Mio.",
                      ),
                    );
                  } finally {
                    setLogoProcessing(false);
                  }
                }}
              />
              <small>
                {t(
                  "L’image est automatiquement redimensionnée et compressée avant son envoi.",
                )}
              </small>
            </label>
            <div className="button-row">
              <button className="primary" disabled={logoProcessing}>
                {logoProcessing ? t("Optimisation…") : t("Enregistrer")}
              </button>
              {portalBranding.logoDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setPortalBranding((current) => ({
                      ...current,
                      logoDataUrl: null,
                    }))
                  }
                >
                  {t("Retirer le logo")}
                </button>
              )}
            </div>
          </form>
        </section>
      )}
      {section === "branding" && (
        <ArticlesAdmin onError={onError} onNotice={onNotice} />
      )}
      {section === "profile" && (
        <section className="admin-card profile-settings">
          <h2>{t("Profil administrateur")}</h2>
          <a href="/explorer?workspace=preferences">
            {t("Préférences d’affichage", "Display preferences")}
          </a>
          {profilePhoto && (
            <img className="profile-photo" src={profilePhoto} alt="" />
          )}
          <form
            className="admin-form"
            onSubmit={async (event) => {
              event.preventDefault();
              const values = Object.fromEntries(
                new FormData(event.currentTarget),
              );
              await api("/api/admin/accounts/me/profile", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  displayName: values.displayName,
                  profilePhoto: profilePhoto || null,
                }),
              })
                .then(() => onNotice(t("Profil enregistré.")))
                .catch((error) => onError(error.message));
            }}
          >
            <label>
              {t("Nom affiché")}
              <input
                name="displayName"
                defaultValue={identity?.displayName}
                required
              />
            </label>
            <label>
              {t("Photo de profil")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (file.size > 256 * 1024) {
                    onError(
                      t(
                        "La photo doit faire moins de 256 Kio.",
                        "The photo must be smaller than 256 KiB.",
                      ),
                    );
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => setProfilePhoto(String(reader.result));
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            <button className="primary">{t("Enregistrer")}</button>
          </form>
          {identity?.authentication.source === "local-admin" && (
            <form
              className="admin-form"
              onSubmit={async (event) => {
                event.preventDefault();
                const formElement = event.currentTarget;
                const values = Object.fromEntries(new FormData(formElement));
                await api("/api/admin/accounts/me/password", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(values),
                })
                  .then(() => window.location.assign("/admin/login"))
                  .catch((error) => onError(error.message));
              }}
            >
              <h3>{t("Changer le mot de passe")}</h3>
              <input
                name="currentPassword"
                type="password"
                placeholder={t("Mot de passe actuel")}
                required
              />
              <input
                name="newPassword"
                type="password"
                minLength={14}
                placeholder={t(
                  "Nouveau mot de passe (14 caractères minimum)",
                  "New password (14 characters minimum)",
                )}
                required
              />
              <button>{t("Changer le mot de passe")}</button>
            </form>
          )}
          {identity?.authentication.source === "local-admin" && (
            <div className="mfa-settings">
              <h3>{t("Authentification MFA")}</h3>
              {!mfaSetup ? (
                <button
                  onClick={() =>
                    api<{ secret: string; otpauthUrl: string }>(
                      "/api/admin/accounts/me/mfa/setup",
                      { method: "POST" },
                    )
                      .then(setMfaSetup)
                      .catch((error) => onError(error.message))
                  }
                >
                  {t("Configurer le MFA")}
                </button>
              ) : (
                <form
                  className="admin-form"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const code = new FormData(event.currentTarget).get("code");
                    await api("/api/admin/accounts/me/mfa/confirm", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ code }),
                    })
                      .then(async () => {
                        setMfaSetup(null);
                        onNotice(t("MFA activé."));
                        await loadAccounts();
                      })
                      .catch((error) => onError(error.message));
                  }}
                >
                  <p>
                    {t(
                      "Ajoutez cette clé dans Microsoft Authenticator, Google Authenticator ou une application TOTP :",
                      "Add this key to Microsoft Authenticator, Google Authenticator, or another TOTP app:",
                    )}
                  </p>
                  <code>{mfaSetup.secret}</code>
                  <input
                    name="code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    placeholder="000000"
                    required
                  />
                  <button className="primary">{t("Confirmer le MFA")}</button>
                </form>
              )}
            </div>
          )}
        </section>
      )}
      {identity && section === "administrators" && (
        <section className="admin-card administrator-management">
          <h2>{t("Comptes administrateurs")}</h2>
          <p className="retention-note">
            {t(
              "Tous les administrateurs peuvent accorder ou retirer ces droits. Le compte principal reste protégé contre la suppression.",
              "All administrators can grant or revoke these rights. The primary account remains protected against deletion.",
            )}
          </p>
          <div
            className="administrator-summary"
            aria-label={t("Résumé des administrateurs")}
          >
            <div>
              <strong>{localAdministratorCount}</strong>
              <span>{t("Comptes locaux")}</span>
            </div>
            <div>
              <strong>{directoryAdministratorCount}</strong>
              <span>{t("Utilisateurs AD")}</span>
            </div>
            <div>
              <strong>{adminGroups.length}</strong>
              <span>{t("Groupes AD administrateurs")}</span>
            </div>
          </div>
          <label className="administrator-filter">
            {t("Filtrer les administrateurs")}
            <input
              type="search"
              value={administratorFilter}
              onChange={(event) => setAdministratorFilter(event.target.value)}
              placeholder={t("Nom, identifiant ou source")}
            />
          </label>
          <div className="admin-account-list">
            {filteredAccounts.map((account) => (
              <div key={account.id}>
                <span>
                  <strong>{account.displayName}</strong>
                  <small>{account.username}</small>
                  <span className="administrator-badges">
                    <span>
                      {account.source === "LOCAL"
                        ? t("Compte local")
                        : t("Utilisateur AD")}
                    </span>
                    <span>
                      {account.primary ? t("Principal") : t("Administrateur")}
                    </span>
                    <span>
                      {account.source === "LOCAL"
                        ? `MFA ${account.mfaEnabled ? "✓" : "—"}`
                        : t("MFA géré par l’identité")}
                    </span>
                  </span>
                  <small>
                    {account.justification || t("Aucune justification")}
                  </small>
                  <small>
                    {t("Dernière utilisation")}:{" "}
                    {account.lastAuthorizedAt
                      ? new Date(account.lastAuthorizedAt).toLocaleString()
                      : "—"}{" "}
                    · {t("Revue avant")}:{" "}
                    {account.reviewDueAt
                      ? new Date(account.reviewDueAt).toLocaleDateString()
                      : "—"}{" "}
                    · {t("Expiration")}:{" "}
                    {account.validUntil
                      ? new Date(account.validUntil).toLocaleString()
                      : t("Sans expiration")}
                  </small>
                </span>
                <div className="administrator-row-actions">
                  <button
                    onClick={() =>
                      api(`/api/admin/accounts/${account.id}/review`, {
                        method: "PUT",
                      })
                        .then(loadAccounts)
                        .catch((error) => onError(error.message))
                    }
                  >
                    {t("Recertifier")}
                  </button>
                  {!account.primary && (
                    <button
                      className="danger"
                      onClick={async () => {
                        if (
                          !(await confirmAction(
                            t("Supprimer cet administrateur ?"),
                          ))
                        )
                          return;
                        await api(`/api/admin/accounts/${account.id}`, {
                          method: "DELETE",
                        })
                          .then(loadAccounts)
                          .catch((error) => onError(error.message));
                      }}
                    >
                      {t("Supprimer")}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {!filteredAccounts.length && (
              <p className="admin-empty compact">
                {t("Aucun administrateur correspondant.")}
              </p>
            )}
          </div>
          <div className="administrator-grant-grid">
            <form
              className="admin-form administrator-grant-card"
              onSubmit={async (event) => {
                event.preventDefault();
                const formElement = event.currentTarget;
                const values = Object.fromEntries(new FormData(formElement));
                await api("/api/admin/accounts", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...values,
                    source: "LOCAL",
                    validFrom: values.validFrom || undefined,
                    validUntil: values.validUntil || undefined,
                  }),
                })
                  .then(async () => {
                    formElement.reset();
                    await loadAccounts();
                  })
                  .catch((error) => onError(error.message));
              }}
            >
              <h3>{t("Ajouter un administrateur local")}</h3>
              <input
                name="displayName"
                placeholder={t("Nom affiché")}
                required
              />
              <input name="username" placeholder={t("Identifiant")} required />
              <input
                name="password"
                type="password"
                minLength={14}
                placeholder={t("Mot de passe fort")}
                required
              />
              <textarea
                name="justification"
                minLength={3}
                maxLength={500}
                placeholder={t("Justification du privilège")}
                required
              />
              <label>
                {t("Début facultatif (vide = immédiat)")}
                <input name="validFrom" type="datetime-local" />
              </label>
              <label>
                {t("Expiration facultative (vide = permanent)")}
                <input name="validUntil" type="datetime-local" />
              </label>
              <button className="primary">{t("Ajouter")}</button>
            </form>
            <div className="administrator-grant-card directory-admin-grant">
              <h3>{t("Ajouter un utilisateur Active Directory")}</h3>
              <label>
                {t(
                  "Rechercher un utilisateur Active Directory",
                  "Search for an Active Directory user",
                )}
                <input
                  value={directoryQuery}
                  onChange={(event) => setDirectoryQuery(event.target.value)}
                  placeholder={t(
                    "Nom, identifiant ou e-mail",
                    "Name, username or email",
                  )}
                />
              </label>
              <label>
                {t("Justification du privilège")}
                <textarea
                  value={directoryAdminJustification}
                  onChange={(event) =>
                    setDirectoryAdminJustification(event.target.value)
                  }
                  minLength={3}
                  maxLength={500}
                  placeholder={t("Motif de cet accès administrateur")}
                  required
                />
              </label>
              <label>
                {t("Début facultatif (vide = immédiat)")}
                <input
                  type="datetime-local"
                  value={directoryAdminValidFrom}
                  onChange={(event) =>
                    setDirectoryAdminValidFrom(event.target.value)
                  }
                />
              </label>
              <label>
                {t("Expiration facultative (vide = permanent)")}
                <input
                  type="datetime-local"
                  value={directoryAdminValidUntil}
                  onChange={(event) =>
                    setDirectoryAdminValidUntil(event.target.value)
                  }
                />
              </label>
              <div className="directory-user-results">
                {directoryUsers.map((user) => (
                  <button
                    type="button"
                    key={user.username}
                    className={
                      selectedDirectoryUser?.username === user.username
                        ? "selected"
                        : ""
                    }
                    aria-pressed={
                      selectedDirectoryUser?.username === user.username
                    }
                    onClick={() => setSelectedDirectoryUser(user)}
                  >
                    <strong>{user.displayName}</strong>
                    <small>{user.email || user.username}</small>
                  </button>
                ))}
              </div>
              <p className="directory-search-status" aria-live="polite">
                {directoryUsersLoading
                  ? t("Recherche en cours…")
                  : directoryQuery.trim().length >= 2 && !directoryUsers.length
                    ? t("Aucun utilisateur AD trouvé.")
                    : directoryQuery.trim().length < 2
                      ? t("Saisissez au moins deux caractères.")
                      : ""}
              </p>
              <button
                type="button"
                className="primary administrator-add-button"
                disabled={administratorGrantPending !== null}
                onClick={() => void addDirectoryAdministrator()}
              >
                <Icon name="add" />
                {" "}
                {administratorGrantPending === "user"
                  ? t("Ajout en cours…")
                  : t("Ajouter l’utilisateur sélectionné")}
              </button>
            </div>
            <div className="administrator-grant-card directory-admin-grant">
              <h3>{t("Ajouter un groupe Active Directory")}</h3>
              <p className="retention-note">
                {t(
                  "Tous les membres détectés de ce groupe disposeront des droits administratifs complets.",
                )}
              </p>
              <label>
                {t("Rechercher un groupe AD")}
                <input
                  value={adminGroupQuery}
                  onChange={(event) => setAdminGroupQuery(event.target.value)}
                  placeholder={t("Nom du groupe")}
                />
              </label>
              <label>
                {t("Justification du privilège")}
                <textarea
                  value={groupAdminJustification}
                  onChange={(event) =>
                    setGroupAdminJustification(event.target.value)
                  }
                  minLength={3}
                  maxLength={500}
                  placeholder={t("Motif de cet accès administrateur")}
                  required
                />
              </label>
              <label>
                {t("Début facultatif (vide = immédiat)")}
                <input
                  type="datetime-local"
                  value={groupAdminValidFrom}
                  onChange={(event) =>
                    setGroupAdminValidFrom(event.target.value)
                  }
                />
              </label>
              <label>
                {t("Expiration facultative (vide = permanent)")}
                <input
                  type="datetime-local"
                  value={groupAdminValidUntil}
                  onChange={(event) =>
                    setGroupAdminValidUntil(event.target.value)
                  }
                />
              </label>
              <div className="directory-user-results">
                {adminGroupSuggestions.map((group) => (
                  <button
                    type="button"
                    key={`${group.connectionId}:${group.distinguishedName}`}
                    className={
                      selectedAdminGroup?.distinguishedName ===
                      group.distinguishedName
                        ? "selected"
                        : ""
                    }
                    aria-pressed={
                      selectedAdminGroup?.distinguishedName ===
                      group.distinguishedName
                    }
                    onClick={() => setSelectedAdminGroup(group)}
                  >
                    <strong>{group.name}</strong>
                    <small>{group.distinguishedName}</small>
                    <small>
                      {group.memberCount} {t("membre(s)")}
                    </small>
                  </button>
                ))}
              </div>
              <p className="directory-search-status" aria-live="polite">
                {adminGroupsLoading
                  ? t("Recherche en cours…")
                  : adminGroupQuery.trim().length >= 2 &&
                      !adminGroupSuggestions.length
                    ? t("Aucun groupe AD trouvé.")
                    : adminGroupQuery.trim().length < 2
                      ? t("Saisissez au moins deux caractères.")
                      : ""}
              </p>
              <button
                type="button"
                className="primary administrator-add-button"
                disabled={administratorGrantPending !== null}
                onClick={() => void addDirectoryAdministratorGroup()}
              >
                <Icon name="add" />
                {" "}
                {administratorGrantPending === "group"
                  ? t("Ajout en cours…")
                  : t("Ajouter le groupe sélectionné")}
              </button>
              <div className="admin-account-list">
                {adminGroups.map((group) => (
                  <div key={group.id}>
                    <span>
                      <strong>{group.name}</strong>
                      <small>{group.distinguishedName}</small>
                      <small>{group.justification}</small>
                      <small>
                        {t("Dernière utilisation")}:{" "}
                        {group.lastAuthorizedAt
                          ? new Date(group.lastAuthorizedAt).toLocaleString()
                          : "—"}{" "}
                        · {t("Revue avant")}:{" "}
                        {group.reviewDueAt
                          ? new Date(group.reviewDueAt).toLocaleDateString()
                          : "—"}{" "}
                        · {t("Expiration")}:{" "}
                        {group.validUntil
                          ? new Date(group.validUntil).toLocaleString()
                          : t("Sans expiration")}
                      </small>
                    </span>
                    <div className="administrator-row-actions">
                      <button
                        onClick={() =>
                          api(`/api/admin/accounts/groups/${group.id}/review`, {
                            method: "PUT",
                          })
                            .then(loadAdminGroups)
                            .catch((error) => onError(error.message))
                        }
                      >
                        {t("Recertifier")}
                      </button>
                      <button
                        className="danger"
                        onClick={async () => {
                          if (
                            !(await confirmAction(
                              t(
                                "Retirer les droits administratifs de ce groupe AD ?",
                              ),
                            ))
                          )
                            return;
                          await api(`/api/admin/accounts/groups/${group.id}`, {
                            method: "DELETE",
                          })
                            .then(loadAdminGroups)
                            .catch((error) => onError(error.message));
                        }}
                      >
                        {t("Supprimer")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="administrator-sessions">
            <h3>{t("Sessions administrateur actives")}</h3>
            {adminSessions.map((session) => (
              <div key={session.id}>
                <span>
                  <strong>{session.adminAccount.displayName}</strong>
                  <small>
                    {session.adminAccount.username} ·{" "}
                    {deviceLabel(session.userAgent)} · {t("Adresse IP")}:{" "}
                    {session.sourceIp || "—"} · {t("Dernière utilisation")}:{" "}
                    {new Date(session.lastUsedAt).toLocaleString()} ·{" "}
                    {t("Expiration")}:{" "}
                    {new Date(session.expiresAt).toLocaleString()}
                  </small>
                </span>
                <button
                  className="danger"
                  onClick={() =>
                    api(`/api/admin/accounts/sessions/${session.id}`, {
                      method: "DELETE",
                    })
                      .then(() =>
                        setAdminSessions((current) =>
                          current.filter((item) => item.id !== session.id),
                        ),
                      )
                      .catch((error) => onError(error.message))
                  }
                >
                  {t("Révoquer")}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      {section === "advanced" && (
        <ReviewTicketEmailSettings locale={locale} onNotice={onNotice} />
      )}
      {section === "advanced" && (
        <form
          className="admin-form"
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              await api(`/api/admin/settings/${key}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(JSON.parse(value)),
              });
              onNotice(t("Paramètre enregistré."));
            } catch (error) {
              onError((error as Error).message);
            }
          }}
        >
          <label>
            {t("Clé")}
            <input
              value={key}
              onChange={(event) => setKey(event.target.value)}
            />
          </label>
          <label>
            {t("Valeur JSON")}
            <textarea
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
          <button className="primary">{t("Enregistrer")}</button>
        </form>
      )}
    </>
  );
}
