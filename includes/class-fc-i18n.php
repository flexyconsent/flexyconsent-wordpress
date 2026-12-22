<?php
/**
 * Translation loading.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Loads the plugin's translations, preferring translate.wordpress.org while
 * still falling back to the bundled catalogue string by string.
 */
class FC_I18n {

	const DOMAIN = 'flexyconsent';

	/**
	 * Register the loader.
	 *
	 * Hooked to init rather than run at file scope: since WordPress 6.7,
	 * loading a translation any earlier triggers a _doing_it_wrong() notice.
	 */
	public static function init() {
		add_action( 'init', array( __CLASS__, 'load' ) );
	}

	/**
	 * Load the translations for the current locale.
	 */
	public static function load() {
		load_plugin_textdomain(
			self::DOMAIN,
			false,
			dirname( plugin_basename( FLEXYCONSENT_FILE ) ) . '/languages'
		);

		/*
		 * Only needed when the call above stopped at the wp-content/languages
		 * copy and so never reached the bundle. When there is no downloaded
		 * catalogue it already loaded the bundled file itself, and loading it
		 * a second time would just re-parse the same .mo on every request.
		 */
		if ( self::has_downloaded_catalogue() ) {
			self::load_bundled( FLEXYCONSENT_PATH . 'languages' );
		}
	}

	/**
	 * Whether WordPress has a translation for this plugin in
	 * wp-content/languages/plugins -- i.e. one downloaded from
	 * translate.wordpress.org.
	 *
	 * @return bool
	 */
	private static function has_downloaded_catalogue() {
		$base = WP_LANG_DIR . '/plugins/' . self::DOMAIN . '-' . self::locale();

		// .l10n.php is the compiled format WordPress 6.5 and later prefer.
		return is_readable( $base . '.mo' ) || is_readable( $base . '.l10n.php' );
	}

	/**
	 * Load the bundled catalogue *in addition to* whatever load_plugin_textdomain()
	 * already loaded, so it can fill that translation's gaps.
	 *
	 * This is deliberate, and the ordering is the whole point.
	 *
	 * load_plugin_textdomain() looks in wp-content/languages/plugins first --
	 * where WordPress puts translations downloaded from translate.wordpress.org
	 * -- and returns the moment it finds one. It never reaches the bundled file.
	 * So a community translation does not merge with what ships here, it
	 * replaces it outright.
	 *
	 * That matters because a translation on translate.wordpress.org starts at
	 * zero and fills in over time. The day one Turkish string is approved
	 * there, the whole bundled Turkish catalogue stops being consulted and
	 * every other string reverts to English -- a regression caused by adding a
	 * translation.
	 *
	 * WordPress keeps the *first* translation loaded for any given string
	 * (Translations::merge_with() lets the already-loaded entries win; the 6.5+
	 * WP_Translation_Controller returns the first file that has the string).
	 * Loading the bundle second therefore leaves the community translation
	 * authoritative wherever it has an entry, and supplies ours everywhere it
	 * does not.
	 *
	 * @param string $dir Absolute path to the directory holding the .mo files.
	 * @return bool Whether a bundled catalogue was loaded.
	 */
	public static function load_bundled( $dir ) {
		$locale = self::locale();

		if ( '' === $locale || 'en_US' === $locale ) {
			return false;
		}

		$mofile = rtrim( $dir, '/' ) . '/' . self::DOMAIN . '-' . $locale . '.mo';

		if ( ! is_readable( $mofile ) ) {
			return false;
		}

		// The third argument arrived in WordPress 6.1; older versions simply
		// ignore it, which is why it is safe to pass unconditionally.
		return (bool) load_textdomain( self::DOMAIN, $mofile, $locale );
	}

	/**
	 * The locale to load, resolved the same way load_plugin_textdomain() does
	 * it -- including the plugin_locale filter, so both calls agree on which
	 * file they are looking for.
	 *
	 * @return string
	 */
	private static function locale() {
		return (string) apply_filters( 'plugin_locale', determine_locale(), self::DOMAIN );
	}
}
