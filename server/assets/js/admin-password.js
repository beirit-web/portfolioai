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
    // Die Gestaltung steht in assets/css/admin-password.css: Die CSP lässt keine eingefügten <style>-Elemente zu.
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
