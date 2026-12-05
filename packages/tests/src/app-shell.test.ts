import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "../../..");
const APPS_DIR = join(ROOT, "apps");

/** 各应用的显示名：标题统一为 `LiteGUI - <name>`。 */
const DISPLAY_NAMES: Record<string, string> = {
  anicraft: "AniCraft",
  blender: "Blender",
  cadcraft: "CADCraft",
  deckcraft: "DeckCraft",
  designcraft: "DesignCraft",
  effectcraft: "EffectCraft",
  figcraft: "FigCraft",
  filmcraft: "FilmCraft",
  gridcraft: "GridCraft",
  lightcraft: "LightCraft",
  materialcraft: "MaterialCraft",
  pdfcraft: "PdfCraft",
  photocraft: "Photocraft",
  soundcraft: "SoundCraft",
  texturecraft: "TextureCraft",
  vectorcraft: "VectorCraft",
  vscode: "VS Code",
  wordcraft: "WordCraft"
};

const slugs = readdirSync(APPS_DIR).filter((entry) => existsSync(join(APPS_DIR, entry, "index.html")));

describe("应用壳（title / favicon）", () => {
  it("覆盖全部应用目录", () => {
    expect(slugs.sort()).toEqual(Object.keys(DISPLAY_NAMES).sort());
  });

  it.each(slugs)("%s 的标题是 `LiteGUI - <name>`", (slug) => {
    const html = readFileSync(join(APPS_DIR, slug, "index.html"), "utf-8");
    const titles = [...html.matchAll(/<title>([^<]*)<\/title>/g)].map((match) => match[1]);
    expect(titles).toHaveLength(1);
    expect(titles[0]).toBe(`LiteGUI - ${DISPLAY_NAMES[slug]}`);
  });

  it.each(slugs)("%s 的 favicon 指向本应用的 SVG", (slug) => {
    const html = readFileSync(join(APPS_DIR, slug, "index.html"), "utf-8");
    const icons = [...html.matchAll(/<link[^>]*rel="icon"[^>]*>/g)].map((match) => match[0]);
    expect(icons).toHaveLength(1);
    expect(icons[0]).toContain('type="image/svg+xml"');
    expect(icons[0]).toContain('href="./favicon.svg"');

    const iconPath = join(APPS_DIR, slug, "public", "favicon.svg");
    expect(existsSync(iconPath), `${iconPath} 不存在`).toBe(true);
    const svg = readFileSync(iconPath, "utf-8");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain("viewBox=");
  });

  it("每个应用的图标互不相同", () => {
    const svgs = slugs.map((slug) => readFileSync(join(APPS_DIR, slug, "public", "favicon.svg"), "utf-8"));
    expect(new Set(svgs).size).toBe(slugs.length);
  });
});
