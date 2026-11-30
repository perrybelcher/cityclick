export const prerender = true;

import type { APIRoute } from 'astro';
import manifest from '../data/index-manifest.json';
import { CERTIFIED_FLAGSHIPS, CERTIFIED_FLAGSHIP_SET } from '../config/flagships';
import { getAllRankingHubs } from '../lib/rankings';
import { TOP_COMPARE_PAIRS } from '../config/compare-pairs';

export const GET: APIRoute = async () => {
  const today = '2026-11-28';

  const stateCodes = Array.from(new Set(manifest.map((c: any) => String(c.stateCode).toLowerCase()))).sort();

  const stateHubRoutes = stateCodes.flatMap((st) => [
    {
      loc: `https://cityclick.com/${st}/`,
      priority: '0.85',
      changefreq: 'weekly',
      lastmod: today,
    },
    {
      loc: `https://cityclick.com/${st}/cost-of-living/`,
      priority: '0.85',
      changefreq: 'weekly',
      lastmod: today,
    },
  ]);

  const rankingRoutes = [
    { loc: 'https://cityclick.com/rankings/', priority: '0.95', changefreq: 'weekly', lastmod: today },
    ...getAllRankingHubs().map((h) => ({
      loc: `https://cityclick.com/rankings/${h.slug}/`,
      priority: '0.9',
      changefreq: 'weekly',
      lastmod: today,
    })),
  ];

  const flagshipRoutes = CERTIFIED_FLAGSHIPS.map((f) => ({
    loc: `https://cityclick.com/${f.slug}/`,
    priority: '0.9',
    changefreq: 'weekly',
    lastmod: today,
  }));

  const nonFlagshipCityRoutes = manifest
    .filter((c: any) => !CERTIFIED_FLAGSHIP_SET.has(c.slug))
    .sort((a: any, b: any) => String(a.slug).localeCompare(String(b.slug)))
    .map((c: any) => ({
      loc: `https://cityclick.com/${c.slug}/`,
      priority: '0.8',
      changefreq: 'monthly',
      lastmod: today,
    }));

  const compareRoutes = TOP_COMPARE_PAIRS.map(([a, b]) => ({
    loc: `https://cityclick.com/compare/${a}-vs-${b}/`,
    priority: '0.75',
    changefreq: 'monthly',
    lastmod: today,
  }));

  const certifiedRoutes = [
    { loc: 'https://cityclick.com/', priority: '1.0', changefreq: 'daily', lastmod: today },
    ...rankingRoutes,
    ...stateHubRoutes,
    ...flagshipRoutes,
    ...nonFlagshipCityRoutes,
    ...compareRoutes,
    { loc: 'https://cityclick.com/tools/lease-calculator/', priority: '0.8', changefreq: 'monthly', lastmod: today },
    { loc: 'https://cityclick.com/developers/', priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: 'https://cityclick.com/partners/join/', priority: '0.6', changefreq: 'monthly', lastmod: today },
    { loc: 'https://cityclick.com/about/', priority: '0.5', changefreq: 'monthly', lastmod: today },
    { loc: 'https://cityclick.com/methodology/', priority: '0.5', changefreq: 'monthly', lastmod: today },
    { loc: 'https://cityclick.com/privacy/', priority: '0.3', changefreq: 'yearly', lastmod: today },
    { loc: 'https://cityclick.com/terms/', priority: '0.3', changefreq: 'yearly', lastmod: today },
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${certifiedRoutes
  .map(
    (r) => `  <url>
    <loc>${r.loc}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
