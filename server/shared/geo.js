'use strict';

// Where routers and targets are, worked out without any outside service.
//
// Carriers name routers after the city they are in ("ae1.edge2.sydney1.level3.net", "lax-b22..."), so a
// hop's reverse DNS often gives its location. The country an address is REGISTERED in says little about
// where it answers from (anycast, CDNs, global carriers), so it is only a last resort, for a target.
//
// Every guess must also be physically possible: light in fibre covers about 100 km per millisecond of
// round trip, so something that answers in 2 ms cannot be on another continent.

// name | country | lat | lon | codes used in router names (airport codes, carrier abbreviations)
// The first city of a country stands in for the whole country.
const TABLE = `
Auckland|NZ|-36.85|174.76|akl akld auck auckland
Wellington|NZ|-41.29|174.78|wlg wlgn wellington
Christchurch|NZ|-43.53|172.64|chc christchurch
Hamilton|NZ|-37.79|175.28|
Tauranga|NZ|-37.69|176.17|
Palmerston North|NZ|-40.36|175.61|
Dunedin|NZ|-45.87|170.50|
Porirua|NZ|-41.13|174.84|
Sydney|AU|-33.87|151.21|syd sydn sydnau sydp sydo sydney
Melbourne|AU|-37.81|144.96|mel melb mlbnau melbourne
Brisbane|AU|-27.47|153.03|bne brisbane
Perth|AU|-31.95|115.86|perth prthau
Adelaide|AU|-34.93|138.60|adl adelaide
Canberra|AU|-35.28|149.13|cbr canberra
Suva|FJ|-18.14|178.44|suv suva
Port Moresby|PG|-9.44|147.18|
Port Vila|VU|-17.73|168.32|
Noumea|NC|-22.27|166.45|noumea
Papeete|PF|-17.54|-149.57|ppt papeete
Apia|WS|-13.83|-171.77|
Nuku'alofa|TO|-21.14|-175.20|
Rarotonga|CK|-21.21|-159.78|
Hagatna|GU|13.47|144.75|gum guam
Honolulu|US-HI|21.31|-157.86|hnl honolulu
Singapore|SG|1.35|103.82|sin sng sgp sngpsi singapore
Kuala Lumpur|MY|3.14|101.69|kul kualalumpur
Jakarta|ID|-6.21|106.85|cgk jkt jakarta
Bangkok|TH|13.76|100.50|bkk bangkok
Manila|PH|14.60|120.98|mnl manila
Hanoi|VN|21.03|105.85|hanoi
Ho Chi Minh City|VN|10.82|106.63|sgn hcm
Phnom Penh|KH|11.56|104.92|pnh
Vientiane|LA|17.98|102.63|
Yangon|MM|16.87|96.20|rgn
Bandar Seri Begawan|BN|4.90|114.94|bwn
Dili|TL|-8.56|125.57|
Hong Kong|HK|22.32|114.17|hkg hnk newthk hongkong
Macau|MO|22.20|113.54|mfm
Taipei|TW|25.03|121.57|tpe taipei
Tokyo|JP|35.68|139.69|tyo nrt hnd tky tok tokyjp tokyo
Osaka|JP|34.69|135.50|osa kix osakjp osaka
Seoul|KR|37.57|126.98|icn sel seoul
Beijing|CN|39.90|116.41|pek beijing
Shanghai|CN|31.23|121.47|sha pvg shanghai
Guangzhou|CN|23.13|113.26|can guangzhou
Ulaanbaatar|MN|47.89|106.91|
Mumbai|IN|19.08|72.88|bom mum mumbai
Delhi|IN|28.61|77.21|del delhi
Chennai|IN|13.08|80.27|maa chn chennai
Bangalore|IN|12.97|77.59|blr bangalore bengaluru
Hyderabad|IN|17.39|78.49|hyd hyderabad
Dhaka|BD|23.81|90.41|dac dhaka
Kathmandu|NP|27.72|85.32|ktm kathmandu
Colombo|LK|6.93|79.86|cmb colombo
Karachi|PK|24.86|67.00|khi karachi
Male|MV|4.18|73.51|
Thimphu|BT|27.47|89.64|
Dubai|AE|25.20|55.27|dxb dubai fujairah
Doha|QA|25.29|51.53|doh doha
Manama|BH|26.23|50.59|bah
Muscat|OM|23.59|58.41|mct muscat
Kuwait City|KW|29.38|47.98|kwi
Riyadh|SA|24.71|46.68|ruh riyadh
Jeddah|SA|21.49|39.19|jed jeddah
Tel Aviv|IL|32.08|34.78|tlv telaviv
Amman|JO|31.95|35.93|amm
Beirut|LB|33.89|35.50|bey
Istanbul|TR|41.01|28.98|ist istanbul
Almaty|KZ|43.24|76.89|ala almaty
Tashkent|UZ|41.30|69.24|tas
Tbilisi|GE|41.72|44.83|tbs
Yerevan|AM|40.18|44.51|evn
Baku|AZ|40.41|49.87|
Johannesburg|ZA|-26.20|28.05|jnb johannesburg
Cape Town|ZA|-33.92|18.42|cpt capetown
Nairobi|KE|-1.29|36.82|nbo nairobi
Mombasa|KE|-4.04|39.67|mba mombasa
Lagos|NG|6.52|3.38|los lagos
Accra|GH|5.60|-0.19|acc accra
Cairo|EG|30.04|31.24|cai cairo
Casablanca|MA|33.57|-7.59|cmn casablanca
Tunis|TN|36.81|10.18|tun
Port Louis|MU|-20.16|57.50|mru
Dar es Salaam|TZ|-6.79|39.21|dar
Kampala|UG|0.35|32.58|ebb
Kigali|RW|-1.94|30.06|kgl
Luanda|AO|-8.84|13.23|lad
Dakar|SN|14.72|-17.47|dkr
Saint-Denis|RE|-20.88|55.45|
London|GB|51.51|-0.13|lon ldn lhr londen londra london slough
Manchester|GB|53.48|-2.24|mnc manchester
Edinburgh|GB|55.95|-3.19|edi edinburgh
Dublin|IE|53.35|-6.26|dub dublin
Paris|FR|48.86|2.35|par prs cdg parsfr paris
Marseille|FR|43.30|5.37|mrs mei marseille
Amsterdam|NL|52.37|4.90|ams adm amstnl amsterdam
Brussels|BE|50.85|4.35|bru brussels
Luxembourg|LU|49.61|6.13|lux
Frankfurt|DE|50.11|8.68|fra ffm frf frnkge frankfurt
Berlin|DE|52.52|13.41|ber berlin
Hamburg|DE|53.55|9.99|ham hbg hamburg
Munich|DE|48.14|11.58|muc munich
Dusseldorf|DE|51.23|6.77|dus dusseldorf
Nuremberg|DE|49.45|11.08|nbg nbg1 nuremberg
Falkenstein|DE|50.48|12.37|fsn falkenstein
Zurich|CH|47.38|8.54|zrh zch zurich
Geneva|CH|46.20|6.14|gva geneva
Vienna|AT|48.21|16.37|vie win vienna
Milan|IT|45.46|9.19|mil mxp mlnoit milan milano
Rome|IT|41.90|12.50|rom fco rome
Madrid|ES|40.42|-3.70|mad mdrdsp madrid
Barcelona|ES|41.39|2.17|bcn barcelona
Lisbon|PT|38.72|-9.14|lis lisbon
Copenhagen|DK|55.68|12.57|cph kbn copenhagen
Stockholm|SE|59.33|18.07|sto arn stockholm
Oslo|NO|59.91|10.75|osl oso oslo
Trondheim|NO|63.43|10.39|trd
Helsinki|FI|60.17|24.94|hel hls helsinki
Reykjavik|IS|64.15|-21.94|kef rkv reykjavik
Warsaw|PL|52.23|21.01|waw warsaw
Prague|CZ|50.08|14.44|prg prague
Bratislava|SK|48.15|17.11|bts
Budapest|HU|47.50|19.04|bud budapest
Bucharest|RO|44.43|26.10|buh otp bucharest
Sofia|BG|42.70|23.32|sof sofia
Belgrade|RS|44.79|20.45|beg belgrade
Zagreb|HR|45.82|15.98|zag zagreb
Ljubljana|SI|46.06|14.51|lju
Athens|GR|37.98|23.73|ath athens
Nicosia|CY|35.19|33.38|
Valletta|MT|35.90|14.51|
Tallinn|EE|59.44|24.75|tll tallinn
Riga|LV|56.95|24.11|rix riga
Vilnius|LT|54.69|25.28|vno vilnius
Kyiv|UA|50.45|30.52|kbp kiev kyiv
Chisinau|MD|47.01|28.86|kiv
Minsk|BY|53.90|27.57|msq
Moscow|RU|55.76|37.62|mow svo moscow
Saint Petersburg|RU|59.93|30.34|
Los Angeles|US-CA|34.05|-118.24|lax lsanca losangeles
San Jose|US-CA|37.34|-121.89|sjc sjo snj snjsca sanjose
Palo Alto|US-CA|37.44|-122.14|pao pal plalca paloalto
San Francisco|US-CA|37.77|-122.42|sfo snfcca sanfrancisco
San Diego|US-CA|32.72|-117.16|san-diego sandiego
Seattle|US-WA|47.61|-122.33|sea sttlwa seattle
Portland|US-OR|45.52|-122.68|pdx portland
Hillsboro|US-OR|45.52|-122.99|hio hil hillsboro
Las Vegas|US-NV|36.17|-115.14|las lasvegas
Phoenix|US-AZ|33.45|-112.07|phx phoenix
Salt Lake City|US-UT|40.76|-111.89|slc saltlakecity
Denver|US-CO|39.74|-104.99|den dnvrco denver
Dallas|US-TX|32.78|-96.80|dfw dls dal dllstx dallas
Houston|US-TX|29.76|-95.37|iah hou hstntx houston
Kansas City|US-MO|39.10|-94.58|mci kansascity
Minneapolis|US-MN|44.98|-93.27|msp minneapolis
Madison|US-WI|43.07|-89.40|msn mdsnwi
Chicago|US-IL|41.88|-87.63|ord chi chcgil chicago
Atlanta|US-GA|33.75|-84.39|atl atlnga atlanta
Miami|US-FL|25.76|-80.19|mia miamfl miami
Columbus|US-OH|39.96|-83.00|cmh columbus
Ashburn|US-VA|39.04|-77.49|iad ash asbnva ashburn
Washington|US-DC|38.91|-77.04|was dca wdc washington
Philadelphia|US-PA|39.95|-75.17|phl philadelphia
New York|US-NY|40.71|-74.01|nyc nyk jfk lga nycmny newyork
Newark|US-NJ|40.74|-74.17|ewr nwrknj newark
Boston|US-MA|42.36|-71.06|bos bstnma boston
Toronto|CA-ON|43.65|-79.38|yyz tor toronto
Montreal|CA-QC|45.50|-73.57|yul mtl montreal
Vancouver|CA-BC|49.28|-123.12|yvr vancouver
Calgary|CA-AB|51.05|-114.07|yyc calgary
Mexico City|MX|19.43|-99.13|mex mexicocity
Queretaro|MX|20.59|-100.39|qro queretaro
Guatemala City|GT|14.63|-90.51|gua
San Jose (Costa Rica)|CR|9.93|-84.08|
Panama City|PA|8.98|-79.52|pty panama
San Juan|PR|18.47|-66.11|sju
Bogota|CO|4.71|-74.07|bog bogota
Quito|EC|-0.18|-78.47|uio quito
Lima|PE|-12.05|-77.04|lim lima
Santiago|CL|-33.45|-70.67|scl santiago
Buenos Aires|AR|-34.60|-58.38|eze bue buenosaires
Montevideo|UY|-34.90|-56.16|mvd montevideo
Asuncion|PY|-25.26|-57.58|asu
Sao Paulo|BR|-23.55|-46.63|gru sao saopaulo
Rio de Janeiro|BR|-22.91|-43.17|gig rio riodejaneiro
Fortaleza|BR|-3.73|-38.53|for fortaleza
Curitiba|BR|-25.43|-49.27|cwb curitiba
Caracas|VE|10.48|-66.90|ccs
`;

