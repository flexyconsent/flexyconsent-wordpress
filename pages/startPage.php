<?php
if (!defined('ABSPATH')) exit;

add_action( 'current_screen', 'flexyconsent_startPage_before' );
function flexyconsent_startPage_before() {
	global $flexyconsent_menu_title;
	$my_current_screen = get_current_screen();
	// The submenu screen ids derive from the menu title (see flexyconsent_add_admin_menu()),
	// which is only set where admin_menu ran -- not on network or user admin screens, nor in
	// an AJAX request that sets a screen.
	$submenu_prefix = $flexyconsent_menu_title ? sanitize_title($flexyconsent_menu_title) . '_page_flexyconsent-' : '';
	if ($my_current_screen->base == 'toplevel_page_flexyconsent-startPage') {
		flexyconsent_checkStartPage();
	} else if ($submenu_prefix && 0 === strpos($my_current_screen->base, $submenu_prefix)) { // str_starts_with() is PHP 8.0+; this plugin supports 7.4.
		flexyconsent_checkOtherPages();
	}
}


function flexyconsent_startPage() { ?>
	<div class="container py-3 flexyconsent-container">
		<div class="row">
			<div class="col-12 text-center">
			<?php flexyconsent_get_top_section(); ?>
			</div>
			<div class="col-12">
				<div>
					<h3 style="text-align:center"><?php esc_html_e('Welcome to FlexyConsent', 'flexyconsent'); ?></h3>
					<p><?php esc_html_e("Don't let consent management intimidate you. Protect your users' privacy with an affordable CMP without compromising security. Continue now to set up your consent banner, then pick a plan that suits you on the Subscription page.", "flexyconsent"); ?></p>
					<p><?php echo wp_kses_post(str_replace(['[LinkBefore]', '[LinkAfter]'], ['<a href="https://flexyconsent.com/#contact" target="_blank">', '</a>'], __('If you require any further information, feel free to [LinkBefore]contact us[LinkAfter].', 'flexyconsent'))); ?></p>
				</div>	
				<br>
				<div class="d-flex justify-content-center flex-wrap">
					<button id="continue" name="continue" class="mx-3 button button-primary"><?php esc_html_e("Continue","flexyconsent"); ?></button>
				</div>
			
			<div class="col-12 text-center">
				<?php flexyconsent_get_bottom_section(); ?>
			</div>
		</div>
	</div>
	<?php
}

function flexyconsent_checkStartPage() {
	// global $flexyconsentSettings;	
	$email = flexyconsent_getOption('email');
	$apikey = flexyconsent_getOption('apiKey');
	$projectId = flexyconsent_getOption('projectId');

	if ($email && $apikey && $projectId) {
		flexyconsent_goPage('dashboardPage');
	}	
}

function flexyconsent_checkOtherPages() {
	$email = flexyconsent_getOption('email');
	$apikey = flexyconsent_getOption('apiKey');
	$projectId = flexyconsent_getOption('projectId');

	if (!($email && $apikey && $projectId)) {
		flexyconsent_goPage('startPage');
	}	
}