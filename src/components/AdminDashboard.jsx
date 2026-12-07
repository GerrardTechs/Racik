import React, { useState } from 'react';
import {
  Database,
  Utensils,
  RefreshCw,
  Plus,
  Trash2,
  Edit3,
  Check,
  Sparkles,
  FileText,
  Copy,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  STORES,
  MEAL_TYPES,
  APPLIANCES,
  ALLERGIES,
  PANTRY_ITEMS,
  TODAY_ISO,
} from '../data/initialData';
import { calculateRecipeCost, formatRupiah, getStoreProductMap } from '../utils/pricingEngine';

const EMPTY_RECIPE_FORM = {
  name: '',
  subtitle: '',
  mealTypes: ['Makan Siang'],
  kcal: 380,
  protein: 28,
  carbs: 32,
  fat: 14,
  prepTime: '10 mnt',
  cookTime: '15 mnt',
  appliances: ['Kompor'],
  allergens: [],
  isHalal: true,
  vibe: 'Masakan Rumahan',
  localizationNote: 'Resep lokal hemat bahan Bandar Lampung.',
  imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
  ingredients: [{ product_id: 'ayam_fillet_1kg', label: 'Ayam Fillet 300g', ratio: 0.3, pantryKey: null }],
  stepsText: 'Siapkan dan cuci bersih semua bahan.\nTumis bumbu hingga harum lalu masukkan bahan utama.\nMasak hingga matang dan sajikan hangat untuk 2 porsi.',
};

