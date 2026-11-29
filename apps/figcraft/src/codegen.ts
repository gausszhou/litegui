/**
 * FigCraft 的代码与图片导出。
 *
 * SVG 导出遍历一份离屏渲染的真实 DOM：读取浏览器已经排版好的盒子、文字行盒和填充，
 * 拍平成 SVG 图元。自动布局、Hug 尺寸、换行位置与画布上完全一致；PNG 由 SVG 栅格化。
 */

import { FONT_STACK, TYPE_LABEL, resolveFill, type DocNode, type FigDocument, type Fill } from "./model";
import { backgroundCss, esc, renderNode } from "./render";

function num(value: number): string {
  return `${Math.round(value * 100) / 100}`;
}

function colorAttr(value: string): string {
  return value.replace(/"/g, "'");
}

function parseColor(value: string): { color: string; opacity: number } | null {
  const match = value.match(/^rgba?\(([^)]+)\)$/);
  if (!match) {
    if (value && value !== "transparent") return { color: value, opacity: 1 };
    return null;
  }
  const parts = match[1].split(",").map(part => part.trim());
  const [r, g, b] = parts;
  const alpha = parts[3] === undefined ? 1 : Number(parts[3]);
  if (!alpha) return null;
  return { color: `rgb(${r}, ${g}, ${b})`, opacity: alpha };
}

function splitGradientBody(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of body) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts.filter(part => !/^(\d+(\.\d+)?)(deg|turn|rad)$/.test(part) && !part.startsWith("to "));
}

function linearGradientMarkup(id: string, value: string): string {
  const match = value.match(/^linear-gradient\((.*)\)$/);
  if (!match) return "";
  const angle = Number(match[1].match(/(\d+(?:\.\d+)?)deg/)?.[1] ?? 180);
  const stops = splitGradientBody(match[1])
    .map(part => {
      const color = part.match(/(rgba?\([^)]+\)|#[0-9a-fA-F]{3,8})/)?.[1];
      const offset = part.match(/(\d+(?:\.\d+)?)%/)?.[1] ?? "0";
      return color ? `<stop offset="${offset}%" stop-color="${colorAttr(color)}"/>` : "";
    })
    .filter(Boolean)
    .join("");
  if (!stops) return "";
  const rad = (angle * Math.PI) / 180;
  const x1 = 0.5 - Math.sin(rad) / 2;
  const y1 = 0.5 + Math.cos(rad) / 2;
  const x2 = 0.5 + Math.sin(rad) / 2;
  const y2 = 0.5 - Math.cos(rad) / 2;
  return `<linearGradient id="${id}" x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}">${stops}</linearGradient>`;
}

function rotationOf(element: HTMLElement): number {
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === "none") return 0;
  const matrix = transform.match(/matrix\(([^)]+)\)/);
  if (!matrix) return 0;
  const values = matrix[1].split(",").map(Number);
  return (Math.atan2(values[1], values[0]) * 180) / Math.PI;
}

interface TextLine {
  text: string;
  x: number;
  top: number;
  height: number;
}

function measureLines(element: HTMLElement, frameBox: DOMRect): TextLine[] {
  const content = element.querySelector<HTMLElement>(".fc-text-content") ?? element;
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const lines: TextLine[] = [];
  let node = walker.nextNode();
  while (node) {
    const text = node.textContent ?? "";
    for (let index = 0; index < text.length; index += 1) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      for (const rect of Array.from(range.getClientRects())) {
        if (!rect.width && !rect.height) continue;
        const top = rect.top - frameBox.top;
        const line = lines.find(item => Math.abs(item.top - top) < 2);
        if (line) line.text += text[index];
        else lines.push({ text: text[index], x: rect.left - frameBox.left, top, height: rect.height });
      }
    }
    node = walker.nextNode();
  }
  return lines.filter(line => line.text.trim().length > 0);
}

