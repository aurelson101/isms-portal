"use client";
import { useEffect, useRef, useState } from "react";
import { translate } from "../i18n/translate";
import { request, type FormLocale } from "./forms-client";
import { searchText } from "./forms-insights";

type Group = {
  connectionId: string;
  distinguishedName: string;
  name: string;
  email?: string | null;
};
type User = { username: string; displayName: string; email: string | null };
type GroupMember = User & { email: string };
export function RecipientSearch({
  locale,
  selected,
  onAdd,
  onRemove,
}: {
  locale: FormLocale;
  selected: string[];
  onAdd: (emails: string[]) => void;
  onRemove: (email: string) => void;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<User[] | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupPreview, setGroupPreview] = useState<{
    name: string;
    members: GroupMember[];
  } | null>(null);
  const groupEmails = groupPreview?.members.map(({ email }) => email) ?? [];
  const [groupError, setGroupError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const search = async () => {
    if (busy || query.trim().length < 2) return;
    const current = ++generation.current;
    setBusy(true);
    setError("");
    setGroupError("");
    setGroups([]);
    setGroupPreview(null);
    try {
      const [people, lists] = await Promise.allSettled([
        request<User[]>(
          `admin/forms/recipients?q=${encodeURIComponent(query.trim())}`,
        ),
        request<Group[]>(
          `admin/forms/recipient-groups?q=${encodeURIComponent(query.trim())}`,
        ),
      ]);
      if (current !== generation.current) return;
      if (lists.status === "fulfilled") setGroups(lists.value);
      else
        setGroupError(
          t(
            "La recherche des groupes a échoué. Réessayez.",
            "Group search failed. Please retry.",
          ),
        );
      if (people.status === "rejected") {
        setUsers([]);
        throw people.reason;
      }
      const found = people.value;
      if (current !== generation.current) return;
      const unique = new Map<string, User>();
      for (const user of found)
        if (user.email)
          unique.set(user.email.trim().toLowerCase(), {
            ...user,
            email: user.email.trim().toLowerCase(),
          });
      setUsers(
        [...unique.values()].sort((a, b) => {
          const rank = (user: User) =>
            [user.email, user.username, user.displayName].some(
              (value) => searchText(value ?? "") === searchText(query),
            )
              ? 0
              : 1;
          return (
            rank(a) - rank(b) ||
            a.displayName.localeCompare(b.displayName, locale)
          );
        }),
      );
    } catch (e) {
      if (current === generation.current) setError((e as Error).message);
    } finally {
      if (current === generation.current) setBusy(false);
    }
  };
  return (
    <section className="forms-recipient-search" aria-busy={busy}>
      <div className="form-toolbar forms-search-toolbar">
        <label>
          {t("Rechercher dans l’annuaire", "Search directory")}
          <input
            type="search"
            maxLength={120}
            value={query}
            placeholder={t(
              "Nom, identifiant ou e-mail",
              "Name, username or email",
            )}
            onChange={(e) => {
              generation.current++;
              setQuery(e.target.value);
              setUsers(null);
              setGroups([]);
              setGroupPreview(null);
              setGroupError("");
              setBusy(false);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void search();
              }
            }}
          />
        </label>
        <button
          disabled={busy || query.trim().length < 2}
          onClick={() => void search()}
        >
          {busy
            ? t("Recherche en cours…", "Searching…")
            : t("Rechercher", "Search")}
        </button>
      </div>
      <p className="forms-search-hint">
        {t(
          "20 résultats maximum. Précisez le nom ou l’adresse si la personne est absente.",
          "Up to 20 results. Refine the name or email if the person is missing.",
        )}
      </p>
      {error && <p role="alert">{error}</p>}
      {groupError && <p role="alert">{groupError}</p>}
      {groups.length > 0 && (
        <section className="forms-directory-groups">
          <h3>
            {t(
              "Groupes et listes de distribution",
              "Groups and distribution lists",
            )}
          </h3>
          <p>
            {t(
              "Affichez les membres puis ajoutez leurs adresses individuelles. La liste est figée à l’ajout ; aucun message n’est envoyé au groupe lui-même.",
              "Preview members, then add their individual addresses. Membership is captured when added; no message is sent to the group address.",
            )}
          </p>
          <div className="forms-recipient-results">
            {groups.map((group) => (
              <div
                className="form-toolbar"
                key={`${group.connectionId}:${group.distinguishedName}`}
              >
                <span>
                  <strong>{group.name}</strong>
                  <small>{group.email}</small>
                </span>
                <button
                  disabled={busy}
                  onClick={async () => {
                    const current = ++generation.current;
                    setBusy(true);
                    setError("");
                    setGroupPreview(null);
                    try {
                      const result = await request<{
                        emails: string[];
                        members?: GroupMember[];
                      }>("admin/forms/recipient-group-members", "POST", {
                        connectionId: group.connectionId,
                        distinguishedName: group.distinguishedName,
                      });
                      if (current === generation.current)
                        setGroupPreview({
                          name: group.name,
                          members: (
                            result.members ??
                            result.emails.map((email) => ({
                              email,
                              username: "",
                              displayName: "",
                            }))
                          )
                            .slice()
                            .sort((a, b) =>
                              (
                                a.displayName ||
                                a.username ||
                                a.email
                              ).localeCompare(
                                b.displayName || b.username || b.email,
                                locale,
                              ),
                            ),
                        });
                    } catch (e) {
                      if (current === generation.current)
                        setError((e as Error).message);
                    } finally {
                      if (current === generation.current) setBusy(false);
                    }
                  }}
                >
                  {t("Voir les membres", "Preview members")} — {group.name}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      {groupPreview && (
        <section className="form-question">
          <h3>
            {groupPreview.name} — {groupEmails.length}{" "}
            {t("destinataire(s)", "recipient(s)")}
          </h3>
          <ul className="forms-recipient-results">
            {groupPreview.members.map(({ email, displayName, username }) => (
              <li key={email}>
                <label className="form-choice">
                  <input
                    type="checkbox"
                    checked={selected.includes(email)}
                    disabled={
                      busy ||
                      (!selected.includes(email) && selected.length >= 200)
                    }
                    onChange={(event) =>
                      event.target.checked ? onAdd([email]) : onRemove(email)
                    }
                  />
                  <span>
                    <strong>{displayName || username || email}</strong>
                    {(displayName || username) && <small>{email}</small>}
                    {username && username !== email && displayName && (
                      <small>{username}</small>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {!groupEmails.length && (
            <p>
              {t(
                "Aucun membre actif avec une adresse e-mail n’a été trouvé.",
                "No active member with an email address was found.",
              )}
            </p>
          )}
          <button
            disabled={
              busy ||
              !groupEmails.some((email) => !selected.includes(email)) ||
              new Set([...selected, ...groupEmails]).size > 200
            }
            onClick={() => onAdd(groupEmails)}
          >
            {t("Ajouter les membres", "Add members")}
          </button>
          <p>
            {t(
              "200 destinataires maximum, doublons exclus. Les groupes imbriqués suivent la configuration de l’annuaire.",
              "Maximum 200 recipients, excluding duplicates. Nested groups follow the directory configuration.",
            )}
          </p>
        </section>
      )}

      {users !== null && (
        <>
          <div className="form-toolbar">
            <span role="status">
              {users.length} {t("résultats", "results")}
            </span>
            <button
              disabled={!users.some((user) => !selected.includes(user.email!))}
              onClick={() => onAdd(users.map((user) => user.email!))}
            >
              {t("Ajouter les résultats", "Add results")}
            </button>
            <button
              onClick={() => {
                generation.current++;
                setQuery("");
                setUsers(null);
                setGroups([]);
                setGroupPreview(null);
                setGroupError("");
                setBusy(false);
                setError("");
              }}
            >
              {t("Effacer", "Clear")}
            </button>
          </div>
          {!users.length && (
            <p>
              {t(
                "Aucune personne avec une adresse e-mail. Affinez votre recherche.",
                "No person with an email address. Refine your search.",
              )}
            </p>
          )}
          <div
            className="forms-recipient-results"
            aria-label={t("Résultats de l’annuaire", "Directory results")}
          >
            {users.map((user) => (
              <label className="form-choice" key={user.email!}>
                <input
                  type="checkbox"
                  checked={selected.includes(user.email!)}
                  onChange={(e) =>
                    e.target.checked
                      ? onAdd([user.email!])
                      : onRemove(user.email!)
                  }
                />
                <span>
                  <strong>{user.displayName || user.username}</strong>
                  <small>{user.email}</small>
                </span>
              </label>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
