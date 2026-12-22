=== FlexyConsent - Cookie Consent Management (GDPR, CCPA, IAB TCF) ===
Contributors: flexyconsent
Tags: consent, cookie, gdpr, privacy, consent management
Requires at least: 5.9
Tested up to: 7.2
Stable tag: 1.6.8
Requires PHP: 7.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

IAB-certified CMP: cookie consent banner in 58 languages, auto blocker, cookie scanner and consent logs. IAB TCF 2.4, GPP, Google Consent Mode v2.

== Description ==
FlexyConsent is a Consent Management Platform certified by IAB Europe, IAB Canada and Google (CMP ID 317) for WordPress. It adds a customizable consent banner to your site, can block trackers until visitors agree, records what every visitor chose, and gives you the reporting you need to show it — all configurable from the WordPress admin, with no coding.

The plugin supports <strong>IAB TCF v2.4</strong>, IAB TCF Canada, Google Consent Mode v2, the IAB Global Privacy Platform (GPP v1.1) and Global Privacy Control. You set the rules per region: the EU/EEA and the United Kingdom, Switzerland, the United States (the US National section and 16 state laws, with dedicated settings for all 16 states), Canada and Quebec (Law 25), Türkiye, Brazil, South Africa, Japan, Australia, South Korea, Thailand and India — and, if you choose, the rest of the world.

The consent banner speaks <strong>58 languages</strong>, including right-to-left languages: it follows each visitor's browser language and location, or shows the default language you choose. The admin interface is available in <strong>42 languages</strong>, including Turkish, German, French, Spanish, Italian, Portuguese, Dutch, Polish, Russian, Japanese, Korean and Simplified Chinese.


== Features ==
* <strong>GDPR, CCPA and IAB TCF v2.4 support</strong>: Helps you meet the General Data Protection Regulation (GDPR), the California Consumer Privacy Act (CCPA/CPRA) and the other US state privacy laws, with the IAB TCF and GPP consent signals your advertising partners read.
* <strong>Simple integration, easy to use</strong>: Show a consent notice to your visitors within minutes — the plugin injects the script for you, no manual code editing required.
* <strong>Auto blocker</strong>: When enabled, blocks scripts, iframes, pixels, cookies and browser storage until the visitor agrees. A blocked video or embed can show a placeholder with a one-click "Allow and show".
* <strong>No vendor limits</strong>: Manage both IAB and non-IAB vendors: every vendor on the IAB Global Vendor List (updated automatically), and Google's Ad Tech Providers through Google's Additional Consent string.
* <strong>Google Consent Mode v2</strong>: Enabled automatically as soon as you select a browser-storage region, so your analytics and ads tags respect visitor choices. The visitor's choice is also passed to Microsoft UET, Microsoft Clarity and the Meta Pixel.
* <strong>WP Consent API</strong>: With the WP Consent API plugin installed, FlexyConsent registers as your site's consent plugin and passes each visitor's choice to it, so plugins that read the WP Consent API (such as Google Site Kit) follow the same choice.
* <strong>US privacy signals</strong>: GPP with 17 US sections (US National + 16 states) and the IAB US Privacy string. In the United States a Global Privacy Control signal is honored as an opt-out of sale, sharing and targeted advertising, with an "Opt-Out Request Honored" status; visitors can opt back in.
* <strong>14 consent regions</strong>: Apply the right rules per region, including Quebec (Law 25), with United States Section Preferences for US National and all 16 states.
* <strong>Geo Preview</strong>: See exactly how the consent message will appear to a visitor from a specific region, country, state and language before you publish.
* <strong>Your banner, your words</strong>: 19 themes, 7 positions, your logo and icon, custom CSS, a categories-only popup or per-tracker lists, and a privacy button. Replace the banner heading and description — per language if you like — and A/B test two versions of the wording.
* <strong>Cookie Manager</strong>: Scan your site for cookies, classify them by storage type (HTTP cookie, local storage, session storage, tracking pixel) and import or export them as JSON. The descriptions FlexyConsent provides for known cookies are translated into all 58 banner languages, and the Cookie Declaration Script and the cookie policy text list your cookies on your own pages.
* <strong>Consent Logs</strong>: A sortable record of the consent choices made on your site — date, domain, decision, source and Global Privacy Control — exportable as CSV as proof of consent.
* <strong>Privacy requests</strong>: When a visitor asks for their consent record, or asks you to delete it, look it up by the key stored in their browser, download it as JSON or erase it.
* <strong>Form consents</strong>: Record consent receipts for your site's forms, such as contact, newsletter and registration forms — up to ten purposes per form, the wording shown saved with each receipt, and CSV export.
* <strong>Reporting</strong>: Visits, page views and consent rates, decisions by source, and consent by country and US state for the dates you pick, with CSV export.
* <strong>Accessible and fast</strong>: A keyboard- and screen-reader-friendly banner, contrast-checked themes and an optional display-preferences button for visitors. The consent configuration is served from our CDN edge servers, without layout shift.
* <strong>Desktop and mobile</strong>: The consent banner works in desktop and mobile browsers, on all kinds of websites — brands, shops and blogs.
* <strong>Privacy-conscious by design</strong>: Your API key is stored encrypted and never sent to the browser — all calls to the FlexyConsent API go through a server-side proxy.


= User Guide =

After activating the FlexyConsent plugin, it will appear in the WordPress Admin Menu. Click it and you will be taken to the start page. Just click the Continue button on this page. You don't need to enter any information: your FlexyConsent account is created and you are taken to Website Settings.

The Dashboard shows statistics about your websites for the dates you pick: visits, page views and consent decisions, consent by region and decisions by source, with CSV export.

From the Dashboard you can open Website Settings, User Settings, Cookie Manager and Subscription. Consent Logs is in the FlexyConsent menu.


<strong> Website Settings </strong>

This page holds the configuration of your websites, in six tabs: General, Consent & Privacy, Layout Properties, Geo Preview, Banner content and Form consents. A user can do the following:

   * Add websites to the “Websites” table to specify on which sites the plugin will work.

   * Enter a Cookie Policy URL and a Privacy Policy URL for each website.

   * Check the “Enable Consent Management” checkbox to decide whether the consent banner is shown on your web pages.

   * On the Consent & Privacy tab, select the regions where visitors are asked for consent (IAB TCF and browser storage) and set the United States Section Preferences. Select every region, including “Other Regions”, to ask all visitors.

   * Under “Privacy requests” on the General tab, look up a visitor's consent record by the key stored in their browser, download it as JSON or erase it.


<strong> User Settings </strong>

   * The button represents basic information about the user and invoice.

   * Users can enter and change their email address with another that is not used actively in the plugin.

   * Users can close their accounts.

   * Users can update their user information and invoice details by using the “Update user info” button.