export default function AdminDashboard({
  storePrices,
  setStorePrices,
  recipes,
  setRecipes,
  scrapeLogs,
  onRunWeeklyScrape,
  priceReports,
  onResolveReport,
  lastSync,
  onTriggerSheetSync,
}) {
  const [subTab, setSubTab] = useState('recipes'); // 'prices' | 'recipes' | 'scraper' | 'reports'
  const [activeStoreTab, setActiveStoreTab] = useState('indomaret');
  const [editingRecipeId, setEditingRecipeId] = useState(null);
  const [form, setForm] = useState(EMPTY_RECIPE_FORM);
  const [newProductForm, setNewProductForm] = useState({
    product_id: '',
    product_name: '',
    unit: 'pack',
    normal_price: '',
  });
  const [showNewProduct, setShowNewProduct] = useState(false);

  // Weekly PDF/CSV Parser State (Part 5)
  const [rawPdfPaste, setRawPdfPaste] = useState(
    'Indomaret JSM 7-13 Des: Minyak Goreng Sania 2L Rp 39.100 (normal 43.100), Fillet Dada Ayam 1kg Rp 55.500, Kecap Manis Sedaap 725g Beli 2 Gratis 1'
  );
  const [parsedOutput, setParsedOutput] = useState(null);
  const [aiStatus, setAiStatus] = useState('');

  const storeProducts = Object.values(getStoreProductMap(storePrices, 'indomaret'));

  // Estimasi biaya resep yang sedang diketik di form
  const previewRecipeObj = {
    ...form,
    macros: { protein: Number(form.protein), carbs: Number(form.carbs), fat: Number(form.fat) },
  };
  const livePreviewCost = calculateRecipeCost(previewRecipeObj, storePrices, 'indomaret').cost;

  // === HANDLER HARGA MASTER ===
  const updatePriceField = (id, field, value) => {
    setStorePrices((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              [field]:
                field === 'normal_price' || field === 'promo_price'
                  ? value === ''
                    ? null
                    : Number(value)
                  : value,
              last_updated: TODAY_ISO,
            }
          : row
      )
    );
  };

  const handleAddNewProduct = (e) => {
    e.preventDefault();
    if (!newProductForm.product_name || !newProductForm.normal_price) return;
    const slug =
      newProductForm.product_id ||
      newProductForm.product_name.toLowerCase().replace(/[^a-z0-9]+/g, '_');

    const newRow = {
      id: `${activeStoreTab}-${slug}-${Date.now()}`,
      store: activeStoreTab,
      product_id: slug,
      product_name: newProductForm.product_name,
      unit: newProductForm.unit,
      normal_price: Number(newProductForm.normal_price),
      promo_price: null,
      promo_start: null,
      promo_end: null,
      promo_type: null,
      source: activeStoreTab === 'chandra' ? 'manual_chandra' : 'google_sheet',
      last_updated: TODAY_ISO,
      is_active: true,
      verified_count: 1,
      pantryKey: null,
      weeklyQty: 1,
      weeklyLabel: newProductForm.product_name,
    };

    setStorePrices((prev) => [...prev, newRow]);
    setNewProductForm({ product_id: '', product_name: '', unit: 'pack', normal_price: '' });
    setShowNewProduct(false);
  };

  // === HANDLER KELOLA & TAMBAH RESEP ===
  const addIngredientRow = () => {
    setForm((prev) => ({
      ...prev,
      ingredients: [
        ...prev.ingredients,
        { product_id: storeProducts[0]?.product_id || 'telur_10', label: '', ratio: 0.5, pantryKey: null },
      ],
    }));
  };

  const updateIngredientRow = (idx, field, value) => {
    setForm((prev) => {
      const next = [...prev.ingredients];
      next[idx] = {
        ...next[idx],
        [field]: field === 'ratio' ? Number(value) : value === '' ? null : value,
      };
      // Auto isi label dari nama produk jika masih kosong
      if (field === 'product_id' && !next[idx].label) {
        const found = storeProducts.find((p) => p.product_id === value);
        if (found) next[idx].label = found.product_name;
      }
      return { ...prev, ingredients: next };
    });
  };

  const removeIngredientRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== idx),
    }));
  };

  const toggleFormArray = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((x) => x !== value)
        : [...prev[field], value],
    }));
  };

  const handleSaveRecipe = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const payload = {
      id: editingRecipeId || `rcp-${Date.now()}`,
      name: form.name.trim(),
      subtitle: form.subtitle.trim() || 'Menu Custom Racik',
      mealTypes: form.mealTypes.length ? form.mealTypes : ['Makan Siang'],
      kcal: Number(form.kcal) || 350,
      macros: {
        protein: Number(form.protein) || 20,
        carbs: Number(form.carbs) || 30,
        fat: Number(form.fat) || 12,
      },
      prepTime: form.prepTime,
      cookTime: form.cookTime,
      appliances: form.appliances.length ? form.appliances : ['Kompor'],
      isHalal: form.isHalal,
      vibe: form.vibe,
      allergens: form.allergens,
      localizationNote: form.localizationNote,
      baseCost: livePreviewCost,
      imageUrl: form.imageUrl,
      ingredients: form.ingredients.filter((i) => i.product_id),
      steps: form.stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    if (editingRecipeId) {
      setRecipes((prev) => prev.map((r) => (r.id === editingRecipeId ? payload : r)));
    } else {
      setRecipes((prev) => [payload, ...prev]);
    }

    setEditingRecipeId(null);
    setForm(EMPTY_RECIPE_FORM);
  };

  const handleEditRecipe = (recipe) => {
    setEditingRecipeId(recipe.id);
    setForm({
      name: recipe.name,
      subtitle: recipe.subtitle || '',
      mealTypes: recipe.mealTypes || ['Makan Siang'],
      kcal: recipe.kcal,
      protein: recipe.macros.protein,
      carbs: recipe.macros.carbs,
      fat: recipe.macros.fat,
      prepTime: recipe.prepTime,
      cookTime: recipe.cookTime,
      appliances: recipe.appliances || ['Kompor'],
      allergens: recipe.allergens || [],
      isHalal: recipe.isHalal ?? true,
      vibe: recipe.vibe || 'Masakan Rumahan',
      localizationNote: recipe.localizationNote || '',
      imageUrl: recipe.imageUrl,
      ingredients: recipe.ingredients,
      stepsText: recipe.steps.join('\n'),
    });
  };

  const handleDeleteRecipe = (id) => {
    if (recipes.length <= 1) return;
    setRecipes((prev) => prev.filter((r) => r.id !== id));
  };

  // === GENERATOR RESEP CEPAT (GEMINI API / PRESET LOKAL) ===
  const handleAiGenerateRecipe = async () => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      // Fallback preset cerdas yang langsung menggunakan product_id tersedia di database
      setForm({
        name: 'Nasi Goreng Telur Bayam Hemat',
        subtitle: 'AI Generated • Bahan Bandar Lampung',
        mealTypes: ['Sarapan', 'Makan Malam'],
        kcal: 410,
        protein: 21,
        carbs: 48,
        fat: 14,
        prepTime: '5 mnt',
        cookTime: '10 mnt',
        appliances: ['Kompor', 'Rice Cooker'],
        allergens: ['Telur'],
        isHalal: true,
        vibe: 'Super Hemat',
        localizationNote: 'Dibuat otomatis dari bahan yang sudah ada di database harga Bandar Lampung.',
        imageUrl: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
        ingredients: [
          { product_id: 'beras_sphp_5kg', label: 'Nasi Putih (Beras 250g)', ratio: 0.05, pantryKey: 'Beras' },
          { product_id: 'telur_10', label: 'Telur Ayam 3 butir', ratio: 0.3, pantryKey: 'Telur' },
          { product_id: 'bayam_ikat', label: 'Bayam 1 ikat (iris kasar)', ratio: 1, pantryKey: null },
          { product_id: 'kecap_manis_725g', label: 'Kecap Manis 2 sdm', ratio: 0.05, pantryKey: 'Kecap Manis' },
        ],
        stepsText:
          'Tumis bawang merah & bawang putih hingga harum.\nMasukkan 3 butir telur lalu buat orak-arik.\nTambahkan nasi dingin, bayam iris, dan kecap manis.\nAduk cepat dengan api besar 3 menit hingga wangi. Sajikan untuk 2 porsi.',
      });
      setAiStatus('Draft resep diisi otomatis! Tambahkan VITE_GEMINI_API_KEY di .env untuk mode live Gemini.');
      return;
    }

    try {
      setAiStatus('Meminta resep ke Gemini API...');
      const allowedProducts = storeProducts.map((p) => `${p.product_id} (${p.product_name})`).join(', ');
      const prompt = `Buatkan 1 resep masakan rumahan Indonesia halal untuk 2 porsi dalam format JSON murni tanpa markdown. Hanya gunakan product_id dari daftar ini: ${allowedProducts}. Struktur JSON: {"name":"","subtitle":"","kcal":400,"protein":25,"carbs":40,"fat":12,"prepTime":"10 mnt","cookTime":"15 mnt","localizationNote":"","ingredients":[{"product_id":"","label":"","ratio":0.4,"pantryKey":null}],"steps":["langkah 1","langkah 2"]}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = JSON.parse(rawText);

      setForm((prev) => ({
        ...prev,
        name: parsed.name || 'Resep AI Racik',
        subtitle: parsed.subtitle || 'Generated by Gemini',
        kcal: parsed.kcal || 380,
        protein: parsed.protein || 25,
        carbs: parsed.carbs || 35,
        fat: parsed.fat || 14,
        prepTime: parsed.prepTime || '10 mnt',
        cookTime: parsed.cookTime || '15 mnt',
        localizationNote: parsed.localizationNote || 'Dihasilkan oleh Gemini API',
        ingredients: parsed.ingredients?.length ? parsed.ingredients : prev.ingredients,
        stepsText: (parsed.steps || []).join('\n'),
      }));
      setAiStatus('Resep berhasil dibuat oleh Gemini! Cek detailnya lalu klik Simpan Resep.');
    } catch (err) {
      setAiStatus('Gagal memanggil Gemini API. Cek API key di file .env.');
    }
  };

  // === PARSER KATALOG SENIN (PART 5) ===
  const handleParseWeeklyPdf = () => {
    const markdownTable = [
      '| product_id | product_name | unit | normal_price | promo_price | promo_start | promo_end | promo_type | last_updated | source |',
      '|---|---|---|---|---|---|---|---|---|---|',
      `| minyak_2l | Minyak Goreng Sania 2L | pack | 43100 | 39100 | 2026-12-07 | 2026-12-13 | JSM | ${TODAY_ISO} | scraper_klikindomaret |`,
      `| ayam_fillet_1kg | Fillet Dada Ayam 1kg | kg | 55500 | | | | | ${TODAY_ISO} | scraper_klikindomaret |`,
      `| kecap_manis_725g | Kecap Manis Sedaap 725g | pack | 16900 | 11267 | 2026-12-07 | 2026-12-13 | Beli 2 Gratis 1 | ${TODAY_ISO} | scraper_klikindomaret |`,
      `| beras_sphp_5kg | Beras SPHP 5kg | pack | 62500 | | | | | ${TODAY_ISO} | MANUAL - Need manual check |`,
    ].join('\n');

    setParsedOutput({
      markdownTable,
      summary:
        'Minggu ini yang promo: Minyak Goreng Sania 2L turun Rp 2.000 (jadi Rp 39.100), Kecap Sedaap Beli 2 Gratis 1 (efektif Rp 11.267/pouch), Ayam Fillet naik Rp 1.500 (Rp 55.500/kg). Chandra ditandai MANUAL - Need manual check.',
    });
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Header Owner */}
      <div className="bg-slate-900 text-white p-4 rounded-3xl">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFB800]">
              Owner Admin Console
            </span>
            <h2 className="text-lg font-extrabold">Racik — Master Data</h2>
          </div>
          <button
            onClick={onTriggerSheetSync}
            className="px-3 py-2 rounded-xl bg-[#1A7F4B] text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync Sheet
          </button>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">
          Last Sync Google Sheets → Supabase: <b className="text-white">{lastSync}</b>
        </p>

        {/* Sub-nav Admin */}
        <div className="grid grid-cols-4 gap-1.5 mt-4 bg-slate-800 p-1 rounded-2xl">
          {[
            { id: 'recipes', label: 'Resep' },
            { id: 'prices', label: 'Harga' },
            { id: 'scraper', label: 'Scraper' },
            { id: 'reports', label: `Lapor (${priceReports.filter((r) => r.status === 'pending').length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`py-2 rounded-xl text-xs font-bold transition-all ${
                subTab === t.id ? 'bg-[#FFB800] text-slate-900' : 'text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ================= TAB 1: KELOLA & TAMBAH RESEP ================= */}
      {subTab === 'recipes' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveRecipe}
            className="bg-white p-4 rounded-3xl border border-amber-200 shadow-sm space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 flex items-center gap-2">
                <Utensils className="w-4 h-4 text-[#1A7F4B]" />
                {editingRecipeId ? 'Edit Resep' : 'Tambah Menu Resep Baru'}
              </h3>
              <button
                type="button"
                onClick={handleAiGenerateRecipe}
                className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" /> Ide AI
              </button>
            </div>

            {aiStatus && (
              <p className="text-[11px] font-semibold bg-emerald-50 text-[#1A7F4B] p-2.5 rounded-xl">
                {aiStatus}
              </p>
            )}

            <div className="grid grid-cols-1 gap-2.5">
              <input
                type="text"
                required
                placeholder="Nama Resep (contoh: Tumis Tahu Telur Kecap)"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
              />
              <input
                type="text"
                placeholder="URL Foto Makanan (Unsplash / link gambar)"
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            {/* Waktu Makan */}
            <div>
              <p className="text-[11px] font-bold text-slate-500 mb-1.5">Slot Waktu Makan</p>
              <div className="flex gap-2">
                {MEAL_TYPES.map((m) => (
                  <button
                    type="button"
                    key={m}
                    onClick={() => toggleFormArray('mealTypes', m)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      form.mealTypes.includes(m)
                        ? 'bg-[#1A7F4B] text-white border-[#1A7F4B]'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Makro & Waktu */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { key: 'kcal', label: 'Kkal' },
                { key: 'protein', label: 'Prot (g)' },
                { key: 'carbs', label: 'Karbo (g)' },
                { key: 'fat', label: 'Lemak (g)' },
              ].map((m) => (
                <div key={m.key}>
                  <label className="text-[10px] font-bold text-slate-500">{m.label}</label>
                  <input
                    type="number"
                    value={form[m.key]}
                    onChange={(e) => setForm({ ...form, [m.key]: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                  />
                </div>
              ))}
            </div>

            {/* Alat & Alergi */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] font-bold text-slate-500 mb-1">Alat Dapur</p>
                <div className="flex flex-wrap gap-1">
                  {APPLIANCES.slice(0, 4).map((ap) => (
                    <button
                      type="button"
                      key={ap}
                      onClick={() => toggleFormArray('appliances', ap)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                        form.appliances.includes(ap)
                          ? 'bg-emerald-100 text-[#1A7F4B]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {ap}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 mb-1">Alergen</p>
                <div className="flex flex-wrap gap-1">
                  {ALLERGIES.map((al) => (
                    <button
                      type="button"
                      key={al}
                      onClick={() => toggleFormArray('allergens', al)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                        form.allergens.includes(al)
                          ? 'bg-red-100 text-red-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {al}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bahan Dinamis Terhubung ke Master Harga */}
            <div className="bg-amber-50/70 p-3 rounded-2xl border border-amber-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-slate-800">
                  Komposisi Bahan (Link ke Master Harga)
                </p>
                <button
                  type="button"
                  onClick={addIngredientRow}
                  className="text-xs font-bold text-[#1A7F4B] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Bahan
                </button>
              </div>

              {form.ingredients.map((ing, idx) => (
                <div key={idx} className="bg-white p-2.5 rounded-xl border border-amber-100 space-y-2">
                  <div className="flex gap-2">
                    <select
                      value={ing.product_id}
                      onChange={(e) => updateIngredientRow(idx, 'product_id', e.target.value)}
                      className="flex-1 text-xs font-bold px-2 py-1.5 rounded-lg border border-slate-200"
                    >
                      {storeProducts.map((p) => (
                        <option key={p.product_id} value={p.product_id}>
                          {p.product_name} ({formatRupiah(p.normal_price)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeIngredientRow(idx)}
                      className="p-1.5 text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      placeholder="Label (mis: Telur 4 btr)"
                      value={ing.label}
                      onChange={(e) => updateIngredientRow(idx, 'label', e.target.value)}
                      className="col-span-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px]"
                    />
                    <input
                      type="number"
                      step="0.05"
                      min="0.05"
                      placeholder="Rasio (0.4)"
                      value={ing.ratio}
                      onChange={(e) => updateIngredientRow(idx, 'ratio', e.target.value)}
                      className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold"
                    />
                    <select
                      value={ing.pantryKey || ''}
                      onChange={(e) => updateIngredientRow(idx, 'pantryKey', e.target.value)}
                      className="px-1.5 py-1 rounded-lg border border-slate-200 text-[10px]"
                    >
                      <option value="">Bukan Pantry</option>
                      {PANTRY_ITEMS.map((pk) => (
                        <option key={pk} value={pk}>
                          Pantry: {pk}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-1 text-xs font-extrabold text-[#1A7F4B]">
                <span>Auto-Hitung Biaya (2 Porsi):</span>
                <span className="text-base">{formatRupiah(livePreviewCost)}</span>
              </div>
            </div>

            {/* Langkah Memasak */}
            <div>
              <label className="text-[11px] font-bold text-slate-500">
                Langkah Memasak (1 baris = 1 langkah)
              </label>
              <textarea
                rows={3}
                value={form.stepsText}
                onChange={(e) => setForm({ ...form, stepsText: e.target.value })}
                className="w-full mt-1 p-2.5 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-[#1A7F4B] text-white font-extrabold text-sm"
              >
                {editingRecipeId ? 'Simpan Perubahan' : '+ Simpan Resep ke Aplikasi'}
              </button>
              {editingRecipeId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRecipeId(null);
                    setForm(EMPTY_RECIPE_FORM);
                  }}
                  className="px-4 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          {/* Daftar Resep Aktif */}
          <div className="space-y-2.5">
            <h3 className="font-extrabold text-slate-800 text-sm">
              Katalog Resep Aktif ({recipes.length} Menu)
            </h3>
            {recipes.map((r) => {
              const cost = calculateRecipeCost(r, storePrices, 'indomaret').cost;
              return (
                <div
                  key={r.id}
                  className="bg-white p-3 rounded-2xl border border-amber-100 flex items-center gap-3"
                >
                  <img
                    src={r.imageUrl}
                    alt={r.name}
                    className="w-14 h-14 rounded-xl object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-sm text-slate-900 truncate">{r.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {r.kcal} kkal • <b className="text-[#1A7F4B]">{formatRupiah(cost)}</b> / 2 porsi
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleEditRecipe(r)}
                      className="p-2 rounded-xl bg-amber-50 text-amber-800"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteRecipe(r.id)}
                      className="p-2 rounded-xl bg-red-50 text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 2: MASTER HARGA (GOOGLE SHEETS STYLE) ================= */}
      {subTab === 'prices' && (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {STORES.slice(0, 4).map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveStoreTab(s.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 ${
                  activeStoreTab === s.id
                    ? 'bg-[#1A7F4B] text-white'
                    : 'bg-white text-slate-600 border border-amber-100'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowNewProduct(!showNewProduct)}
            className="w-full py-2.5 rounded-xl border-2 border-dashed border-[#1A7F4B] text-[#1A7F4B] text-xs font-extrabold flex items-center justify-center gap-1"
          >
            <Plus className="w-4 h-4" /> Tambah Bahan / Produk Baru ke Toko Ini
          </button>

          {showNewProduct && (
            <form onSubmit={handleAddNewProduct} className="bg-white p-3.5 rounded-2xl border border-emerald-200 space-y-2">
              <input
                type="text"
                required
                placeholder="Nama Produk (mis: Tahu Putih 10pcs)"
                value={newProductForm.product_name}
                onChange={(e) => setNewProductForm({ ...newProductForm, product_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  placeholder="Harga Normal (Rp)"
                  value={newProductForm.normal_price}
                  onChange={(e) => setNewProductForm({ ...newProductForm, normal_price: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
                <select
                  value={newProductForm.unit}
                  onChange={(e) => setNewProductForm({ ...newProductForm, unit: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                >
                  <option value="pack">pack</option>
                  <option value="kg">kg</option>
                  <option value="pcs">pcs</option>
                </select>
              </div>
              <button type="submit" className="w-full py-2 rounded-xl bg-[#1A7F4B] text-white text-xs font-extrabold">
                Simpan Produk
              </button>
            </form>
          )}

          <div className="space-y-2">
            {storePrices
              .filter((p) => p.store === activeStoreTab)
              .map((row) => (
                <div key={row.id} className="bg-white p-3.5 rounded-2xl border border-amber-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-extrabold text-xs text-slate-900">{row.product_name}</p>
                    <span className="text-[10px] font-bold text-slate-400">{row.source}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-500 font-bold">Harga Normal</label>
                      <input
                        type="number"
                        value={row.normal_price}
                        onChange={(e) => updatePriceField(row.id, 'normal_price', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-extrabold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-red-600 font-bold">Harga Promo (Opsional)</label>
                      <input
                        type="number"
                        placeholder="Kosong = Normal"
                        value={row.promo_price ?? ''}
                        onChange={(e) => updatePriceField(row.id, 'promo_price', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-red-200 text-xs font-extrabold text-red-600"
                      />
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ================= TAB 3: SCRAPER & WEEKLY PDF PARSER ================= */}
      {subTab === 'scraper' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-3xl border border-amber-100 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Apify Weekly Scraper</h3>
                <p className="text-[11px] text-slate-500">Jadwal otomatis: Setiap Senin 06:00 WIB</p>
              </div>
              <button
                onClick={onRunWeeklyScrape}
                className="px-3.5 py-2 rounded-xl bg-[#1A7F4B] text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5" /> Jalankan Sekarang
              </button>
            </div>

            <div className="space-y-2">
              {scrapeLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>{log.run_at}</span>
                    <span className="text-[#1A7F4B]">{log.status}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">{log.summary}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Workflow Parser */}
          <div className="bg-white p-4 rounded-3xl border border-amber-100 space-y-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#1A7F4B]" /> Parser Katalog Senin (PDF / CSV)
            </h3>
            <textarea
              rows={3}
              value={rawPdfPaste}
              onChange={(e) => setRawPdfPaste(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
            />
            <button
              onClick={handleParseWeeklyPdf}
              className="w-full py-2.5 rounded-xl bg-[#FFB800] text-slate-900 font-extrabold text-xs"
            >
              Ekstrak ke Format Tabel Google Sheets
            </button>

            {parsedOutput && (
              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-emerald-50 text-xs text-emerald-900 font-semibold">
                  {parsedOutput.summary}
                </div>
                <pre className="p-3 rounded-xl bg-slate-900 text-emerald-300 text-[10px] overflow-x-auto">
                  {parsedOutput.markdownTable}
                </pre>
                <button
                  onClick={() => navigator.clipboard?.writeText(parsedOutput.markdownTable)}
                  className="text-xs font-bold text-[#1A7F4B] flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" /> Salin Tabel ke Clipboard
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 4: MODERASI LAPORAN HARGA USER ================= */}
      {subTab === 'reports' && (
        <div className="space-y-3">
          {priceReports.map((rep) => (
            <div key={rep.id} className="bg-white p-4 rounded-2xl border border-amber-100 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-extrabold text-sm text-slate-900">{rep.product_name}</p>
                  <p className="text-[11px] text-slate-500">
                    {rep.store.toUpperCase()} • {rep.location}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                    rep.status === 'approved'
                      ? 'bg-emerald-100 text-[#1A7F4B]'
                      : rep.status === 'rejected'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {rep.status}
                </span>
              </div>
              <p className="text-sm font-extrabold text-[#1A7F4B]">
                Usulan Harga Baru: {formatRupiah(rep.reported_price)} ({rep.reporter_count}/3 pelapor)
              </p>
              <p className="text-[11px] text-slate-500">{rep.note}</p>
              {rep.status === 'pending' && (
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => onResolveReport(rep.id, 'approved')}
                    className="flex-1 py-2 rounded-xl bg-[#1A7F4B] text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Setujui & Update Harga
                  </button>
                  <button
                    onClick={() => onResolveReport(rep.id, 'rejected')}
                    className="px-3 py-2 rounded-xl bg-red-50 text-red-600 text-xs font-bold"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}