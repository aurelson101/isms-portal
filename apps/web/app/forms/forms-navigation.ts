export const formsNavigationEvent = "isms:forms-navigation";
export type FormLocation = {
  kind: "home" | "form" | "new" | "fr" | "en";
  id?: string;
  view?: string;
};
const views = ["edit", "results", "preview", "delivery", "email"];

export function readFormLocation(
  state: unknown = window.history.state,
): FormLocation {
  if (!state || typeof state !== "object") return { kind: "home" };
  const data = (state as Record<string, unknown>).ismsForms;
  if (!data || typeof data !== "object") return { kind: "home" };
  const item = data as Record<string, unknown>;
  if (
    item.scope !== window.location.pathname ||
    !["home", "form", "new", "fr", "en"].includes(String(item.kind))
  )
    return { kind: "home" };
  if (
    item.kind === "form" &&
    (typeof item.id !== "string" || !/^[a-f0-9-]{36}$/u.test(item.id))
  )
    return { kind: "home" };
  return {
    kind: item.kind as FormLocation["kind"],
    ...(item.kind === "form" ? { id: item.id as string } : {}),
    ...(views.includes(String(item.view)) ? { view: item.view as string } : {}),
  };
}
export function writeFormLocation(location: FormLocation, replace = false) {
  const state = {
    ...(window.history.state ?? {}),
    ismsForms: { ...location, scope: window.location.pathname },
  };
  if (replace) window.history.replaceState(state, "");
  else window.history.pushState(state, "");
}
export function requestFormsNavigation(action: "home" | "leave") {
  return window.dispatchEvent(
    new CustomEvent(formsNavigationEvent, { cancelable: true, detail: action }),
  );
}
export function pushManagementSection(hash: string) {
  if (window.location.hash === hash) return;
  const state = { ...(window.history.state ?? {}) };
  delete state.ismsForms;
  window.history.pushState(state, "", hash);
}
