<?php
if (!defined('ABSPATH')) exit;

/*
 * The Cookie Scanner page (the publisher panel's cookie_scanner.jsp, 2026-10-21: "currently cookie scanner is part of
 * cookie manager page. Create a separate menu item for cookie scanner."): the website, the scanner card (Start New
 * Scan, the URL dialog) and the scan history on a page of its own, with a Refresh button. Cookie Manager keeps the
 * tracker list and the declaration script, with a "Cookie Scanner" button that opens this page. The page is built by
 * flexyconsent_cookieManagerPage() in js/flexyconsent.js, which holds the scanner code.
 */
function flexyconsent_cookieScannerPage()
{
    $pageNameMain = 'cookieScannerPage'; ?>
    <div class="container py-3">
		<div class="row w-100">
			<div class="col-12 text-center">
				<?php flexyconsent_get_top_section(); ?>
			</div>

			<div id="<?php echo esc_attr($pageNameMain); ?>" class="col-12">
				<h3 class="mb-3"><?php esc_html_e('Cookie Scanner', 'flexyconsent'); ?></h3>

				<div class="card mb-4">
                   <div class="card-body">
                       <div class="row">
                           <div class="col-md-6">
                               <label for="select_domain" class="form-label"><?php esc_html_e('Select Domain', 'flexyconsent'); ?></label>
                               <select id="select_domain" class="form-select" aria-label="<?php esc_attr_e('Select Domain', 'flexyconsent'); ?>">
                                   <option value=""><?php esc_html_e('Loading domains...', 'flexyconsent'); ?></option>
                               </select>
                           </div>
                       </div>
                   </div>
               </div>

               <div id="cookie_scanner_container"></div>
			</div>

			<div class="col-12 text-center">
				<?php flexyconsent_get_bottom_section(); ?>
			</div>
		</div>
	</div>

<?php
}
