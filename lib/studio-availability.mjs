import { DateTime } from "luxon";
import { ZONE } from "./live-availability.ts";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const MONTHS = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
export const PUBLIC_LENGTHS = [60, 90, 120, 180, 240, 480];
const err = (text, action) => ({ kind: "message", text, action });

function dateFrom(q, now) {
  const iso = q.match(/\b(\d{4})[- ](\d{2})[- ](\d{2})\b/);
  const named = q.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/);
  const reverse = q.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\.?\s+(\d{4}))?\b/);
  const slash = q.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\b/);
  const weekday = q.match(/\b(?:(this|next) )?(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/);
  if (iso || named || reverse || slash) {
    if (slash && !iso && !named && !reverse && Number(slash[1]) <= 12 && Number(slash[2]) <= 12 && slash[1] !== slash[2]) {
      return err("Could you spell out the month and day, like December 3? I want to check the right date.");
    }
    const month = iso ? +iso[2] : named ? MONTHS.indexOf(named[1].slice(0,3))+1 : reverse ? MONTHS.indexOf(reverse[2].slice(0,3))+1 : +slash[1];
    const day = iso ? +iso[3] : named ? +named[2] : reverse ? +reverse[1] : +slash[2];
    const rawYear = iso?.[1] ?? named?.[3] ?? reverse?.[3] ?? slash?.[3];
    let year = rawYear ? +(rawYear.length === 2 ? "20" + rawYear : rawYear) : now.year;
    if (!rawYear && (month < now.month || (month === now.month && day < now.day))) year++;
    const parsed = DateTime.fromObject({year, month, day}, {zone:ZONE});
    return parsed.isValid ? parsed : err("Could you double-check the date? I couldn’t find that day on the calendar.");
  }
  if (/\b(?:day after tomorrow)\b/.test(q)) return now.startOf("day").plus({days:2});
  if (/\btomorrow\b/.test(q)) return now.startOf("day").plus({days:1});
  if (/\b(?:today|tonight)\b/.test(q)) return now.startOf("day");
  if (weekday) {
    let delta = (DAYS.indexOf(weekday[2].slice(0,3)) + 1 - now.weekday + 7) % 7;
    if (!delta && weekday[1] === "next") delta = 7;
    return now.startOf("day").plus({days:delta});
  }
  return null;
}

const period = /\b(?:next available|earliest available|next openings?|soonest|first available|any openings?|upcoming|next week|this weekend)\b/;
const anyTime = /\b(?:\d{1,2}(?::[0-5]\d)?\s*[ap]\.?m\.?|\d{1,2}:[0-5]\d|noon|midnight|(?:at|after|before|around)\s+\d{1,2})\b/;
export function hasStudioDate(q, now = DateTime.now().setZone(ZONE)) {
  return dateFrom(q, now.setZone(ZONE)) !== null || period.test(q);
}
export function hasStudioTime(q) { return anyTime.test(q); }

