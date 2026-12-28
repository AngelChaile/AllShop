import './menu.js';

const form = document.querySelector('#contact-form');
const result = form.querySelector('[role=status]');
const submit = form.querySelector('button');
form.onsubmit = async event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  if (!fields.message.trim()) {
    result.textContent = 'Escribí tu consulta antes de enviar.';
    form.elements.message.focus();
    return;
  }
  submit.disabled = true;
  result.textContent = 'Enviando…';
  try {
    const response = await fetch(form.action.replace('.co/', '.co/ajax/'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(fields),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok || String((await response.json()).success) !== 'true') throw new Error();
    result.textContent = 'Recibimos tu consulta. ¡Gracias por escribirnos!';
    form.reset();
  } catch {
    result.textContent = 'No pudimos confirmar el envío. Probá otra vez o escribinos por WhatsApp.';
  } finally {
    submit.disabled = false;
  }
};
