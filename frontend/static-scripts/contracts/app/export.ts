/** Download and copy. */
import { config, csrfToken } from "./config.ts";
import { elements } from "./dom.ts";
import { getTemplate, requestBody } from "./form-data.ts";
import { closeMenus, showToast } from "./view.ts";
import { currentDocument } from "./preview.ts";

export function todayStamp() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

export async function downloadText() {
  closeMenus();
  if (!await currentDocument()) return;
  const filename = `${todayStamp()}-${getTemplate().fileName}`;
  try {
    const response = await fetch(config.downloadUrl, {
      method: "POST", body: requestBody(), credentials: "same-origin",
      headers: { "X-CSRFToken": csrfToken },
    });
    if (response.status === 429) {
      elements.exportHint.textContent = "Zu viele Anfragen in kurzer Zeit. Bitte warte eine Minute und lade den Text dann herunter.";
      return;
    }
    if (!response.ok) throw new Error("Download fehlgeschlagen");
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    showToast("Text heruntergeladen");
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    elements.exportHint.textContent = "Download nicht möglich. Bitte versuche es erneut.";
  }
}

export async function copyText() {
  closeMenus();
  const result = await currentDocument();
  if (!result) return;
  try {
    await navigator.clipboard.writeText(result.text);
    elements.copyButton.querySelector("span").textContent = "Kopiert";
    showToast("Text in die Zwischenablage kopiert");
    setTimeout(() => {
      elements.copyButton.querySelector("span").textContent = "Text kopieren";
    }, 1400);
  } catch {
    elements.exportHint.textContent = "Kopieren wurde vom Browser blockiert. Bitte nutze Download oder Drucken.";
  }
}
