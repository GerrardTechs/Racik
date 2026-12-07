/**
 * Jalankan manual: npm run scrape:weekly
 * Jadwal produksi (GitHub Actions / Apify Schedule): Setiap Senin 06:00 WIB (cron: 0 23 * * 0 UTC)
 */
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const APIFY_TOKEN = process.env.APIFY_TOKEN;
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const TARGETS = [
  {
    store: 'indomaret',
    url: 'https://www.klikindomaret.com/search/?key=minyak%20goreng%202l',
    type: 'klikindomaret_web',
  },
  {
    store: 'alfamart',
    url: 'https://alfamart.co.id/promo',
    type: 'alfamart_promo_page',
  },
  {
    store: 'indomaret',
    url: 'https://www.indomaret.co.id/home/index/promo-minggu-ini',
    type: 'katalog_pdf_weekly',
  },
];

async function runApifyScrape(target) {
  if (!APIFY_TOKEN) {
    // Fallback dummy lokal untuk testing tanpa token Apify
    return [
      {
        store: target.store,
        product_name: 'Minyak Goreng Sania 2L',
        normal_price: 43100,
        promo_price: 41100,
        promo_start: '2026-12-04',
        promo_end: '2026-12-09',
        source_url: target.url,
      },
    ];
  }

  const endpoint = `https://api.apify.com/v2/acts/apify~website-content-crawler/run-sync-get-dataset-items?token=${APIFY_TOKEN}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      startUrls: [{ url: target.url }],
      maxCrawlPages: 5,
    }),
  });
  return res.json();
}

async function main() {
  const allResults = [];

  for (const target of TARGETS) {
    console.log(`[Racik Scraper] Scraping ${target.store} (${target.type})...`);
    const items = await runApifyScrape(target);
    allResults.push({ ...target, items });

    if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      await supabase.from('price_scrape_logs').insert({
        store: target.store,
        source_url: target.url,
        raw_payload: items,
        status: 'success',
      });
    }
  }

  // Export bersih JSON & CSV siap paste ke Gemini setiap hari Senin
  fs.writeFileSync('scraper/weekly_scrape_output.json', JSON.stringify(allResults, null, 2));
  console.log('[Racik Scraper] Selesai! Output tersimpan di scraper/weekly_scrape_output.json');
}

main().catch(console.error);