<strong> Subscription </strong>

   * When the plugin is installed for a website, a free subscription (5,000 pageviews a month, with a “Powered by FlexyConsent” link) is assigned to it. 
   
   * Users can upgrade or downgrade their subscription with one of the subscription plans. 
   
   * For plan upgrades the process is immediate and if the user has an existing plan a discount is applied for the first payment.
   
   * For plan downgrades, the process completes at the end of the current period and the new plan becomes active for the following periods.


<strong> Cookie Manager </strong>

   * The Cookie Manager is a feature that scans your website for cookies and provides a list of cookies found on your site.

   * It allows you to manage cookies, view their details, and add new cookies as needed.

   * Adding cookies is done by clicking the "Add Cookie" button, which opens a modal where you can enter the cookie name, description, type, and other relevant information.

   * The Cookie Declaration Script and the cookie policy text show your cookie list on a page of your own site, such as your cookie policy.


<strong> Consent Logs </strong>

   * Consent Logs lists the consent decisions made on your websites — with the date, domain, client ID, decision, source and whether Global Privacy Control applied — and exports them as CSV.


== Installation ==

= Recommended Installation =

   1. In your WordPress dashboard, choose Plugins >Add New
   2. Search for "FlexyConsent" with the search bar in the top right corner.
   3. After finding our plugin in the results, click <strong>Install Now</strong>
	
