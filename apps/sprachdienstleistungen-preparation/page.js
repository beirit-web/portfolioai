/* Generated from frontend/static-scripts/sprachdienstleistungen/page.ts; edit the source. */
/* Page behaviour of the language services site:
   - the questions open and close with a short height animation (instantly without JavaScript or with reduced motion);
   - on phones the navigation folds into a menu button and the story about the owner can be unfolded;
   - on phones a fixed button leads to the calendar while no other request button is in view;
   - a floating "to the top" button appears once the visitor has scrolled down. */
(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    document.querySelectorAll(".faq details").forEach((details) => {
        const summary = details.querySelector("summary");
        if (!summary || typeof details.animate !== "function")
            return;
        let animation = null;
        let closing = false;
        summary.addEventListener("click", (event) => {
            if (reduce.matches)
                return;
            event.preventDefault();
            // A click during an animation turns it around from the current height.
            const opening = !details.open || closing;
            const start = details.getBoundingClientRect().height;
            animation?.cancel();
            details.open = true;
            const border = parseFloat(getComputedStyle(details).borderTopWidth) || 0;
            const end = opening ? details.getBoundingClientRect().height : summary.getBoundingClientRect().height + border;
            closing = !opening;
            details.classList.toggle("is-closing", closing);
            details.style.overflow = "hidden";
            const current = details.animate({ height: [`${start}px`, `${end}px`] }, { duration: 300, easing: "cubic-bezier(.2,.7,.2,1)" });
            animation = current;
            if (opening)
                details.querySelector("p, dl")?.animate({ opacity: [0, 1], transform: ["translateY(-6px)", "none"] }, { duration: 300, easing: "ease-out" });
            current.onfinish = () => {
                if (closing)
                    details.open = false;
                closing = false;
                details.classList.remove("is-closing");
                details.style.overflow = "";
                animation = null;
            };
        });
    });
    const menuButton = document.querySelector(".menu-button");
    const header = document.querySelector(".header");
    if (menuButton && header) {
        const setMenu = (open) => {
            header.classList.toggle("is-menu-open", open);
            menuButton.setAttribute("aria-expanded", String(open));
        };
        menuButton.hidden = false;
        header.classList.add("has-menu");
        menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
        header.querySelector(".navigation")?.addEventListener("click", (event) => {
            if (event.target.closest("a"))
                setMenu(false);
        });
        addEventListener("keydown", (event) => {
            if (event.key !== "Escape" || menuButton.getAttribute("aria-expanded") !== "true")
                return;
            setMenu(false);
            menuButton.focus();
        });
    }
    const aboutToggle = document.querySelector(".about-toggle");
    const story = document.querySelector(".about-story");
    if (aboutToggle && story) {
        aboutToggle.hidden = false;
        story.classList.add("is-short");
        aboutToggle.addEventListener("click", () => {
            const short = story.classList.toggle("is-short");
            aboutToggle.setAttribute("aria-expanded", String(!short));
            // After folding, the visitor stays at the story instead of far below it.
            if (short)
                aboutToggle.scrollIntoView({ block: "center" });
        });
    }
    // The printable sheet: the button only exists where JavaScript can print.
    const printButton = document.querySelector(".print-button");
    if (printButton) {
        printButton.hidden = false;
        printButton.addEventListener("click", () => print());
    }
    const requestBar = document.querySelector(".request-bar");
    const requestPlaces = document.querySelectorAll(".hero-actions, #terminkalender, #kontakt, footer");
    if (requestBar && requestPlaces.length && "IntersectionObserver" in window) {
        const inView = new Set();
        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting)
                    inView.add(entry.target);
                else
                    inView.delete(entry.target);
            }
            requestBar.hidden = false;
            document.body.classList.toggle("shows-request-bar", !inView.size);
        });
        requestPlaces.forEach((place) => observer.observe(place));
    }
    const toTop = document.querySelector(".to-top");
    if (toTop) {
        // The button stays out of the way on the first screen and appears after about one screen height.
        const footer = document.querySelector("footer");
        let frame = 0;
        const update = () => {
            frame = 0;
            // Near the end of the page the button rides on top of the footer instead of covering its links.
            const lift = footer ? Math.max(0, innerHeight - footer.getBoundingClientRect().top) : 0;
            // On the page itself, because the snow button moves up with it.
            document.documentElement.style.setProperty("--to-top-lift", `${Math.round(lift)}px`);
            const show = scrollY > Math.max(480, innerHeight * 0.9);
            toTop.hidden = false;
            toTop.classList.toggle("is-visible", show);
            toTop.tabIndex = show ? 0 : -1;
            toTop.setAttribute("aria-hidden", String(!show));
        };
        addEventListener("scroll", () => { frame ||= requestAnimationFrame(update); }, { passive: true });
        addEventListener("resize", () => { frame ||= requestAnimationFrame(update); }, { passive: true });
        update();
        toTop.addEventListener("click", () => {
            scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
            // Keyboard users continue at the start of the page instead of at the hidden button.
            document.querySelector(".brand")?.focus({ preventScroll: true });
        });
    }
})();
