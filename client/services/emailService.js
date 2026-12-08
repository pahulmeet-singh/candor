import emailjs from '@emailjs/browser';

// EmailJS sends the message straight from the browser to your inbox, using a template you create on emailjs.com.
// These three values are PUBLIC by design (they ship in the bundle); EmailJS protects your account with
// allowed-origin settings and rate limits, not by keeping them secret.
const config = {
  serviceId: process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
  templateId: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
  publicKey: process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
};

export const emailjsConfigured = Boolean(config.serviceId && config.templateId && config.publicKey);

export async function sendContactEmail(params) {
  if (!emailjsConfigured) throw new Error('The contact form is not set up yet. Add the VITE_EMAILJS_* values to client/.env.');
  try {
    return await emailjs.send(config.serviceId, config.templateId, params, {
      publicKey: config.publicKey,
      limitRate: { id: 'contact-form', throttle: 15_000 }, // at most one message every 15 seconds from this browser
    });
  } catch (error) {
    // EmailJS rejects with an EmailJSResponseStatus ({ status, text }) rather than an Error.
    const text = error?.text ?? error?.message ?? '';
    if (error?.status === 429 || /too many|limit/i.test(text)) throw new Error('You just sent a message. Please wait a few seconds before sending another.', { cause: error });
    throw new Error('Your message could not be sent. Please check your connection and try again.', { cause: error });
  }
}
