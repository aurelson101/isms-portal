import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import ApprovalValidity from "./approval-validity";

const render = (expiresAt: string | null) =>
  renderToStaticMarkup(
    createElement(ApprovalValidity, { expiresAt, locale: "en" }),
  );

describe("approval validity", () => {
  it("tells whether the approval can still be used", () => {
    expect(render("2999-01-02T00:00:00.000Z")).toContain(
      "Usable until 2999-01-02",
    );
    expect(render("2000-01-01T00:00:00.000Z")).toContain("Expired");
    expect(render(null)).toBe("");
  });
});
