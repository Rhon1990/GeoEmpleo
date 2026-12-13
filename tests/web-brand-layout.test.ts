import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse, parseFragment, type DefaultTreeAdapterTypes, type ParserError } from 'parse5';

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const html = await readFile(new URL('../apps/web-preview/public/index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../apps/web-preview/public/styles.css', import.meta.url), 'utf8');
const selectCss = await readFile(new URL('../apps/web-preview/public/select-controls.css', import.meta.url), 'utf8');
const submissionCss = await readFile(new URL('../apps/web-preview/public/submission.css', import.meta.url), 'utf8');
const publishHtml = await readFile(new URL('../apps/web-preview/public/publish.html', import.meta.url), 'utf8');
const manageHtml = await readFile(new URL('../apps/web-preview/public/manage.html', import.meta.url), 'utf8');
const privacyHtml = await readFile(new URL('../apps/web-preview/public/privacy.html', import.meta.url), 'utf8');
const app = await readFile(new URL('../apps/web-preview/public/app.mjs', import.meta.url), 'utf8');
const googleMap = await readFile(new URL('../apps/web-preview/public/google-map.mjs', import.meta.url), 'utf8');
const parseErrors: ParserError[] = [];
const document = parse(html, { onParseError: error => parseErrors.push(error) });

function elements(node: Node): Element[] {
  const matches = 'tagName' in node ? [node] : [];
  if (!('childNodes' in node)) return matches;
  return matches.concat(node.childNodes.flatMap(elements));
}

const allElements = elements(document);

function attribute(element: Element, name: string): string | undefined {
  return element.attrs.find(candidate => candidate.name === name)?.value;
}

function hasClass(element: Element, className: string): boolean {
  return attribute(element, 'class')?.split(/\s+/).includes(className) ?? false;
}

function textContent(node: Node): string {
  if ('value' in node) return node.value;
  if (!('childNodes' in node)) return '';
  return node.childNodes.map(textContent).join('');
}

function elementWithClass(root: Node, tagName: string, className: string): Element | undefined {
  return elements(root).find(element => element.tagName === tagName && hasClass(element, className));
}

function directElementChildren(element: Element): Element[] {
  return element.childNodes.filter((child): child is Element => 'tagName' in child);
}

function ruleForSelector(cssText: string, selector: string): string {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|})\\s*${escapedSelector}\\{([^}]*)\\}`).exec(cssText);
  assert.ok(match, `Expected a CSS rule for ${selector}`);
  return match[1];
}

function lastRuleForSelector(cssText: string, selector: string): string {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = [...cssText.matchAll(new RegExp(`(?:^|})\\s*${escapedSelector}\\{([^}]*)\\}`, 'g'))];
  assert.ok(matches.length > 0, `Expected a CSS rule for ${selector}`);
  return matches.at(-1)![1];
}

function rulesForSelector(cssText: string, selector: string): string[] {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...cssText.matchAll(new RegExp(`(?:^|})\\s*${escapedSelector}\\{([^}]*)\\}`, 'g'))]
    .map(match => match[1]);
}

function mediaBlockForViewport(cssText: string, viewportWidth: number): string | undefined {
  const mediaPattern = /@media\(max-width:(\d+)px\)\{/g;
  const matches = [...cssText.matchAll(mediaPattern)]
    .filter(match => Number(match[1]) >= viewportWidth && match.index !== undefined)
    .sort((left, right) => Number(left[1]) - Number(right[1]));

  for (const match of matches) {
    const bodyStart = match.index + match[0].length;
    let depth = 1;
    for (let index = bodyStart; index < cssText.length; index += 1) {
      if (cssText[index] === '{') depth += 1;
      if (cssText[index] === '}') depth -= 1;
      if (depth === 0) return cssText.slice(bodyStart, index);
    }
  }
  return undefined;
}

function mediaBlocksForMaxWidth(cssText: string, maxWidth: number): string[] {
  const mediaPattern = /@media\(max-width:(\d+)px\)\{/g;
  return [...cssText.matchAll(mediaPattern)]
    .filter(match => Number(match[1]) === maxWidth && match.index !== undefined)
    .map(match => {
      const bodyStart = match.index! + match[0].length;
      let depth = 1;
      for (let index = bodyStart; index < cssText.length; index += 1) {
        if (cssText[index] === '{') depth += 1;
        if (cssText[index] === '}') depth -= 1;
        if (depth === 0) return cssText.slice(bodyStart, index);
      }
      return '';
    });
}

function relativeLuminance(hex: string): number {
  const shorthand = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex);
  const normalized = shorthand
    ? `#${shorthand[1]}${shorthand[1]}${shorthand[2]}${shorthand[2]}${shorthand[3]}${shorthand[3]}`
    : hex;
  const channels = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(normalized)?.slice(1);
  assert.ok(channels, `Expected a three- or six-digit hex colour, received ${hex}`);
  const linear = channels.map(channel => {
    const value = Number.parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function openAccessMessageInHeader(root: Node): Element | undefined {
  const siteHeader = elements(root).find(
    element => element.tagName === 'header' && hasClass(element, 'site-header'),
  );
  if (!siteHeader) return undefined;

  return elements(siteHeader).find(element => {
    const containsMessage = element.childNodes.some(
      child => 'value' in child && child.value.trim() === 'Sin registro',
    );
    if (!containsMessage) return false;

    let container: Node | null = element;
    while (container && 'tagName' in container) {
      const role = attribute(container, 'role')?.toLowerCase();
      if (
        ['a', 'button', 'input'].includes(container.tagName) ||
        role === 'button' ||
        role === 'link'
      ) {
        return false;
      }
      if (container === siteHeader) break;
      container = container.parentNode;
    }
    return true;
  });
}

test('index.html parses without HTML errors', () => {
  assert.deepEqual(parseErrors, []);
});

test('brands all entry points as GeoEmpleo360 with petrol, saffron, petrol wordmark', () => {
  assert.match(html, /<title>Geoempleo360<\/title>/);
  assert.match(html, /aria-label="GeoEmpleo360, inicio"/);
  assert.match(publishHtml, /<title>Publicar una oferta · GeoEmpleo360<\/title>/);
  assert.match(manageHtml, /<title>Gestionar mi oferta · GeoEmpleo360<\/title>/);
  assert.match(privacyHtml, /<title>Privacidad y cookies · GeoEmpleo360<\/title>/);
  assert.match(privacyHtml, /GeoEmpleo360 permite buscar ofertas/);

  for (const page of [html, publishHtml, manageHtml]) {
    const parsed = parse(page);
    const nodes = elements(parsed);
    const brand = nodes.find(element => hasClass(element, 'brand-name'));
    assert.ok(brand, 'each page should render the shared wordmark');
    const pieces = elements(brand).filter(element =>
      ['brand-geo', 'brand-empleo', 'brand-360'].some(className => hasClass(element, className)));
    assert.deepEqual(pieces.map(textContent), ['geo', 'empleo', '360']);
  }

  assert.match(css, /\.brand-geo\s*\{color:var\(--petrol\)\}/);
  assert.match(css, /\.brand-empleo\s*\{color:var\(--saffron\)\}/);
  assert.match(css, /\.brand-360\s*\{color:var\(--petrol\)\}/);
  assert.match(submissionCss, /\.brand \.brand-geo[^}]*var\(--petroleum\)/);
  assert.match(submissionCss, /\.brand \.brand-empleo[^}]*var\(--saffron\)/);
  assert.match(submissionCss, /\.brand \.brand-360[^}]*var\(--petroleum\)/);
});

