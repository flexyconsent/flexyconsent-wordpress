<?php 
if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/includes/class-fc-form-consents.php';
require_once __DIR__ . '/includes/class-fc-loader-tag.php';
global $flexyconsentSettings; $flexyconsentSettings = 'flexyconsent_settings';

add_action('admin_enqueue_scripts','flexyconsent_scripts');
function flexyconsent_scripts($hook) {
    $pages = [ 'toplevel_page_flexyconsent-startPage' ];
    global $flexyconsent_menu_title;
    global $flexyconsent_pages;
    global $flexyconsent_plugin_dir_url;
    foreach($flexyconsent_pages as $page) {
        $pages[] = sanitize_title($flexyconsent_menu_title) . '_page_flexyconsent-'.$page['id'];
    }

    $userMessages = array(
        '1' => esc_html__('You have a paid subscription and plan for next period.', 'flexyconsent'),
        '2' => esc_html__('You have a free subscription.', 'flexyconsent')
    );
    $responseMessages = array(
        // ER_USER_ALREADY_EXISTS: user/updateemail and user/update answer it for an address another account has.
         '1' => esc_html__('This email address already belongs to a FlexyConsent account. To use that account for this website, sign in to the FlexyConsent panel with it and add this website there, or enter a different email address.', 'flexyconsent'),
         '3' => esc_html__('Authentication failed!', 'flexyconsent'),
        '23' => esc_html__('You cannot close your account because you have a paid subscription and its current period will end on [endDate].<br>You can edit from [URL]', 'flexyconsent'),
        '24' => esc_html__('You cannot close your account because you have another project: [projectNames].<br>You can edit from [URL]', 'flexyconsent'),
        '25' => esc_html__('You cannot close your account because you have a project belonging to another service: [serviceNames].<br> You can edit from [URL]', 'flexyconsent')
    );
    
    $flexyconsentLocalizeData = array( 
        'nonce' => wp_create_nonce( 'wp_rest' ),
        'ajaxurl' => admin_url( 'admin-ajax.php' ),
        'siteurl' => get_site_url(),
        'resturl' => get_rest_url(),
        'pluginDirUri' => $flexyconsent_plugin_dir_url,
        'redirectRoot' => admin_url( 'admin.php?page=flexyconsent-'),
        'redirectMainRoot' => admin_url( 'admin.php?page='),
        // Calls go to our own proxy route, which attaches the credentials
        // server-side. The API key and account email are deliberately absent
        // from everything localized to the browser.
        'endpoint' => rest_url( 'flexyconsent/v1/proxy/' ),
        'optionUrl' => rest_url( 'flexyconsent/v1/option' ),
        // Shown in the account UI. Page-scoped only -- it is excluded from the
        // global payload that every admin screen receives.
        'email' => FC_Options::get('email'),
        'hasApiKey' => FC_Options::get('apiKey') !== '',
        'projectId' => FC_Options::get('projectId'),
        'formConsentsLocale' => determine_locale(),
        'formConsentsLabels' => array(
            'title' => __('Form consents', 'flexyconsent'),
            'description' => __('Collect separate permissions on contact, newsletter and registration forms.', 'flexyconsent'),
            'enabled' => __('Enable form consent collection', 'flexyconsent'),
            'forms' => __('Forms', 'flexyconsent'),
            'records' => __('Consent records', 'flexyconsent'),
            'addForm' => __('Add form', 'flexyconsent'),
            'formName' => __('Form name', 'flexyconsent'),
            'formSelector' => __('Form CSS selector', 'flexyconsent'),
            'formSelectorHelp' => __('Select the form element, for example #newsletter-form or form.contact.', 'flexyconsent'),
            'purposeName' => __('Purpose name', 'flexyconsent'),
            'consentText' => __('Consent wording', 'flexyconsent'),
            'required' => __('Required before submission', 'flexyconsent'),
            'addPurpose' => __('Add purpose', 'flexyconsent'),
            'remove' => __('Remove', 'flexyconsent'),
            'edit' => __('Edit', 'flexyconsent'),
            'save' => __('Save', 'flexyconsent'),
            'cancel' => __('Cancel', 'flexyconsent'),
            'deleteForm' => __('Delete form', 'flexyconsent'),
            'deleteConfirm' => __('Delete this form? Existing consent records will be preserved.', 'flexyconsent'),
            'saved' => __('Form settings saved.', 'flexyconsent'),
            'error' => __('Unable to complete the request. Please try again.', 'flexyconsent'),
            'loading' => __('Loading…', 'flexyconsent'),
            'noForms' => __('No forms configured yet.', 'flexyconsent'),
            'noRecords' => __('No form consent records yet.', 'flexyconsent'),
            'allForms' => __('All forms', 'flexyconsent'),
            'refresh' => __('Refresh', 'flexyconsent'),
            'loadMore' => __('Load more', 'flexyconsent'),
            'exportCsv' => __('Export loaded records', 'flexyconsent'),
            'recordedAt' => __('Recorded at', 'flexyconsent'),
            'receiptId' => __('Receipt ID', 'flexyconsent'),
            'formVersion' => __('Wording version', 'flexyconsent'),
            'visitorReference' => __('Visitor reference', 'flexyconsent'),
            'status' => __('Choice', 'flexyconsent'),
            'granted' => __('Granted', 'flexyconsent'),
            'notGranted' => __('Not granted', 'flexyconsent'),
            'viewDetails' => __('View receipt', 'flexyconsent'),
            'close' => __('Close', 'flexyconsent'),
            'wordingNote' => __('Your consent wording is shown exactly as written. It is not translated automatically.', 'flexyconsent'),
            'submissionNote' => __('Records capture the choices when a form submission starts. Your site handles delivery to the form provider.', 'flexyconsent'),
            'integration' => __('Custom form integration', 'flexyconsent'),
            'copy' => __('Copy', 'flexyconsent'),
            'copied' => __('Copied', 'flexyconsent'),
            'validationError' => __('Enter a form name, a valid form selector and a name and wording for every purpose.', 'flexyconsent'),
            'maxForms' => __('You can configure up to 20 forms.', 'flexyconsent'),
            'maxPurposes' => __('You can add up to 10 purposes per form.', 'flexyconsent'),
            'showing' => __('Showing {count} records', 'flexyconsent'),
            'unsaved' => __('Save or cancel your changes before leaving this form.', 'flexyconsent'),
            'configConflict' => __('These settings changed in another window. Reload before saving again.', 'flexyconsent'),
            'reload' => __('Reload settings', 'flexyconsent'),
        ),
        // The Documents page (js/fc-documents.js): the admin's language picks the document's language first.
        'documentsLocale' => get_user_locale(),
        'documentsLabels' => array(
            'generating' => __('Generating...', 'flexyconsent'),
            'downloading' => __('Downloading...', 'flexyconsent'),
            'generated' => __('Document generated successfully.', 'flexyconsent'),
            'saved' => __('Document saved and download started successfully.', 'flexyconsent'),
            'fixIssues' => __('Please fix the following issues:', 'flexyconsent'),
            'invalidEmail' => __('Please enter a valid email address', 'flexyconsent'),
            'invalidUrl' => __('Please enter a valid URL starting with http:// or https://', 'flexyconsent'),
            'invalidPhone' => __('Please enter a valid phone number', 'flexyconsent'),
            'missingRequired' => __('Fill in all required fields marked with *', 'flexyconsent'),
            'failed' => __('Unable to complete the request. Please try again.', 'flexyconsent'),
            'noWebsites' => __('No websites yet. Add one to start collecting consent.', 'flexyconsent'),
        ),
        'projectScript' => FC_Options::get('script'),
        'projectScriptSrc' => FC_Options::get('scriptSrc'),
        'updateTime' => FC_Options::get('updateTime'),
        'invoiceInfo' => esc_html__('Invoice Info', 'flexyconsent'),
        'nameOnInvoice' => esc_html__('Name On Invoice', 'flexyconsent'),
        'accountType' => esc_html__('Account Type', 'flexyconsent'),
        'businessAccount' => esc_html__('Business Account', 'flexyconsent'),
        'personalAccount' => esc_html__('Personal Account', 'flexyconsent'),
        'address' => esc_html__('Address', 'flexyconsent'),
        'city' => esc_html__('City', 'flexyconsent'),
        'country' => esc_html__('Country', 'flexyconsent'),
        'postcode' => esc_html__('Post Code', 'flexyconsent'),
        'vatnumber' => esc_html__('VAT Number', 'flexyconsent'),
        'wrongEmailAddress' => esc_html__('Your email address is wrong.', 'flexyconsent'),
        'enabledText' => esc_html__('Enabled', 'flexyconsent'),
        'disabledText' => esc_html__('Disabled (Consent window will not be displayed on your website)', 'flexyconsent'),

        'visitsNewClient' => esc_html__('New visitors', 'flexyconsent'),
        'visitsExistingClient' => esc_html__('Returning visitors', 'flexyconsent'),
        'visitsWithConsent' => esc_html__('Visits with consent', 'flexyconsent'),
        'visitsWithoutConsent' => esc_html__('Visits without consent', 'flexyconsent'),
        'visitsNoPreference' => esc_html__('Visits with no preference', 'flexyconsent'),
        'visitsTotal' => esc_html__('Total visitors', 'flexyconsent'),
        'pageViewsWithNoPreference' => esc_html__('Pageviews with no preference', 'flexyconsent'),
        'pageViewsWithConsent' => esc_html__('Pageviews with consent', 'flexyconsent'),
        'pageViewsWithoutConsent' => esc_html__('Pageviews without consent', 'flexyconsent'),
        'pageViewsTotal' => esc_html__('Total pageviews', 'flexyconsent'),
        'consentNotRequired' => esc_html__('Consent not required', 'flexyconsent'),
        'consentRequests' => esc_html__('Consent requested', 'flexyconsent'),
        'consentAccepts' => esc_html__('Accepted', 'flexyconsent'),
        'consentRejects' => esc_html__('Rejected', 'flexyconsent'),
        'consentPartiallyAccepts' => esc_html__('Partially accepted', 'flexyconsent'),

        'dashboard' => esc_html__('Dashboard', 'flexyconsent'),
        'subscription' => esc_html__('Subscription', 'flexyconsent'),
        'currentScreen' => get_current_screen(),
        'currentPlan' => esc_html__('Current Plan', 'flexyconsent'),
        'period' => esc_html__('Period', 'flexyconsent'),
        'websiteAlreadySelected' => esc_html__('You can only assign one website to one subscription!', 'flexyconsent'),
        'monthly' => esc_html__('Monthly', 'flexyconsent'),
        'annual' => esc_html__('Annual', 'flexyconsent'),
        'website' => esc_html__('Website', 'flexyconsent'),
        'select' => esc_html__('Select', 'flexyconsent'),
        'pageviewLimitMsgForDomain' => esc_html__('Your website [domain] has reached the monthly page view limit on the [planName] plan. To ensure uninterrupted service and accurate consent tracking, we recommend upgrading your plan.', 'flexyconsent'),
        'subscriptionPeriod' => esc_html__('Subscription period', 'flexyconsent'),
        'remainMonthCount' => esc_html__('Remaining time: [monthCount] month', 'flexyconsent'),
        'remainMonthsCount' => esc_html__('Remaining time: [monthCount] months', 'flexyconsent'),
        'remainDayCount' => esc_html__('Remaining time: [dayCount] day', 'flexyconsent'),
        'remainDaysCount' => esc_html__('Remaining time: [dayCount] days', 'flexyconsent'),
        'subscriptionCancelMessage' => esc_html__('Your subscription will be cancelled at the end of the period.', 'flexyconsent'),
        'subscriptionRenewMessage' => esc_html__('Your subscription will be renewed at the end of the period.', 'flexyconsent'),
        // 'subscriptionUpgradeMessage' => esc_html__('Your subscription will be upgraded to the [Next Type] package at the end of the period.', 'flexyconsent'),
        // 'subscriptionDowngradeMessage' => esc_html__('Your subscription will be downgraded to the [Next Type] package at the end of the period.', 'flexyconsent'),
        'planFeatures' => esc_html__('Plan Features', 'flexyconsent'),
        'cancelSubscription' => esc_html__('Cancel Subscription', 'flexyconsent'),
        // 'subscriptionTrialMessage' => esc_html__('Your subscription is on a trial period. After that, you will be on the [FreePlanName] plan. To access additional features, you will need to purchase a new plan.', 'flexyconsent'),
        'cancelling' => esc_html__('Cancelling...', 'flexyconsent'),
        'discountText' => esc_html__('[Number]% off', 'flexyconsent'),
        'freePlanDescription' => esc_html__('5,000 Pageviews/Month<br>Geo-Targeting<br>58 Languages Supported<br>E-mail Support<br>TCF 2.4 Support<br>Cookie Scanner<br>Auto Blocker<br>Google Consent Mode V2<br>API support<br>“Powered by FlexyConsent” link on the banner', 'flexyconsent'),
        'basicPlanDescription' => esc_html__('100,000 Pageviews/Month<br>Geo-Targeting<br>58 Languages Supported<br>E-mail &amp; Chat Support<br>TCF 2.4 Support<br>Cookie Scanner<br>Auto Blocker<br>Google Consent Mode V2<br>API support', 'flexyconsent'),
        'plusPlanDescription' => esc_html__('Unlimited Pageviews/Month<br>Geo-Targeting<br>58 Languages Supported<br>E-mail & Chat Support<br>TCF 2.4 Support<br>Cookie Scanner<br>Auto Blocker<br>Google Consent Mode V2<br>API support', 'flexyconsent'),
        'buy' => esc_html__('Buy', 'flexyconsent'),
        'contactUs' => esc_html__('Contact Us', 'flexyconsent'),
        'subscribe' => esc_html__('Subscribe', 'flexyconsent'),
        'subscribed' => esc_html__('Subscribed', 'flexyconsent'),
        'paymentPageNewPlanTitle' => esc_html__('Cancel current plan and subscribe to [PlanName] plan', 'flexyconsent'),
        'enabled' => flexyconsent_getOption('enabled'),
        'userMessages' => $userMessages,
        'responseMessages' => $responseMessages,
        'enterUserInfoMessage' => esc_html__('Please enter required information before subscribing.', 'flexyconsent'),

        'cookieList' => esc_html__('Cookie List', 'flexyconsent'),
        'addCookie' => esc_html__('Add Cookie', 'flexyconsent'),
        'refresh' => esc_html__('Refresh', 'flexyconsent'),
        'allTypes' => esc_html__('All Types', 'flexyconsent'),
        'essential' => esc_html__('Essential', 'flexyconsent'),
        'personalization' => esc_html__('Personalization', 'flexyconsent'),
        'analytics' => esc_html__('Analytics', 'flexyconsent'),
        'marketing' => esc_html__('Marketing', 'flexyconsent'),
        'security' => esc_html__('Security', 'flexyconsent'),
        'other' => esc_html__('Others', 'flexyconsent'),
        'displayName' => esc_html__('Display Name', 'flexyconsent'),
        'name' => esc_html__('Name', 'flexyconsent'),
        'type' => esc_html__('Type', 'flexyconsent'),
        'retentionPeriod' => esc_html__('Retention Period', 'flexyconsent'),
        'retentionPeriodNote' => esc_html__('Examples: Session, 30 days, 1 year, 2 years, etc.', 'flexyconsent'),

        'geoSelectRegion' => esc_html__('Select a region...', 'flexyconsent'),
        'geoLangAuto' => esc_html__('Auto (use browser default)', 'flexyconsent'),
        'geoGroupEu' => esc_html__('Europe / EEA, UK & Switzerland', 'flexyconsent'),
        'geoGroupEuDesc' => esc_html__('GDPR / UK GDPR / FADP', 'flexyconsent'),
        'geoGroupApac' => esc_html__('Asia-Pacific', 'flexyconsent'),
        'geoGroupApacDesc' => esc_html__('APPI / PIPA / PDPA / DPDP / Privacy Act', 'flexyconsent'),
        'geoGroupAmericas' => esc_html__('Americas', 'flexyconsent'),
        'geoGroupAmericasDesc' => esc_html__('LGPD + publisher-enabled global TCF', 'flexyconsent'),
        'geoGroupAfricaMe' => esc_html__('Africa, Middle East & Türkiye', 'flexyconsent'),
        'geoGroupAfricaMeDesc' => esc_html__('POPIA / KVKK + publisher-enabled global TCF', 'flexyconsent'),
        'geoGroupRow' => esc_html__('Rest of World', 'flexyconsent'),
        'geoGroupRowDesc' => esc_html__('Publisher-enabled global TCF', 'flexyconsent'),
        'geoGroupUsDual' => esc_html__('United States (TCF + GPP)', 'flexyconsent'),
        'geoGroupUsGpp' => esc_html__('United States (GPP opt-outs)', 'flexyconsent'),
        'geoGroupCanada' => esc_html__('Canada — TCF + GPP TCF-CA', 'flexyconsent'),
        'geoCountryUs' => esc_html__('United States', 'flexyconsent'),
        'geoCountryCa' => esc_html__('Canada', 'flexyconsent'),
        'geoGroupQuebec' => esc_html__('Quebec — TCF + GPP TCF-CA', 'flexyconsent'),
        'geoCountryQc' => esc_html__('Quebec', 'flexyconsent'),
        'geoSiteDataPrefix' => esc_html__('Site data consent only — ', 'flexyconsent'),
        'geoNoConsentPrefix' => esc_html__('No consent popup — ', 'flexyconsent'),
        'geoTcfHeader' => esc_html__('TCF EU v2', 'flexyconsent'),
        'geoTcfInfo' => esc_html__('Blocking modal, explicit consent required.', 'flexyconsent'),
        'geoUsDualHeader' => esc_html__('TCF EU v2 + GPP US sections', 'flexyconsent'),
        'geoUsDualInfo' => esc_html__('Blocking TCF modal plus GPP opt-outs.', 'flexyconsent'),
        'geoUsGppHeader' => esc_html__('GPP US state opt-outs', 'flexyconsent'),
        'geoUsGppInfo' => esc_html__('Non-blocking, opt-out model.', 'flexyconsent'),
        'geoCanadaHeader' => esc_html__('TCF EU v2 + GPP TCF-CA (Section 5)', 'flexyconsent'),
        'geoCanadaInfo' => esc_html__('Blocking modal.', 'flexyconsent'),
        'geoSiteDataHeader' => esc_html__('Site data consent', 'flexyconsent'),
        'geoSiteDataInfo' => esc_html__('Cookie categories only, no IAB TCF/GPP.', 'flexyconsent'),
        'geoNoConsentHeader' => esc_html__('No consent required', 'flexyconsent'),
        'geoNoConsentInfo' => esc_html__('No popup shown; only the privacy button, if enabled.', 'flexyconsent'),

        // The dashboard's "Export data" (fcExportDashboardData) when the server's CSV does not come.
        'exportDataFailed' => esc_html__('Unable to complete the request. Please try again.', 'flexyconsent'),
        // The dashboard date picker (fcDateRangeLabels): preset names and buttons.
        'rangeToday' => esc_html__('Today', 'flexyconsent'),
        'rangeYesterday' => esc_html__('Yesterday', 'flexyconsent'),
        'rangeThisWeek' => esc_html__('This Week', 'flexyconsent'),
        'rangeLast7Days' => esc_html__('Last 7 Days', 'flexyconsent'),
        'rangeThisMonth' => esc_html__('This Month', 'flexyconsent'),
        'rangeLastMonth' => esc_html__('Last Month', 'flexyconsent'),
        'rangeLast30Days' => esc_html__('Last 30 Days', 'flexyconsent'),
        'rangeThisYear' => esc_html__('This Year', 'flexyconsent'),
        'rangeLastYear' => esc_html__('Last Year', 'flexyconsent'),
        'rangeLast365Days' => esc_html__('Last 365 Days', 'flexyconsent'),
        'rangeApply' => esc_html__('Apply', 'flexyconsent'),
        'rangeCancel' => esc_html__('Cancel', 'flexyconsent'),
        'rangeCustomRange' => esc_html__('Custom Range', 'flexyconsent'),

        // §10 cookie policy text. The category headings are per-category keys the
        // renderer looks up by name; the server sends the category itself as the
        // fallback, so an unlisted category still reads correctly.
        'policyTrackersHeading' => esc_html__('Cookies and trackers on this site', 'flexyconsent'),
        'policyConsentRequired' => esc_html__('These run only after you agree.', 'flexyconsent'),
        'policyNoConsentRequired' => esc_html__('These run without asking, because the site cannot work without them.', 'flexyconsent'),
        'policyColName' => esc_html__('Name', 'flexyconsent'),
        'policyColProvider' => esc_html__('Provider', 'flexyconsent'),
        'policyColPurpose' => esc_html__('Purpose', 'flexyconsent'),
        'policyColStorage' => esc_html__('Type', 'flexyconsent'),
        'policyColRetention' => esc_html__('Retention', 'flexyconsent'),
        'policyProviderPolicy' => esc_html__('privacy policy', 'flexyconsent'),
        'policyHttpOnly' => esc_html__('(server-set)', 'flexyconsent'),
        'policyCopied' => esc_html__('Copied', 'flexyconsent'),
        'policyBuilding' => esc_html__('Building…', 'flexyconsent'),
        'policyFailed' => esc_html__('Could not build the text. Try again.', 'flexyconsent'),
        'policyNoDomain' => esc_html__('Waiting for the domain to load.', 'flexyconsent'),

        // §9 privacy request tool. Same fallback rule as above: a key the locale
        // does not carry leaves the renderer's own English in place.
        'privacyLooking' => esc_html__('Looking…', 'flexyconsent'),
        'privacyKeyInvalid' => esc_html__('That does not look like a visitor key. It is 64 characters, letters and digits.', 'flexyconsent'),
        'privacyLookupFailed' => esc_html__('Could not reach the server. Try again.', 'flexyconsent'),
        'privacyNotFound' => esc_html__('No record for that key on this project.', 'flexyconsent'),
        'privacyFirstSeen' => esc_html__('First seen', 'flexyconsent'),
        'privacyLastSeen' => esc_html__('Last seen', 'flexyconsent'),
        'privacyDomains' => esc_html__('Domains', 'flexyconsent'),
        'privacyActivityDays' => esc_html__('Days with activity', 'flexyconsent'),
        'privacyConsentRecords' => esc_html__('Consent records', 'flexyconsent'),
        'privacyDownload' => esc_html__('Download their data (JSON)', 'flexyconsent'),
        'privacyErase' => esc_html__('Erase this record', 'flexyconsent'),
        'privacyEraseConfirm' => esc_html__('Erase this visitor’s record? Their identifier and consent choice are deleted and cannot be recovered. Your daily reports keep their numbers.', 'flexyconsent'),
        'privacyEraseFailed' => esc_html__('Erase failed. Nothing was deleted.', 'flexyconsent'),
        'privacyErased' => esc_html__('Record erased.', 'flexyconsent'),
        'privacyErasedCounts' => esc_html__('Consent records deleted: ', 'flexyconsent'),
        'privacyStatRowsKept' => esc_html__('daily rows kept and now anonymous: ', 'flexyconsent'),
        'privacyVisitorMayReturn' => esc_html__('The key is stored in the visitor’s browser, which we cannot clear. If they visit again a new record begins; the erased one stays unlinked.', 'flexyconsent'),

        // §3 region table and §8 experiment report. The renderers fall back to their
        // own English when a key is absent, so an untranslated locale reads correctly
        // rather than blank. 'country' and the consent-outcome labels are already
        // localized above for the stats panel and are reused as-is.
        'regionStatsTitle' => esc_html__('Consent by region', 'flexyconsent'),
        'visitors' => esc_html__('Visitors', 'flexyconsent'),
        'acceptRate' => esc_html__('Accept rate', 'flexyconsent'),
        'otherRegions' => esc_html__('Other', 'flexyconsent'),
        'unknownRegion' => esc_html__('Unknown', 'flexyconsent'),
        'regionFoldNote' => esc_html__('Countries and states with only a few visitors are grouped as "Other", so no single visitor can be identified from this table.', 'flexyconsent'),
        'experimentResultsTitle' => esc_html__('Results', 'flexyconsent'),
        'experimentArm' => esc_html__('Version', 'flexyconsent'),
        'experimentVersionA' => esc_html__('A (your text)', 'flexyconsent'),
        'experimentVersionBShort' => esc_html__('B', 'flexyconsent'),
        'experimentVisitors' => esc_html__('Visitors', 'flexyconsent'),
        'experimentDecided' => esc_html__('Made a choice', 'flexyconsent'),
        'experimentCompletion' => esc_html__('Completion rate', 'flexyconsent'),
        'experimentLeader' => esc_html__('One version is ahead.', 'flexyconsent'),
        'experimentNoDifference' => esc_html__('No clear difference between the two.', 'flexyconsent'),
        'experimentCollecting' => esc_html__('Still collecting — no conclusion yet.', 'flexyconsent'),
        'experimentNotEnough' => esc_html__('not enough data yet', 'flexyconsent'),

        'logsTotal' => esc_html__('[count] log entr(y/ies)', 'flexyconsent'),
        'logsPageOf' => esc_html__('Page [page] of [total]', 'flexyconsent'),
        'logsLoadFailed' => esc_html__('Could not load consent logs. Please try again.', 'flexyconsent'),

        // J90/J91: where each consent decision came from, and the consent log's
        // columns and states. The publisher panel is the reference front end: same
        // labels, same column order (Date | Domain | Client ID | Consent State |
        // Source | GPC opt-out | Page Views). The renderers fall back to this English when a key
        // is absent.
        'source' => esc_html__('Source', 'flexyconsent'),
        'sourceBanner' => esc_html__('Banner', 'flexyconsent'),
        'sourcePreferences' => esc_html__('Preferences screen', 'flexyconsent'),
        'sourceEmbed' => esc_html__('Blocked video or embed', 'flexyconsent'),
        'sourcePage' => esc_html__("Your site's own link or button", 'flexyconsent'),
        'sourceAutomatic' => esc_html__('Automatic (Global Privacy Control)', 'flexyconsent'),
        'sourceNotRecorded' => esc_html__('Not recorded', 'flexyconsent'),
        // J110: whether the GPC opt-out applied to the decision (the log's gpcApplied);
        // not recorded reads sourceNotRecorded.
        'gpcOptOutColumn' => esc_html__('GPC opt-out', 'flexyconsent'),
        'gpcApplied' => esc_html__('Applied', 'flexyconsent'),
        'gpcNotApplied' => esc_html__('Not applied', 'flexyconsent'),
        'consentStateAllAccepted' => esc_html__('All Accepted', 'flexyconsent'),
        'consentStateAllRejected' => esc_html__('All Rejected', 'flexyconsent'),
        'consentStatePartiallyAccepted' => esc_html__('Partially Accepted', 'flexyconsent'),
        'consentStateNotRequired' => esc_html__('Not Required', 'flexyconsent'),
        'consentStatePending' => esc_html__('Pending', 'flexyconsent'),
        'logDate' => esc_html__('Date', 'flexyconsent'),
        'logDomain' => esc_html__('Domain', 'flexyconsent'),
        'logClientId' => esc_html__('Client ID', 'flexyconsent'),
        'logConsentState' => esc_html__('Consent State', 'flexyconsent'),
        'logPageViews' => esc_html__('Page Views', 'flexyconsent'),
        // "Consent over time" (the panel's trend card, js/fc-consent-trend.js; capability audit 2026-10-22)
        'trendTitle' => esc_html__('Consent over time', 'flexyconsent'),
        'trendShowTable' => esc_html__('Show table', 'flexyconsent'),
        'trendShowChart' => esc_html__('Show chart', 'flexyconsent'),
        'trendNoDecisions' => esc_html__('No consent decisions were recorded in this period.', 'flexyconsent'),
        'trendAcceptRateAria' => esc_html__('Accept rate over time', 'flexyconsent'),
        'trendDecisions' => esc_html__('Decisions per day', 'flexyconsent'),
        'trendDecisionsAria' => esc_html__('Consent decisions per day', 'flexyconsent'),
        'accepts' => esc_html__('Accepted', 'flexyconsent'),
        'partiallyAccepts' => esc_html__('Partially accepted', 'flexyconsent'),
        'rejects' => esc_html__('Rejected', 'flexyconsent'),
        'date' => esc_html__('Date', 'flexyconsent'),
        // "Ad partners on your site" (the panel's card, J234; capability audit 2026-10-22)
        'adtechTitle' => esc_html__('Ad partners on your site', 'flexyconsent'),
        'adtechNone' => esc_html__('No ad partners found on your website yet. The list fills in after your website is scanned.', 'flexyconsent'),
        'adtechIntro' => esc_html__("Ad and measurement services found on your website, and whether they can receive your visitors' consent choices.", 'flexyconsent'),
        'adtechFixLink' => esc_html__('Open the settings', 'flexyconsent'),
        'adtechWarnIabOff' => esc_html__('These partners follow IAB TCF choices, but IAB TCF is off for visitors in: [regions]. There they are blocked after a visitor rejects, so no non-personalised ads can be shown. Turn on IAB TCF for these regions.', 'flexyconsent'),
        'adtechWarnConsentModeOff' => esc_html__('These tags on your site support Consent Mode, but Consent Mode v2 is off, so they are blocked until a visitor accepts. Turn on Consent Mode v2 so they can run without cookies until then.', 'flexyconsent'),
        'adtechInfoNoSignal' => esc_html__("These services cannot receive your visitors' choices, so they stay blocked after a visitor rejects.", 'flexyconsent'),
        'adtechBadgeIab' => esc_html__('Follows IAB TCF', 'flexyconsent'),
        'adtechBadgeConsentMode' => esc_html__('Supports Consent Mode', 'flexyconsent'),
        'adtechBadgeGoogleAc' => esc_html__('Google additional consent', 'flexyconsent'),
        'adtechBadgeUnknown' => esc_html__('No consent signal', 'flexyconsent'),
        'adtechRegionEu' => esc_html__('European Union / European Economic Area / United Kingdom / Switzerland', 'flexyconsent'),
        'adtechRegionOthers' => esc_html__('Other countries', 'flexyconsent'),
        // Google & Microsoft Consent Mode section of the Website Settings page (the panel's, 2026-10-31): the live
        // status, the warnings and their "Show" link, the note after switching it on, the save question's fallback.
        // [regions] = the tracker-category toggles' names, joined by commas.
        'consentModeStatusOff' => esc_html__("Off: FlexyConsent sends no Consent Mode commands to Google or Microsoft. (The FlexyConsent Google Tag Manager template can still read the visitor's answer.)", 'flexyconsent'),
        'consentModeStatusAsked' => esc_html__("Google and Microsoft get the visitor's answer from tracker categories or IAB TCF in: [regions].", 'flexyconsent'),
        'consentModeStatusNotAsked' => esc_html__('Neither tracker categories nor IAB TCF run in: [regions], so Google and Microsoft get no answer about them there.', 'flexyconsent'),
        'consentModeWarningsTitle' => esc_html__('Check these Consent Mode settings:', 'flexyconsent'),
        'consentModeWarnCmpOff' => esc_html__('The "Enable Consent Management" option at the top of this page is off, so no Consent Mode signal is sent.', 'flexyconsent'),
        'consentModeWarnNoCategories' => esc_html__('Consent Mode is on, but Tracker categories (cookie consent) is off in every region: visitors are never asked about Analytics or Marketing, so Google gets an answer only where IAB TCF runs.', 'flexyconsent'),
        'consentModeWarnRequiredNotAsked' => esc_html__('[regions]: the law requires consent there, but neither tracker categories nor IAB TCF ask the visitor, so Google never gets an answer.', 'flexyconsent'),
        'consentModeWarnWaitForUpdate' => esc_html__('"Wait for update" should be a whole number of milliseconds from 0 to 10000 (Google suggests 500).', 'flexyconsent'),
        'consentModeShowField' => esc_html__('Show', 'flexyconsent'),
        'consentModeTurnedOn' => esc_html__('Tracker categories were switched on for [regions], so visitors there are asked. Save to keep the change.', 'flexyconsent'),
        'consentModeSaveConfirm' => esc_html__('Consent Mode is on, but Tracker categories (cookie consent) is off in every region: visitors are never asked about Analytics or Marketing, and Google gets an answer only where IAB TCF runs. Save anyway?', 'flexyconsent'),
        // Owner 2026-11-01 (the panel's): where Consent Mode is on and neither the tracker categories nor IAB TCF ask the
        // visitor, the toast and the note under the switch (its title and link are in the page). [regions] as above.
        'consentModeNeedsCategoriesToast' => esc_html__('Tracker categories are off in [regions], so Consent Mode has no visitor choice to send to Google and Microsoft there. Turn them on below, then Save.', 'flexyconsent'),
        'consentModeNeedsCategoriesHint' => esc_html__("In [regions] the tracker categories are off and IAB TCF does not run, so visitors there are never asked about Analytics or Marketing. Consent Mode sends Google and Microsoft the visitor's category choice (Analytics → analytics_storage; Marketing → ad_storage and ad_user_data; Marketing with Personalization → ad_personalization), and where no categories are asked there is no choice to send: Google's and Microsoft's tags keep their page-load default there — everything denied, except ad_storage where relaxed mode applies.", 'flexyconsent'),
        // Compliance warnings (the panel's, Website Settings): the list at the top of the Consent & Privacy tab and the US note
        // under "Display privacy button". [regions] = the tracker-category toggles' names, as above. Written as text.
        'complianceWarningsTitle' => __('Check these consent settings:', 'flexyconsent'),
        'complianceWarnTcfNoCategories' => __("[regions]: IAB TCF runs there, but tracker categories (cookie consent) are off, so your site's own trackers that are not IAB TCF vendors (analytics, pixels, embeds) are not held and run before the visitor decides. Turn tracker categories on there.", 'flexyconsent'),
        'complianceWarnUsNoOptOutLink' => __('US visitors: the privacy button is off (General tab), and the US opt-out choices open only from that button or a link on your page, so without such a link visitors cannot opt out of the sale or sharing of their personal information, as US privacy laws require. We cannot check your pages for that link: make sure your site has one, e.g. a "Your Privacy Choices" link with the class btn-fc-adjust-pref or one that calls __fcapi(\'showPreferences\').', 'flexyconsent'),
        // "Vendors used on this website" (IAB TCF section, the panel's): the texts the page's script writes. [selectedCount]
        // and [totalCount] are the ticked and listed rows of the open tab.
        'vendorSelectionCount' => esc_html__('[selectedCount] of [totalCount] selected', 'flexyconsent'),
        'vendorSelectionLoading' => esc_html__('Loading the vendor lists…', 'flexyconsent'),
        'vendorSelectionLoadFailed' => esc_html__('The vendor lists could not be loaded. Your saved selection is kept. Please try again later.', 'flexyconsent'),
        'vendorSelectionNotOnList' => esc_html__('No longer on the list', 'flexyconsent'),
        // J78 v2 (the panel's): the warning under Custom CSS while "Consent popup design" is New and the CSS names classic
        // popup selectors. [Selectors] = the first four found, joined by commas (", …" when there are more).
        'popupUiV2CustomCssWarning' => esc_html__('Your custom CSS targets the classic popup ([Selectors]). The new design has different markup, so these rules only style the classic popup, which visitors who do not get the new design still see.', 'flexyconsent'),
        // Owner decision 2026-12-04 #4.2 (the panel's): after a Save, the site's own banner wording against "Display privacy
        // button" and "Show "Reject all" on the first layer". [Words] = the words found in the wording, joined by commas.
        'firstLayerWordingButtonWarning' => esc_html__('Your banner wording mentions the privacy button ([Words]), but "Display privacy button" is off. Visitors to whom IAB TCF does not apply will not see that button: turn it on or change the wording.', 'flexyconsent'),
        'firstLayerWordingRejectWarning' => esc_html__('Your banner wording mentions rejecting ([Words]), but the "Reject all" button on the first layer is off. Visitors in the United States and in other countries whose law does not require it will not see that button: turn it on or change the wording.', 'flexyconsent'),
        // A successful Save that shows those warnings keeps the page open (it goes to the dashboard otherwise): this says
        // the settings were saved, under the Save button.
        'settingsSaved' => esc_html__('Settings saved.', 'flexyconsent'),
        // The dashboard's notice while "Collect visitor statistics" is off (owner 2026-12-14, the panel's): set as text by
        // the script (__, not esc_html__, so an apostrophe of a translation is not shown as an entity).
        'statisticsOffNotice' => __('You have switched visitor statistics off. Page views, consent popup views and visitors are not counted; each consent choice is still recorded.', 'flexyconsent'),
        'statisticsTurnOn' => __('Switch statistics back on', 'flexyconsent'),
        'statisticsTurnedOn' => __('Visitor statistics are on again. New page views are counted from now on.', 'flexyconsent'),
        // J278 "Only show the banner on my listed websites": the question before it goes on, shown by window.confirm as
        // text (__, not esc_html__). [websites] = the websites the server does not accept, comma-separated.
        'listedHostsOnlyConfirm' => __('Turn this on? The banner will stop showing on these websites, which are not accepted: [websites]', 'flexyconsent'),
        'listedHostsOnlyConfirmNone' => __('Turn this on? None of your websites is accepted, so the banner will stop showing everywhere.', 'flexyconsent'),
        'sourceStatsTitle' => esc_html__('Decisions by source', 'flexyconsent'),
        'sourceStatsNoData' => esc_html__('No consent decisions in this date range.', 'flexyconsent'),
        'sourceStatsNote' => esc_html__('Each visitor counts once per day, under the source of their last decision that day. "Not recorded" means the decision was made before 24 September 2026 or through an older cached version of the banner.', 'flexyconsent'),
        'decisions' => esc_html__('Decisions', 'flexyconsent'),
        // Column labels of both dashboard tables (region + source), as in the panel.
        'columnAccepts' => esc_html__('Accepts', 'flexyconsent'),
        'columnRejects' => esc_html__('Rejects', 'flexyconsent'),
        'columnPartials' => esc_html__('Partial', 'flexyconsent'),

        'storageType' => esc_html__('Storage Type', 'flexyconsent'),
        'storageTypeNote' => esc_html__('Select how this cookie or tracker stores data.', 'flexyconsent'),
        'storageTypeCookie' => esc_html__('HTTP Cookie', 'flexyconsent'),
        'storageTypeLocal' => esc_html__('Local Storage', 'flexyconsent'),
        'storageTypeSession' => esc_html__('Session Storage', 'flexyconsent'),
        'storageTypePixel' => esc_html__('Tracking Pixel', 'flexyconsent'),

        'importCookies' => esc_html__('Import', 'flexyconsent'),
        'exportCookies' => esc_html__('Export', 'flexyconsent'),
        'importCookiesDescription' => esc_html__('Select a JSON file previously exported from FlexyConsent. Each cookie needs at least a name; entries without one are skipped.', 'flexyconsent'),
        'importReplaceExisting' => esc_html__('Replace existing cookies that have the same name', 'flexyconsent'),
        'importPreview' => esc_html__('[count] cookie(s) ready to import. [skipped] entr(y/ies) skipped.', 'flexyconsent'),
        'importInvalidJson' => esc_html__('That file is not valid JSON.', 'flexyconsent'),
        'importInvalidShape' => esc_html__('Expected a JSON array of cookies, or an object with a "resources" array.', 'flexyconsent'),
        'importNoValidCookies' => esc_html__('No usable cookies found in that file.', 'flexyconsent'),
        'importSucceeded' => esc_html__('Import complete: [added] added, [replaced] replaced.', 'flexyconsent'),
        'noCookiesToExport' => esc_html__('There are no cookies to export.', 'flexyconsent'),
        'actions' => esc_html__('Actions', 'flexyconsent'),
        'inventoryTitle' => __('Inventory and publication', 'flexyconsent'),
        'inventorySynchronized' => __('Synchronized', 'flexyconsent'),
        'inventoryPending' => __('Publication pending', 'flexyconsent'),
        'inventoryUnknown' => __('Not verified', 'flexyconsent'),
        'inventoryNotVerified' => __('Not verified', 'flexyconsent'),
        'inventoryChecking' => __('Checking publication status...', 'flexyconsent'),
        'inventoryCurrent' => __('The saved inventory matches the verified published declaration.', 'flexyconsent'),
        'inventoryAwaitingGeneration' => __('Saved changes are awaiting declaration generation.', 'flexyconsent'),
        'inventoryAwaitingDelivery' => __('The declaration is awaiting publication verification.', 'flexyconsent'),
        'inventoryUnavailable' => __('Publication could not be verified. Refresh to check again.', 'flexyconsent'),
        'inventoryRecordNote' => __('Counts include declared cookies, storage entries, and network requests. They do not count cookies set in a visitor browser.', 'flexyconsent'),
        'inventoryRecords' => __('Records', 'flexyconsent'),
        'inventorySaved' => __('Saved inventory', 'flexyconsent'),
        'inventoryGenerated' => __('Generated declaration', 'flexyconsent'),
        'inventoryPublished' => __('Verified published declaration', 'flexyconsent'),
        'inventoryTotal' => __('Total', 'flexyconsent'),
        'inventorySystem' => __('System', 'flexyconsent'),
        'inventoryCustom' => __('Custom', 'flexyconsent'),
        'inventoryBreakdown' => __('Category and storage breakdown', 'flexyconsent'),
        'inventoryCategories' => __('Category', 'flexyconsent'),
        'inventoryStorage' => __('Storage type', 'flexyconsent'),
        'inventoryHttpCookie' => __('HTTP cookie', 'flexyconsent'),
        'inventoryLocalStorage' => __('Local Storage', 'flexyconsent'),
        'inventorySessionStorage' => __('Session Storage', 'flexyconsent'),
        'inventoryIndexedDb' => __('IndexedDB', 'flexyconsent'),
        'inventoryPixel' => __('Network request / pixel', 'flexyconsent'),
        'inventoryOtherStorage' => __('Other storage', 'flexyconsent'),
        'inventoryGeneratedAt' => __('Declaration generated', 'flexyconsent'),
        'inventoryVerifiedAt' => __('Publication verified', 'flexyconsent'),
        'inventoryCategoryEssential' => __('Essential', 'flexyconsent'),
        'inventoryCategoryPersonalization' => __('Personalization', 'flexyconsent'),
        'inventoryCategoryAnalytics' => __('Analytics', 'flexyconsent'),
        'inventoryCategoryMarketing' => __('Marketing', 'flexyconsent'),
        'inventoryCategorySecurity' => __('Security', 'flexyconsent'),
        'inventoryCategoryOther' => __('Other', 'flexyconsent'),
        'scanDiffTitle' => __('Compare scan results', 'flexyconsent'),
        'scanDiffMissing' => __('The selected scan details are no longer available. Refresh the scan list.', 'flexyconsent'),
        'scanDiffScope' => __('Choose two scans of the same page URL.', 'flexyconsent'),
        'scanDiffPartial' => __('A partial scan cannot be compared reliably. Choose two complete scans.', 'flexyconsent'),
        'scanDiffSchema' => __('These scans contain different detail formats and cannot be compared.', 'flexyconsent'),
        'scanDiffUnavailable' => __('Scan comparison is currently unavailable. Please try again.', 'flexyconsent'),
        'scanDiffName' => __('Name', 'flexyconsent'),
        'scanDiffDomain' => __('Domain', 'flexyconsent'),
        'scanDiffPath' => __('Path', 'flexyconsent'),
        'scanDiffSources' => __('Sources', 'flexyconsent'),
        'scanDiffRetention' => __('Declared retention', 'flexyconsent'),
        'scanDiffObservedRetention' => __('Observed retention', 'flexyconsent'),
        'scanDiffVendor' => __('Provider', 'flexyconsent'),
        'scanDiffObservationNote' => __('Not observed in this scan does not prove that a record was removed. Other pages, timing, or visitor choices can change what a scan sees.', 'flexyconsent'),
        'scanDiffFrom' => __('Earlier scan', 'flexyconsent'),
        'scanDiffTo' => __('Later scan', 'flexyconsent'),
        'scanDiffAdded' => __('Newly observed', 'flexyconsent'),
        'scanDiffChanged' => __('Changed', 'flexyconsent'),
        'scanDiffNotObserved' => __('Not observed in this scan', 'flexyconsent'),
        'scanDiffField' => __('Field', 'flexyconsent'),
        'scanDiffBefore' => __('Before', 'flexyconsent'),
        'scanDiffAfter' => __('After', 'flexyconsent'),
        'scanDiffUnchanged' => __('Unchanged', 'flexyconsent'),
        'scanDiffHistoryNote' => __('Detailed comparisons are available for new scans. Earlier scan logs are not reconstructed from the current inventory.', 'flexyconsent'),
        'scanDiffCompare' => __('Compare scans', 'flexyconsent'),
        'scanDiffRefresh' => __('Refresh scans', 'flexyconsent'),
        'scanDiffMore' => __('Load more scans', 'flexyconsent'),
        'scanDiffComplete' => __('Complete', 'flexyconsent'),
        'scanDiffPartialStatus' => __('Partial', 'flexyconsent'),
        'scanDiffLoading' => __('Loading scan details...', 'flexyconsent'),
        'scanDiffNeedTwo' => __('Run two complete scans of the same page to compare their details.', 'flexyconsent'),
        'scanDiffComparing' => __('Comparing scans...', 'flexyconsent'),
        'cookieScanner' => esc_html__('Cookie Scanner', 'flexyconsent'),
        'automaticDetection' => esc_html__('Automatic Cookie Detection', 'flexyconsent'),
        'cookieScannerDescription' => esc_html__('Scan your website to automatically detect cookies and update your cookie list. Our advanced scanner analyzes your web pages and identifies the cookies being used, including tracking pixels, analytics cookies, and third-party integrations.', 'flexyconsent'),
        'firewallRequirement' => esc_html__('Firewall Setup Required:', 'flexyconsent'),
        'firewallNote' => esc_html__('Please add our cookie scanner IP addresses to the whitelist on your firewall to allow scanning.', 'flexyconsent'),
        'viewIpList' => esc_html__('View IP Addresses', 'flexyconsent'),
        'scanFeatures' => esc_html__('What Our Scanner Detects:', 'flexyconsent'),
        'essentialCookies' => esc_html__('Essential and functional cookies', 'flexyconsent'),
        'analyticsCookies' => esc_html__('Analytics and performance tracking', 'flexyconsent'),
        'marketingCookies' => esc_html__('Marketing and advertising cookies', 'flexyconsent'),
        'personalizationCookies' => esc_html__('Personalization and preference cookies', 'flexyconsent'),
        'thirdPartyCookies' => esc_html__('Third-party integrations and plugins', 'flexyconsent'),
        'scannerActions' => esc_html__('Scanner Actions', 'flexyconsent'),
        'startNewScan' => esc_html__('Start New Scan', 'flexyconsent'),
        'viewStatus' => esc_html__('View Status', 'flexyconsent'),
        'scanTime' => esc_html__('Typical scan time: 1-3 hours.', 'flexyconsent'),
        'noCookiesFound' => esc_html__('No cookies found', 'flexyconsent'),
        'cookiesFound' => esc_html__('Cookies Found', 'flexyconsent'),
        'cookieNames' => esc_html__('Cookie Names', 'flexyconsent'),
        'cookie' => esc_html__('cookie', 'flexyconsent'),
        'addCookieNote' => esc_html__('Click "Add Cookie" to create your first cookie entry', 'flexyconsent'),
        'ipListTitle' => esc_html__('Cookie Scanner IP Addresses', 'flexyconsent'),
        'ipListDescription' => esc_html__('Please add these IP addresses to your firewall whitelist to allow our cookie scanner to access your website:', 'flexyconsent'),
        'ipAddressesStr' => esc_html__('IP Addresses', 'flexyconsent'),
        'copyToClipboard' => esc_html__('Copy to Clipboard', 'flexyconsent'),
        'close' => esc_html__('Close', 'flexyconsent'),
        'configureScan' => esc_html__('Configure Scan', 'flexyconsent'),
        'scanModalDescription' => esc_html__('Enter the URL of the page you want to scan for cookies. Our scanner will analyze the page and detect the cookies being used.', 'flexyconsent'),
        'downloadPageUrl' => esc_html__('Download Page URL', 'flexyconsent'),
        'scanUrlHelper' => esc_html__('Enter the URL of the page you want to scan for cookies', 'flexyconsent'),
        'scanTip' => esc_html__('Tip:', 'flexyconsent'),
        'scanTipText' => esc_html__('For best results, scan your homepage or a page that loads all your tracking scripts and cookies.', 'flexyconsent'),
        'important' => esc_html__('Important', 'flexyconsent'),
        'importantTitle' => esc_html__('Important:', 'flexyconsent'),
        'firewallReminder' => esc_html__('Make sure our scanner IP addresses are whitelisted in your firewall', 'flexyconsent'),
        'cancel' => esc_html__('Cancel', 'flexyconsent'),
        'startScan' => esc_html__('Start Scan', 'flexyconsent'),
        'scanStatus' => esc_html__('Scan Status', 'flexyconsent'),
        'loadingStatus' => esc_html__('Loading scan status...', 'flexyconsent'),
        'noScansFound' => esc_html__('No scans found for this domain', 'flexyconsent'),
        'startFirstScan' => esc_html__('Start your first scan by entering a URL above', 'flexyconsent'),
        'scanHistory' => esc_html__('Scan History', 'flexyconsent'),
        'preview' => esc_html__('Preview', 'flexyconsent'),
        'url' => esc_html__('URL', 'flexyconsent'),
        'status' => esc_html__('Status', 'flexyconsent'),
        'created' => esc_html__('Created', 'flexyconsent'),
        'completed' => esc_html__('Completed', 'flexyconsent'),
        'basicInformation' => esc_html__('Basic Information', 'flexyconsent'),
        'cookieNameRequired' => esc_html__('Cookie name is required', 'flexyconsent'),
        'selectType' => esc_html__('Select Type', 'flexyconsent'),
        'typeRequired' => esc_html__('Type is required', 'flexyconsent'),
        'descriptionPurpose' => esc_html__('Description and Purpose', 'flexyconsent'),
        'description' => esc_html__('Description', 'flexyconsent'),
        'descriptionLanguageNote' => esc_html__('Description will be saved for the selected language', 'flexyconsent'),
        'vendor' => esc_html__('Vendor', 'flexyconsent'),
        'privacyUrl' => esc_html__('Privacy URL', 'flexyconsent'),
        'technicalDetails' => esc_html__('Technical Details', 'flexyconsent'),
        'scriptUrl' => esc_html__('Script URL', 'flexyconsent'),
        'cookieScriptPlaceholder' => esc_html__('https://www.google-analytics.com/analytics.js', 'flexyconsent'),
        'cookieScriptNote' => esc_html__('If no script url provided, the cookie shouldn\'t be marked as essential.', 'flexyconsent'),
        'importantNote' => esc_html__('Avoid using your own website\'s URL as the Script URL, as it may disrupt your website\'s functionality.', 'flexyconsent'),
        'importantExample' => esc_html__('For example, if the third-party script that sets this cookie is:', 'flexyconsent'),
        'importantConclusion' => esc_html__('You should enter the Script URL pattern as:', 'flexyconsent'),
        'save' => esc_html__('Save', 'flexyconsent'),
        'fixErrorMessage' => esc_html__('<strong>Please fix the following errors:</strong><ul>', 'flexyconsent'),
        'copied' => esc_html__('Copied!', 'flexyconsent'),
        'cookieAddedSuccessfully' => esc_html__('Cookie added successfully!', 'flexyconsent'),
        'cookieUpdatedSuccessfully' => esc_html__('Cookie updated successfully!', 'flexyconsent'),
        'confirmDeleteCookie' => esc_html__('Are you sure you want to delete this cookie?', 'flexyconsent'),
        'cookieName' => esc_html__('Cookie Name', 'flexyconsent'),
        'cookieDeletedSuccessfully' => esc_html__('Cookie deleted successfully!', 'flexyconsent'),
        // Bulk delete (2026-12-04, all platforms): written as text by the Cookie Manager's script (textContent, aria-label;
        // the two notices escaped), so plain __() here. [Count] = a number, [Name] = a cookie's technical name.
        'cookieBulkSelectAll' => __('Select all cookies shown', 'flexyconsent'),
        'cookieBulkSelectOne' => __('Select cookie [Name]', 'flexyconsent'),
        'cookieBulkSelectedCount' => __('Selected: [Count]', 'flexyconsent'),
        'cookieBulkDeleteButton' => __('Delete selected ([Count])', 'flexyconsent'),
        'cookieBulkDeleteConfirm' => __('Delete the selected cookies ([Count])? This cannot be undone.', 'flexyconsent'),
        'cookieBulkDeleted' => __('Deleted cookies: [Count]', 'flexyconsent'),
        'cookieBulkDeleteError' => __('The selected cookies could not be deleted. Nothing was changed.', 'flexyconsent'),
        // "Cookies ready to delete" / "Removed cookies" (fcUnseenCookiesMount, written as text): [AutoDays] a number of days,
        // [Date] / [Seen] dates. The card's select-all, button, confirm and notices are the cookieBulk* texts above.
        'unseenCookiesTitle' => __('Cookies ready to delete', 'flexyconsent'),
        'unseenCookiesDescription' => __('Our scans no longer find these cookies. Delete them here, or they are deleted automatically after [AutoDays] days.', 'flexyconsent'),
        'unseenCookiesLastSeen' => __('Last seen: [Date]', 'flexyconsent'),
        'unseenCookiesRemovedTitle' => __('Removed cookies', 'flexyconsent'),
        'unseenCookiesRemovedItem' => __('Removed on [Date]. Not seen on your site since [Seen].', 'flexyconsent'),
        'unseenCookiesReturnNote' => __('If a later scan finds a cookie again, it is listed again.', 'flexyconsent'),
        'cookieDetails' => esc_html__('Cookie Details:', 'flexyconsent'),
        'properties' => esc_html__('Properties', 'flexyconsent'),
        'custom' => esc_html__('Custom', 'flexyconsent'),
        'availableLanguages' => esc_html__('Available languages', 'flexyconsent'),
        'vendorInformation' => esc_html__('Vendor Information', 'flexyconsent'),
        'viewPolicy' => esc_html__('View Policy', 'flexyconsent'),
        'associatedScript' => esc_html__('Associated Script', 'flexyconsent'),
        'editCookie' => esc_html__('Edit Cookie', 'flexyconsent'),
        'pagePreview' => esc_html__('Page Preview', 'flexyconsent'),
        'scannedUrl' => esc_html__('Scanned URL', 'flexyconsent'),
        'openInNewTab' => esc_html__('Open in New Tab', 'flexyconsent'),
        'couldNotExtractURL' => esc_html__('Could not extract script URL', 'flexyconsent'),
        'previewUnavailable' => esc_html__('Preview Unavailable', 'flexyconsent'),
        'previewUnavailableDesc' => esc_html__('Unable to load the script in preview mode due to CORS restrictions.', 'flexyconsent'),
        'yourScript' => esc_html__('Your Script', 'flexyconsent'),
        'yourScriptCodeTitle' => esc_html__('Your Script Code:', 'flexyconsent'),
        'scriptWorksOnWebsite' => esc_html__('The script will work perfectly when implemented on your website. This preview limitation doesn\'t affect the actual functionality.', 'flexyconsent'),
        'scriptReadyToUse' => esc_html__('Your cookie declaration script is ready to use.', 'flexyconsent'),
        'scriptDisplaysTablesDesc' => esc_html__('When implemented on your website, this script will automatically display your cookie declaration tables.', 'flexyconsent'),
        'loadingPreview' => esc_html__('Loading preview...', 'flexyconsent'),
        'loadingPreviewDesc' => esc_html__('Loading cookie declaration preview...', 'flexyconsent'),
        'cookieDeclarationScript' => esc_html__('Cookie Declaration Script', 'flexyconsent'),
        // The language of the in-page cookie list (the Cookie Declaration Script), one setting for every
        // website of the account -- as the publisher panel's Cookie Manager card.
        'cmLangTitle' => esc_html__('Language of the cookie list', 'flexyconsent'),
        'cmLangVisitor' => esc_html__('The visitor\'s language (from your page and their browser)', 'flexyconsent'),
        'cmLangFixed' => esc_html__('Always this language:', 'flexyconsent'),
        'cmLangPicker' => esc_html__('Let visitors change the language on the cookie list', 'flexyconsent'),
        'cmLangNote' => esc_html__('Applies to the cookie list of every website in your account. The list updates within a few minutes.', 'flexyconsent'),
        'cmLangSaved' => esc_html__('Language settings saved.', 'flexyconsent'),
        'generateScriptForWebsite' => esc_html__('Generate Script for Your Website', 'flexyconsent'),
        'declarationScriptDescription' => esc_html__('Generate a script tag that displays your cookie declaration tables on your website. This helps you comply with GDPR, CCPA, and other privacy regulations by providing transparent information about all cookies used on your site.', 'flexyconsent'),
        'scriptFeatures' => esc_html__('Script Features:', 'flexyconsent'),
        'scriptFeature1' => esc_html__('Automatically organized cookie tables by category', 'flexyconsent'),
        'scriptFeature2' => esc_html__('Mobile-responsive design', 'flexyconsent'),
        'scriptFeature3' => esc_html__('Auto-updates when you modify cookies', 'flexyconsent'),
        'scriptFeature4' => esc_html__('Formatting suited to GDPR and CCPA disclosures', 'flexyconsent'),
        'scriptFeature5' => esc_html__('Ready to link from your privacy policy', 'flexyconsent'),
        'scriptActions' => esc_html__('Script Actions', 'flexyconsent'),
        'previewDeclaration' => esc_html__('Preview Declaration', 'flexyconsent'),
        'viewInformation' => esc_html__('View Information', 'flexyconsent'),
        'oneTimeSetup' => esc_html__('One-time setup, automatic updates.', 'flexyconsent'),
        'loading' => esc_html__('Loading...', 'flexyconsent'),
        'loadingScript' => esc_html__('Loading script...', 'flexyconsent'),
        'noDomainSelected' => esc_html__('No domain selected', 'flexyconsent'),
        'noProjectsAvailable' => esc_html__('No projects available', 'flexyconsent'),
        'projectNotFound' => esc_html__('Project not found for selected domain', 'flexyconsent'),
        'failedToLoadScript' => esc_html__('Failed to load script', 'flexyconsent'),
        'error' => esc_html__('Error', 'flexyconsent'),
        'scriptTagForWebsite' => esc_html__('Script Tag for Your Website', 'flexyconsent'),
        'copyScript' => esc_html__('Copy Script', 'flexyconsent'),
        'copyScriptTag' => esc_html__('Copy Script Tag', 'flexyconsent'),
        'simpleIntegration' => esc_html__('Simple Integration', 'flexyconsent'),
        'simpleIntegrationDesc' => esc_html__('Paste this script tag into your cookie policy page, exactly where the cookie tables should appear. The tables are rendered at that position. Your main consent script stays in the head as usual.', 'flexyconsent'),
        'htmlScriptTag' => esc_html__('HTML Script Tag', 'flexyconsent'),
        'howToAddToWebsite' => esc_html__('How to Add to Your Website', 'flexyconsent'),
        'option1AddToHead' => esc_html__('Option 1 - Add to HTML Head', 'flexyconsent'),
        'option2AddToPage' => esc_html__('Option 2 - Add to Specific Page', 'flexyconsent'),
        'scriptSecurityDesc' => esc_html__('This script is hosted securely and will automatically display your current cookie configuration. It updates automatically when you modify cookies in this manager.', 'flexyconsent'),
        'scriptCopied' => esc_html__('Script copied to clipboard!', 'flexyconsent'),
        'whyNeedThis' => esc_html__('Why Do You Need This?', 'flexyconsent'),
        'legalComplianceDesc' => esc_html__('Legal compliance regulations like GDPR, CCPA, and other privacy laws require websites to provide transparent information about all cookies they use. This script generates a professional cookie declaration tables that:', 'flexyconsent'),
        'listAllCookies' => esc_html__('Lists all cookies used on your website in organized tables', 'flexyconsent'),
        'showCookiePurposes' => esc_html__('Shows cookie purposes, retention periods, and providers', 'flexyconsent'),
        'helpComplyTransparency' => esc_html__('Helps you comply with transparency requirements', 'flexyconsent'),
        'linkFromPrivacyPolicy' => esc_html__('Can be linked from your privacy policy or cookie policy', 'flexyconsent'),
        'updatesAutomatically' => esc_html__('Updates automatically as you modify your cookie configuration', 'flexyconsent'),
        'howToAddDeclaration' => esc_html__('How to Add Cookie Declaration to Your Website', 'flexyconsent'),
        'step1CopyScript' => esc_html__('Step 1: Copy the Script Tag', 'flexyconsent'),
        'step1Desc' => esc_html__('Copy the script tag from the "Script Code" tab. This is a simple one-line HTML tag that you\'ll add to your website.', 'flexyconsent'),
        'step2AddToHTML' => esc_html__('Step 2: Add to Your Website\'s HTML', 'flexyconsent'),
        'step2Desc' => esc_html__('Paste the script tag into your Cookie Declaration HTML where you want the tables to appear:', 'flexyconsent'),
        'step3LinkFromPolicy' => esc_html__('Step 3: Link from Your Privacy Policy', 'flexyconsent'),
        'step3Desc' => esc_html__('Add a link to your cookie declaration page from your privacy policy, cookie policy, or website footer:', 'flexyconsent'),
        'step4AutoUpdates' => esc_html__('Step 4: Automatic Updates', 'flexyconsent'),
        'step4Desc' => esc_html__('The script automatically updates when you modify your cookie configuration in this manager. No need to manually update your website - it stays current automatically!', 'flexyconsent'),
        'legalComplianceBenefits' => esc_html__('What it covers', 'flexyconsent'),
        'gdprCompliance' => esc_html__('Information for GDPR Article 13 notices', 'flexyconsent'),
        'ccpaCompliance' => esc_html__('CCPA transparency requirements', 'flexyconsent'),
        'cookieLawCompliance' => esc_html__('Cookie law disclosure obligations', 'flexyconsent'),
        'features' => esc_html__('Features', 'flexyconsent'),
        'mobileResponsive' => esc_html__('Mobile responsive design', 'flexyconsent'),
        'professionalStyling' => esc_html__('Professional styling', 'flexyconsent'),
        'organizedByCategories' => esc_html__('Organized by categories', 'flexyconsent'),
        'privacyPolicyLinks' => esc_html__('Privacy policy links', 'flexyconsent'),
        'autoUpdatesWithChanges' => esc_html__('Auto-updates with changes', 'flexyconsent'),
        'scriptGeneratesTablesDesc' => esc_html__('This script generates tables based on your current cookie configuration.', 'flexyconsent'),
        'userFriendly' => esc_html__('User-Friendly', 'flexyconsent'),
        'userFriendlyDesc' => esc_html__('Your website visitors will see a clean, organized tables showing exactly what cookies your site uses and why - building trust and meeting legal requirements.', 'flexyconsent'),
        'noScriptToCopy' => esc_html__('No script to copy', 'flexyconsent'),
        'livePreviewTitle' => esc_html__('Live Preview - Exactly How It Will Look on Your Website', 'flexyconsent'),
        'livePreviewDesc' => esc_html__('This preview shows exactly how the cookie declaration will appear on your website when visitors access it. The tables below contain your current cookie configuration and will update automatically when you modify your cookies in this manager.', 'flexyconsent'),
        'closePreview' => esc_html__('Close Preview', 'flexyconsent'),
        'previewNote' => esc_html__('Preview Note', 'flexyconsent'),
        'readyToUse' => esc_html__('Ready to Use', 'flexyconsent'),
        'readyToUseDesc' => esc_html__('This is exactly what your website visitors will see when they visit your cookie declaration page. The script automatically organizes your cookies by category (Essential, Analytics, Marketing, etc.) and displays each cookie\'s category, purpose and duration.', 'flexyconsent'),
        'previewLimitations' => esc_html__('Preview Limitations', 'flexyconsent'),
        'previewCannotBeDisplayed' => esc_html__('The preview cannot be displayed due to browser security restrictions, but your script is ready and will work perfectly on your website.', 'flexyconsent'),
        'yourGeneratedScript' => esc_html__('Your Generated Script', 'flexyconsent'),
        'browserSecurityFeature' => esc_html__('This is a browser security feature and doesn\'t affect the actual functionality.', 'flexyconsent'),
    );
    

    // The global script runs on every admin screen, for every logged-in user,
    // so it only ever receives data that is safe for a Subscriber to read.
    // Anything account-specific belongs in the page-scoped payload below.
    $flexyconsentGlobalData = array(
        'nonce'            => $flexyconsentLocalizeData['nonce'],
        'redirectRoot'     => $flexyconsentLocalizeData['redirectRoot'],
        'redirectMainRoot' => $flexyconsentLocalizeData['redirectMainRoot'],
        'currentScreen'    => $flexyconsentLocalizeData['currentScreen'],
        'hasApiKey'        => $flexyconsentLocalizeData['hasApiKey'],
        'projectId'        => $flexyconsentLocalizeData['projectId'],
        'dashboard'        => $flexyconsentLocalizeData['dashboard'],
        'contactUs'        => $flexyconsentLocalizeData['contactUs'],
    );

    wp_enqueue_script( 'flexyconsent-script-global', plugins_url('/js/flexyconsent-global.js', __FILE__ ), array('jquery'), FLEXYCONSENT_VERSION, true);
    wp_localize_script( 'flexyconsent-script-global', 'flexyconsentData', $flexyconsentGlobalData);

    if(!in_array($hook,$pages,true)) {
        wp_enqueue_style( 'flexyconsent-style-global', plugins_url( '/css/flexyconsent-global.css', __FILE__ ), array(), FLEXYCONSENT_VERSION);
        return;
    }

    // From here on we are on a FlexyConsent admin page, which requires
    // manage_options to reach.
    wp_enqueue_script( 'jquery-validation',  plugins_url('js/jquery.validate.min.js', __FILE__ ), array('jquery'), '1.21.0', true);
    wp_enqueue_script( 'jquery-validation-additional-methods', plugins_url('js/additional-methods.min.js', __FILE__ ), array('jquery-validation'), '1.21.0', true);
    wp_enqueue_script( 'bootstrap-bundle', plugins_url('/plugins/bootstrap/js/bootstrap.bundle.min.js', __FILE__ ), array(), '5.3.3', true);
    wp_enqueue_style( 'bootstrap', plugins_url('/plugins/bootstrap/css/bootstrap.min.css', __FILE__ ), array(), '5.3.3');
    wp_enqueue_style( 'fontawesome', plugins_url('/plugins/fontawesome/css/all.min.css', __FILE__ ), array(), '6.7.2');
    wp_enqueue_script( 'flexyconsent-form-consents', plugins_url('/js/form-consents-admin.js', __FILE__), array(), FLEXYCONSENT_VERSION . '-forms-save-20261007', true);
    wp_enqueue_script( 'flexyconsent-form-consents-module', plugins_url('/js/form-consents-module.js', __FILE__), array('flexyconsent-form-consents', 'bootstrap-bundle'), FLEXYCONSENT_VERSION, true);
    wp_enqueue_style( 'flexyconsent-form-consents', plugins_url('/css/form-consents-admin.css', __FILE__), array(), FLEXYCONSENT_VERSION);
    // "Consent over time" — the panel's trend card as one file shared byte for byte with the other store apps
    wp_enqueue_script( 'flexyconsent-consent-trend', plugins_url('/js/fc-consent-trend.js', __FILE__), array(), FLEXYCONSENT_VERSION, true);
    // The banner wording check after a Save (owner decision 2026-12-04 #4.2): the panel's rule as one file shared byte
    // for byte with the other store apps (window.FcFirstLayerWording)
    wp_enqueue_script( 'flexyconsent-first-layer-wording', plugins_url('/js/fc-first-layer-wording.js', __FILE__), array(), FLEXYCONSENT_VERSION, true);
    wp_enqueue_script( 'flexyconsent-admin', plugins_url('/js/flexyconsent.js', __FILE__ ), array('jquery', 'jquery-validation', 'bootstrap-bundle', 'flexyconsent-first-layer-wording', 'flexyconsent-form-consents-module', 'flexyconsent-consent-trend'), FLEXYCONSENT_VERSION, true);
    wp_enqueue_style( 'flexyconsent-style', plugins_url( '/css/flexyconsent.css', __FILE__ ), array('bootstrap'), FLEXYCONSENT_VERSION);
    wp_localize_script( 'flexyconsent-admin', 'flexyconsentData', $flexyconsentLocalizeData);
    // The Documents page only; after flexyconsent-admin, whose flexyconsentData it reads.
    if ( sanitize_title($flexyconsent_menu_title) . '_page_flexyconsent-documentsPage' === $hook ) {
        wp_enqueue_script( 'flexyconsent-documents', plugins_url('/js/fc-documents.js', __FILE__), array('flexyconsent-admin'), FLEXYCONSENT_VERSION, true);
    }
}

