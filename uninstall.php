<?php
/**
 * Removes everything the plugin stored.
 *
 * Runs only when the user deletes the plugin, not on deactivation.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( 'flexyconsent_settings' );
delete_option( 'flexyconsent_version' );

// Multisite: clear the same options on every site in the network.
if ( is_multisite() ) {
	$site_ids = get_sites(
		array(
			'fields'                 => 'ids',
			'number'                 => 0,
			'update_site_meta_cache' => false,
		)
	);

	foreach ( $site_ids as $site_id ) {
		switch_to_blog( $site_id );
		delete_option( 'flexyconsent_settings' );
		delete_option( 'flexyconsent_version' );
		restore_current_blog();
	}
}

// Clear the loader that pre-1.2.0 versions dropped into mu-plugins.
if ( defined( 'WPMU_PLUGIN_DIR' ) ) {
	$flexyconsent_loader = WPMU_PLUGIN_DIR . '/flexyconsent-loader.php';

	if ( is_readable( $flexyconsent_loader ) ) {
		$flexyconsent_contents = file_get_contents( $flexyconsent_loader ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents

		if ( is_string( $flexyconsent_contents ) && false !== strpos( $flexyconsent_contents, 'flexyconsent.php' ) ) {
			wp_delete_file( $flexyconsent_loader );
		}
	}
}
