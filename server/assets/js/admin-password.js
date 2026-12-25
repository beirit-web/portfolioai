/* Generated from frontend/static-scripts/site/admin-password.ts; edit the source. */
/* Eye button for every password field of the Django admin: login, password
   change and new users. The field works as before without JavaScript. */
(() => {
    const SHOW = "Passwort anzeigen";
    const HIDE = "Passwort verbergen";
    // Das Augen-Symbol wird als Element gebaut, nicht als HTML-Text eingesetzt.
    const SVG = "http://www.w3.org/2000/svg";
    const svgElement = (tag, attributes) => {
        const element = document.createElementNS(SVG, tag);
        for (const [name, value] of Object.entries(attributes))
            element.setAttribute(name, value);
        return element;
    };
    const eyeIcon = () => {
        const svg = svgElement("svg", { viewBox: "0 0 24 24", width: "20", height: "20", "aria-hidden": "true", focusable: "false" });
        svg.append(svgElement("path", { d: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z", fill: "none", stroke: "currentColor",
            "stroke-width": "1.8", "stroke-linejoin": "round" }), svgElement("circle", { cx: "12", cy: "12", r: "2.6", fill: "currentColor" }), svgElement("path", { class: "admin-password__slash", d: "m4 3 16 18", stroke: "currentColor", "stroke-width": "2",
            "stroke-linecap": "round" }));
        return svg;
    };
    const style = document.createElement("style");
    style.textContent = `
    .admin-password { position: relative; display: inline-block; max-width: 100%; vertical-align: middle; }
    .admin-password > input { width: 100%; padding-right: 2.9rem !important; box-sizing: border-box; }
    /* "!important": the admin designs style every button with their own sizes. */
    .admin-password > .admin-password__toggle { position: absolute; top: 50%; right: 0.3rem; transform: translateY(-50%);
      display: inline-flex; align-items: center; justify-content: center;
      width: 2.4rem !important; min-width: 0 !important; height: 2.4rem !important; min-height: 0 !important;
      margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 0.5rem;
      background: transparent !important; color: inherit; cursor: pointer; box-shadow: none !important; }
    .admin-password__toggle svg { flex: none; width: 20px; height: 20px; }
    .admin-password > .admin-password__toggle:hover { background: rgba(127, 127, 127, 0.16) !important; }
    .admin-password__toggle:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
    /* Same as the portfolio login: open eye to show, crossed out while visible. */
    .admin-password__slash { display: none; }
    .admin-password__toggle[aria-pressed="true"] .admin-password__slash { display: block; }
  `;
    document.head.append(style);
    function enhance(input) {
        if (input.closest(".admin-password"))
            return;
        const wrapper = document.createElement("span");
        wrapper.className = "admin-password";
        // Keep the field's own width: the wrapper takes it over.
        const width = input.getBoundingClientRect().width;
        if (width)
            wrapper.style.width = `${Math.round(width)}px`;
        input.replaceWith(wrapper);
        wrapper.append(input);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "admin-password__toggle";
        button.append(eyeIcon());
        if (input.id)
            button.setAttribute("aria-controls", input.id);
        const set = (visible) => {
            input.type = visible ? "text" : "password";
            button.setAttribute("aria-pressed", String(visible));
            button.setAttribute("aria-label", visible ? HIDE : SHOW);
            button.title = visible ? HIDE : SHOW;
        };
        set(false);
        button.addEventListener("click", () => {
            const caret = input.selectionStart;
            set(input.type === "password");
            input.focus();
            if (caret !== null)
                input.setSelectionRange(caret, caret);
        });
        // The password is hidden again before the form is sent.
        input.form?.addEventListener("submit", () => set(false));
        wrapper.append(button);
    }
    const start = () => document.querySelectorAll('input[type="password"]').forEach(enhance);
    if (document.readyState === "loading")
        document.addEventListener("DOMContentLoaded", start);
    else
        start();
})();
