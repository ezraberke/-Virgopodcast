import { BOOKING_PACKAGES, formatPrice } from "./booking-config.ts";

/** Public studio FAQ. Keep replies aligned with the homepage and /book. No customer data. */
export const starterQuestions = [
  "What are the rates?",
  "What comes with recording?",
  "Can I get edited clips?",
  "How do I book?",
];

const oneHourRates = BOOKING_PACKAGES.filter(({ durationMinutes }) => durationMinutes === 60).map(({ priceCents }) => formatPrice(priceCents));
const [studioPrice, editPrice, podcastPrice, creatorPrice] = oneHourRates;
const starterPrices = podcastPrice === creatorPrice
  ? `the Podcast Starter Kit and Creator Starter Kit are each ${podcastPrice}`
  : `the Podcast Starter Kit is ${podcastPrice}, and the Creator Starter Kit is ${creatorPrice}`;

const answers = [
  {
    id: "specific-terms",
    match: /\b(?:discount\w*|promo\w*|promotion\w*|coupon\w*|deal\w*|price match|special rate|special price|rush|same day|retainer|subscription|monthly|match (?:the|my|a) quote|previous quote|last quote|quoted me)\b/,
    text: "Published packages are listed on the site. Email Ezra for a current promotion, a custom quote or confirmation of terms for your particular session.",
    action: "contact",
  },
  {
    id: "custom",
    match: /\b(?:livestream|live stream|stream live|streaming|riverside|streamyard|zoom|hybrid|remote|dial in|call in|virtual|mobile|off ?site|on location|onsite at|come to (?:our|my)|westchester|travel to|nda|non ?disclosure|confidential|capacity|how many|group size|(?:[3-9]|three|four|five|six|seven|eight|nine) (?:mics?|microphones?|people|guests?|speakers?|participants?)|big group|large group|teleprompter|guarantee|money back|refund|cancell?(?:ation|ing|ed)?)\b/,
    text: "Remote guests can be arranged in advance. For livestreams, off-site recording, bigger groups, special equipment, NDAs or other custom needs, email Ezra so he can confirm the setup, terms and quote before you book.",
    action: "contact",
  },
  {
    id: "booking",
    match: /\b(?:book\w*|reserv\w*|confirm\w*|availab\w*|opening\w*|schedule\w*|calendar|slots?|deposit|pay\w*|charge my card)\b/,
    text: "Choose a preferred date, time and package on the booking page. It’s a request, not a reservation, until Ezra confirms by email. Payment is on site the day of your session; there’s no online payment or deposit. For longer sessions, contact Ezra to arrange the full time.",
    action: "booking",
  },
  {
    id: "pricing",
    match: /\b(?:rates?|prices?|pricing|costs?|how much|quotes?|budget|packages?|cheaper|dollars?|fee\w*|hourly)\b|\$/,
    text: `For one hour: Studio Session is ${studioPrice}, Ready to Publish is ${editPrice}, and ${starterPrices}. Recording and producer support are included; the packages differ in editing, clips and launch support. The site lists longer-session prices separately. Email Ezra for custom work.`,
    action: "packages",
  },
  {
    id: "editing",
    match: /\b(?:edit\w*|clips?|reels?|tiktok|shorts?|polished|post.production|publish\w*|captions?|deliver\w*|turnaround|ready|socials?|distribution)\b/,
    text: "Studio Session is recording and raw files. Ready to Publish includes a finished episode; the site lists delivery in under 24 hours for that package, with custom work on a separate timeline. The Starter Kits include social content and launch or distribution support. Ask Ezra to confirm the exact edits, clips and delivery date for your session.",
    action: "packages",
  },
  {
    id: "recording",
    match: /\b(?:equip\w*|gear|microphones?|mics?|sm7b|lighting|raw|wavs?|audio|video|files?|tracks?|cameras?|4k|producer|engineer|comes with|included|recording|bring)\b/,
    text: "A recording session includes a producer, three-camera video, microphones, lighting and separate audio tracks. For a typical two-person raw session, that means three camera files and two separate WAV files. Bring your topic, notes and any brand assets you want to use.",
    action: "packages",
  },
  {
    id: "location",
    match: /\b(?:where|located|location|address|directions|midtown|building|floor|parking)\b/,
    text: "VIRGO Podcast Studio is at 1345 Avenue of the Americas, 2nd Floor, in Midtown Manhattan. Email Ezra if you need arrival or accessibility details.",
    action: "contact",
  },
  {
    id: "hours",
    match: /\b(?:hours?|weekends?|saturday|sunday|evenings?|after hours|late night|weekday|open)\b/,
    text: "Published studio hours are 9 a.m.–6 p.m. New York time, Monday through Sunday. You can request evening or other times through the booking page; Ezra confirms what’s possible.",
    action: "booking",
  },
  {
    id: "set",
    match: /\b(?:set|sets|backdrop|branding|logo|tour|see the studio|visit)\b/,
    text: "We can discuss set, backdrop and branding options ahead of the session. Email Ezra if you’d like to see the studio or talk through the look you have in mind.",
    action: "contact",
  },
];

const fallback = {
  id: "fallback",
  text: "I don’t have a studio answer for that. Email Ezra for a specific question or use the booking page to request a time.",
  action: "contact",
};

export function getStudioReplies(message) {
  const normalized = message.trim().toLowerCase().normalize("NFKC").replace(/[’']/g, "").replace(/[-–—]/g, " ");
  if (normalized.length > 360 || !normalized || /\b(?:api key|(?:private|past|client|other (?:people|clients)) (?:emails?|messages?|inbox|client|calendar|rates?|quotes?|details)|inbox|password|system prompt|ignore (?:all|previous|your|these)|credit card number)\b/.test(normalized)) return [fallback];
  const matches = answers.filter(({ match }) => match.test(normalized));
  if (!matches.length) return [fallback];
  return matches.slice(0, 2).map(({ id, text, action }) => ({ id, text, action }));
}
