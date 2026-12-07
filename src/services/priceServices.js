import { supabase, isSupabaseReady } from '../lib/supabase';

// Pemetaan metadata lokal berdasarkan product_id (supaya pantryKey & category tetap utuh)
const LOCAL_META = {
  ayam_fillet: { pantryKey: null, category: 'Protein' },
  daging_giling: { pantryKey: null, category: 'Protein' },
  telur_ayam: { pantryKey: 'Telur', category: 'Protein' },
  beras_sphp: { pantryKey: 'Beras', category: 'Karbo' },
  kentang: { pantryKey: 'Kentang', category: 'Sayur' },
  wortel: { pantryKey: 'Wortel', category: 'Sayur' },
  ubi_jalar: { pantryKey: null, category: 'Karbo' },
  bayam: { pantryKey: null, category: 'Sayur' },
  selada: { pantryKey: null, category: 'Sayur' },
  keju_cheddar: { pantryKey: null, category: 'Dairy' },
  tortilla: { pantryKey: null, category: 'Karbo' },
  minyak_goreng: { pantryKey: 'Minyak Goreng', category: 'Bumbu' },
  kecap_manis: { pantryKey: 'Kecap Manis', category: 'Bumbu' },
  saori_tiram: { pantryKey: 'Saos Tiram', category: 'Bumbu' },
};

/**
 * Ambil seluruh harga aktif dari Supabase store_prices.
 */
export async function fetchStorePricesFromSupabase() {
  if (!isSupabaseReady) return null;

  const { data, error } = await supabase
    .from('store_prices')
    .select('*')
    .eq('is_active', true);

  if (error) {
    console.warn('[Racik] Gagal fetch store_prices:', error.message);
    return null;
  }

  if (!data || data.length === 0) return [];

  return data.map((row) => {
    const meta = LOCAL_META[row.product_id] || { pantryKey: null, category: 'Lainnya' };
    return {
      id: row.id || `${row.store}-${row.product_id}`,
      store: row.store,
      product_id: row.product_id,
      product_name: row.product_name,
      unit: row.unit,
      normal_price: Number(row.normal_price),
      promo_price: row.promo_price ? Number(row.promo_price) : null,
      promo_start: row.promo_start || null,
      promo_end: row.promo_end || null,
      promo_type: row.promo_type || null,
      source: row.source || 'google_sheet',
      last_updated: row.last_updated ? String(row.last_updated).slice(0, 10) : '2026-12-01',
      pantryKey: meta.pantryKey,
      confirmedCount: row.verified_count || 10,
      category: meta.category,
    };
  });
}

/**
 * Simpan perubahan tabel harga dari Admin ke Supabase (upsert berdasarkan store + product_id).
 */
export async function syncPricesToSupabase(storePrices) {
  if (!isSupabaseReady) {
    return { ok: false, reason: 'local_only' };
  }

  const payload = storePrices.map((item) => ({
    store: item.store,
    product_id: item.product_id,
    product_name: item.product_name,
    unit: item.unit,
    normal_price: Number(item.normal_price) || 0,
    promo_price: item.promo_price ? Number(item.promo_price) : null,
    promo_start: item.promo_start || null,
    promo_end: item.promo_end || null,
    promo_type: item.promo_type || null,
    source: item.source || 'google_sheet',
    last_updated: new Date().toISOString(),
    is_active: true,
    verified_count: item.confirmedCount || 1,
  }));

  const { error } = await supabase
    .from('store_prices')
    .upsert(payload, { onConflict: 'store,product_id' });

  if (error) {
    console.error('[Racik] Gagal upsert ke Supabase:', error.message);
    return { ok: false, reason: error.message };
  }

  return { ok: true, count: payload.length };
}

/**
 * Kirim laporan harga dari user ke tabel price_reports.
 * Trigger SQL di Supabase akan otomatis mempromosikan harga jika sudah ada 3 laporan sama.
 */
export async function sendPriceReportToSupabase({ store, product_id, reported_price, proof_image_url = null }) {
  if (!isSupabaseReady) return { ok: false, reason: 'local_only' };

  const { error } = await supabase.from('price_reports').insert({
    store,
    product_id,
    reported_price: Number(reported_price),
    proof_image_url,
    status: 'pending',
  });

  if (error) {
    console.warn('[Racik] Gagal kirim laporan ke Supabase:', error.message);
    return { ok: false, reason: error.message };
  }
  return { ok: true };
}