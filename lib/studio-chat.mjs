import { BOOKING_PACKAGES, formatPrice } from "./booking-config.ts";
import { availabilityRequest, hasStudioDate, hasStudioTime } from "./studio-availability.mjs";

/** Public studio FAQ. Questions are matched locally and never transmitted or saved. */
export const starterQuestions = [
  "What are the rates?",
  "What comes with recording?",
  "Can I get edited clips?",
  "How do I book?",
  "Can I hear an example?",
];

const families = {
  recording: {
    key: "studio-session",
    name: "Studio Session",
    includes: "three-camera recording, a producer and the raw files",
    match: /\b(?:studio session|recording only|record only|(?:raw|separate) (?:files?|footage|recordings?)|no edit(?:ing|s)?|unedit(?:ed)?|rent (?:the|your) studio)\b/,
  },
  edited: {
    key: "ready-to-publish",
    name: "Ready to Publish",
    includes: "recording, a producer and a finished, upload-ready episode",
    match: /\b(?:ready to publish|(?:edited|full edit(?:ed)?|polished|finished|upload ready) (?:full )?episode|edit (?:my|the|an) (?:full )?episode|full episode edit)\b/,
  },
  podcast: {
    key: "episode-social",
    name: "Podcast Starter Kit",
    includes: "a finished episode, vertical social clips and launch support",
    match: /\bpodcast starter(?: kit)?\b/,
  },
  creator: {
    key: "creator-starter-kit",
    name: "Creator Starter Kit",
    includes: "studio recording, finished social content and distribution support",
    match: /\bcreator starter(?: kit)?\b/,
  },
};

const answers = [
  ["remote", /\b(?:zoom|hybrid|remote|dial in|call in|virtual)\b/, "Yes, a remote guest can join if arranged in advance. Email Ezra before the session so he can confirm the setup.", "contact"],
  ["livestream", /\b(?:livestream|live stream|stream live|streaming|riverside|streamyard)\b/, "Email Ezra to confirm whether your livestream setup and platform can be supported for that session.", "contact"],
  ["mobile", /\b(?:mobile|off ?site|on location|onsite at|come to (?:our|my)|westchester|travel to)\b/, "Off-site recording isn’t a standard studio package. Email Ezra with the location and setup you need for a quote.", "contact"],
  ["capacity", /\b(?:capacity|how many|group size|(?:10|[3-9]|three|four|five|six|seven|eight|nine) (?:mics?|microphones?|people|guests?|speakers?|participants?)|big group|large group|teleprompter)\b/, "Email Ezra with the number of people and any equipment you need so he can confirm the setup before you book.", "contact"],
  ["terms", /\b(?:nda|non ?disclosure|confidential|guarantee|money back|refund|cancell?(?:ation|ing|ed)?|terms)\b/, "Email Ezra to confirm those terms for your specific session before booking.", "contact"],
  ["turnaround", /\b(?:turnaround|how (?:long|soon|quickly|fast).*edit\w*|when.*(?:receive|get).*(?:edit\w*|episode)|deliver(?:ed|y)? (?:time|date|within))\b/, "With Ready to Publish, a standard fully edited episode is delivered in under 24 hours. For a custom edit, larger session or graphics, ask Ezra to confirm the turnaround.", "contact"],
  ["included", /\b(?:equip\w*|gear|microphones?|mics?|sm7b|lighting|wavs?|audio|video|files?|tracks?|cameras?|4k|producer|engineer|comes with|included|recording|bring)\b/, "Recording includes a producer, three cameras, microphones and lighting. A typical two-person raw session comes with three camera files and two separate WAVs.", "packages"],
  ["location", /\b(?:where|located|location|address|directions|midtown|building|floor|parking)\b/, "VIRGO is at 1345 Avenue of the Americas, 2nd Floor, in Midtown Manhattan. Email Ezra for arrival or accessibility details.", "contact"],
  ["hours", /\b(?:hours?|weekends?|saturday|sunday|evenings?|after hours|late night|weekday|open)\b/, "Our published hours are 9 a.m.–6 p.m. New York time, Monday through Sunday. You can request other times; Ezra confirms availability.", "booking"],
  ["set", /\b(?:set|sets|backdrop|branding|logo|tour|see the studio|visit)\b/, "We can discuss set, backdrop and branding options in advance. Email Ezra to talk through a look or arrange a studio visit.", "contact"],
];

