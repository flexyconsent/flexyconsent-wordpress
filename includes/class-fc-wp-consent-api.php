<?php
/**
 * WP Consent API support (wordpress.org/plugins/wp-consent-api).
 *
 * With the WP Consent API plugin active and the FlexyConsent loader printed,
 * FlexyConsent registers as the site's consent management plugin and tells
 * the API what each visitor chose, so plugins that read the API (Google Site
 * Kit, WooCommerce, statistics plugins ...) follow the visitor's choice:
 *
 * - `wp_consent_api_registered_{our basename}` is true (Site Health then
 *   lists FlexyConsent as the consent plugin);
 * - `wp_consent_api_waitfor_consent_hook` is true: the consent type is set in
 *   the browser, by js/wp-consent-api-bridge.js, once the FlexyConsent bundle
 *   knows the visitor's region (it fires `wp_consent_type_defined`);
 * - `wp_get_consent_type` is "optin" when no other plugin set one, so PHP's
 *   wp_has_consent() and the API's script before the bridge has run deny
 *   until the visitor's choice is known. The bridge writes every category on
 *   every page, so from the visitor's second page PHP reads their choice;
 * - `wp_has_consent` is always true for functional (Essential is never
 *   refused), also before the bridge has written its cookie;
 * - the bridge (handle flexyconsent-wp-consent-api, in the footer after the
 *   API's own script) maps the bundle's categories through __fcapi:
 *   Essential -> functional, Analytics -> statistics and
 *   statistics-anonymous, Personalization -> preferences, Marketing ->
 *   marketing.
 *
 * Without the WP Consent API plugin, or with FlexyConsent disabled or not
 * connected (no loader printed), nothing is registered and nothing changes.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FC_WP_Consent_API {

	const HANDLE     = 'flexyconsent-wp-consent-api';
	const API_HANDLE = 'wp-consent-api';
	const SCRIPT     = 'js/wp-consent-api-bridge.js';

	public static function init() {
		// After every plugin has loaded, so WP Consent API's functions exist whatever the load order.
		add_action( 'plugins_loaded', array( __CLASS__, 'register' ), 20 );
	}

	/** The WP Consent API plugin is active (its PHP API is defined). */
	public static function api_active() {
		return function_exists( 'wp_has_consent' ) && function_exists( 'wp_get_consent_type' );
	}

	/** The FlexyConsent loader is printed on the front end (the same test as flexyconsent_inHeader()). */
	public static function loader_active() {
		if ( 'true' !== FC_Options::get( 'enabled' ) ) {
			return false;
		}
		return (bool) FC_Settings::sanitize_script_src( FC_Options::get( 'scriptSrc' ) );
	}

	public static function register() {
		if ( ! self::api_active() || ! self::loader_active() ) {
			return;
		}
		add_filter( 'wp_consent_api_registered_' . self::basename(), '__return_true' );
		add_filter( 'wp_consent_api_waitfor_consent_hook', '__return_true' );
		// Early, and only when nobody set a type: a plugin that sets its own later still wins.
		add_filter( 'wp_get_consent_type', array( __CLASS__, 'consent_type' ), 5 );
		// Essential is never refused: functional is allowed before the bridge has written its cookie too.
		add_filter( 'wp_has_consent', array( __CLASS__, 'has_consent' ), 10, 2 );
		// After WP Consent API registers its script (wp_enqueue_scripts, PHP_INT_MAX - 100).
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'enqueue' ), PHP_INT_MAX );
	}

	/** The plugin's basename, as WP Consent API builds the filter name from it ("flexyconsent/flexyconsent.php"). */
	public static function basename() {
		return plugin_basename( FLEXYCONSENT_FILE );
	}

	/**
	 * @param mixed $type The consent type another filter set, '' when none.
	 * @return mixed
	 */
	public static function consent_type( $type ) {
		return ( is_string( $type ) && '' !== $type ) ? $type : 'optin';
	}

	/**
	 * @param bool   $has_consent What WP Consent API read from the visitor's cookie.
	 * @param string $category    The category asked about.
	 * @return bool
	 */
	public static function has_consent( $has_consent, $category = '' ) {
		return 'functional' === $category ? true : (bool) $has_consent;
	}

	public static function enqueue() {
		// The bridge calls wp_set_consent(): it is printed after the API's script, never without it.
		if ( ! wp_script_is( self::API_HANDLE, 'registered' ) ) {
			return;
		}
		wp_enqueue_script(
			self::HANDLE,
			FLEXYCONSENT_URL . self::SCRIPT,
			array( self::API_HANDLE ),
			FLEXYCONSENT_VERSION,
			true
		);
	}
}
