<?php
/**
 * Keeps the consent loader a plain, synchronous head script.
 *
 * The loader (handle `flexyconsent-cmp`, enqueued by flexyconsent_inHeader()
 * on wp_head at priority -1000) installs the auto blocker's hooks and the IAB
 * API stubs (__tcfapi, __gpp, __uspapi). It only works if it runs before every
 * ad and tracking tag on the page. Optimisation and caching plugins that
 * defer, delay, combine or async every script would run it after those tags,
 * so they are told to leave it alone, in the ways each documents:
 *
 *  - attributes on our own <script> tag (script_loader_tag), and
 *  - their exclusion filters, where they have a stable one.
 *
 * Nothing here adds async or defer, and a loading strategy set on our handle
 * by someone else (wp_script_add_data( ..., 'strategy', ... ), WP 6.3+) is
 * removed. Only the `flexyconsent-cmp` tag is touched.
 *
 * @package FlexyConsent
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FC_Loader_Tag {

	const HANDLE = 'flexyconsent-cmp';

	/**
	 * Matches the loader's URL in the URL-pattern exclusion lists: every host
	 * FC_Settings::sanitize_script_src() accepts (flexyconsent.com and its
	 * subdomains) ends in it.
	 */
	const URL_PATTERN = 'flexyconsent.com/';

	/**
	 * Opt-out attributes, written right after "<script" (Cloudflare reads
	 * data-cfasync before src). An empty value is a boolean attribute.
	 *
	 * @return array<string,string>
	 */
	public static function opt_out_attributes() {
		return array(
			'data-cfasync'             => 'false', // Cloudflare Rocket Loader.
			'nowprocket'               => '',      // WP Rocket: "Delay JavaScript execution".
			'data-no-optimize'         => '1',     // LiteSpeed Cache: every JS optimisation.
			'data-no-defer'            => '1',     // LiteSpeed Cache: "Load JS Deferred" / delayed.
			'data-no-minify'           => '1',     // LiteSpeed Cache: JS minify.
			'data-noptimize'           => '1',     // Autoptimize.
			'data-wpfc-render'         => 'false', // WP Fastest Cache: render-blocking JS.
			'data-jetpack-boost'       => 'ignore', // Jetpack Boost: "Defer non-essential JavaScript".
			'data-wpmeteor-nooptimize' => 'true',  // WP Meteor.
		);
	}

	/** Attributes that would make the loader run late; dropped from our tag. */
	private static $late_attributes = array( 'async', 'defer', 'data-wp-strategy' );

	public static function init() {
		// Last, so attributes another filter added to our tag are seen (and async/defer removed).
		add_filter( 'script_loader_tag', array( __CLASS__, 'filter_tag' ), PHP_INT_MAX, 3 );
		// wp_print_scripts fires in wp_print_head_scripts(), just before the head queue is printed.
		add_action( 'wp_print_scripts', array( __CLASS__, 'keep_blocking' ), PHP_INT_MAX );

		// WP Rocket: arrays of URL patterns.
		add_filter( 'rocket_delay_js_exclusions', array( __CLASS__, 'exclude_url' ), PHP_INT_MAX );
		add_filter( 'rocket_exclude_defer_js', array( __CLASS__, 'exclude_url' ), PHP_INT_MAX );
		add_filter( 'rocket_exclude_js', array( __CLASS__, 'exclude_url' ), PHP_INT_MAX );
		// LiteSpeed Cache: JS optimisation and deferral excludes (URL substrings).
		add_filter( 'litespeed_optimize_js_excludes', array( __CLASS__, 'exclude_url' ), PHP_INT_MAX );
		add_filter( 'litespeed_optm_js_defer_exc', array( __CLASS__, 'exclude_url' ), PHP_INT_MAX );
		// Autoptimize: a comma-separated string.
		add_filter( 'autoptimize_filter_js_exclude', array( __CLASS__, 'exclude_url' ), PHP_INT_MAX );
		// SiteGround Optimizer: arrays of script handles.
		add_filter( 'sgo_js_async_exclude', array( __CLASS__, 'exclude_handle' ), PHP_INT_MAX );
		add_filter( 'sgo_javascript_combine_exclude', array( __CLASS__, 'exclude_handle' ), PHP_INT_MAX );
		add_filter( 'sgo_js_minify_exclude', array( __CLASS__, 'exclude_handle' ), PHP_INT_MAX );
	}

	/**
	 * script_loader_tag: add the opt-out attributes to our loader's external
	 * <script> element and drop async / defer / data-wp-strategy from it. The
	 * inline before/after scripts in the same $tag, and every other handle,
	 * are returned unchanged.
	 *
	 * @param string $tag    The script HTML.
	 * @param string $handle The script handle.
	 * @param string $src    The script URL.
	 * @return string
	 */
	public static function filter_tag( $tag, $handle = '', $src = '' ) {
		if ( self::HANDLE !== $handle || ! is_string( $tag ) || '' === $tag ) {
			return $tag;
		}
		$done   = false;
		$result = preg_replace_callback(
			'#<script\b([^>]*)>#i',
			static function ( $m ) use ( &$done ) {
				if ( $done || ! preg_match( '#\ssrc\s*=#i', $m[1] ) ) {
					return $m[0];
				}
				$done = true;
				return self::rewrite_open_tag( $m[1] );
			},
			$tag
		);
		return is_string( $result ) ? $result : $tag;
	}

	/**
	 * @param string $attrs Everything between "<script" and ">".
	 * @return string
	 */
	private static function rewrite_open_tag( $attrs ) {
		$self_closing = (bool) preg_match( '#/\s*$#', $attrs );
		if ( $self_closing ) {
			$attrs = preg_replace( '#/\s*$#', '', $attrs );
		}
		preg_match_all(
			'#\s+([^\s"\'>/=]+)(?:\s*=\s*("[^"]*"|\'[^\']*\'|[^\s"\'=<>`]+))?#',
			$attrs,
			$found,
			PREG_SET_ORDER
		);
		$kept    = '';
		$present = array();
		foreach ( $found as $attr ) {
			$name = strtolower( $attr[1] );
			if ( in_array( $name, self::$late_attributes, true ) ) {
				continue;
			}
			$present[ $name ] = true;
			$kept            .= $attr[0];
		}
		$ours = '';
		foreach ( self::opt_out_attributes() as $name => $value ) {
			if ( isset( $present[ $name ] ) ) {
				continue;
			}
			$ours .= '' === $value ? ' ' . $name : sprintf( ' %s="%s"', $name, esc_attr( $value ) );
		}
		return '<script' . $ours . $kept . ( $self_closing ? ' /' : '' ) . '>';
	}

	/**
	 * Remove a loading strategy (WP 6.3+) or a footer group another plugin set
	 * on our handle: the loader stays a blocking script in <head>.
	 */
	public static function keep_blocking() {
		if ( ! function_exists( 'wp_scripts' ) ) {
			return;
		}
		$scripts = wp_scripts();
		if ( ! isset( $scripts->registered[ self::HANDLE ] ) ) {
			return;
		}
		$dep = $scripts->registered[ self::HANDLE ];
		if ( is_array( $dep->extra ) ) {
			unset( $dep->extra['strategy'], $dep->extra['group'] );
		}
	}

	/**
	 * Append our URL pattern to an exclusion list (array, or the comma-separated
	 * string Autoptimize uses), keeping every entry already there.
	 *
	 * @param mixed $list The list another plugin built.
	 * @return mixed
	 */
	public static function exclude_url( $list ) {
		return self::append( $list, self::URL_PATTERN );
	}

	/**
	 * Append our handle to a handle exclusion list (SiteGround Optimizer).
	 *
	 * @param mixed $list The list another plugin built.
	 * @return mixed
	 */
	public static function exclude_handle( $list ) {
		return self::append( $list, self::HANDLE );
	}

	private static function append( $list, $entry ) {
		if ( is_string( $list ) ) {
			$parts = array_map( 'trim', explode( ',', $list ) );
			if ( in_array( $entry, $parts, true ) ) {
				return $list;
			}
			return '' === trim( $list ) ? $entry : rtrim( $list, ", \t\n\r" ) . ', ' . $entry;
		}
		if ( null === $list || '' === $list ) {
			$list = array();
		}
		if ( ! is_array( $list ) ) {
			return $list;
		}
		if ( ! in_array( $entry, $list, true ) ) {
			$list[] = $entry;
		}
		return $list;
	}
}