test('stylesheet and application cache keys identify the current releases', () => {
  const stylesheet = allElements.find(element =>
    element.tagName === 'link'
    && attribute(element, 'rel') === 'stylesheet'
    && attribute(element, 'href')?.startsWith('/styles.css'),
  );

  assert.ok(stylesheet, 'Expected the page stylesheet link');
  assert.match(
    attribute(stylesheet, 'href')!,
    /(?:[?&]v=)20261213-pagination(?:&|$)/,
  );
  assert.match(html, /app\.mjs\?v=20261213-pagination/);
  assert.match(app, /presentation\.mjs\?v=20261213-pagination/);
  assert.match(app, /map-loading\.mjs\?v=20261206-map-module-recovery-2/);
});

test('about dialog identifies the released web interface version', () => {
  assert.match(html, /Versión web 1\.0\.10/);
});

test('map module cache key identifies the loader recovery release', () => {
  assert.match(
    app,
    /from '\.\/google-map\.mjs\?v=20261206-map-loader-retry'/,
  );
});

test('header uses the Ruta G mark and split wordmark', () => {
  const brandMarks = allElements.filter(element => hasClass(element, 'brand-mark'));
  assert.equal(brandMarks.length, 1);

  const route = elementWithClass(brandMarks[0], 'path', 'route');
  const destination = elementWithClass(brandMarks[0], 'path', 'destination');
  const destinationDot = elementWithClass(brandMarks[0], 'circle', 'destination-dot');
  assert.equal(attribute(route!, 'd'), 'M42.5 18.2A18 18 0 1 0 42 39.1');
  assert.equal(attribute(destination!, 'd'), 'M28 28h15v11');
  assert.deepEqual(
    ['cx', 'cy', 'r'].map(name => attribute(destinationDot!, name)),
    ['43', '43', '6'],
  );

  const geo = allElements.find(element => hasClass(element, 'brand-geo'));
  const empleo = allElements.find(element => hasClass(element, 'brand-empleo'));
  assert.ok(geo);
  assert.ok(empleo);
  assert.equal(textContent(geo).trim(), 'geo');
  assert.equal(textContent(empleo).trim(), 'empleo');
});

test('favicon PNG is linked and the Ruta G vector remains available', async () => {
  const favicon = allElements.find(
    element => element.tagName === 'link' && attribute(element, 'rel') === 'icon',
  );
  assert.ok(favicon);

  const href = attribute(favicon, 'href');
  assert.ok(href);
  assert.equal(href, '/favicon.png');
  const faviconSvg = parseFragment(await readFile(new URL('../apps/web-preview/public/favicon.svg', import.meta.url), 'utf8'));
  const route = elements(faviconSvg).find(
    element => element.tagName === 'path' && attribute(element, 'd') === 'M42.5 18.2A18 18 0 1 0 42 39.1',
  );
  const destination = elements(faviconSvg).find(
    element => element.tagName === 'path' && attribute(element, 'd') === 'M28 28h15v11',
  );
  const destinationDot = elements(faviconSvg).find(
    element => element.tagName === 'circle'
      && attribute(element, 'cx') === '43'
      && attribute(element, 'cy') === '43'
      && attribute(element, 'r') === '6',
  );
  assert.ok(route);
  assert.ok(destination);
  assert.ok(destinationDot);
});

test('page has one visually hidden GeoEmpleo360 heading', () => {
  const headings = allElements.filter(element => element.tagName === 'h1');
  assert.equal(headings.length, 1);
  assert.equal(textContent(headings[0]).trim(), 'GeoEmpleo360');
  assert.ok(hasClass(headings[0], 'visually-hidden'));
  assert.match(css, /\.visually-hidden\{[^}]*position:absolute[^}]*clip(?:-path)?:/);
});