function timeFrom(q) {
  if (/\b(?:pst|pdt|pt|cst|cdt|ct|mst|mdt|mt|gmt|utc|london time|pacific time|central time|my time|local time)\b/.test(q)) {
    return err("The calendar uses New York time. What New York time should I check?");
  }
  const exact = q.match(/\b(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\.?\b/);
  if (exact) {
    const h = +exact[1], m = +(exact[2] || "0");
    if (!h || h > 12) return err("Could you confirm the start time, including a.m. or p.m.?");
    return (h % 12 + (exact[3] === "p" ? 12 : 0)) * 60 + m;
  }
  if (/\bnoon\b/.test(q)) return 720;
  if (/\bmidnight\b/.test(q)) return 0;
  const military = q.match(/\b(\d{1,2}):([0-5]\d)\b/);
  if (military && +military[1] <= 23 && (+military[1] === 0 || +military[1] > 12)) return +military[1]*60 + +military[2];
  if (military || /\b(?:at|around|by|from|after|before)\s+\d{1,2}(?!\d)(?!\s*(?:hours?|hrs?|h\b|minutes?|mins?))\b/.test(q)) {
    return err("What time should I check in New York time? Please include a.m. or p.m.");
  }
  return null;
}

export function availabilityRequest(q, requestedMinutes, now = DateTime.now().setZone(ZONE), previous) {
  const useNow = now.setZone(ZONE);
  let day = dateFrom(q, useNow);
  if (day?.kind === "message") return day;
  if (!day && previous?.day) day = DateTime.fromISO(previous.day,{zone:ZONE});
  if (day && day < useNow.startOf("day")) return err("That date has passed. What future date should I check?", "booking");
  if (day && day >= useNow.startOf("month").plus({months:6})) return err("The booking calendar only looks ahead up to six months. Email Ezra for a date farther out.", "contact");
  if (/\b(?:from\s+\d[^,]{0,32}\b(?:to|until)\s+\d|between\s+\d[^,]{0,32}\band\s+\d)\b/.test(q)) {
    return err("What start time and session length should I check? For example, 2 p.m. for two hours, New York time.");
  }
  const at = timeFrom(q);
  if (at?.kind === "message") return at;
  const qualifier = q.match(/\b(after|before)\s+(?:\d{1,2}(?::[0-5]\d)?\s*(?:[ap]\.?m\.?)?|noon|midnight)\b/)?.[1] ?? null;
  if (!qualifier && at !== null && at % 15 !== 0) return err("The calendar gives :00, :15, :30 and :45 start times. Which one should I check?", "booking");
  const minutes = requestedMinutes ?? previous?.minutes ?? 60;
  if (!PUBLIC_LENGTHS.includes(minutes)) return err("That session length isn’t available to check online. Email Ezra to confirm whether it fits.", "contact");
  let part = /\bmorning\b/.test(q) ? [0, 720] : /\bafternoon\b/.test(q) ? [720, 1020] : /\b(?:evening|tonight)\b/.test(q) ? [1020, 1440] : null;
  if (!part && previous && !hasStudioTime(q)) part = previous.part;
  if (at !== null && qualifier === "after") part = [at+1, 1440];
  else if (at !== null && qualifier === "before") part = [0, at];
  const exactTime = qualifier ? null : (at ?? (previous && !part ? previous.at : null) ?? null);
  const common = { at:exactTime, minutes, defaultLength:!requestedMinutes && (!previous || previous.defaultLength), part };
  if (day) return {kind:"lookup", day:day.toISODate(), month:day.toFormat("yyyy-MM"), ...common};

  let from = useNow.startOf("day");
  let count = 7;
  let scope = "the next seven days";
  if (/\bthis weekend\b/.test(q)) {
    from = from.plus({days:from.weekday===7 ? 0 : 6-from.weekday});
    count = from.weekday === 7 ? 1 : 2;
    scope = "this weekend";
  } else if (/\bnext week\b/.test(q)) {
    from = from.startOf("week").plus({weeks:1});
    scope = "next week";
  } else if (previous?.days) return {...previous,...common};
  const days = Array.from({length:count},(_,index) => from.plus({days:index}).toISODate());
  return {kind:"upcoming", days, scope, ...common};
}

/** Same 15-minute start calculation used by the public /book calendar. */
export function publicStarts(windows, date, minutes, now = DateTime.now().setZone(ZONE)) {
  const start = DateTime.fromISO(date, {zone:ZONE});
  const end = start.plus({days:1});
  const out = [];
  for (const w of windows) {
    const opens = DateTime.fromISO(w.start, {zone:ZONE}).setZone(ZONE);
    const closes = DateTime.fromISO(w.end, {zone:ZONE}).setZone(ZONE);
    if (!opens.isValid || !closes.isValid || closes <= opens) continue;
    let a = DateTime.max(opens, start, now.setZone(ZONE));
    a = a.startOf("minute").plus({minutes:a.second || a.millisecond ? 1 : 0});
    a = a.plus({minutes:(15-a.minute%15)%15});
    for (; a < end && a.plus({minutes}) <= closes; a=a.plus({minutes:15})) out.push(a);
  }
  return out;
}

function verifiedFeed(month, feed, now) {
  const dt = v => typeof v === "string" ? DateTime.fromISO(v, {zone:ZONE}).setZone(ZONE) : DateTime.invalid("missing");
  const first = dt(month+"-01");
  const end = first.plus({months:1});
  const expiry = dt(feed?.expiresAt);
  const checked = dt(feed?.checkedAt);
  return feed?.month === month && feed.timeZone === ZONE && expiry.isValid && expiry > now &&
      checked.isValid && checked <= now.plus({minutes:1}) && expiry > checked && expiry <= checked.plus({minutes:2}) &&
      dt(feed.start).toMillis() === first.toMillis() && dt(feed.end).toMillis() === end.toMillis() &&
      dt(feed.availableThrough).isValid && dt(feed.availableThrough) >= end && Array.isArray(feed.open) &&
      feed.open.every(w => w && dt(w.start).isValid && dt(w.end).isValid && dt(w.start) >= first && dt(w.end) <= end && dt(w.start) < dt(w.end));
}
const unavailable = () => err("I couldn’t verify any live openings right now, so I can’t tell you which times are open. Try again shortly, or email Ezra if you need a time now.", "contact");
const lengthLabel = minutes => minutes%60 ? `${minutes} minutes` : `${minutes/60} hour${minutes===60?"":"s"}`;
const clockMinutes = d => d.hour*60+d.minute;
const reservation = "New York time. Ezra confirms your request by email.";
const customLength = minutes => minutes !== 60 ? " Email Ezra to arrange the full session." : "";
const startTime = d => d.toFormat("h:mm a");

export function upcomingAvailabilityReply(request, feeds, now = DateTime.now().setZone(ZONE)) {
  const candidates = [];
  for (const day of request.days) {
    const month = day.slice(0,7);
    const feed = feeds?.[month];
    if (!verifiedFeed(month,feed,now)) return unavailable();
    let slots = publicStarts(feed.open, day, request.minutes, now);
    if (request.at !== null) slots = slots.filter(s => clockMinutes(s) === request.at);
    if (request.part) slots = slots.filter(s => clockMinutes(s) >= request.part[0] && clockMinutes(s) < request.part[1]);
    if (slots.length) candidates.push(request.at !== null || request.part ? slots[0] : slots.find(s => s.hour >= 9 && s.hour < 18) ?? slots[0]);
  }
  const length = lengthLabel(request.minutes);
  if (!candidates.length) return err(`I don’t see open starts for ${length} that match your request over ${request.scope}. What other date or time could work?`, "booking");
  const labels = candidates.slice(0,3).map(d=>d.toFormat("ccc, MMM d") + " at " + startTime(d));
  return err(`Open starts for ${length} over ${request.scope} include ${labels.join("; ")}. ${reservation}${customLength(request.minutes)}`, "booking");
}

export function availabilityReply(request, feed, now = DateTime.now().setZone(ZONE)) {
  if (request.kind === "message") return request;
  if (!verifiedFeed(request.month, feed, now)) return unavailable();
  const day = DateTime.fromISO(request.day,{zone:ZONE});
  const starts = publicStarts(feed.open, request.day, request.minutes, now);
  const label = day.toFormat("cccc, MMMM d");
  const length = lengthLabel(request.minutes);
  const min = clockMinutes;
  const t = startTime;
  const custom = customLength(request.minutes);
  const follow = request.defaultLength ? " Need a longer session? Tell me how long." : "";
  function nextDayOption() {
    for (let d = day.plus({days:1}); d.month === day.month && d.diff(day,"days").days <= 7; d = d.plus({days:1})) {
      let viable = publicStarts(feed.open, d.toISODate(), request.minutes, now);
      if (request.part) viable = viable.filter(s => min(s)>=request.part[0] && min(s)<request.part[1]);
      if (viable.length) {
        let best = viable.find(s => s.hour >= 9 && s.hour < 18) ?? viable[0];
        if (request.at !== null) best = viable.find(s=>min(s)===request.at) ?? best;
        return ` The next date I found is ${best.toFormat("cccc, MMMM d")} at ${t(best)}.`;
      }
    }
    return " What other day would work?";
  }
  if (request.at !== null) {
    const next = starts.find(d => min(d) === request.at);
    const desired = day.set({hour:Math.floor(request.at/60), minute: request.at%60});
    if (desired <= now) return err(`${t(desired)} on ${label} has already passed (New York time).`, "booking");
    if (next) return { ...err(`Yes, the calendar shows ${t(next)} on ${label} open for ${length}. ${reservation}${custom}${follow}`, "booking"), foundOpen: true };
    const closest = [...starts].sort((a,b) => Math.abs(min(a)-request.at)-Math.abs(min(b)-request.at))[0];
    const alt = closest ? ` The closest open start is ${t(closest)}.` : nextDayOption();
    return err(`The calendar doesn’t show ${t(desired)} on ${label} open for ${length}.${alt} ${reservation}${custom}`, "booking");
  }
  const filtered = request.part ? starts.filter(d => min(d)>=request.part[0] && min(d)<request.part[1]) : starts;
  if (!filtered.length) return err(`The calendar doesn’t show any open starts for ${length} ${request.part ? "in that part of the day " : ""}on ${label}.${nextDayOption()} All times are New York time.${custom}`, "booking");
  const groups = [];
  for (const start of filtered) {
    const last = groups.at(-1);
    if (last && start.toMillis()-last[1].toMillis()===15*60000 && min(start)-min(last[1])===15) last[1]=start;
    else groups.push([start,start]);
  }
  const listed = groups.slice(0,4).map(([a,b]) => a===b ? t(a) : `${t(a)}–${t(b)}`).join(", ");
  const extra = groups.length>4 ? " The booking page shows the rest." : "";
  return err(`Open starts on ${label} for ${length}: ${listed}${groups.some(([a,b])=>a!==b) ? " (every 15 minutes)" : ""}. ${reservation}${extra}${custom}${follow}`, "booking");
}