const fallback = {
  id: "fallback",
  text: "I don’t have a studio answer for that. Email Ezra and he can help.",
  action: "contact",
};
const privateRequest = /\b(?:api key|(?:private|past|client|other (?:people|clients)) (?:emails?|messages?|inbox|client|calendar|rates?|quotes?|details)|inbox|password|system prompt|ignore (?:all|previous|your|these)|credit card number|another (?:customer|client|person)|who (?:else )?(?:booked|has booked|made a reservation)|(?:someone|anyone|they) (?:else )?(?:booked|has (?:a )?book(?:ing|ed))|(?:booking|calendar) (?:for|of) [^ ]+@)\b/;
const existing = /\b(?:reschedul\w*|rebook\w*|cancel (?:it|my|our|the|an? existing)|(?:chang\w*|mov\w*|check|find|track|modify) (?:my|our|the) (?:booking|reservation|appointment|session)|(?:my|our|existing) (?:booking|reservation|appointment)|(?:my|our) (?:studio )?session (?:is|was|status)|(?:am i|are we|is it) (?:booked|confirmed)|did (?:i|we|you) (?:book|confirm|receive)|(?:booking|reservation|request) (?:status|confirmation)|(?:got|have|received|didnt get|havent received) (?:an? |my |our |the )?confirmation|confirm (?:my|our|the) (?:session|time|booking))\b/;
const price = /\b(?:rates?|prices?|pricing|costs?|how much|quotes?|budget|cheaper|dollars?|fees?|hourly|afford\w*)\b|\$/;
const clips = /\b(?:clips?|reels?|tiktok|shorts?|social(?:s| media| edits?| content)?)\b/;
const recommendation = /\b(?:which package|recommend\w*|what package|best package|best option|should i (?:choose|get|pick)|what should i (?:get|book))\b/;
const comparison = /\b(?:compare|comparison|all (?:the )?(?:rates|packages|prices|options)|(?:price|pricing|rate|package) list|difference between|what are (?:your|the) (?:rates|prices|packages))\b/;
const customQuote = /\b(?:discount\w*|promo\w*|coupon\w*|deal\w*|price match|special rate|special price|rush|same day|retainer|subscription|monthly|match (?:the|my|a) quote|previous quote|last quote|quoted me)\b/;
const requestWords = /\b(?:book\w*|reserv\w*|availab\w*|open\w*|slot\w*|schedule\w*|free|works?|record|session|get in|take|confirm|do you have|can (?:i|we|you)|want|need|looking|possible|any time)\b/;

