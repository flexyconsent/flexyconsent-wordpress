<?php
if (!defined('ABSPATH')) exit;
/**
 * Options
 */

add_action( 'admin_menu', 'flexyconsent_add_admin_menu' );

/*
 * Page ids, in menu order. Deliberately free of translation calls: this file
 * is loaded on plugins_loaded, and calling __() before init makes WordPress 6.7
 * and later emit a "translation loading was triggered too early" notice. The
 * labels are resolved in flexyconsent_page_label(), which only runs from
 * admin_menu.
 *
 * 'paymentResultPage' used to be listed here but has never had a template or a
 * callback, so its menu entry pointed at a function that does not exist.
 */
global $flexyconsent_pages; $flexyconsent_pages = [
    ['id' => 'dashboardPage'],
    ['id' => 'projectSettingsPage'],
    ['id' => 'userSettingsPage'],
    ['id' => 'updateUserSettingsPage'],
    ['id' => 'updateEmailPage'],
    // 'updateEmailValidateKeyPage' (paste a mailed API key after an email change) is gone: user/updateemail
    // never answers 7 any more (an address another account has is code 1, a free one is changed at once), so nothing led
    // there; its menu entry was hidden all along.
    ['id' => 'deleteAccountPage'],
    ['id' => 'cookieManagerPage'],
    // The scanner's own page sits right under Cookie Manager (the panel's sidebar, 2026-10-21).
    ['id' => 'cookieScannerPage'],
    // The Document Generator follows them, as in the panel's sidebar (2026-10-22).
    ['id' => 'documentsPage'],
    ['id' => 'consentLogsPage'],
    ['id' => 'subscriptionPage'],
    ['id' => 'paymentPage'],
];

/**
 * Translated menu label for a page id.
 *
 * @param string $id Page id.
 * @return string
 */
function flexyconsent_page_label( $id ) {
    switch ( $id ) {
        case 'dashboardPage':
            return __( 'Dashboard', 'flexyconsent' );
        case 'projectSettingsPage':
            return __( 'Website Settings', 'flexyconsent' );
        case 'userSettingsPage':
            return __( 'User Settings', 'flexyconsent' );
        case 'updateUserSettingsPage':
            return __( 'Update User Settings', 'flexyconsent' );
        case 'updateEmailPage':
            return __( 'Update Email', 'flexyconsent' );
        case 'deleteAccountPage':
            return __( 'Delete Account', 'flexyconsent' );
        case 'cookieManagerPage':
            return __( 'Cookie Manager', 'flexyconsent' );
        case 'cookieScannerPage':
            return __( 'Cookie Scanner', 'flexyconsent' );
        case 'documentsPage':
            return __( 'Documents', 'flexyconsent' );
        case 'consentLogsPage':
            return __( 'Consent Logs', 'flexyconsent' );
        case 'subscriptionPage':
            return __( 'Subscription', 'flexyconsent' );
        case 'paymentPage':
            return __( 'Payment', 'flexyconsent' );
    }

    return $id;
}

