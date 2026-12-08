import {collections} from './works-data.mjs';

const asset = (id, small = false) => '/media/works/' + String(id).padStart(3, '0') + (small ? '-small' : '') + '.webp';

function showcaseSource(id, sizes, wide = false) {
  const base = '/media/works/showcase/' + String(id).padStart(3, '0');
  const widths = wide ? [480, 960, 1536] : [480, 960];
  const sources = widths.map(width => `${base}-${width}.webp ${width}w`).join(', ');
  return `src="${base}-960.webp" srcset="${sources}" sizes="${sizes}"`;
}

function collection(c, group) {
  const title = c.t(...group.title);
  const captions = new Map(group.photos.flatMap(([ms, en, ids]) => ids.map(id => [id, c.t(ms, en)])));
  const photo = (id, source) => {
    const caption = captions.get(id);
    return `<a class="works-photo" href="${asset(id)}" data-work-photo data-caption="${caption}" aria-label="${caption} · ${c.t('Foto','Photo')} ${id}"><img data-site-photo ${source} alt="${caption}" loading="lazy" decoding="async"></a>`;
  };
  const rest = [...captions.keys()].filter(id => !group.covers.includes(id));
  return `<section class="works-group" id="${group.id}" aria-labelledby="title-${group.id}">
    <header><h2 id="title-${group.id}">${title}</h2><p>${c.t(...group.description)}</p></header>
    <div class="works-grid">${group.covers.map(id => photo(id, showcaseSource(id, '(min-width: 2240px) 680px, 31vw'))).join('')}</div>
    <details class="works-extra"><summary><span class="works-see">${c.t('Lihat semua','View all')} ${captions.size} ${c.t('foto','photos')}</span><span class="works-less">${c.t('Paparkan lebih sedikit','Show fewer photos')}</span>${c.icon('chevron')}</summary><div class="works-grid">${rest.map(id => photo(id, `src="${asset(id,true)}"`)).join('')}</div></details>
  </section>`;
}

export const worksPage = {
  title: ['Site Works', 'Kerja di Tapak'],
  description: ['See BUSRA’s site photographs of aluminium doors, windows, glazing, balustrades and other installations. Browse real work by trade.', 'Lihat foto kerja BUSRA di tapak termasuk pintu dan tingkap aluminium, pemasangan kaca, balustrad dan kerja lain mengikut kategori.'],
  render(c) {
    const {t,icon} = c;
    const feature = (id, name, priority) => `<a class="works-photo works-feature" href="${asset(id)}" data-work-photo data-caption="${name}" aria-label="${name}"><img data-site-photo ${showcaseSource(id, priority ? '(min-width: 2240px) 1370px, 61vw' : '(min-width: 2240px) 700px, 33vw', priority)} alt="${name}" decoding="async" ${priority ? 'fetchpriority="high"' : ''}></a>`;
    return `<article class="works wrap" data-works>
      <header class="works-intro"><h1>${t('Kerja di Tapak','Site Works')}</h1><p>${t('Lihat bingkai, sambungan dan kemasan dari bengkel dan tapak pemasangan BUSRA. Pratonton utama dan kategori telah dipertingkat secara digital. Pilih foto untuk melihat gambar asal.', 'Explore frames, fittings and finishes from BUSRA’s workshop and installation sites. The featured and category previews are digitally enhanced. Select a photo to see the original.')}</p></header>
      <div class="works-pair">${feature(146,t('Sudut paviliun dengan dinding kaca berbingkai','Corner of a pavilion with framed glass walls'),true)}${feature(164,t('Susur tangga dengan panel kaca','Stair railing with glass panels'),false)}</div>
      <nav class="works-categories" aria-label="${t('Kategori kerja','Work categories')}"><a href="#collections" data-works-filter="all">${t('Semua','All')}</a>${collections.map(g=>`<a href="#${g.id}" data-works-filter="${g.id}">${t(...g.title)}</a>`).join('')}</nav>
      <div id="collections">${collections.map(g=>collection(c,g)).join('')}</div>
      <dialog class="works-viewer" aria-label="${t('Paparan foto tapak','Site photo viewer')}"><form method="dialog"><button class="works-close" aria-label="${t('Tutup foto','Close photo')}" autofocus>${icon('close')}</button></form><img alt=""><div class="works-tools"><button type="button" data-step="-1" aria-label="${t('Foto sebelumnya','Previous photo')}">${icon('arrow-left')}</button><p aria-live="polite"></p><button type="button" data-step="1" aria-label="${t('Foto seterusnya','Next photo')}">${icon('arrow')}</button></div></dialog>
    </article>`;
  }
};