test('muted text token meets WCAG AA contrast on white', () => {
  const muted = css.match(/--muted:(#[0-9a-f]{6})/i)?.[1];
  const white = css.match(/--white:(#[0-9a-f]{3,6})/i)?.[1];
  const paper = css.match(/--paper:(#[0-9a-f]{3,6})/i)?.[1];
  assert.ok(muted);
  assert.ok(white);
  assert.ok(paper);
  assert.ok(
    contrastRatio(muted, white) >= 4.5,
    `${muted} has insufficient contrast on ${white}`,
  );
  assert.ok(
    contrastRatio(muted, paper) >= 4.5,
    `${muted} has insufficient contrast on ${paper}`,
  );
  assert.match(css, /\.site-header nav a,\.site-header nav button\{[^}]*color:var\(--muted\)/);
  assert.match(css, /\.field-label\{[^}]*color:var\(--muted\)/);
  for (const selector of [
    '.search-bar input::placeholder',
    '.location-line',
    '.meta-tag',
    '.card-footer',
    '.catalog-note',
    '.site-footer',
    '.detail-employer',
    '.detail-facts dt',
    '.detail-note',
    '.detail-provenance',
  ]) assert.match(ruleForSelector(css, selector), /color:var\(--muted\)/, selector);
});

test('el mapa distingue los pines normales y la zona amarilla de la oferta coral', () => {
  assert.match(ruleForSelector(css, '.job-pin'), /background:var\(--petrol\)/);
  assert.match(lastRuleForSelector(css, '.job-pin.selected'), /background:var\(--offer-active\)[^}]*color:#fff/);
  assert.match(lastRuleForSelector(css, '.job-pin.previewed:not(.selected)'), /background:var\(--offer-active\)/);
  assert.match(ruleForSelector(css, '.origin-pin'), /background:var\(--saffron\)[^}]*color:#392d0f/);
  assert.match(lastRuleForSelector(css, '.job-card.selected'), /border-color:var\(--offer-active\)/);
  assert.match(googleMap, /strokeColor:'#086071'/);
  assert.match(googleMap, /fillColor:'#f5b944'/);
  assert.doesNotMatch(`${css}\n${googleMap}`, /#254631|#d5ec83|#6f8f47|#4e7950|#6ea967/i);
});

test('advanced markers use the current Google Maps click event', () => {
  assert.match(googleMap, /marker\.addEventListener\('gmp-click'/);
  assert.doesNotMatch(googleMap, /marker\.addListener\('click'/);
});

test('la oferta activa cambia a coral sin dibujar texto sobre el mapa', () => {
  assert.match(css, /\.job-pin\.previewed:not\(\.selected\)\{background:var\(--offer-active\)/);
  assert.doesNotMatch(css, /\.job-pin\[data-active-offer\]::after/);
  assert.doesNotMatch(googleMap, /data-active-offer|dataset\.activeOffer/);
});

test('las tarjetas dejan crecer títulos y datos largos sin recortarlos', () => {
  assert.match(lastRuleForSelector(css, '.job-card'), /min-height:350px/);
  assert.doesNotMatch(lastRuleForSelector(css, '.job-card'), /(?:^|;)height:350px(?:;|$)/);
  assert.match(lastRuleForSelector(css, '.card-open'), /flex:1 0 auto/);
  assert.match(lastRuleForSelector(css, '.card-open'), /overflow:visible/);
  assert.doesNotMatch(lastRuleForSelector(css, '.job-card h3'), /-webkit-line-clamp/);
});

test('tablet header wraps its search without hiding controls at 800px', () => {
  const tabletRules = mediaBlockForViewport(css, 800);
  assert.ok(tabletRules, 'Expected a responsive header rule that applies at 800px');
  assert.match(tabletRules, /\.site-header\{[^}]*flex-wrap:wrap/);
  assert.match(tabletRules, /\.search-bar\{[^}]*order:3[^}]*flex-basis:100%[^}]*min-width:0/);
  assert.doesNotMatch(tabletRules, /\.open-access\{[^}]*display:none/);
});

test('mobile cards use a single-column results grid', () => {
  const mobileRules = mediaBlockForViewport(css, 780);
  assert.ok(mobileRules, 'Expected a responsive rule that applies at 780px');
  assert.match(mobileRules, /\.job-list\{[^}]*grid-template-columns:1fr/);
});

test('mobile map exposes an accessible visible-zone carousel and one favorites entry point',()=>{
  const featured=allElements.find(element=>attribute(element,'id')==='mobile-featured-offer');
  const map=allElements.find(element=>attribute(element,'id')==='google-map');
  assert.ok(featured&&map);
  assert.ok(elements(featured.parentNode!).indexOf(map)<elements(featured.parentNode!).indexOf(featured));
  for(const id of ['show-saved','today-offers','mobile-zone-offers-title','mobile-zone-offers-counter','featured-previous','featured-card','featured-next'])assert.ok(allElements.some(element=>attribute(element,'id')===id));
  assert.equal(attribute(allElements.find(element=>attribute(element,'id')==='featured-previous')!,'aria-label'),'Oferta anterior');
  assert.equal(attribute(allElements.find(element=>attribute(element,'id')==='featured-next')!,'aria-label'),'Oferta siguiente');
  const previous=allElements.find(element=>attribute(element,'id')==='featured-previous')!;
  const next=allElements.find(element=>attribute(element,'id')==='featured-next')!;
  const previousIcon=elements(previous).find(element=>hasClass(element,'arrow-back-ios-icon'));
  const nextIcon=elements(next).find(element=>hasClass(element,'arrow-forward-ios-icon'));
  assert.equal(textContent(previous).trim(),'');
  assert.equal(textContent(next).trim(),'');
  assert.ok(previousIcon&&nextIcon);
  assert.equal(attribute(previousIcon,'aria-hidden'),'true');
  assert.equal(attribute(nextIcon,'aria-hidden'),'true');
  const carouselNavigation=allElements.find(element=>hasClass(element,'mobile-carousel-navigation'));
  assert.ok(carouselNavigation);
  assert.deepEqual(
    elements(carouselNavigation).map(element=>attribute(element,'id')).filter(Boolean),
    ['featured-previous','mobile-zone-offers-counter','featured-next'],
  );
  const actions=allElements.find(element=>hasClass(element,'search-actions'));
  assert.ok(actions);
  assert.deepEqual(elements(actions).filter(element=>element.tagName==='button').map(element=>attribute(element,'id')),['mobile-filter-toggle','show-saved','today-offers','without-location-toggle']);
  assert.equal(textContent(elements(actions).find(element=>attribute(element,'id')==='show-saved')!), 'Favoritos (0)');
  const today=elements(actions).find(element=>attribute(element,'id')==='today-offers')!;
  assert.equal(textContent(today),'Ofertas del día');
  assert.equal(attribute(today,'hidden'),'');
  assert.equal(attribute(today,'aria-pressed'),'false');
  assert.match(textContent(allElements.find(element=>attribute(element,'id')==='mobile-clear-filters')!),/Limpiar filtros/);
  assert.equal(attribute(allElements.find(element=>attribute(element,'id')==='mobile-clear-filters')!,'hidden'),'');
  const favorites=allElements.find(element=>attribute(element,'id')==='saved-dialog');
  assert.ok(favorites);
  assert.ok(elements(favorites).some(element=>attribute(element,'id')==='saved-offers'));
  for(const id of ['save-search','share-search','share-status','saved-searches']){
    assert.equal(elements(favorites).some(element=>attribute(element,'id')===id),false);
  }
  assert.doesNotMatch(textContent(favorites),/Búsquedas|Añadir búsqueda|Compartir búsqueda/);
  assert.match(app,/const count=retention\.savedOffers\(\)\.length/);
  assert.doesNotMatch(app,/const count=retention\.savedOffers\(\)\.length\+retention\.savedSearches\(\)\.length/);
  assert.match(css,/\.search-actions\{display:flex/);
  assert.match(ruleForSelector(css,'#today-offers[hidden]'),/display:none/);
  assert.match(ruleForSelector(css,'.mobile-featured-offer'),/display:none/);
  const mobileRules=mediaBlocksForMaxWidth(css,780).join('\n');
  assert.doesNotMatch(css,/#new-since|#new-since-list|#new-filter-clear/);
  assert.match(mobileRules,/\.mobile-featured-offer\{[^}]*display:block/);
  assert.match(mobileRules,/\.mobile-carousel-navigation\{[^}]*display:flex[^}]*align-items:center/);
  assert.match(mobileRules,/\.mobile-offer-carousel\{[^}]*display:block/);
  assert.match(mobileRules,/\.mobile-offer-track\{[^}]*overflow-x:auto[^}]*scroll-snap-type:x mandatory/);
  assert.match(mobileRules,/\.mobile-offer-slide\{[^}]*scroll-snap-align:center/);
  assert.match(mobileRules,/\.mobile-featured-offer \.job-card\{[^}]*height:auto;min-height:220px/);
  assert.match(mobileRules,/\.mobile-carousel-arrow\{[^}]*min-width:44px[^}]*min-height:44px[^}]*border:0[^}]*background:transparent/);
  assert.doesNotMatch(mobileRules,/\.mobile-carousel-arrow\{[^}]*border-radius/);
  assert.match(css,/\.carousel-arrow-icon\{[^}]*width:24px[^}]*height:24px/);
  assert.match(css,/\.arrow-back-ios-icon\{[^}]*arrow-back-ios\.svg/);
  assert.match(css,/\.arrow-forward-ios-icon\{[^}]*arrow-forward-ios\.svg/);
  assert.doesNotMatch(mobileRules,/\.mobile-carousel-arrow\{[^}]*position:absolute/);
  assert.match(mobileRules,/\.mobile-featured-offer \.job-visual-frame\{[^}]*display:block/);
  assert.match(mobileRules,/\.job-visual-frame\{[^}]*height:5\dpx/);
  assert.match(mobileRules,/\.mobile-featured-offer \.card-footer \.offer-actions\{[^}]*position:static/);
  assert.match(mobileRules,/\.mobile-featured-offer \.offer-actions-toggle\{[^}]*position:absolute[^}]*top:8px[^}]*right:8px/);
  assert.match(mobileRules,/\.mobile-featured-offer \.offer-actions-menu\{[^}]*top:48px[^}]*right:8px[^}]*bottom:auto/);
  assert.match(mobileRules,/\.mobile-featured-offer \.job-visual\.logo-brand img\{[^}]*width:auto[^}]*height:auto[^}]*max-width:calc\(100% - 28px\)[^}]*max-height:40px/);
  assert.doesNotMatch(mobileRules,/\.mobile-featured-offer \.job-visual img\{[^}]*width:42px[^}]*height:42px/);
  assert.match(mobileRules,/\.dynamic-map\{[^}]*height:38dvh/);
  assert.match(app,/querySelector\('#mobile-clear-filters'\)\.addEventListener\('click',clear\)/);
  assert.match(app,/import \{createMobileOfferCarousel,featuredMapOfferId,mobileOfferCarouselSlides\} from '\.\/mobile-offer-carousel\.mjs\?v=[^']+'/);
  assert.match(app,/function renderMobileOfferCarousel\(offers\)/);
  assert.match(app,/renderMobileOfferCarousel\(mapController\?mapResults:\[\]\)/);
  assert.match(app,/updateMapWithoutLosingJobs\([\s\S]*?mapController=null;[\s\S]*?renderMobileOfferCarousel\(\[\]\)/);
  assert.match(app,/const sameOffers=featuredCarousel\.matches\(offers\)/);
  assert.match(app,/if\(sameOffers\)return/);
  assert.doesNotMatch(app,/featuredCard\.replaceChildren\(\.\.\.\(results\.length\?\[card\(results\[0\]\)\]/);
  assert.match(app,/mobileOfferCarouselSlides\(featuredOffers,state\)/);
  assert.match(app,/slides\.offers\.map\(call\s*=>\s*\{[\s\S]*mobile-offer-slide/);
  assert.match(app,/featuredPrevious\.addEventListener\('click'/);
  assert.match(app,/featuredNext\.addEventListener\('click'/);
  assert.match(app,/featuredCard\.addEventListener\('scrollend',settleMobileCarousel\)/);
  assert.match(app,/featuredCard\.addEventListener\('scroll'/);
});

test('el mapa no contiene controles antiguos de última visita',()=>{
  const map=allElements.find(element=>attribute(element,'id')==='map-panel')!;
  assert.equal(elements(map).some(element=>attribute(element,'id')==='new-since'),false);
  assert.doesNotMatch(textContent(map),/Nuevas desde mi última visita/);
});

test('map does not cover offers with an information panel on desktop or mobile',()=>{
  assert.ok(!allElements.some(element=>hasClass(element,'map-footer')));
  assert.doesNotMatch(app, /#map-footnote/);
});

test('Material Symbols muestra corazón, compartir, navegación y más opciones sin botones circulares',async()=>{
  for(const icon of ['favorite-outline','favorite-filled','share','more-vert','location-on','close','arrow-back-ios','arrow-forward-ios']){
    const svg=await readFile(new URL(`../apps/web-preview/public/icons/material-symbols/${icon}.svg`,import.meta.url),'utf8');
    assert.match(svg,/<svg[^>]+viewBox=/);
  }
  assert.match(css,/\.card-footer\{[^}]*position:relative[^}]*flex-direction:column/);
  assert.match(css,/\.save-offer\{[^}]*width:36px[^}]*height:36px/);
  assert.match(css,/\.card-footer \.offer-actions\{[^}]*position:absolute[^}]*right:10px/);
  assert.match(css,/\.offer-actions-menu \.save-offer\{[^}]*position:static/);
  assert.match(css,/\.favorite-icon\{[^}]*favorite-outline\.svg/);
  assert.match(css,/\.save-offer\[aria-pressed="true"\] \.favorite-icon\{[^}]*favorite-filled\.svg/);
  assert.match(css, /--favorite:#c62828/);
  assert.match(ruleForSelector(css,'.save-offer'),/color:var\(--favorite\)/);
  assert.match(css,/\.share-icon\{[^}]*share\.svg/);
  assert.match(css,/\.more-vert-icon\{[^}]*more-vert\.svg/);
  assert.doesNotMatch(ruleForSelector(css,'.save-offer'),/border-radius:50%/);
  assert.doesNotMatch(ruleForSelector(css,'.offer-actions-toggle'),/border-radius:50%/);
  assert.match(app,/button\.setAttribute\('aria-pressed',String\(saved\)\)/);
  assert.match(app,/button\.prepend\(materialIcon\('share-icon'\)\)/);
  assert.match(app,/toggle\.append\(materialIcon\('more-vert-icon'\)\)/);
});

test('cada tarjeta abre un menú de tres acciones y conserva el detalle al pulsar la tarjeta',()=>{
  assert.match(app,/function offerActionsMenu\(call\)/);
  assert.match(app,/footer\.append\(original\?\?element\('span',call\.id\),offerActionsMenu\(call\)\)/);
  assert.match(app,/shareOfferButton\(call,\{label:'Compartir oferta'/);
  assert.match(app,/offerMapLink\(call,\{className:'offer-menu-location'/);
  assert.match(app,/button\.addEventListener\('click', \(\) => showDetail\(call\)\)/);
});

test('el detalle prioriza salida, favorito y ubicación antes de datos y descripción',()=>{
  assert.match(app,/function detailActions\(call,presentation\)/);
  assert.match(app,/sourceLink\(presentation\.sourceLink,call\.sourceUrl,'primary-button'\)/);
  assert.match(app,/detailSecondary\.append\(saveOfferButton\(call,\{showLabel:true,savedLabel:'En favoritos'/);
  assert.match(app,/shareOfferButton\(call,\{label:'Compartir'/);
  assert.match(app,/offerMapLink\(call,\{className:'detail-map-link'/);
  assert.match(app,/body\.append\(brandHeader,title,detailActions\(call,presentation\),facts\)/);
  assert.match(ruleForSelector(css,'.detail-actions'),/display:grid/);
  assert.match(ruleForSelector(css,'.detail-actions .primary-button'),/min-height:48px/);
  assert.match(ruleForSelector(css,'.detail-actions .primary-button'),/width:100%/);
  assert.match(ruleForSelector(css,'.detail-secondary-actions'),/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(ruleForSelector(css,'.detail-secondary-actions>a,.detail-secondary-actions>button'),/min-height:48px/);
  const mobileRules=mediaBlocksForMaxWidth(css,780).join('\n');
  assert.match(mobileRules,/\.detail-secondary-actions>a,\.detail-secondary-actions>button\{[^}]*flex-direction:column/);
});

test('favoritos ofrece compartir, ubicación y eliminación accesible mediante X',()=>{
  assert.match(app,/function savedOfferActions\(item\)/);
  assert.match(app,/shareOfferButton\(item,\{label:null/);
  assert.match(app,/offerMapLink\(item,\{className:'saved-offer-location'/);
  assert.match(app,/materialIcon\('close-icon'\)/);
  assert.match(app,/remove\.setAttribute\('aria-label',`Eliminar de favoritos: \$\{item\.title\}`\)/);
  assert.doesNotMatch(app,/element\('button','(?:Quitar|Eliminar)'\).*item\.title/);
  assert.match(ruleForSelector(css,'.saved-offer-actions'),/display:flex/);
  assert.match(ruleForSelector(css,'.saved-offer-actions>a,.saved-offer-actions>button'),/width:44px[^}]*height:44px/);
  assert.match(ruleForSelector(css,'.remove-saved-offer'),/color:var\(--favorite\)/);
});

test('job cards expose their real source while decorative geometry stays hidden', () => {
  assert.match(app, /visual\.setAttribute\('aria-hidden','true'\)/);
  assert.match(app,/visualFrame\.append\(visual\)/);
  assert.doesNotMatch(app,/source-pill/);
  assert.doesNotMatch(app, /visual\.append\([^\n]*call\.source/);
  assert.match(
    app,
    /setAttribute\('aria-label', `Ver oferta: \$\{call\.title\}\. Fuente: \$\{call\.source\}`\)/,
    'Expected the card action to announce its real source once',
  );
});

test('header contains the only public search form and open-access message', () => {
  const forms = allElements.filter(element => attribute(element, 'id') === 'search-form');
  assert.equal(forms.length, 1);
  assert.equal(forms[0].tagName, 'form');

  let ancestor = forms[0].parentNode;
  let belongsToHeader = false;
  while (ancestor) {
    if ('tagName' in ancestor && ancestor.tagName === 'header' && hasClass(ancestor, 'site-header')) {
      belongsToHeader = true;
      break;
    }
    ancestor = 'parentNode' in ancestor ? ancestor.parentNode : null;
  }
  assert.equal(belongsToHeader, true);
  assert.ok(openAccessMessageInHeader(document));
});

test('open-access message must be informational and inside the site header', () => {
  const invalidExamples = [
    '<header class="site-header"></header><footer><span>Sin registro</span></footer>',
    '<header class="site-header"><button>Sin registro</button></header>',
    '<header class="site-header"><a href="/registro">Sin registro</a></header>',
    '<header class="site-header"><input value="Sin registro"></header>',
    '<header class="site-header"><span role="button">Sin registro</span></header>',
    '<header class="site-header"><span role="link">Sin registro</span></header>',
    '<header class="site-header"><button><span>Sin registro</span></button></header>',
  ];

  for (const invalidHtml of invalidExamples) {
    assert.equal(openAccessMessageInHeader(parse(invalidHtml)), undefined);
  }
});

test('legacy intro is absent and the page keeps one Google Map', () => {
  assert.equal(allElements.filter(element => hasClass(element, 'intro')).length, 0);
  assert.equal(allElements.filter(element => attribute(element, 'id') === 'google-map').length, 1);
});

test('workspace composes results and map as its only visual columns', () => {
  const workspaces = allElements.filter(element => hasClass(element, 'workspace'));
  assert.equal(workspaces.length, 1);

  const columns = directElementChildren(workspaces[0]);
  assert.equal(columns.length, 2);
  assert.ok(hasClass(columns[0], 'results-panel'));
  assert.equal(attribute(columns[0], 'id'), 'results');
  assert.ok(hasClass(columns[1], 'map-panel'));
});

test('map controls overlay the single map and keep approved labels', () => {
  const mapPanel = allElements.find(element => hasClass(element, 'map-panel'));
  const mapOverlay = allElements.find(element => hasClass(element, 'map-overlay'));
  const googleMaps = allElements.filter(element => attribute(element, 'id') === 'google-map');
  assert.ok(mapPanel);
  assert.ok(mapOverlay);
  assert.equal(mapOverlay.parentNode, mapPanel);
  assert.equal(googleMaps.length, 1);

  const mapPanelChildren = directElementChildren(mapPanel);
  const overlayIndex = mapPanelChildren.indexOf(mapOverlay);
  assert.notEqual(overlayIndex, -1);
  assert.equal(mapPanelChildren[overlayIndex + 1], googleMaps[0]);

  const mapActions = elements(mapOverlay).find(element => hasClass(element, 'map-actions'));
  assert.ok(mapActions);
  const approvedLabels = new Map([
    ['use-location', 'Usar mi ubicación'],
    ['choose-origin', 'Elegir mi zona'],
    ['search-area', 'Actualizar esta zona'],
    ['show-all-map', 'Ver España'],
  ]);
  for (const [id, label] of approvedLabels) {
    const action: Element | undefined = elements(mapActions).find(
      element => attribute(element, 'id') === id,
    );
    assert.ok(action, `Expected #${id} inside the map overlay`);
    assert.equal(textContent(action).trim(), label);
  }
});

test('map toolbar has one location action and keeps the geolocation control', () => {
  assert.equal(allElements.some(element => attribute(element, 'id') === 'return-origin'), false);
  assert.ok(allElements.some(element => attribute(element, 'id') === 'use-location'));
  assert.match(app, /querySelector\('#use-location'\)\.addEventListener/);
  assert.doesNotMatch(app, /return-origin|return_origin/);
});

test('location failure feedback uses the existing modal outside the map and location dropdown', () => {
  const status = allElements.find(element => attribute(element, 'id') === 'origin-status');
  const mapPanel = allElements.find(element => attribute(element, 'id') === 'map-panel');
  const locationPanel = allElements.find(element => attribute(element, 'id') === 'location-panel');
  const permissionDialog = allElements.find(element => attribute(element, 'id') === 'location-permission-dialog');
  const locationField = allElements.find(element => hasClass(element, 'location-field'));
  const locationSummary = allElements.find(element => attribute(element, 'id') === 'location-summary');
  assert.ok(status);
  assert.ok(mapPanel);
  assert.ok(locationPanel);
  assert.ok(permissionDialog);
  assert.ok(locationField);
  assert.ok(locationSummary);
  assert.equal(hasClass(status, 'visually-hidden'), true);
  assert.equal(attribute(permissionDialog, 'aria-labelledby'), 'location-permission-title');
  assert.match(app, /showLocationFailure\(position\.status\)/);
  assert.equal(status.parentNode, locationField);
  assert.notEqual(status.parentNode, locationPanel);
  assert.notEqual(status.parentNode, mapPanel);
  assert.notEqual(permissionDialog.parentNode, mapPanel);
});

test('map controls expose matching accessible names and hidden labels', () => {
  const approvedLabels = new Map([
    ['use-location', 'Usar mi ubicación'],
    ['choose-origin', 'Elegir mi zona'],
    ['search-area', 'Actualizar esta zona'],
    ['show-all-map', 'Ver España'],
  ]);

  for (const [id, label] of approvedLabels) {
    const action = allElements.find(element => attribute(element, 'id') === id);
    assert.ok(action, `Expected #${id}`);
    assert.equal(action.tagName, 'button');
    assert.equal(attribute(action, 'aria-label'), label, `Expected #${id} aria-label`);
    assert.equal(attribute(action, 'data-tooltip'), label, `Expected #${id} tooltip`);
    const hiddenLabels = elements(action).filter(element => hasClass(element, 'visually-hidden'));
    assert.equal(hiddenLabels.length, 1, `Expected one hidden label in #${id}`);
    assert.equal(textContent(hiddenLabels[0]).trim(), label);
  }
});

test('map controls use one decorative inline icon per action', () => {
  for (const id of [
    'use-location',
    'choose-origin',
    'search-area',
    'show-all-map',
  ]) {
    const action = allElements.find(element => attribute(element, 'id') === id);
    assert.ok(action, `Expected #${id}`);
    const icons = elements(action).filter(element => element.tagName === 'svg');
    assert.equal(icons.length, 1, `Expected one inline SVG in #${id}`);
    assert.equal(attribute(icons[0], 'aria-hidden'), 'true');
    assert.equal(attribute(icons[0], 'focusable'), 'false');
  }
});

test('map action toolbar keeps compact targets and CSS-only tooltips', () => {
  assert.match(ruleForSelector(css, '.map-actions button'), /position:relative/);
  assert.match(ruleForSelector(css, '.map-actions button'), /width:44px/);
  assert.match(ruleForSelector(css, '.map-actions button'), /height:44px/);
  assert.match(ruleForSelector(css, '.map-actions button svg'), /width:22px[^}]*height:22px/);
  assert.match(
    ruleForSelector(css, '.map-actions button::after'),
    /content:attr\(data-tooltip\)/,
  );
  assert.match(
    ruleForSelector(css, '.map-actions button:hover::after,.map-actions button:focus-visible::after'),
    /opacity:1/,
  );
  assert.match(ruleForSelector(css, '.map-actions button:first-child::after'), /left:0/);
  assert.match(ruleForSelector(css, '.map-actions button:last-child::after'), /right:0/);
  assert.match(ruleForSelector(css, '.map-actions button.touch-hint::after'), /opacity:1[^}]*visibility:visible/);
  assert.equal(allElements.some(element => attribute(element, 'id') === 'map-location-feedback'), false);
});

test('desktop shell gives the workspace the actual remaining viewport height', () => {
  const rootRule = ruleForSelector(css, ':root');
  const bodyRule = ruleForSelector(css, 'body');
  const mainRule = ruleForSelector(css, 'main');
  const workspaceRule = ruleForSelector(css, '.workspace');
  const resultsRule = ruleForSelector(css, '.results-panel');
  const mapPanelRule = ruleForSelector(css, '.map-panel');
  const mapRule = ruleForSelector(css, '.dynamic-map');
  const footerRule = ruleForSelector(css, '.site-footer');

  assert.doesNotMatch(rootRule, /--workspace-offset/);
  assert.match(bodyRule, /height:100vh/);
  assert.match(bodyRule, /height:100dvh/);
  assert.match(bodyRule, /display:grid/);
  assert.match(bodyRule, /grid-template-rows:auto minmax\(0,1fr\) auto/);

  assert.match(mainRule, /width:100%/);
  assert.match(mainRule, /max-width:none/);
  assert.match(mainRule, /padding:0/);
  assert.match(mainRule, /display:grid/);
  assert.match(mainRule, /grid-template-rows:auto minmax\(0,1fr\)/);
  assert.match(mainRule, /min-height:0/);

  assert.match(workspaceRule, /display:grid/);
  assert.match(
    workspaceRule,
    /grid-template-columns:minmax\(480px,1fr\) minmax\(480px,1fr\)/,
  );
  assert.match(workspaceRule, /min-height:0/);
  assert.doesNotMatch(workspaceRule, /(?:d)?vh|workspace-offset/);
  assert.match(resultsRule, /overflow:auto/);
  assert.match(resultsRule, /min-height:0/);
  assert.doesNotMatch(resultsRule, /max-height|(?:d)?vh|workspace-offset/);
  assert.match(mapPanelRule, /min-height:0/);
  assert.match(mapRule, /height:100%/);
  assert.match(mapRule, /min-height:0/);
  assert.doesNotMatch(mapRule, /(?:d)?vh|workspace-offset/);
  assert.doesNotMatch(footerRule, /position:(?:absolute|fixed|sticky)/);

  assert.match(
    css,
    /#search-area\{[^}]*background:var\(--petrol\)[^}]*border-color:var\(--petrol\)[^}]*color:#fff/,
  );
  assert.match(
    css,
    /\.map-overlay\{[^}]*width:calc\(100% - 24px\)[^}]*justify-content:center[^}]*overflow:visible/,
  );
  assert.match(css, /\.map-actions\{[^}]*flex-wrap:nowrap[^}]*justify-content:center/);
  assert.doesNotMatch(css, /\.map-footer(?:\{|\s|:)/);
});

test('tablet layout avoids minimum-column horizontal overflow', () => {
  const tabletRules = mediaBlockForViewport(css, 900);
  assert.ok(tabletRules, 'Expected a responsive workspace rule that applies at 900px');
  assert.match(
    tabletRules,
    /\.workspace\{[^}]*(?:grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)|flex-direction:column)/,
  );
  assert.doesNotMatch(tabletRules, /\.workspace\{[^}]*minmax\((?:4[8-9]\d|[5-9]\d\d)px/);
  assert.match(tabletRules, /\.job-list\{[^}]*grid-template-columns:1fr/);
});

test('mobile preserves document flow with a single visible workspace panel', () => {
  const mobileRules = mediaBlockForViewport(css, 780);
  assert.ok(mobileRules, 'Expected a responsive workspace rule that applies at 780px');
  assert.match(mobileRules, /body\{[^}]*display:block[^}]*height:auto/);
  assert.match(mobileRules, /main\{[^}]*display:block/);
  assert.match(mobileRules, /\.workspace\{[^}]*display:flex[^}]*flex-direction:column/);
  assert.match(mobileRules, /\.workspace\[data-view="jobs"\] \.map-panel[^}]*display:none/);
  assert.match(mobileRules, /\.workspace\[data-view="map"\] \.results-panel[^}]*display:none/);
  assert.match(ruleForSelector(css,'.mobile-view-switch'), /display:none/);
  const switcher=allElements.find(node=>hasClass(node,'mobile-view-switch'));
  assert.ok(switcher);
  assert.equal(attribute(switcher,'role'),'group');
  assert.equal(attribute(switcher,'aria-label'),'Vista principal');
  const buttons=elements(switcher).filter(node=>node.tagName==='button');
  assert.deepEqual(buttons.map(node=>attribute(node,'data-workspace-view')),['map','jobs']);
  assert.deepEqual(buttons.map(node=>attribute(node,'aria-pressed')),['true','false']);
  const workspace=allElements.find(node=>hasClass(node,'workspace'));
  assert.equal(workspace&&attribute(workspace,'data-view'),'map');
});

test('secondary filters collapse on narrow or short windows and stay visible on roomy desktops',()=>{
  const toggle=allElements.find(node=>attribute(node,'id')==='mobile-filter-toggle');
  const filters=allElements.find(node=>attribute(node,'id')==='advanced-filters');
  assert.ok(toggle&&filters);
  assert.equal(attribute(toggle,'aria-expanded'),'false');
  assert.equal(attribute(toggle,'aria-controls'),'advanced-filters');
  assert.match(ruleForSelector(css,'.search-actions .mobile-filter-toggle'),/display:none/);
  const compact=css.match(/@media\(max-width:1100px\),\(max-height:800px\)\{([\s\S]*?)\n\}/)?.[1];
  assert.ok(compact,'Both narrow tablets and wide, short laptops need the filter disclosure');
  assert.match(compact,/\.search-actions \.mobile-filter-toggle\{[^}]*display:inline-flex/);
  assert.match(compact,/\.advanced-filters\[data-expanded="false"\]\{[^}]*display:none/);
  assert.match(compact,/#mobile-clear-filters\{[^}]*display:inline-flex/);
  assert.match(compact,/#clear-filters\{[^}]*display:none/);
  assert.doesNotMatch(compact,/\.workspace|\.mobile-view-switch|#show-saved|#today-offers/);
});

test('mobile floating clear is outside the collapsed filters and reuses the clear action',()=>{
  const floating=allElements.find(node=>attribute(node,'id')==='mobile-floating-clear-filters');
  assert.ok(floating);
  assert.equal(attribute(floating,'hidden'),'');
  const advanced=allElements.find(node=>attribute(node,'id')==='advanced-filters')!;
  assert.ok(!elements(advanced).includes(floating));
  assert.match(app,/querySelector\('#mobile-floating-clear-filters'\)\.hidden=!filtersActive/);
  assert.match(app,/querySelector\('#mobile-floating-clear-filters'\)\.addEventListener\('click',clear\)/);
  assert.match(ruleForSelector(css,'#mobile-floating-clear-filters'),/display:none/);
  // El mismo bloque que muestra Filtros debe mostrar también el flotante.
  const compactRules=css.match(/@media\(max-width:1100px\),\(max-height:800px\)\{([\s\S]*?)\n\}/)?.[1]??'';
  assert.match(compactRules,/\.search-actions \.mobile-filter-toggle\{[^}]*display:inline-flex/);
  assert.match(compactRules,/#mobile-floating-clear-filters\{[^}]*position:fixed/);
  assert.match(compactRules,/\.filter-bar #mobile-clear-filters\{[^}]*display:none/);
  assert.match(compactRules,/\.filter-bar #clear-filters[^}]*display:none/);
});

test('empty-state clear actions defer to the floating clear without hiding expansion actions',()=>{
  const compact=css.match(/@media\(max-width:1100px\),\(max-height:800px\)\{([\s\S]*?)\n\}/)?.[1]??'';
  assert.match(compact,/body:has\(#mobile-floating-clear-filters:not\(\[hidden\]\)\) \[data-recovery-action="clear"\]\{display:none\}/);
  assert.match(app,/button\.dataset\.recoveryAction=action\?\?''/);
  for(const id of ['empty-clear','map-empty-secondary']){
    assert.equal(attribute(allElements.find(node=>attribute(node,'id')===id)!,'data-recovery-action'),'clear');
  }
});

test('clear filters follows the areas and distance instead of the search shortcuts', () => {
  const filterBar=allElements.find(element=>hasClass(element,'filter-bar'))!;
  const rows=allElements.find(element=>attribute(element,'id')==='employment-filters')!;
  assert.deepEqual(elements(rows).filter(element=>element.tagName==='select').map(element=>attribute(element,'id')),['employer-filter','modality-filter','schedule-filter','contract-filter']);
  assert.deepEqual(elements(filterBar).filter(element=>['categories','radius-trigger','clear-filters','mobile-clear-filters'].includes(attribute(element,'id')??'')).map(element=>attribute(element,'id')),['categories','radius-trigger','clear-filters','mobile-clear-filters']);
  assert.ok(allElements.indexOf(rows)<allElements.indexOf(filterBar));
  const mobileRules=mediaBlocksForMaxWidth(css,780).join('\n');
  assert.match(mobileRules,/\.filter-bar #mobile-clear-filters\{[^}]*min-height:44px/);
});

test('mobile map overlay stays compact and centered above the map', () => {
  const mobileRules = mediaBlocksForMaxWidth(css, 780);
  assert.ok(mobileRules.length > 0, 'Expected a responsive rule at 780px');
  const overlayRules = mobileRules.flatMap(block =>
    [...block.matchAll(/\.map-overlay\{([^}]*)\}/g)].map(match => match[1]),
  );
  assert.ok(overlayRules.length > 0, 'Expected a map overlay rule at 780px');
  assert.match(
    overlayRules.at(-1)!,
    /position:absolute[^}]*left:50%[^}]*width:calc\(100% - 20px\)[^}]*transform:translateX\(-50%\)/,
  );
});

test('category rail reserves clear-button space only where the inline desktop button is visible',()=>{
  const reserved=css.match(/@media\(min-width:1101px\) and \(max-width:1359px\) and \(min-height:801px\)\{([\s\S]*?)\n\}/)?.[1]??'';
  assert.match(reserved,/\.advanced-filters:has\(#clear-filters:not\(\[hidden\]\)\) \.categories\{width:calc\(100% - 160px\)\}/);
});

test('filter controls constrain horizontal scrolling to the category rail', () => {
  assert.match(lastRuleForSelector(css, '.filter-bar'), /min-width:0/);
  assert.match(rulesForSelector(css, '.filter-controls').join(';'), /min-width:0/);
  const categories = rulesForSelector(css, '.categories')
    .find(rule => rule.includes('overscroll-behavior-inline:contain'));
  assert.ok(categories, 'Expected the category rail scrolling rule');
  assert.match(categories, /width:100%/);
  assert.match(categories, /max-width:100%/);
  assert.match(categories, /overflow-x:auto/);
  assert.match(categories, /overscroll-behavior-inline:contain/);
});

test('mobile category rail keeps its height and stays within the viewport at 768px', () => {
  const mobileRules = mediaBlocksForMaxWidth(css, 780).join('\n');
  assert.ok(mobileRules, 'Expected responsive rules that apply at 768px');
  assert.match(mobileRules, /\.filter-controls\{[^}]*flex-direction:column/);
  assert.match(mobileRules, /\.categories\{[^}]*flex:0 0 auto/);
  assert.match(mobileRules, /\.categories\{[^}]*min-height:48px/);
  assert.match(mobileRules, /\.categories\{[^}]*align-items:center/);
  assert.ok(
    css.lastIndexOf('.categories{flex:0 0 auto') > css.lastIndexOf('.categories{width:100%'),
    'The mobile flex override must follow the general flex rule in the stylesheet',
  );
});

test('desktop clear filters stays compact in the secondary filters row', () => {
  const mobileRules = mediaBlocksForMaxWidth(css, 780).join('\n');
  assert.match(mobileRules, /\.filter-controls\{[^}]*flex:1 0 100%/);
  assert.match(
    mobileRules,
    /#clear-filters\{[^}]*align-self:flex-end[^}]*flex:none[^}]*min-height:38px[^}]*margin-left:auto/,
  );
});

test('narrow mobile stacks flexible fields without shrinking touch controls', () => {
  const narrowRules = mediaBlockForViewport(css, 480);
  assert.ok(narrowRules, 'Expected a responsive rule that applies at 480px');
  assert.match(narrowRules, /\.proximity-bar label:first-child,\.proximity-bar label:nth-child\(2\)\{[^}]*min-width:0[^}]*width:100%/);
  assert.match(narrowRules, /\.proximity-bar input,\.proximity-bar select\{[^}]*width:100%/);
  assert.match(narrowRules, /\.map-actions\{[^}]*max-width:100%/);
  assert.doesNotMatch(narrowRules, /\.map-overlay\{[^}]*position:static/);
  assert.match(lastRuleForSelector(css, '.map-actions button'), /width:44px[^}]*height:44px/);
});

test('el buscador desplegable cabe en el ancho del filtro en móviles estrechos', () => {
  const mobileRules = mediaBlocksForMaxWidth(selectCss, 780).join('\n');
  assert.match(mobileRules, /\.searchable-select-panel\{[^}]*width:100%[^}]*max-width:100%/);
});

test('map offer groups stay within the visible viewport', () => {
  assert.match(lastRuleForSelector(css, '.map-job-group'), /max-width:min\(340px,calc\(100vw - 48px\)\)/);
});
