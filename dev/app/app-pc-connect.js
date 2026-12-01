(this.AwanaVersions = this.AwanaVersions || {})['app-pc-connect.js'] = '1.0.0';
// Planning Center connection (N71 connection step). Public OAuth with PKCE, at the deployed address only.
// The access token is kept in memory for this page and is never written to the data file or to browser storage.
// Only the PKCE verifier and state wait in this tab's sessionStorage for the redirect back, and are removed on return.
(function () {
  const App = window.App, esc = App.esc;
  // N71 gate: Planning Center controls (Roster connect button, Options organization card, Check-Ins panel) are shown only in the playtest build (window.Playtest exists there; playtest.js is left out of the live build). Live stays off until N71 phase 1 and its privacy review enable it.
  App.planningCenterOn = !!window.Playtest;
  // The public OAuth client ID (PKCE: no client secret in the browser). Connecting is refused while this is empty.
  const PC_CLIENT_ID = 'ca0192ca05131f01e6da5de783ec7bc5e7739c9a129ed71081bb0a7116a74c9e843d82a3';
  // The redirect is this page's own address, so the live site and each playtest build return to themselves.
  // Each address must be registered on the OAuth app; the sign-in refuses any other.
  const redirectUri = () => location.origin + location.pathname;
  const PC_SCOPES = ['registrations', 'check_ins'];
  const PENDING = 'pcOauthPending';
  const REASON = {
    'authorization-denied': 'Planning Center did not allow the sign-in.',
    'invalid-callback': 'The sign-in response did not match this request. Connect again.',
    'request-failed': 'Could not reach Planning Center. Try again.',
    'invalid-response': 'Planning Center sent an unexpected sign-in response.',
    'canceled': 'The sign-in was canceled.',
  };
  let status = '';

  // The organization for this file: the one the leader entered on Options (config.pcOrganizationId), or null.
  App.pcOrg = () => (App.season && App.season.config.pcOrganizationId) || null;

  function say(text) {
    status = text;
    const el = document.getElementById('pcConnectStatus');
    if (el) el.textContent = text;
  }
  App.pcRosterHtml = () =>
    '<p><button type="button" data-pc-connect' + (App.pcClient || !PC_CLIENT_ID ? ' disabled' : '') + '>Connect Planning Center</button> ' +
    '<span class="status" id="pcConnectStatus" role="status">' + esc(status || (PC_CLIENT_ID ? '' : 'Planning Center is not registered for this app yet.')) + '</span></p>' +
    (localOnly() ? '<p><label>Test token, this page only (app ID:token) <input type="password" id="pcLocalPair" autocomplete="off"></label> ' +
      '<button type="button" data-pc-local>Use for this page</button></p>' : '') +
    '<p><button type="button" data-pc-roster>Review a Planning Center signup</button></p>';

  // Localhost only: a personal access token pasted for this page, for development and testing. It stays in memory, is never
  // stored or deployed, and this path refuses to run on any other address (the deployed site is https).
  const localOnly = () => location.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  async function useLocalToken(pair) {
    if (!localOnly()) return say('This test path works only on localhost.');
    const at = pair.indexOf(':'), appId = at > 0 ? pair.slice(0, at).trim() : '', secret = at > 0 ? pair.slice(at + 1).trim() : '';
    if (!appId || !secret) return say('Enter the app ID and the token, separated by a colon.');
    App.pcClient = PlanningCenter.createClient({ accessToken: secret, authorization: 'Basic ' + btoa(appId + ':' + secret) });
    const org = await PcRegistrations.readOrganization(App.pcClient);
    if (org.status !== 'complete') {
      App.pcClient = null;
      return say('Could not read the organization (' + org.reason + ').');
    }
    say('Local test connection to ' + org.data.name + '. Organization ID ' + org.data.id + '. Enter it on Options.');
  }

  async function connect() {
    if (!PC_CLIENT_ID) return say('Planning Center is not registered for this app yet.');
    try {
      const { url, pending } = await PlanningCenter.authorize({ clientId: PC_CLIENT_ID, redirectUri: redirectUri(), scopes: PC_SCOPES });
      sessionStorage.setItem(PENDING, JSON.stringify(pending));
      location.assign(url);
    } catch { say('Could not start the sign-in.'); }
  }

  // On return from Planning Center: check the callback, exchange the code, keep the token in memory, and read the organization.
  async function resume() {
    let raw = null;
    try { raw = sessionStorage.getItem(PENDING); } catch { return; }
    if (!raw || !/[?&](code|error|state)=/.test(location.search)) return;
    const callback = location.href;
    try { sessionStorage.removeItem(PENDING); } catch { /* storage unavailable: nothing to clear */ }
    history.replaceState(null, '', location.pathname);      // the code and state leave the address bar at once
    let pending;
    try { pending = JSON.parse(raw); } catch { return say('The sign-in could not be finished. Connect again.'); }
    const result = await PlanningCenter.exchange({ pending, callback });
    if (result.status !== 'complete') return say(REASON[result.reason] || 'The sign-in did not finish (' + result.reason + ').');
    App.pcClient = PlanningCenter.createClient({ accessToken: result.accessToken });
    const org = await PcRegistrations.readOrganization(App.pcClient);
    if (org.status !== 'complete') {
      App.pcClient = null;
      return say('Connected, but the organization could not be read (' + org.reason + ').');
    }
    say('Connected to ' + org.data.name + '. Organization ID ' + org.data.id + '. Enter it on Options to read signups.');
  }

  document.addEventListener('click', e => {
    if (e.target.closest('[data-pc-connect]')) connect();
    if (e.target.closest('[data-pc-local]')) {
      const field = document.getElementById('pcLocalPair');
      const pair = field ? field.value : '';
      if (field) field.value = '';      // the pasted token is cleared from the field at once
      useLocalToken(pair);
    }
  });
  App.pcResume = resume;     // run again by the browser test, which cannot redirect through Planning Center
  resume();
})();
