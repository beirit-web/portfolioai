(() => {
/* Future public launch content. Keep draft/private data out of this browser file.
 * Only insert approved public values when the actual launch is authorized.
 * The flag controls presentation; it is not access control for confidential data.
 */
type ReleaseContent = Readonly<{ enabled: boolean; contact: { email: string } | null }>;

// No prices are published: offers are individual and only on request.
const RELEASE_CONTENT: ReleaseContent = Object.freeze({
  enabled: false,
  contact: null,
});

function renderReleasedOffer(config: ReleaseContent, root: HTMLElement, lang: string) {
  if (!root) return false;
  root.replaceChildren();
  root.hidden = true;
  if (config?.enabled !== true) return false;

  const email = config.contact?.email;
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;

  const copy = lang === "ru"
    ? { title: "Предложение и связь", offer: "Предложение", offerText: "Индивидуальное предложение по запросу", contact: "Связаться", action: "Написать по электронной почте" }
    : { title: "Angebot und Kontakt", offer: "Angebot", offerText: "Individuelles Angebot auf Anfrage", contact: "Kontakt", action: "Per E-Mail anfragen" };
  const element = (tag: string, text: string) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const title = element("h2", copy.title);
  title.id = "release-title";
  root.setAttribute("aria-labelledby", title.id);
  const columns = document.createElement("div");
  columns.className = "release-columns";
  const offer = document.createElement("section");
  offer.append(element("h3", copy.offer), element("p", copy.offerText));
  const contact = document.createElement("section");
  contact.append(element("h3", copy.contact));
  const link = element("a", email) as HTMLAnchorElement;
  link.href = `mailto:${encodeURIComponent(email)}`;
  link.setAttribute("aria-label", `${copy.action}: ${email}`);
  contact.append(link);
  columns.append(offer, contact);
  root.append(title, columns);
  root.hidden = false;
  return true;
}

renderReleasedOffer(RELEASE_CONTENT, document.getElementById("release-details"), document.documentElement.lang);

})();
