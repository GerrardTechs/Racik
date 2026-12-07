const SUPABASE_URL = 'https://YOUR_PROJECT_ID.supabase.co';
const SUPABASE_SERVICE_KEY = 'YOUR_SUPABASE_SERVICE_ROLE_KEY';
const STORE_TABS = ['Indomaret', 'Alfamart', 'Chandra', 'Super_Indo'];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Racik Sync')
    .addItem('Sync Master Harga ke Supabase', 'syncAllTabsToSupabase')
    .addToUi();
}

function syncAllTabsToSupabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const payload = [];

  STORE_TABS.forEach((tabName) => {
    const sheet = ss.getSheetByName(tabName);
    if (!sheet) return;

    const rows = sheet.getDataRange().getValues();
    const storeSlug = tabName.toLowerCase();

    for (let i = 1; i < rows.length; i++) {
      const [
        product_id,
        product_name,
        unit,
        normal_price,
        promo_price,
        promo_start,
        promo_end,
        promo_type,
        last_updated,
        source,
      ] = rows[i];

      if (!product_id || !normal_price) continue;

      payload.push({
        store: storeSlug,
        product_id: String(product_id).trim(),
        product_name: String(product_name).trim(),
        unit: String(unit || 'pack').trim(),
        normal_price: Number(normal_price),
        promo_price: promo_price ? Number(promo_price) : null,
        promo_start: promo_start ? Utilities.formatDate(new Date(promo_start), 'Asia/Jakarta', 'yyyy-MM-dd') : null,
        promo_end: promo_end ? Utilities.formatDate(new Date(promo_end), 'Asia/Jakarta', 'yyyy-MM-dd') : null,
        promo_type: promo_type || null,
        last_updated: last_updated ? new Date(last_updated).toISOString() : new Date().toISOString(),
        source: source || (storeSlug === 'chandra' ? 'manual_chandra' : 'google_sheet'),
        is_active: true,
      });
    }
  });

  if (payload.length === 0) return;

  const response = UrlFetchApp.fetch(
    `${SUPABASE_URL}/rest/v1/store_prices?on_conflict=store,product_id`,
    {
      method: 'post',
      contentType: 'application/json',
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        Prefer: 'resolution=merge-duplicates',
      },
      payload: JSON.stringify(payload),
    }
  );

  Logger.log('Sync selesai: ' + response.getResponseCode() + ' | Baris: ' + payload.length);
}