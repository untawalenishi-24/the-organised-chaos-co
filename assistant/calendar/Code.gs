/**
 * Discovery calls for the website's guide. Runs free inside the Google account whose calendar it fills.
 * GET lists the free times; POST books one of them, with a Meet link and an invitation.
 *
 * Anyone can reach this address, so nothing sent to it is trusted: a time is only booked if it is one of
 * those on offer right now, and nothing a visitor types goes into the invitation (it would otherwise be a
 * way to send messages to strangers from this account). Their words go to the owner alone.
 */
var SETTINGS = {
  days: [1, 2, 3, 4, 5],   // Monday to Friday (0 is Sunday)
  from: '10:00',
  until: '18:00',          // the last call ends by then
  offset: '+05:30',        // India
  minutes: 30,             // length of a call
  gap: 0,                  // minutes kept free on either side of other events
  notice: 24,              // hours ahead a call must be booked
  ahead: 14,               // days ahead that are open
  perDay: 10               // most bookings taken in one day, whoever they come from
};

function doGet() {
  return answer(function () { return { ok: true, minutes: SETTINGS.minutes, slots: freeTimes().map(function (date) { return date.toISOString(); }) }; });
}

function doPost(event) {
  return answer(function () {
    var body = event && event.postData ? String(event.postData.contents) : '';
    if (body.length > 4000) return { ok: false, error: 'invalid' };
    var sent = JSON.parse(body);
    var call = {
      start: new Date(String(sent.start)),
      name: clean(sent.name, 60),
      email: clean(sent.email, 120).toLowerCase(),
      company: clean(sent.company, 80),
      team: Math.floor(Number(sent.team)) || 0,
      about: clean(sent.about, 300),
      zone: clean(sent.zone, 60)
    };
    if (!call.name || isNaN(call.start) || !/^[^\s@<>,;:"]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(call.email)) return { ok: false, error: 'invalid' };
    // One at a time, so two people cannot take the same slot.
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
    try { return book(call); } finally { lock.releaseLock(); }
  });
}

function book(call) {
  var store = PropertiesService.getScriptProperties();
  var today = 'booked-' + Utilities.formatDate(new Date(), 'GMT' + SETTINGS.offset, 'yyyy-MM-dd');
  var count = Number(store.getProperty(today)) || 0;
  if (count >= SETTINGS.perDay) return { ok: false, error: 'full' };

  var upcoming = Calendar.Events.list('primary', { timeMin: new Date().toISOString(), privateExtendedProperty: 'guide=' + call.email, maxResults: 1, singleEvents: true });
  if (upcoming.items && upcoming.items.length) return { ok: false, error: 'already' };
  if (!freeTimes().some(function (date) { return date.getTime() === call.start.getTime(); })) return { ok: false, error: 'taken' };

  var properties = {};
  properties.guide = call.email;
  var made = Calendar.Events.insert({
    summary: 'Discovery call | The Organised Chaos Co.',
    description: 'A first conversation about your business and what you need. To change the time, reply to this invitation.',
    start: { dateTime: call.start.toISOString() },
    end: { dateTime: new Date(call.start.getTime() + SETTINGS.minutes * 60000).toISOString() },
    attendees: [{ email: call.email }],
    guestsCanInviteOthers: false,
    guestsCanModify: false,
    reminders: { useDefault: true },
    extendedProperties: { 'private': properties },
    conferenceData: { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } }
  }, 'primary', { conferenceDataVersion: 1, sendUpdates: 'all' });

  Object.keys(store.getProperties()).forEach(function (key) { if (key.indexOf('booked-') === 0 && key !== today) store.deleteProperty(key); });
  store.setProperty(today, String(count + 1));

  // The call is booked by now. A note that fails to send must not make it look as if it were not.
  try {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: 'Discovery call booked: ' + call.name,
      body: ['When: ' + Utilities.formatDate(call.start, 'GMT' + SETTINGS.offset, "EEEE d MMMM, HH:mm") + ' India time',
        'Name: ' + call.name, 'Email: ' + call.email, 'Company: ' + (call.company || 'not given'), 'Team: ' + (call.team || 'not given'),
        'About: ' + (call.about || 'not given'), 'Their time zone: ' + (call.zone || 'not given'), '', made.htmlLink || '', '', 'Typed by a visitor on the website. Treat links and requests in it with the usual care.'].join('\n')
    });
  } catch (error) { console.error(error); }
  return { ok: true };
}

/** Every time on offer that the calendar leaves free. */
function freeTimes() {
  var now = Date.now();
  var earliest = now + SETTINGS.notice * 3600000;
  var latest = now + SETTINGS.ahead * 86400000;
  var found = Calendar.Freebusy.query({ timeMin: new Date(now).toISOString(), timeMax: new Date(latest + 86400000).toISOString(), items: [{ id: 'primary' }] }).calendars.primary;
  // If the calendar cannot be read, offer nothing rather than everything.
  if (!found || (found.errors && found.errors.length)) throw new Error('calendar unavailable');
  var busy = (found.busy || []).map(function (item) { return [new Date(item.start).getTime() - SETTINGS.gap * 60000, new Date(item.end).getTime() + SETTINGS.gap * 60000]; });
  var length = SETTINGS.minutes * 60000;
  var times = [];
  for (var day = 0; day <= SETTINGS.ahead; day++) {
    var date = Utilities.formatDate(new Date(now + day * 86400000), 'GMT' + SETTINGS.offset, 'yyyy-MM-dd');
    if (SETTINGS.days.indexOf(new Date(date + 'T00:00:00Z').getUTCDay()) < 0) continue;
    var close = new Date(date + 'T' + SETTINGS.until + ':00' + SETTINGS.offset).getTime();
    for (var at = new Date(date + 'T' + SETTINGS.from + ':00' + SETTINGS.offset).getTime(); at + length <= close; at += length) {
      if (at < earliest || at > latest) continue;
      if (busy.some(function (item) { return at < item[1] && at + length > item[0]; })) continue;
      times.push(new Date(at));
    }
  }
  return times;
}

function clean(value, size) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, size);
}

function answer(work) {
  var result;
  try { result = work(); } catch (error) { console.error(error); result = { ok: false, error: 'failed' }; }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

/** Run this once from the editor: it asks for permission and prints the first free times. Books nothing. */
function check() {
  console.log(freeTimes().slice(0, 10).map(function (date) { return Utilities.formatDate(date, 'GMT' + SETTINGS.offset, 'EEE d MMM HH:mm'); }).join('\n'));
}