const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const PLACES = TABLE.trim().split('\n').map((line) => {
  const [name, where, lat, lon, codes] = line.split('|');
  const [cc, state] = where.split('-');
  return { name, cc, state: state || null, lat: Number(lat), lon: Number(lon), codes: codes.split(' ').filter(Boolean) };
});
const BY_CODE = new Map(PLACES.flatMap((p) => p.codes.map((c) => [c, p])));
const byName = (name) => PLACES.find((p) => p.name === name);

// The city that stands for a country. Largest hub rather than whatever is listed first
const COUNTRY = new Map();
for (const p of PLACES) if (!COUNTRY.has(p.cc)) COUNTRY.set(p.cc, p);
COUNTRY.set('US', byName('Los Angeles'));
COUNTRY.set('UK', byName('London'));

// Names used for a place in target names that aren't the city itself
const ALIASES = [
  [/\bn(?:orth(?:ern)?|\.)? virginia\b/, 'Ashburn'], [/\boregon\b/, 'Portland'], [/\bohio\b/, 'Columbus'],
  [/\bn(?:orthern|\.)? california\b/, 'San Jose'],
];

const RAD = Math.PI / 180;
function distanceKm(a, b) {
  const s = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2
    + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Could `place` answer `origin` in `rttMs`? The slack covers an origin that is only roughly known. */
function reachable(origin, place, rttMs) {
  if (rttMs == null || !origin) return true;
  return distanceKm(origin, place) <= rttMs * 100 + 300;
}

/** The city in a router's hostname, or null when there is none or more than one candidate. */
function locateHostname(rdns) {
  if (!rdns) return null;
  const labels = plain(rdns).split('.').filter(Boolean);
  const domain = labels.slice(-2).join('.');
  const found = new Set();
  for (const token of labels.slice(0, -2).join('-').split(/[^a-z0-9]+/)) {
    const code = token.replace(/\d+[a-z]?$/, '');
    let p = BY_CODE.get(token) || BY_CODE.get(code);
    // Arelion (twelve99, formerly Telia) calls Los Angeles "las", which is Las Vegas to everyone else
    if (code === 'las' && /^(twelve99|telia)/.test(domain)) p = byName('Los Angeles');
    if (p) found.add(p);
  }
  return found.size === 1 ? [...found][0] : null;
}

/** Where a target says it is, from a name such as "[IN] Vultr - Mumbai". `exact` = a city was named. */
function locateName(name) {
  const text = plain(name);
  const tag = String(name).match(/\[([A-Z]{2})(?:\/([A-Z]{2}))?\]/);
  const cc = tag ? (tag[1] === 'UK' ? 'GB' : tag[1]) : null;
  const ok = (p) => !cc || p.cc === cc;
  for (const [re, city] of ALIASES) if (re.test(text) && ok(byName(city))) return { place: byName(city), exact: true };
  const city = PLACES.find((p) => ok(p) && new RegExp(`\\b${plain(p.name)}\\b`).test(text));
  if (city) return { place: city, exact: true };
  if (!cc) return null;
  const place = (tag[2] && PLACES.find((p) => p.cc === cc && p.state === tag[2])) || COUNTRY.get(cc);
  return place ? { place, exact: false } : null;
}

const countryPlace = (cc) => COUNTRY.get(cc) || null;

/** A location typed by a person: a city we know, or "lat, lon". Null when it is neither. */
function parseLocation(text) {
  const t = String(text || '').trim();
  const m = t.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (m) {
    const lat = Number(m[1]), lon = Number(m[2]);
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { name: 'This server', cc: null, lat, lon } : null;
  }
  return PLACES.find((p) => plain(p.name) === plain(t)) || null;
}

module.exports = { locateHostname, locateName, countryPlace, parseLocation, reachable, distanceKm };
