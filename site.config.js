// =====================================================================
//  Robin Hobbs Occupational Therapy — site settings
//  Edit this file, then push. Netlify rebuilds the site automatically.
//  (Locally: `npm run build` → output in dist/)
// =====================================================================
export default {
  // ── THE SWITCH ─────────────────────────────────────────────────────
  // false = pre-launch: "Opening early 2027" ribbon, "Join the List" CTAs, waitlist form
  // true  = open:       no ribbon, "Book a Session" CTAs, booking form
  LAUNCHED: false,

  // Ribbon shown while LAUNCHED is false
  openingText: 'Opening early 2027 in the Waterberg',

  // ── Practice details ───────────────────────────────────────────────
  name: 'Robin Hobbs Occupational Therapy',
  therapist: 'Robin Hobbs',
  hpcsa: 'OT 0125431',
  practiceNo: '',              // BHF practice number — leave '' until issued
  phone: '076 420 9017',       // shown on the site
  phoneIntl: '+27764209017',   // used for tel: and WhatsApp links
  whatsappMessage: 'Hi Robin, I found your website and would like to know more about Occupational Therapy.',
  email: '',                   // leave '' to hide email everywhere
  hours: 'Monday–Friday, 08:00–17:00',
  hoursShort: 'Mon–Fri · 08:00–17:00',
  areas: ['Modimolle', 'Bela-Bela', 'Mookgophong', 'Mokopane'],
  // Robin's rooms: the one place the address lives (home, contact, footer, About, FAQ, structured data).
  // "Get Directions" opens a Google Maps search for street + town (the room number confuses Maps).
  address: {
    room: 'Room 1',
    street: '2 Vos Street',
    town: 'Modimolle',
    province: 'Limpopo',
    postalCode: '',            // TODO: confirm with Robin, then fill in (shown in structured data only)
    af: { room: 'Kamer 1', street: 'Vos Straat 2' }, // how the address reads on the Afrikaans pages
  },
  languages: 'English · Afrikaans',
  payment: 'Cash practice · rates on request',

  // ── Web ────────────────────────────────────────────────────────────
  siteUrl: 'https://robinhobbsot.netlify.app', // change when the domain is connected

  // Used for Google's structured data (search results / maps)
  languageCodes: ['en', 'af'],
  openingHours: { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '17:00' },
};
