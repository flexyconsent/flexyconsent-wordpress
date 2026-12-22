<?php
if (!defined('ABSPATH')) exit;

/**
 * Consent regions, in display order.
 *
 * Shared by the IAB TCF and browser-storage sections, which offer the same
 * region set. 'required' marks regions whose toggle starts ON when nothing is
 * saved (the user can still switch it off). 'google_ads' marks the regions where
 * Google requires a certified CMP with IAB TCF to serve its ads (EU/EEA/UK,
 * Switzerland): only those IAB TCF cards carry a badge, "required for Google ads"
 * (owner 2026-10-10 — no law requires TCF itself).
 *
 * 'tcf_with' (Switzerland: 'eu') marks a region whose IAB TCF switch IS another
 * region's (backend J248, owner 2026-10-16: Switzerland follows the GDPR and IAB
 * TCF, so it is in the EU / EEA / UK group): the IAB TCF section draws no card for
 * it, and js/flexyconsent.js (FC_TCF_SAME_AS) saves and reads its value from that
 * region's box. Its browser-storage row stays its own. 'tcf_label' / 'tcf_law' are
 * the name and law the IAB TCF card shows instead of 'short' / 'law' (the EU card
 * names Switzerland).
 *
 * 'flag' and 'law' drive the card/toggle presentation; 'short' is the concise
 * name shown on the card next to the flag (the full 'label' stays available for
 * the accessible <label>).
 *
 * 'follows' (Quebec: 'ca') marks a region that mirrors another until the user changes it.
 *
 * 'tcf_follows' (the eight countries: 'others') does the same for the IAB TCF card only (backend J247, 2026-10-16): a
 * country's IAB TCF value never saved follows "Other countries"; js/flexyconsent.js (FC_TCF_FOLLOWS) mirrors it, says
 * so, and saves null for it until the user changes it. Its browser-storage row is unchanged.
 *
 * @return array<int, array{id: string, label: string, short: string, flag: string, law: string, required: bool, google_ads?: bool, follows?: string, tcf_follows?: string, tcf_with?: string, tcf_label?: string, tcf_law?: string}>
 */
function flexyconsent_consent_regions()
{
	return array(
		array( 'id' => 'eu', 'label' => __( 'European Union / European Economic Area / United Kingdom', 'flexyconsent' ), 'short' => __( 'European Union', 'flexyconsent' ), 'flag' => '🇪🇺', 'law' => 'GDPR', 'required' => true, 'google_ads' => true,
			'tcf_label' => __( 'European Union / European Economic Area / United Kingdom / Switzerland', 'flexyconsent' ), 'tcf_law' => 'GDPR / FADP' ),
		array( 'id' => 'ca', 'label' => __( 'Canada (PIPEDA)', 'flexyconsent' ), 'short' => __( 'Canada', 'flexyconsent' ), 'flag' => '🇨🇦', 'law' => 'PIPEDA', 'required' => true ),
		// Quebec (backend J129): follows Canada until changed (js/flexyconsent.js FC_FOLLOWS).
		array( 'id' => 'qc', 'label' => __( 'Quebec (Law 25)', 'flexyconsent' ), 'short' => __( 'Quebec', 'flexyconsent' ), 'flag' => '⚜️', 'law' => 'Law 25', 'required' => true, 'follows' => 'ca' ),
		array( 'id' => 'tr', 'label' => __( 'Türkiye (KVKK)', 'flexyconsent' ), 'short' => __( 'Türkiye', 'flexyconsent' ), 'flag' => '🇹🇷', 'law' => 'KVKK', 'required' => true, 'tcf_follows' => 'others' ),
		array( 'id' => 'br', 'label' => __( 'Brazil (LGPD)', 'flexyconsent' ), 'short' => __( 'Brazil', 'flexyconsent' ), 'flag' => '🇧🇷', 'law' => 'LGPD', 'required' => true, 'tcf_follows' => 'others' ),
		array( 'id' => 'za', 'label' => __( 'South Africa (POPIA)', 'flexyconsent' ), 'short' => __( 'South Africa', 'flexyconsent' ), 'flag' => '🇿🇦', 'law' => 'POPIA', 'required' => true, 'tcf_follows' => 'others' ),
		array( 'id' => 'jp', 'label' => __( 'Japan (APPI)', 'flexyconsent' ), 'short' => __( 'Japan', 'flexyconsent' ), 'flag' => '🇯🇵', 'law' => 'APPI', 'required' => true, 'tcf_follows' => 'others' ),
		// Switzerland (backend J248): IAB TCF with the EU / EEA / UK card; browser storage has its own row.
		array( 'id' => 'ch', 'label' => __( 'Switzerland (FADP)', 'flexyconsent' ), 'short' => __( 'Switzerland', 'flexyconsent' ), 'flag' => '🇨🇭', 'law' => 'FADP', 'required' => true, 'tcf_with' => 'eu' ),
		array( 'id' => 'au', 'label' => __( 'Australia (Privacy Act)', 'flexyconsent' ), 'short' => __( 'Australia', 'flexyconsent' ), 'flag' => '🇦🇺', 'law' => 'Privacy Act', 'required' => true, 'tcf_follows' => 'others' ),
		array( 'id' => 'kr', 'label' => __( 'South Korea (PIPA)', 'flexyconsent' ), 'short' => __( 'South Korea', 'flexyconsent' ), 'flag' => '🇰🇷', 'law' => 'PIPA', 'required' => true, 'tcf_follows' => 'others' ),
		array( 'id' => 'th', 'label' => __( 'Thailand (PDPA)', 'flexyconsent' ), 'short' => __( 'Thailand', 'flexyconsent' ), 'flag' => '🇹🇭', 'law' => 'PDPA', 'required' => true, 'tcf_follows' => 'others' ),
		array( 'id' => 'in', 'label' => __( 'India (DPDP Act)', 'flexyconsent' ), 'short' => __( 'India', 'flexyconsent' ), 'flag' => '🇮🇳', 'law' => 'DPDP', 'required' => true, 'tcf_follows' => 'others' ),
		array( 'id' => 'us', 'label' => __( 'United States (US National + 16 state laws)', 'flexyconsent' ), 'short' => __( 'United States', 'flexyconsent' ), 'flag' => '🇺🇸', 'law' => 'US National + 16 state laws', 'required' => false ),
		array( 'id' => 'others', 'label' => __( 'Other countries', 'flexyconsent' ), 'short' => __( 'Other Regions', 'flexyconsent' ), 'flag' => '🌍', 'law' => __( 'Rest of world', 'flexyconsent' ), 'required' => false ),
	);
}

/**
 * Render the region selectors for one section.
 *
 * The <input> (id, class, data-* attributes) is identical across styles and to
 * the previous checkbox list, so the admin JS that loads/collects/select-alls
 * these regions keeps working unchanged. Only the surrounding presentation
 * differs: 'card' shows flag + name + privacy-law subtitle (IAB TCF); 'toggle'
 * shows a compact flag + name pill (browser storage). Active styling is handled
 * in CSS via :has(input:checked), so no JS is needed to reflect state.
 *
 * @param string $prefix Element id prefix, e.g. 'advertising' or 'site_data_enable'.
 * @param string $style  'card' or 'toggle'. Defaults to 'card'.
 * @return void
 */
function flexyconsent_render_region_checkboxes( $prefix, $style = 'card' )
{
	$grid_class = ( 'toggle' === $style ) ? 'fc-region-toggle-grid' : 'fc-region-cards-grid';
	?>
	<div class="<?php echo esc_attr( $grid_class ); ?>">
		<?php foreach ( flexyconsent_consent_regions() as $region ) :
			$tcf = ( 'advertising' === $prefix );
			if ( $tcf && ! empty( $region['tcf_with'] ) ) {
				continue; // no IAB TCF card of its own: the region it goes with decides (Switzerland -> EU)
			}
			$id = $prefix . '_' . $region['id'];
			$name = ( $tcf && ! empty( $region['tcf_label'] ) ) ? $region['tcf_label'] : $region['short'];
			$law = ( $tcf && ! empty( $region['tcf_law'] ) ) ? $region['tcf_law'] : $region['law'];
			$input = sprintf(
				'<input type="checkbox" class="form-check-input flexyconsent-region" id="%1$s" data-region="%2$s" data-legally-required="%3$s">',
				esc_attr( $id ),
				esc_attr( $region['id'] ),
				$region['required'] ? '1' : '0'
			);
			if ( 'toggle' === $style ) :
				?>
				<label class="fc-region-toggle" for="<?php echo esc_attr( $id ); ?>" title="<?php echo esc_attr( $region['label'] ); ?>">
					<?php echo $input; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built above with esc_attr ?>
					<span class="fc-region-toggle-flag" aria-hidden="true"><?php echo esc_html( $region['flag'] ); ?></span>
					<span class="fc-region-toggle-name"><?php echo esc_html( $region['short'] ); ?></span>
				</label>
			<?php else : ?>
				<div class="fc-region-card" data-region="<?php echo esc_attr( $region['id'] ); ?>">
					<div class="fc-region-card-inner">
						<div class="fc-region-card-left">
							<span class="fc-region-card-flag" aria-hidden="true"><?php echo esc_html( $region['flag'] ); ?></span>
							<div>
								<label class="fc-region-card-name" for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $name ); ?></label>
								<div class="fc-region-card-law">
									<?php echo esc_html( $law ); ?>
									<?php if ( $tcf && ! empty( $region['google_ads'] ) ) : ?>
										<span class="badge bg-info text-dark ms-1"><?php esc_html_e( 'required for Google ads', 'flexyconsent' ); ?></span>
									<?php endif; ?>
								</div>
								<?php if ( ! empty( $region['follows'] ) ) : ?>
									<div id="<?php echo esc_attr( $id . '_follows' ); ?>" class="fc-region-card-law text-muted small"><?php esc_html_e( 'Same as Canada until you change it', 'flexyconsent' ); ?></div>
								<?php elseif ( $tcf && ! empty( $region['tcf_follows'] ) ) : ?>
									<div id="<?php echo esc_attr( $id . '_follows' ); ?>" class="fc-region-card-law text-muted small d-none"><?php esc_html_e( 'Same as other countries until you change it', 'flexyconsent' ); ?></div>
								<?php endif; ?>
							</div>
						</div>
						<?php echo $input; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built above with esc_attr ?>
					</div>
				</div>
			<?php endif; ?>
		<?php endforeach; ?>
	</div>
	<?php
}

/**
 * US state privacy sections rendered in the Section Preferences card.
 *
 * 'ads' is false for California, which has no targeted-advertising field.
 *
 * @return array<int, array{key: string, prefix: string, label: string, ads: bool}>
 */
