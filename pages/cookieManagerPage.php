<?php
if (!defined('ABSPATH')) exit;

function flexyconsent_cookieManagerPage()
{
    $pageNameMain = 'cookieManagerPage'; ?>
    <div class="container py-3">
		<div class="row w-100">
			<div class="col-12 text-center">
				<?php flexyconsent_get_top_section(); ?>
			</div>

			<div id="<?php echo esc_attr($pageNameMain); ?>" class="col-12">
				<!-- What the page is for (the publisher panel, 2026-10-21: "cookie manager page lacks a description of
				     page, what is the purpose of the page, legal description etc. Add a card to the top of page describing it.") -->
				<div class="card mb-4" id="cookie_manager_about">
					<div class="card-body">
						<h5 class="card-title mb-3"><i class="fas fa-circle-info me-2 text-primary" aria-hidden="true"></i><?php esc_html_e('About this page', 'flexyconsent'); ?></h5>
						<p class="mb-2"><?php esc_html_e('This page lists the cookies and similar technologies found on your website — local and session storage, IndexedDB, tracking pixels and network requests — with each one\'s category, provider, purpose and retention period.', 'flexyconsent'); ?></p>
						<p class="mb-2"><?php esc_html_e('Privacy laws such as the GDPR and the ePrivacy rules in the EU and the UK, Brazil\'s LGPD, Türkiye\'s KVKK and US state privacy laws require websites to tell visitors which trackers they use and why, and in many regions to use trackers that are not essential only after consent.', 'flexyconsent'); ?></p>
						<p class="mb-2"><?php esc_html_e('FlexyConsent uses this list in three places: the tracker list in your consent popup, the auto-blocker (a tracker in a category the visitor has not accepted is blocked), and the cookie declaration you can embed in your cookie policy.', 'flexyconsent'); ?></p>
						<p class="mb-0"><?php esc_html_e('Check that every tracker is in the right category: Essential trackers are never blocked, so keep that category for what your website needs to work. You can edit a tracker (later scans keep your changes) or add one the scanner cannot see. The Cookie Scanner finds new trackers.', 'flexyconsent'); ?></p>
					</div>
				</div>

				<div class="card mb-4">
                   <div class="card-body">
                       <div class="row">
                           <div class="col-md-6">
                               <label for="select_domain" class="form-label"><?php esc_html_e('Select Domain', 'flexyconsent'); ?></label>
                               <select id="select_domain" class="form-select" aria-label="<?php esc_attr_e('Select Domain', 'flexyconsent'); ?>">
                                   <option value=""><?php esc_html_e('Loading domains...', 'flexyconsent'); ?></option>
                               </select>
                           </div>
                           <div class="col-md-6">
                               <label for="select_language" class="form-label"><?php esc_html_e('Select Language', 'flexyconsent'); ?>
                               </label>
                               <select id="select_language" class="form-select" aria-label="<?php esc_attr_e('Select Language', 'flexyconsent'); ?>">
                                   <option value=""><?php esc_html_e('Loading languages...', 'flexyconsent'); ?></option>
                               </select>
                           </div>
                       </div>
                   </div>
               </div>

               <section class="card mb-4" aria-labelledby="fc_inventory_title">
                   <div class="card-body">
                       <h3 id="fc_inventory_title"><?php esc_html_e('Inventory and publication', 'flexyconsent'); ?></h3>
                       <div id="fc_inventory_publication" aria-live="polite"></div>
                       <button type="button" id="fc_inventory_refresh" class="btn btn-outline-secondary"><?php esc_html_e('Refresh', 'flexyconsent'); ?></button>
                   </div>
               </section>
               <section class="card mb-4" aria-labelledby="fc_scan_comparison_title">
                   <div class="card-body">
                       <h3 id="fc_scan_comparison_title"><?php esc_html_e('Compare scan results', 'flexyconsent'); ?></h3>
                       <div id="fc_scan_comparison"></div>
                   </div>
               </section>
               <!-- "Cookies ready to delete" / "Removed cookies" (the panel's, cmp/page-cookies-unseen): filled and shown by
                    fcUnseenCookiesMount in js/flexyconsent.js, hidden while there is nothing to show. -->
               <section class="card mb-4" id="fc_unseen_cookies" hidden></section>
               <div id="cookie_manager_container">
                    <div class="text-center py-5">
                        <i class="fas fa-cookie-bite fa-3x text-muted mb-3"></i>
                        <p class="text-muted"><?php esc_html_e('Select a domain above to manage cookies', 'flexyconsent'); ?></p>
                    </div>
                </div>
			</div>

			<!--
				§10. A cookie policy has to say WHICH cookies. A document written from a
				template says the site uses cookies without ever naming one, which is
				exactly the part a reader needs. This is that section, composed from the
				domain's actual scan, ready to paste into the site's own policy page.
			-->
			<div class="col-12">
				<div class="card mb-4" id="fc_policy_card">
					<div class="card-header">
						<h5 class="card-title mb-0"><?php esc_html_e('Cookie policy text', 'flexyconsent'); ?></h5>
					</div>
					<div class="card-body">
						<p class="text-muted" style="font-size:.9rem"><?php esc_html_e('Built from what the scanner actually found on this site. Copy it into your cookie policy page — a policy that never names a cookie is missing the part a reader needs.', 'flexyconsent'); ?></p>
						<button type="button" id="fc_policy_build" class="btn btn-outline-primary"><?php esc_html_e('Build the text', 'flexyconsent'); ?></button>
						<button type="button" id="fc_policy_copy" class="btn btn-outline-secondary ms-2" style="display:none"><?php esc_html_e('Copy', 'flexyconsent'); ?></button>
						<div id="fc_policy_status" class="mt-2"></div>
						<div id="fc_policy_out" class="mt-3" style="max-height:460px;overflow:auto;border:1px solid #ddd;padding:12px;display:none;background:#fff"></div>
						<!-- The whole document, filled with the company details, is the Documents page's (the panel's Document Generator). -->
						<p class="mt-3 mb-0" style="font-size:.9rem"><?php esc_html_e('The Document Generator writes a complete cookie policy, privacy policy, terms of use or data processing agreement with your company details.', 'flexyconsent'); ?>
							<a id="fc_policy_docs_link" href="<?php echo esc_url(admin_url('admin.php?page=flexyconsent-documentsPage&type=cookiePolicy')); ?>" data-fc-base="<?php echo esc_url(admin_url('admin.php?page=flexyconsent-documentsPage&type=cookiePolicy')); ?>"><i class="fas fa-file-lines me-1" aria-hidden="true"></i><?php esc_html_e('Document Generator', 'flexyconsent'); ?></a></p>
					</div>
				</div>
			</div>

			<div class="col-12 text-center">
				<?php flexyconsent_get_bottom_section(); ?>
			</div>
		</div>
	</div>

<?php
}
