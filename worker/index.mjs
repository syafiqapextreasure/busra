import {admin} from './admin.mjs';
import {json,submitQuote,retryNotifications} from './quotes.mjs';
import {openPhoto} from './photo-links.mjs';
import {recordClick} from './metrics.mjs';

import {publicOrigin} from '../src/public-origin.mjs';

export async function renderPublic(request,env,preview=false) {
  const url=new URL(request.url);
  if (!preview && ['GET','HEAD'].includes(request.method)
      && ['aluminiumglassbudget.com','www.aluminiumglassbudget.com','busra.mail-82f.workers.dev'].includes(url.hostname)
      && url.origin!==publicOrigin) {
    const canonical=new URL(publicOrigin);
    canonical.pathname=url.pathname==='/'?'/ms/':url.pathname;
    canonical.search=url.search;
    return Response.redirect(canonical,301);
  }
  if (url.pathname==='/') return Response.redirect(new URL('/ms/',url),302);
  const original=await env.ASSETS.fetch(request);
  const type=original.headers.get('content-type')||'';
  if (!original.ok || request.method==='HEAD') return original;
  const html=type.includes('text/html');
  if (!html && !['/robots.txt','/sitemap.xml'].includes(url.pathname)) return original;
  const productionOrigin=env.SITE_URL?new URL(env.SITE_URL).origin:publicOrigin;
  let document=(await original.text()).replaceAll(publicOrigin,productionOrigin);
  const measurementId=env.GA4_MEASUREMENT_ID;
  if (html && !preview && url.origin===productionOrigin && /^\/(ms|en)\//.test(url.pathname)
      && !/\/(terima-kasih|thank-you)\/?$/.test(url.pathname) && /^G-[A-Z0-9]+$/.test(measurementId || '')) {
    // Let the critical photo finish before analytics competes for the network.
    // Interactions can start the tag sooner. Events queue in their original order.
    const tag=`<script>
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments)}
gtag('js',new Date());
gtag('config','${measurementId}',{page_location:location.origin+location.pathname,page_referrer:document.referrer?new URL(document.referrer).origin:'',allow_google_signals:false,allow_ad_personalization_signals:false});
(function(){
  let started=false;
  function start(){
    if(started)return;
    started=true;
    const script=document.createElement('script');
    script.async=true;
    script.fetchPriority='low';
    script.src='https://www.googletagmanager.com/gtag/js?id=${measurementId}';
    document.head.append(script);
  }
  function startWhenIdle(){
    if('requestIdleCallback' in window)requestIdleCallback(start,{timeout:500});
    else start();
  }
  document.addEventListener('DOMContentLoaded',function(){
    const hero=document.querySelector('.hero-picture img');
    if(!hero || hero.complete){startWhenIdle();return}
    hero.addEventListener('load',startWhenIdle,{once:true});
    hero.addEventListener('error',startWhenIdle,{once:true});
  },{once:true});
  document.addEventListener('pointerdown',start,{once:true,passive:true});
  document.addEventListener('keydown',start,{once:true});
  document.addEventListener('visibilitychange',function(){if(document.hidden)start()});
})();</script>`;
    document=document.replace('</head>',tag+'</head>');
  }
  const headers=new Headers(original.headers);
  for (const key of ['etag','last-modified','content-length','content-encoding']) headers.delete(key);
  headers.set('referrer-policy','strict-origin-when-cross-origin');
  headers.set('x-content-type-options','nosniff');
  headers.set('cache-control','no-cache');
  let response=new Response(document,{status:original.status,headers});
  if (!html || !env.DB) return response;
  let edits;
  try {
    edits=await env.DB.prepare('SELECT field,'+(preview?'draft':'published')+' AS value FROM page_edits WHERE path=? AND '+(preview?'draft':'published')+' IS NOT NULL').bind(url.pathname).all();
  } catch {
    // The compiled site remains available during first provisioning and D1 outages.
    return response;
  }
  if (!edits.results.length) return response;
  const rewriter=new HTMLRewriter();
  for (const {field,value} of edits.results) {
    if (field==='title' || field==='description') rewriter.on('meta[property="og:'+field+'"]',{element(el){el.setAttribute('content',value)}});
    if (field==='description') rewriter.on('meta[name="description"]',{element(el){el.setAttribute('content',value)}});
    else {
      if (!/^[a-z][a-z0-9-]{0,60}$/.test(field)) continue;
      const selector=field==='heading'?'h1':field==='title'?'title':'[data-edit="'+field+'"]';
      rewriter.on(selector,{element(el){el.setInnerContent(value)}});
    }
  }
  return rewriter.transform(response);
}

export default {
  async fetch(request,env,ctx) {
    const path=new URL(request.url).pathname;
    try {
      if (path==='/api/quotes' || path==='/api/quotes/') return await submitQuote(request,env,ctx);
      if (path.startsWith('/api/photos/')) return await openPhoto(request,env,path.slice('/api/photos/'.length));
      if (path==='/api/contact-click') return await recordClick(request,env);
      if (path.startsWith('/api/')) return json({error:'not_found'},404);
      if (path==='/admin' || path.startsWith('/admin/')) return await admin(request,env,renderPublic);
      return await renderPublic(request,env);
    } catch {
      console.error('BUSRA request could not be completed');
      return path.startsWith('/api/') ? json({error:'unavailable'},503) : new Response('Service temporarily unavailable',{status:503,headers:{'cache-control':'no-store'}});
    }
  },
  scheduled(event,env,ctx) { ctx.waitUntil(retryNotifications(env)); }
};

