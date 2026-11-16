(function () {
  "use strict";

  /* ================== CONFIGURAZIONE ================== */
  var EMAIL_ENDPOINT = "https://pp.eniplenitude.com/serviceDAq/api/order-services/v1/notifications/email";
  var LANDING_URL = "https://INSERISCI-QUI-IL-LINK-WO"; // <-- da valorizzare
  var TEMPLATE_NAME = "ORDER_NOTIFICATION";

  var EMAIL_MESSAGE =
    "Gentile Cliente,\n" +
    "Eni Plenitude La ringrazia per il tempo dedicatoci durante la telefonata.\n\n" +
    "Di seguito troverà il link al form di Verisure, dove potrà lasciare autonomamente i suoi dati per verificare la sua idoneità allo sconto. Sarà ricontattato da Verisure in un secondo momento.\n" +
    '<a href="{landing}">{landing}</a>\n\n' +
    "Grazie,\nEni Plenitude.\n";

  var FORM_MODAL_ID = "acquista";
  var MODAL_SUCCESS = "SuccessModal";
  var MODAL_ALREADY_SENT = "FailureAlreadySentModal";
  var MODAL_FAILURE = "FailureModal";

  var CTA_SELECTOR = 'button[data-pln-notification="email"]';
  var FORM_SCOPE = "#" + FORM_MODAL_ID + " form";
  var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // Attributo del design system che apre una modale (da verificare, vedi note)
  var OPEN_ATTR = "data-pln-action-modal-open";
  var CLOSE_ATTR = "data-pln-action-modal-close";

  // Come riconoscere "richiesta già inoltrata" dalla risposta dell'endpoint (da verificare)
  function isAlreadySent(status, bodyText) {
    return status === 409;
  }

  /* ================== MODALI ================== */
  function closeModal(id) {
    var btn = document.querySelector("[" + CLOSE_ATTR + '="#' + id + '"]');
    if (btn) btn.click();
  }

  function openModal(id) {
    var selector = "#" + id;

    // 1) opener già esistente per questa modale: lo uso così com'è
    var trigger = document.querySelector("[" + OPEN_ATTR + '="' + selector + '"]');
    if (trigger) {
      trigger.click();
      return;
    }

    // 2) riuso un qualsiasi opener già agganciato dal componente
    //    (data-pln-active="true"), cambiandone il target solo per il click
    var carrier = document.querySelector("[" + OPEN_ATTR + '][data-pln-active="true"]');
    if (carrier) {
      var original = carrier.getAttribute(OPEN_ATTR);
      carrier.setAttribute(OPEN_ATTR, selector);
      carrier.click();
      carrier.setAttribute(OPEN_ATTR, original);
      return;
    }

    // 3) ultimo ripiego: trigger temporaneo (può non essere agganciato dal componente)
    trigger = document.createElement("a");
    trigger.href = "#";
    trigger.setAttribute(OPEN_ATTR, selector);
    trigger.setAttribute("data-pln-active", "true");
    trigger.style.display = "none";
    document.body.appendChild(trigger);
    trigger.click();
    document.body.removeChild(trigger);
  }

  function showResult(id) {
    closeModal(FORM_MODAL_ID);
    openModal(id);
  }

  /* ================== UTILITY ================== */
  function getField(form, name) {
    var el = form.querySelector('[name="' + name + '"], [name="' + name + ' "]');
    return el ? el.value.trim() : "";
  }

  function isValid(form) {
    // validazione nativa del browser (required + type="email")
    if (!form.reportValidity()) return false;
    return EMAIL_REGEX.test(getField(form, "email"));
  }

  function buildPayload(form) {
    var fullName = (getField(form, "nome") + " " + getField(form, "cognome")).trim();
    return {
      templateName: TEMPLATE_NAME,
      placeholders: {
        name: fullName,
        message: EMAIL_MESSAGE.replace(/\{landing\}/g, LANDING_URL)
      },
      to: getField(form, "email")
    };
  }

  /* ================== INVIO ================== */
  function sendEmail(form) {
    if (form.dataset.sending === "true") return; // evita doppi invii
    if (!isValid(form)) return;

    var cta = form.querySelector(CTA_SELECTOR);
    var originalLabel = cta.textContent;

    form.dataset.sending = "true";
    cta.disabled = true;
    cta.textContent = "Invio in corso...";

    fetch(EMAIL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify(buildPayload(form))
    })
      .then(function (response) {
        return response.text().then(function (text) {
          return { ok: response.ok, status: response.status, text: text };
        });
      })
      .then(function (res) {
        if (res.ok) {
          form.reset();
          showResult(MODAL_SUCCESS);
        } else if (isAlreadySent(res.status, res.text)) {
          showResult(MODAL_ALREADY_SENT);
        } else {
          console.error("[notification-email] HTTP " + res.status, res.text);
          showResult(MODAL_FAILURE);
        }
      })
      .catch(function (err) {
        // errori di rete / CORS
        console.error("[notification-email]", err);
        showResult(MODAL_FAILURE);
      })
      .then(function () {
        form.dataset.sending = "false";
        cta.disabled = false;
        cta.textContent = originalLabel;
      });
  }

  /* ================== BINDING (event delegation) ================== */
  // Listener su document in capture phase: funziona anche se la modale
  // viene inserita/aperta dopo il caricamento e passa prima dei listener
  // del componente AEM, che non vengono quindi eseguiti.
  function getTargetForm(target) {
    if (!target || !target.closest) return null;
    var form = target.closest(FORM_SCOPE);
    if (!form || !form.querySelector(CTA_SELECTOR)) return null;
    return form;
  }

  document.addEventListener("submit", function (event) {
    var form = getTargetForm(event.target);
    if (!form) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    sendEmail(form);
  }, true);

  document.addEventListener("click", function (event) {
    var cta = event.target.closest && event.target.closest("#" + FORM_MODAL_ID + " " + CTA_SELECTOR);
    if (!cta) return;
    var form = getTargetForm(cta);
    if (!form) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    sendEmail(form);
  }, true);
})();