// Helpers
function flexyconsent_get_top_section() {
    global $flexyconsent_plugin_dir_url;
    echo wp_kses('<div class="d-flex justify-content-center align-items-center"><img src="'.esc_url($flexyconsent_plugin_dir_url).'images/flexyconsent.png" height="64" alt="FlexyConsent"><h1 class="ms-3">FlexyConsent</h1></div>', 
    ['div' => ['class' => []], 'img'=>[ 'src' => [], 'height'=> [], 'alt' => [] ], 'h1' => []]);

    echo wp_kses('<div id="flexyconsent-result-top" class="alert d-none" role="alert"></div>',['div' => ['id'=> [], 'class'=> [] ]]);
}

function flexyconsent_get_bottom_section(){
    echo wp_kses('<div id="flexyconsent-result" class="alert" role="alert"></div>',['div' => ['id'=> [], 'class'=> [] ]]);
}

function flexyconsent_getPageName($pageNameMain) {
    return '_'.$pageNameMain;
}

function flexyconsent_getSectionName($pageNameMain) {
    return 'flexyconsent_'.$pageNameMain.'_section';
}

function flexyconsent_goPage($pageCmp) {
    // esc_url_raw + wp_safe_redirect are the redirect-context pairing; esc_url()
    // entity-encodes ampersands and would corrupt any multi-arg redirect target.
    wp_safe_redirect( esc_url_raw(admin_url( 'admin.php?page=flexyconsent-'.$pageCmp )) );
    exit();
}
function flexyconsent_generateGoPage($pageCmp) {
    return esc_url(admin_url( 'admin.php?page=flexyconsent-'.$pageCmp ));
}
function flexyconsent_generateGoMainPage($pageCmp) {
    return esc_url(admin_url( 'admin.php?page='.$pageCmp ));
}

