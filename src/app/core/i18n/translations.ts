import type { TelemetryMetric } from '../data/telemetry.service';
import type { BasemapId, OverlayId, ViewportPresetId } from '../gis/gis-catalog';

export type Locale = 'en' | 'fr';

export interface MetricTranslation {
  readonly label: string;
  readonly shortLabel: string;
}

export interface TranslationBundle {
  readonly pageTitle: string;
  readonly brandSubtitle: string;
  readonly guideToggleAria: string;
  readonly guideTitle: string;
  readonly guideSubtitle: string;
  readonly guideCloseAria: string;
  readonly guideBullets: {
    readonly weatherTitle: string;
    readonly weatherDesc: string;
    readonly solarTitle: string;
    readonly solarDesc: string;
    readonly natureTitle: string;
    readonly natureDesc: string;
  };
  readonly guideTryLabel: string;
  readonly guideTourSolar: string;
  readonly guideTourBln: string;
  readonly guideTourWeather: string;
  readonly guideStartCta: string;
  readonly guideFooter: string;
  readonly mapRegionAria: string;
  readonly zoomInTip: string;
  readonly zoomOutTip: string;
  readonly attributionsTip: string;
  readonly mapLoading: string;
  readonly coordBarAria: string;
  readonly mapControlsAria: string;
  readonly basemapGroupAria: string;
  readonly presetGroupAria: string;
  readonly localeGroupAria: string;
  readonly basemaps: Record<BasemapId, string>;
  readonly presets: Record<ViewportPresetId, string>;
  readonly searchLabel: string;
  readonly searchPlaceholder: string;
  readonly searchClearAria: string;
  readonly searchLoadingAria: string;
  readonly searchResultsAria: string;
  readonly searchUnavailable: string;
  readonly searchNoResults: string;
  readonly searchOrigins: {
    readonly address: string;
    readonly gg25: string;
    readonly sn25: string;
    readonly gazetteer: string;
    readonly zipcode: string;
    readonly parcel: string;
    readonly kantone: string;
    readonly district: string;
    readonly fallback: string;
  };
  readonly nearestStationTag: string;
  readonly awaySuffix: string;
  readonly inspectorSubtitlePlace: string;
  readonly inspectorSubtitleStation: string;
  readonly estSavingsYr: string;
  readonly estHouseholds: string;
  readonly householdsUnit: string;
  readonly technicalDetails: string;
  readonly coordinatesLv95: string;
  readonly coordinatesWgs84: string;
  readonly layersSectionAria: string;
  readonly layersTitle: string;
  readonly liveStations: string;
  readonly metricGroupAria: string;
  readonly legendAria: string;
  readonly legendBlnRing: string;
  readonly legendRiver: string;
  readonly legendLake: string;
  readonly legendNoData: string;
  readonly hydroEmptyHint: string;
  readonly layersHint: string;
  readonly opacity: string;
  readonly opacityAriaSuffix: string;
  readonly overlays: Record<OverlayId, string>;
  readonly metrics: Record<TelemetryMetric, MetricTranslation>;
  readonly kpiSectionAria: string;
  readonly live: string;
  readonly snapshot: string;
  readonly fogRisk: string;
  readonly stationsShort: string;
  readonly blnShort: string;
  readonly kwhYr: string;
  readonly kwhM2Yr: string;
  readonly sourceTags: {
    readonly bfe: string;
    readonly bafu: string;
    readonly meteoswiss: string;
    readonly solarCard: string;
    readonly parkCard: string;
    readonly forestCard: string;
  };
  readonly waterBodyTypes: {
    readonly river: string;
    readonly lake: string;
  };
  readonly solarSuitability: {
    readonly excellent: string;
    readonly veryGood: string;
    readonly good: string;
    readonly moderate: string;
    readonly low: string;
  };
  readonly inspectorAria: string;
  readonly inspectorTitle: string;
  readonly inspectorCloseAria: string;
  readonly queryingGeoAdmin: string;
  readonly loadingDetailsAria: string;
  readonly identifyErrorFallback: string;
  readonly emptyNoLayers: string;
  readonly emptyNoFeature: string;
  readonly live10m: string;
  readonly yes: string;
  readonly no: string;
  readonly spatialJoinTitle: string;
  readonly insideBln: string;
  readonly distanceToBln: string;
  readonly hydroLink: string;
  readonly blnPdfLink: string;
  readonly classPrefix: string;
  readonly airTemp: string;
  readonly thermalAnomaly: string;
  readonly humidity: string;
  readonly dewPoint: string;
  readonly solarRadiation: string;
  readonly windSpeed: string;
  readonly precipitation: string;
  readonly altitude: string;
  readonly waterBody: string;
  readonly quantileClass: string;
  readonly potential: string;
  readonly irradiance: string;
  readonly roofArea: string;
  readonly tiltAzimuth: string;
  readonly egid: string;
  readonly buildingId: string;
  readonly area: string;
  readonly totalArea: string;
  readonly objectId: string;
  readonly mcpfeClass: string;
  readonly announceBasemap: string;
  readonly announcePreset: string;
  readonly announceMovedTo: string;
  readonly announceEnabled: string;
  readonly announceDisabled: string;
  readonly announceStationsShown: string;
  readonly announceStationsHidden: string;
  readonly announceMetric: string;
  readonly announceStationSelected: string;
  readonly announceInspectorLoaded: string;
  readonly announceInspectorEmpty: string;
  readonly announceLocaleChanged: string;
}

