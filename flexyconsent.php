<?php
/*
 * Plugin Name:       FlexyConsent
 * Plugin URI:        https://flexyconsent.com
 * Description:       IAB-certified CMP: cookie consent banner in 58 languages, auto blocker, cookie scanner and consent logs. IAB TCF 2.4, GPP, Google Consent Mode v2.
 * Version:           1.6.8
 * Requires at least: 5.9
 * Requires PHP:      7.4
 * Author:            FlexyConsent
 * Author URI:        https://flexyconsent.com
 * License:           GPL v2 or later
 * License URL:       http://www.gnu.org/licenses/gpl-2.0.txt
 * Text Domain:       flexyconsent
 * Domain Path:       /languages
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'FLEXYCONSENT_VERSION', '1.6.8' );
define( 'FLEXYCONSENT_FILE', __FILE__ );
define( 'FLEXYCONSENT_PATH', plugin_dir_path( __FILE__ ) );
define( 'FLEXYCONSENT_URL', plugin_dir_url( __FILE__ ) );

/*
 * Retained for the page templates, which still reference these globals.
 */
global $flexyconsent_plugin_dir_url, $flexyconsent_plugin_dir_path;
$flexyconsent_plugin_dir_url  = FLEXYCONSENT_URL;
$flexyconsent_plugin_dir_path = FLEXYCONSENT_PATH;

require_once FLEXYCONSENT_PATH . 'includes/class-fc-settings.php';
require_once FLEXYCONSENT_PATH . 'includes/class-fc-options.php';
require_once FLEXYCONSENT_PATH . 'includes/class-fc-api.php';
require_once FLEXYCONSENT_PATH . 'includes/class-fc-rest.php';
require_once FLEXYCONSENT_PATH . 'includes/class-fc-migrations.php';
require_once FLEXYCONSENT_PATH . 'includes/class-fc-i18n.php';
require_once FLEXYCONSENT_PATH . 'includes/class-fc-wp-consent-api.php';

require_once FLEXYCONSENT_PATH . 'inc.php';

FC_Rest::init();
FC_Migrations::init();
// WP Consent API support: only with that plugin active and the loader printed (FC_WP_Consent_API).
FC_WP_Consent_API::init();

/*
 * Translations. See FC_I18n::load_bundled() for why the bundled catalogue is
 * loaded on top of whatever load_plugin_textdomain() found.
 */
FC_I18n::init();

/**
 * Register the settings option.
 *
 * The option holds an array, so the sanitize callback has to handle one --
 * the previous sanitize_text_field() flattened it to an empty string.
 */
add_action( 'admin_init', 'flexyconsent_register_settings' );
function flexyconsent_register_settings() {
	register_setting(
		FC_Settings::GROUP,
		FC_Settings::OPTION,
		array(
			'type'              => 'array',
			'sanitize_callback' => array( 'FC_Settings', 'sanitize_option' ),
			'default'           => array(),
			'show_in_rest'      => false,
		)
	);
}

/**
 * Load the admin surface only in the admin.
 *
 * Earlier versions included all eleven page templates on every request,
 * including front-end page views.
 */
add_action( 'plugins_loaded', 'flexyconsent_load_admin' );
function flexyconsent_load_admin() {
	if ( ! is_admin() ) {
		return;
	}

	require_once FLEXYCONSENT_PATH . 'inc/initPages.php';
	require_once FLEXYCONSENT_PATH . 'pages/startPage.php';

	global $flexyconsent_pages;

	foreach ( $flexyconsent_pages as $flexyconsent_page ) {
		$flexyconsent_template = FLEXYCONSENT_PATH . 'pages/' . $flexyconsent_page['id'] . '.php';

		// A missing template must not take the whole site down; the menu entry
		// is skipped instead (see flexyconsent_add_admin_menu).
		if ( is_readable( $flexyconsent_template ) ) {
			require_once $flexyconsent_template;
		}
	}
}

/**
 * Activation.
 *
 * Note that no mu-plugin is dropped any more; see
 * FC_Migrations::remove_legacy_mu_plugin() for why.
 */
register_activation_hook( __FILE__, 'flexyconsent_activate' );
function flexyconsent_activate() {
	/*
	 * Run the upgrade routines rather than just stamping the version. Stamping
	 * it here would make FC_Migrations::maybe_upgrade() short-circuit on the
	 * next admin_init, so a site upgrading from an older release would never
	 * get its credentials encrypted or its unknown option keys pruned.
	 */
	FC_Migrations::maybe_upgrade();
}

/**
 * Deactivation. Clears the loader left behind by earlier versions.
 */
register_deactivation_hook( __FILE__, 'flexyconsent_deactivated' );
function flexyconsent_deactivated() {
	FC_Migrations::remove_legacy_mu_plugin();
}
