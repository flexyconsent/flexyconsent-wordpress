<?php
/**
 * Option schema for the plugin settings array.
 *
 * Every key that may be persisted is declared here with its own sanitizer.
 * Anything not declared is rejected outright, so the REST writer can never
 * introduce arbitrary keys into the option.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FC_Settings {

	/**
	 * Name of the wp_options row holding the settings array.
	 */
	const OPTION = 'flexyconsent_settings';

	/**
	 * Registered setting group. Must match the group passed to settings_fields().
	 */
	const GROUP = 'flexyconsent_settings_group';

	/**
	 * Only this domain (and its subdomains) may serve the front-end CMP script.
	 */
	const SCRIPT_HOST = 'flexyconsent.com';

	/**
	 * Declared keys and the callback that sanitizes each one.
	 *
	 * 'secret' keys are stored encrypted and are never exposed to the browser.
	 *
	 * @return array<string, array{sanitize: callable, secret?: bool}>
	 */
	private static function schema() {
		return array(
			'email'      => array( 'sanitize' => array( __CLASS__, 'sanitize_account' ) ),
			'apiKey'     => array( 'sanitize' => array( __CLASS__, 'sanitize_api_key' ), 'secret' => true ),
			'projectId'  => array( 'sanitize' => array( __CLASS__, 'sanitize_id' ) ),
			'enabled'    => array( 'sanitize' => array( __CLASS__, 'sanitize_bool_string' ) ),
			'script'     => array( 'sanitize' => array( __CLASS__, 'sanitize_opaque' ) ),
			'scriptSrc'  => array( 'sanitize' => array( __CLASS__, 'sanitize_script_src' ) ),
			'updateTime' => array( 'sanitize' => array( __CLASS__, 'sanitize_timestamp' ) ),
		);
	}

	/**
	 * Whether a key may be persisted at all.
	 *
	 * @param string $key Candidate option key.
	 * @return bool
	 */
	public static function is_allowed( $key ) {
		return is_string( $key ) && isset( self::schema()[ $key ] );
	}

	/**
	 * Whether a key holds a credential that must stay server-side.
	 *
	 * @param string $key Option key.
	 * @return bool
	 */
	public static function is_secret( $key ) {
		$schema = self::schema();
		return isset( $schema[ $key ]['secret'] ) && $schema[ $key ]['secret'];
	}

	/**
	 * Run a single value through its declared sanitizer.
	 *
	 * @param string $key   Option key. Must be allowed.
	 * @param mixed  $value Raw value.
	 * @return mixed|null Sanitized value, or null if the value is unusable.
	 */
	public static function sanitize( $key, $value ) {
		if ( ! self::is_allowed( $key ) ) {
			return null;
		}

		$schema = self::schema();

		return call_user_func( $schema[ $key ]['sanitize'], $value );
	}

	/**
	 * Sanitize the whole settings array. Registered as the option's
	 * sanitize_callback, replacing the previous sanitize_text_field() which
	 * silently flattened the array to an empty string.
	 *
	 * @param mixed $input Incoming option value.
	 * @return array
	 */
	public static function sanitize_option( $input ) {
		if ( ! is_array( $input ) ) {
			return array();
		}

		$clean = array();

		foreach ( $input as $key => $value ) {
			if ( ! self::is_allowed( $key ) ) {
				continue;
			}

			/*
			 * This callback runs on every update_option() for the settings
			 * option, so it re-processes values that are already stored. Secret
			 * keys are held as ciphertext (FC_Options), which no plaintext
			 * sanitizer would accept -- re-sanitizing it would drop the key and
			 * disconnect the plugin. FC_Options has already sanitized the
			 * plaintext before encrypting, and the browser cannot write secret
			 * keys at all, so a stored non-empty string is preserved as-is.
			 */
			if ( self::is_secret( $key ) ) {
				if ( is_string( $value ) && '' !== $value ) {
					$clean[ $key ] = $value;
				}
				continue;
			}

			$sanitized = self::sanitize( $key, $value );

			if ( null !== $sanitized ) {
				$clean[ $key ] = $sanitized;
			}
		}

		return $clean;
	}

	/*
	 * ---------------------------------------------------------------------
	 * Per-key sanitizers
	 * ---------------------------------------------------------------------
	 */

	/**
	 * The account identifier FlexyConsent returns in the "email" field.
	 *
	 * For a WordPress-provisioned account this is NOT a real e-mail address but
	 * an opaque token such as "wpeuaj1763621442977"; for others it may be a
	 * real address. sanitize_email() would silently blank the token form, which
	 * disconnected the plugin on the next option write, so both shapes are
	 * accepted here. An invalid value returns null (leave the stored value
	 * untouched) rather than '' (wipe it).
	 *
	 * @param mixed $value Raw value.
	 * @return string|null
	 */
	public static function sanitize_account( $value ) {
		if ( ! is_scalar( $value ) ) {
			return null;
		}

		$value = trim( (string) $value );

		if ( '' === $value ) {
			return '';
		}

		if ( ! preg_match( '/^[A-Za-z0-9@._+\-]{1,254}$/', $value ) ) {
			return null;
		}

		return $value;
	}

	/**
	 * API keys are opaque tokens; allow only token-safe characters so a value
	 * can never break out into surrounding contexts.
	 *
	 * @param mixed $value Raw value.
	 * @return string|null
	 */
	public static function sanitize_api_key( $value ) {
		if ( ! is_scalar( $value ) ) {
			return null;
		}

		$value = trim( (string) $value );

		if ( '' === $value ) {
			return '';
		}

		if ( ! preg_match( '/^[A-Za-z0-9._\-]{1,255}$/', $value ) ) {
			return null;
		}

		return $value;
	}

	/**
	 * Numeric identifier.
	 *
	 * @param mixed $value Raw value.
	 * @return string|null
	 */
	public static function sanitize_id( $value ) {
		if ( ! is_scalar( $value ) ) {
			return null;
		}

		$value = trim( (string) $value );

		if ( '' === $value ) {
			return '';
		}

		return ctype_digit( $value ) ? $value : null;
	}

	/**
	 * The front end compares this against the string 'true', so the stored
	 * shape is preserved rather than cast to a real boolean.
	 *
	 * @param mixed $value Raw value.
	 * @return string
	 */
	public static function sanitize_bool_string( $value ) {
		if ( is_bool( $value ) ) {
			return $value ? 'true' : 'false';
		}

		return ( is_scalar( $value ) && 'true' === strtolower( trim( (string) $value ) ) ) ? 'true' : 'false';
	}

	/**
	 * Value that is stored but never rendered. Bounded to keep the option row
	 * from growing without limit.
	 *
	 * @param mixed $value Raw value.
	 * @return string|null
	 */
	public static function sanitize_opaque( $value ) {
		if ( ! is_scalar( $value ) ) {
			return null;
		}

		return substr( (string) $value, 0, 64000 );
	}

	/**
	 * URL of the front-end CMP script.
	 *
	 * This value is emitted as a <script src> on every public page view, so it
	 * is the highest-value target in the option. It must be https and must live
	 * on the FlexyConsent domain; anything else is rejected.
	 *
	 * @param mixed $value Raw value.
	 * @return string|null
	 */
	public static function sanitize_script_src( $value ) {
		if ( ! is_scalar( $value ) ) {
			return null;
		}

		$value = trim( (string) $value );

		if ( '' === $value ) {
			return '';
		}

		$url = esc_url_raw( $value, array( 'https' ) );

		if ( '' === $url ) {
			return null;
		}

		$host = wp_parse_url( $url, PHP_URL_HOST );

		if ( ! is_string( $host ) || '' === $host ) {
			return null;
		}

		$host = strtolower( $host );

		if ( self::SCRIPT_HOST !== $host && ! self::str_ends_with( $host, '.' . self::SCRIPT_HOST ) ) {
			return null;
		}

		return $url;
	}

	/**
	 * Millisecond timestamp as produced by Date.now() in the admin JS.
	 *
	 * @param mixed $value Raw value.
	 * @return string|null
	 */
	public static function sanitize_timestamp( $value ) {
		if ( ! is_scalar( $value ) ) {
			return null;
		}

		$value = trim( (string) $value );

		if ( '' === $value ) {
			return '';
		}

		return ctype_digit( $value ) ? $value : null;
	}

	/**
	 * PHP 7.4 compatible str_ends_with().
	 *
	 * @param string $haystack Subject.
	 * @param string $needle   Suffix.
	 * @return bool
	 */
	private static function str_ends_with( $haystack, $needle ) {
		$length = strlen( $needle );

		if ( 0 === $length ) {
			return true;
		}

		return substr( $haystack, -$length ) === $needle;
	}
}
