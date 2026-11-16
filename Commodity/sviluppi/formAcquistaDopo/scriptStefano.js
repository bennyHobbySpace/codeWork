<script>
const form = document.querySelector("#notification-form");
const channelSelect = document.querySelector("#channel");
const phoneField = document.querySelector("#phone-field");
const emailField = document.querySelector("#email-field");
const phoneInput = document.querySelector("#phone");
const emailInput = document.querySelector("#email");
const submitButton = document.querySelector("#submit-button");
const statusMessage = document.querySelector("#status-message");
 
const endpoints = {
  'sms': "https://eniplenitude.com/serviceDAp/api/order-services/v1/notifications/sms",
  'email': "https://eniplenitude.com/serviceDAp/api/order-services/v1/notifications/email",
};
 
const notificationMessages = {
  sms: `Gentile Cliente, Eni Plenitude La ringrazia per il tempo dedicatoci durante la telefonata. Tramite questo link {landing}, potrà lasciare autonomamente i suoi dati per verificare la sua idoneità allo sconto. Sarà ricontattato da Verisure in un secondo momento. Grazie, Eni Plenitude.`,
  email: `Gentile Cliente,
Eni Plenitude La ringrazia per il tempo dedicatoci durante la telefonata.
 
Di seguito troverà il link al form di Verisure, dove potrà lasciare autonomamente i suoi dati per verificare la sua idoneità allo sconto. Sarà ricontattato da Verisure in un secondo momento.
<a href="{landing}">{landing}</a>
 
Grazie,
Eni Plenitude.
`,
};
 
function updateChannelFields() {
  const isSms = channelSelect.value === "sms";
 
  phoneField.hidden = !isSms;
  emailField.hidden = isSms;
  phoneInput.required = isSms;
  emailInput.required = !isSms;
}
 
function setStatus(message, type = "") {
  statusMessage.textContent = message;
  statusMessage.className = `status${type ? ` status--${type}` : ""}`;
}
 
function buildPayload(formData) {
  const channel = formData.get("channel");
  const message = notificationMessages[channel].replaceAll("{landing}", formData.get("landing")?.trim() || "");
  const commonData = {
    templateName: "ORDER_NOTIFICATION",
    placeholders: {
      name: formData.get("name").trim(),
      message: message,
    },
  };
 
  if (channel === "sms") {
    return {
      channel,
      body: {
        ...commonData,
        phone: formData.get("phone").trim(),
      },
    };
  }
 
  return {
    channel,
    body: {
      ...commonData,
      to: formData.get("email").trim(),
    },
  };
}
 
channelSelect.addEventListener("change", updateChannelFields);
 
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus("");
 
  if (!form.reportValidity()) {
    return;
  }
 
  const { channel, body } = buildPayload(new FormData(form));
  submitButton.disabled = true;
  submitButton.textContent = "Invio in corso...";
 
  try {
    const response = await fetch(endpoints[channel], {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
 
    if (!response.ok) {
      const details = await response.text();
      throw new Error(details || `Errore HTTP ${response.status}`);
    }
 
    setStatus(`${channel === "sms" ? "SMS" : "Email"} inviata con successo.`, "success");
    form.reset();
    updateChannelFields();
  } catch (error) {
    console.error(error);
    setStatus(
      `Invio non riuscito: ${error.message}. Verifica anche che il servizio consenta richieste dal browser (CORS).`,
      "error",
    );
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Invia notifica";
  }
});
 
updateChannelFields();

</script>