/**
 * Read a single setting. Delegates to FC_Options so that credential keys are
 * decrypted and unknown keys return '' instead of raising a notice.
 *
 * @param string $key Option key.
 * @return string
 */
function flexyconsent_getOption($key) {
    return FC_Options::get($key);
}

function flexyconsent_reset_options() {
    FC_Options::reset();
}

/*
 * The REST routes now live in FC_Rest. The previous writer registered here
 * accepted any key with any value, which meant the front-end script URL could
 * be set to an arbitrary host.
 */

/**
 * Refresh the front-end script URL from the API.
 *
 * This used to run in the browser from flexyconsent-global.js, which required
 * shipping the API key to every admin page. It runs server-side now, at most
 * once a day, and only for an administrator.
 */
add_action( 'admin_init', 'flexyconsent_maybe_refresh_script_src' );
function flexyconsent_maybe_refresh_script_src() {
    if ( ! current_user_can( 'manage_options' ) || ! FC_Options::is_connected() ) {
        return;
    }

    $project_id = FC_Options::get( 'projectId' );

    if ( '' === $project_id ) {
        return;
    }

    $last = (int) FC_Options::get( 'updateTime' );
    $now  = (int) ( time() * 1000 );

    if ( $last && ( $now - $last ) < DAY_IN_SECONDS * 1000 ) {
        return;
    }

    // Back off after a failure. Without this, an unreachable API would mean a
    // blocking request on every single admin page load.
    if ( get_transient( 'flexyconsent_scriptcode_backoff' ) ) {
        return;
    }

    $response = FC_Api::post(
        'scriptcode',
        array(
            'projectId'     => $project_id,
            'projectTypeId' => 2,
        )
    );

    if ( is_wp_error( $response ) ) {
        set_transient( 'flexyconsent_scriptcode_backoff', 1, 15 * MINUTE_IN_SECONDS );
        return;
    }

    $updates = array( 'updateTime' => (string) $now );

    if ( isset( $response['statusCode'] ) && 0 === (int) $response['statusCode'] && ! empty( $response['pageCodeScriptUrl'] ) ) {
        $updates['scriptSrc'] = $response['pageCodeScriptUrl'];
        $updates['script']    = '';
    }

    FC_Options::update( $updates );
}

/**
 * Emit the CMP script on the front end.
 *
 * The stored URL is re-validated at output time as well as on write, so a
 * value that predates the host allowlist can never be printed.
 */
add_action ( 'wp_head', 'flexyconsent_inHeader', -1000);
// Optimisation plugins must not defer, delay, combine or async the loader (FC_Loader_Tag).
FC_Loader_Tag::init();
function flexyconsent_inHeader() {
    if ( 'true' !== FC_Options::get( 'enabled' ) ) {
        FC_Form_Consents::enqueue();
        return;
    }

    $script_src = FC_Settings::sanitize_script_src( FC_Options::get( 'scriptSrc' ) );

    if ( ! $script_src ) {
        FC_Form_Consents::enqueue();
        return;
    }

    wp_enqueue_script( 'flexyconsent-cmp', $script_src, array(), null, false ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
}


function flexyconsent_logout() {
    flexyconsent_reset_options();
    return flexyconsent_generateGoPage('startPage');
}
