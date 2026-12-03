import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  formsNavigationEvent,
  pushManagementSection,
  readFormLocation,
  requestFormsNavigation,
  writeFormLocation,
} from "./forms-navigation";

let state: Record<string, unknown>;
let location: { pathname: string; hash: string };
let events: EventTarget;
beforeEach(() => {
  state = { portalState: "keep" };
  location = { pathname: "/admin", hash: "#forms" };
  events = new EventTarget();
  const history = {
    get state() {
      return state;
    },
    pushState: (
      next: Record<string, unknown>,
      _unused: string,
      url?: string,
    ) => {
      state = next;
      if (url) location.hash = url;
    },
    replaceState: (next: Record<string, unknown>) => {
      state = next;
    },
  };
  vi.stubGlobal("window", {
    location,
    history,
    dispatchEvent: (event: Event) => events.dispatchEvent(event),
  });
});
afterEach(() => vi.unstubAllGlobals());
it("keeps portal history metadata and stores only validated form references", () => {
  writeFormLocation({
    kind: "form",
    id: "00000000-0000-0000-0000-000000000001",
    view: "results",
  });
  expect(state.portalState).toBe("keep");
  expect(readFormLocation()).toEqual({
    kind: "form",
    id: "00000000-0000-0000-0000-000000000001",
    view: "results",
  });
  expect(
    readFormLocation({
      ismsForms: { scope: "/admin", kind: "form", id: "../../settings" },
    }),
  ).toEqual({ kind: "home" });
  location.pathname = "/moderator";
  expect(readFormLocation()).toEqual({ kind: "home" });
});
it("drops form references only from the next section entry", () => {
  writeFormLocation({ kind: "fr", view: "edit" });
  const previous = state;
  pushManagementSection("#profile");
  expect(state.ismsForms).toBeUndefined();
  expect(previous.ismsForms).toMatchObject({ kind: "fr" });
  expect(state.portalState).toBe("keep");
});
it("lets the editor prevent menu navigation when changes must be preserved", () => {
  events.addEventListener(formsNavigationEvent, (event) =>
    event.preventDefault(),
  );
  expect(requestFormsNavigation("home")).toBe(false);
  expect(requestFormsNavigation("leave")).toBe(false);
});
