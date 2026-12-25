/* Generated from frontend/static-scripts/site/account.ts; edit the source. */
// Account pages: session timeout, password visibility and protection against
// sending a form twice. All texts are rendered by Django.
const authSessionState = {
    initialized: false,
    idleTimerId: 0,
    statusTimerId: 0,
    lastActivityPingAt: 0,
    checkingStatus: false,
    sendingActivity: false,
    redirecting: false,
    leavingPageAt: 0,
};
function getCsrfToken() {
    const match = document.cookie.match(/(?:^|;)\s*csrftoken=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : "";
}
function getAuthSessionConfig() {
    const raw = window.AUTH_SESSION_CONFIG || {};
    const isAuthenticated = raw.isAuthenticated === true || raw.isAuthenticated === "true";
    return {
        isAuthenticated,
        activityUrl: raw.activityUrl || "/api/session/activity/",
        statusUrl: raw.statusUrl || "/api/session/status/",
        loginUrl: raw.loginUrl || "/login/",
        idleTimeoutMs: Math.max(1000, Number(raw.idleTimeoutMs) || 600000),
        statusPollMs: Math.max(5000, Number(raw.statusPollMs) || 15000),
        activityThrottleMs: Math.max(1000, Number(raw.activityThrottleMs) || 15000),
    };
}
async function parseJsonSafely(response) {
    try {
        return await response.json();
    }
    catch (err) {
        return null;
    }
}
function buildFallbackAuthRedirectUrl(config, reason = "idle") {
    const isIdleTimeout = reason === "idle_timeout";
    const url = isIdleTimeout
        ? new URL("/", location.origin)
        : new URL(config.loginUrl, location.origin);
    const loginReason = reason === "idle_timeout" ? "idle" : reason;
    if (loginReason) {
        url.searchParams.set("reason", loginReason);
    }
    if (!isIdleTimeout) {
        const currentPath = `${location.pathname}${location.search}${location.hash}`;
        if (url.pathname !== location.pathname || url.search) {
            url.searchParams.set("next", currentPath);
        }
    }
    return url.toString();
}
function redirectToExpiredLogin(config, payload) {
    if (authSessionState.redirecting)
        return;
    // A form or link is already opening the next page, for example after deleting
    // the account. Do not replace it; a page that stays open asks again later.
    if (Date.now() - authSessionState.leavingPageAt < 10000)
        return;
    authSessionState.redirecting = true;
    const target = payload?.loginUrl
        ? new URL(payload.loginUrl, location.origin).toString()
        : buildFallbackAuthRedirectUrl(config, payload?.reason || "idle");
    location.assign(target);
}
async function checkAuthSessionStatus(config) {
    if (!config.isAuthenticated)
        return;
    if (authSessionState.redirecting || authSessionState.checkingStatus)
        return;
    authSessionState.checkingStatus = true;
    try {
        const response = await fetch(config.statusUrl, {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            headers: {
                Accept: "application/json",
                "X-Requested-With": "XMLHttpRequest",
            },
        });
        if (response.status === 401) {
            const payload = await parseJsonSafely(response);
            redirectToExpiredLogin(config, payload);
            return;
        }
        if (!response.ok)
            return;
        const payload = await parseJsonSafely(response);
        if (payload && payload.authenticated === false) {
            redirectToExpiredLogin(config, payload);
        }
    }
    catch (err) {
        /* ignore transient network errors */
    }
    finally {
        authSessionState.checkingStatus = false;
    }
}
async function sendAuthActivity(config, { force = false } = {}) {
    if (!config.isAuthenticated)
        return;
    if (authSessionState.redirecting || authSessionState.sendingActivity)
        return;
    const now = Date.now();
    if (!force && now - authSessionState.lastActivityPingAt < config.activityThrottleMs) {
        return;
    }
    const csrfToken = getCsrfToken();
    if (!csrfToken)
        return;
    authSessionState.sendingActivity = true;
    try {
        const response = await fetch(config.activityUrl, {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken,
                "X-Requested-With": "XMLHttpRequest",
            },
            body: "{}",
        });
        if (response.status === 401) {
            const payload = await parseJsonSafely(response);
            redirectToExpiredLogin(config, payload);
            return;
        }
        if (!response.ok)
            return;
        authSessionState.lastActivityPingAt = now;
    }
    catch (err) {
        /* ignore transient network errors */
    }
    finally {
        authSessionState.sendingActivity = false;
    }
}
function resetAuthIdleTimer(config) {
    if (authSessionState.idleTimerId) {
        clearTimeout(authSessionState.idleTimerId);
    }
    authSessionState.idleTimerId = setTimeout(() => {
        void checkAuthSessionStatus(config);
    }, config.idleTimeoutMs);
}
function registerAuthActivity(config, { forcePing = false } = {}) {
    if (!config.isAuthenticated || authSessionState.redirecting)
        return;
    resetAuthIdleTimer(config);
    void sendAuthActivity(config, { force: forcePing });
}
function initAuthSessionTimeout() {
    if (authSessionState.initialized)
        return;
    const config = getAuthSessionConfig();
    if (!config.isAuthenticated)
        return;
    authSessionState.initialized = true;
    addEventListener("beforeunload", () => {
        authSessionState.leavingPageAt = Date.now();
    });
    registerAuthActivity(config, { forcePing: true });
    void checkAuthSessionStatus(config);
    authSessionState.statusTimerId = setInterval(() => {
        void checkAuthSessionStatus(config);
    }, config.statusPollMs);
    ["pointerdown", "mousemove", "scroll", "touchstart"].forEach((eventName) => {
        document.addEventListener(eventName, () => registerAuthActivity(config), {
            passive: true,
        });
    });
    document.addEventListener("keydown", () => registerAuthActivity(config));
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible")
            return;
        registerAuthActivity(config, { forcePing: true });
        void checkAuthSessionStatus(config);
    });
    addEventListener("focus", () => {
        registerAuthActivity(config, { forcePing: true });
        void checkAuthSessionStatus(config);
    });
}
function authFormToggleLabels() {
    const lang = (document.documentElement.lang || "de").slice(0, 2);
    if (lang === "uk")
        return { show: "Показати пароль", hide: "Приховати пароль" };
    if (lang === "ru") {
        return {
            show: "Показать пароль",
            hide: "Скрыть пароль",
        };
    }
    return {
        show: "Passwort anzeigen",
        hide: "Passwort verbergen",
    };
}
function initAuthFormEnhancements() {
    document.querySelectorAll("[data-password-toggle]").forEach((button) => {
        if (button.dataset.passwordToggleBound === "true")
            return;
        const inputId = button.dataset.passwordToggle;
        const input = inputId ? document.getElementById(inputId) : null;
        if (!(input instanceof HTMLInputElement))
            return;
        button.dataset.passwordToggleBound = "true";
        const icon = button.querySelector('[aria-hidden="true"]');
        const textTarget = button.querySelector("[data-password-toggle-text]");
        const labels = authFormToggleLabels();
        const syncState = () => {
            const visible = input.type === "text";
            const label = visible ? labels.hide : labels.show;
            button.setAttribute("aria-label", label);
            button.setAttribute("aria-pressed", visible ? "true" : "false");
            if (textTarget)
                textTarget.textContent = label;
            if (icon && icon.localName !== "svg")
                icon.textContent = visible ? "🙈" : "👁";
        };
        button.addEventListener("click", () => {
            input.type = input.type === "password" ? "text" : "password";
            syncState();
            input.focus({ preventScroll: true });
            const end = input.value.length;
            if (typeof input.setSelectionRange === "function") {
                input.setSelectionRange(end, end);
            }
        });
        syncState();
    });
    document.querySelectorAll("form[data-submit-once]").forEach((form) => {
        if (form.dataset.submitOnceBound === "true")
            return;
        form.dataset.submitOnceBound = "true";
        form.addEventListener("submit", (event) => {
            const submitter = event.submitter instanceof HTMLButtonElement
                ? event.submitter
                : form.querySelector('button[type="submit"]');
            if (!(submitter instanceof HTMLButtonElement))
                return;
            if (submitter.dataset.submitting === "true") {
                event.preventDefault();
                return;
            }
            submitter.dataset.submitting = "true";
            submitter.disabled = true;
            submitter.classList.add("is-loading");
            if (submitter.dataset.loadingLabel) {
                submitter.textContent = submitter.dataset.loadingLabel;
            }
        });
    });
}
initAuthSessionTimeout();
initAuthFormEnhancements();
