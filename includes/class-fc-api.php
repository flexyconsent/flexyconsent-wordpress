<?php
/**
 * Server-side client for the FlexyConsent REST API.
 *
 * The API key lives only here. It is read from the encrypted option, injected
 * into the outbound request body, and never returned to the browser.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
require_once __DIR__ . '/class-fc-form-consents.php';

final class FC_Api {

	/**
	 * Default API base. Filterable via 'flexyconsent_api_base'.
	 */
	const BASE = 'https://flexyconsent.com/rest/';

	/**
	 * Seconds to wait on an upstream call.
	 */
	const TIMEOUT = 20;

	/**
	 * Seconds to wait on a file answer: the dashboard export is one row per
	 * visitor-day of the range and takes longer than a JSON call.
	 */
	const TIMEOUT_FILE = 60;

	/**
	 * Paths the proxy is permitted to reach.
	 *
	 * This is what stops the proxy route from being a general-purpose SSRF
	 * relay: the caller supplies a path, but only these are ever dispatched.
	 *
	 * @var string[]
	 */
	private static $endpoints = array(
		'cmp/adtech-findings',
		'cmp/cm-language',
		'cmp/consent-logs',
		'cmp/cookie-policy',
		'cmp/data-stats',
		'cmp/data-stats-experiment',
		'cmp/data-stats-regions',
		'cmp/data-stats-simple',
		'cmp/data-stats-sources',
		'cmp/export-data-stats',
		'cmp/form-consents-config',
		'cmp/form-consents-save',
		'cmp/form-consents-records',
		'cmp/gacproviders',
		'cmp/page-cookies',
		'cmp/page-cookies-scanner',
		'cmp/page-cookies-scan-diff',
		'cmp/page-cookies-unseen',
		'cmp/privacy-erase',
		'cmp/privacy-export',
		'cmp/privacy-lookup',
		'cmp/scriptcode',
		'cmp/vendorlist',
		'countries',
		'document/getCompany',
		'document/render',
		'package/get-exceeded-subscriptions',
		'package/list',
		'package/update',
		'payment/pay',
		'payment/unsubscribe',
		'project-domain/create',
		'project-domain/delete',
		'project-domain/get',
		'project-domain/list',
		'project-domain/start',
		'project-domain/update',
		'project/config',
		'project/get',
		'project/list',
		'project/preview',
		'scriptcode',
		'user/delete',
		'user/get',
		'user/update',
		'user/updateemail',
		'users',
	);

	/**
	 * Endpoints that establish the connection and therefore must be reachable
	 * before the site has any stored credentials. Without this the proxy would
	 * refuse the very call that signs the site up, so a fresh install could
	 * never connect.
	 *
	 * @var string[]
	 */
	private static $bootstrap = array(
		'users',
	);

	/**
	 * Endpoints that answer with a file (a CSV) instead of JSON. They go
	 * through download(), which hands the body back unchanged; post() would
	 * reject it as an unreadable response.
	 *
	 * @var string[]
	 */
	private static $file_endpoints = array(
		'cmp/export-data-stats',
	);

	/**
	 * The public lists the Website Settings page reads, each with its fixed
	 * query: the vendor selection's IAB vendors (the GVL in English) and
	 * Google's ad technology providers (cmp-flexyconsent-web
	 * docs/vendor-selection.md, "Panel"). The server answers them to a GET
	 * without credentials, so get_list() sends none and nothing of the
	 * caller's.
	 *
	 * @var array<string, array<string, string>>
	 */
	private static $list_endpoints = array(
		'cmp/gacproviders' => array(),
		'cmp/vendorlist'   => array( 'l' => 'en', 'r' => 'gdpr' ),
	);

	/**
	 * Whether a caller-supplied path is dispatchable.
	 *
	 * @param string $path Endpoint path, without the base.
	 * @return bool
	 */
	public static function is_allowed_endpoint( $path ) {
		return null !== self::canonical( $path );
	}

	/**
	 * The allowlist entry a path names, spelled as the server routes it.
	 *
	 * Paths are matched without regard to case, but the server dispatches the
	 * document commands case-sensitively (document/getCompany): what is sent
	 * upstream is the allowlist's spelling, never the caller's.
	 *
	 * @param string $path Endpoint path, without the base.
	 * @return string|null
	 */
	private static function canonical( $path ) {
		$path = self::normalize( $path );

		foreach ( self::$endpoints as $endpoint ) {
			if ( strtolower( $endpoint ) === $path ) {
				return $endpoint;
			}
		}

		return null;
	}

	/**
	 * Whether an endpoint may be called before the site is connected.
	 *
	 * @param string $path Endpoint path, without the base.
	 * @return bool
	 */
	public static function is_bootstrap_endpoint( $path ) {
		return in_array( self::normalize( $path ), self::$bootstrap, true );
	}

	/**
	 * Whether an endpoint answers with a file (see download()).
	 *
	 * @param string $path Endpoint path, without the base.
	 * @return bool
	 */
	public static function is_file_endpoint( $path ) {
		return in_array( self::normalize( $path ), self::$file_endpoints, true );
	}

	/**
	 * Whether an endpoint is one of the public lists (see get_list()).
	 *
	 * @param string $path Endpoint path, without the base.
	 * @return bool
	 */
	public static function is_list_endpoint( $path ) {
		return isset( self::$list_endpoints[ self::normalize( $path ) ] );
	}

	/**
	 * All dispatchable endpoints.
	 *
	 * @return string[]
	 */
	public static function endpoints() {
		return self::$endpoints;
	}

	/**
	 * Strip stray slashes and casing differences from a path.
	 *
	 * @param string $path Endpoint path.
	 * @return string
	 */
	private static function normalize( $path ) {
		return strtolower( trim( (string) $path, "/ \t\n\r\0\x0B" ) );
	}

	/**
	 * Call an upstream endpoint with the stored credentials attached.
	 *
	 * @param string               $path Endpoint path, without the base.
	 * @param array<string, mixed> $body Request body, credentials excluded.
	 * @return array|WP_Error Decoded response, or an error.
	 */
	public static function post( $path, array $body = array() ) {
		$path = self::normalize( $path );

		// A public list is read with a GET that carries no credentials.
		if ( self::is_list_endpoint( $path ) ) {
			return self::get_list( $path );
		}

		$body = self::prepare( $path, $body );

		if ( is_wp_error( $body ) ) {
			return $body;
		}

		$response = self::send( $path, $body, 'application/json', self::TIMEOUT );

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$code = wp_remote_retrieve_response_code( $response );
		$data = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( $code < 200 || $code > 299 ) {
			return self::upstream_error( $data );
		}

		if ( ! is_array( $data ) ) {
			return new WP_Error(
				'flexyconsent_upstream_malformed',
				__( 'FlexyConsent returned an unreadable response.', 'flexyconsent' ),
				array( 'status' => 502 )
			);
		}

		if (isset(self::$project_fields[$path]) && 0 === strpos($path, 'cmp/form-consents-') && $path !== 'cmp/form-consents-records' && ($data['statusCode'] ?? 1) === 0 && isset($data['cmpFormConsents']) && is_array($data['cmpFormConsents'])) {
			FC_Form_Consents::remember($body['projectId'], $data['cmpFormConsents']);
		}
		return $data;
	}

	/**
	 * Read one of the public lists of the vendor selection (Website Settings >
	 * Consent & Privacy > IAB TCF, "Vendors used on this website").
	 *
	 * A GET with the list's fixed query and no credentials, as the panel reads
	 * them. The answer keeps the server's shape with only what the page shows:
	 * cmp/vendorlist's content.vendors as {id, name} per vendor (and
	 * deletedDate, by which the page leaves a vendor out), cmp/gacproviders'
	 * content as [{i, n}]. The GVL is some 850 KB; its purposes, policies and
	 * retention periods never reach the browser. An answer that is not the
	 * list keeps only statusCode and statusMessage.
	 *
	 * @param string $path Endpoint path, without the base.
	 * @return array|WP_Error
	 */
	public static function get_list( $path ) {
		$path = self::normalize( $path );

		if ( ! self::is_list_endpoint( $path ) ) {
			return self::not_allowed();
		}

		$url   = trailingslashit( apply_filters( 'flexyconsent_api_base', self::BASE ) ) . self::canonical( $path );
		$query = self::$list_endpoints[ $path ];

		if ( $query ) {
			$url .= '?' . http_build_query( $query, '', '&' );
		}

		$response = wp_remote_get(
			$url,
			array(
				'timeout'     => self::TIMEOUT,
				'redirection' => 0,
				'sslverify'   => true,
				'headers'     => array( 'Accept' => 'application/json' ),
			)
		);

		if ( is_wp_error( $response ) ) {
			return new WP_Error(
				'flexyconsent_upstream_unreachable',
				__( 'Could not reach FlexyConsent. Please try again.', 'flexyconsent' ),
				array( 'status' => 502 )
			);
		}

		$code = wp_remote_retrieve_response_code( $response );
		$data = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( $code < 200 || $code > 299 ) {
			return self::upstream_error( $data );
		}

		if ( ! is_array( $data ) ) {
			return new WP_Error(
				'flexyconsent_upstream_malformed',
				__( 'FlexyConsent returned an unreadable response.', 'flexyconsent' ),
				array( 'status' => 502 )
			);
		}

		return 'cmp/vendorlist' === $path ? self::slim_vendor_list( $data ) : self::slim_provider_list( $data );
	}

	/**
	 * The status of a list answer that carries no list: never 0.
	 *
	 * @param array $data Decoded answer.
	 * @return array
	 */
	private static function list_status( array $data ) {
		$code = isset( $data['statusCode'] ) && is_int( $data['statusCode'] ) && 0 !== $data['statusCode'] ? $data['statusCode'] : 1;
		$out  = array( 'statusCode' => $code );

		if ( isset( $data['statusMessage'] ) && is_string( $data['statusMessage'] ) ) {
			$out['statusMessage'] = $data['statusMessage'];
		}

		return $out;
	}

	/**
	 * cmp/vendorlist with each vendor's id, name and deletedDate only.
	 *
	 * @param array $data Decoded answer.
	 * @return array
	 */
	private static function slim_vendor_list( array $data ) {
		$vendors = isset( $data['content']['vendors'] ) ? $data['content']['vendors'] : null;

		if ( ! isset( $data['statusCode'] ) || 0 !== $data['statusCode'] || ! is_array( $vendors ) ) {
			return self::list_status( $data );
		}

		$out = array();

		foreach ( $vendors as $key => $vendor ) {
			if ( ! is_array( $vendor ) ) {
				continue;
			}

			$row = array(
				'id'   => isset( $vendor['id'] ) && is_scalar( $vendor['id'] ) ? $vendor['id'] : null,
				'name' => isset( $vendor['name'] ) && is_scalar( $vendor['name'] ) ? (string) $vendor['name'] : '',
			);

			if ( ! empty( $vendor['deletedDate'] ) && is_scalar( $vendor['deletedDate'] ) ) {
				$row['deletedDate'] = (string) $vendor['deletedDate'];
			}

			$out[ (string) $key ] = $row;
		}

		$slim = array(
			'statusCode' => 0,
			// An object even when empty, as the server sends it.
			'content'    => array( 'vendors' => (object) $out ),
		);

		if ( isset( $data['vendorListVersion'] ) && is_int( $data['vendorListVersion'] ) ) {
			$slim['vendorListVersion'] = $data['vendorListVersion'];
		}

		return $slim;
	}

	/**
	 * cmp/gacproviders with each provider's id (i) and name (n) only.
	 *
	 * @param array $data Decoded answer.
	 * @return array
	 */
	private static function slim_provider_list( array $data ) {
		$providers = isset( $data['content'] ) ? $data['content'] : null;

		if ( ! isset( $data['statusCode'] ) || 0 !== $data['statusCode'] || ! is_array( $providers ) ) {
			return self::list_status( $data );
		}

		$out = array();

		foreach ( $providers as $provider ) {
			if ( ! is_array( $provider ) ) {
				continue;
			}

			$out[] = array(
				'i' => isset( $provider['i'] ) && is_scalar( $provider['i'] ) ? $provider['i'] : null,
				'n' => isset( $provider['n'] ) && is_scalar( $provider['n'] ) ? (string) $provider['n'] : '',
			);
		}

		$slim = array(
			'statusCode' => 0,
			'content'    => $out,
		);

		if ( isset( $data['version'] ) && is_scalar( $data['version'] ) ) {
			$slim['version'] = $data['version'];
		}

		return $slim;
	}

	/**
	 * Call an endpoint that answers with a file: the dashboard's "Export data"
	 * (cmp/export-data-stats), the server's CSV of one row per visitor-day.
	 *
	 * A CSV answer comes back as the server sent it -- the body byte for byte
	 * and its file name -- for FC_Rest to hand to the browser as a download.
	 * A JSON answer (the server's error: user or project not found) comes back
	 * decoded, like any post() answer.
	 *
	 * @param string               $path Endpoint path, without the base.
	 * @param array<string, mixed> $body Request body, credentials excluded.
	 * @return array|WP_Error array('body' => string, 'filename' => string) for
	 *                        a file, the decoded answer otherwise, or an error.
	 */
	public static function download( $path, array $body = array() ) {
		$path = self::normalize( $path );

		if ( ! self::is_file_endpoint( $path ) ) {
			return self::not_allowed();
		}

		$body = self::prepare( $path, $body );

		if ( is_wp_error( $body ) ) {
			return $body;
		}

		// projectId 0 exports every project of the account: never from here.
		if ( empty( $body['projectId'] ) ) {
			return new WP_Error(
				'flexyconsent_not_connected',
				__( 'This site is not connected to FlexyConsent yet.', 'flexyconsent' ),
				array( 'status' => 409 )
			);
		}

		$response = self::send( $path, $body, 'text/csv, application/json', self::TIMEOUT_FILE );

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$code = wp_remote_retrieve_response_code( $response );
		$raw  = (string) wp_remote_retrieve_body( $response );
		$type = self::header( $response, 'content-type' );

		// text/csv;charset=UTF-8 -- compared by its start, never as a whole.
		if ( $code >= 200 && $code <= 299 && 0 === stripos( $type, 'text/csv' ) ) {
			return array(
				'body'     => $raw,
				'filename' => self::attachment_filename( self::header( $response, 'content-disposition' ) ),
			);
		}

		$data = json_decode( $raw, true );

		if ( $code >= 200 && $code <= 299 && is_array( $data ) ) {
			return $data;
		}

		return self::upstream_error( is_array( $data ) ? $data : null );
	}

	/**
	 * The file name of a Content-Disposition header, as the server wrote it.
	 *
	 * Only what cannot travel in a header or would name a folder is taken out:
	 * line breaks and other control characters, quotes, backslashes and
	 * slashes. '' when the header names no file.
	 *
	 * @param string $disposition Content-Disposition header value.
	 * @return string
	 */
	public static function attachment_filename( $disposition ) {
		$name = '';

		if ( is_string( $disposition ) && preg_match( '/filename\s*=\s*(?:"([^"]*)"|([^;]*))/i', $disposition, $m ) ) {
			$name = isset( $m[2] ) && '' !== $m[2] ? $m[2] : $m[1];
		}

		return trim( (string) preg_replace( '/[\x00-\x1F\x7F"\\\\\/]/', '', $name ) );
	}

	/**
	 * Fields of the commands that act on this site's configured project.
	 *
	 * Form consent commands always act on this site's configured project. So
	 * does the cookie list's language (cmp/cm-language), which saves it to
	 * every consent project of the account and answers the values of this
	 * site's project, and the dashboard's export (cmp/export-data-stats),
	 * whose projectId 0 would export every project of the account. Only the
	 * listed fields are sent; projectId is always the stored one.
	 *
	 * @var array<string, string[]>
	 */
	private static $project_fields = array(
		'cmp/cm-language'            => array( 'language', 'picker' ),
		'cmp/export-data-stats'      => array( 'startDate', 'endDate' ),
		'cmp/form-consents-config'   => array(),
		'cmp/form-consents-save'     => array( 'cmpFormConsents', 'expectedRevision' ),
		'cmp/form-consents-records'  => array( 'formId', 'beforeId', 'limit', 'receiptId' ),
	);

	/**
	 * Fields of the Documents page's commands (document/getCompany, document/render).
	 *
	 * The website's company details and the documents made from them: only the
	 * listed fields are sent, the company only with its twelve fields as text.
	 * The server checks that the website (projectDomainId) is the account's.
	 *
	 * @var array<string, string[]>
	 */
	private static $command_fields = array(
		'document/getcompany' => array( 'projectDomainId' ),
		'document/render'     => array( 'projectDomainId', 'documentTypeCode', 'languageCode', 'lastUpdated', 'effectiveDate', 'company', 'save' ),
	);

	/**
	 * The company fields document/render saves (DocumentCommands.upsertCompany).
	 *
	 * @var string[]
	 */
	private static $company_fields = array(
		'name', 'address', 'country', 'email', 'phone', 'websiteUrl', 'serviceName',
		'pricingUrl', 'privacyUrl', 'termsUrl', 'companyRegNo', 'legalEntity',
	);

	/**
	 * The outbound body of an allowlisted call: the command's own fields and
	 * project, and the stored credentials -- never the caller's.
	 *
	 * @param string               $path Normalised endpoint path.
	 * @param array<string, mixed> $body Request body from the caller.
	 * @return array|WP_Error
	 */
	private static function prepare( $path, array $body ) {
		if ( ! self::is_allowed_endpoint( $path ) ) {
			return self::not_allowed();
		}

		if ( isset( self::$project_fields[ $path ] ) ) {
			$body = array_intersect_key( $body, array_flip( self::$project_fields[ $path ] ) );
			$body['projectId'] = (int) FC_Options::get( 'projectId' );
		}

		if ( isset( self::$command_fields[ $path ] ) ) {
			$body = self::document_body( self::$command_fields[ $path ], $body );
		}

		// Credentials are set here, never taken from the caller.
		unset( $body['apiKey'], $body['email'] );

		// Only when there are some. Before the site is connected both are '',
		// and the sign-up call (`users`) treats a present "email" as the
		// account to create: "" reaches ApiKeyUtils.encodeKey and fails with
		// "Can not encode NULL or empty byte array." Absent, it generates one.
		foreach ( array( 'email', 'apiKey' ) as $key ) {
			$value = FC_Options::get( $key );

			if ( '' !== $value ) {
				$body[ $key ] = $value;
			}
		}

		return $body;
	}

	/**
	 * The listed fields of a document command, each in the type the server reads.
	 *
	 * @param string[]             $fields Allowed fields.
	 * @param array<string, mixed> $body   Request body from the caller.
	 * @return array<string, mixed>
	 */
	private static function document_body( array $fields, array $body ) {
		$out = array();

		foreach ( $fields as $field ) {
			if ( ! array_key_exists( $field, $body ) ) {
				continue;
			}

			$value = $body[ $field ];

			if ( 'projectDomainId' === $field ) {
				$out[ $field ] = (int) $value;
			} elseif ( 'save' === $field ) {
				$out[ $field ] = true === $value || 1 === $value || 'true' === $value || '1' === $value;
			} elseif ( 'company' === $field ) {
				if ( ! is_array( $value ) ) {
					continue;
				}

				$company = array();

				foreach ( self::$company_fields as $key ) {
					$company[ $key ] = isset( $value[ $key ] ) && is_scalar( $value[ $key ] ) ? (string) $value[ $key ] : '';
				}

				$out[ $field ] = $company;
			} elseif ( is_scalar( $value ) ) {
				$out[ $field ] = (string) $value;
			}
		}

		return $out;
	}

	/**
	 * POST the body upstream.
	 *
	 * @param string               $path    Normalised endpoint path.
	 * @param array<string, mixed> $body    Prepared body.
	 * @param string               $accept  Accept header.
	 * @param int                  $timeout Seconds.
	 * @return array|WP_Error The HTTP response, or an error.
	 */
	private static function send( $path, array $body, $accept, $timeout ) {
		$url = trailingslashit( apply_filters( 'flexyconsent_api_base', self::BASE ) ) . self::canonical( $path );

		$response = wp_remote_post(
			$url,
			array(
				'timeout'     => $timeout,
				'redirection' => 0,
				'sslverify'   => true,
				'headers'     => array(
					'Content-Type' => 'application/json; charset=utf-8',
					'Accept'       => $accept,
				),
				'body'        => wp_json_encode( $body ),
			)
		);

		if ( is_wp_error( $response ) ) {
			return new WP_Error(
				'flexyconsent_upstream_unreachable',
				__( 'Could not reach FlexyConsent. Please try again.', 'flexyconsent' ),
				array( 'status' => 502 )
			);
		}

		return $response;
	}

	/**
	 * One response header as a string (the first, when it was sent twice).
	 *
	 * @param array  $response HTTP response.
	 * @param string $name     Header name.
	 * @return string
	 */
	private static function header( $response, $name ) {
		$value = wp_remote_retrieve_header( $response, $name );

		if ( is_array( $value ) ) {
			$value = reset( $value );
		}

		return is_string( $value ) ? $value : '';
	}

	/**
	 * @return WP_Error
	 */
	private static function not_allowed() {
		return new WP_Error(
			'flexyconsent_endpoint_not_allowed',
			__( 'That endpoint is not available.', 'flexyconsent' ),
			array( 'status' => 400 )
		);
	}

	/**
	 * @param array|null $data Decoded upstream answer, if any.
	 * @return WP_Error
	 */
	private static function upstream_error( $data ) {
		return new WP_Error(
			'flexyconsent_upstream_error',
			__( 'FlexyConsent returned an error.', 'flexyconsent' ),
			array(
				'status'   => 502,
				'upstream' => is_array( $data ) ? $data : null,
			)
		);
	}
}
