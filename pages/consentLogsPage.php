<?php
if (!defined('ABSPATH')) exit;

function flexyconsent_consentLogsPage()
{
	$pageNameMain = 'consentLogsPage'; ?>
	<div class="container py-3">
		<div class="row w-100">
			<div class="col-12 text-center">
				<?php flexyconsent_get_top_section(); ?>
			</div>

			<div id="<?php echo esc_attr($pageNameMain); ?>" class="col-12">
				<div class="d-flex justify-content-between align-items-center mb-3">
					<h3 class="mb-0"><?php esc_html_e('Consent Logs', 'flexyconsent'); ?></h3>
					<div class="d-flex gap-2">
						<button type="button" id="consent_logs_refresh" class="button">
							<i class="fa fa-refresh me-1"></i><?php esc_html_e('Refresh', 'flexyconsent'); ?>
						</button>
						<button type="button" id="consent_logs_export" class="button button-primary" disabled>
							<i class="fa fa-download me-1"></i><?php esc_html_e('Export CSV', 'flexyconsent'); ?>
						</button>
					</div>
				</div>

				<p class="text-muted">
					<?php esc_html_e('The most recent consent decisions on your websites: one row per visitor per day, showing their last decision that day.', 'flexyconsent'); ?>
				</p>

				<?php
				// J258: a visitor's access / erasure request is answered here, beside the log the key
				// comes from; each row with a visitor key has a Look up that fills this tool. The
				// visitor reads the key from the consent panel on the site ("Your consent ID", Copy).
				if (function_exists('flexyconsent_privacy_requests_section')) {
					flexyconsent_privacy_requests_section('card card-body mb-3');
				}
				?>

				<div id="consent_logs_status" class="text-center py-5">
					<div class="spinner-border text-primary" role="status">
						<span class="visually-hidden"><?php esc_html_e('Loading...', 'flexyconsent'); ?></span>
					</div>
				</div>

				<div id="consent_logs_wrapper" class="d-none">
					<div class="table-responsive">
						<table class="table table-striped align-middle" id="consent_logs_table">
							<thead>
								<tr>
									<th scope="col" role="button" data-sort="date"><?php esc_html_e('Date', 'flexyconsent'); ?></th>
									<th scope="col" role="button" data-sort="domain"><?php esc_html_e('Domain', 'flexyconsent'); ?></th>
									<th scope="col" role="button" data-sort="clientId"><?php esc_html_e('Client ID', 'flexyconsent'); ?></th>
									<th scope="col" role="button" data-sort="consentState"><?php esc_html_e('Consent State', 'flexyconsent'); ?></th>
									<th scope="col" role="button" data-sort="source"><?php esc_html_e('Source', 'flexyconsent'); ?></th>
									<th scope="col" role="button" data-sort="gpcApplied"><?php esc_html_e('GPC opt-out', 'flexyconsent'); ?></th>
									<th scope="col" role="button" data-sort="pageViews" class="text-end"><?php esc_html_e('Page Views', 'flexyconsent'); ?></th>
									<th scope="col" class="text-end"><span class="visually-hidden"><?php esc_html_e('Privacy requests', 'flexyconsent'); ?></span></th>
								</tr>
							</thead>
							<tbody id="consent_logs_body"></tbody>
						</table>
					</div>

					<div class="d-flex justify-content-between align-items-center">
						<div class="d-flex gap-2 align-items-center">
							<span class="text-muted" id="consent_logs_count"></span>
							<!-- The API returns 40 rows at a time, newest first; this fetches the next 40. -->
							<button type="button" id="consent_logs_more" class="button d-none"><?php esc_html_e('Load more', 'flexyconsent'); ?></button>
						</div>
						<div class="d-flex gap-2 align-items-center">
							<button type="button" id="consent_logs_prev" class="button"><?php esc_html_e('Previous', 'flexyconsent'); ?></button>
							<span id="consent_logs_page" class="text-muted"></span>
							<button type="button" id="consent_logs_next" class="button"><?php esc_html_e('Next', 'flexyconsent'); ?></button>
						</div>
					</div>
				</div>

				<div id="consent_logs_empty" class="text-center py-5 d-none">
					<i class="fas fa-clipboard-list fa-3x text-muted mb-3"></i>
					<p class="text-muted"><?php esc_html_e('No consent decisions recorded yet.', 'flexyconsent'); ?></p>
				</div>
			</div>

			<div class="col-12 text-center">
				<?php flexyconsent_get_bottom_section(); ?>
			</div>
		</div>
	</div>

<?php
}