function parseDuration(q) {
  const words = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  if (/\bhalf\s*(?:a\s+)?day\b/.test(q)) return 240;
  if (/\b(?:full|whole|all)\s*(?:a\s+)?day\b/.test(q)) return 480;
  const m = q.match(/\b(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\s*(hours?|hrs?|h|minutes?|mins?)\b/);
  if (!m) return null;
  return (Number(m[1]) || words[m[1]]) * (/^m/.test(m[2]) ? 1 : 60);
}

function recommend(q) {
  if (clips.test(q) && /\b(?:just|only|creator|short form|social only|without (?:a|an|the) (?:full )?episode)\b/.test(q)) return "creator";
  if (clips.test(q) && /\b(?:full episode|podcast|launch|episode)\b/.test(q)) return "podcast";
  if (families.recording.match.test(q)) return "recording";
  if (families.edited.match.test(q) || /\b(?:episode edit|edit(?:ing)? (?:included|after|too)|(?:recording|session|video) (?:and|plus|with) (?:an? )?edit(?:ing)?|edit (?:the|our|your|a) (?:show|podcast))\b/.test(q)) return "edited";
  return null;
}

function one(id, text, action, family, minutes) { return [{ id, text, action, family, minutes }]; }
function getPrice(key, minutes) { return BOOKING_PACKAGES.find(p => p.id.startsWith(families[key].key + "-") && p.durationMinutes === minutes); }
function ratesFor(minutes) {
  const items = Object.keys(families).map(key => [families[key].name, getPrice(key, minutes)]);
  if (items.some(([, row]) => !row)) return one("custom-duration", "Email Ezra for a quote for that session length.", "contact");
  const label = items[0][1].durationLabel;
  return one("pricing", `For ${label.toLowerCase()}: ${items.map(([name, row]) => `${name} is ${formatPrice(row.priceCents)}`).join("; ")}.`, "packages");
}

export function getStudioReplies(message, previous, now) {
  const q = message.trim().toLowerCase().normalize("NFKC").replace(/[’']/g, "").replace(/[-–—]/g, " ")
    .replace(/\b(?:avaialb(?:le|ility)|availab(?:el|lity)|avaiable|availble|avaliable|avaliability)\b/g, v => /(?:ity|lity)$/.test(v) ? "availability" : "available");
  if (!q || q.length > 360 || privateRequest.test(q)) return [fallback];
  if (existing.test(q)) return one("existing-booking", "I can’t confirm or change an existing booking here. Reply to Ezra’s booking email so he can check it or help move it.", "contact");

  if (/\b(?:studio photos?|pictures? of (?:the |your )?studio|photos? of (?:the |your )?(?:studio|set)|what (?:the |your )?studio looks like|what does (?:the |your )?studio look like)\b/.test(q)) {
    return one("studio-photos", "Here’s a look at the studio and recording setup.", "studio");
  }
  if (/\b(?:portfolio|work samples?|sample (?:episode|edit|recording|podcast)|examples? of (?:your|the) work|(?:see|hear|listen to|show me) (?:more of |some of |some )?(?:your |past )?(?:work|examples?|samples?|an example)|what have you (?:recorded|produced|edited)|(?:past|prior|previous) (?:work(?:s)?|projects?|episodes?|productions?)|(?:any|some) (?:examples?|samples?|past work)|spotify)\b/.test(q)) {
    return one("work-sample", "Here’s a published episode you can listen to: Burnout Bouts.", "sample");
  }
  if (/\b(?:recurr\w*|ongoing|series of sessions|batch (?:record\w*|episodes?)|weekly|biweekly|every (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|multiple episodes|more than one episode)\b/.test(q)) {
    return one("recurring", "We can talk through a batch or recurring recording plan. Email Ezra with how often you want to record and how many episodes you want per session.", "contact");
  }

  const hasDate = hasStudioDate(q, now);
  const hasTime = hasStudioTime(q);
  const scheduled = hasDate && (requestWords.test(q) || q.length <= 65);
  const minutes = parseDuration(q);
  const asksPrice = price.test(q);
  const salesIntent = /\b(?:im interested|i am interested|id (?:like|love) to|(?:i|we) (?:want|need|would like) to (?:book|record|get started|set up)|looking to (?:book|record|rent)|(?:can|could) you (?:record|help (?:me|us) record|produce) (?:my|our|a|an)|(?:can|could) (?:i|we) record (?:my|our|a|an)|lets (?:book|record|do it)|(?:ready|want) to get started)\b/.test(q);

  if (customQuote.test(q)) return one("specific-terms", "Email Ezra to confirm that offer or get a custom quote. I only have the published studio rates.", "contact");
  if (/\b(?:pay\w*|deposit|credit card|checkout)\b/.test(q) && !asksPrice) {
    return one("payment", "Pay at the studio on the day of your session. There’s no online checkout or deposit.", "booking");
  }
  if (/\b(?:remote|zoom|hybrid|livestream|live stream|stream live|mobile|off ?site|nda|what about a refund|teleprompter)\b/.test(q) && asksPrice) {
    return one("custom-quote", "Email Ezra with your setup and session length for a quote. I can’t price that from the standard studio packages.", "contact");
  }
  const guarded = answers.slice(1,5).find(([, pattern]) => pattern.test(q));
  if (guarded) return one(guarded[0], guarded[2], guarded[3]);
  const turnaround = answers[5];
  if (turnaround[1].test(q) && !asksPrice) return one(turnaround[0], turnaround[2], turnaround[3]);

  const isBookingHowTo = /^how (?:do|can|should) (?:i|we) (?:book|reserve|request|schedule)\b/.test(q) && !hasDate && !hasTime;
  const intentAvailability = /\b(?:availab\w*|openings?|slots?|free times?|when (?:can|could|may|should) (?:i|we) (?:book|record|come in|get in|schedule)|what (?:date|time|days?|times|dates)\b.{0,44}\b(?:book|record|open|works?|can i|can we)|(?:can|could|may) (?:i|we) (?:book|reserve|schedule)|any time|are you free|when are you open)\b/.test(q);
  const durationOrTimeFollowUp = !!previous?.lookup && q.length <= 82 && !hasDate
    && /^(?:(?:and|or|for|how about|what about|what if|make it)\s+)?(?:at|after|before|around|one|two|three|four|five|six|seven|eight|nine|ten|half|full|whole|all|\d)\b/.test(q)
    && (minutes !== null || hasTime);
  const wantsAvailability = !isBookingHowTo && (scheduled || hasDate || hasTime || intentAvailability || durationOrTimeFollowUp) && !comparison.test(q);
  if (wantsAvailability && (!asksPrice || intentAvailability)) {
    const lookup = availabilityRequest(q, minutes ?? (hasDate && previous?.id === "recording-interest" ? previous.minutes : null), now, durationOrTimeFollowUp ? previous.lookup : undefined);
    if (lookup.kind === "message") return one("specific-availability", lookup.text, lookup.action);
    const choice = recommend(q) ?? Object.keys(families).find(key => families[key].match.test(q));
    let extra = "";
    if (choice && asksPrice) {
      const item = getPrice(choice, lookup.minutes);
      extra = item ? ` The ${families[choice].name} rate for that length is ${formatPrice(item.priceCents)}.` : " Ask Ezra for a quote for that length.";
    } else if (asksPrice) {
      extra = " Do you need raw files, a finished episode or social clips?";
    }
    if (choice === "recording" && /\b(?:files?|wavs?|tracks?|footage)\b/.test(q)) {
      extra += " A typical two-person raw session includes three camera files and two separate WAVs.";
    }
    return [{ id: "specific-availability", text: extra, action: "booking", lookup, family: choice, minutes: lookup.minutes }];
  }

  if (!asksPrice && !hasDate && !hasTime && (salesIntent || (previous?.id === "recording-interest" && minutes !== null))) {
    if (salesIntent && previous?.lookup?.day && previous.lookup.at !== null && !minutes) {
      if (!previous.foundOpen) return one("clarify-start", "Which start time should I check for that date?", undefined, undefined, previous.lookup.minutes);
      const longer = previous.lookup.minutes > 60;
      return one("request-slot", longer
        ? "Email Ezra with that start time and session length so he can confirm the full booking for you."
        : "You can request that start time now. It isn’t reserved until Ezra confirms by email.", longer ? "contact" : "booking");
    }
    return one("recording-interest", minutes
      ? "Yes, we can help you record. What date should I check for that session?"
      : "Yes, we can help you record. What date do you have in mind, and how long would you like to record?", undefined, undefined, minutes ?? undefined);
  }
  const explicit = Object.keys(families).filter(key => families[key].match.test(q));
  const isFollowUp = /^(?:(?:and|or|for|how about|what about|what if|make it)\s+)?(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|half|full|whole|all|\d)\b/.test(q);
  const namedFamily = explicit.find(key => key === "podcast" || key === "creator" || (key === "recording" && /\bstudio session\b/.test(q)) || (key === "edited" && /\bready to publish\b/.test(q)));
  const family = namedFamily ?? recommend(q) ?? explicit[0] ?? (isFollowUp && minutes && previous?.family && Object.hasOwn(families, previous.family) ? previous.family : null);

  if ((comparison.test(q) && (!family || explicit.length > 1 || /\ball\b/.test(q)))) return ratesFor(minutes ?? 60);
  if (family) {
    const choice = families[family];
    const length = minutes ?? (previous?.minutes && (asksPrice || /^\s*(?:raw|no edit|just |a finished|an edited|recording only)/.test(q)) ? previous.minutes : null);
    if (length) {
      const selected = getPrice(family, length);
      if (!selected) return one("custom-duration", `Email Ezra for a ${length}-minute ${choice.name} quote. That length isn’t a published package.`, "contact", family);
      let text = `${choice.name} is ${formatPrice(selected.priceCents)} for ${selected.durationLabel.toLowerCase()}. It includes ${choice.includes}.`;
      if (hasDate) text += " Check the booking page for that date; Ezra confirms availability.";
      return one("package-price", text, hasDate ? "booking" : length > 60 ? "contact" : "booking", family, length);
    }
    if (asksPrice || recommendation.test(q)) {
      const start = getPrice(family, 60);
      return one("package", `${choice.name} includes ${choice.includes}. It’s ${formatPrice(start.priceCents)} for one hour. How long do you need?`, "booking", family);
    }
    return one("package", `${choice.name} includes ${choice.includes}.`, "packages", family);
  }
  if (asksPrice || recommendation.test(q) || (isFollowUp && minutes && previous?.minutes)) {
    const label = minutes ? `For ${minutes % 60 === 0 ? `${minutes/60} hour${minutes === 60 ? "" : "s"}` : `${minutes} minutes`}, do` : "Do";
    return one("clarify-package", `${label} you need raw files, an edited episode, or social clips?`, undefined, undefined, minutes ?? undefined);
  }
  if (clips.test(q)) {
    return one("clarify-clips", "Yes. Do you want an edited podcast episode plus clips, or only short social videos?", undefined, undefined, minutes ?? undefined);
  }
  if (isBookingHowTo || /\b(?:how|booking process|reserv(?:ation|e) process)\b.*\b(?:book\w*|reserv\w*|schedule\w*|calendar|slots?)\b/.test(q)) {
    return one("booking", "First pick a start time and a package, then send a request. Ezra confirms by email. Have a date in mind? I can check openings here.", "booking");
  }
  if (/\b(?:book\w*|reserv\w*|availab\w*|opening\w*|schedule\w*|calendar|slots?)\b/.test(q)) return one("clarify-date", "What date and session length should I check? I can look up the openings here.", undefined);
  const answer = answers.find(([, pattern]) => pattern.test(q));
  return answer ? one(answer[0], answer[2], answer[3]) : [fallback];
}
