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
  test('renders LV95 map canvas with zero page errors and zero out-of-bounds WMTS tile indices', async ({
    page,
  }) => {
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

    // Switch to Romandy preset & enable BLN overlay (previously triggered 22x 404 col=-1 WMTS requests)
    await page.getByRole('button', { name: 'Romandy' }).click();
    await page.getByLabel('BLN Landscapes').check();
    await page.waitForTimeout(800);

    expect(pageErrors).toEqual([]);
    expect(negativeWmtsUrls).toEqual([]);
  });

  test('switches EN/FR cleanly, deduplicates & formats search, localizes solar card, and clears search on preset', async ({
    page,
  }) => {
    await page.route('**/SearchServer**', (route) =>
      route.fulfill({ json: MOCK_SEARCH_RESPONSE }),
    );
    await page.route('**/MapServer/identify**', (route) =>
      route.fulfill({ json: MOCK_IDENTIFY_RESPONSE }),
    );

    await page.goto('/');
    await expect(page.getByTestId('freshness-badge')).toBeVisible({ timeout: 15_000 });

    // Switch to French and verify localized badges & KPI units
    await page.getByRole('button', { name: 'FR', exact: true }).click();
    await expect(page.getByRole('button', { name: /Couches/ })).toBeVisible();
    await expect(page.getByText('OFEN', { exact: true })).toBeVisible();
    await expect(page.locator('.kpi-bar')).toContainText('HR');
    await expect(page.locator('.kpi-bar')).toContainText('IFP');

    // Search and verify deduplication + pipe/comma cleanup
    const searchInput = page.getByRole('combobox');
    await searchInput.fill('Lausanne');

    const options = page.getByRole('option');
    await expect(options).toHaveCount(2);
    await expect(options.nth(1)).toContainText('Fribourg / Freiburg (FR) - Fribourg, Düdingen, Tafers');

    // Select first suggestion and verify localized inspector card
    await options.first().click();
    const inspector = page.getByRole('complementary');
    await expect(inspector).toBeVisible();
    await expect(inspector).toContainText('OFEN Solar');
    await expect(inspector).toContainText('Très bon');
    await expect(inspector).toContainText('kWh/an');

    // Clicking a region preset clears the stale search text
    await page.getByRole('button', { name: 'Neuchâtel' }).click();
    await expect(searchInput).toHaveValue('');
  });

  test('syncs basemap, metric, locale, and layers to URL permalink and restores state on reload', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Topo', exact: true }).click();
    await page.getByRole('button', { name: 'Wind', exact: true }).click();
    await page.getByLabel('BLN Landscapes').check();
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
  });

  test('mobile viewport (390x844): Layers toggle is clickable without header occlusion and has zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowX).toBe(false);

    // Playwright's click() fails if the <header> occludes the Layers button
    const layersToggle = page.getByRole('button', { name: /Layers/ });
    await expect(layersToggle).toBeVisible();
    await layersToggle.click();

    await expect(page.locator('#layer-panel-body')).toBeVisible();
    const windBtn = page.getByRole('button', { name: 'Wind', exact: true });
    await windBtn.click();
    await expect(windBtn).toHaveAttribute('aria-pressed', 'true');
  });
});
