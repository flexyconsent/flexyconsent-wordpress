<?php
/**
 * The plugin's own REST routes.
 *
 * The admin JS talks only to these. Two routes are exposed:
 *
 *  - proxy/<path>  forwards an allowlisted call to the FlexyConsent API with
 *                  the stored credentials attached server-side. A file answer
 *                  (the dashboard's CSV export) is handed back as the file;
 *                  the vendor selection's two public lists are read with a
 *                  GET that carries no credentials.
 *  - option        persists an allowlisted subset of settings.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FC_Rest {

	const NAMESPACE_V1 = 'flexyconsent/v1';

	/**
	 * Hook the route registration.
	 */
	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'register_routes' ) );
		// Last: WordPress sends its CORS headers from this filter too (rest_send_cors_headers, priority 10), and no
		// header can follow the file's body.
		add_filter( 'rest_pre_serve_request', array( __CLASS__, 'serve_file' ), PHP_INT_MAX, 3 );
	}

	/**
	 * Register routes.
	 */
	public static function register_routes() {
		register_rest_route(
			self::NAMESPACE_V1,
			'/proxy/(?P<path>[a-zA-Z0-9\-]+(?:/[a-zA-Z0-9\-]+)*)',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => array( __CLASS__, 'handle_proxy' ),
				'permission_callback' => array( __CLASS__, 'can_manage' ),
				'args'                => array(
					'path' => array(
						'required'          => true,
						'validate_callback' => array( 'FC_Api', 'is_allowed_endpoint' ),
					),
				),
			)
		);

		register_rest_route(
			self::NAMESPACE_V1,
			'/option',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => array( __CLASS__, 'handle_option' ),
				'permission_callback' => array( __CLASS__, 'can_manage' ),
			)
		);
	}

	/**
	 * Only administrators may use these routes.
	 *
	 * The cookie-authenticated REST API already enforces the nonce before this
	 * runs, so the capability check is what matters here.
	 *
	 * @return true|WP_Error
	 */
	public static function can_manage() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error(
				'flexyconsent_forbidden',
				__( 'You are not allowed to do that.', 'flexyconsent' ),
				array( 'status' => rest_authorization_required_code() )
			);
		}

		return true;
	}

	/**
	 * Forward an allowlisted call upstream.
	 *
	 * @param WP_REST_Request $request Incoming request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_proxy( WP_REST_Request $request ) {
		$path = $request->get_param( 'path' );

		// Bootstrap endpoints (sign-up) must work before the site has any
		// credentials -- they are how it connects in the first place.
		if ( ! FC_Api::is_bootstrap_endpoint( $path ) && ! FC_Options::is_connected() ) {
			return new WP_Error(
				'flexyconsent_not_connected',
				__( 'This site is not connected to FlexyConsent yet.', 'flexyconsent' ),
				array( 'status' => 409 )
			);
		}

		$body = $request->get_json_params();

		if ( ! is_array( $body ) ) {
			$body = $request->get_body_params();
		}

		if ( ! is_array( $body ) ) {
			$body = array();
		}

		if ( FC_Api::is_file_endpoint( $path ) ) {
			return self::file_response( FC_Api::download( $path, $body ) );
		}

		// The vendor selection's public lists: a GET upstream without credentials, so there is nothing to capture.
		if ( FC_Api::is_list_endpoint( $path ) ) {
			$list = FC_Api::get_list( $path );
			return is_wp_error( $list ) ? $list : new WP_REST_Response( $list, 200 );
		}

		$result = FC_Api::post( $request->get_param( 'path' ), $body );

		if ( is_wp_error( $result ) ) {
			return $result;
		}

		return new WP_REST_Response( self::capture_credentials( $result ), 200 );
	}

	/**
	 * The answer of a file endpoint for the browser.
	 *
	 * The dashboard's "Export data" (cmp/export-data-stats): the server's CSV
	 * as text/csv with its file name, served byte for byte by serve_file(), as
	 * the FlexyConsent panel downloads it. The server's JSON error answer goes
	 * back as JSON (without any key), like every proxied answer.
	 *
	 * @param array|WP_Error $file What FC_Api::download() returned.
	 * @return WP_REST_Response|WP_Error
	 */
	private static function file_response( $file ) {
		if ( is_wp_error( $file ) ) {
			return $file;
		}

		if ( ! isset( $file['body'] ) || ! is_string( $file['body'] ) ) {
			unset( $file['apiKey'] );
			return new WP_REST_Response( $file, 200 );
		}

		$name = isset( $file['filename'] ) ? (string) $file['filename'] : '';

		return new WP_REST_Response(
			$file['body'],
			200,
			array(
				'Content-Type'        => 'text/csv; charset=UTF-8',
				'Content-Disposition' => 'attachment' . ( '' !== $name ? '; filename="' . $name . '"' : '' ),
			)
		);
	}

	/**
	 * Serve a file answer of the proxy as itself instead of as JSON.
	 *
	 * The REST server JSON-encodes whatever a route returns; for the export
	 * that would hand the browser a quoted, escaped string. Its headers
	 * (text/csv, the file name) are already sent when this filter runs, so
	 * only the body is written here.
	 *
	 * @param bool             $served  Whether the request was already served.
	 * @param WP_HTTP_Response $result  The response.
	 * @param WP_REST_Request  $request The request.
	 * @return bool
	 */
	public static function serve_file( $served, $result, $request ) {
		if ( $served || ! ( $result instanceof WP_HTTP_Response ) || ! ( $request instanceof WP_REST_Request ) ) {
			return $served;
		}

		if ( 0 !== strpos( (string) $request->get_route(), '/' . self::NAMESPACE_V1 . '/proxy/' )
			|| ! FC_Api::is_file_endpoint( (string) $request->get_param( 'path' ) ) ) {
			return $served;
		}

		$data    = $result->get_data();
		$headers = $result->get_headers();

		if ( ! is_string( $data ) || ! isset( $headers['Content-Type'] ) || 0 !== stripos( $headers['Content-Type'], 'text/csv' ) ) {
			return $served;
		}

		echo $data; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the server's CSV, byte for byte, sent as a text/csv attachment.
		return true;
	}

	/**
	 * Persist credentials that arrive in an upstream response, then strip them
	 * from what is handed back to the browser.
	 *
	 * Sign-up and e-mail-change responses carry the account's API key. It used
	 * to travel to the browser, which then wrote it back through the option
	 * route. Capturing it here keeps the key server-side end to end; the admin
	 * JS branches on statusCode rather than on the key, so removing it from the
	 * payload does not change any flow.
	 *
	 * @param array $result Decoded upstream response.
	 * @return array Response safe to return to the browser.
	 */
	private static function capture_credentials( array $result ) {
		$content = isset( $result['content'] ) && is_array( $result['content'] ) ? $result['content'] : array();

		$updates = array();

		foreach ( array( 'apiKey', 'email', 'projectId' ) as $key ) {
			if ( isset( $result[ $key ] ) && is_scalar( $result[ $key ] ) && '' !== $result[ $key ] ) {
				$updates[ $key ] = $result[ $key ];
			} elseif ( isset( $content[ $key ] ) && is_scalar( $content[ $key ] ) && '' !== $content[ $key ] ) {
				$updates[ $key ] = $content[ $key ];
			}
		}

		if ( $updates ) {
			FC_Options::update( $updates );
		}

		// Never echo the key back.
		unset( $result['apiKey'] );

		if ( isset( $result['content']['apiKey'] ) ) {
			unset( $result['content']['apiKey'] );
		}

		return $result;
	}

	/**
	 * Persist settings.
	 *
	 * Accepts the historical shape -- updates[] of {key, value} pairs, with an
	 * optional 'decrypted' flag meaning the value is base64 -- but every key is
	 * checked against the schema and every value passes its sanitizer before
	 * being stored. Credential keys cannot be written from the browser at all.
	 *
	 * @param WP_REST_Request $request Incoming request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_option( WP_REST_Request $request ) {
		$params  = $request->get_json_params();
		$updates = null;

		if ( is_array( $params ) && isset( $params['updates'] ) ) {
			$updates = $params['updates'];
		} else {
			$updates = $request->get_param( 'updates' );
		}

		if ( ! is_array( $updates ) ) {
			return new WP_Error(
				'flexyconsent_bad_request',
				__( 'No settings to update.', 'flexyconsent' ),
				array( 'status' => 400 )
			);
		}

		$pairs    = array();
		$rejected = array();

		foreach ( $updates as $update ) {
			if ( ! is_array( $update ) || ! isset( $update['key'] ) || ! is_string( $update['key'] ) ) {
				continue;
			}

			$key = $update['key'];

			// The browser is never a source of truth for credentials.
			if ( FC_Settings::is_secret( $key ) || ! FC_Settings::is_allowed( $key ) ) {
				$rejected[] = $key;
				continue;
			}

			$value = isset( $update['value'] ) ? $update['value'] : '';

			/*
			 * The 'decrypted' flag means "this value is base64". The admin JS
			 * has never been consistent about it -- the sign-up path flags
			 * scriptSrc as base64 while the refresh path sent the same field as
			 * a plain URL -- so rather than trust the flag, try the decoded
			 * form and fall back to the raw one, keeping whichever satisfies
			 * the key's sanitizer.
			 */
			if ( ! empty( $update['decrypted'] ) && is_string( $value ) ) {
				$decoded = base64_decode( $value, true );

				if ( is_string( $decoded ) && '' !== $decoded && null !== FC_Settings::sanitize( $key, $decoded ) ) {
					$value = $decoded;
				}
			}

			$pairs[ $key ] = $value;
		}

		$written = FC_Options::update( $pairs );

		// A key can also be dropped by failing its sanitizer, not just by
		// being disallowed. Report those too, so a caller is never told a
		// value was stored when it was discarded.
		$rejected = array_merge( $rejected, array_diff( array_keys( $pairs ), $written ) );

		return new WP_REST_Response(
			array(
				'status'   => 'Success',
				'updated'  => $written,
				'rejected' => array_values( array_unique( $rejected ) ),
			),
			200
		);
	}
}
