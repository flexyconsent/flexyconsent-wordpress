# FlexyConsent for WordPress

Cookie consent management for WordPress by [FlexyConsent](https://flexyconsent.com), a Consent Management Platform certified by Google, IAB Europe and IAB Canada (CMP ID 317). The plugin adds the consent banner to your site and lets you configure it from the WordPress admin.

- **Install:** [wordpress.org/plugins/flexyconsent](https://wordpress.org/plugins/flexyconsent/)
- **Version here:** 1.6.8
- **Requires:** WordPress 5.9+, PHP 7.4+, and a FlexyConsent account

This repository contains the source of the plugin as released on wordpress.org. The full feature list, FAQ and changelog are in [readme.txt](readme.txt).

## Installation

In WordPress, go to **Plugins > Add New**, search for "FlexyConsent", then install and activate it. Open **FlexyConsent** in the admin menu to connect your site.

To install from this repository, copy its contents to `wp-content/plugins/flexyconsent/` and activate the plugin.

## Google Consent Mode v2

The FlexyConsent script is a synchronous script in the page's `<head>`. With Consent Mode on, it sets the consent default while the page loads and sends an update when the visitor chooses. The plugin asks common optimisation plugins not to delay or defer it ([`includes/class-fc-loader-tag.php`](includes/class-fc-loader-tag.php)).

## WP Consent API

With the [WP Consent API](https://wordpress.org/plugins/wp-consent-api/) plugin active and consent management on, FlexyConsent registers as the site's consent plugin and passes on each visitor's choice, on every page load and on every change. Plugins that read the API, such as Google Site Kit, then follow the same choice.

| FlexyConsent category | WP Consent API category |
| --- | --- |
| Essential | `functional` (always allowed) |
| Analytics | `statistics`, `statistics-anonymous` |
| Personalization | `preferences` |
| Marketing | `marketing` |

The consent type is `optin` where the site asks for consent first (for example the EU/EEA, the UK and Switzerland) and `optout` in the United States. A Global Privacy Control signal in the US denies `marketing`.

The code is in [`includes/class-fc-wp-consent-api.php`](includes/class-fc-wp-consent-api.php) (PHP hooks) and [`js/wp-consent-api-bridge.js`](js/wp-consent-api-bridge.js) (browser).

## External service

The plugin uses the FlexyConsent service at flexyconsent.com to show the banner, store consent records and read the IAB and Google vendor lists. See the [Terms of Service](https://flexyconsent.com/terms-of-use) and the [Privacy Policy](https://flexyconsent.com/privacy-policy).

## Support

Use the [contact form](https://flexyconsent.com/#contact) or the [wordpress.org support forum](https://wordpress.org/support/plugin/flexyconsent/).

## License

GPL-2.0-or-later, see [LICENSE](LICENSE). Bundled libraries keep their own licenses, listed under "Bundled Libraries" in [readme.txt](readme.txt).
