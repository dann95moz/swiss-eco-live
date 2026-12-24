import { expect, test } from '@playwright/test';

const MOCK_SEARCH_RESPONSE = {
  results: [
    {
      id: 101,
      attrs: {
        label: '<b>Lausanne</b> (VD)',
        detail: 'lausanne vd',
        origin: 'gg25',
        x: 1152400,
        y: 2538200,
        zoomlevel: 7,
      },
    },
    {
      id: 102,
      attrs: {
        label: 'Fribourg|Freiburg (FR) - Fribourg,Düdingen,Tafers',
        detail: 'fribourg',
        origin: 'sn25',
        x: 1183800,
        y: 2578600,
        zoomlevel: 7,
      },
    },
    {
      id: 103,
      attrs: {
        label: 'Fribourg|Freiburg (FR) - Fribourg,Düdingen,Tafers',
        detail: 'fribourg duplicate',
        origin: 'sn25',
        x: 1183800,
        y: 2578600,
        zoomlevel: 7,
      },
    },
  ],
};

const MOCK_IDENTIFY_RESPONSE = {
  results: [
    {
      layerBodId: 'ch.bfe.solarenergie-eignung-daecher',
      layerName: 'Potentiel solaire toitures',
      attributes: {
        building_id: 987654,
        gwr_egid: 1234567,
        flaeche: 64.5,
        klasse: 4,
        klasse_text: 'Sehr gut##Très bon',
        stromertrag: 11250,
        mstrahlung: 1280,
        ausrichtung: 180,
        neigung: 30,
      },
    },
  ],
};

