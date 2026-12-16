/** From the title screen, begin a new campaign on the world map with these regions already held, so that a check need not play the first battle. */
export async function holding(p, ...ids) {
  await p.click('[data-act="campaign"]');
  await p.waitForFunction(() => document.querySelector('.clock')?.textContent || document.querySelector('.wm-side'), null, { timeout: 30000 });
  await p.reload();
  await p.waitForSelector('.continue');
  await p.evaluate((ids) => {
    const key = 'immortal.match.v1.auto', s = JSON.parse(localStorage.getItem(key));
    s.match = null; s.campaign.battle = null;
    for (const id of ids) s.campaign.owners[id] = 0;
    localStorage.setItem(key, JSON.stringify(s));
  }, ids);
  await p.click('.continue');
  await p.waitForSelector('.wm-town');
}