function textMarkup(element: HTMLElement, frameBox: DOMRect): string {
  const style = getComputedStyle(element);
  const fontSize = parseFloat(style.fontSize) || 16;
  const family = (style.fontFamily || FONT_STACK).replace(/"/g, "'");
  const weight = style.fontWeight || "400";
  const letterSpacing = style.letterSpacing === "normal" ? "0" : style.letterSpacing;
  const color = parseColor(style.color);
  if (!color) return "";
  return measureLines(element, frameBox)
    .map(line => {
      const baseline = line.top + (line.height - fontSize) / 2 + fontSize * 0.82;
      return `<text x="${num(line.x)}" y="${num(baseline)}" font-family="${esc(family)}" font-size="${num(
        fontSize
      )}" font-weight="${weight}" letter-spacing="${letterSpacing}" fill="${colorAttr(color.color)}" fill-opacity="${color.opacity}">${esc(
        line.text
      )}</text>`;
    })
    .join("");
}

function shadowFilter(defs: string[], element: HTMLElement, index: number): string {
  const shadow = getComputedStyle(element).boxShadow;
  if (!shadow || shadow === "none" || shadow.includes("inset")) return "";
  const match = shadow.match(/(rgba?\([^)]+\)|#[0-9a-fA-F]{3,8})\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+(-?[\d.]+)px)?/);
  if (!match) return "";
  const color = parseColor(match[1]);
  if (!color) return "";
  const id = `shadow-${index}`;
  defs.push(
    `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${match[2]}" dy="${match[3]}" stdDeviation="${Number(
      match[4]
    ) / 2}" flood-color="${colorAttr(color.color)}" flood-opacity="${color.opacity}"/></filter>`
  );
  return ` filter="url(#${id})"`;
}

function svgGroup(local: { x: number; y: number; width: number; height: number }, rotation: number, inner: string, extra = ""): string {
  const translate = `translate(${num(local.x)} ${num(local.y)})`;
  const transform = rotation
    ? `${translate} rotate(${num(rotation)} ${num(local.width / 2)} ${num(local.height / 2)})`
    : translate;
  return `<g transform="${transform}"${extra}>${inner}</g>`;
}

/** 把一个画板导出成独立 SVG。 */
export function frameToSvg(doc: FigDocument, frame: DocNode, scale = 1): string {
  const holder = document.createElement("div");
  holder.className = "fc-export-holder";
  holder.style.cssText = "position:fixed;left:-100000px;top:0;pointer-events:none;opacity:0";
  const frameEl = renderNode(doc, frame, { mode: "presentation", identify: true });
  frameEl.style.left = "0";
  frameEl.style.top = "0";
  holder.appendChild(frameEl);
  document.body.appendChild(holder);

  try {
    const frameBox = frameEl.getBoundingClientRect();
    const width = frameBox.width;
    const height = frameBox.height;
    const defs: string[] = [];
    const body: string[] = [];
    const elements = [frameEl, ...Array.from(frameEl.querySelectorAll<HTMLElement>("[data-node-id]"))];

    // 画板自身背景铺底。
    const frameStyle = getComputedStyle(frameEl);
    const frameColor = parseColor(frameStyle.backgroundColor);
    if (frameColor) {
      body.push(
        `<rect width="${num(width)}" height="${num(height)}" rx="${num(parseFloat(frameStyle.borderTopLeftRadius) || 0)}" fill="${colorAttr(
          frameColor.color
        )}" fill-opacity="${frameColor.opacity}"/>`
      );
    }

    let shadowIndex = 0;
    for (const element of elements) {
      if (element === frameEl) continue;
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const local = {
        x: rect.left - frameBox.left,
        y: rect.top - frameBox.top,
        width: rect.width,
        height: rect.height
      };
      const type = element.dataset.nodeType ?? "rect";
      const rotation = rotationOf(element);
      const opacity = parseFloat(style.opacity);
      const groupAttrs = opacity < 1 ? ` opacity="${opacity}"` : "";

      if (type === "text") {
        // 文本行坐标已经是画板绝对坐标，不能再叠加节点自身位移。
        const rotate = rotation
          ? ` transform="rotate(${num(rotation)} ${num(local.x + local.width / 2)} ${num(local.y + local.height / 2)})"`
          : "";
        body.push(`<g${rotate}${groupAttrs}>${textMarkup(element, frameBox)}</g>`);
        continue;
      }

      if (type === "vector") {
        const svg = element.querySelector<SVGSVGElement>("svg");
        if (svg) {
          const viewBox = svg.viewBox.baseVal;
          const vbWidth = viewBox.width || local.width;
          const vbHeight = viewBox.height || local.height;
          const scaleX = local.width / Math.max(vbWidth, 1);
          const scaleY = local.height / Math.max(vbHeight, 1);
          const inner = `<g transform="scale(${num(scaleX)} ${num(scaleY)})">${svg.innerHTML}</g>`;
          body.push(svgGroup(local, rotation, inner, groupAttrs));
        }
        continue;
      }

      if (type === "line") {
        const stroke = parseColor(style.backgroundColor) ?? { color: "#111111", opacity: 1 };
        body.push(
          `<line x1="${num(local.x)}" y1="${num(local.y + local.height / 2)}" x2="${num(local.x + local.width)}" y2="${num(
            local.y + local.height / 2
          )}" stroke="${colorAttr(stroke.color)}" stroke-opacity="${stroke.opacity}" stroke-width="${Math.max(
            1,
            local.height
          )}"${rotation ? ` transform="rotate(${num(rotation)} ${num(local.x)} ${num(local.y)})"` : ""}/>`
        );
        continue;
      }

      // 容器 / 形状：背景（纯色或渐变）+ 内描边 + 投影。
      const backgroundImage = style.backgroundImage;
      const background = parseColor(style.backgroundColor);
      const radius = nodeRadius(style, local, type);
      let shape = "";
      if (backgroundImage && backgroundImage.includes("gradient")) {
        const id = `fill-${shadowIndex}`;
        const markup = linearGradientMarkup(id, backgroundImage);
        if (markup) {
          defs.push(markup);
          shape = shapeElement(local, type, radius, `url(#${id})`);
        }
      }
      if (!shape && background) {
        shape = shapeElement(local, type, radius, colorAttr(background.color));
      }
      const borderWidth = parseFloat(style.borderTopWidth) || 0;
      const borderColor = parseColor(style.borderTopColor);
      const border =
        borderWidth > 0 && borderColor
          ? `<rect x="${num(borderWidth / 2)}" y="${num(borderWidth / 2)}" width="${num(local.width - borderWidth)}" height="${num(
              local.height - borderWidth
            )}" rx="${num(Math.max(0, radius - borderWidth / 2))}" fill="none" stroke="${colorAttr(
              borderColor.color
            )}" stroke-opacity="${borderColor.opacity}" stroke-width="${num(borderWidth)}"/>`
          : "";
      const filter = shadowFilter(defs, element, shadowIndex);
      shadowIndex += 1;
      if (shape || border) body.push(svgGroup(local, rotation, shape + border, `${filter}${groupAttrs}`));
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width * scale)}" height="${num(height * scale)}" viewBox="0 0 ${num(
      width
    )} ${num(height)}"><defs>${defs.join("")}</defs>${body.join("")}</svg>`;
  } finally {
    holder.remove();
  }
}

function shapeElement(
  box: { width: number; height: number },
  type: string,
  radius: number,
  fill: string
): string {
  if (type === "ellipse") {
    return `<ellipse cx="${num(box.width / 2)}" cy="${num(box.height / 2)}" rx="${num(box.width / 2)}" ry="${num(
      box.height / 2
    )}" fill="${fill}"/>`;
  }
  return `<rect width="${num(box.width)}" height="${num(box.height)}" rx="${num(radius)}" fill="${fill}"/>`;
}

function nodeRadius(style: CSSStyleDeclaration, local: { width: number; height: number }, type: string): number {
  const radius = parseFloat(style.borderTopLeftRadius) || 0;
  if (type === "ellipse") return Math.min(local.width, local.height) / 2;
  return radius;
}

export function downloadText(filename: string, text: string, type = "text/plain"): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function downloadPng(svg: string, filename: string, width: number, height: number, scale = 2): Promise<void> {
  const image = new Image();
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("SVG 栅格化失败"));
    image.src = url;
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("无法创建 Canvas 上下文");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  const anchor = document.createElement("a");
  anchor.href = canvas.toDataURL("image/png");
  anchor.download = filename;
  anchor.click();
}

