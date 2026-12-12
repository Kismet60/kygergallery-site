/**
 * KygerGallery settings.
 */
window.KYGER = {
  /* Live site address, with https and no slash at the end. */
  siteUrl: "https://kygergallery.com",

  /* Guest book on a visitor's first page. FormSubmit emails each signature here.
     Use the ajax address. Alma confirms the FormSubmit email once. */
  welcomeEndpoint: "https://formsubmit.co/ajax/alma@kygergallery.com",

  /* Contact page form. FormSubmit emails each inquiry here, the same way as the Guest Book. */
  contactEndpoint: "https://formsubmit.co/ajax/alma@kygergallery.com",

  /* Inbox shown wherever prints are offered, and used if the contact form cannot be sent. */
  contactEmail: "alma@kygergallery.com",

  /* Alma's phone. A 10-digit number is shown as (435) 354-3184 and linked as tel:+1...
     Leave YOUR_PHONE here and the phone line stays hidden. */
  contactPhone: "435-354-3184",

  /* PayPal Standard Buy Now. Change business here only — every buy form reads this.
     deliveryNote is shown beside each buy form and sent as the PayPal Note the buyer sees at checkout.
     payeeNote is the short line under that note. It is not sent to PayPal.
     meUrl is Alma's direct PayPal link, shown under that line and in the footer. */
  paypal: {
    business: "alma@kygergallery.com",
    currency: "USD",
    shipping: "8.45",
    deliveryNote: "Please allow 10 to 14 business days to receive your print. A tracking number will be emailed to you once it ships, so you can follow your print on its way to you.",
    payeeNote: "Payments go to Alma Adams through PayPal.",
    meUrl: "https://paypal.me/AlmaASales",
    sizes: [
      { id: "8x10", label: "8×10", amount: "50.00" },
      { id: "11x14", label: "11×14", amount: "68.00" },
      { id: "16x20", label: "16×20", amount: "89.00" },
      { id: "16x20-canvas", label: "16×20 canvas", amount: "110.00", requires: "16x20" }
    ]
  }
};
