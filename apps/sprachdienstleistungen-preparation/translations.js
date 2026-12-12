/* Generated from frontend/static-scripts/sprachdienstleistungen/translations.ts; edit the source. */
(() => {
    /* Language is carried in the URL, without cookies or storage. */
    const { ru, seo, siteName, imageAlt } = SERVICE_TRANSLATIONS;
    // An explicit selection takes precedence over the browser's preferred language.
    // Unsupported browser languages fall back to German. No preference is stored.
    const requestedLanguage = new URLSearchParams(location.search).get("lang");
    const browserLanguage = (navigator.languages?.[0] || navigator.language || "de").toLowerCase();
    const language = ["de", "ru"].includes(requestedLanguage)
        ? requestedLanguage : browserLanguage.split("-")[0] === "ru" ? "ru" : "de";
    document.documentElement.lang = language;
    if (language === "ru") {
        document.querySelectorAll("[data-i18n]").forEach(element => {
            if (Object.hasOwn(ru, element.dataset.i18n))
                element.textContent = ru[element.dataset.i18n];
        });
        document.querySelectorAll("[data-i18n-aria]").forEach(element => {
            if (Object.hasOwn(ru, element.dataset.i18nAria))
                element.setAttribute("aria-label", ru[element.dataset.i18nAria]);
        });
        document.querySelectorAll(".brand strong, .footer strong, .legal dd").forEach(element => {
            const name = element.textContent.trim();
            if (name === "Eugen Beirit")
                element.textContent = "Евгений Байрит";
            else if (name === "Eugen")
                element.textContent = "Евгений";
        });
        document.querySelectorAll('img[alt="Eugen Beirit"]').forEach(element => { element.alt = "Евгений Байрит"; });
        document.querySelectorAll(".brand").forEach(element => element.setAttribute("aria-label", "Евгений Байрит — главная страница"));
    }
    const page = location.pathname.split("/").pop() || "index.html";
    const metadata = seo[page] || seo["index.html"];
    document.title = metadata[language].title;
    const description = document.querySelector('meta[name="description"]');
    if (description)
        description.content = metadata[language].description;
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
        const target = new URL(canonical.href);
        target.search = language === "ru" ? "?lang=ru" : "";
        canonical.href = target.href;
        const values = {
            "og:title": metadata[language].title, "og:description": metadata[language].description,
            "og:url": target.href, "og:locale": language === "ru" ? "ru_RU" : "de_DE",
            "og:locale:alternate": language === "ru" ? "de_DE" : "ru_RU",
            "og:site_name": siteName[language], "og:image:alt": imageAlt[language],
            "twitter:title": metadata[language].title, "twitter:description": metadata[language].description,
            "twitter:image:alt": imageAlt[language],
        };
        for (const [key, value] of Object.entries(values)) {
            const element = document.querySelector(`meta[property="${key}"],meta[name="${key}"]`);
            if (element)
                element.content = value;
        }
    }
    function updateLanguageLinks() {
        document.querySelectorAll("[data-language]").forEach(link => {
            const target = new URL(location.href);
            target.searchParams.set("lang", link.dataset.language);
            link.href = target.href;
            if (link.dataset.language === language)
                link.setAttribute("aria-current", "page");
            else
                link.removeAttribute("aria-current");
        });
    }
    updateLanguageLinks();
    window.addEventListener("hashchange", updateLanguageLinks);
    document.querySelectorAll('a[href$=".html"]').forEach(link => {
        const target = new URL(link.getAttribute("href"), location.href);
        target.searchParams.set("lang", language);
        link.href = target.href;
    });
})();
