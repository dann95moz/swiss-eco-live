import {
  parseIdentifyResponse,
  parseSearchResult,
  stripHtmlTags,
} from './geoadmin.service';

describe('geoadmin parsers', () => {
  it('strips HTML tags cleanly without leaking markup', () => {
    expect(stripHtmlTags("Rue de l'Orée 54 <b>2000 Neuchâtel</b>")).toBe(
      "Rue de l'Orée 54 2000 Neuchâtel",
    );
  });

  it('swaps SearchServer attrs.y (Easting) and attrs.x (Northing) for EPSG:2056', () => {
    const parsed = parseSearchResult({
      id: 2407259,
      attrs: {
        label: 'Place Pury <b>2000 Neuchâtel</b>',
        detail: 'place pury 2000 neuchatel',
        origin: 'address',
        x: 1204600,
        y: 2561500,
        zoomlevel: 10,
      },
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.coordLv95).toEqual([2561500, 1204600]);
    expect(parsed?.label).toBe('Place Pury 2000 Neuchâtel');
    expect(parsed?.zoom).toBe(24);
  });

  it('rejects SearchServer entries outside LV95 extent', () => {
    const bad = parseSearchResult({
      id: 1,
      attrs: {
        label: 'Outside CH',
        origin: 'zipcode',
        x: 500000,
        y: 500000,
      },
    });
    expect(bad).toBeNull();
  });

  it('parses BFE Solar, BAFU BLN (https only), Parks (km²), and Forest Reserves', () => {
    const cards = parseIdentifyResponse({
      results: [
        {
          layerBodId: 'ch.bfe.solarenergie-eignung-daecher',
          layerName: 'Solaire: aptitude des toitures',
          attributes: {
            building_id: 865246,
            gwr_egid: 1480213,
            flaeche: 290.1,
            klasse: 5,
            klasse_text: 'Top##Top##Top',
            stromertrag: 68411,
            mstrahlung: 1474,
            ausrichtung: -23,
            neigung: 28,
          },
        },
        {
          layerBodId: 'ch.bafu.bundesinventare-bln',
          layerName: 'BLN',
          attributes: {
            bln_name: 'Creux du Van et Gorges de l’Areuse',
            bln_obj: 1004,
            bln_fl: 2119.77,
            linkurldescription: 'https://api3.geo.admin.ch/nr1004.pdf',
          },
        },
        {
          layerBodId: 'ch.bafu.bundesinventare-bln',
          layerName: 'BLN unsafe',
          attributes: {
            bln_name: 'Unsafe test',
            bln_obj: 9999,
            bln_fl: 10,
            linkurldescription: 'javascript:alert(1)',
          },
        },
        {
          layerBodId: 'ch.bafu.schutzgebiete-paerke_nationaler_bedeutung',
          layerName: 'Parks',
          attributes: {
            name: 'Parc régional Chasseral',
            kategorie: 'RN',
            objektnummer: 22,
            shape_area: 548374664.8,
          },
        },
        {
          layerBodId: 'ch.bafu.waldreservate',
          layerName: 'Forest Reserves',
          attributes: {
            name: 'Les Saint Martin',
            objnummer: '160_NE_143',
            gesflaeche: 9.5,
            mcpfe_class_fr: 'MCPFE1.2 Interventions minimales',
          },
        },
      ],
    });

    expect(cards).toHaveLength(5);

    const solar = cards[0];
    expect(solar.kind).toBe('solar');
    if (solar.kind === 'solar') {
      expect(solar.suitabilityLabel).toBe('Top');
      expect(solar.electricityKwhYr).toBe(68411);
      expect(solar.tiltDeg).toBe(28);
    }

    const blnSafe = cards[1];
    expect(blnSafe.kind).toBe('bln');
    if (blnSafe.kind === 'bln') {
      expect(blnSafe.sheetUrl).toBe('https://api3.geo.admin.ch/nr1004.pdf');
    }

    const blnUnsafe = cards[2];
    expect(blnUnsafe.kind).toBe('bln');
    if (blnUnsafe.kind === 'bln') {
      expect(blnUnsafe.sheetUrl).toBeNull();
    }

    const park = cards[3];
    expect(park.kind).toBe('park');
    if (park.kind === 'park') {
      expect(park.areaKm2).toBeCloseTo(548.37, 1);
    }

    const forest = cards[4];
    expect(forest.kind).toBe('forest');
    if (forest.kind === 'forest') {
      expect(forest.objectNumber).toBe('160_NE_143');
      expect(forest.mcpfeClass).toContain('MCPFE1.2');
    }
  });
});