/* ------------------------------------------------------------------ */
/* Dev Mode：CSS / HTML / React / Tailwind 代码                          */
/* ------------------------------------------------------------------ */

export function cssClass(node: DocNode): string {
  const base = node.name
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || node.type;
}

export function cssForNode(doc: FigDocument, node: DocNode, indent = 0): string {
  const pad = "  ".repeat(indent);
  const lines: string[] = [`${pad}.${cssClass(node)} {`];
  lines.push(`${pad}  position: relative;`);
  lines.push(`${pad}  width: ${Math.round(node.width)}px;`);
  lines.push(`${pad}  height: ${node.heightMode === "hug" ? "auto" : `${Math.round(node.height)}px`};`);
  const fill = node.fills.find(item => item.visible);
  if (fill) lines.push(`${pad}  background: ${backgroundCss(doc, [fill])};`);
  if (node.cornerRadius) lines.push(`${pad}  border-radius: ${Math.round(node.cornerRadius)}px;`);
  const stroke = node.strokes.find(item => item.visible);
  if (stroke) lines.push(`${pad}  border: ${stroke.width}px solid ${resolveFill(doc, fillOfColor(stroke.color, stroke.opacity))};`);
  if (node.opacity !== 1) lines.push(`${pad}  opacity: ${node.opacity};`);
  if (node.autoLayout) {
    lines.push(`${pad}  display: flex;`);
    lines.push(`${pad}  flex-direction: ${node.autoLayout.direction};`);
    lines.push(`${pad}  gap: ${node.autoLayout.gap}px;`);
    const edge = node.autoLayout.padding;
    if (edge.top || edge.right || edge.bottom || edge.left) {
      lines.push(`${pad}  padding: ${edge.top}px ${edge.right}px ${edge.bottom}px ${edge.left}px;`);
    }
    if (node.autoLayout.wrap) lines.push(`${pad}  flex-wrap: wrap;`);
    lines.push(`${pad}  align-items: ${node.autoLayout.align === "start" ? "flex-start" : node.autoLayout.align === "end" ? "flex-end" : node.autoLayout.align};`);
    lines.push(`${pad}  justify-content: ${node.autoLayout.justify === "start" ? "flex-start" : node.autoLayout.justify === "end" ? "flex-end" : node.autoLayout.justify};`);
  }
  if (node.type === "text") {
    lines.push(`${pad}  font-family: ${(node.fontFamily || FONT_STACK).split(",")[0].replace(/"/g, "")};`);
    lines.push(`${pad}  font-size: ${node.fontSize ?? 16}px;`);
    lines.push(`${pad}  font-weight: ${node.fontWeight ?? 400};`);
    lines.push(`${pad}  line-height: ${((node.fontSize ?? 16) * (node.lineHeight ?? 130)) / 100}px;`);
    if (node.letterSpacing) lines.push(`${pad}  letter-spacing: ${node.letterSpacing}px;`);
    if (node.textAlign && node.textAlign !== "left") lines.push(`${pad}  text-align: ${node.textAlign};`);
    if (fill) lines.push(`${pad}  color: ${resolveFill(doc, fill)};`);
  }
  for (const effect of node.effects) {
    if (!effect.visible || effect.type === "blur" || effect.type === "background-blur") continue;
    lines.push(
      `${pad}  box-shadow: ${effect.type === "inner-shadow" ? "inset " : ""}${effect.x}px ${effect.y}px ${effect.blur}px ${effect.spread}px ${effect.color};`
    );
  }
  lines.push(`${pad}}`);
  for (const child of node.children) lines.push(cssForNode(doc, child, indent + 1));
  return lines.join("\n");
}