export const TRANSLATIONS: Record<Locale, TranslationBundle> = {
  en: {
    pageTitle: 'SwissEcoLive — Swiss Environmental WebGIS (EPSG:2056)',
    brandSubtitle: 'Live weather, roof solar & protected nature',
    guideToggleAria: 'About SwissEcoLive & quick guide',
    guideTitle: 'What is SwissEcoLive?',
    guideSubtitle: 'Explore Switzerland’s live environment and renewable potential in one interactive map:',
    guideCloseAria: 'Close quick guide',
    guideBullets: {
      weatherTitle: 'Live Weather (10 min)',
      weatherDesc: 'Real-time MeteoSwiss stations: temp, wind, rain, solar radiation & fog risk.',
      solarTitle: 'Roof Solar Potential',
      solarDesc: 'Click any Swiss rooftop to estimate annual kWh, CHF value & households powered.',
      natureTitle: 'Protected Nature',
      natureDesc: 'Official BAFU landscapes (BLN), Swiss Parks, Forest Reserves & Neuchâtel biotopes.',
    },
    guideTryLabel: 'Try in 1 click:',
    guideTourSolar: 'Inspect a Neuchâtel rooftop',
    guideTourBln: 'Explore Creux du Van (BLN)',
    guideTourWeather: 'View live Swiss weather',
    guideStartCta: 'Start exploring',
    guideFooter: '100% Swiss Open Geodata (swisstopo · MeteoSwiss · BFE · BAFU · SITN)',
    mapRegionAria: 'Interactive Swiss map in EPSG:2056',
    zoomInTip: 'Zoom in',
    zoomOutTip: 'Zoom out',
    attributionsTip: 'Attributions',
    mapLoading: 'Loading Swiss LV95 map…',
    coordBarAria: 'Cursor coordinates and zoom level',
    mapControlsAria: 'Map controls',
    basemapGroupAria: 'Basemap',
    presetGroupAria: 'Region presets',
    localeGroupAria: 'Language',
    basemaps: {
      'pixelkarte-grau': 'Gray',
      'pixelkarte-farbe': 'Topo',
      swissimage: 'Aerial',
    },
    presets: {
      neuchatel: 'Neuchâtel',
      romandy: 'Romandy',
      switzerland: 'Switzerland',
    },
    searchLabel: 'Search Swiss address or place',
    searchPlaceholder: 'Search address or place…',
    searchClearAria: 'Clear search',
    searchLoadingAria: 'Searching Swiss locations',
    searchResultsAria: 'Location suggestions',
    searchUnavailable: 'Search service unavailable.',
    searchNoResults: 'No matching Swiss address or place.',
    searchOrigins: {
      address: 'Address',
      gg25: 'Municipality',
      sn25: 'Place',
      gazetteer: 'Place',
      zipcode: 'ZIP',
      parcel: 'Parcel',
      kantone: 'Canton',
      district: 'District',
      fallback: 'Place',
    },
    nearestStationTag: 'Nearest MeteoSwiss',
    awaySuffix: 'away',
    inspectorSubtitlePlace: 'Local weather, solar & nature profile',
    inspectorSubtitleStation: 'Live federal monitoring station',
    estSavingsYr: 'Est. value / yr',
    estHouseholds: 'Households powered',
    householdsUnit: 'homes',
    technicalDetails: 'Technical GIS details (LV95 / EGID)',
    coordinatesLv95: 'Swiss LV95',
    coordinatesWgs84: 'WGS84',
    layersSectionAria: 'Thematic map layers',
    layersTitle: 'Layers',
    liveStations: 'Live Stations',
    metricGroupAria: 'Station telemetry metric',
    legendAria: 'Color scale',
    legendBlnRing: 'Gold ring = inside BLN zone',
    legendRiver: 'River',
    legendLake: 'Lake',
    legendNoData: 'No data',
    hydroEmptyHint: 'Zoom out or select Switzerland to view national BAFU river stations.',
    layersHint: 'Click any station, roof, or protected zone to inspect details.',
    opacity: 'Opacity',
    opacityAriaSuffix: 'opacity',
    overlays: {
      'bfe-solar': 'Roof Solar Potential',
      'bafu-bln': 'BLN Landscapes',
      'bafu-parks': 'Swiss Parks',
      'bafu-forests': 'Forest Reserves',
      'sitn-reserves': 'NE Reserves & Biotopes',
    },
    metrics: {
      temp: { label: 'Air Temp', shortLabel: 'Temp' },
      anomaly: { label: 'Thermal Anomaly', shortLabel: 'Anomaly' },
      radiation: { label: 'Solar Radiation', shortLabel: 'Solar' },
      precip: { label: 'Precipitation', shortLabel: 'Rain' },
      wind: { label: 'Wind Speed', shortLabel: 'Wind' },
      humidity: { label: 'Humidity', shortLabel: 'RH' },
      hydro: { label: 'Water Stations', shortLabel: 'Hydro' },
    },
    kpiSectionAria: 'Swiss environmental summary',
    live: 'LIVE',
    snapshot: 'SNAPSHOT',
    fogRisk: 'Fog risk',
    stationsShort: 'st.',
    blnShort: 'BLN',
    kwhYr: 'kWh/yr',
    kwhM2Yr: 'kWh/m²·yr',
    sourceTags: {
      bfe: 'BFE',
      bafu: 'BAFU',
      meteoswiss: 'MeteoSwiss',
      solarCard: 'BFE Solar',
      parkCard: 'BAFU Park',
      forestCard: 'BAFU Forest',
    },
    waterBodyTypes: {
      river: 'River',
      lake: 'Lake',
    },
    solarSuitability: {
      excellent: 'Excellent',
      veryGood: 'Very good',
      good: 'Good',
      moderate: 'Moderate',
      low: 'Low',
    },
    inspectorAria: 'Feature inspector',
    inspectorTitle: 'Inspector',
    inspectorCloseAria: 'Close inspector',
    queryingGeoAdmin: 'Querying geo.admin.ch…',
    loadingDetailsAria: 'Loading feature details',
    identifyErrorFallback: 'Unable to reach geo.admin.ch Identify service.',
    emptyNoLayers:
      'Enable a federal overlay (e.g. Roof Solar Potential, BLN Landscapes, Swiss Parks, or Forest Reserves) to inspect features.',
    emptyNoFeature:
      'No queryable feature found at this point. Zoom closer to a rooftop or click inside a highlighted area.',
    live10m: 'LIVE 10 min',
    yes: 'Yes',
    no: 'No',
    spatialJoinTitle: 'BLN Protected Zone (EPSG:2056)',
    insideBln: 'Inside BLN',
    distanceToBln: 'Distance to BLN',
    hydroLink: 'Live hydro data (hydrodaten.admin.ch)',
    blnPdfLink: 'Official BLN fact sheet (PDF)',
    classPrefix: 'Class',
    airTemp: 'Air Temp',
    thermalAnomaly: 'Thermal Anomaly',
    humidity: 'Humidity',
    dewPoint: 'Dew Point',
    solarRadiation: 'Solar Radiation',
    windSpeed: 'Wind Speed',
    precipitation: 'Precipitation',
    altitude: 'Altitude',
    waterBody: 'Water Body',
    quantileClass: 'Quantile Class',
    potential: 'Potential',
    irradiance: 'Irradiance',
    roofArea: 'Roof area',
    tiltAzimuth: 'Tilt / Azimuth',
    egid: 'EGID',
    buildingId: 'Building ID',
    area: 'Area',
    totalArea: 'Total area',
    objectId: 'Object ID',
    mcpfeClass: 'MCPFE Class',
    announceBasemap: 'Basemap set to',
    announcePreset: 'Centered on',
    announceMovedTo: 'Moved to',
    announceEnabled: 'enabled',
    announceDisabled: 'disabled',
    announceStationsShown: 'Live stations shown',
    announceStationsHidden: 'Live stations hidden',
    announceMetric: 'Station metric set to',
    announceStationSelected: 'Selected station',
    announceInspectorLoaded: 'Inspector loaded features:',
    announceInspectorEmpty: 'No queryable features at this location',
    announceLocaleChanged: 'Language switched to English',
  },
  fr: {
    pageTitle: 'SwissEcoLive — WebGIS environnemental suisse (EPSG:2056)',
    brandSubtitle: 'Météo en direct, potentiel solaire & nature protégée',
    guideToggleAria: 'À propos de SwissEcoLive et guide rapide',
    guideTitle: 'À quoi sert SwissEcoLive ?',
    guideSubtitle: 'Explorez l’environnement suisse en direct et le potentiel solaire sur une seule carte :',
    guideCloseAria: 'Fermer le guide rapide',
    guideBullets: {
      weatherTitle: 'Météo en direct (10 min)',
      weatherDesc: 'Stations MétéoSuisse : température, vent, pluie, rayonnement et risque de brouillard.',
      solarTitle: 'Potentiel solaire des toits',
      solarDesc: 'Cliquez sur un bâtiment pour estimer kWh/an, valeur CHF et foyers couverts.',
      natureTitle: 'Nature protégée',
      natureDesc: 'Paysages IFP (OFEV), Parcs suisses, Réserves forestières et biotopes neuchâtelois.',
    },
    guideTryLabel: 'Essayer en 1 clic :',
    guideTourSolar: 'Inspecter un toit à Neuchâtel',
    guideTourBln: 'Explorer le Creux du Van (IFP)',
    guideTourWeather: 'Voir la météo suisse en direct',
    guideStartCta: 'Explorer la carte',
    guideFooter: '100 % Open Geodata suisse (swisstopo · MétéoSuisse · OFEN · OFEV · SITN)',
    mapRegionAria: 'Carte interactive de la Suisse en EPSG:2056',
    zoomInTip: 'Zoomer',
    zoomOutTip: 'Dézoomer',
    attributionsTip: 'Attributions',
    mapLoading: 'Chargement de la carte LV95…',
    coordBarAria: 'Coordonnées du curseur et niveau de zoom',
    mapControlsAria: 'Contrôles de la carte',
    basemapGroupAria: 'Fond de carte',
    presetGroupAria: 'Vues régionales',
    localeGroupAria: 'Langue',
    basemaps: {
      'pixelkarte-grau': 'Gris',
      'pixelkarte-farbe': 'Topo',
      swissimage: 'Aérien',
    },
    presets: {
      neuchatel: 'Neuchâtel',
      romandy: 'Romandie',
      switzerland: 'Suisse',
    },
    searchLabel: 'Rechercher une adresse ou un lieu en Suisse',
    searchPlaceholder: 'Rechercher un lieu ou une adresse…',
    searchClearAria: 'Effacer la recherche',
    searchLoadingAria: 'Recherche en cours',
    searchResultsAria: 'Suggestions de lieux',
    searchUnavailable: 'Service de recherche indisponible.',
    searchNoResults: 'Aucune adresse ou lieu suisse trouvé.',
    searchOrigins: {
      address: 'Adresse',
      gg25: 'Commune',
      sn25: 'Lieu',
      gazetteer: 'Lieu',
      zipcode: 'NPA',
      parcel: 'Parcelle',
      kantone: 'Canton',
      district: 'District',
      fallback: 'Lieu',
    },
    nearestStationTag: 'Station MétéoSuisse proche',
    awaySuffix: 'env.',
    inspectorSubtitlePlace: 'Profil météo, solaire & nature du lieu',
    inspectorSubtitleStation: 'Station fédérale de mesure en direct',
    estSavingsYr: 'Valeur est. / an',
    estHouseholds: 'Foyers couverts',
    householdsUnit: 'foyers',
    technicalDetails: 'Détails techniques SIG (LV95 / EGID)',
    coordinatesLv95: 'LV95 suisse',
    coordinatesWgs84: 'WGS84',
    layersSectionAria: 'Couches thématiques',
    layersTitle: 'Couches',
    liveStations: 'Stations en direct',
    metricGroupAria: 'Mesure des stations',
    legendAria: 'Échelle de couleurs',
    legendBlnRing: 'Anneau doré = en zone IFP',
    legendRiver: 'Rivière',
    legendLake: 'Lac',
    legendNoData: 'Sans donnée',
    hydroEmptyHint: 'Dézoomez ou cliquez sur Suisse pour voir les stations hydro OFEV.',
    layersHint: 'Cliquez sur une station, un toit ou une zone protégée pour inspecter.',
    opacity: 'Opacité',
    opacityAriaSuffix: 'opacité',
    overlays: {
      'bfe-solar': 'Potentiel solaire toitures',
      'bafu-bln': 'Paysages IFP / BLN',
      'bafu-parks': 'Parcs suisses',
      'bafu-forests': 'Réserves forestières',
      'sitn-reserves': 'Réserves & biotopes NE',
    },
    metrics: {
      temp: { label: 'Temp. air', shortLabel: 'Temp' },
      anomaly: { label: 'Anomalie thermique', shortLabel: 'Anomalie' },
      radiation: { label: 'Rayonnement solaire', shortLabel: 'Solaire' },
      precip: { label: 'Précipitations', shortLabel: 'Pluie' },
      wind: { label: 'Vent', shortLabel: 'Vent' },
      humidity: { label: 'Humidité', shortLabel: 'HR' },
      hydro: { label: 'Stations hydro', shortLabel: 'Hydro' },
    },
    kpiSectionAria: 'Synthèse environnementale suisse',
    live: 'DIRECT',
    snapshot: 'INSTANTANÉ',
    fogRisk: 'Risque brouillard',
    stationsShort: 'st.',
    blnShort: 'IFP',
    kwhYr: 'kWh/an',
    kwhM2Yr: 'kWh/m²·an',
    sourceTags: {
      bfe: 'OFEN',
      bafu: 'OFEV',
      meteoswiss: 'MétéoSuisse',
      solarCard: 'OFEN Solaire',
      parkCard: 'OFEV Parc',
      forestCard: 'OFEV Forêt',
    },
    waterBodyTypes: {
      river: 'Rivière',
      lake: 'Lac',
    },
    solarSuitability: {
      excellent: 'Excellent',
      veryGood: 'Très bon',
      good: 'Bon',
      moderate: 'Moyen',
      low: 'Faible',
    },
    inspectorAria: 'Inspecteur d’objet',
    inspectorTitle: 'Inspecteur',
    inspectorCloseAria: 'Fermer l’inspecteur',
    queryingGeoAdmin: 'Interrogation de geo.admin.ch…',
    loadingDetailsAria: 'Chargement des détails',
    identifyErrorFallback: 'Impossible de joindre le service Identify de geo.admin.ch.',
    emptyNoLayers:
      'Activez une couche fédérale (ex. Potentiel solaire toitures, Paysages IFP / BLN, Parcs suisses ou Réserves forestières) pour inspecter.',
    emptyNoFeature:
      'Aucun élément détaillé à cet endroit. Zoomez sur un toit ou cliquez dans une zone colorée.',
    live10m: 'DIRECT 10 min',
    yes: 'Oui',
    no: 'Non',
    spatialJoinTitle: 'Zone protégée IFP (EPSG:2056)',
    insideBln: 'Dans zone IFP',
    distanceToBln: 'Distance IFP',
    hydroLink: 'Données hydro en direct (hydrodaten.admin.ch)',
    blnPdfLink: 'Fiche officielle IFP / BLN (PDF)',
    classPrefix: 'Classe',
    airTemp: 'Temp. air',
    thermalAnomaly: 'Anomalie thermique',
    humidity: 'Humidité',
    dewPoint: 'Point de rosée',
    solarRadiation: 'Rayonnement solaire',
    windSpeed: 'Vitesse du vent',
    precipitation: 'Précipitations',
    altitude: 'Altitude',
    waterBody: 'Plan d’eau',
    quantileClass: 'Classe quantile',
    potential: 'Potentiel',
    irradiance: 'Irradiance',
    roofArea: 'Surface toiture',
    tiltAzimuth: 'Pente / Azimut',
    egid: 'EGID',
    buildingId: 'ID bâtiment',
    area: 'Surface',
    totalArea: 'Surface totale',
    objectId: 'ID objet',
    mcpfeClass: 'Classe MCPFE',
    announceBasemap: 'Fond de carte réglé sur',
    announcePreset: 'Centré sur',
    announceMovedTo: 'Déplacé vers',
    announceEnabled: 'activée',
    announceDisabled: 'désactivée',
    announceStationsShown: 'Stations en direct affichées',
    announceStationsHidden: 'Stations en direct masquées',
    announceMetric: 'Mesure sélectionnée :',
    announceStationSelected: 'Station sélectionnée :',
    announceInspectorLoaded: 'Objets chargés :',
    announceInspectorEmpty: 'Aucun objet interrogeable ici',
    announceLocaleChanged: 'Langue changée en français',
  },
};
