// This standalone page does not load the site's shared analytics include.
(() => {
  const panel = document.getElementById('talk-privacy');
  const watch = document.getElementById('watch-talk');
  if (!panel || !watch) return;

  const question = document.getElementById('analytics-question');
  const status = document.getElementById('analytics-status');
  const allow = document.getElementById('allow-analytics');
  const decline = document.getElementById('decline-analytics');
  const stream = 'G-DEN2YKRBGT';
  const cookiePrefix = 'swarmtalk';
  const preference = 'talk_choice_v1';
  const week = 7 * 24 * 60 * 60;
  const path = location.pathname;
  let active = false;
  let initialized = false;
  let blocked = false;

  function cookies() {
    try {
      return document.cookie.split('; ');
    } catch {
      return [];
    }
  }

  function readChoice() {
    const entry = cookies().find(c => c.startsWith(preference + '='));
    return entry?.slice(preference.length + 1).split('.')[0];
  }

  function writeCookie(name, value, seconds) {
    try {
      document.cookie = name + '=' + value + '; Max-Age=' + seconds +
        '; Path=' + path + '; SameSite=Lax; Secure';
    } catch { /* Storage can be blocked. Check the saved choice before starting. */ }
  }

  // Keep only the two known campaign links. Do not report arbitrary URL parameters.
  function campaign() {
    const params = new URLSearchParams(location.search);
    const content = params.get('utm_content');
    const url = new URL(path, location.origin);
    if (params.get('utm_campaign') === 'ai_swarms_test' &&
        params.get('utm_source') === 'google' && params.get('utm_medium') === 'cpc' &&
        (content === 'swarms' || content === 'consensus')) {
      url.search = 'utm_source=google&utm_medium=cpc&utm_campaign=ai_swarms_test&utm_content=' + content;
      return { page_location: url.href, content_group: content === 'swarms' ? 'AI swarms' : 'Online disinformation' };
    }
    return { page_location: url.href, content_group: 'Other visits' };
  }

  function tag() { window.dataLayer.push(arguments); }

  function start() {
    if (active || location.hostname !== 'danielthiloschroeder.org') return;
    active = true;
    window['ga-disable-' + stream] = false;
    window.dataLayer = window.dataLayer || [];
    if (!initialized) {
      tag('consent', 'default', {
        analytics_storage: 'denied', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied'
      });
      tag('set', 'ads_data_redaction', true);
    }
    tag('consent', 'update', { analytics_storage: 'granted' });
    if (initialized) return;
    initialized = true;
    tag('js', new Date());
    tag('config', stream, {
      ...campaign(), page_referrer: '',
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_prefix: cookiePrefix, cookie_domain: 'none', cookie_path: path,
      cookie_expires: week, cookie_update: false, cookie_flags: 'SameSite=Lax;Secure'
    });
    tag('event', 'talk_visit', { send_to: stream });
    const script = document.createElement('script');
    script.async = true;
    script.onerror = () => { blocked = true; };
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + stream;
    document.head.appendChild(script);
  }

  function stop() {
    if (!active) return;
    active = false;
    window['ga-disable-' + stream] = true;
    tag('consent', 'update', { analytics_storage: 'denied' });
    for (const pair of cookies()) {
      const name = pair.split('=')[0];
      if (name.startsWith(cookiePrefix + '_')) writeCookie(name, '', 0);
    }
  }

  function applyChoice() {
    const choice = readChoice();
    const accepted = choice === 'yes';
    question.hidden = accepted || choice === 'no';
    status.textContent = accepted ? 'Analytics allowed.' : choice === 'no' ? 'Analytics off.' : '';
    allow.hidden = accepted;
    decline.hidden = choice === 'no';
    allow.textContent = choice === 'no' ? 'Allow analytics' : 'Allow';
    decline.textContent = accepted ? 'Withdraw consent' : 'Decline';
    if (accepted) start();
    else stop();
  }

  function choose(choice) {
    writeCookie(preference, choice + '.' + Date.now(), week);
    if (readChoice() !== choice) {
      stop();
      status.textContent = 'Analytics off. Your browser could not save the choice.';
      return;
    }
    applyChoice();
    (choice === 'yes' ? decline : allow).focus({ preventScroll: true });
  }

  function recordWatch(event) {
    if (!active || blocked || !event.isTrusted || event.defaultPrevented || readChoice() !== 'yes') return;
    if (event.type === 'auxclick' && event.button !== 1) return;
    const options = { send_to: stream };
    // Let the tag dispatch before a same-tab exit, even just after opt-in.
    // Modified and middle clicks keep the browser's native navigation.
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      const go = () => {
        if (fallback === null) return;
        clearTimeout(fallback);
        fallback = null;
        location.assign(watch.href);
      };
      let fallback = setTimeout(go, 400);
      options.event_callback = go;
      options.event_timeout = 350;
      event.preventDefault();
    }
    tag('event', 'watch_talk', options);
  }

  allow.addEventListener('click', () => choose('yes'));
  decline.addEventListener('click', () => choose('no'));
  watch.addEventListener('click', recordWatch);
  watch.addEventListener('auxclick', recordWatch);
  window.addEventListener('pageshow', applyChoice);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) applyChoice();
  });
  applyChoice();
  panel.hidden = false;
})();
