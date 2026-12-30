/**
 * The text the owner pastes into Google Apps Script, in their own Google account. It finds payment mails there and hands them to the hub.
 * Which mails may leave the mailbox is written in the text itself, so nothing on the server can widen it.
 * The template is raw, so every backslash arrives as it stands here. Don't use a backtick in it.
 */
export const script = (hub, code) => String.raw`// Finds payment mails in your Gmail and hands them to your own dashboard, every 5 minutes.
// It only reads. It never sends, changes or deletes a mail.
// To begin, choose "start" in the box at the top and press Run, once. To end it, press Disconnect on your dashboard.
const HUB = ${JSON.stringify(hub)}, CODE = ${JSON.stringify(code)};
// A mail is only handed over when it has an amount and one of these words in it.
const WORDS = 'pay paid payment payments debit debited credit credited deducted charged spent received withdrawn withdrawal deposit deposited transferred transaction transactions txn upi neft imps rtgs card purchase order orders booking booked bill invoice receipt refund refunded reversed recharge renewed subscription premium sip fare trip donation';
const WORD = new RegExp('\\b(?:' + WORDS.replace(/ /g, '|') + ')\\b', 'i');
const AMOUNT = /(?:[₹₨$€£]|\b(?:rs|inr|rupees?|usd|eur|gbp|aed|sgd|aud|cad|jpy|thb|lkr|myr|idr))[\s.:*)-]{0,4}\d|\d\s*(?:₹|\/-|(?:rs|inr|rupees|usd|eur|gbp|aed|sgd|aud|cad)\b)|\((?:₹|rs\.?|inr)\)|\b(?:debited|credited) (?:by|with|for) \d|\b(?:total|amount|amt|paid|received|payable|fare)\b\D{0,30}(?:\d+\.\d\d?|\d{1,3}(?:,\d\d+)+)(?![\d\/-])/i;
// Never handed over: what people write to each other, and mails with a code, a password reset or news about signing in. A warning like "never share your OTP" is fine.
const PEOPLE = /@(?:gmail|googlemail|yahoo|ymail|outlook|hotmail|live|icloud|me|proton(?:mail)?|rediffmail|zoho(?:mail)?|aol|googlegroups)\./i;
const SUBJECT = /^\s*(?:re|fwd?)\s*:|password|\bverif(?:y|ication)\b|\blog(?:ged)?.?in\b|\bsign(?:ed)?.?in\b|authenticat/i;
const CODES = /\bo\.?t\.?ps?\b|\b(?:one.?time|single.?use).?(?:pass|pin|code)|\bpass(?:code|phrase)|\b(?:verification|security|authenticat\w+|access|activation|recovery|backup|log.?in|sign.?in|secret|2fa) (?:code|pin|key)s?\b|\bcode to (?:sign|log|verify|confirm|approve|continue)|\btemporary (?:password|pin)\b/i;
const GIVEN = /\b(?:enter|type|use|here|below|sent)\b|\b(?:codes?|pin|password|passcode|otp|key) ?(?:is\b|are\b|[:=]|[–-] )(?! ?(?:required|needed|asked|verified|private))|[:–-]\s*(?:[a-z]*\d[a-z\d]*\W*)?$/i, RESET = /\bpassword reset|\breset\w* (?:\w+ ){0,3}password/i;
const WARNING = /\b(?:never|not|anyone|nobody|beware|fraud\w*|phish\w*|scam\w*|without|confidential|keep|protect|avoid|refrain)\b|n['’]t\b/i;
// When a mail speaks of codes, every number of 4 to 8 digits in it becomes 0000, unless it is an amount, part of a date or a phone number, the end of a card number, or counts something like an order.
const SPEAKS = /\b(?:codes?|[mt]?-?pins?|o\.?t\.?ps?|pass(?:word|code|phrase)s?|pwd|cvv|verif\w*|authentic\w*|log.?in|sign.?in|keys?)\b/i;
const KNOWN = /(?:[₹₨$€£]|\b(?:rs|inr|usd|eur|gbp|aed|sgd|(?:debited|credited) (?:by|with|for)))[\s.:)-]{0,4}$|\bending(?: in| with|:)?\s{1,2}$|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\W{1,3}(?:\d\d?(?:st|nd|rd|th)?\W{1,2})?$|\b(?:call|sms \w*bl\w*|18[06]0)\b(?:[\d +()-]|\b(?:us|at|on|to)\b)*$/i;
const COUNTS = /\b(?:order|application|trip|invoice|receipt|booking|transaction|txn|bill|ref\w*|ticket|policy|consumer|customer|account|a\/c|card|total|paid|amount|amt|payable|price|fare)\b(?!\.\n)(?:[^\w\n]|\b(?:id|nos?|number|ref|is|was|in|with|of|by|for)\b){0,9}\n{0,2}[^\w\n]{0,3}$/i;
const BEGAN = Date.now(), MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, store = PropertiesService.getScriptProperties();

function start() {
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL); // asks again if a box was left empty
  const answer = post_('/pair', { code: CODE });
  if (answer.status === 200) store.setProperty('key', JSON.parse(answer.text).key);
  else if (!store.getProperty('key')) throw new Error(answer.status === 403 ? 'This copy is too old or was used before. Copy the script from your dashboard again.' : 'Your dashboard did not answer. Press Run again in a minute.');
  clear_(); ScriptApp.newTrigger('check').timeBased().everyMinutes(5).create(); // instead of any older one
  Logger.log('It is set up and looks for payment mails every 5 minutes, also when this page is closed. The first look can take a few minutes.');
  store.deleteProperty('down'); check();
}

function check() {
  const key = store.getProperty('key'); if (!key) return Logger.log('To begin, choose "start" in the box at the top and press Run.');
  if (!LockService.getScriptLock().tryLock(1000)) return; // never two looks at once
  try { look_(key); } catch (e) { Logger.log('This look stopped early. The next one is in 5 minutes. ' + e.message); }
}

function look_(key) {
  // "down" is since when the dashboard has not taken what it was handed. It is asked first then, so no mail is opened for nothing. After an hour that happens only every half hour, because Google gives a script 90 minutes a day.
  const now = Date.now(), down = Number(store.getProperty('down')), away = down ? now - down : 0, half = new Date(now).getMinutes() % 30 < 5;
  if (away > HOUR && !half) return;
  if (down && send_([], key) > 400) return;
  // The first look goes back to the first day of last month, also when it takes until the next month. Once a day the last three days are looked at again, for mail that turned up late or was in spam at first.
  const today = new Date(now).toDateString(), india = new Date(now + 330 * MINUTE), saved = (name) => (store.getProperty(name) || '-').split(' ').slice(1), line = (ids) => '-' + ids.map((id) => ' ' + id).join('');
  const seen = saved('older').concat(saved('seen')), later = new Set(saved('later')), held = []; // Google keeps only so much in one place, so what was seen is in two
  const save = () => store.setProperties({ from: String(from), older: line(seen.slice(-900, -450)), seen: line(seen.slice(-450)), later: line(Array.from(later)), day: today, ...(held.length ? {} : { down: '0' }) });
  let from = Number(store.getProperty('from')), single = down ? 40 : 0;
  if (!from) { from = Date.UTC(india.getUTCFullYear(), india.getUTCMonth() - 1, 1) - 330 * MINUTE; save(); } else if (store.getProperty('day') !== today) from = Math.min(from, now - 3 * DAY);
  const late = () => { if (Date.now() - BEGAN < 3 * MINUTE) return false; save(); Logger.log('There is more to read. It goes on by itself in a few minutes.'); return true; }; // Google ends a script after 6 minutes
  // Gmail searches by when a mail came, but a mail may only tell when it was written. That can be hours apart, so a search reaches further on both sides.
  const find = (at, to) => { const more = Math.max(1000, Math.min(DAY, to - at) / 4); return GmailApp.search('{' + WORDS + '} -in:sent -in:drafts -in:spam -in:trash after:' + Math.floor((at - more) / 1000) + ' before:' + Math.ceil((to + more) / 1000), 0, 100); };
  const attempt = (get) => { try { return { mail: mail_(get()) }; } catch (error) { return { error }; } };
  const open = (m) => { // now and then Gmail only stumbles, so it is asked twice. A mail that it can't open is kept for later
    let x = attempt(() => m); if (x.error) { Utilities.sleep(3000); x = attempt(() => m); }
    if (x.error && later.size > 399) throw x.error; if (x.error) later.add(m.getId()); return x.mail; };
  for (let at = from; at < now;) {
    if (late()) return;
    let to = Math.min(at + 7 * DAY, now), threads = find(at, to);
    while (threads.length === 100 && to - at > 1000) threads = find(at, to = at + (to - at) / 2); // too many at once, so a shorter stretch
    // Gmail finds whole conversations. Only the mails in them that belong to this stretch and are new count, oldest first. In the last stretch their time may be some hours off.
    const last = to === now, least = last ? Math.min(at, now - 6 * HOUR) : at;
    const mails = (threads.length ? GmailApp.getMessagesForThreads(threads) : []).flatMap((list, i) => (threads[i].isInSpam() ? list.filter((m) => m.isInInbox()) : list))
      .filter((m) => m.getDate() >= least && (last || m.getDate() < to) && !seen.includes(m.getId())).sort((a, b) => a.getDate() - b.getDate());
    while (mails.length) {
      if (late()) return;
      const size = single > 0 ? 1 : 40, lot = [], ids = [], found = [];
      for (const m of mails) { const x = open(m); lot.push(m); ids.push(m.getId()); if (x) found.push(x); if (lot.length === 40 || found.length === size || Date.now() - BEGAN > 4 * MINUTE) break; }
      const status = found.length ? send_(found, key) : 200; single -= lot.length;
      if (status === 401 || (status > 200 && size > 1)) return; // the same mails again next time, one by one, because it may be one of them
      if (status > 200) held.push(ids.pop()); // perhaps it is this mail. The next ones tell
      else if (found.length && later.size < 400) for (const id of held.splice(0)) { later.add(id); seen.push(id); } // others get through, so it was those. They are kept for later
      mails.splice(0, lot.length); seen.push(...ids); if (!held.length) from = Math.max(from, Math.min(to, Number(lot[lot.length - 1].getDate()))); save();
      if (held.length > 2 + Math.min(10, away / HOUR)) return; // several in a row: it isn't the mails
    }
    at = to; if (!held.length) from = to;
  }
  if (!held.length) from = now - 10 * MINUTE; save(); // the next look begins a little earlier, so no mail slips through in between
  // Every half hour the mails that were kept for later are tried again, as far as they get through. One that still doesn't goes to the end of the list.
  if (half) for (const id of [...later]) {
    if (late()) return;
    const x = attempt(() => GmailApp.getMessageById(id)), done = !x.error && (!x.mail || send_([x.mail], key) === 200);
    later.delete(id); if (!done) later.add(id); save(); if (!done) break;
  }
  send_([], key); // tells the dashboard that it looked
}

function mail_(m) { // what is handed over of a mail, or null when it stays here
  if (m.isInTrash() || m.isDraft() || m.isInChats()) return null;
  const from = m.getFrom(), title = clean_(m.getSubject()).slice(0, 300); if (PEOPLE.test(from) || SUBJECT.test(title) || CODES.test(title)) return null; // then its text isn't even opened
  const plain = clean_(m.getPlainBody()), all = title + '\n\n' + (AMOUNT.test(plain) ? plain : clean_(m.getBody())), to = String(m.getHeader('Delivered-To') || '').toLowerCase();
  if (!AMOUNT.test(all) || !WORD.test(all) || !to || from.toLowerCase().includes(to)) return null; // the last two are your own mails: only what came in says where it was delivered
  const program = m.getHeader('Message-ID') + m.getHeader('X-Mailer') + m.getHeader('User-Agent');
  if (/@mail\.gmail\.com>|outlook|thunderbird|android|webmail|(?:apple|iphone|ipad|zoho) mail/i.test(program) && !/(?:bank|cards?|alerts?|pay|payments?|billing|orders?|reply|care|support|accounts?)\b/i.test(from) && !/\b(?:receipt|invoice|order (?:id|no|number)|payment (?:of|received))\b/i.test(all)) return null; // typed by somebody in a mail program, and not a bill
  const safe = hide_(all); if (secret_(safe)) return null;
  // Of its text, the first 800 characters, and every line with an amount with the two lines before it and the one after it. Of a very long bill, the beginning and the end, where the total is.
  const [subject, ...lines] = safe.replace(/\u0001/g, '0000').split('\n').filter((line, i) => line || !i), first = lines.join('\n').slice(0, 800).split('\n'), near = (i) => AMOUNT.test(lines.slice(Math.max(0, i - 1), i + 3).join('\n'));
  const text = lines.map((line, i) => (near(i) ? line : first[i])).filter(Boolean).join('\n');
  return { id: m.getId(), from: from.slice(0, 300), subject, at: m.getDate().toISOString(), text: text.length > 4000 ? text.slice(0, 1500).replace(/\S*$/, '…\n') + text.slice(-2400).replace(/^\S*\s*/, '') : text };
}
function hide_(all) { // with \u0001 in the place of what could be a code or a password
  const harmless = (before) => KNOWN.test(before) || (COUNTS.test(before) && !SPEAKS.test(before.trimEnd().split(/[.!?]\s|\n\n/).pop())); // "order 482913", but not "the code for your order: 482913"
  const some = SPEAKS.test(all) ? all.replace(/(?<!\w|(?:\*\*|••|xx) ?(?=\d{4}(?!\d))|\d[.,:\/-])(?!18[06]0 \d{3})(?:\d{4,8}|\d{3}[ -]\d{3}|\d{4}[ -]\d{4}|\d\d(?: \d\d){1,3}|\d(?:[ \n]{1,3}\d){3,7})(?!\w|[.,:\/-]\d|[^\S\n]*(?:₹|\/-|(?:rs|inr|rupees|usd|eur)\b)(?![\s.]*\d))/gi, (x, i) => (harmless(all.slice(Math.max(0, i - 80), i)) ? x : '\u0001')) : all;
  return some.replace(/\b((?:pass(?:word|code|phrase)s?|pwd)(?: (?:is|will be|-) ?| ?[:=]\s*|\n+(?=\S+(?:\n|$))))(?!₹|(?:rs|inr)\b)\S+/gi, '$1\u0001').replace(/\b((?:pin|cvv|cvc|codes?)(?: (?:is|no\.?|number))?[\s:=–-]{1,4})(?!(?:rs|inr)\b)(?=[^\s₹$€£]*\d)[^\s₹$€£]+/gi, '$1\u0001');
}
function secret_(all) { // whether it is about a code or a new password. A sentence can run over two lines, and the number can stand alone before or after it
  const parts = all.replace(/([,&(\/-]|^[^\n]{40,}\w)\n(?=\S)/gm, '$1 ').replace(/([A-Za-z])\n(?=[a-z])/g, '$1 ').split(/\n+|[.!?]\s+(?=\D)/), gone = (s) => s.includes('\u0001'), alone = (s) => s && s.length < 20 && gone(s);
  return parts.some((s, i) => (CODES.test(s) && (gone(s) || (!WARNING.test(s) && (GIVEN.test(s) || alone(parts[i - 1]) || alone(parts[i + 1]))))) || (RESET.test(s) && !WARNING.test(s)));
}
function clean_(text) { // without web addresses, tags and the marks for bold and italics. Only the name of a site stays, because shops go by it. A giant mail is cut, so it can't hold up the rest
  return String(text || '').replace(/\bdata:[\w\/+.-]+;base64,[\w+\/=]+/g, '').slice(0, 200000).replace(/<(style|script|title)\b(?:(?!<\1\b)[\s\S])*?<\/\1>/gi, '').replace(/<(?:br|\/?(?:p|div|tr|td|th|li|h\d))\b[^<>]*>/gi, '\n').replace(/<[a-z!\/][^<>]*>/gi, '')
    .replace(/&(?:nbsp|zwnj|zwj|shy);/g, ' ').replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCharCode(parseInt(n, x ? 16 : 10))).replace(/[\u00ad\u034f\u200b-\u200f\u2060\ufeff]/g, '')
    .replace(/\b[a-z][\w+.-]{1,14}:\/\/\S*/gi, '').replace(/\bwww\./gi, '').replace(/(^|[\s(])((?:[a-z\d-]+\.)+[a-z]{2,15})[\/?#]\S*/gi, '$1$2').replace(/(?<![\w*])[*_](?![\s*_])|(?<![\s*_])[*_](?![\w*])/g, '')
    .replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function send_(mails, key) { // 200 when they were taken, 400 when refused, 401 when disconnected, 500 for anything else
  const status = post_('/mail', { via: 'mail', mails }, key).status; if (status === 200) return status;
  if (status === 401 && store.getProperty('key') === key) { store.deleteProperty('key'); clear_(); } // disconnected, and not set up anew since
  else if (status !== 401 && !Number(store.getProperty('down'))) store.setProperty('down', String(Date.now()));
  Logger.log(status === 401 ? 'Your dashboard has disconnected this script, so it stopped. To start again, copy the script from there once more.' : 'Your dashboard did not answer as it should. The script tries again by itself.'); return status === 400 || status === 401 ? status : 500;
}
function post_(path, body, key) {
  const what = { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), headers: key ? { authorization: 'Bearer ' + key } : {}, muteHttpExceptions: true, timeoutSeconds: key && body.mails.length < 2 ? 30 : 60 };
  try { const answer = UrlFetchApp.fetch(HUB + path, what); return { status: answer.getResponseCode(), text: answer.getContentText() }; } catch (e) { return { status: 0 }; } // no answer
}
function clear_() { ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'check').forEach((t) => ScriptApp.deleteTrigger(t)); }
`;
