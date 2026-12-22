<?php
/**
 * Accessor for the plugin settings array.
 *
 * All reads and writes go through here so that sanitizing (FC_Settings) and
 * encryption of credential keys happen in exactly one place.
 *
 * Threat model for the encryption below: the key is derived from the wp-config
 * salts, so this protects the API key against disclosure of the *database*
 * alone -- SQL injection, a leaked dump, a shared-host backup. It does not
 * protect against an attacker who can already read wp-config.php, because at
 * that point they hold the derivation material. That is defence in depth, not
 * a secret store.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FC_Options {

	/**
	 * Marks a stored value as ciphertext produced by this class.
	 */
	const PREFIX = 'fcenc1:';

	/**
	 * Read one setting, transparently decrypting credential keys.
	 *
	 * @param string $key Option key.
	 * @return string
	 */
	public static function get( $key ) {
		$all = get_option( FC_Settings::OPTION );

		if ( ! is_array( $all ) || ! isset( $all[ $key ] ) ) {
			return '';
		}

		$value = $all[ $key ];

		if ( FC_Settings::is_secret( $key ) ) {
			$value = self::decrypt( $value );
		}

		return is_string( $value ) ? $value : '';
	}

	/**
	 * Write a batch of settings.
	 *
	 * Disallowed keys and values that fail their sanitizer are dropped rather
	 * than stored, and the whole batch is written once.
	 *
	 * @param array<string, mixed> $pairs Key => value pairs.
	 * @return string[] Keys that were actually written.
	 */
	public static function update( array $pairs ) {
		$all = get_option( FC_Settings::OPTION );

		if ( ! is_array( $all ) ) {
			$all = array();
		}

		$written = array();

		foreach ( $pairs as $key => $value ) {
			if ( ! FC_Settings::is_allowed( $key ) ) {
				continue;
			}

			$clean = FC_Settings::sanitize( $key, $value );

			if ( null === $clean ) {
				continue;
			}

			$all[ $key ] = FC_Settings::is_secret( $key ) ? self::encrypt( $clean ) : $clean;
			$written[]   = $key;
		}

		if ( $written ) {
			update_option( FC_Settings::OPTION, $all );
		}

		return $written;
	}

	/**
	 * Delete every stored setting.
	 */
	public static function reset() {
		update_option( FC_Settings::OPTION, array() );
	}

	/**
	 * Whether the site is far enough through setup to talk to the API.
	 *
	 * @return bool
	 */
	public static function is_connected() {
		return '' !== self::get( 'email' ) && '' !== self::get( 'apiKey' );
	}

	/*
	 * ---------------------------------------------------------------------
	 * Encryption
	 * ---------------------------------------------------------------------
	 */

	/**
	 * Encrypt a credential for storage.
	 *
	 * Falls back to the plaintext value when no crypto extension is available,
	 * so that a site on a minimal PHP build keeps working rather than losing
	 * its connection to the API.
	 *
	 * @param string $value Plaintext.
	 * @return string
	 */
	private static function encrypt( $value ) {
		if ( '' === $value ) {
			return '';
		}

		if ( function_exists( 'sodium_crypto_secretbox' ) ) {
			$nonce  = random_bytes( SODIUM_CRYPTO_SECRETBOX_NONCEBYTES );
			$cipher = sodium_crypto_secretbox( $value, $nonce, self::key( SODIUM_CRYPTO_SECRETBOX_KEYBYTES ) );

			return self::PREFIX . 's:' . base64_encode( $nonce . $cipher );
		}

		if ( function_exists( 'openssl_encrypt' ) ) {
			$iv     = random_bytes( 12 );
			$tag    = '';
			$cipher = openssl_encrypt( $value, 'aes-256-gcm', self::key( 32 ), OPENSSL_RAW_DATA, $iv, $tag );

			if ( false !== $cipher ) {
				return self::PREFIX . 'o:' . base64_encode( $iv . $tag . $cipher );
			}
		}

		return $value;
	}

	/**
	 * Decrypt a stored credential.
	 *
	 * Values without the marker prefix are legacy plaintext written by an
	 * earlier version and are returned as-is; FC_Migrations re-encrypts them.
	 *
	 * @param mixed $stored Stored value.
	 * @return string
	 */
	private static function decrypt( $stored ) {
		if ( ! is_string( $stored ) || '' === $stored ) {
			return '';
		}

		if ( 0 !== strpos( $stored, self::PREFIX ) ) {
			return $stored;
		}

		$body   = substr( $stored, strlen( self::PREFIX ) );
		$scheme = substr( $body, 0, 2 );
		$raw    = base64_decode( substr( $body, 2 ), true );

		if ( false === $raw ) {
			return '';
		}

		if ( 's:' === $scheme && function_exists( 'sodium_crypto_secretbox_open' ) ) {
			$nonce_len = SODIUM_CRYPTO_SECRETBOX_NONCEBYTES;

			if ( strlen( $raw ) <= $nonce_len ) {
				return '';
			}

			$plain = sodium_crypto_secretbox_open(
				substr( $raw, $nonce_len ),
				substr( $raw, 0, $nonce_len ),
				self::key( SODIUM_CRYPTO_SECRETBOX_KEYBYTES )
			);

			return is_string( $plain ) ? $plain : '';
		}

		if ( 'o:' === $scheme && function_exists( 'openssl_decrypt' ) ) {
			if ( strlen( $raw ) <= 28 ) {
				return '';
			}

			$plain = openssl_decrypt(
				substr( $raw, 28 ),
				'aes-256-gcm',
				self::key( 32 ),
				OPENSSL_RAW_DATA,
				substr( $raw, 0, 12 ),
				substr( $raw, 12, 16 )
			);

			return is_string( $plain ) ? $plain : '';
		}

		return '';
	}

	/**
	 * Derive the encryption key from the site salts.
	 *
	 * @param int $length Required key length in bytes.
	 * @return string
	 */
	private static function key( $length ) {
		$material = wp_salt( 'secure_auth' );

		if ( function_exists( 'hash_hkdf' ) ) {
			return hash_hkdf( 'sha256', $material, $length, 'flexyconsent-credentials' );
		}

		return substr( hash( 'sha256', 'flexyconsent-credentials' . $material, true ), 0, $length );
	}
}