function fillOfColor(color: string, opacity: number): Fill {
  return { id: "s", type: "solid", color, opacity, visible: true };
}

export function reactForNode(doc: FigDocument, node: DocNode, indent = 0): string {
  const pad = "  ".repeat(indent);
  if (node.type === "text") {
    const value = node.text ?? "";
    const content = value.includes("\n") ? `{${JSON.stringify(value)}}` : `"${value.replace(/"/g, '\\"')}"`;
    return `${pad}<span className="${cssClass(node)}">${content}</span>`;
  }
  const children = node.children.map(child => reactForNode(doc, child, indent + 1)).join("\n");
  if (!children) return `${pad}<div className="${cssClass(node)}" />`;
  return `${pad}<div className="${cssClass(node)}">\n${children}\n${pad}</div>`;
}

export function htmlForNode(doc: FigDocument, node: DocNode, indent = 0): string {
  const pad = "  ".repeat(indent);
  if (node.type === "text") {
    return `${pad}<p class="${cssClass(node)}">${esc((node.text ?? "").replace(/\n/g, "<br />"))}</p>`;
  }
  const children = node.children.map(child => htmlForNode(doc, child, indent + 1)).join("\n");
  if (!children) return `${pad}<div class="${cssClass(node)}"></div>`;
  return `${pad}<div class="${cssClass(node)}">\n${children}\n${pad}</div>`;
}

