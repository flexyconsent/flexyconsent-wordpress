/*
 * FlexyConsent -> WP Consent API bridge (includes/class-fc-wp-consent-api.php).
 *
 * Printed in the footer after WP Consent API's own script (wp_set_consent) and long after the FlexyConsent loader,
 * whose parse-time stub defines __fcapi. It reads the visitor's state only through the bundle's public API
 * (docs/publisher-consent-api.md in the FlexyConsent backend): `listenerRegistered` with the loaded state, then one
 * `consentChanged` per change.
 *
 * On the first loaded state of the page, and again whenever it changes:
 *   1. window.wp_consent_type: "optin" where the visitor's region asks for consent first (`regime` gdpr - the EU/EEA,
 *      the UK, Switzerland and wherever IAB TCF applies -, canada, turkey, and "none" where the site still asks for
 *      cookie categories), "optout" under a US state privacy law and where the site asks nothing;
 *   2. wp_set_consent(category, "allow" | "deny") for each WP Consent API category:
 *        functional            <- Essential (always allowed)
 *        statistics            <- Analytics
 *        statistics-anonymous  <- Analytics
 *        preferences           <- Personalization
 *        marketing             <- Marketing, and denied while the US Global Privacy Control opt-out holds
 *      A category the site does not ask about (no such cookie category, or IAB TCF only) is allowed under "optout"
 *      (nothing is held there); under "optin" it follows what FlexyConsent tells Google for it (window._fc_gcm,
 *      cookie categories OR-ed with the IAB TCF purposes), else it is denied;
 *   3. the first time (or when the type changes) the `wp_consent_type_defined` event on document, AFTER the values,
 *      so a plugin that reads wp_has_consent() on that event (Google Site Kit) reads this visitor's choice.
 * wp_set_consent itself fires `wp_listen_for_consent_change` for every value that changed.
 *
 * If the CMP fails after it had loaded, everything but functional is denied (as the bundle stops its own media).
 */
(function (root, factory) {
    var api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    else if (root) api.start(root, root.document);
}(typeof window !== "undefined" ? window : null, function () {
    "use strict";

    var CATEGORIES = ["functional", "preferences", "statistics", "statistics-anonymous", "marketing"];
    var OPTIN_REGIMES = { gdpr: 1, canada: 1, turkey: 1 };

    function hasKeys(o) {
        if (!o || typeof o !== "object") return false;
        for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) return true;
        return false;
    }

    function own(o, k) {
        return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
    }

    /** "optin" | "optout" for a loaded state; null while the region is not known (stub, error). */
    function consentType(state) {
        if (!state || state.cmpLoaded !== true || !state.regime) return null;
        if (OPTIN_REGIMES[state.regime]) return "optin";
        if (state.regime === "us") return "optout";
        // "none": no legal framework of ours, but the site may still ask for cookie categories there (Browser storage
        // on for the region): then nothing optional runs before a choice. Where it asks nothing, nothing is held.
        return hasKeys(state.categoriesById) ? "optin" : "optout";
    }

    /** The bundle's answer for a category under any of its keys: true / false, or undefined when not asked. */
    function categoryAnswer(consented, keys) {
        for (var i = 0; i < keys.length; i++) if (own(consented, keys[i])) return consented[keys[i]] === true;
        return undefined;
    }

    /** A Google Consent Mode signal as FlexyConsent computed it: true / false, or undefined when not published. */
    function gcmGranted(gcm, keys) {
        if (!gcm || typeof gcm !== "object") return undefined;
        for (var i = 0; i < keys.length; i++) if (!own(gcm, keys[i])) return undefined;
        for (var j = 0; j < keys.length; j++) if (gcm[keys[j]] !== "granted") return false;
        return true;
    }

    /**
     * The WP Consent API values for a state: { functional: "allow", statistics: "deny", ... }, or null when there is
     * nothing to say yet (the stub's notice, an initial failure).
     * @param state the __fcapi state
     * @param gcm   window._fc_gcm (optional)
     */
    function consentValues(state, gcm) {
        var type = consentType(state);
        if (!type) return null;
        var c = state.consented || {};
        function pick(answer, gcmAnswer) {
            if (answer !== undefined) return answer;
            // opt-out: what the site does not ask about is not held
            if (type === "optout") return true;
            // opt-in without the category (IAB TCF only, say): what Google is told, from the TCF purposes
            return gcmAnswer === true;
        }
        var stats = pick(categoryAnswer(c, ["analytics", "statistics"]), gcmGranted(gcm, ["analytics_storage"]));
        var prefs = pick(categoryAnswer(c, ["personalization", "preferences"]), gcmGranted(gcm, ["personalization_storage"]));
        // relaxed mode grants Google's ad_storage before consent: not a consent, so the fallback needs all three
        var marketing = pick(categoryAnswer(c, ["marketing"]), gcmGranted(gcm, ["ad_storage", "ad_user_data", "ad_personalization"]));
        // FlexyConsent denies Google ad_user_data: the US GPC / sale-sharing opt-out (docs: window._fc_gcm) whatever
        // the visitor accepted, or a refused IAB TCF purpose - no marketing consent then
        if (marketing && gcm && typeof gcm === "object" && gcm.ad_user_data === "denied") marketing = false;
        function v(b) { return b ? "allow" : "deny"; }
        return {
            "functional": "allow",
            "preferences": v(prefs),
            "statistics": v(stats),
            "statistics-anonymous": v(stats),
            "marketing": v(marketing)
        };
    }

    function denyAll() {
        return { "functional": "allow", "preferences": "deny", "statistics": "deny", "statistics-anonymous": "deny", "marketing": "deny" };
    }

    function dispatch(doc, win, name) {
        var ev;
        try {
            ev = new win.CustomEvent(name);
        } catch (e) {
            ev = doc.createEvent("Event");
            ev.initEvent(name, true, true);
        }
        doc.dispatchEvent(ev);
    }

    /** Wire the bridge on a page. Returns the listener id, or null when __fcapi / wp_set_consent are missing. */
    function start(win, doc) {
        if (!win || !doc || typeof win.__fcapi !== "function" || typeof win.wp_set_consent !== "function") return null;
        var definedType = null;
        var applied = false;

        function apply(values, type) {
            if (type) win.wp_consent_type = type;
            for (var i = 0; i < CATEGORIES.length; i++) {
                try { win.wp_set_consent(CATEGORIES[i], values[CATEGORIES[i]]); } catch (e) { /* one consumer must not stop the rest */ }
            }
            applied = true;
            if (type && type !== definedType) {
                definedType = type;
                dispatch(doc, win, "wp_consent_type_defined");
            }
        }

        function onEvent(ev, ok) {
            if (!ev || !ev.state) return;   // the stub's own registration notice
            var state = ev.state;
            if (state.cmpLoaded !== true) {
                // the CMP failed: once it had told us something, take every optional category back
                if (applied) apply(denyAll(), null);
                return;
            }
            var values = consentValues(state, win._fc_gcm);
            if (values) apply(values, consentType(state));
        }

        return win.__fcapi("addEventListener", onEvent);
    }

    return {
        CATEGORIES: CATEGORIES,
        consentType: consentType,
        consentValues: consentValues,
        start: start
    };
}));