function flexyconsent_add_admin_menu() {
    global $flexyconsent_pages;
    /*
     * WordPress builds the submenu pages' hook suffixes and screen ids from
     * sanitize_title() of this title: 'flexyconsent_page_flexyconsent-<id>'.
     * inc.php, pages/startPage.php, pages/dashboardPage.php
     * and js/flexyconsent-global.js depend
     * on that prefix -- renaming the menu means updating them together.
     */
    global $flexyconsent_menu_title; $flexyconsent_menu_title = 'FlexyConsent';
    $menu_icon = 'data:image/svg+xml;base64,' . base64_encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 677.89 730.91"><defs><style>.cls-1{fill:#fff}.cls-2{fill:#aaa}.cls-3{fill:#bbb}.cls-4{fill:#ccc}</style></defs><g id="Layer_2" data-name="Layer 2"><g id="Layer_1-2" data-name="Layer 1"><path class="cls-2" d="M334.27.91c-1.1.4-7.8,6.8-15,14.1-22.9,23.6-41.8,42.2-50.5,49.8-12.3,10.7-12.8,11.1-21,17.3-4.1,3.2-8.8,6.8-10.4,8s-26.7,17.4-28.6,18.6c-4.5,2.9-23.2,12-29,14.2-2.5,1-7.6,3-11.5,4.5a332.73,332.73,0,0,1-42.5,13.5c-15.9,4.1-81.3,13.3-83.5,13.5s-6,.7-8.5,1c-18.2,2.1-23.5,4.6-27.9,13.2-4.7,9.4-5.1,13.8-5.7,65.8-.7,56.1.8,89.3,5,114,.8,4.4,1.7,10.2,2.1,13,3.5,27.7,16.2,76,27.5,104.5,1.2,3,2.5,6.6,2.9,8,1.3,4,14.8,32.8,19.8,42,7.3,13.6,17.9,30.1,30.5,47.5,21.7,29.9,60.5,68.3,89.4,88.5,10.1,7,29.6,19.7,36.9,24,5,2.9,10.7,6.3,12.7,7.6a36.66,36.66,0,0,0,4.2,2.4c.3,0,5.8,3,12.3,6.6,23.2,13,43.5,22.2,70.8,32.2,13,4.7,18.1,6.2,21.7,6.2,4.7,0,37.5-11.6,62.8-22.2,8.1-3.4,26.8-12.1,35-16.3a333.75,333.75,0,0,0,29.4-16.6c26.4-16.6,38.7-25.4,55.7-39.6,19.4-16.3,47.8-45.4,63.8-65.7,5.7-7.2,8.2-10.7,18.1-25,3.2-4.6,15.5-25.1,19.1-31.6,13.6-25,27.2-59.1,36.6-91.5.7-2.8,2-7.3,2.8-10s2.1-8.4,2.9-12.5,2.4-11.8,3.5-17c2.6-12.4,4.6-26.3,7-48.5,4.1-37.7,4.6-48.5,4.5-104.5,0,0,1.74-39-.19-51.8a77.67,77.67,0,0,0-2.51-8.2c-4.7-10.5-10.9-14.2-25.4-15.4l-13.3-1.1c-20.9-1.7-58.7-7.5-83-12.8-28.5-6.3-62.3-19.7-85-33.6-3.6-2.2-8.3-5-10.4-6.2-5.1-2.8-21.9-14.2-27.6-18.8-28.4-22.9-39.5-33.2-62-57.2-7.4-7.9-15.1-15.9-17-17.8C344,.41,339.37-1.29,334.27.91Zm8.1,100.2a62.79,62.79,0,0,1,5.4,4.9c4.1,4.1,30.1,26.2,35,29.7l9,6.5c38.9,28.6,88.4,51.9,135,63.7,24.6,6.2,30.1,7.2,59,10.4,12.4,1.5,20.6,2.8,21.6,3.7,1.5,1.2,1.6,4.3,1.1,31.9-.6,30.8-1.8,55.3-3.8,75.5-1.3,13.1-3.8,31.5-4.5,32.6a62.28,62.28,0,0,0-1.4,8.3c-2,15.9-11.7,50-21.3,74.6-3.2,8.4-12.9,28-20.6,41.5-1.9,3.3-4.2,7.3-5.1,9-1.5,2.7-4.1,6.5-17.9,26.6-2.5,3.5-4.7,6.6-5,6.9a41.85,41.85,0,0,0-3.4,4.2c-11.1,14.9-30.8,35.4-48.5,50.6-7.3,6.2-33.7,26.2-34.6,26.2-.2,0-3.7,2.2-7.8,4.8-19.6,12.9-48.9,27.2-83.5,40.7l-12.1,4.7-5.4-2c-4.8-1.9-19.2-8.1-29.3-12.7-2.2-1-6.9-3.1-10.5-4.7s-8.5-3.9-11-5.2c-14.6-7.5-25.1-13.3-29.5-16.1-2.7-1.7-9.4-5.8-14.8-9.1-32.2-19.6-66.7-50.5-91.2-81.9-3.4-4.4-7.5-10-9.1-12.4s-3.6-5.4-4.4-6.7c-10.7-16-25.3-45.3-35.5-71.4-8.8-22.4-19.4-61.7-23-85.2-5.6-36.5-5.7-38.6-6.2-84.9-.5-38.7-.3-44.7,1-46,1-1.1,5.8-1.9,15.8-2.8,33.4-3,58.1-8.3,89.4-19.5,12.8-4.5,28.6-10.6,35.6-13.7s33.5-16.3,37.4-18.6c29.7-17.9,51.5-34,80-59.1,4.4-3.9,8.7-7.1,9.6-7.1S340.77,99.91,342.37,101.11Z"/><path class="cls-3" d="M536.93,275.63a14.26,14.26,0,0,0-3.44-6.17,14.54,14.54,0,0,0-6-3.79q-10.49-3.46-20.35-7c-13.14-4.71-25.44-9.49-36.92-14.24-12.91-5.35-48.36-22.13-49.46-22.69-3.31-1.68-13.65-7.13-15.61-8.2s-3.86-2.11-5.71-3.15c-1.52-.85-20.65-12.14-22.06-13-.71-.44-28.14-19.36-29.73-20.64a19.48,19.48,0,0,0-2.09-1.28,8.7,8.7,0,0,0-2.36-.65,17.79,17.79,0,0,0-5.45.13c-.48.09-1,.19-1.41.31s-.7.2-1,.31V395a15.88,15.88,0,0,0,9-4.89l87.37-94.28a24.74,24.74,0,1,1,37.19,32.62h0S345.6,463.72,341.67,468a31,31,0,0,1-6.33,5.56V580.71c2.16,1.19,3.33,1.77,3.33,1.77,173.14-111.56,193.88-271.26,198-289.34C538.44,285.53,538,279.76,536.93,275.63Z"/><path class="cls-4" d="M334,474.19c-5.89,2.59-84.83-73.68-84.83-73.68-6.25-6.38-11.51-13.5-11.51-22.87a28.47,28.47,0,0,1,28.47-28.46c9.29,0,16,5.45,22.74,11.34L321.7,391a16,16,0,0,0,13.64,4V175.54a18.68,18.68,0,0,0-2.89,1.35,14.23,14.23,0,0,0-2.86,2c-4.71,3.78-16.73,12.64-17.94,13.49q-3.63,2.57-7.29,5l-3.66,2.44c-2.45,1.6-26.95,16.35-29.38,17.69-3.66,2-43.51,21.29-45.72,22.24-7.73,3.3-76.35,25.65-77.34,26.16a14.41,14.41,0,0,0-4.19,3.36,18.73,18.73,0,0,0-4.14,15.34c31.64,198.55,172,283.31,195.41,296.19V473.53A5.31,5.31,0,0,1,334,474.19Z"/></g></g></svg>');    
    add_menu_page( 'FlexyConsent', $flexyconsent_menu_title, 'manage_options', 'flexyconsent-startPage', 'flexyconsent_startPage', $menu_icon );
    
    foreach($flexyconsent_pages as $page) {
        $callback = 'flexyconsent_' . $page['id'];

        // Skip any page whose template failed to load, rather than registering
        // a menu entry that fatals when it is clicked.
        if ( ! function_exists( $callback ) ) {
            continue;
        }

        $label = flexyconsent_page_label( $page['id'] );

        add_submenu_page( 'flexyconsent-startPage', $label, $label, 'manage_options', 'flexyconsent-'.$page['id'], $callback );
    }
}

/*
 * The option is registered in flexyconsent.php against FC_Settings::GROUP,
 * with an array-aware sanitize callback. The registration that used to live
 * here passed sanitize_text_field for an array value, which returns an empty
 * string -- so saving through options.php wiped the settings.
 */