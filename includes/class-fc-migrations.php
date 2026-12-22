<?php
/**
 * Upgrade routines for sites coming from an earlier version.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FC_Migrations {

	/**
	 * Option holding the schema version last migrated to.
	 */
	const VERSION_OPTION = 'flexyconsent_version';

	/**
	 * Hook the upgrade check.
	 */
	public static function init() {
		add_action( 'admin_init', array( __CLASS__, 'maybe_upgrade' ) );
	}

	/**
	 * Run migrations when the stored version is behind the plugin version.
	 */
	public static function maybe_upgrade() {
		$stored = get_option( self::VERSION_OPTION, '0' );

		if ( version_compare( $stored, FLEXYCONSENT_VERSION, '>=' ) ) {
			return;
		}

		self::remove_legacy_mu_plugin();
		self::encrypt_legacy_credentials();
		self::prune_unknown_keys();

		update_option( self::VERSION_OPTION, FLEXYCONSENT_VERSION );
	}

	/**
	 * Delete the mu-plugin loader dropped by earlier versions.
	 *
	 * That file hardcoded the plugin directory as 'flexyconsent', so renaming
	 * the plugin folder left behind an unconditionally loaded require of a
	 * missing file -- a fatal on every request, in a directory that cannot be
	 * disabled from the admin. The front-end script is already emitted from
	 * wp_head at priority -1000, so the loader served no remaining purpose.
	 */
	public static function remove_legacy_mu_plugin() {
		if ( ! defined( 'WPMU_PLUGIN_DIR' ) ) {
			return;
		}

		$file = WPMU_PLUGIN_DIR . '/flexyconsent-loader.php';

		if ( ! is_readable( $file ) ) {
			return;
		}

		// Only remove the file if it is the one this plugin wrote.
		$contents = file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents

		if ( ! is_string( $contents ) || false === strpos( $contents, 'flexyconsent.php' ) ) {
			return;
		}

		wp_delete_file( $file );
	}

	/**
	 * Re-store credentials that were saved in plaintext by earlier versions.
	 */
	public static function encrypt_legacy_credentials() {
		$api_key = FC_Options::get( 'apiKey' );

		if ( '' !== $api_key ) {
			FC_Options::update( array( 'apiKey' => $api_key ) );
		}
	}

	/**
	 * Drop any option keys that are not in the schema.
	 *
	 * Earlier versions let the REST writer create arbitrary keys.
	 */
	public static function prune_unknown_keys() {
		$all = get_option( FC_Settings::OPTION );

		if ( ! is_array( $all ) ) {
			return;
		}

		$pruned = false;

		foreach ( array_keys( $all ) as $key ) {
			if ( ! FC_Settings::is_allowed( $key ) ) {
				unset( $all[ $key ] );
				$pruned = true;
			}
		}

		if ( $pruned ) {
			update_option( FC_Settings::OPTION, $all );
		}
	}
}