function flexyconsent_us_sections()
{
	return array(
		array( 'key' => 'usNat', 'prefix' => 'us_nat', 'label' => __( 'United States (National)', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usCa', 'prefix' => 'us_ca', 'label' => __( 'California', 'flexyconsent' ), 'ads' => false ),
		array( 'key' => 'usVa', 'prefix' => 'us_va', 'label' => __( 'Virginia', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usCo', 'prefix' => 'us_co', 'label' => __( 'Colorado', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usUt', 'prefix' => 'us_ut', 'label' => __( 'Utah', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usCt', 'prefix' => 'us_ct', 'label' => __( 'Connecticut', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usTx', 'prefix' => 'us_tx', 'label' => __( 'Texas', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usOr', 'prefix' => 'us_or', 'label' => __( 'Oregon', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usMt', 'prefix' => 'us_mt', 'label' => __( 'Montana', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usDe', 'prefix' => 'us_de', 'label' => __( 'Delaware', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usIa', 'prefix' => 'us_ia', 'label' => __( 'Iowa', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usNh', 'prefix' => 'us_nh', 'label' => __( 'New Hampshire', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usNj', 'prefix' => 'us_nj', 'label' => __( 'New Jersey', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usTn', 'prefix' => 'us_tn', 'label' => __( 'Tennessee', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usMn', 'prefix' => 'us_mn', 'label' => __( 'Minnesota', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usNe', 'prefix' => 'us_ne', 'label' => __( 'Nebraska', 'flexyconsent' ), 'ads' => true ),
		array( 'key' => 'usFl', 'prefix' => 'us_fl', 'label' => __( 'Florida', 'flexyconsent' ), 'ads' => true ),
	);
}

/*
 * ---------------------------------------------------------------------------
 * Section renderers.
 *
 * Each returns the markup for one settings section. They are composed into
 * tabs by flexyconsent_projectSettingsPage() below, mirroring the backend
 * template_settings.jsp panels (General / Consent & Privacy / Layout / Geo).
 * Every element id is preserved so the admin JS keeps working unchanged.
 * ---------------------------------------------------------------------------
 */

/** General tab: the per-domain websites table. */
function flexyconsent_section_websites()
{
	?>
	<div class="mb-5">
		<h5><?php esc_html_e('Websites', 'flexyconsent'); ?></h5>
		<p class="form-label">
			<?php esc_html_e('FlexyConsent only works on the domains listed here. Enter root domains without "www" or "https://". The cookie and privacy policy links are set per domain and are shown to visitors of that domain.', 'flexyconsent'); ?>
		</p>

		<div class="table-responsive">
			<table class="table align-middle" id="domains_table">
				<thead>
					<tr>
						<th scope="col"><?php esc_html_e('Domain', 'flexyconsent'); ?></th>
						<th scope="col"><?php esc_html_e('Cookie Policy URL', 'flexyconsent'); ?></th>
						<th scope="col"><?php esc_html_e('Privacy Policy URL', 'flexyconsent'); ?></th>
						<th scope="col" class="text-end"><?php esc_html_e('Actions', 'flexyconsent'); ?></th>
					</tr>
				</thead>
				<tbody id="domains_body"></tbody>
			</table>
		</div>

		<div id="domains_empty" class="text-muted d-none">
			<?php esc_html_e('No websites yet. Add one to start collecting consent.', 'flexyconsent'); ?>
		</div>

		<button type="button" id="add_domain" class="button mt-2">
			<i class="fa-solid fa-plus me-1"></i><?php esc_html_e('Add website', 'flexyconsent'); ?>
		</button>

		<?php /* Which laws ask for the two links (the panel's notes under its two fields, 2026-11-22), and a warning while a
		   website's privacy policy URL is empty; fcSyncPrivacyPolicyMissing() shows / hides it. Nothing blocks a save. */ ?>
		<div id="cookie_policy_law_note" class="form-text mt-3">
			<strong><?php esc_html_e('Cookie Policy URL', 'flexyconsent'); ?>:</strong>
			<?php esc_html_e('Recommended. In the EU/EEA and the UK, the cookie rules (ePrivacy Directive Art. 5(3), PECR) require clear and comprehensive information about the cookies and similar technologies you use. Put the Cookie Declaration Script from Cookie Manager on this page: it lists them and keeps the list up to date. The consent banner links to this page.', 'flexyconsent'); ?>
		</div>
		<div id="privacy_policy_law_note" class="form-text mt-2">
			<strong><?php esc_html_e('Privacy Policy URL', 'flexyconsent'); ?>:</strong>
			<?php esc_html_e('Required. Privacy laws oblige you to tell visitors how you use their data when you collect it, and the consent banner links to this page to do so: in the EU/EEA and the UK (GDPR Art. 13), Switzerland (FADP Art. 19), California (the CCPA notice at collection must link to your privacy policy; CalOPPA requires a posted policy), Quebec (Law 25), Brazil (LGPD Art. 9) and Türkiye (KVKK Art. 10). Most other US state privacy laws require a privacy notice too.', 'flexyconsent'); ?>
		</div>
		<div id="privacy_policy_missing" class="alert alert-warning small py-2 mt-2 mb-0 d-none" role="status">
			<?php esc_html_e('No privacy policy URL. Without it, the banner\'s privacy policy link opens your home page and the Preferences screen shows no privacy policy link. Add one so visitors in the regions above can read your privacy policy from the banner.', 'flexyconsent'); ?>
		</div>
	</div>

	<?php /* Row template cloned by the admin JS for each website. */ ?>
	<template id="domain_row_template">
		<tr class="flexyconsent-domain-row" data-domain-id="">
			<td>
				<input type="text" class="form-control domain-name" placeholder="example.com">
			</td>
			<td>
				<input type="text" class="form-control domain-cookie-policy" placeholder="<?php esc_attr_e('Enter a URL', 'flexyconsent'); ?>">
			</td>
			<td>
				<input type="text" class="form-control domain-privacy-policy" placeholder="<?php esc_attr_e('Enter a URL', 'flexyconsent'); ?>">
			</td>
			<td class="text-end">
				<button type="button" class="button remove-domain" aria-label="<?php esc_attr_e('Remove website', 'flexyconsent'); ?>">
					<i class="fa-solid fa-trash"></i>
				</button>
			</td>
		</tr>
	</template>
	<?php
}

/** General tab: default language. */
function flexyconsent_section_language()
{
	?>
	<div class="mb-5">
		<h5><?php esc_html_e('Language', 'flexyconsent'); ?></h5>
		<div class="form-check">
			<label for="select_language" class="form-label mb-0"><?php esc_html_e('Default consent management language for website visitors', 'flexyconsent'); ?></label>
			<select id="select_language" class="form-select" aria-label="Select language"></select>
		</div>

		<div class="form-check">
			<input type="checkbox" class="form-check-input" id="use_client_info_for_language">
			<label class="form-check-label" for="use_client_info_for_language"><?php esc_html_e('Change display language using client location and browser language', 'flexyconsent'); ?></label>
		</div>
	</div>
	<?php
}

/**
 * Consent & Privacy tab, first section: Google & Microsoft Consent Mode (owner 2026-10-30, decision 4; the publisher
 * panel's #consent_mode_section since 2026-10-31). Its own switch, #gcm_enabled = cmpConsentModeV2.enabled: before, a
 * save sent "any tracker-category region is on". Under it the note naming the regions where Consent Mode has no
 * visitor choice to send (#gcm_categories_hint, owner 2026-11-01), the live status (#gcm_status: where Google and
 * Microsoft get the visitor's answer), the note naming the regions switching it on filled in (#gcm_changes), the
 * warnings (#gcm_warnings) and the Consent Mode options, disabled (not hidden) while the switch is off.
 * js/flexyconsent.js (fcRenderConsentModeStatus) fills the notes, the status and the warnings and recomputes them on
 * every change.
 */
function flexyconsent_section_consent_mode()
{
	?>
	<div class="fc-accordion-wrap mb-3" id="fc_acc_consent_mode">
		<div class="fc-accordion-header fc-open" role="button" tabindex="0" data-fc-target="#fc_body_consent_mode">
			<strong><?php esc_html_e('Google & Microsoft Consent Mode', 'flexyconsent'); ?></strong>
			<span class="fc-chevron" aria-hidden="true">&rsaquo;</span>
		</div>
		<div class="fc-accordion-body collapse show" id="fc_body_consent_mode">
			<p class="text-muted mt-0"><?php esc_html_e('When on, the visitor\'s answer reaches Google tags (Analytics, Ads, Floodlight, Tag Manager) and Microsoft UET as Consent Mode signals: analytics_storage, ad_storage, ad_user_data and ad_personalization. Until the visitor accepts, Google is told "denied" (relaxed mode lets ad storage through before a decision where it applies).', 'flexyconsent'); ?></p>
			<div class="form-check mt-2">
				<input type="checkbox" class="form-check-input" id="gcm_enabled">
				<label class="form-check-label fw-bold" for="gcm_enabled"><?php esc_html_e('Send Consent Mode signals to Google and Microsoft', 'flexyconsent'); ?></label>
			</div>
			<?php // Owner 2026-11-01 (the panel's #gcm_categories_hint): "enabling 'Send Consent Mode signals…' doesnt automatically enable 'Tracker categories'. user should know it is needed for consent mode, and any geo disabled will not work as expected." Shown while Consent Mode is on and, in at least one region, neither the tracker categories nor IAB TCF ask the visitor (js/flexyconsent.js fcRenderCategoriesHint, which also shows the toast); the link switches those regions on, on the page only: Save keeps it. ?>
			<div id="gcm_categories_hint" class="alert alert-light border small py-2 mt-2 mb-0 d-none" role="status">
				<i class="fa-solid fa-triangle-exclamation text-warning me-1" aria-hidden="true"></i>
				<strong><?php esc_html_e('Consent Mode needs the tracker categories.', 'flexyconsent'); ?></strong>
				<span id="gcm_categories_hint_text"></span>
				<a href="#" id="gcm_categories_turn_on" class="alert-link d-block mt-1"><?php esc_html_e('Turn tracker categories on for these regions', 'flexyconsent'); ?></a>
			</div>
			<div id="gcm_status" class="small text-muted mt-2" aria-live="polite"></div>
			<div id="gcm_changes" class="alert alert-info small py-2 mt-2 mb-0 d-none" role="status"></div>
			<div id="gcm_warnings" class="alert alert-warning small py-2 mt-2 mb-0 d-none" role="alert"></div>

			<div id="gcm_settings" class="mt-3">
				<span class="fw-bold"><?php esc_html_e('Consent Mode options', 'flexyconsent'); ?></span>
				<div class="form-check">
					<label class="form-check-label" for="gcm_url_passthrough"><?php esc_html_e('Enable URL Passthrough', 'flexyconsent'); ?></label>
					<input type="checkbox" class="form-check-input" id="gcm_url_passthrough">
					<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Enable URL passthrough to allow Google Analytics to track URL parameters across pages during navigation.', 'flexyconsent'); ?>" class="text-primary">
						<i class="fa-solid fa-circle-info ms-1"></i>
					</span>
				</div>
				<div class="form-check">
					<label class="form-check-label" for="gcm_ads_data_redaction"><?php esc_html_e('Enable Ads Data Redaction', 'flexyconsent'); ?></label>
					<input type="checkbox" class="form-check-input" id="gcm_ads_data_redaction">
					<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Ads Data Redaction redacts sensitive information related to ads, enhancing user privacy.', 'flexyconsent'); ?>" class="text-primary">
						<i class="fa-solid fa-circle-info ms-1"></i>
					</span>
				</div>
				<div class="form-check">
					<label class="form-check-label" for="gcm_google_signals"><?php esc_html_e('Allow Google Signals', 'flexyconsent'); ?></label>
					<input type="checkbox" class="form-check-input" id="gcm_google_signals">
					<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Google Signals includes cross-device reporting, remarketing, and other data collection for signed-in users.', 'flexyconsent'); ?>" class="text-primary">
						<i class="fa-solid fa-circle-info ms-1"></i>
					</span>
				</div>
				<div class="form-check">
					<label class="form-check-label" for="gcm_ad_personalization_signals"><?php esc_html_e('Allow Ad Personalization Signals', 'flexyconsent'); ?></label>
					<input type="checkbox" class="form-check-input" id="gcm_ad_personalization_signals">
					<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Ad personalization signals allow Google to use collected data to personalize ads. Disable this to stop personalized ads.', 'flexyconsent'); ?>" class="text-primary">
						<i class="fa-solid fa-circle-info ms-1"></i>
					</span>
				</div>
				<div class="form-check">
					<label class="form-check-label" for="gcm_restricted_data_processing"><?php esc_html_e('Enable Restricted Data Processing', 'flexyconsent'); ?></label>
					<input type="checkbox" class="form-check-input" id="gcm_restricted_data_processing" />
					<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Restricted Data Processing limits the use of personal data for advertising and analytics to comply with privacy regulations, such as CCPA. When enabled, personalized ads will be restricted, and only certain data will be used for measurement and analytics.', 'flexyconsent'); ?>" class="text-primary">
						<i class="fa-solid fa-circle-info ms-1"></i>
					</span>
				</div>
				<div class="my-2">
					<label for="gcm_send_page_view" class="form-label"><?php esc_html_e('Send Page View', 'flexyconsent'); ?></label>
					<select type="text" class="form-control d-inline w-auto mx-2 fs-6" id="gcm_send_page_view">
						<option value="true"><?php esc_html_e('Send', 'flexyconsent'); ?></option>
						<option value="false"><?php esc_html_e('Visitor selection', 'flexyconsent'); ?></option>
					</select>
					<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Control whether Google Analytics automatically sends page view events or visitor will select them.', 'flexyconsent'); ?>" class="text-primary">
						<i class="fa-solid fa-circle-info ms-1"></i>
					</span>
				</div>
				<div class="my-2">
					<label for="gcm_wait_for_update" class="form-label"><?php esc_html_e('Wait for update', 'flexyconsent'); ?></label>
					<input type="number" class="form-control d-inline mx-2" id="gcm_wait_for_update" placeholder="1000" />
					<span class="fw-light">ms</span>
					<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('The wait for update setting defines how long Google Consent Mode should wait (in milliseconds) before updating the consent state. It helps ensure that consent choices are processed before tracking begins.', 'flexyconsent'); ?>" class="text-primary">
						<i class="fa-solid fa-circle-info ms-1"></i>
					</span>
				</div>
			</div>
		</div>
	</div>
	<?php
}

/**
 * Consent & Privacy tab: the tracker categories (cookie consent) per region — "Browser storage consents" until
 * 2026-10-31 (owner decision 4). They no longer switch Google & Microsoft Consent Mode, which has its own section above.
 */
function flexyconsent_section_browser_storage()
{
	?>
	<div class="fc-accordion-wrap mb-3" id="fc_acc_browser_storage">
		<div class="fc-accordion-header fc-open" role="button" tabindex="0" data-fc-target="#fc_body_browser_storage">
			<strong><?php esc_html_e('Tracker categories (cookie consent)', 'flexyconsent'); ?></strong>
			<span class="fc-chevron" aria-hidden="true">&rsaquo;</span>
		</div>
		<div class="fc-accordion-body collapse show" id="fc_body_browser_storage">
			<p class="text-muted mt-0"><?php echo wp_kses(__('Per region, the consent popup asks the visitor about the tracker categories: <b>Essential</b>, <b>Analytics</b>, <b>Marketing</b>, <b>Personalization</b>, <b>Security</b>. Essential is always on. Google & Microsoft Consent Mode takes its signals from these answers.', 'flexyconsent'), array('b' => array())); ?></p>

			<div class="form-check mt-2">
				<input type="checkbox" class="form-check-input" id="site_data_select_all">
				<label class="form-check-label fw-bold" for="site_data_select_all"><?php esc_html_e('Select all', 'flexyconsent'); ?></label>
			</div>

			<?php flexyconsent_render_region_checkboxes('site_data_enable', 'toggle'); ?>
		</div>
	</div>
	<?php
}

/**
 * The confirmation a save asks for when Consent Mode is on but no region asks about the tracker categories (owner
 * 2026-10-30: "if when saving settings, user enables consent mode, but doesnt enable 'Browser storage consents', there
 * should be a warning"). Outside the tabs, so it shows whichever tab is open. js/flexyconsent.js fcConsentModeSaveOk.
 */
function flexyconsent_section_consent_mode_confirm()
{
	?>
	<div class="fc-modal-overlay" id="fc_cm_confirm_modal" role="dialog" aria-modal="true" aria-labelledby="fc_cm_confirm_title" aria-describedby="fc_cm_confirm_text">
		<div class="fc-modal">
			<div class="fc-modal-header">
				<h4 id="fc_cm_confirm_title"><?php esc_html_e('Google & Microsoft Consent Mode', 'flexyconsent'); ?></h4>
			</div>
			<div class="fc-modal-body">
				<p id="fc_cm_confirm_text" class="mb-0"><?php esc_html_e('Consent Mode is on, but Tracker categories (cookie consent) is off in every region: visitors are never asked about Analytics or Marketing, and Google gets an answer only where IAB TCF runs. Save anyway?', 'flexyconsent'); ?></p>
			</div>
			<div class="fc-modal-footer">
				<button type="button" class="button" id="fc_cm_confirm_cancel"><?php esc_html_e('Cancel', 'flexyconsent'); ?></button>
				<button type="button" class="button button-primary" id="fc_cm_confirm_ok"><?php esc_html_e('Save anyway', 'flexyconsent'); ?></button>
			</div>
		</div>
	</div>
	<?php
}

/** Consent & Privacy tab: IAB TCF advertising regions. */
function flexyconsent_section_iab_tcf()
{
	$whitelist_tags = array('br' => array());
	?>
	<div class="fc-accordion-wrap mb-3" id="fc_acc_iab_tcf">
		<div class="fc-accordion-header fc-open" role="button" tabindex="0" data-fc-target="#fc_body_iab_tcf">
			<strong><?php esc_html_e('IAB TCF (Advertising)', 'flexyconsent'); ?></strong>
			<span class="fc-chevron" aria-hidden="true">&rsaquo;</span>
		</div>
		<div class="fc-accordion-body collapse show" id="fc_body_iab_tcf">
			<p class="text-muted mt-0"><?php echo wp_kses(__('The consent message containing IAB TCF vendors and purposes will be shown to visitors from the selected regions.<br>Recommended if your website displays ads.', 'flexyconsent'), $whitelist_tags); ?></p>

			<div class="alert alert-info mt-2 py-2">
				<?php esc_html_e('If your website does not show ads, you do not need advertising (IAB TCF) consent — unselect all regions below to disable this section.', 'flexyconsent'); ?>
			</div>

			<?php // Owner decision 18 (the panel's #adsense_message_coverage_hint): since ~2026-10-09 Google shows its own fallback consent message in the EEA / UK / Switzerland when it finds no TCF CMP as the AdSense tag loads ("Maximize message coverage", Google help 17341119). Publishers using FlexyConsent turn it off. Google's menu and setting names stay in English in every language: they are what the publisher looks for. ?>
			<div class="alert alert-info mt-2 py-2" id="adsense_message_coverage_hint">
				<i class="fa-brands fa-google me-1" aria-hidden="true"></i>
				<?php esc_html_e('Using Google AdSense or Ad Manager? With IAB TCF on for the EU / EEA, the UK and Switzerland, FlexyConsent (a Google-certified CMP) passes the visitor\'s choice to Google, so Google\'s own fallback consent message is not needed. In Google\'s “Privacy & messaging”, under “European regulations” > Settings, turn off “Allow Google to maximize message coverage”. Otherwise visitors can see two consent messages wherever Google\'s ad tag loads before FlexyConsent.', 'flexyconsent'); ?>
			</div>

			<div class="form-check mt-2 mb-1">
				<input type="checkbox" class="form-check-input" id="advertising_select_all">
				<label class="form-check-label fw-bold" for="advertising_select_all"><?php esc_html_e('Select all', 'flexyconsent'); ?></label>
			</div>

			<?php flexyconsent_render_region_checkboxes('advertising', 'card'); ?>

			<?php flexyconsent_section_purpose_restrictions(); ?>

			<?php flexyconsent_section_vendor_selection(); ?>
		</div>
	</div>
	<?php
}

/**
 * Consent & Privacy tab, IAB TCF section, after the region cards and before the vendor selection: "Purpose restrictions"
 * (owner decision S13, the panel's #purpose_restrictions_section, cmp-flexyconsent-web docs/tcf-publisher-restrictions.md).
 * Per IAB TCF purpose 2-11 a select: no restriction, "Require consent" (no vendor may rely on legitimate interest for it;
 * only purposes 2 and 7-11, where the TCF allows legitimate interest) or "Not allowed" (no vendor may process it on this
 * website). Purpose 1 is not offered: without it no vendor may store or read anything. The purpose names are the IAB's
 * own (its published translations in the catalogues). Hidden while IAB TCF is off in every region (rendered hidden: every
 * region box is unticked until the settings load); the selects stay greyed until a settings load carries
 * cmpTcfPurposeRestrictions (an older backend never gets it). js/flexyconsent.js fcPr*.
 */
function flexyconsent_section_purpose_restrictions()
{
	$purposes = array(
		2  => __('Use limited data to select advertising', 'flexyconsent'),
		3  => __('Create profiles for personalised advertising', 'flexyconsent'),
		4  => __('Use profiles to select personalised advertising', 'flexyconsent'),
		5  => __('Create profiles to personalise content', 'flexyconsent'),
		6  => __('Use profiles to select personalised content', 'flexyconsent'),
		7  => __('Measure advertising performance', 'flexyconsent'),
		8  => __('Measure content performance', 'flexyconsent'),
		9  => __('Understand audiences through statistics or combinations of data from different sources', 'flexyconsent'),
		10 => __('Develop and improve services', 'flexyconsent'),
		11 => __('Use limited data to select content', 'flexyconsent'),
	);
	$li_allowed = array(2, 7, 8, 9, 10, 11);
	?>
	<div id="purpose_restrictions_section" class="fc-purpose-restrictions mt-4 pt-3 border-top d-none">
		<h6 id="purpose_restrictions_title" class="fw-semibold mb-1"><?php esc_html_e('Purpose restrictions', 'flexyconsent'); ?></h6>
		<p class="text-muted small mb-2"><?php esc_html_e('For each purpose, you can require every vendor to ask for consent instead of relying on legitimate interest, or not allow the purpose on this website at all. FlexyConsent writes your choice into the TC string, and the consent popup no longer offers what you have restricted.', 'flexyconsent'); ?></p>
		<div id="purpose_restrictions_rows" role="group" aria-labelledby="purpose_restrictions_title">
			<?php foreach ($purposes as $purpose => $name) : ?>
				<div class="d-flex flex-wrap align-items-center gap-2 py-1 border-bottom purpose-restriction-row">
					<label class="flex-grow-1 small" id="purpose_restriction_label_<?php echo (int) $purpose; ?>" for="purpose_restriction_<?php echo (int) $purpose; ?>"><?php echo (int) $purpose . '. ' . esc_html($name); ?></label>
					<select class="form-select form-select-sm w-auto" id="purpose_restriction_<?php echo (int) $purpose; ?>" data-purpose="<?php echo (int) $purpose; ?>" disabled>
						<option value="none"><?php esc_html_e('No restriction', 'flexyconsent'); ?></option>
						<?php if (in_array($purpose, $li_allowed, true)) : ?>
							<option value="requireConsent"><?php esc_html_e('Require consent', 'flexyconsent'); ?></option>
						<?php endif; ?>
						<option value="notAllowed"><?php esc_html_e('Not allowed', 'flexyconsent'); ?></option>
					</select>
				</div>
			<?php endforeach; ?>
		</div>
		<p class="text-muted small mt-2 mb-0" id="purpose_restrictions_reask_note"><?php esc_html_e('When you make a restriction stricter, visitors who already made a choice are asked again. Loosening or removing a restriction does not ask them again.', 'flexyconsent'); ?></p>
	</div>
	<?php
}

/**
 * Consent & Privacy tab, IAB TCF section, after the region cards: "Vendors used on this website" (the panel's
 * #vendor_selection_section, cmp-flexyconsent-web docs/vendor-selection.md). The IAB TCF vendors and Google's ad
 * technology providers the visitors are told about and can consent to: all of them (the default) or only the ones chosen
 * here. Hidden while IAB TCF is off in every region (rendered hidden: every region box is unticked until the settings
 * load); the two lists load on first need (js/flexyconsent.js fcVs*), their rows are built from third-party names with
 * textContent only. No plan check: every plan, Free included.
 */
function flexyconsent_section_vendor_selection()
{
	?>
	<div id="vendor_selection_section" class="fc-vendor-selection mt-4 pt-3 border-top d-none">
		<h6 id="vendor_selection_title" class="fw-semibold mb-1"><?php esc_html_e('Vendors used on this website', 'flexyconsent'); ?></h6>
		<p class="text-muted small mb-2"><?php esc_html_e("Choose which IAB TCF vendors and which of Google's ad technology providers your visitors are told about and can consent to. Vendors you leave out are not listed or counted in the consent popup and never receive consent or legitimate interest.", 'flexyconsent'); ?></p>
		<div class="form-check">
			<input type="radio" class="form-check-input" name="vendor_selection_mode" id="vendor_selection_mode_all" value="all" checked>
			<label class="form-check-label" for="vendor_selection_mode_all"><?php esc_html_e('All IAB vendors and Google ad technology providers (default)', 'flexyconsent'); ?></label>
		</div>
		<div class="form-check">
			<input type="radio" class="form-check-input" name="vendor_selection_mode" id="vendor_selection_mode_selected" value="selected">
			<label class="form-check-label" for="vendor_selection_mode_selected"><?php esc_html_e('Only the vendors I choose', 'flexyconsent'); ?></label>
		</div>
		<p class="text-muted small mt-2 mb-0" id="vendor_selection_reask_note"><?php esc_html_e('When you add a vendor, visitors who already made a choice are asked again. When you remove one, it is removed from their choice on their next page view without asking them again.', 'flexyconsent'); ?></p>
		<div id="vendor_selection_body" class="mt-2 d-none">
			<div class="alert alert-warning py-2 mb-2 small d-none" id="vendor_selection_google_missing"><?php esc_html_e('Google (IAB vendor 755) is not selected. Where IAB TCF applies, Google ads on this website then get no consent and are served as limited ads at most.', 'flexyconsent'); ?></div>
			<ul class="nav nav-tabs fc-vendor-selection-tabs mb-2" role="tablist" id="vendor_selection_tabs">
				<li class="nav-item" role="presentation">
					<button type="button" class="nav-link active" role="tab" id="vendor_selection_tab_iab" data-vs-list="iab" aria-selected="true" aria-controls="vendor_selection_panel"><?php esc_html_e('IAB vendors', 'flexyconsent'); ?></button>
				</li>
				<li class="nav-item" role="presentation">
					<button type="button" class="nav-link" role="tab" id="vendor_selection_tab_google" data-vs-list="google" aria-selected="false" aria-controls="vendor_selection_panel" tabindex="-1"><?php esc_html_e('Google ad technology providers', 'flexyconsent'); ?></button>
				</li>
			</ul>
			<div id="vendor_selection_panel" role="tabpanel" aria-labelledby="vendor_selection_tab_iab">
				<p class="text-muted small mb-2 d-none" id="vendor_selection_google_note"><?php esc_html_e("Google's providers are disclosed through Google's Additional Consent string. Choose the providers that actually serve or measure ads on this website.", 'flexyconsent'); ?></p>
				<div class="d-flex flex-wrap align-items-center gap-2 mb-2">
					<input type="search" class="form-control form-control-sm fc-vendor-selection-search" id="vendor_selection_search" autocomplete="off" spellcheck="false" placeholder="<?php esc_attr_e('Search by name or ID', 'flexyconsent'); ?>" aria-label="<?php esc_attr_e('Search by name or ID', 'flexyconsent'); ?>" aria-controls="vendor_selection_lists">
					<div class="form-check mb-0">
						<input type="checkbox" class="form-check-input" id="vendor_selection_show_selected">
						<label class="form-check-label" for="vendor_selection_show_selected"><?php esc_html_e('Show selected only', 'flexyconsent'); ?></label>
					</div>
					<button type="button" class="btn btn-sm btn-outline-secondary" id="vendor_selection_select_shown"><?php esc_html_e('Select all shown', 'flexyconsent'); ?></button>
					<button type="button" class="btn btn-sm btn-outline-secondary" id="vendor_selection_clear"><?php echo esc_html_x('Clear all', 'vendor selection: untick every vendor of the open list', 'flexyconsent'); ?></button>
					<span class="small text-muted ms-auto" id="vendor_selection_count" aria-live="polite"></span>
				</div>
				<div class="small text-muted mb-2 d-none" id="vendor_selection_status" role="status"></div>
				<div id="vendor_selection_lists">
					<div class="fc-vendor-selection-list" id="vendor_selection_list_iab" role="group" aria-labelledby="vendor_selection_tab_iab"></div>
					<div class="fc-vendor-selection-list" id="vendor_selection_list_google" role="group" aria-labelledby="vendor_selection_tab_google" hidden></div>
				</div>
			</div>
		</div>
		<div class="alert alert-danger py-2 mt-2 mb-0 small d-none" id="vendor_selection_error" role="alert" tabindex="-1"><?php esc_html_e('Choose at least one IAB vendor, or choose "All IAB vendors and Google ad technology providers".', 'flexyconsent'); ?></div>
	</div>
	<?php
}

/**
 * Consent & Privacy tab: relaxed mode (ads before consent, backend J244), as the web panel's card: ONE switch
 * (owner 2026-10-16: "Relaxed mode should not be per country, it should be a single checkbox otherwise settings
 * will be too complicated"). On by default (rendered checked, so it reads on before the settings arrive); off is
 * strict mode in every country it is offered for. js/flexyconsent.js loads and saves it as
 * cmpAdvertisingSettings.relaxed (0 when off, null when on).
 */
function flexyconsent_section_relaxed_mode()
{
	?>
	<div class="fc-accordion-wrap mb-3" id="fc_acc_relaxed_mode">
		<div class="fc-accordion-header fc-open" role="button" tabindex="0" data-fc-target="#fc_body_relaxed_mode">
			<strong><?php esc_html_e('Relaxed mode: ads before consent', 'flexyconsent'); ?></strong>
			<span class="fc-chevron" aria-hidden="true">&rsaquo;</span>
		</div>
		<div class="fc-accordion-body collapse show" id="fc_body_relaxed_mode">
			<p class="text-muted mt-0 mb-1"><?php esc_html_e('For countries without a consent framework (IAB TCF or GPP). On: ad code loads before the visitor answers the banner. Google\'s ads stay non-personalised until the visitor accepts, and the other ad networks on the IAB list load with their cookies whatever the visitor decides. Off (strict): no ad code loads until the visitor accepts. Analytics, advertisers\' pixels and embedded content wait for consent either way.', 'flexyconsent'); ?></p>
			<div class="form-check mt-2">
				<input type="checkbox" class="form-check-input" id="relaxed_mode" checked>
				<label class="form-check-label fw-bold" for="relaxed_mode"><?php esc_html_e('Relaxed mode: ads before consent', 'flexyconsent'); ?></label>
				<span class="badge bg-secondary ms-1"><?php esc_html_e( 'recommended', 'flexyconsent' ); ?></span>
			</div>
			<p class="text-muted mt-2 mb-1"><?php esc_html_e('Applies to Türkiye, Brazil, India, Japan, South Africa, South Korea, Australia, Thailand and every other country without a consent framework. Where IAB TCF is on for a country, the visitor\'s TCF choices decide there.', 'flexyconsent'); ?></p>
			<p class="text-muted mb-0"><?php esc_html_e('Not offered in the EU/EEA/UK, Switzerland, the United States and Canada: their consent frameworks decide there.', 'flexyconsent'); ?></p>
		</div>
	</div>
	<?php
}

/** Consent & Privacy tab: US Section Preferences (GPP). */
function flexyconsent_section_us_preferences()
{
	?>
	<div class="fc-accordion-wrap mb-3" id="fc_acc_us_prefs">
		<div class="fc-us-heading">
			<strong><?php esc_html_e('United States Section Preferences', 'flexyconsent'); ?></strong>
		</div>
		<div class="fc-accordion-body" id="fc_body_us_prefs">
			<div class="form-check">
				<input type="checkbox" class="form-check-input" id="regulation_enable_us" checked>
				<label class="form-check-label" for="regulation_enable_us"><?php esc_html_e('Enable United States regulations (GPP)', 'flexyconsent'); ?></label>
			</div>

			<?php // Owner decision 19 (the panel's #cmp_mspa_signatory, above the US section chips): off (the default) = the US GPP sections say "not an MSPA-covered transaction" (2 / 2 / 2) and __uspapi LSPA "N"; on = covered, Opt-Out Option Mode (1 / 1 / 0) and LSPA "Y". Only a signatory may claim it. ?>
			<div class="form-check form-switch mt-3">
				<input type="checkbox" class="form-check-input" role="switch" id="cmp_mspa_signatory">
				<label class="form-check-label" for="cmp_mspa_signatory"><?php esc_html_e('This website has signed the IAB Multi-State Privacy Agreement (MSPA)', 'flexyconsent'); ?></label>
				<p class="description"><?php esc_html_e('Turn this on only if your company has signed the IAB MSPA. On: the US privacy signals tell your ad partners that each transaction is covered by the MSPA (Opt-Out Option Mode). Off: they say it is not covered.', 'flexyconsent'); ?></p>
			</div>

			<?php // A saved switch, as on the FlexyConsent panel (cmpSectionPreferences.applyNationalToAll): while it is on every state uses US National's choices, its selects disabled. ?>
			<div class="form-check form-switch mt-3 mb-3">
				<input type="checkbox" class="form-check-input" role="switch" id="us_nat_apply_to_all_states">
				<label class="form-check-label" for="us_nat_apply_to_all_states"><?php esc_html_e('Apply US National settings to all states', 'flexyconsent'); ?></label>
				<p class="description"><?php esc_html_e('While this is on, every state uses the US National choices for personal data, targeted ads and sensitive data, and saving US National updates all states.', 'flexyconsent'); ?></p>
			</div>

			<div class="fc-us-tabs">
				<?php foreach (flexyconsent_us_sections() as $flexyconsent_i => $flexyconsent_section) : ?>
					<button type="button" class="fc-us-tab" id="<?php echo esc_attr($flexyconsent_section['prefix']); ?>_chip" aria-expanded="false" aria-controls="<?php echo esc_attr($flexyconsent_section['prefix']); ?>_panel" data-fc-us-tab="<?php echo esc_attr($flexyconsent_section['prefix']); ?>">
						<?php echo esc_html($flexyconsent_section['label']); ?>
					</button>
				<?php endforeach; ?>
			</div>

			<div class="fc-us-panes mt-3">
				<?php foreach (flexyconsent_us_sections() as $flexyconsent_i => $flexyconsent_section) :
					$flexyconsent_prefix = $flexyconsent_section['prefix']; ?>
					<div class="fc-us-pane" id="<?php echo esc_attr($flexyconsent_prefix); ?>_panel" role="region" aria-labelledby="<?php echo esc_attr($flexyconsent_prefix); ?>_chip" hidden data-fc-us-pane="<?php echo esc_attr($flexyconsent_prefix); ?>" data-us-section="<?php echo esc_attr($flexyconsent_section['key']); ?>">
						<div class="mb-2">
							<label class="form-label" for="<?php echo esc_attr($flexyconsent_prefix); ?>_personal_data">
								<?php esc_html_e('Displaying the sale, sharing or use of personal data', 'flexyconsent'); ?>
							</label>
							<select class="form-select" id="<?php echo esc_attr($flexyconsent_prefix); ?>_personal_data">
								<option value="0"><?php esc_html_e('Simplified (combine the three purposes)', 'flexyconsent'); ?></option>
								<option value="1"><?php esc_html_e('Detailed', 'flexyconsent'); ?></option>
							</select>
						</div>

						<?php if ($flexyconsent_section['ads']) : ?>
							<div class="mb-2">
								<label class="form-label" for="<?php echo esc_attr($flexyconsent_prefix); ?>_targeted_ads">
									<?php esc_html_e('Targeted advertising', 'flexyconsent'); ?>
								</label>
								<select class="form-select" id="<?php echo esc_attr($flexyconsent_prefix); ?>_targeted_ads">
									<option value="0"><?php esc_html_e('Do not display', 'flexyconsent'); ?></option>
									<option value="1"><?php esc_html_e('Display', 'flexyconsent'); ?></option>
								</select>
							</div>
						<?php endif; ?>

						<div class="mb-2">
							<label class="form-label" for="<?php echo esc_attr($flexyconsent_prefix); ?>_sensitive_data">
								<?php esc_html_e('Sensitive data processing', 'flexyconsent'); ?>
							</label>
							<select class="form-select" id="<?php echo esc_attr($flexyconsent_prefix); ?>_sensitive_data">
								<option value="0"><?php esc_html_e('Do not display', 'flexyconsent'); ?></option>
								<option value="1"><?php esc_html_e('Simplified', 'flexyconsent'); ?></option>
								<option value="2"><?php esc_html_e('Detailed (with sub-purposes)', 'flexyconsent'); ?></option>
							</select>
						</div>
					</div>
				<?php endforeach; ?>
			</div>
		</div>
	</div>
	<?php
}

/** Consent & Privacy tab: right-column coverage map (world map shading active regions). */
function flexyconsent_section_coverage_map()
{
	?>
	<div class="fc-coverage-panel">
		<strong class="fs-6"><?php esc_html_e('Coverage Map', 'flexyconsent'); ?></strong>
		<div class="fc-coverage-map-wrap mt-3">
			<iframe id="fc_coverage_map_frame" title="<?php esc_attr_e('World Coverage Map', 'flexyconsent'); ?>"></iframe>
		</div>
		<p class="text-muted small mt-2 mb-0"><?php esc_html_e('Regions selected for IAB TCF or Browser Storage consent are shaded blue.', 'flexyconsent'); ?></p>
	</div>
	<?php
}

/** Consent & Privacy tab: the "Configure" feature-group modal. */
function flexyconsent_section_consent_configure_modal()
{
	?>
	<div class="fc-modal-overlay" id="fc_configure_modal">
		<div class="fc-modal">
			<div class="fc-modal-header">
				<h4><?php esc_html_e('Configure Consent &amp; Privacy', 'flexyconsent'); ?></h4>
				<button type="button" class="fc-modal-close" id="fc_close_configure_modal" aria-label="<?php esc_attr_e('Close', 'flexyconsent'); ?>">&times;</button>
			</div>
			<div class="fc-modal-body">
				<p class="text-muted"><?php esc_html_e('Turn whole feature groups on or off. Disabling a group hides its controls and, on Apply, clears that group for every region.', 'flexyconsent'); ?></p>

				<div class="fc-config-card">
					<div class="fc-config-card-inner">
						<input type="checkbox" id="fc_enable_iab_tcf">
						<div>
							<strong><?php esc_html_e('Enable advertising consents (IAB TCF)', 'flexyconsent'); ?></strong>
							<p><?php esc_html_e('The industry-standard framework ad networks use to record visitor consent for advertising purposes and vendors.', 'flexyconsent'); ?></p>
						</div>
					</div>
				</div>

				<div class="fc-config-card">
					<div class="fc-config-card-inner">
						<input type="checkbox" id="fc_enable_us_gpp">
						<div>
							<strong><?php esc_html_e('Enable US regulations (GPP)', 'flexyconsent'); ?></strong>
							<p><?php esc_html_e('US National and 16 state privacy laws (including CCPA, CPA, VCDPA, UCPA and CTDPA) surfaced as opt-out controls through the IAB Global Privacy Platform.', 'flexyconsent'); ?></p>
						</div>
					</div>
				</div>

				<div class="fc-config-card">
					<div class="fc-config-card-inner">
						<input type="checkbox" id="fc_enable_browser_storage">
						<div>
							<strong><?php esc_html_e('Tracker categories (cookie consent)', 'flexyconsent'); ?></strong>
							<p><?php esc_html_e('Turns the tracker categories (Essential, Analytics, Marketing, Personalization, Security) on or off in every region. Google & Microsoft Consent Mode has its own switch at the top of this tab and takes its signals from these answers.', 'flexyconsent'); ?></p>
						</div>
					</div>
				</div>

				<button type="button" class="button" id="fc_clear_all_consent_config"><?php esc_html_e('Clear all', 'flexyconsent'); ?></button>
			</div>
			<div class="fc-modal-footer">
				<button type="button" class="button" id="fc_cancel_configure_modal"><?php esc_html_e('Cancel', 'flexyconsent'); ?></button>
				<button type="button" class="button button-primary" id="fc_apply_consent_config"><?php esc_html_e('Apply', 'flexyconsent'); ?></button>
			</div>
		</div>
	</div>
	<?php
}

/** General tab: consent banner buttons. */
function flexyconsent_section_banner_buttons()
{
	?>
	<div class="mb-5">
		<h5><?php esc_html_e('Consent banner buttons', 'flexyconsent'); ?></h5>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="cmp_show_reject_all_home" checked>
			<label class="form-check-label" for="cmp_show_reject_all_home"><?php esc_html_e('Show "Reject all" on the first layer', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('When off, visitors only see "Accept all" and "Preferences" on the initial consent banner. They can still reject everything from the preferences screen. In regions whose law requires it (such as the EU/EEA, UK, Switzerland, Turkey, Canada and Brazil), "Reject all" is always shown and this setting is ignored.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
		</div>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="cmp_hide_close_button">
			<label class="form-check-label" for="cmp_hide_close_button"><?php esc_html_e('Hide the close (×) button until the visitor makes a choice', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Visitors who have not made a choice yet cannot close the consent popup: they accept, reject or save their choices. Closing the popup without a choice leaves the visitor without consent. Visitors who already chose can still close it when they open it again. Make sure nothing on your site covers the popup\'s Accept, Reject or Save buttons: while the × is hidden they are the visitor\'s only way out.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
		</div>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="cmp_hide_empty_cookie_categories">
			<label class="form-check-label" for="cmp_hide_empty_cookie_categories"><?php esc_html_e('Hide empty cookie categories', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('When enabled, cookie categories that have no declared vendors or cookies are hidden from the preferences modal.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
		</div>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="cmp_popup_show_trackers" checked>
			<label class="form-check-label" for="cmp_popup_show_trackers"><?php esc_html_e('List trackers one by one in the consent popup', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('When off, the consent popup shows the cookie categories only: visitors accept or refuse a whole category, and the trackers are not listed one by one. The details of each cookie can then be shown on a page of your own site with the Cookie Declaration Script.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
		</div>

		<?php // Owner decision 25 (the panel's #cmp_button_placement): where the buttons of the consent popup's Preferences screen sit. "auto" (the default) moves them under the category list only when the bottom row would be off screen or in the phone's own navigation bar. ?>
		<div class="mt-3">
			<label for="cmp_button_placement" class="form-label mb-1"><?php esc_html_e('Buttons on the Preferences screen', 'flexyconsent'); ?></label>
			<select id="cmp_button_placement" class="form-select">
				<option value="auto" selected><?php esc_html_e('Automatic (recommended)', 'flexyconsent'); ?></option>
				<option value="bottom"><?php esc_html_e('At the bottom', 'flexyconsent'); ?></option>
				<option value="under"><?php esc_html_e('Right under the category list', 'flexyconsent'); ?></option>
			</select>
			<p class="description"><?php esc_html_e("Automatic keeps them at the bottom and moves them under the categories only when the bottom of the screen is hidden (a short phone, the phone's own navigation bar).", 'flexyconsent'); ?></p>
			<?php // J78 v2 (the panel's note): shown, and the select greyed out, while "Consent popup design" below is New (fcApplyPopupUiVersionAwareness). ?>
			<div class="form-text text-body-secondary d-none" data-fc-v2-note-for="cmp_button_placement"><?php esc_html_e('The new design does not use this. It still applies to visitors who get the classic popup.', 'flexyconsent'); ?></div>
		</div>

		<?php // J78 consent UI v2 (the panel's #cmp_popup_ui_version_row, right after the button placement): which consent popup design the visitors get. Classic or New -- since the owner's 2026-12-04 decision every visitor who gets the popup sees the new design (cookie categories, a US privacy section, the IAB TCF, IAB TCF Canada; the classic when it cannot load) and every new project starts on it. The settings load sets the select; the save carries it only once that load carried the field or the merchant picked one. cmpPopupUiVersionAllowed is always true now; only a boolean false hides the row, and a hidden row sends nothing. The preview frame carries the UNSAVED choice as &fcui= on its URL; Save commits it. ?>
		<div class="mt-3" id="cmp_popup_ui_version_row">
			<label for="cmp_popup_ui_version" class="form-label mb-1"><?php esc_html_e('Consent popup design', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Preview both designs with the Preview button before saving.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
			<select id="cmp_popup_ui_version" class="form-select">
				<option value="classic" selected><?php echo esc_html_x('Classic', 'consent popup design', 'flexyconsent'); ?></option>
				<option value="new"><?php echo esc_html_x('New', 'consent popup design', 'flexyconsent'); ?></option>
			</select>
			<p class="description"><?php esc_html_e("The new design is built off-screen and shown in one step. Every visitor who gets your consent popup sees it, whether the popup shows cookie categories, a US privacy section, the IAB TCF (Europe's framework) or IAB TCF Canada. If it cannot load in time, the visitor gets the classic popup. You can switch back at any time.", 'flexyconsent'); ?></p>
		</div>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="cmp_monthly_scan_report">
			<label class="form-check-label" for="cmp_monthly_scan_report"><?php esc_html_e('Monthly scan report email', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e("Once a month, email a summary of the cookie scans and consent activity to the account owner's email address. An unsubscribe link is included in every report.", 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
		</div>
	</div>
	<?php
}

/** General tab: additional settings (auto blocker). */
function flexyconsent_section_additional()
{
	?>
	<div class="mb-5">
		<h5><?php esc_html_e('Additional Settings', 'flexyconsent'); ?></h5>
		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="auto_blocker">
			<label class="form-check-label" for="auto_blocker"><?php esc_html_e('Enable auto blocker', 'flexyconsent'); ?></label>
		</div>

		<?php // Decision 20 (the panel's #cmp_regate_on_withdrawal_mode): stored "" automatic (EU / EEA, UK, Switzerland), "1" everywhere, "0" never. It replaces the on/off switch "Hide embeds again when a visitor withdraws consent". ?>
		<div class="mt-2">
			<label for="cmp_regate_on_withdrawal_mode" class="form-label mb-1"><?php esc_html_e('Re-hide embeds and trackers when a visitor withdraws consent', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('When a visitor withdraws consent, embeds they had allowed are hidden again and the cookies and browser storage your site declared for the trackers they now refuse are deleted. Automatic does this for visitors in the EU / EEA, the UK and Switzerland, where reading trackers after a withdrawal is not allowed.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
			<select id="cmp_regate_on_withdrawal_mode" class="form-select">
				<option value="auto" selected><?php esc_html_e('Automatic (EU / UK / Switzerland) — recommended', 'flexyconsent'); ?></option>
				<option value="on"><?php esc_html_e('Everywhere', 'flexyconsent'); ?></option>
				<option value="off"><?php esc_html_e('Never', 'flexyconsent'); ?></option>
			</select>
		</div>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="cmp_accessibility_widget">
			<label class="form-check-label" for="cmp_accessibility_widget"><?php esc_html_e('Show visitor display preferences', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('Adds a small button to your site where visitors can adjust text size, contrast, motion and font. Their choice is saved on their own device. These are reading-comfort controls and do not make a site WCAG or ADA compliant.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
		</div>

		<?php // The panel's "Collect visitor statistics" (cmpCollectStatistics, CMP_POPUP_STATISTICS_OFF; owner 2026-12-14). Hidden until a settings load carries the field: an older backend does not know it, and the Save never sends it then. ?>
		<div id="cmp_collect_statistics_row" class="form-check mt-2 d-none">
			<input type="checkbox" class="form-check-input" id="cmp_collect_statistics" checked>
			<label class="form-check-label" for="cmp_collect_statistics"><?php esc_html_e('Collect visitor statistics', 'flexyconsent'); ?></label>
			<p class="description"><?php esc_html_e('Counts page views, consent popup views and visitors for your dashboard, using a random ID stored in the visitor\'s browser. When off, FlexyConsent records no page views or visitors and stores no ID in the visitor\'s browser until they make a choice. Each choice is still recorded as proof of consent, so the Accept and Reject counts and the consent logs keep working.', 'flexyconsent'); ?></p>
		</div>

		<?php flexyconsent_privacy_requests_section(); ?>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="cmp_embed_placeholder">
			<label class="form-check-label" for="cmp_embed_placeholder"><?php esc_html_e('Show a placeholder for blocked embeds', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('When an embed such as a YouTube video or a map is blocked before consent, show a placeholder naming the provider with a one-click option to allow it, instead of leaving an empty space.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
		</div>
	</div>
	<?php
}

/** Banner content tab: global wording, experiment and language-specific wording. */
function flexyconsent_section_banner_content()
{
	?>
	<div class="mb-5">
		<h5><?php esc_html_e('Banner content', 'flexyconsent'); ?></h5>
		<div class="mt-4 mb-2">
			<h6><?php esc_html_e('Your banner wording', 'flexyconsent'); ?></h6>
			<p class="text-muted" style="font-size:.9em"><?php esc_html_e('By default the banner uses our wording, translated into every language we support. Fill these in to say something of your own instead. Leave a field empty to keep ours.', 'flexyconsent'); ?></p>
			<div class="alert alert-warning py-2" style="font-size:.88em"><?php esc_html_e('Your own wording is not translated. Whatever you type here is shown to every visitor exactly as written, whatever language they browse in. The rest of the banner stays translated.', 'flexyconsent'); ?></div>
			<p class="text-muted mt-2" style="font-size:.88em"><?php esc_html_e('These fields are the default for all languages. Language-specific wording below takes priority.', 'flexyconsent'); ?></p>
			<div class="mt-2">
				<label class="form-label" for="cmp_banner_default_title"><?php esc_html_e('Banner heading', 'flexyconsent'); ?></label>
				<input type="text" dir="auto" id="cmp_banner_default_title" class="form-control" maxlength="2000" placeholder="<?php esc_attr_e('Leave empty to use our wording', 'flexyconsent'); ?>">
			</div>
			<div class="mt-2">
				<label class="form-label" for="cmp_banner_default_description"><?php esc_html_e('Banner description', 'flexyconsent'); ?></label>
				<textarea dir="auto" id="cmp_banner_default_description" class="form-control" rows="3" maxlength="2000" placeholder="<?php esc_attr_e('Leave empty to use our wording', 'flexyconsent'); ?>"></textarea>
			</div>
			<p class="text-muted mt-2" style="font-size:.85em"><?php esc_html_e('Changes appear on your site within a few minutes.', 'flexyconsent'); ?></p>
			<p class="text-muted mt-2" style="font-size:.85em"><?php esc_html_e('Wording you publish here is yours. Visitors read it before giving consent, so it needs to describe what your site actually does — that responsibility sits with you, not with us.', 'flexyconsent'); ?></p>
		</div>

		<div class="mt-4 mb-2">
			<h6><?php esc_html_e('Test your banner wording', 'flexyconsent'); ?></h6>
			<p class="text-muted" style="font-size:.9em"><?php esc_html_e('Show two versions of your banner text to different visitors and see which one helps more people make a choice. Only the heading and description can be tested — button labels and the Reject All button are fixed, because changing those to influence consent is not permitted.', 'flexyconsent'); ?></p>
			<?php // While "Collect visitor statistics" is off the server pauses the test: every visitor gets the default wording (owner 2026-12-14, decision 3). ?>
			<div id="fc_experiment_statistics_paused" class="alert alert-info py-2 d-none" role="status" style="font-size:.88em"><?php esc_html_e('A/B tests are paused while visitor statistics are off: every visitor sees the default wording.', 'flexyconsent'); ?></div>
			<div class="row g-2">
				<div class="col-md-5">
					<label class="form-label" for="experiment_field"><?php esc_html_e('What to test', 'flexyconsent'); ?></label>
					<select id="experiment_field" class="form-select">
						<option value="homeTitle"><?php esc_html_e('Banner heading', 'flexyconsent'); ?></option>
						<option value="homeDescription"><?php esc_html_e('Banner description', 'flexyconsent'); ?></option>
					</select>
				</div>
				<div class="col-md-4">
					<label class="form-label" for="experiment_weight"><?php esc_html_e('Visitors seeing version B', 'flexyconsent'); ?></label>
					<select id="experiment_weight" class="form-select">
						<option value="10">10%</option><option value="25">25%</option><option value="50" selected>50%</option>
					</select>
				</div>
			</div>
			<div class="mt-2">
				<label class="form-label" for="experiment_value_b"><?php esc_html_e('Version B text', 'flexyconsent'); ?></label>
				<textarea id="experiment_value_b" class="form-control" rows="2"></textarea>
				<div class="form-text"><?php esc_html_e('Version A is your current banner text, shown to everyone else.', 'flexyconsent'); ?></div>
			</div>
			<div class="form-check mt-2">
				<input type="checkbox" class="form-check-input" id="experiment_running">
				<label class="form-check-label" for="experiment_running"><?php esc_html_e('Test is running', 'flexyconsent'); ?></label>
			</div>
			<div id="fc_experiment_report"></div>
		</div>

		<div class="mt-4 mb-2">
			<h6><?php esc_html_e('Language-specific wording', 'flexyconsent'); ?></h6>
			<label class="form-label" for="cmp_banner_text_language"><?php esc_html_e('Content language', 'flexyconsent'); ?></label>
			<select id="cmp_banner_text_language" class="form-select" aria-describedby="cmp_banner_text_fallback">
				<option value="" disabled><?php esc_html_e('Choose a language', 'flexyconsent'); ?></option>
			</select>
			<p id="cmp_banner_text_fallback" class="alert alert-warning py-2 mt-2" style="font-size:.88em"><?php esc_html_e('Choose a language to write its own heading and description. Empty fields use the base language, then default wording, then our translated text. Text is not translated automatically.', 'flexyconsent'); ?></p>
			<div class="mt-2">
				<label class="form-label" for="cmp_banner_title"><?php esc_html_e('Banner heading', 'flexyconsent'); ?></label>
				<input type="text" dir="auto" id="cmp_banner_title" class="form-control" maxlength="2000" placeholder="<?php esc_attr_e('Leave empty to use fallback wording', 'flexyconsent'); ?>">
			</div>
			<div class="mt-2">
				<label class="form-label" for="cmp_banner_description"><?php esc_html_e('Banner description', 'flexyconsent'); ?></label>
				<textarea dir="auto" id="cmp_banner_description" class="form-control" rows="3" maxlength="2000" placeholder="<?php esc_attr_e('Leave empty to use fallback wording', 'flexyconsent'); ?>"></textarea>
			</div>
			<button type="button" id="cmp_banner_text_reset" class="btn btn-outline-secondary mt-2"><?php esc_html_e('Clear selected wording', 'flexyconsent'); ?></button>
		</div>

	</div>
	<?php
}

/** General tab: privacy trigger button and snippet. */
function flexyconsent_section_privacy_trigger()
{
	?>
	<div class="mb-5">
		<h5><?php esc_html_e('Privacy Trigger', 'flexyconsent'); ?></h5>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="privacy_button">
			<label class="form-check-label" for="privacy_button"><?php esc_html_e('Display privacy button', 'flexyconsent'); ?></label>
		</div>
		<?php /* Owner decision 2026-12-04 #4.1, an info note since 2026-12-07 (the panel's #privacy_button_tcf_note): shown while
		   the box is off and IAB TCF runs in any region of the form (the server shows the privacy button to every visitor IAB
		   TCF applies to, whatever this setting says); fcRenderPrivacyButtonTcfNote in js/flexyconsent.js. */ ?>
		<div id="privacy_button_tcf_note" class="alert alert-info small py-2 mt-2 mb-0 d-none" role="status"><?php esc_html_e('Visitors to whom IAB TCF applies always see the privacy button, so they can change their choice at any time: this setting is ignored for them.', 'flexyconsent'); ?></div>
		<?php /* The panel's #privacy_button_us_note: the compliance warning usNoOptOutLink (the box off, US laws on, IAB TCF not
		   running for the US), its text written by fcRenderComplianceWarnings in js/flexyconsent.js. */ ?>
		<div id="privacy_button_us_note" class="alert alert-warning small py-2 mt-2 mb-0 d-none" role="status"></div>

		<div class="form-check mt-2">
			<input type="checkbox" class="form-check-input" id="cmp_shield_on_scroll">
			<label class="form-check-label" for="cmp_shield_on_scroll"><?php esc_html_e('Show the privacy button only near the bottom of the page', 'flexyconsent'); ?></label>
			<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('When on, the privacy button stays hidden while visitors read and appears as they scroll to the bottom of the page. On a page that does not scroll, it is shown as usual.', 'flexyconsent'); ?>" class="text-primary">
				<i class="fa-solid fa-circle-info ms-1"></i>
			</span>
		</div>

		<div class="mt-2">
			<div id="trigger_customization" class="mt-2" role="button">
				<span><?php esc_html_e('Privacy Trigger Customization (Optional)', 'flexyconsent'); ?></span>
				<span><i class="fa-solid fa-angle-right"></i></span>
			</div>
			<div class="mt-2 collapse" style="background-color: rgb(239,239,239)">
				<div class="p-3">
					<div class="text-muted mb-1"><?php esc_html_e('You can copy the code below and use it in the footer of your page (Optional)', 'flexyconsent'); ?></div>

					<div class="d-flex mb-3">
						<span class="align-middle" style="width: 80px;line-height: 2;">Link</span>
						<div id="privacy_link_code" class="code-text">&lt;a href="javascript:void(0)" class="btn-fc-adjust-pref"&gt;Manage Privacy Settings&lt;/a&gt;</div>
					</div>
					<div class="d-flex">
						<span class="align-middle" style="width: 80px;line-height: 2;">Button</span>
						<div id="privacy_button_code" class="code-text">&lt;button class="btn-fc-adjust-pref"&gt;Manage Privacy Settings&lt;/button&gt;</div>
					</div>
					<div class="text-muted mt-4 mb-1"><?php esc_html_e('Also you can add code similar to the one below to your page (Optional)', 'flexyconsent'); ?></div>
					<div class="code-text">
						&lt;script&gt;
						<br>&emsp;&emsp;var element1 = document.getElementById('show_privacy_element1');
						<br>&emsp;&emsp;var element2 = document.querySelector('#show_privacy_element2');
						<br>&emsp;&emsp;window.ConsentOptions = {
						<br>&emsp;&emsp;&emsp;&emsp;privacyOptionsSelectors: [ '#btn_id', '.btn-class', element1, element2 ]
						<br>&emsp;&emsp;};
						<br>&lt;/script&gt;
					</div>
				</div>
			</div>
		</div>
	</div>
	<?php
}

/** Layout tab: theme, logo, icon, position, customization, and live preview. */
function flexyconsent_section_layout()
{
	?>
	<div id="layout_properties_section" class="mb-5">
			<h5><?php esc_html_e('Layout Properties', 'flexyconsent'); ?></h5>

			<div class="row">
				<div class="col-sm-4">
					<?php // J78 v2 (the panel's #v2_design_note): shown while "Consent popup design" (General tab) is New. ?>
					<div id="v2_design_note" class="alert alert-info py-2 mb-3 d-none" role="status"><?php esc_html_e('You picked the new popup design. Where it treats a setting differently, a note says so; settings it does not use are greyed out and still apply to visitors who get the classic popup.', 'flexyconsent'); ?></div>
					<?php /* Theme, logo, icon, position and page interaction are not gated
					         behind "Enable customization" -- only the font and CSS overrides
					         below are, matching the web panel. */ ?>
					<div class="mb-3">
						<label for="home_modal_theme" class="form-label"><?php esc_html_e('Banner theme', 'flexyconsent'); ?></label>
						<select id="home_modal_theme" class="form-select">
							<option value=""><?php esc_html_e('Default', 'flexyconsent'); ?></option>
							<option value="modern"><?php esc_html_e('Modern', 'flexyconsent'); ?></option>
							<option value="dark"><?php esc_html_e('Dark', 'flexyconsent'); ?></option>
							<option value="minimal"><?php esc_html_e('Minimal', 'flexyconsent'); ?></option>
							<option value="ocean"><?php esc_html_e('Ocean', 'flexyconsent'); ?></option>
							<option value="sunset"><?php esc_html_e('Sunset', 'flexyconsent'); ?></option>
							<option value="high-contrast"><?php esc_html_e('High Contrast', 'flexyconsent'); ?></option>
							<option value="neon"><?php esc_html_e('Neon', 'flexyconsent'); ?></option>
							<option value="mocha"><?php esc_html_e('Mocha Mousse', 'flexyconsent'); ?></option>
							<option value="lavender"><?php esc_html_e('Lavender', 'flexyconsent'); ?></option>
							<option value="soft-pastel"><?php esc_html_e('Soft Pastel', 'flexyconsent'); ?></option>
							<option value="glassmorphism"><?php esc_html_e('Glassmorphism', 'flexyconsent'); ?></option>
							<option value="warm-beige"><?php esc_html_e('Warm Beige', 'flexyconsent'); ?></option>
							<option value="corporate-blue"><?php esc_html_e('Corporate Blue', 'flexyconsent'); ?></option>
							<option value="christmas"><?php esc_html_e('Christmas', 'flexyconsent'); ?></option>
							<option value="elegant"><?php esc_html_e('Elegant', 'flexyconsent'); ?></option>
							<option value="autumn"><?php esc_html_e('Autumn', 'flexyconsent'); ?></option>
							<option value="crave"><?php esc_html_e('Crave', 'flexyconsent'); ?></option>
							<option value="neumorphism"><?php esc_html_e('Neumorphism', 'flexyconsent'); ?></option>
						</select>
					</div>

					<div class="mb-3">
						<label for="home_modal_location" class="form-label"><?php esc_html_e('Banner position', 'flexyconsent'); ?></label>
						<select id="home_modal_location" class="form-select">
							<option value="top"><?php esc_html_e('Top', 'flexyconsent'); ?></option>
							<option value="left"><?php esc_html_e('Left', 'flexyconsent'); ?></option>
							<option value="center"><?php esc_html_e('Center', 'flexyconsent'); ?></option>
							<option value="right"><?php esc_html_e('Right', 'flexyconsent'); ?></option>
							<option value="bottom"><?php esc_html_e('Bottom', 'flexyconsent'); ?></option>
							<option value="bottom-left"><?php esc_html_e('Bottom left', 'flexyconsent'); ?></option>
							<option value="bottom-right"><?php esc_html_e('Bottom right', 'flexyconsent'); ?></option>
						</select>
						<?php // J78 v2 (the panel's #v2_position_note): under New, for a position the new design draws differently. ?>
						<div id="v2_position_note" class="form-text text-body-secondary d-none"><?php esc_html_e('The new design shows the popup at the bottom centre for any bottom position, and in the centre for every other position.', 'flexyconsent'); ?></div>
					</div>

					<div class="mb-3">
						<label for="custom_logo" class="form-label"><?php esc_html_e('Custom logo', 'flexyconsent'); ?></label>
						<input type="text" class="form-control" id="custom_logo" placeholder="<?php esc_attr_e('Enter a URL', 'flexyconsent'); ?>">
					</div>

					<div class="mb-3">
						<label for="custom_icon" class="form-label"><?php esc_html_e('Custom icon', 'flexyconsent'); ?></label>
						<input type="text" class="form-control" id="custom_icon" placeholder="<?php esc_attr_e('Enter a URL', 'flexyconsent'); ?>">
					</div>

					<div class="form-check mb-3">
						<input type="checkbox" class="form-check-input" id="page_interaction">
						<label for="page_interaction" class="form-check-label">
							<?php esc_html_e('Allow page interaction', 'flexyconsent'); ?>
						</label>
						<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('When enabled, users can continue interacting with the page even while the consent message is displayed, instead of blocking the background until a choice is made. Leave it off if visitors should make a choice before using the page.', 'flexyconsent'); ?>">
							<i class="fa-solid fa-circle-exclamation ms-1 text-warning"></i>
						</span>
					</div>

					<hr>

					<div class="form-check mb-3">
						<input type="checkbox" class="form-check-input" id="layout_properties_enabled">
						<label for="layout_properties_enabled" class="form-check-label">
							<?php esc_html_e('Enable customization', 'flexyconsent'); ?>
						</label>
					</div>

					<div id="layout_properties_expandable">
						<div class="mb-3">
							<label for="font_family" class="form-label"><?php esc_html_e('Font family', 'flexyconsent'); ?></label>
							<select id="font_family" class="form-select">
								<option value=""><?php esc_html_e('Use system font family', 'flexyconsent'); ?></option>
								<option value="Arial">Arial</option>
								<option value="Verdana">Verdana</option>
								<option value="Tahoma">Tahoma</option>
								<option value="Trebuchet MS">Trebuchet MS</option>
								<option value="Times New Roman">Times New Roman</option>
								<option value="Georgia">Georgia</option>
								<option value="Garamond">Garamond</option>
								<option value="Courier New">Courier New</option>
								<option value="Brush Script MT">Brush Script MT</option>
							</select>
						</div>
						<div class="mb-3">
							<label for="font_size" class="form-label"><?php esc_html_e('Font size', 'flexyconsent'); ?></label>
							<span data-bs-toggle="tooltip" data-bs-placement="top" title="<?php esc_attr_e('You must use valid CSS units (px, rem, em, %, smaller, larger).', 'flexyconsent'); ?>" class="text-primary">
								<i class="fa-solid fa-circle-info ms-1"></i>
							</span>
							<input type="text" class="form-control" id="font_size" placeholder="<?php esc_attr_e('e.g. 16px, 1rem, 1em', 'flexyconsent'); ?>" value="">
						</div>
						<div class="mb-3">
							<div class="d-flex">
								<label for="custom_css" class="form-label"><?php esc_html_e('Custom CSS', 'flexyconsent'); ?></label>
								<span data-bs-toggle="tooltip" data-bs-placement="top" title='<?php esc_attr_e('Warning: This is an advanced feature designed for users familiar with CSS. If you are not experienced with CSS, please leave this field empty.', 'flexyconsent'); ?>'>
									<i class="fa-solid fa-circle-exclamation ms-2 text-warning"></i>
								</span>
							</div>
							<textarea id="custom_css" class="form-control" rows="10" placeholder="<?php esc_html_e('Enter CSS code', 'flexyconsent'); ?>"></textarea>
						</div>
					</div>
					<?php // J78 v2 (the panel's #v2_custom_css_warning): outside #layout_properties_expandable, whose children "Enable customization" greys out. Its text, with the selectors found, is written by fcApplyPopupUiVersionAwareness. ?>
					<div id="v2_custom_css_warning" class="alert alert-warning py-2 mt-2 mb-0 d-none" role="status"></div>
				</div>

				<div class="col-sm-8 pe-0">
					<iframe id="preview_frame" width="100%" height="750" class="border"></iframe>
				</div>
			</div>
		</div>
	<?php
}

/** Geo Preview tab: region/country/state/language selectors + preview frame. */
function flexyconsent_section_geo()
{
	?>
	<div id="geo_preview_section" class="mb-5">
		<p class="text-muted">
			<?php esc_html_e('See how the consent message appears to a visitor from a specific region, based on the settings in the other tabs. This is a preview only and changes nothing.', 'flexyconsent'); ?>
		</p>

		<div id="geo_preview_body">
			<div class="row">
				<div class="col-sm-4">
					<label for="geo_preview_group" class="form-label"><?php esc_html_e('Region', 'flexyconsent'); ?></label>
					<select id="geo_preview_group" class="form-select mb-3"></select>

					<div id="geo_preview_country_container" class="d-none">
						<label for="geo_preview_country" class="form-label"><?php esc_html_e('Country', 'flexyconsent'); ?></label>
						<select id="geo_preview_country" class="form-select mb-3"></select>
					</div>

					<div id="geo_preview_state_container" class="d-none">
						<label for="geo_preview_state" class="form-label"><?php esc_html_e('State', 'flexyconsent'); ?></label>
						<select id="geo_preview_state" class="form-select mb-3"></select>
					</div>

					<label for="geo_preview_lang" class="form-label"><?php esc_html_e('Language', 'flexyconsent'); ?></label>
					<select id="geo_preview_lang" class="form-select mb-3"></select>

					<div id="geo_preview_info" class="card mb-3 d-none">
						<div id="geo_preview_info_content" class="card-body small"></div>
					</div>
				</div>

				<div class="col-sm-8 pe-0">
					<iframe id="geo_preview_frame" width="100%" height="800" class="border"></iframe>
				</div>
			</div>
		</div>
	</div>
	<?php
}

/**
 * Website Settings page.
 *
 * Organised into tabs (General / Consent & Privacy / Layout Properties / Geo
 * Preview / Banner content / Form consents), mirroring the backend template_settings.jsp panels. The whole set
 * uses the existing project/config save, while Form consents has its own API
 * and revision-protected Save button.
 */
function flexyconsent_projectSettingsPage()
{
	$pageNameMain = 'projectSettingsPage'; ?>
	<div class="container py-3 flexyconsent-project-settings">
		<div class="row w-100">
			<div class="col-12 text-center">
				<?php flexyconsent_get_top_section(); ?>
			</div>
			<div class="col-12">
				<form method='post' id="<?php echo esc_attr($pageNameMain); ?>" class="my-3">
					<?php wp_nonce_field( 'flexyconsent_' . $pageNameMain ); ?>
					<h3 class="mb-3"><?php esc_html_e("Website Settings", "flexyconsent"); ?></h3>

					<div id="status_section" class="mb-4">
						<h5><?php esc_html_e('Status', 'flexyconsent'); ?>: <span id="status_text" class="fw-light"></span></h5>
						<div class="form-check mt-2">
							<input type="checkbox" class="form-check-input" id="consent_enabled">
							<label class="form-check-label" for="consent_enabled"><?php esc_html_e('Enable Consent Management', 'flexyconsent'); ?></label>
						</div>
						<?php // J278, the panel's #cmp_listed_hosts_only (CMP_POPUP_LISTED_HOSTS_ONLY, REST cmpListedHostsOnly). Off (the default) = the code answers on any site it is copied to and adds that site to the websites as pending; on = only the accepted websites (their www twin and subdomains) get a banner. Hidden until a settings load carries the field (an older backend never gets it); turning it on asks first when it would take the banner off a website (js/flexyconsent.js fcListedHosts*). ?>
						<div id="cmp_listed_hosts_only_row" class="form-check form-switch mt-3 d-none">
							<input type="checkbox" class="form-check-input" role="switch" id="cmp_listed_hosts_only" aria-describedby="cmp_listed_hosts_only_help">
							<label class="form-check-label" for="cmp_listed_hosts_only"><?php esc_html_e('Only show the banner on my listed websites', 'flexyconsent'); ?></label>
							<p class="text-muted small mt-1 mb-0" id="cmp_listed_hosts_only_help"><?php esc_html_e('On: the banner works only on your accepted websites (with their www and subdomains); a website you add under Websites is accepted. On any other site your code does nothing and that site is not added to your list. Turn it on if your code appears on sites that are not yours, for example after someone copied your pages. Before you turn it on, check that every website you use is listed: the banner stops showing on any other site, including preview and staging copies of your site (such as staging.example.com) that are not on the list.', 'flexyconsent'); ?></p>
						</div>
					</div>

					<div id="other_settings" class="collapse show">
						<ul class="nav nav-tabs flexyconsent-tabs mb-4" id="flexyconsent_settings_tabs" role="tablist">
							<li class="nav-item" role="presentation">
								<button class="nav-link active" id="fc-tab-general" data-bs-toggle="tab" data-bs-target="#fc_pane_general" type="button" role="tab" aria-controls="fc_pane_general" aria-selected="true"><?php esc_html_e('General', 'flexyconsent'); ?></button>
							</li>
							<li class="nav-item" role="presentation">
								<button class="nav-link" id="fc-tab-consent" data-bs-toggle="tab" data-bs-target="#fc_pane_consent" type="button" role="tab" aria-controls="fc_pane_consent" aria-selected="false"><?php esc_html_e('Consent &amp; Privacy', 'flexyconsent'); ?></button>
							</li>
							<li class="nav-item" role="presentation">
								<button class="nav-link" id="fc-tab-layout" data-bs-toggle="tab" data-bs-target="#fc_pane_layout" type="button" role="tab" aria-controls="fc_pane_layout" aria-selected="false"><?php esc_html_e('Layout Properties', 'flexyconsent'); ?></button>
							</li>
							<li class="nav-item" role="presentation">
								<button class="nav-link" id="fc-tab-geo" data-bs-toggle="tab" data-bs-target="#fc_pane_geo" type="button" role="tab" aria-controls="fc_pane_geo" aria-selected="false"><?php esc_html_e('Geo Preview', 'flexyconsent'); ?></button>
							</li>
							<li class="nav-item" role="presentation">
								<button class="nav-link" id="fc-tab-content" data-bs-toggle="tab" data-bs-target="#fc_pane_content" type="button" role="tab" aria-controls="fc_pane_content" aria-selected="false"><?php esc_html_e('Banner content', 'flexyconsent'); ?></button>
							</li>
							<li class="nav-item" role="presentation">
								<button class="nav-link" id="fc-tab-forms" data-bs-toggle="tab" data-bs-target="#fc_pane_forms" type="button" role="tab" aria-controls="fc_pane_forms" aria-selected="false"><?php esc_html_e('Form consents', 'flexyconsent'); ?></button>
							</li>
						</ul>

						<div class="tab-content">
							<div class="tab-pane fade show active" id="fc_pane_general" role="tabpanel" aria-labelledby="fc-tab-general" tabindex="0">
								<?php
								flexyconsent_section_websites();
								flexyconsent_section_language();
								flexyconsent_section_banner_buttons();
								flexyconsent_section_additional();
								flexyconsent_section_privacy_trigger();
								?>
							</div>
							<div class="tab-pane fade" id="fc_pane_consent" role="tabpanel" aria-labelledby="fc-tab-consent" tabindex="0">
								<div class="fc-cp-layout">
									<div class="fc-cp-left">
										<div class="d-flex justify-content-between align-items-center mb-3">
											<strong class="fs-6"><?php esc_html_e('Consent &amp; Privacy', 'flexyconsent'); ?></strong>
											<button type="button" class="button button-primary" id="fc_open_configure_modal"><?php esc_html_e('Configure', 'flexyconsent'); ?></button>
										</div>
										<?php /* The panel's #compliance_warnings: settings that leave visitors without what the law asks
										   for (fcRenderComplianceWarnings in js/flexyconsent.js fills it from the form, live). */ ?>
										<div id="compliance_warnings" class="alert alert-warning small py-2 mb-4 d-none" role="alert"></div>
										<?php
										flexyconsent_section_consent_mode();
										flexyconsent_section_browser_storage();
										flexyconsent_section_iab_tcf();
										flexyconsent_section_relaxed_mode();
										flexyconsent_section_us_preferences();
										?>
									</div>
									<div class="fc-cp-right">
										<?php flexyconsent_section_coverage_map(); ?>
									</div>
								</div>
								<?php flexyconsent_section_consent_configure_modal(); ?>
							</div>
							<div class="tab-pane fade" id="fc_pane_layout" role="tabpanel" aria-labelledby="fc-tab-layout" tabindex="0">
								<?php flexyconsent_section_layout(); ?>
							</div>
							<div class="tab-pane fade" id="fc_pane_geo" role="tabpanel" aria-labelledby="fc-tab-geo" tabindex="0">
								<?php flexyconsent_section_geo(); ?>
							</div>
							<div class="tab-pane fade" id="fc_pane_content" role="tabpanel" aria-labelledby="fc-tab-content" tabindex="0">
								<?php flexyconsent_section_banner_content(); ?>
							</div>
							<div class="tab-pane fade" id="fc_pane_forms" role="tabpanel" aria-labelledby="fc-tab-forms" tabindex="0">
								<div id="fc_form_consents_admin"></div>
							</div>
						</div>
					</div>

					<div id="fc_general_settings_actions" class="d-flex justify-content-between mt-4">
						<a class="button button-back" href="<?php echo esc_url(flexyconsent_generateGoPage('dashboardPage')); ?>"><?php esc_html_e('Cancel', 'flexyconsent'); ?></a>
						<input type="submit" name="submit" id="submit" class="button button-primary" value="<?php esc_html_e('Save', 'flexyconsent'); ?>">
					</div>
					<?php flexyconsent_section_consent_mode_confirm(); ?>
				</form>
			</div>
			<div class="col-12 text-center">
				<?php flexyconsent_get_bottom_section(); ?>
			</div>
		</div>
	</div>

<?php
}

/**
 * §9 privacy requests (look up / download / erase a visitor's record by their key). Rendered on
 * the settings page and, since J258, above the Consent Logs table (pages/consentLogsPage.php), where a
 * row's Look up fills it. One copy of the markup; js/flexyconsent.js binds it once per page.
 */
function flexyconsent_privacy_requests_section($extra_class = '')
{
	?>
		<!--
			§9. A visitor writes to the shop asking what is held about them, or asking
			for it to be deleted. The site owner is the data controller and owes the
			answer; this is how we help them give it. The visitor's key is the only way
			in -- we hold no name, e-mail or address to search by.
		-->
		<div id="fc_privacy_requests" class="<?php echo esc_attr($extra_class !== '' ? $extra_class : 'mt-4'); ?>">
			<h5><?php esc_html_e('Privacy requests', 'flexyconsent'); ?></h5>
			<p class="text-muted" style="font-size:.9rem"><?php esc_html_e('If a visitor asks what you hold about them, or asks you to delete it, look up their record here. You are the data controller; this tool is how we help you answer. The key is the value stored in that visitor\'s browser — they can read it from the consent panel on your site.', 'flexyconsent'); ?></p>
			<div class="row g-2 align-items-end">
				<div class="col-md-8">
					<label class="form-label" for="privacy_client_key"><?php esc_html_e('Visitor key', 'flexyconsent'); ?></label>
					<input type="text" id="privacy_client_key" class="form-control" maxlength="64" autocomplete="off" spellcheck="false" placeholder="<?php esc_attr_e('64 characters, letters and digits', 'flexyconsent'); ?>">
				</div>
				<div class="col-md-4">
					<button type="button" id="privacy_lookup_btn" class="btn btn-outline-primary w-100"><?php esc_html_e('Look up', 'flexyconsent'); ?></button>
				</div>
			</div>
			<div id="privacy_result" class="mt-3"></div>
		</div>

	<?php
}
