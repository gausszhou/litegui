/** Small modal dialog helpers. */

import { Modal } from "@gausszhou/litegui-components";

const openDialogs: Modal[] = [];

export interface DialogOptions {
  title: string;
  body: string | HTMLElement;
  width?: number;
  footer?: string | HTMLElement;
  className?: string;
  onClose?: () => void;
  onMount?: (root: HTMLElement, close: () => void) => void;
}

export interface DialogHandle {
  root: HTMLElement;
  close: () => void;
}

export function openDialog(options: DialogOptions): DialogHandle {
  const modal = new Modal({
    title: options.title,
    body: options.body,
    footer: options.footer,
    width: options.width ?? 460,
    className: "gc-modal-backdrop",
    cardClassName: ["gc-dialog", options.className ?? ""].filter(Boolean).join(" "),
    onMount: instance => options.onMount?.(instance.card, () => instance.close()),
    onClose: () => {
      const index = openDialogs.indexOf(modal);
      if (index >= 0) openDialogs.splice(index, 1);
      options.onClose?.();
    }
  });
  modal.open();
  openDialogs.push(modal);
  return { root: modal.card, close: () => modal.close() };
}

export function isDialogOpen(): boolean {
  return openDialogs.length > 0;
}

export function closeDialog(): void {
  openDialogs[openDialogs.length - 1]?.close();
}

export function promptDialog(
  title: string,
  label: string,
  value: string,
  onOk: (value: string) => void,
  options: { placeholder?: string; okLabel?: string; multiline?: boolean } = {}
): void {
  const field = options.multiline
    ? `<textarea class="gc-input" rows="4" placeholder="${options.placeholder ?? ""}">${escape(value)}</textarea>`
    : `<input class="gc-input" value="${escape(value)}" placeholder="${options.placeholder ?? ""}" />`;
  const dialog = openDialog({
    title,
    width: 420,
    body: `<label class="gc-field"><span>${label}</span>${field}</label>`,
    footer: `<button class="gc-btn" data-role="cancel" type="button">Cancel</button><button class="gc-btn gc-btn--primary" data-role="ok" type="button">${
      options.okLabel ?? "OK"
    }</button>`
  });
  const input = dialog.root.querySelector<HTMLInputElement | HTMLTextAreaElement>(".gc-input");
  const submit = () => {
    onOk(input?.value ?? "");
    dialog.close();
  };
  dialog.root.querySelector('[data-role="ok"]')?.addEventListener("click", submit);
  dialog.root.querySelector('[data-role="cancel"]')?.addEventListener("click", dialog.close);
  (input as HTMLInputElement | null)?.addEventListener("keydown", event => {
    if (event.key === "Enter" && !options.multiline) submit();
  });
  input?.focus();
  input?.select();
}

export function confirmDialog(title: string, message: string, onOk: () => void): void {
  const dialog = openDialog({
    title,
    width: 420,
    body: `<p class="gc-dialog-text">${message}</p>`,
    footer: `<button class="gc-btn" data-role="cancel" type="button">Cancel</button><button class="gc-btn gc-btn--primary" data-role="ok" type="button">OK</button>`
  });
  dialog.root.querySelector('[data-role="ok"]')?.addEventListener("click", () => {
    dialog.close();
    onOk();
  });
  dialog.root.querySelector('[data-role="cancel"]')?.addEventListener("click", dialog.close);
}

export function escape(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
