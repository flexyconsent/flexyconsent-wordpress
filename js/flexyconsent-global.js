(function ($) {
    /**
     * Check Pages
     */
    function flexyconsent_checkPages() {
        // Submenu screen ids are sanitize_title(menu title) + '_page_' + slug, with the
        // menu title 'FlexyConsent' (inc/initPages.php). Before 1.6.2 the title was
        // 'Flexy Consent', so this prefix never matched and the redirect below never
        // ran. It repeats the server-side check in pages/startPage.php, which redirects
        // an unconnected site before the page renders.
        var rootOfPage = 'flexyconsent_page_flexyconsent-';
        var requiredRules = [
            {
                // Boolean flag: the key itself is never sent to the browser.
                'hasApiKey': [
                    'userSettingsPage',
                    'updateUserSettingsPage',
                    'updateEmailPage',
                    'deleteAccountPage',
                    'dashboardPage',
                    'projectSettingsPage',
                    'subscriptionPage',
                    'cookieManagerPage',
                    'cookieScannerPage',
                    'documentsPage',
                    'consentLogsPage'
                ],
                "projectId": [
                    'dashboardPage',
                    'updateEmailPage',
                    'projectSettingsPage',
                    'subscriptionPage',
                    'paymentPage',
                    'cookieManagerPage',
                    'cookieScannerPage',
                    'documentsPage',
                    'consentLogsPage'
                ],
                "removedPages": [
                    'deleteAccountPage',
                    'updateEmailPage',
                    'updateUserSettingsPage',
                    'paymentPage',
                ]
            }
        ]

        // Define options and pages will show together
        requiredRules.forEach(element => {
            $.each(element, function (key, value) {
                if (flexyconsentData[key]) {
                    value.forEach(element => {
                        $('a[href="' + 'admin.php?page=flexyconsent-' + element + '"]').css({ 'display': 'block' });
                    })
                } else {
                    value.forEach(element => {
                        if (rootOfPage + element === flexyconsentData.currentScreen.id) {
                            if (!requiredRules[0].removedPages.includes(element)) { // Don't redirect if it is removedPages
                                // flexyconsentGoMainPageGlobal('startPage');
                                flexyconsentGoPage('startPage');
                            }
                        }
                        $('a[href="' + 'admin.php?page=flexyconsent-' + element + '"]').hide();
                    })
                }
            })
        })
        // Define options and pages won't show together
        // var noRequiredRules = [
        //     {
        //         'projectId': [
        //             'projectSelectCreatePage',
        //         ]
        //     }
        // ]
        // noRequiredRules.forEach(element => {
        //     $.each(element, function (key, value) {
        //         if (flexyconsentData[key]) {
        //             value.forEach(element => {
        //                 $('a[href="' + 'admin.php?page=flexyconsent-' + element + '"]').hide();
        //                 $('a[href="' + 'admin.php?page=' + element + '"]').hide();
        //                 $('a[href="' + flexyconsentData.redirectRoot + element + '"]').hide();
        //                 // $('a[href="' + flexyconsentData.redirectMainRoot + element + '"]').hide();
        //             })
        //         }
        //     })
        // })
        if (flexyconsentData['hasApiKey'] && flexyconsentData['projectId']) {
            $('a[href="' + 'admin.php?page=' + 'flexyconsent-dashboardPage' + '"]').hide();
            $('a[href="' + 'admin.php?page=' + flexyconsentData.redirectRoot + 'flexyconsent-dashboardPage' + '"]').hide();
            $('ul.wp-submenu li a[href="' + 'admin.php?page=' + 'flexyconsent-startPage' + '"]').attr('href', 'admin.php?page=flexyconsent-dashboardPage').text(flexyconsentData.dashboard);
        }
    }
    /**
     * Add Contact Link
     */
    function flexyconsent_add_contact_link() {
        $('li.toplevel_page_flexyconsent-startPage ul').append('<li class="contact"><a href="https://flexyconsent.com/#contact" style="display: block;" target="_blank">' + flexyconsentData.contactUs + '</a></li>');
    }
    /**
     * Call Functions
     */
    $(document).ready(function () {
        flexyconsent_checkPages();
        flexyconsent_add_contact_link();
    });
    /**
     * Helpers
     */
    function flexyconsentGoMainPageGlobal(page) {
        location.href = flexyconsentData.redirectMainRoot + page
    }

    function flexyconsentGoPage(page) {
        location.href = flexyconsentData.redirectRoot + page
    }

    /*
     * getScriptCode() used to live here. It called the FlexyConsent API from
     * the browser, which meant the API key had to be localized onto every
     * admin page -- readable by any logged-in user, down to Subscribers.
     * It is now flexyconsent_maybe_refresh_script_src() in inc.php.
     */
}(jQuery));