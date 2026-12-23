/**
 * The alkaline bottle's own copy.
 *
 * Catalogue product 1683 still carries text written for a water purifier
 * ("Life Go", 16 litres an hour, tanker water, a pink body), so its landing
 * page takes its words from here. Price, stock, photos and video still come
 * from the catalogue.
 *
 * Only facts we can stand behind belong here. Size, weight, filter life,
 * warranty and tested pH/TDS are left out until they are confirmed: add a row
 * to `specs` once they are.
 */
export const BOTTLE = {
  id: 1683,
  path: '/personalised-water-bottle',
  // The WhatsApp message typed in for the visitor on this page: the offer line
  // while the offer runs, the plain one after.
  whatsappOffer: "Hi! 🎉 I saw the 50% off New Year offer on the Alkaline Glass Bottle. I'd like to order one.",
  whatsappAsk: "Hi Doctor Fresh! 💧 I'm interested in the Alkaline Mineral Glass Bottle at ₹2,500. Is it available?",
  name: 'Alkaline Mineral Glass Bottle, 500 ml',
  tagline: 'Turns RO water into mineral-rich alkaline water, at your desk, at the gym or on the go.',
  description:
    'A 500 ml glass bottle with a built-in carbon and alkaline mineral filter. It adds calcium, magnesium, potassium and sodium back to RO or purified water.',
  // The MRP shown on this page, in place of the catalogue's. It must be the MRP
  // printed on the pack.
  mrp: 5000,
  // TEMPORARY: the price charged for the bottle, in place of the catalogue's.
  // Used on the page and at checkout. Set to null to go back to the catalogue price.
  priceOverride: 1,
  // Cash on delivery for this bottle: a parcel charge added to the order, and an
  // advance paid online to confirm it. The rest is collected on delivery.
  codCharge: 200,
  codAdvance: 500,
  // When the offer price really ends, e.g. '2026-12-31T22:00:00+05:30'. Shoppers
  // see a countdown to it, so the price must go up at that time. Null: no timer.
  offerEndsAt: '2026-12-31T23:59:59+05:30',
  // New Year wording shows until this moment, then the year-round wording.
  newYearUntil: '2027-02-01T00:00:00+05:30',
  // `image` is the position of the photo in the catalogue's image list.
  colours: [
    { id: 'blue', name: 'Ocean Blue', swatch: '#2f8fe0', image: 0 },
    { id: 'black', name: 'Midnight Black', swatch: '#1b1d1f', image: 1 },
  ],
  about: [
    'Your RO water is clean but stripped of minerals. The built-in filter reduces odour and adds calcium, magnesium, potassium and sodium back, so every sip tastes fresher.',
    'Fill it with RO or purified water. It is not meant for untreated tap or tanker water. There is nothing to install and it needs no electricity.',
  ],
  specs: [
    { label: 'Capacity', value: '500 ml' },
    { label: 'Body', value: 'Food-grade glass, BPA-free' },
    { label: 'Filter', value: 'Steel cartridge with carbon and alkaline mineral media' },
    { label: 'Minerals added', value: 'Calcium, magnesium, potassium, sodium' },
    { label: 'Colours', value: 'Ocean Blue, Midnight Black' },
    { label: 'Use with', value: 'RO or purified water only' },
    { label: 'Installation', value: 'None needed' },
    { label: 'Certifications', value: 'ISO, NSF, WQA' },
  ],
  faqs: [
    {
      question: 'What water should I fill it with?',
      answer: 'RO or purified water. The bottle adds minerals and raises the pH. It does not purify untreated tap or tanker water.',
    },
    {
      question: 'What does the filter do?',
      answer: 'The steel cartridge holds carbon, which reduces odour and improves taste, and alkaline media, which adds calcium, magnesium, potassium and sodium to the water.',
    },
    {
      question: 'Does it need installation or electricity?',
      answer: 'No. It is ready to use: fill it, let the water pass through the filter and drink.',
    },
    {
      question: 'Is cash on delivery available?',
      answer: 'Yes. You can pay cash on delivery, or pay online at checkout.',
    },
    {
      question: 'Which colours can I choose?',
      answer: 'Ocean Blue and Midnight Black. Pick one above the Buy Now button. You can also add one of each to your cart.',
    },
  ],
};

/** The bottle colour with this name, or null for anything else. */
export function bottleColour(productId, name) {
  if (Number(productId) !== BOTTLE.id) return null;
  return BOTTLE.colours.find((c) => c.name === name) || null;
}