test.describe('SwissEcoLive E2E', () => {
  test('renders LV95 map canvas with zero page errors, zero negative WMTS indices, and zero desktop HUD collisions', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const pageErrors: string[] = [];
    const negativeWmtsUrls: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('wmts.geo.admin.ch') && /\/-\d+\//.test(url)) {
        negativeWmtsUrls.push(url);
      }
    });

    await page.goto('/');

    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 15_000 });
    const box = await canvas.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(300);
    expect(box?.height ?? 0).toBeGreaterThan(300);

    await expect(page.getByTestId('freshness-badge')).toBeVisible({ timeout: 15_000 });

    // Verify scale-line and KPI bar do not overlap on desktop 1440x900
    const scaleBox = await page.locator('.ol-scale-line').boundingBox();
    const kpiBox = await page.locator('.kpi-bar').boundingBox();
    if (scaleBox && kpiBox) {
      expect(scaleBox.x + scaleBox.width).toBeLessThanOrEqual(kpiBox.x);
    }

    // Switch to Romandy preset & enable BLN overlay (guards against out-of-bounds WMTS col=-1 404s)
    await page.getByRole('button', { name: 'Romandy' }).click();
    await page.getByRole('checkbox', { name: 'BLN Landscapes' }).check();
    await page.waitForTimeout(600);

    expect(pageErrors).toEqual([]);
    expect(negativeWmtsUrls).toEqual([]);
  });

  test('switches EN/FR cleanly, sanitizes & deduplicates search, avoids phantom identify, and clears inspector on preset', async ({
    page,
  }) => {
    const searchUrls: string[] = [];
    let identifyCount = 0;

    await page.route('**/SearchServer**', (route) => {
      searchUrls.push(route.request().url());
      return route.fulfill({ json: MOCK_SEARCH_RESPONSE });
    });
    await page.route('**/MapServer/identify**', (route) => {
      identifyCount += 1;
      return route.fulfill({ json: MOCK_IDENTIFY_RESPONSE });
    });

    await page.goto('/');
    await expect(page.getByTestId('freshness-badge')).toBeVisible({ timeout: 15_000 });

    // Switch to French and verify localized title, map aria-label, badges & KPI units
    await page.getByRole('button', { name: 'FR', exact: true }).click();
    await expect(page).toHaveTitle(/WebGIS environnemental suisse/);
    await expect(page.locator('#swiss-map-canvas')).toHaveAttribute(
      'aria-label',
      /Carte interactive de la Suisse/,
    );
    await expect(page.getByRole('button', { name: /Couches/ })).toBeVisible();
    await expect(page.getByText('OFEN', { exact: true })).toBeVisible();
    await expect(page.locator('.kpi-bar')).toContainText('HR');
    await expect(page.locator('.kpi-bar')).toContainText('IFP');

    // Sanitize angle brackets in hostile search query
    const searchInput = page.getByRole('combobox');
    await searchInput.fill('<script>Lausanne</script>');
    await expect(page.getByRole('option')).toHaveCount(2);
    expect(searchUrls[searchUrls.length - 1]).not.toContain('%3C');
    expect(searchUrls[searchUrls.length - 1]).not.toContain('<');

    // Verify deduplication + pipe/comma cleanup
    const options = page.getByRole('option');
    await expect(options.nth(1)).toContainText('Fribourg / Freiburg (FR) - Fribourg, Düdingen, Tafers');

    // Select first suggestion and verify localized inspector card
    await options.first().click();
    const inspector = page.getByRole('complementary');
    await expect(inspector).toBeVisible();
    await expect(inspector).toContainText('OFEN Solaire');
    await expect(inspector).toContainText('Très bon');
    await expect(inspector).toContainText('kWh/an');

    // Close inspector and switch locale: must NOT trigger phantom MapServer/identify
    await page.getByRole('button', { name: /Fermer l’inspecteur/ }).click();
    await expect(inspector).toBeHidden();
    const identifyCountBeforeLocaleSwitch = identifyCount;
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await page.waitForTimeout(300);
    expect(identifyCount).toBe(identifyCountBeforeLocaleSwitch);

    // Re-open via search then click Neuchâtel preset: clears search input AND closes inspector
    await searchInput.fill('Lausanne');
    await page.getByRole('option').first().click();
    await expect(inspector).toBeVisible();
    await page.getByRole('button', { name: 'Neuchâtel' }).click();
    await expect(searchInput).toHaveValue('');
    await expect(inspector).toBeHidden();
  });

  test('syncs permalink state across reload and degrades cleanly on malformed URLs', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Topo', exact: true }).click();
    await page.getByRole('button', { name: 'Wind', exact: true }).click();
    await page.getByRole('checkbox', { name: 'BLN Landscapes' }).check();
    await page.getByRole('button', { name: 'FR', exact: true }).click();

    await expect
      .poll(() => new URL(page.url()).searchParams.get('basemap'))
      .toBe('pixelkarte-farbe');
    await expect.poll(() => new URL(page.url()).searchParams.get('metric')).toBe('wind');
    await expect.poll(() => new URL(page.url()).searchParams.get('lang')).toBe('fr');
    await expect
      .poll(() => new URL(page.url()).searchParams.get('layers'))
      .toContain('bafu-bln');

    await page.reload();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });

    await expect(page.getByRole('button', { name: 'Topo', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Vent', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'FR', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('checkbox', { name: 'Paysages IFP / BLN' })).toBeChecked();

    // Malformed URL degrades cleanly without crash
    await page.goto('/?e=abc&n=-999&z=999&basemap=invalid&metric=nope&lang=de&layers=fake,bafu-bln');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });
    expect(pageErrors).toEqual([]);
  });

  test('mobile portrait (390x844 and 360x640): zero overflow, zero zoom collision, and Layers never overlaps header', async ({
    page,
  }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 360, height: 640 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });

      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowX).toBe(false);

      const layersToggle = page.getByRole('button', { name: /Layers/ });
      await expect(layersToggle).toBeVisible();

      // Verify Layers does NOT collide horizontally with zoom-out button even on 360px
      const toggleBox = await layersToggle.boundingBox();
      const zoomOutBox = await page.locator('.ol-zoom-out').boundingBox();
      expect(toggleBox).not.toBeNull();
      expect(zoomOutBox).not.toBeNull();
      if (toggleBox && zoomOutBox) {
        expect(toggleBox.x + toggleBox.width).toBeLessThan(zoomOutBox.x);
      }

      await layersToggle.click();
      await expect(page.locator('#layer-panel-body')).toBeVisible();

      // Verify opened Layers panel does NOT overlap <header>
      const headerBox = await page.locator('header.app-overlay-top').boundingBox();
      const panelBox = await page.locator('.layer-panel').boundingBox();
      if (headerBox && panelBox) {
        expect(panelBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 2);
      }

      const windBtn = page.getByRole('button', { name: 'Wind', exact: true });
      await windBtn.click();
      await expect(windBtn).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('mobile landscape (844x390): Layers starts collapsed and Inspector does not occlude FR/EN header buttons', async ({
    page,
  }) => {
    await page.route('**/SearchServer**', (route) =>
      route.fulfill({ json: MOCK_SEARCH_RESPONSE }),
    );
    await page.route('**/MapServer/identify**', (route) =>
      route.fulfill({ json: MOCK_IDENTIFY_RESPONSE }),
    );

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });

    // Layers must start collapsed in 390px height landscape
    await expect(page.locator('#layer-panel-body')).toBeHidden();

    // Open Inspector via search and verify FR/EN remain physically clickable (unoccluded)
    const searchInput = page.getByRole('combobox');
    await searchInput.fill('Lausanne');
    await page.getByRole('option').first().click();
    await expect(page.getByRole('complementary')).toBeVisible();

    const frBtn = page.getByRole('button', { name: 'FR', exact: true });
    await frBtn.click();
    await expect(frBtn).toHaveAttribute('aria-pressed', 'true');
  });

  test('keyboard accessibility: logical Tab order, focusable map, and focus restored on Escape & Clear search', async ({
    page,
  }) => {
    await page.route('**/SearchServer**', (route) =>
      route.fulfill({ json: MOCK_SEARCH_RESPONSE }),
    );
    await page.route('**/MapServer/identify**', (route) =>
      route.fulfill({ json: MOCK_IDENTIFY_RESPONSE }),
    );

    await page.goto('/');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });

    // Map canvas is keyboard-focusable for OpenLayers KeyboardPan/KeyboardZoom
    await expect(page.locator('#swiss-map-canvas')).toHaveAttribute('tabindex', '0');

    // First Tab lands inside <header> (guide button -> search input, never bottom-left zoom)
    await page.keyboard.press('Tab');
    await expect(page.locator('#guide-toggle-btn')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#swiss-search-input')).toBeFocused();

    // Keyboard search + ArrowDown + Enter opens inspector; Escape closes AND preserves focus (not BODY)
    await page.keyboard.type('Lausanne');
    await expect(page.getByRole('option')).toHaveCount(2);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('complementary')).toBeVisible();

    await page.locator('.inspector-close').focus();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('complementary')).toBeHidden();
    const activeTagAfterEscape = await page.evaluate(() => document.activeElement?.tagName);
    expect(activeTagAfterEscape).not.toBe('BODY');

    // Clear search button restores focus to #swiss-search-input (not BODY)
    await page.locator('#swiss-search-input').fill('Bern');
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(page.locator('#swiss-search-input')).toBeFocused();
  });

  test('caps urban Identify solar roof cards to 5, drops empty solar cards, and deduplicates forest reserves', async ({
    page,
  }) => {
    const manyResults = [
      // 1 empty solar card (must be dropped)
      {
        layerBodId: 'ch.bfe.solarenergie-eignung-daecher',
        layerName: 'Empty Roof',
        attributes: { flaeche: null, stromertrag: null },
      },
      // 12 valid solar cards (must be capped to top 5)
      ...Array.from({ length: 12 }, (_, idx) => ({
        layerBodId: 'ch.bfe.solarenergie-eignung-daecher',
        layerName: 'Roof Solar',
        attributes: {
          building_id: 1000 + idx,
          gwr_egid: 2000 + idx,
          flaeche: 50 + idx,
          klasse: 4,
          klasse_text: 'Sehr gut',
          stromertrag: 5000 + idx * 1000,
          mstrahlung: 1200,
          ausrichtung: 180,
          neigung: 25,
        },
      })),
      // 2 duplicate forest reserves (must be deduplicated to 1)
      {
        layerBodId: 'ch.bafu.waldreservate',
        layerName: 'Forest Reserves',
        attributes: { name: 'Petits Plats', objnummer: '160_VD_P42', gesflaeche: 18.6 },
      },
      {
        layerBodId: 'ch.bafu.waldreservate',
        layerName: 'Forest Reserves',
        attributes: { name: 'Petits Plats', objnummer: '160_VD_P42', gesflaeche: 18.6 },
      },
    ];

    await page.route('**/SearchServer**', (route) =>
      route.fulfill({ json: MOCK_SEARCH_RESPONSE }),
    );
    await page.route('**/MapServer/identify**', (route) =>
      route.fulfill({ json: { results: manyResults } }),
    );

    await page.goto('/');
    await expect(page.getByTestId('freshness-badge')).toBeVisible({ timeout: 15_000 });

    await page.getByRole('combobox').fill('Lausanne');
    await page.getByRole('option').first().click();

    const inspector = page.getByRole('complementary');
    await expect(inspector).toBeVisible();
    await expect(inspector.locator('.card-tag', { hasText: 'BFE Solar' })).toHaveCount(5);
    await expect(inspector.locator('.card-tag', { hasText: 'BAFU Forest' })).toHaveCount(1);
  });

  test('first-visit welcome guide explains value, runs 1-click tour, persists dismissal, and reopens via ? button', async ({
    page,
  }) => {
    await page.route('**/MapServer/identify**', (route) =>
      route.fulfill({ json: MOCK_IDENTIFY_RESPONSE }),
    );

    await page.goto('/');
    const guide = page.getByRole('complementary', { name: /What is SwissEcoLive/ });
    await expect(guide).toBeVisible({ timeout: 10_000 });

    // 1-click quick tour enables BLN overlay, dismisses guide, and opens Inspector
    await guide.getByRole('button', { name: /Explore Creux du Van/ }).click();
    await expect(guide).toBeHidden();
    await expect(page.getByRole('checkbox', { name: 'BLN Landscapes' })).toBeChecked();
    await expect(page.getByRole('complementary', { name: /Feature inspector/ })).toBeVisible();

    // Reload stays dismissed (persisted in localStorage)
    await page.reload();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });
    await expect(guide).toBeHidden();

    // Clicking ? button reopens guide, and Escape closes it restoring focus to ?
    const guideBtn = page.locator('#guide-toggle-btn');
    await guideBtn.click();
    await expect(guide).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(guide).toBeHidden();
    await expect(guideBtn).toBeFocused();

    // Dragging the map immediately after dismissing guide must pan on the very first drag (onFocusOnly: false)
    const urlBeforeDrag = page.url();
    await page.mouse.move(640, 420);
    await page.mouse.down();
    await page.mouse.move(480, 320, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => page.url()).not.toBe(urlBeforeDrag);
  });
});