= To manually add our plugin to your WordPress website =
	
   1. Download our plugin as a .zip file from this link: [FlexyConsent](https://downloads.wordpress.org/plugin/flexyconsent.zip).
   2. From your WordPress dashboard, choose Plugins > Add New
   3. Click Upload Plugin at the top of the page. 
   4. Click <strong>Choose File </strong>, locate the plugin .zip file, then click <strong>Install Now</strong>
   5. After the installation is complete, click <strong>Activate Plugin</strong>


== 3rd Party Services ==

   Our plugin uses flexyconsent.com services (https://flexyconsent.com/rest/) 
   
   * to display consent screen and store consent states of website visitors
   * use vendor databases from IAB Europe (the Global Vendor List) and Google (the Ad Tech Providers list)
   * to decode and encode TCF Consent strings  

== Service Terms and Privacy Policies ==

   * [Terms of Service](https://flexyconsent.com/terms-of-use)
   * [Privacy Policy](https://flexyconsent.com/privacy-policy)
      

== Bundled Libraries ==

The plugin ships these open-source libraries inside its own folders and loads no code, styles or data from a public CDN. Minified files are the unmodified upstream releases; their sources are linked below.

* [D3](https://github.com/d3/d3) 7.8.5, ISC licence (js/vendor/d3-7.8.5). Draws the Coverage Map.
* [TopoJSON](https://github.com/topojson/topojson) 3.0.2, BSD 3-Clause licence (js/vendor/topojson-3.0.2).
* [World Atlas](https://github.com/topojson/world-atlas) 2.0.2, ISC licence (js/vendor/world-atlas-2.0.2). Country shapes derived from [Natural Earth](https://www.naturalearthdata.com/), which is in the public domain.
* [Bootstrap](https://github.com/twbs/bootstrap) 5.3.3, MIT licence.
* [Font Awesome Free](https://github.com/FortAwesome/Font-Awesome) 6.7.2: icons CC BY 4.0, fonts SIL OFL 1.1, code MIT licence.
* [jQuery Validation](https://github.com/jquery-validation/jquery-validation) 1.21.0, MIT licence.
* [Date Range Picker](https://github.com/dangrossman/daterangepicker) 3.1, MIT licence.

== Frequently Asked Questions ==

= What is a CMP and what does it do? =
A CMP, Consent Management Platform, is a tool used by websites to manage permissions for collecting and processing data from visitors. It informs visitors about data usage and obtains necessary permissions. IAB-certified CMPs facilitate the collection and processing of personal data in line with Transparency and Consent Framework (TCF) standards.

= What is TCF and why is it important? =
The Transparency and Consent Framework is a standard used in the digital advertising industry to help comply with data protection laws in Europe. This framework provides internet users with more transparency and control over the digital advertising ecosystem. FlexyConsent implements IAB TCF 2.4.

= What are the advantages of using an IAB-certified CMP? =
An IAB-certified CMP manages data collection and processing in line with TCF standards. This helps protect user privacy rights and helps advertisers meet their legal requirements. Additionally, it provides the advantage of adhering to a trusted industry standard.

= Why should I, as a website owner, use an IAB-certified CMP? =
Using an IAB-certified CMP helps you comply with data protection laws in Europe and better manage your visitors' privacy preferences. It also provides a reliable solution for regulating your relationships with advertisers.

= I use Google AdSense or Ad Manager. Do I need Google's own consent message? =
No. With IAB TCF on for the EU / EEA, the UK and Switzerland, FlexyConsent (a Google-certified CMP) passes the visitor's choice to Google, so Google's own fallback consent message is not needed. In Google's “Privacy & messaging”, under “European regulations” > Settings, turn off “Allow Google to maximize message coverage”. Otherwise visitors can see two consent messages wherever Google's ad tag loads before FlexyConsent. The IAB TCF (Advertising) section of Website Settings says the same.

= Does FlexyConsent work with the WP Consent API and Google Site Kit? =
Yes. Install and activate the WP Consent API plugin (wordpress.org/plugins/wp-consent-api); nothing needs to be set in FlexyConsent. While consent management is on, FlexyConsent registers as your site's consent plugin and tells the WP Consent API what each visitor chose, on every page and whenever they change their mind: Essential as "functional" (always allowed), Analytics as "statistics" and "statistics-anonymous", Personalization as "preferences" and Marketing as "marketing". Where the visitor's region asks for consent first (for example the EU/EEA, the UK and Switzerland) the consent type is opt-in and nothing but "functional" is allowed until the visitor accepts; in the United States it is opt-out, and a Global Privacy Control signal or an opt-out of sale and sharing denies "marketing". With Google Site Kit's Consent Mode switched on, keep FlexyConsent's Google Consent Mode on as well: FlexyConsent's consent default is set before Site Kit's Google tag sends anything, and Site Kit then follows the same choice through the WP Consent API.

= Can I turn off your plugin at any time? =
Yes. There is no commitment that binds you to FlexyConsent. In Website Settings you can turn consent management on or off at any time, or simply deactivate the plugin.

= How can I follow up on stats? =
We provide you with a dashboard to follow up on your stats.

= How can I contact you? =
You can contact us via our website [FlexyConsent](https://flexyconsent.com/#contact) or by email at support@flexyconsent.com.


== Screenshots ==

1. Consent Layers
2. Dashboard
3. User Settings
4. Website Settings
5. Subscriptions


== Changelog ==

= 1.6.8 =
* WP Consent API support: with the WP Consent API plugin active and consent management on, FlexyConsent registers as the site's consent plugin (WordPress Site Health shows it) and passes every visitor's choice to the WP Consent API, at each page load and whenever the visitor changes it: Essential as "functional" (always allowed), Analytics as "statistics" and "statistics-anonymous", Personalization as "preferences", Marketing as "marketing". The consent type follows the visitor's region: opt-in where FlexyConsent asks before anything optional runs (the EU/EEA, the UK, Switzerland, Canada, Türkiye and every region where your site asks for cookie categories), opt-out in the United States and where your site asks nothing; a Global Privacy Control signal or an opt-out of sale and sharing in the US denies "marketing". Until the visitor's choice is known the WP Consent API answers "not allowed" for everything but "functional". Plugins that read the WP Consent API, such as Google Site Kit's Consent Mode, follow the visitor's choice. Nothing changes without the WP Consent API plugin.
* Website Settings: "Only show the banner on my listed websites", under the status, as on the FlexyConsent panel. When it is on, the banner works only on your accepted websites (with their www and subdomains); on any other site your code does nothing and that site is not added to your websites. Use it if your code appears on sites that are not yours, for example after someone copied your pages. Turning it on first asks you to confirm and names the websites that would lose the banner. Preview and staging copies of your site that are not on the list lose the banner too, so list every website you use before you turn it on. It is off unless you turn it on. Saving the page changes it only when you changed it there, so a page left open never switches back a change made elsewhere since.
* Website Settings: "Purpose restrictions" in the IAB TCF section, as on the FlexyConsent panel. For each IAB TCF purpose (2 to 11) you can require every vendor to ask for consent instead of relying on legitimate interest (purposes 2 and 7 to 11), or not allow the purpose on your website at all. FlexyConsent writes your choice into the TC string, and the consent popup no longer offers what you restricted. When you make a restriction stricter, visitors who already made a choice are asked again. The section is hidden while IAB TCF is off in every region.
* Website Settings: with "Apply US National settings to all states" on, a state that has no settings of its own now shows US National's saved choices, as the FlexyConsent server applies them to its visitors. Untick the switch and that state shows what its visitors got; a Save then keeps those choices for the state. A switch the server stored as the text "1" or "true" is now read as on.
* Translations: every bundled language was checked against the English. Wrong words and wrong meanings are corrected (for example "Disabled" read as a person's disability, "Save" as saving money, "Minutes" as meeting minutes and "Close" as "near" in some languages), and labels that had stayed in English are translated.
* Cookie Scanner: "Start New Scan" no longer says "Scan started successfully!" when the FlexyConsent server refuses the scan for the website (an unknown or missing website); it shows the server's reason as an error, and no scan was started.
* Website Settings: compliance warnings at the top of the Consent & Privacy tab, as on the FlexyConsent panel. One appears while IAB TCF (Europe's framework) runs in the European Union or Switzerland but the tracker categories (cookie consent) are off there: your site's own trackers that are not IAB TCF vendors (analytics, pixels, embeds) are then not held and run before the visitor decides. Another appears while "Display privacy button" is off, the United States regulations are on and IAB TCF does not run for the US: US visitors can then open their opt-out choices only from a link on your page, so make sure your site has one (for example a "Your Privacy Choices" link with the class btn-fc-adjust-pref); this one also shows under "Display privacy button" on the General tab. Each has a "Show" link to the setting. They follow every change on the page and need no saving; nothing is blocked. Not shown while "Enable Consent Management" is off. Translated in all 42 bundled languages.
* Cookie Manager: new card "Cookies ready to delete", under "Compare scan results": the cookies on your list that FlexyConsent's scans of your website no longer find, each with its storage type, category, provider and the date it was last seen. FlexyConsent deletes them by itself after 90 days (the card says how long); tick some (or all) and "Delete selected" removes them now, after asking, and says how many were deleted, then the cookie list is read again. A cookie a later scan finds again is listed again. "Removed cookies" (closed until you open it) lists those that left your list in the last year, with the dates. The card is hidden while there is nothing to show; it is read when you choose a website and after you save, delete or import cookies, not on "Refresh". As on the FlexyConsent panel. Translated in all 42 bundled languages.
* User Settings and Update Email: an email address that already belongs to another FlexyConsent account is refused with a clear, translated message: to use that account for this website, sign in to the FlexyConsent panel with it and add the website there, or enter a different address (before, the English server message "You cannot update your email with this one" was shown). The "Update Email Validate Key" page is gone: the FlexyConsent server no longer mails a key for an email change, so nothing led there. Translated in all 42 bundled languages.

= 1.6.7 =
* Cookie Manager: delete several cookies at once. Every row of the cookie list has a tick box, and the box in the table's header ticks every row the list shows (after your search and type filter). While rows are ticked, a bar above the table shows how many and a "Delete selected" button; it asks first, then removes the ticked rows in one save and reloads the list. Rows a search or the filter hides are not deleted, even if you ticked them before. If the delete fails, nothing is changed and your ticks stay. Choosing another website clears the ticks. Translated in all 42 bundled languages.
* Website Settings: under the websites table, a note for each policy link says which laws ask for it. The cookie policy page is recommended: in the EU/EEA and the UK the cookie rules (ePrivacy Directive Art. 5(3), PECR) require clear and comprehensive information about the cookies you use, and the Cookie Declaration Script from Cookie Manager on that page lists them. The privacy policy page is required in the EU/EEA and the UK (GDPR Art. 13), Switzerland (FADP Art. 19), California (CCPA, CalOPPA), Quebec (Law 25), Brazil (LGPD Art. 9) and Türkiye (KVKK Art. 10). A warning shows while a website has no privacy policy URL (the banner's privacy policy link then opens your home page) and goes away as soon as you type one; saving is not blocked. As on the FlexyConsent panel. Translated in all 42 bundled languages.
* Website Settings: the tooltip of "Show "Reject all" on the first layer" now says where the option has no effect: in regions whose law requires it (such as the EU/EEA, UK, Switzerland, Turkey, Canada and Brazil), "Reject all" is always shown and this setting is ignored. This is how the consent popup has behaved since 13 November 2026; if you unticked the option and still see the button, that is why. As on the FlexyConsent panel. Translated in all 42 bundled languages.
* Dashboard: the ad-partner card's Consent Mode warning no longer names Google and Microsoft whichever companies were found (they follow it in brackets, so a site with only Google read "Google and Microsoft tags ... (Google)"); it now says "These tags on your site support Consent Mode, but Consent Mode v2 is off, so they are blocked until a visitor accepts.", in all 42 catalogues. Turkish "engelli kalırlar" is "engellenir" there and in the "no consent signal" note.
* Website Settings: "Consent popup design" offers "Classic" and "New" (no longer "Classic (current)" and "New (beta)"). The new design now reaches every visitor who gets your consent popup, whether it shows cookie categories, a US privacy section, the IAB TCF (Europe's framework) or IAB TCF Canada, and the visitor gets the classic popup if it cannot load in time; the help line under the option says so. Every new FlexyConsent project starts on the new design. The page shows the design the FlexyConsent server has stored and a save sends it back only once the settings have loaded (or you pick one), so a save can no longer put a project on the classic design that never chose it. As on the FlexyConsent panel. Translated in all 42 bundled languages.
* Website Settings: the settings follow the popup design you pick, before you save. With "Consent popup design" on "New", "Buttons on the Preferences screen" is greyed out with a note that the new design does not use it (it is still saved and still applies to visitors who get the classic popup); the Layout tab opens with a note on the new design, "Banner position" says that the new design shows the popup at the bottom centre for any bottom position and in the centre for every other one, and, while "Enable customization" is on, a warning under Custom CSS names the classic popup selectors (up to four) that the new design's different markup does not use. Back on "Classic" the page is as before. Nothing is saved by these notes. As on the FlexyConsent panel; translated in all 42 bundled languages.
* Website Settings: new option "Hide the close (×) button until the visitor makes a choice" on the General tab, in "Consent banner buttons", right after "Show "Reject all" on the first layer". It is off by default, which is how the consent popup has always worked. Switch it on and visitors who have not made a choice yet cannot close the consent popup with its close (×) button or the Escape key: they accept, reject or save their choices, because closing the popup without a choice leaves the visitor without consent. Visitors who already chose can still close it when they open it again, and a close button that only goes back a screen keeps working. Both the classic and the new popup design follow it. Needs the FlexyConsent service update that adds the setting; until then the box stays off. Translated in all 42 bundled languages.
* Website Settings: under "Display privacy button", a note while the option is off and IAB TCF (Europe's framework) runs in any region: visitors to whom IAB TCF applies always see the privacy button, so they can change their choice at any time, and the option is ignored for them. After a Save, your own banner wording is checked (the default heading and description, each language's wording, and version B of an A/B test while it runs): when it mentions the privacy button while "Display privacy button" is off, or rejecting while "Show "Reject all" on the first layer" is off, a warning names the words found and says who will not see that button (visitors to whom IAB TCF does not apply; visitors in the United States and in other countries whose law does not require "Reject all"). It stays until you close it or save again, its "Show" takes you to the option, and the page stays open instead of going to the dashboard. Nothing is blocked: the settings are saved either way. The wording is checked in every banner language, with the publisher panel's rule. No FlexyConsent service update is needed. Translated in all 42 bundled languages.
* Website Settings: the tooltip of "Hide the close (×) button until the visitor makes a choice" ends with "Make sure nothing on your site covers the popup's Accept, Reject or Save buttons: while the × is hidden they are the visitor's only way out." Translated in all 42 bundled languages.
* Cookie Manager can compare two saved scans of the same page, with newly observed records, changed fields and records not observed in the later scan. Scan details include storage, domain, path, sources, category, provider and retention; history loads in pages of 20. Partial, incompatible and unavailable scans are explained rather than reconstructed from the current inventory. Includes English and Turkish labels.
* Cookie Manager now compares saved, generated and verified published inventories, with total, source, category and storage-type counts and generation/verification timestamps. It distinguishes publication pending from unverified status, refreshes after saves, and ignores stale domain responses. Counts describe declared records, rather than cookies set in a visitor browser. Includes English and Turkish labels.
* Cookie Manager: the "Inventory and publication" card and the scan comparison are translated in the 41 bundled languages besides Turkish, machine-translated (21 short labels from the FlexyConsent Shopify app, the other 32 texts written for this plugin).
* Website Settings: new option "Collect visitor statistics" on the General tab, in "Additional Settings", above "Privacy requests". It is on by default. Switch it off and FlexyConsent records no page views, consent popup views or visitors for your website and stores no ID in a visitor's browser until they make a choice; each choice is still recorded as proof of consent, so the Accept and Reject counts and the consent logs keep working. A/B tests of your banner wording are paused while it is off (every visitor sees your default wording), and the Banner content tab says so. While it is off the dashboard says so above the charts, with a "Switch statistics back on" button that switches it on again for this website without touching any other setting. Needs the FlexyConsent service update that adds the setting; until then the option is not shown. Translated in all 42 bundled languages.

= 1.6.6 =
* Website Settings: new option "Consent popup design" on the General tab, under "Buttons on the Preferences screen": "Classic (current)", the default, or "New (beta)". The new design is built off-screen and shown in one step; in this beta it is shown to visitors who see cookie categories, a US privacy section or IAB TCF Canada, and visitors who get the IAB TCF (Europe's framework) keep the classic popup unless FlexyConsent switches the new design on for your website. On a website that shows ads the option is not offered: the row is hidden and a save leaves the design as it is. The preview shows the design you pick before you save; you can switch back at any time. Translated in all 42 bundled languages.
* Consent & Privacy: Google & Microsoft Consent Mode says where it has no visitor choice to send. While Consent Mode is on and, in a region, neither the tracker categories nor IAB TCF ask the visitor, a note under its switch names those regions and explains that Google's and Microsoft's tags keep their page-load default there (everything denied, except ad storage where relaxed mode applies); its link "Turn tracker categories on for these regions" switches them on (save to keep it). A warning at the top right of the page says the same when you switch Consent Mode on, when a region joins those while it is on, and once when the page opens with such a region; its "Show" button opens the Consent & Privacy tab at the note, and it closes after 8 seconds or with its ×. Neither the note nor the warning appears while your plan does not include Consent Mode (its switch is greyed out then). Translated in all 42 bundled languages.
* Consent & Privacy: new card "Vendors used on this website" in the IAB TCF section, under the regions: choose which IAB TCF vendors and which of Google's ad technology providers your visitors are told about and can consent to. "All IAB vendors and Google ad technology providers (default)" changes nothing; with "Only the vendors I choose" two lists open (IAB vendors, Google ad technology providers) with a search by name or ID, "Show selected only", "Select all shown", "Clear all" and a count. Vendors you leave out are not listed or counted in the consent popup and never receive consent or legitimate interest. Adding a vendor asks visitors who already decided again; removing one takes it out of their choice on their next page view without asking. A warning shows while Google (IAB vendor 755) is not selected, Save asks for at least one IAB vendor, and a vendor that has left a list is shown as "No longer on the list" and kept until you untick it. If the lists cannot be loaded, your saved selection is kept as it is. While the FlexyConsent server does not offer the setting yet, the card reads "All" and its choices are greyed. The card is hidden while IAB TCF is off in every region. Available on every plan. Translated in all 42 bundled languages.
* Cookie Manager: the "Cookie Declaration Script" card says to paste the script on your cookie policy page, exactly where the cookie tables should appear, not into the page's head: the script draws its tables right after its own tag, so in the head they appeared at the top of the page. The main FlexyConsent script stays in the head. Translated in all 42 bundled languages.

= 1.6.5 =
* Consent & Privacy: a note in the IAB TCF (Advertising) section for websites that show Google AdSense or Ad Manager ads: in Google's “Privacy & messaging”, under “European regulations” > Settings, turn off “Allow Google to maximize message coverage”. Since October 2026 Google shows its own fallback consent message in the EU / EEA, the UK and Switzerland when it finds no IAB TCF consent tool as its ad tag loads; with IAB TCF on there, FlexyConsent already passes the visitor's choice to Google, and the fallback only adds a second consent message wherever Google's ad tag loads before FlexyConsent. The FAQ says the same. Translated in all 42 bundled languages; Google's menu and setting names stay in English, as Google's screens show them.
* Plans and plugin description: the consent banner is shown in 58 languages, Luxembourgish included; the plan cards, the plugin description and the readme said 57. Translated in all 42 bundled languages.
* Website Settings: Google & Microsoft Consent Mode is its own section, first on the Consent & Privacy tab, with its own switch "Send Consent Mode signals to Google and Microsoft". Before, Consent Mode was switched on whenever any browser-storage region was selected; now the switch decides, whatever the regions say. Under it a status line says where Google and Microsoft get the visitor's answer, and a warning box lists anything inconsistent when the page opens and on every change (consent management off, no tracker category in any region, a region where the law requires consent but nothing asks the visitor, an invalid "Wait for update"), each with a "Show" link to the field. The Consent Mode options moved into the section; they are greyed out while the switch is off. Switching Consent Mode on also switches on the tracker categories for the European Union, Quebec and Türkiye where neither they nor IAB TCF ask the visitor (save to keep it); switching it off again puts them back. Saving with Consent Mode on and no tracker category in any region asks first. A "Wait for update" of 0 is now saved as 0. "Browser storage consents" is now called "Tracker categories (cookie consent)". Translated in all 42 bundled languages.
* Website Settings: separate preferences for every supported US state (US National plus all 16 states). Existing values and unknown fields survive saves; untouched missing state settings keep the banner's defaults.
* Website Settings: new option "Buttons on the Preferences screen" on the General tab, under "List trackers one by one in the consent popup": where the Allow all / Reject all / Save buttons of the consent popup's Preferences screen sit. "Automatic (recommended)", the default, keeps them at the bottom and moves them right under the category list only when the bottom of the screen is hidden (a short phone, the phone's own navigation bar); "At the bottom" never moves them; "Right under the category list" always puts them there. Translated in all 42 bundled languages.
* Website Settings: "Hide embeds again when a visitor withdraws consent" (an on/off switch on the General tab) is now "Re-hide embeds and trackers when a visitor withdraws consent", a choice of three: "Automatic (EU / UK / Switzerland) — recommended", the default, "Everywhere" or "Never". When a visitor withdraws consent, the embeds they had allowed are hidden again and the cookies and browser storage your website declared for the trackers they now refuse are deleted; Automatic does this for visitors in the EU / EEA, the UK and Switzerland. The old switch could say only on (now "Everywhere") or off, and off meant Automatic: a website that had it on shows "Everywhere", one that had it off shows "Automatic", nothing changes for its visitors, and "Never" can now be chosen. Translated in all 42 bundled languages.
* Consent & Privacy: new switch "This website has signed the IAB Multi-State Privacy Agreement (MSPA)" in the United States Section Preferences, under "Enable United States regulations (GPP)". Off, the default, the US privacy signals tell your ad partners that a transaction is not covered by the MSPA; turn it on only if your company has signed the IAB MSPA, and they say each transaction is covered (Opt-Out Option Mode). Translated in all 42 bundled languages.
* Consent banner script: optimisation and caching plugins leave it alone. The FlexyConsent script has to run first in the page, before ad and tracking tags, so it can hold back trackers and answer the IAB consent APIs. Plugins that defer, delay, combine or minify every script could make it run late. Its tag now carries the documented "do not optimise" markers of Cloudflare Rocket Loader, WP Rocket, LiteSpeed Cache, Autoptimize, WP Fastest Cache, Jetpack Boost and WP Meteor, it is added to the script exclusion lists of WP Rocket, LiteSpeed Cache, Autoptimize and SiteGround Optimizer, and an async or defer setting another plugin puts on it is removed. Your other scripts are not affected.
* Cookie Scanner: the scanner has its own page in the FlexyConsent menu, right under Cookie Manager. It shows the website selector, Start New Scan (with the page address to scan) and the scan history with a Refresh button; a scan you start appears in the history at once. Cookie Manager keeps the tracker list and the Cookie Declaration Script, with a "Cookie Scanner" button that opens the scanner for the website chosen there.
* Cookie Manager: a card at the top of the page says what it is for: the cookies and similar technologies found on your website with each one's category, provider, purpose and retention period; the privacy laws that require telling visitors about them (GDPR and the ePrivacy rules, Brazil's LGPD, Türkiye's KVKK, US state privacy laws); where FlexyConsent uses the list (the tracker list in the consent popup, the auto-blocker, the cookie declaration); and what to check (every tracker in the right category, Essential only for what the website needs to work). Translated in all 42 bundled languages.
* Cookie Manager: a "Language of the cookie list" card chooses the language of the cookie list your Cookie Declaration Script shows on your cookie policy page: the visitor's language (from your page and their browser) or always one language you pick, and a switch lets visitors change the language on the list themselves. It applies to the cookie list of every website in your account; the list updates within a few minutes of saving. Translated in all 42 bundled languages.
* Website Settings: clicking anywhere on a region card (not only on its switch) now keeps the change. For Quebec and for the countries that follow "Other countries" (Türkiye, Brazil, South Africa, Japan, Australia, South Korea, Thailand, India) such a click was undone when you saved.
* Website Settings: a website the FlexyConsent server refuses (for example one that is already registered) is now reported on the page instead of being silently skipped.
* Cookie Manager: a description you type for a language other than English is saved in that language. Before, every description was saved as the English one.
* Website Settings: "Apply US National settings to all states" is now a switch that stays on, as on the FlexyConsent panel. While it is on, every state uses the US National choices (its own choices are shown greyed out) and saving US National updates all states. The US state sections the plugin has no controls for (Texas, Oregon, Montana and the other states) are now kept when you save; before, a save dropped them.
* Dashboard: a new "Ad partners on your site" card lists the ad and measurement services found on your website, says whether each can receive your visitors' consent choices (IAB TCF, Consent Mode, Google additional consent), and warns when your settings block them after a visitor rejects (IAB TCF off in a region where the banner shows, Consent Mode v2 off), with a link to the settings. Translated in all 42 bundled languages.
* Dashboard: a "Consent over time" card shows the accept rate per day and the decisions per day (accepted, partially accepted, rejected) for the date range you pick, with a table view, as on the FlexyConsent panel.
* Dashboard: Export data downloads the server's one-row-per-visitor-day CSV, as the publisher panel does — Source and GPC columns included. The file covers the date range on screen for this website and keeps the name FlexyConsent gives it. Before, the button (then "Export CSV") wrote a summary of the dashboard cards. Translated in all 42 bundled languages.
* Documents: a new page in the FlexyConsent menu, right under Cookie Scanner, makes a Privacy Policy, Terms of Use, Data Processing Agreement or Cookie Policy for your website, as the FlexyConsent panel's Document Generator does. Choose the website, the document and its language (your admin language first), fill in your company details (they are saved for the website and used in every document; the fields the chosen document needs are marked) and generate it: the document is shown in a preview, "Download HTML" saves it as a file and "Print / Save as PDF" opens your browser's print dialog, where "Save as PDF" gives a PDF. The FlexyConsent server fills the document, including the cookie policy's list of the trackers found on your website. When there is no template in the language you chose, the page says the document is in English. The Cookie policy text card on Cookie Manager links to it. Translated in all 42 bundled languages.

= 1.6.4 =
* Consent Logs: the privacy requests tool (look up, download or erase what is stored for one visitor) is also on the Consent Logs screen, above the table. Each row whose client ID is a visitor key has a Look up button that fills the tool with that key and looks it up; after an erase the log reloads. The tool stays on the Website Settings page as well.
* Cookie Manager: a row you add or edit uses the same field names as a row the scanner found (category, product name, scripts), and a save sends each field once. Before, a changed category could come back as it was after Save, because the save also sent the category it had loaded. The "Display Name" box is the product name: left empty, the list shows the cookie name and nothing is stored in its place. The Script URL box takes several URL patterns, one per line. Exported files use the new field names; files exported before can still be imported.
* Plugin description and readme: FlexyConsent is described as a consent management platform certified by IAB Europe, IAB Canada and Google (it said "IAB-registered").
* Website Settings: new option "Show the privacy button only near the bottom of the page" on the General tab, under "Display privacy button". It is off by default, which is how the privacy button has always worked. Switch it on and the privacy button stays hidden while visitors read and appears as they scroll to the bottom of the page; on a page that does not scroll, it is shown as usual. Translated in all 42 bundled languages.
* Consent & Privacy: new section "Relaxed mode: ads before consent" with one switch, on by default and marked "recommended". On: ad code loads before the visitor answers the banner; Google's ads stay non-personalised until the visitor accepts, and the other ad networks on the IAB list load with their cookies whatever the visitor decides. Off (strict): no ad code loads until the visitor accepts. Analytics, advertisers' pixels and embedded content wait for consent either way. It applies to Türkiye, Brazil, India, Japan, South Africa, South Korea, Australia, Thailand and every other country without a consent framework; where IAB TCF is on for a country, the visitor's TCF choices decide there. The EU/EEA/UK, Switzerland, the United States and Canada are left to their consent frameworks. Translated in all 42 bundled languages.
* Consent & Privacy: Switzerland is part of the EU / EEA / UK group for IAB TCF, since it follows the GDPR and Google requires IAB TCF there as in the EEA and the UK. The IAB TCF section has no separate Switzerland switch any more; the EU card reads "European Union / European Economic Area / United Kingdom / Switzerland", and Switzerland gets IAB TCF exactly when the EU / EEA / UK does. Browser storage keeps its own Switzerland switch. Translated in all 42 bundled languages.
* Consent & Privacy: the IAB TCF cards of Türkiye, Brazil, South Africa, Japan, Australia, South Korea, Thailand and India follow "Other countries" until you change them, as FlexyConsent now treats them: a card you never set shows "Same as other countries until you change it", moves with the "Other countries" card, and is saved as following it. Before, such a card showed as on and a save fixed it at that value. A click on the card sets it apart, as before. Browser storage is unchanged. Translated in all 42 bundled languages.

= 1.6.3 =
* Plans: the Free plan card no longer crosses out the Cookie Scanner, Auto Blocker, Google Consent Mode V2 and API support, and no longer says "Single Language" — every plan has the same features and the same 57 banner languages. The card now lists them and the "Powered by FlexyConsent" link the Free plan shows on the banner.
* Consent & Privacy: the IAB TCF region cards no longer say "legally required" — no law requires the TCF itself. EU/EEA/UK and Switzerland now say "required for Google ads": Google requires a certified consent tool with TCF to serve its ads there.
* Wording: the "Allow page interaction" tooltip no longer claims an IAB rule that does not exist; the Cookie Declaration Script says what it shows (each cookie's category, purpose and duration) and what it covers ("Information for GDPR Article 13 notices", "Formatting suited to GDPR and CCPA disclosures") instead of promising compliance.
* Readme: the free subscription is described as it is (5,000 pageviews a month, with a "Powered by FlexyConsent" link); the old text about ad impressions did not apply.
* Translations: every changed text is updated in all 42 bundled languages.

= 1.6.2 =
* Plugin name: the plugin is called FlexyConsent (one word) in the Plugins list, the admin menu and the start page, and the plugin description says what it does: an IAB-registered consent management platform with a cookie consent banner in 57 languages, IAB TCF 2.4, GPP and Google Consent Mode v2.
* Developers: the admin screen IDs follow the new menu name, so `flexy-consent_page_flexyconsent-*` is now `flexyconsent_page_flexyconsent-*` (the admin body class changes the same way). Custom code or CSS that targeted the old IDs needs the new prefix. The start page (`toplevel_page_flexyconsent-startPage`) and the page URLs are unchanged.
* Fixed two PHP deprecation notices ("Passing null to parameter …") that the plugin wrote to the debug log on PHP 8.1 and later when WordPress set an admin screen during an AJAX request, for example while loading the Dashboard widgets.
* Plans: the plan descriptions now say TCF 2.4, the IAB TCF version the consent banner implements; they said TCF 2.2 (TCF 2.3 in Latvian).
* Start page: the welcome text no longer offers a "view pricing" option the page does not have, and no longer calls FlexyConsent "the most affordable CMP" or promises that continuing makes you compliant. It says what Continue does: set up your consent banner, then pick a plan on the Subscription page.
* Website Settings: the "Enable US regulations (GPP)" description names the US National section and the 16 US state laws the banner implements, not only five laws.
* Geo Preview: the European group is labelled "Europe / EEA, UK & Switzerland" with "GDPR / UK GDPR / FADP"; it already included the United Kingdom.
* Cookie Manager: the scanner texts no longer claim to find all cookies, and the Cookie Declaration Script's benefits no longer list "ISO 27001 documentation standards", which the script has nothing to do with.
* Readme: the description and feature list are updated — IAB TCF 2.4, GPP v1.1 with the US National section and 16 US state laws, Quebec, 14 consent regions, 57 banner languages, 42 admin languages — and the user guide and FAQ match the current screens.
* Translations: every changed text is updated in all 42 bundled languages, and the translation template (flexyconsent.pot) is regenerated from the current source.

= 1.6.1 =
* Dashboard: the statistics rows and the CSV export now show the date range you picked; they used to show all-time totals under the selected dates. A slow answer for an older range no longer overwrites a newer one.
* Regions: Quebec (Law 25) is its own region inside Canada. It follows your Canada settings until you change it, and the banner speaks French first to Quebec visitors whose browser lists French.
* Plans: the plan descriptions now say 57 languages and TCF 2.2.
* Translations: "Cookie Declaration Script" is translated in Finnish, Norwegian Bokmål and Swedish.
* Form consent changes now require an explicit Save, including enabling collection and deleting a form. Cancel restores the saved configuration, switching tabs keeps pending edits, and leaving the page warns about unsaved changes.
- Form selector hints are cached per project from successful form configuration reads/saves and install a selective guard before the SDK loads. After changing forms centrally, reload the settings page and open the Form consents tab to refresh installation hints.
* Form consents: a separate tab configures forms by CSS selector with up to ten independent purposes. Optional choices start unchecked. Dedicated API saves protect concurrent changes; receipts include text and version, form filters, pagination and formula-safe CSV export with UTC timestamps. Records describe submission attempts, not delivery or marketing subscription. No form field values are collected.
* Language-specific banner wording: write a separate heading and description for each supported language. Empty fields fall back to the base language, then the default wording, then the built-in translation. Custom text is not translated automatically. Switching languages keeps drafts; clearing one language leaves the defaults and other languages intact.
* New Banner content tab groups default wording, banner experiments and language-specific wording. The original default-wording warning is retained, with a clarification that language-specific entries take priority and a separate localized-content warning.
* Translations: the new editor labels and fallback explanations are translated in all 42 bundled languages.
* Website Settings: new option "List trackers one by one in the consent popup" on the General tab, after "Hide empty cookie categories". It is on by default, which is how the popup has always worked. Switch it off and the popup shows the cookie categories only: visitors accept or refuse a whole category, and the trackers are not listed one by one. The details of each cookie can then be shown on a page of your own site with the Cookie Declaration Script from the Cookie Manager. Translated in all 42 bundled languages.

= 1.6.0 =
* Consent Logs: new Domain and Source columns, showing where each decision came from: the banner, the preferences screen, a blocked video or embed, your site's own link or button, or an automatic Global Privacy Control signal. Consent states are translated and colour-coded correctly.
* Consent Logs: a "Load more" button fetches older decisions 40 at a time. A failed refresh or load no longer empties the table or hides the button; you see an error message instead. The CSV export has translated headings and is protected against spreadsheet formula injection.
* Dashboard: new "Decisions by source" card (decisions, accepts, rejects, partial accepts and accept rate per source), also included in the dashboard CSV export.
* Dashboard: new "Consent by region" table with the consent outcomes per country and US state for the selected dates, with country names in your admin language. Countries with only a few visitors are grouped as "Other", so no single visitor can be identified.
* Dashboard: the date-range presets and the Apply, Cancel and Custom Range buttons are translated, and the CSV export names each group instead of printing internal keys.
* New Privacy requests tool: when a visitor asks what you hold about them, or asks you to delete it, look up their record by the key stored in their browser, download it as JSON, or erase it. Your daily reports keep their numbers.
* New Cookie policy text: a cookie section built from what the scanner actually found on your site, listing each cookie with its provider, purpose and retention, ready to copy into your cookie policy page.
* New banner wording editor: replace the banner heading and description with your own words, or leave them empty to keep our wording, translated into every language.
* New banner experiments: show a version B of the banner heading or description to a share of your visitors, and read the results (completion rate per version, and whether one is ahead) in the plugin.
* Website Settings: the Consent & Privacy tab is redesigned, with collapsible sections, region cards, a tab per US state, a Configure dialog that turns whole feature groups on or off, and a world Coverage Map shading every region you cover. The map's libraries ship with the plugin; nothing is loaded from a third-party CDN.
* Website Settings: new options for a monthly scan report e-mail (off by default), a placeholder with a one-click allow where a blocked video or embed would be (on by default), a visitor display-preferences button for text size, contrast, motion and font (off by default), and hiding embeds again when a visitor withdraws consent mid-visit (off by default).
* Website Settings: the page now says that saved changes appear on your site within a few minutes.
* Fixed connecting a brand-new install, which failed with "Unknown error: Can not encode NULL or empty byte array."
* Fixed the messages explaining why an account cannot be closed, which showed raw [endDate], [projectNames] and [serviceNames] placeholders in every language. The values sent by the server are now filled in, escaped, next to the link to the page where you can change them.
* Translations: every string is translated in all 42 bundled languages, including everything new in this release.
* The readme lists the open-source libraries the plugin bundles, with their licences.

= 1.5.1 =
* Subscriptions: fixed an error that left the page blank when the subscription list failed to load, and a crash when an over-limit subscription had no assigned website.
* Cookie Manager: the scanner status, cookie details and edit dialogs now show a proper error message instead of appearing to hang when a request fails.
* Cookie Manager: cookie names, descriptions and other fields are now HTML-escaped everywhere they are displayed, so a cookie discovered by the scanner cannot inject markup into the admin screen.
* Cookie Manager: fixed the "Start Scan" and "View Status" buttons reverting their loading state before the request finished.
* Fixed an empty accessibility label on the Cookie Manager domain and language selectors.
* Housekeeping: removed dead code, corrected an admin redirect helper, and hardened the payment page against direct access.

= 1.5.0 =
* IAB TCF support updated to <strong>v2.3</strong>.
* Fixed 26 of the 42 bundled translations, which never loaded because their files used locale codes WordPress does not recognise (for example ja_JA instead of ja, ko_KO instead of ko_KR, zh_ZH instead of zh_CN, pt_br instead of pt_BR). Turkish, German, French, Spanish, Italian and ten other locales were unaffected.
* Completed every bundled translation. The 184 strings added by the Cookie Manager, Consent Logs, Geo Preview and tabbed settings screens were previously shown in English in all languages; all 41 languages WordPress can load are now fully translated.
* Rebuilt the translation template (flexyconsent.pot) from the current source, so external translators see the real string set. It had last been generated before the 1.2.0 interface changes.
* The download no longer contains the 42 .po translation sources, which WordPress never reads — about 2.7 MB smaller. The compiled .mo files and flexyconsent.pot still ship.
* Bundled translations now act as a per-string fallback behind translations from translate.wordpress.org, instead of being ignored entirely as soon as one exists there. Previously the first community-translated string would have switched the whole bundled catalogue off, reverting every other string to English.
* Lowered the WordPress requirement to 5.9, so sites that were held back from the 1.2.0 security fixes by a stricter requirement can now update. The oldest WordPress API the plugin actually calls dates from 4.7.
* Updated the plugin description and tested-up-to version.

= 1.4.0 =
* Reorganised the Website Settings page into tabs — General, Consent & Privacy, Layout Properties and Geo Preview — matching the FlexyConsent web panel. All settings still save together with one Save button.

= 1.3.2 =
* Fixed checkboxes on the settings pages appearing blank when ticked (a white checkmark on a white background, caused by a conflict with WordPress admin styles). Checked boxes now show a clear blue box with a checkmark.

= 1.3.1 =
* Fixed the plugin disconnecting itself (account information lost, returning to the Welcome screen) after visiting an admin page. The account identifier was being wiped because it was validated as an e-mail address, which it is not for WordPress accounts.
* Fixed a related issue where the stored API key could be dropped when the settings were re-saved.
* Fixed sign-up being blocked on a brand-new install: the connection request was refused because the site was not yet connected.

= 1.3.0 =
* Added Geo Preview to Website Settings: see how the consent message appears to a visitor from a specific region, country, US state and language, based on your current settings.

= 1.2.1 =
* Fixed the settings preview not refreshing when you change an option (it tried to reload a cross-origin frame).
* The Website Settings page no longer stops setting up its controls when an account has an unusual project shape (missing subscription or consent-mode data), which could leave some checkboxes unresponsive.

= 1.2.0 =
* Websites: cookie and privacy policy links are now set per domain instead of once for the whole account, so sites with several domains can point each one at its own policies.
* Added a Consent Logs page: sortable, paginated, with CSV export.
* Cookie Manager: added Storage Type (HTTP cookie, local storage, session storage, tracking pixel) and import/export of cookies as JSON.
* Dashboard: added CSV export of the statistics currently on screen.
* Consent: IAB TCF now covers all 13 regions (adds Türkiye, Brazil, South Africa, Japan, Switzerland, Australia, South Korea, Thailand and India), up from 4.
* Consent: added browser storage consent, with per-region control over when visitors are asked before data is stored in their browser.
* Consent: added United States Section Preferences for US National, California, Virginia, Colorado, Utah and Connecticut, plus an "apply US National to all states" shortcut.
* Consent: Google Consent Mode is now enabled automatically whenever a browser storage region is selected, instead of being a separate switch. "Wait for update" now defaults to 1000ms.
* Design: added banner theme (19 presets), banner position, custom icon and an allow-page-interaction option. Theme, logo, icon and position are no longer hidden behind "Enable customization".
* Added "Show Reject all on the first layer" and "Hide empty cookie categories".
* Security: the API key is no longer sent to the browser. All calls to the FlexyConsent API now go through a server-side proxy, and the key is stored encrypted.
* Security: the API key and account email were previously readable on every wp-admin page by any logged-in user, including Subscribers. Fixed.
* Security: the settings REST endpoint now accepts only known keys and validates every value. The front-end script URL is restricted to flexyconsent.com.
* Removed the loader that was installed into wp-content/mu-plugins. It hardcoded the plugin folder name, so renaming the folder caused a site-wide fatal error that could not be cleared from the admin. Existing installs are cleaned up automatically on upgrade.
* Fixed the settings registration, which sanitized an array with sanitize_text_field() and so discarded saved settings.
* Requires PHP 7.4. Fixed a call to str_starts_with() that fataled on PHP below 8.0.
* Translations now load on init, avoiding the WordPress 6.7 notice about early loading.
* Admin page templates are no longer loaded on front-end requests.
* Updated Bootstrap to 5.3.3 and removed unused vendor files, reducing the plugin by about 6.4 MB.
* Added uninstall cleanup so deleting the plugin removes its options.

= 1.1 =
* Added Cookie Manager

= 1.0 =
* Initial version


== Upgrade Notice ==

= 1.6.8 =
Adds WP Consent API support (plugins such as Google Site Kit follow the visitor's choice), IAB TCF purpose restrictions and the "Only show the banner on my listed websites" option, and includes everything in 1.6.7.

= 1.6.7 =
Adds bulk delete, scan comparison and the inventory and publication card in Cookie Manager, the "Hide the close (×) button until the visitor makes a choice" and "Collect visitor statistics" options, and notes that follow the consent popup design you pick; the new design is no longer a beta.

= 1.6.6 =
Adds "Vendors used on this website" and a Consent Mode note for regions with no visitor choice; the new consent popup design (beta) is described as it now works and is not offered on websites that show ads.

= 1.6.5 =
Adds the Documents and Cookie Scanner pages, the cookie list's language, Google & Microsoft Consent Mode as its own switch, all 16 US state preferences, the MSPA switch, a three-way re-hide on withdrawal and the Preferences buttons placement; optimisation plugins leave the consent script alone.

= 1.6.3 =
Corrects the Free plan card (it has every feature), the IAB TCF region badges and some compliance wording, in all 42 bundled languages.

= 1.6.2 =
Corrects the plugin's texts: the FlexyConsent name, IAB TCF 2.4 on the plan descriptions, the US National section and 16 US state laws, and the start page wording, in all 42 bundled languages.

= 1.6.1 =
Adds form consent records, banner wording per language, a categories-only consent popup option and a Quebec region, and the dashboard statistics now follow the selected dates.

= 1.6.0 =
Adds the domain and source of each consent decision, consent by region and by source on the dashboard, a privacy request tool, cookie policy text from your scan, and your own banner wording and experiments. Also carries the unreleased 1.5.1 fixes, including escaping of Cookie Manager data.

= 1.5.1 =
Fixes several admin-screen JavaScript errors and escapes cookie data shown in the Cookie Manager. Recommended for all users.

= 1.5.0 =
Updates IAB TCF support to v2.3, repairs 26 bundled translations that never loaded, and completes every language. This release also carries the unreleased 1.2.0 to 1.4.0 changes, including the server-side API proxy and several security fixes.

= 1.1 =
Added cookie scanner feature to manage cookies on your website.

= 1.0 =
Initial version