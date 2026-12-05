// N71 connection step in the browser: not registered yet, return from the sign-in, token kept in memory only,
// and the organization ID saved on Options. Planning Center is mocked (invented token, names and IDs).
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;

  await t.test('the client ID is set, so Connect is enabled and no "not registered" message shows', async () => {
    await page.evaluate(() => { App.planningCenterOn = true; App.showTab('roster'); App.refresh(); });      // N71 gate: shown in the playtest build; this test runs them on the dev page
    const connect = page.locator('[data-pc-connect]');
    assert.equal(await connect.isDisabled(), false);
    assert.doesNotMatch(await page.locator('#pcConnectStatus').textContent(), /not registered/);
  });

  await t.test('return from Planning Center: the code is exchanged, the token is kept in memory, and the organization is read', async () => {
    const token = 'TEST-token-not-stored';
    await page.evaluate(({ token }) => {
      window.fetch = async (url) => {
        const u = String(url);
        if (u.includes('/oauth/token')) {
          return new Response(JSON.stringify({ access_token: token, token_type: 'bearer' }), { headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(JSON.stringify({ data: { type: 'Organization', id: '900', attributes: { name: 'TEST Organization' } } }));
      };
      sessionStorage.setItem('pcOauthPending', JSON.stringify({ clientId: 'TEST-client', redirectUri: location.origin + location.pathname, state: 's1', verifier: 'v1' }));
      history.replaceState(null, '', location.pathname + '?code=c1&state=s1');
    }, { token });
    await page.evaluate(() => App.pcResume());

    assert.match(await page.locator('#pcConnectStatus').textContent(), /Connected to TEST Organization\. Organization ID 900/);
    assert.equal(await page.evaluate(() => !!App.pcClient), true);
    assert.equal(await page.evaluate(() => location.search), '', 'the code and state leave the address bar');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('pcOauthPending')), null, 'the pending sign-in is cleared');
    // The token must not be in any browser storage.
    const stored = await page.evaluate(() => JSON.stringify({ ...sessionStorage }) + JSON.stringify({ ...localStorage }));
    assert.equal(stored.includes('TEST-token-not-stored'), false, 'the access token is never stored in the browser');
  });

  await t.test('the organization is saved on Options, and only digits are accepted', async () => {
    await page.evaluate(() => App.showTab('options'));
    const org = page.locator('#optPcOrgId');
    await org.fill('abc');
    await org.dispatchEvent('change');
    assert.equal(await page.evaluate(() => App.pcOrg()), null, 'letters are refused');
    assert.equal(await org.inputValue(), '', 'the old value is shown again');
    await org.fill('900');
    await org.dispatchEvent('change');
    assert.equal(await page.evaluate(() => App.pcOrg()), '900');
    assert.equal(await page.evaluate(() => App.season.config.pcOrganizationId), '900');
  });

  await t.test('localhost only: a pasted personal access token is used for this page, sent as Basic auth, cleared from the field, and never stored', async () => {
    await page.evaluate(() => {
      window.__auth = [];
      window.fetch = async (url, init) => {
        window.__auth.push((init && init.headers && init.headers.Authorization) || '');
        return new Response(JSON.stringify({ data: { type: 'Organization', id: '900', attributes: { name: 'TEST Organization' } } }));
      };
      App.pcClient = null;
    });
    await page.evaluate(() => { App.planningCenterOn = true; App.refresh(); App.showTab('roster'); });      // N71 gate: redraw first, then switch to the Roster
    // Leaving Options with a change not yet applied asks first. The organization ID is already saved (previous step), so apply and continue.
    const apply = page.getByRole('button', { name: 'Apply and continue' });
    if (await apply.count()) await apply.click();
    await page.locator('#pcLocalPair').fill('TESTONLY-APP:TESTONLY-SECRET');
    await page.getByRole('button', { name: 'Use for this page' }).click();
    await page.waitForFunction(() => /Local test connection|Could not|works only|Enter the app/.test(document.getElementById('pcConnectStatus').textContent));      // the status is written when the read finishes
    assert.match(await page.locator('#pcConnectStatus').textContent(), /Local test connection to TEST Organization/);
    assert.equal(await page.locator('#pcLocalPair').inputValue(), '', 'the pasted token is cleared from the field');
    await page.waitForFunction(() => window.__auth && window.__auth.some(a => /^Basic /.test(a)));      // wait for the Planning Center read; another request (such as a background check) may reach the mock first with no header
    assert.ok(await page.evaluate(() => window.__auth.some(a => /^Basic /.test(a))), 'the personal access token is sent as Basic auth');
    const kept = await page.evaluate(() => JSON.stringify({ ...sessionStorage }) + JSON.stringify({ ...localStorage }));
    assert.equal(kept.includes('TESTONLY-SECRET'), false, 'the pasted token is never stored in the browser');
  });

  await t.done();
})().catch(e => { console.error(e); process.exit(1); });
