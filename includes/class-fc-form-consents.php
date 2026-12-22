<?php
/** Independent storefront bootstrap when the cookie banner loader is disabled. */
if (!defined('ABSPATH')) {
    exit;
}

final class FC_Form_Consents {
    const SDK_URL = 'https://flexyconsent.com/d/lts/cmp/js/form-consents.js';
    const API_URL = 'https://app1.flexyconsent.com/rest/cmp/';

    public static function key($projectId) { return 'flexyconsent_form_selectors_' . (int)$projectId; }

    public static function remember($projectId, array $config) {
        set_transient(self::key($projectId), ['selectors' => self::selectors($config)], 86400);
    }

    public static function selectors(array $config)
    {
        if (($config['enabled'] ?? false) !== true) {
            return [];
        }
        $selectors = [];
        foreach (array_slice(is_array($config['forms'] ?? null) ? $config['forms'] : [], 0, 20) as $form) {
            $selector = is_array($form) ? ($form['formSelector'] ?? null) : null;
            if (is_string($selector)) { $selector = trim($selector); }
            if (is_string($selector) && trim($selector) !== '' && preg_match('//u', $selector) && (preg_match_all('/./us', $selector) + preg_match_all('/[\x{10000}-\x{10FFFF}]/u', $selector)) <= 500) {
                $selectors[] = $selector;
            }
        }
        return array_values(array_unique($selectors));
    }

    public static function script($projectId, array $selectors)
    {
        $context = ['projectId' => (int)$projectId, 'apiEndpoint' => 'https://app1.flexyconsent.com/rest/cmp/', 'formSelectors' => $selectors];
        $gate = file_get_contents(dirname(__DIR__) . '/js/form-consent-gate.js');
        return $gate . "\nwindow.FlexyConsentFormsConfig=" . json_encode($context, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . ";\nwindow.FlexyConsentInstallEarlyGate(window.FlexyConsentFormsConfig.formSelectors);";
    }

    public static function enqueue() {
        $project_id = (int) FC_Options::get('projectId');
        if ($project_id < 1) {
            return;
        }
        $cached = get_transient(self::key($project_id));
        if (!is_array($cached)) {
            // A new installation obtains authoritative selector hints once. Never
            // guess selectors or intercept unrelated forms while configuration loads.
            FC_Api::post('cmp/form-consents-config');
            $cached = get_transient(self::key($project_id));
            if (!is_array($cached)) {
                // Failed refreshes are throttled. A later visit retries the authoritative API.
                set_transient(self::key($project_id), ['selectors' => null], 300);
                return;
            }
        }
        if (!isset($cached['selectors']) || !is_array($cached['selectors'])) {
            return;
        }
        wp_enqueue_script('flexyconsent-forms', self::SDK_URL, array(), null, false);
        wp_add_inline_script('flexyconsent-forms', self::script($project_id, $cached['selectors']), 'before');
    }
}
