import { describe, expect, it } from "vitest";
import { createIcon, hasIcon, icon, iconMarkup, listIcons, registerIcons, unregisterIcon } from "@gausszhou/litegui-components";

describe("Icons", () => {
  it("renders a registered icon as an SVG string", () => {
    const markup = icon("plus", { size: 20, className: "my-icon", title: "添加" });

    expect(markup).toContain("<svg");
    expect(markup).toContain('width="20px"');
    expect(markup).toContain('height="20px"');
    expect(markup).toContain("lg-icon my-icon");
    expect(markup).toContain('role="img"');
    expect(markup).toContain("<title>添加</title>");
    expect(markup).toContain("M12 5v14");
  });

  it("returns an empty string for unknown icons", () => {
    expect(hasIcon("does-not-exist")).toBe(false);
    expect(icon("does-not-exist")).toBe("");
  });

  it("supports registering and overriding icons", () => {
    registerIcons({ cube: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/>' });
    expect(hasIcon("cube")).toBe(true);
    expect(icon("cube")).toContain("M12 2l9 5v10");

    registerIcons({ plus: '<path d="M0 0h1"/>' });
    expect(icon("plus")).toContain("M0 0h1");
    registerIcons({ plus: BASE_PLUS });

    expect(unregisterIcon("cube")).toBe(true);
    expect(hasIcon("cube")).toBe(false);
  });

  it("creates an SVG element for DOM mounting", () => {
    const svg = createIcon("check", { size: 18, className: "tick" });

    expect(svg.tagName.toLowerCase()).toBe("svg");
    expect(svg.getAttribute("width")).toBe("18px");
    expect(svg.classList.contains("tick")).toBe(true);
    expect(svg.querySelector("path")).toBeTruthy();
  });

  it("returns a fallback svg element for missing icons", () => {
    const svg = createIcon("nope", { size: 12 });

    expect(svg.getAttribute("class")).toContain("lg-icon--missing");
    expect(svg.getAttribute("width")).toBe("12px");
  });

  it("lists the bundled icon names", () => {
    const names = listIcons();

    expect(names).toContain("plus");
    expect(names).toContain("chevron-down");
    expect(names.length).toBeGreaterThan(30);
  });
});

const BASE_PLUS = '<path d="M12 5v14M5 12h14"/>';

describe("iconMarkup alias", () => {
  it("is the same implementation as icon()", () => {
    expect(iconMarkup("close")).toBe(icon("close"));
  });
});