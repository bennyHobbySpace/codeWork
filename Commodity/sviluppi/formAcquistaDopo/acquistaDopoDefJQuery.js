(function ($) {
    $(function () {
        $.widget('sf.acquistaDopo_v1', {

            /* ================== CONFIGURAZIONE ================== */
            options: {
                emailEndpoint: "https://pp.eniplenitude.com/serviceDAq/api/v1/leads/OFFER_REMINDER?logHash=trace-123&channel=PORTAL",
                // Codice offerta di default; può essere sovrascritto con l'attributo
                // data-pln-offer-code sul bottone CTA o sul <form>
                defaultOfferCode: "OFFER1",
                offerCodeAttr: "data-pln-offer-code",
                formModalId: "acquista",
                modalSuccess: "SuccessModal",
                modalAlreadySent: "FailureAlreadySentModal",
                modalFailure: "FailureModal",
                ctaSelector: 'button[data-pln-notification="email"]',
                emailRegex: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
                // Attributi del design system per aprire/chiudere una modale
                openAttr: "data-pln-action-modal-open",
                closeAttr: "data-pln-action-modal-close"
            },

            /* ================== CICLO DI VITA ================== */
            _create: function () {
                this._formScope = "#" + this.options.formModalId + " form";
                this._bindEvents();
            },

            _destroy: function () {
                document.removeEventListener("submit", this._onSubmit, true);
                document.removeEventListener("click", this._onClick, true);
            },

            /* ================== BINDING ================== */
            // Uso addEventListener nativo in fase di capture (jQuery non la supporta),
            // così da intercettare l'evento prima degli altri handler, come nell'originale.
            _bindEvents: function () {
                var self = this;
                var o = this.options;

                this._onSubmit = function (event) {
                    var $form = self._getTargetForm(event.target);
                    if (!$form) return;
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    self._sendEmail($form);
                };

                this._onClick = function (event) {
                    var $cta = $(event.target).closest("#" + o.formModalId + " " + o.ctaSelector);
                    if (!$cta.length) return;
                    var $form = self._getTargetForm($cta[0]);
                    if (!$form) return;
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    self._sendEmail($form);
                };

                document.addEventListener("submit", this._onSubmit, true);
                document.addEventListener("click", this._onClick, true);
            },

            _getTargetForm: function (target) {
                if (!target) return null;
                var $form = $(target).closest(this._formScope);
                if (!$form.length || !$form.find(this.options.ctaSelector).length) return null;
                return $form;
            },

            /* ================== MODALI ================== */
            // Come riconoscere "richiesta già inoltrata" dalla risposta dell'endpoint (da verificare)
            _isAlreadySent: function (status, bodyText) {
                return status === 409;
            },

            _closeModal: function (id) {
                $("[" + this.options.closeAttr + '="#' + id + '"]').first().trigger("click");
            },

            _openModal: function (id) {
                var o = this.options;
                var selector = "#" + id;

                // 1) opener già esistente per questa modale
                var $trigger = $("[" + o.openAttr + '="' + selector + '"]').first();
                if ($trigger.length) {
                    $trigger.trigger("click");
                    return;
                }

                // 2) riuso un opener già agganciato dal componente, cambiandone il target solo per il click
                var $carrier = $("[" + o.openAttr + '][data-pln-active="true"]').first();
                if ($carrier.length) {
                    var original = $carrier.attr(o.openAttr);
                    $carrier.attr(o.openAttr, selector).trigger("click");
                    $carrier.attr(o.openAttr, original);
                    return;
                }

                // 3) ultimo ripiego: trigger temporaneo
                $trigger = $('<a href="#"></a>')
                    .attr(o.openAttr, selector)
                    .attr("data-pln-active", "true")
                    .hide()
                    .appendTo("body");
                $trigger.trigger("click");
                $trigger.remove();
            },

            _showResult: function (id) {
                this._closeModal(this.options.formModalId);
                this._openModal(id);
            },

            /* ================== UTILITY ================== */
            _getField: function ($form, name) {
                var $el = $form.find('[name="' + name + '"], [name="' + name + ' "]').first();
                return $el.length ? $.trim($el.val()) : "";
            },

            _getOfferCode: function ($form) {
                var o = this.options;
                var $cta = $form.find(o.ctaSelector).first();
                return $.trim(
                    $cta.attr(o.offerCodeAttr) ||
                    $form.attr(o.offerCodeAttr) ||
                    o.defaultOfferCode
                );
            },

            _isValid: function ($form) {
                // validazione nativa del browser (required + type="email")
                if (!$form[0].reportValidity()) return false;
                return this.options.emailRegex.test(this._getField($form, "email"));
            },

            _buildPayload: function ($form) {
                return {
                    email: this._getField($form, "email"),
                    offerCode: this._getOfferCode($form)
                };
            },

            /* ================== INVIO ================== */
            _sendEmail: function ($form) {
                var self = this;
                var o = this.options;

                if ($form.data("sending") === true) return; // evita doppi invii
                if (!this._isValid($form)) return;

                var $cta = $form.find(o.ctaSelector).first();
                var originalLabel = $cta.text();

                $form.data("sending", true);
                $cta.prop("disabled", true).text("Invio in corso...");

                $.ajax({
                    url: o.emailEndpoint,
                    method: "POST",
                    contentType: "application/json",
                    dataType: "text", // gestisco io il body come testo
                    headers: { "Accept": "application/json" },
                    data: JSON.stringify(this._buildPayload($form))
                })
                    .done(function () {
                        $form[0].reset();
                        self._showResult(o.modalSuccess);
                    })
                    .fail(function (jqXHR, textStatus) {
                        if (jqXHR.status && self._isAlreadySent(jqXHR.status, jqXHR.responseText)) {
                            self._showResult(o.modalAlreadySent);
                        } else {
                            // status 0 = errori di rete / CORS
                            console.error("[offer-reminder] HTTP " + jqXHR.status, textStatus, jqXHR.responseText);
                            self._showResult(o.modalFailure);
                        }
                    })
                    .always(function () {
                        $form.data("sending", false);
                        $cta.prop("disabled", false).text(originalLabel);
                    });
            }

        })

        $('[data-pln-component="acquistaDopo"][data-pln-version="1.0"]').not('[data-pln-active="true"]').attr('data-pln-active', 'true').acquistaDopo_v1()
    })
})(jQuery);