export function tailwindForNode(doc: FigDocument, node: DocNode, indent = 0): string {
  const pad = "  ".repeat(indent);
  const classes = ["relative"];
  if (node.autoLayout) {
    classes.push("flex", node.autoLayout.direction === "row" ? "flex-row" : "flex-col");
    if (node.autoLayout.wrap) classes.push("flex-wrap");
    classes.push(`gap-[${node.autoLayout.gap}px]`);
    const edge = node.autoLayout.padding;
    if (edge.top || edge.right || edge.bottom || edge.left) {
      classes.push(`p-[${edge.top}px_${edge.right}px_${edge.bottom}px_${edge.left}px]`);
    }
  }
  const fill = node.fills.find(item => item.visible);
  if (fill && fill.type === "solid") classes.push(`bg-[${resolveFill(doc, fill)}]`);
  if (node.cornerRadius) classes.push(`rounded-[${Math.round(node.cornerRadius)}px]`);
  if (node.opacity !== 1) classes.push(`opacity-[${node.opacity}]`);
  if (node.type === "text") {
    classes.push(`text-[${node.fontSize ?? 16}px]`, `font-[${node.fontWeight ?? 400}]`);
    if (fill) classes.push(`text-[${resolveFill(doc, fill)}]`);
  }
  const tag = node.type === "text" ? "span" : "div";
  if (node.type === "text") {
    const content = esc(node.text ?? "");
    return `${pad}<${tag} className="${classes.join(" ")}">${content}</${tag}>`;
  }
  const children = node.children.map(child => tailwindForNode(doc, child, indent + 1)).join("\n");
  if (!children) return `${pad}<${tag} className="${classes.join(" ")}" />`;
  return `${pad}<${tag} className="${classes.join(" ")}">\n${children}\n${pad}</${tag}>`;
}

export function nodeTypeName(node: DocNode): string {
  return TYPE_LABEL[node.type];
}
