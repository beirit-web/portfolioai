(() => {
/* Future public launch content. Keep draft/private data out of this browser file.
 * Only insert approved public values when the actual launch is authorized.
 * The flag controls presentation; it is not access control for confidential data.
 */
const RELEASE_CONTENT = Object.freeze({
  enabled: false,
  prices: Object.freeze([]),
  contact: null,
});

function renderReleasedOffer(config, root, lang) {
  if (!root) return false;
  root.replaceChildren();
  root.hidden = true;
  if (config?.enabled !== true) return false;

  const prices = config.prices;
  const email = config.contact?.email;
  if (!Array.isArray(prices) || !prices.length || prices.some(item =>
    typeof item?.description !== "string" || !item.description.trim()
    || typeof item?.price !== "string" || !item.price.trim()
  ) || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;

  const copy = lang === "ru"
    ? { title: "Цены и связь", prices: "Цены", contact: "Связаться", action: "Написать по электронной почте" }
    : { title: "Preise und Kontakt", prices: "Preise", contact: "Kontakt", action: "Per E-Mail anfragen" };
  const element = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const title = element("h2", copy.title);
  title.id = "release-title";
  root.setAttribute("aria-labelledby", title.id);
  const columns = document.createElement("div");
  columns.className = "release-columns";
  const pricing = document.createElement("section");
  pricing.append(element("h3", copy.prices));
  const list = document.createElement("dl");
  for (const item of prices) list.append(element("dt", item.description), element("dd", item.price));
  pricing.append(list);
  const contact = document.createElement("section");
  contact.append(element("h3", copy.contact));
  const link = element("a", email);
  link.href = `mailto:${encodeURIComponent(email)}`;
  link.setAttribute("aria-label", `${copy.action}: ${email}`);
  contact.append(link);
  columns.append(pricing, contact);
  root.append(title, columns);
  root.hidden = false;
  return true;
}

renderReleasedOffer(RELEASE_CONTENT, document.getElementById("release-details"), document.documentElement.lang);

})();
