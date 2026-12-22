<?php
if (!defined('ABSPATH')) exit;

/*
 * The Documents page: the publisher panel's Document Generator (document_generator.jsp). A Privacy Policy, Terms of
 * Use, Data Processing Agreement or Cookie Policy for one website, filled with that website's company details, in the
 * language chosen. The FlexyConsent server does all the work (POST document/render: the template, the company values
 * escaped, the dates in the document's language, the cookie policy's tracker list, print CSS): this page is the form,
 * the preview, the download and the print button. js/fc-documents.js drives it; the API key stays in the proxy.
 *
 * Every field the four documents use is on the form (the company details are saved for the website and serve every
 * document); which of them a document needs is marked per type, as in the panel's field lists.
 */
function flexyconsent_documentsPage()
{
    $pageNameMain = 'documentsPage';

    $types = array(
        array('privacyPolicy', __('Privacy Policy', 'flexyconsent'), __('A document that explains how you collect, use, and manage users\' personal data.', 'flexyconsent')),
        array('termsOfUse', __('Terms of Use', 'flexyconsent'), __('A document that outlines the rules and guidelines for using your website or service.', 'flexyconsent')),
        array('dpa', __('Data Processing Agreement (DPA)', 'flexyconsent'), __('A contract that regulates the handling of personal data.', 'flexyconsent')),
        array('cookiePolicy', __('Cookie Policy', 'flexyconsent'), __('A document that explains how cookies are used on your website.', 'flexyconsent')),
    );

    // key, label, input type, column width, placeholder, autocomplete
    $fields = array(
        array('lastUpdated', __('Last Updated', 'flexyconsent'), 'date', 6, '', 'off'),
        array('effectiveDate', __('Effective Date', 'flexyconsent'), 'date', 6, '', 'off'),
        array('name', __('Company Name', 'flexyconsent'), 'text', 12, __('Enter your company name', 'flexyconsent'), 'organization'),
        array('serviceName', __('Service Name', 'flexyconsent'), 'text', 12, __('Enter your service name', 'flexyconsent'), 'off'),
        array('legalEntity', __('Company Legal Entity', 'flexyconsent'), 'text', 12, __('Enter company legal entity', 'flexyconsent'), 'off'),
        array('address', __('Address', 'flexyconsent'), 'text', 12, __('Enter your company address', 'flexyconsent'), 'street-address'),
        array('country', __('Country', 'flexyconsent'), 'text', 6, __('Enter your country', 'flexyconsent'), 'country-name'),
        array('companyRegNo', __('Company Registration Number', 'flexyconsent'), 'text', 6, __('Enter company registration number', 'flexyconsent'), 'off'),
        array('email', __('Email', 'flexyconsent'), 'email', 6, __('Enter your email', 'flexyconsent'), 'email'),
        array('phone', __('Phone', 'flexyconsent'), 'tel', 6, __('Enter contact phone number', 'flexyconsent'), 'tel'),
        array('websiteUrl', __('Website URL', 'flexyconsent'), 'url', 6, 'https://example.com', 'url'),
        array('privacyUrl', __('Privacy URL', 'flexyconsent'), 'url', 6, 'https://example.com/privacy', 'url'),
        array('termsUrl', __('Terms of Use URL', 'flexyconsent'), 'url', 6, 'https://example.com/terms', 'url'),
        array('pricingUrl', __('Pricing URL', 'flexyconsent'), 'url', 6, 'https://example.com/pricing', 'url'),
    ); ?>
    <div class="container py-3">
		<div class="row w-100">
			<div class="col-12 text-center">
				<?php flexyconsent_get_top_section(); ?>
			</div>

			<div id="<?php echo esc_attr($pageNameMain); ?>" class="col-12">
				<h3 class="mb-2"><?php esc_html_e('Document Generator', 'flexyconsent'); ?></h3>
				<p class="text-muted mb-3"><?php esc_html_e('Choose a document and a language, fill in your company details and generate it. Your company details are saved for the website you choose and used in every document.', 'flexyconsent'); ?></p>

				<div id="fc_docs_alert" class="alert alert-danger d-none" role="alert"></div>

				<div class="card mb-4">
					<div class="card-body">
						<div class="row">
							<div class="col-md-6 mb-2">
								<label for="fc_docs_domain" class="form-label"><?php esc_html_e('Select Domain', 'flexyconsent'); ?></label>
								<select id="fc_docs_domain" class="form-select">
									<option value=""><?php esc_html_e('Loading domains...', 'flexyconsent'); ?></option>
								</select>
							</div>
							<div class="col-md-6 mb-2">
								<label for="fc_docs_language" class="form-label"><?php esc_html_e('Select Language', 'flexyconsent'); ?></label>
								<select id="fc_docs_language" class="form-select">
									<option value=""><?php esc_html_e('Loading languages...', 'flexyconsent'); ?></option>
								</select>
							</div>
						</div>
					</div>
				</div>

				<div class="card mb-4">
					<div class="card-body">
						<h5 class="card-title mb-3" id="fc_docs_types_title"><?php esc_html_e('Select Document Type', 'flexyconsent'); ?></h5>
						<div id="fc_docs_types" role="radiogroup" aria-labelledby="fc_docs_types_title">
							<?php foreach ($types as $i => $type) : ?>
							<div class="form-check mb-2">
								<input class="form-check-input" type="radio" name="fc_doc_type" id="fc_doc_type_<?php echo esc_attr($type[0]); ?>" value="<?php echo esc_attr($type[0]); ?>"<?php echo 0 === $i ? ' checked' : ''; ?>>
								<label class="form-check-label" for="fc_doc_type_<?php echo esc_attr($type[0]); ?>">
									<strong id="fc_doc_type_label_<?php echo esc_attr($type[0]); ?>"><?php echo esc_html($type[1]); ?></strong><br>
									<small class="text-muted"><?php echo esc_html($type[2]); ?></small>
								</label>
							</div>
							<?php endforeach; ?>
						</div>
					</div>
				</div>

				<div class="card mb-4">
					<div class="card-body">
						<h5 class="card-title mb-3"><?php esc_html_e('Company details', 'flexyconsent'); ?> <span id="fc_docs_domain_name" class="text-muted fw-normal"></span></h5>
						<form id="fc_docs_form" novalidate>
							<div class="row">
								<?php foreach ($fields as $field) : ?>
								<div class="col-md-<?php echo (int) $field[3]; ?> mb-3">
									<label class="form-label" for="fc_doc_<?php echo esc_attr($field[0]); ?>"><?php echo esc_html($field[1]); ?><span id="fc_doc_req_<?php echo esc_attr($field[0]); ?>" class="text-danger d-none" aria-hidden="true"> *</span></label>
									<input class="form-control" id="fc_doc_<?php echo esc_attr($field[0]); ?>" name="<?php echo esc_attr($field[0]); ?>" type="<?php echo esc_attr($field[2]); ?>"<?php echo '' !== $field[4] ? ' placeholder="' . esc_attr($field[4]) . '"' : ''; ?> autocomplete="<?php echo esc_attr($field[5]); ?>">
									<div id="fc_doc_err_<?php echo esc_attr($field[0]); ?>" class="invalid-feedback"></div>
								</div>
								<?php endforeach; ?>
							</div>
							<div class="d-flex flex-wrap align-items-center gap-2">
								<button type="submit" id="fc_docs_generate" class="btn btn-primary"><?php esc_html_e('Generate Document', 'flexyconsent'); ?></button>
								<span id="fc_docs_status" role="status" aria-live="polite"></span>
							</div>
						</form>
					</div>
				</div>

				<div class="card mb-4 d-none" id="fc_docs_result">
					<div class="card-body">
						<div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
							<h4 id="fc_docs_result_title" class="mb-0"></h4>
							<div class="d-flex flex-wrap gap-2">
								<button type="button" id="fc_docs_download" class="btn btn-success"><i class="fas fa-download me-1" aria-hidden="true"></i><span id="fc_docs_download_text"><?php esc_html_e('Download HTML', 'flexyconsent'); ?></span></button>
								<button type="button" id="fc_docs_print" class="btn btn-outline-primary"><i class="fas fa-print me-1" aria-hidden="true"></i><?php esc_html_e('Print / Save as PDF', 'flexyconsent'); ?></button>
							</div>
						</div>
						<div id="fc_docs_fallback" class="alert alert-warning py-2 d-none"><?php esc_html_e('There is no template in the language you chose yet, so this document is in English.', 'flexyconsent'); ?></div>
						<p class="small text-muted fst-italic mb-3"><i class="fas fa-exclamation-triangle me-1" style="color:#ffc107" aria-hidden="true"></i><?php esc_html_e('We strongly recommend having the final version reviewed by a qualified legal professional to ensure compliance.', 'flexyconsent'); ?></p>
						<iframe id="fc_docs_preview" class="w-100 border rounded" sandbox="allow-same-origin" title="" style="min-height:480px;background:#fff"></iframe>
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
