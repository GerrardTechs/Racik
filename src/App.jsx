import React, { useState, useEffect, useMemo } from 'react';
import KAGGLE_RECIPES from './data/recipes.json';
import { buildDynamicShoppingList } from './utils/shoppingListEngine';
import { supabase, isSupabaseReady } from './lib/supabase';
import {
  fetchStorePricesFromSupabase,
  syncPricesToSupabase,
  sendPriceReportToSupabase,
} from './services/priceServices';
import { buildPersonalizedWeeklyPlan } from './utils/recommendationEngine';
import {
  Store, Users, Calendar, Utensils, ShieldCheck, Sparkles,
  Ban, PackageCheck, ChevronLeft, ChevronRight, Check, Flame,
  Clock, ShoppingBag, Home, BookOpen, User, RefreshCw, Plus, Minus,
  Tag, CheckCircle2, Camera, Search, FileSpreadsheet, Bot,
  X, SlidersHorizontal, ChevronDown, ChevronUp, ClipboardList,
  Copy, Database, Zap, MapPin
} from 'lucide-react';

// ============================================================================
// STORAGE & FORMATTING HELPERS
// ============================================================================
const STORAGE_KEY = 'racik_app_state_v1';
const TODAY_ISO = '2026-12-06'; // Minggu, 6 Desember 2026

const loadSavedState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const formatRp = (amount) => {
  if (amount === null || amount === undefined || isNaN(amount)) return 'Rp 0';
  const rounded = Math.round(Number(amount));
  return 'Rp ' + rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

const formatDateShort = (iso) => {
  if (!iso) return '-';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parseInt(parts[2], 10)} ${months[parseInt(parts[1], 10) - 1]}`;
};

const isPromoActive = (item) => {
  if (!item.promo_price || !item.promo_start || !item.promo_end) return false;
  return TODAY_ISO >= item.promo_start && TODAY_ISO <= item.promo_end;
};

// ============================================================================
// STORES DATA (STEP 1 - BANDAR LAMPUNG)
// ============================================================================
const STORES = [
  { id: 'indomaret', name: 'Indomaret', tag: 'Katalog Online', syncType: 'scraper', badgeColor: 'bg-[#F4EBE1] text-[#2C2623] border-[#E6DDD3]', color: '#005BAC', emoji: '🏪', trustSource: 'Katalog Indomaret', lastChecked: 'Senin, 1 Des 2026' },
  { id: 'alfamart', name: 'Alfamart', tag: 'Katalog Online', syncType: 'scraper', badgeColor: 'bg-[#F4EBE1] text-[#2C2623] border-[#E6DDD3]', color: '#E31E24', emoji: '🛒', trustSource: 'Katalog Alfamart', lastChecked: 'Senin, 1 Des 2026' },
  { id: 'chandra', name: 'Chandra Superstore', tag: 'Manual Mingguan', syncType: 'manual', badgeColor: 'bg-emerald-50 text-[#1A7F4B] border-emerald-200', color: '#1A7F4B', emoji: '🏬', trustSource: 'Manual - Diperbarui setiap Senin', lastChecked: 'Senin, 1 Des 2026' },
  { id: 'super_indo', name: 'Super Indo', tag: 'Katalog Online', syncType: 'scraper', badgeColor: 'bg-[#F4EBE1] text-[#2C2623] border-[#E6DDD3]', color: '#007A33', emoji: '🥬', trustSource: 'Katalog Super Indo', lastChecked: 'Senin, 1 Des 2026' },
  { id: 'lotte_mart', name: 'Lotte Mart', tag: 'Katalog Online', syncType: 'scraper', badgeColor: 'bg-[#F4EBE1] text-[#2C2623] border-[#E6DDD3]', color: '#DA291C', emoji: '🛍️', trustSource: 'Katalog Lotte Mart', lastChecked: 'Senin, 1 Des 2026' },
  { id: 'hypermart', name: 'Hypermart', tag: 'Katalog Online', syncType: 'scraper', badgeColor: 'bg-[#F4EBE1] text-[#2C2623] border-[#E6DDD3]', color: '#003DA5', emoji: '🧺', trustSource: 'Katalog Hypermart', lastChecked: 'Senin, 1 Des 2026' },
  { id: 'transmart', name: 'Transmart', tag: 'Katalog Online', syncType: 'scraper', badgeColor: 'bg-[#F4EBE1] text-[#2C2623] border-[#E6DDD3]', color: '#7B2CBF', emoji: '🏢', trustSource: 'Katalog Transmart', lastChecked: 'Senin, 1 Des 2026' },
  { id: 'alfamidi', name: 'Alfamidi', tag: 'Katalog Online', syncType: 'scraper', badgeColor: 'bg-[#F4EBE1] text-[#2C2623] border-[#E6DDD3]', color: '#EA580C', emoji: '🏪', trustSource: 'Katalog Alfamidi', lastChecked: 'Senin, 1 Des 2026' },
];

// ============================================================================
// EXACT 7 CORE RECIPES DATABASE
// ============================================================================
const RECIPES = [
  {
    id: 'omelet-bayam-keju',
    name: 'Omelet Bayam Keju',
    englishName: 'Spinach and Feta Scramble',
    mealTypes: ['Sarapan'],
    kcal: 320,
    protein: 24,
    carbs: 6,
    fat: 21,
    prepTime: 5,
    cookTime: 10,
    cost: 22060,
    allergens: ['Telur', 'Susu'],
    localizationNote: 'Keju Cheddar Kraft lokal pengganti Feta (lebih hemat & mudah didapat)',
    image: 'https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&w=800&q=80',
    ingredients: [
      { name: 'Telur Ayam', qty: '4 butir', price: 11160, pantryKey: 'Telur' },
      { name: 'Bayam Segar', qty: '1 ikat', price: 5000, pantryKey: null },
      { name: 'Keju Cheddar Kraft', qty: '30g (parut)', price: 5900, pantryKey: null },
    ],
    steps: [
      'Cuci bersih bayam segar, petik daunnya, lalu tiriskan.',
      'Kocok lepas 4 butir telur bersama sedikit garam dan lada bubuk.',
      'Panaskan sedikit minyak di wajan anti lengket dengan api sedang.',
      'Tumis bayam selama 1 menit hingga sedikit layu, lalu tuang kocokan telur.',
      'Taburkan parutan Keju Cheddar Kraft di atasnya, masak hingga matang merata dan lipat omelet. Sajikan hangat.'
    ]
  },
  {
    id: 'ayam-teriyaki-rice-bowl',
    name: 'Ayam Teriyaki Rice Bowl',
    englishName: 'Chicken Teriyaki Rice Bowl',
    mealTypes: ['Makan Siang', 'Makan Malam'],
    kcal: 450,
    protein: 38,
    carbs: 48,
    fat: 10,
    prepTime: 10,
    cookTime: 15,
    cost: 33800,
    allergens: [],
    localizationNote: 'Menggunakan Saori Saus Teriyaki sachet praktis',
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
    ingredients: [
      { name: 'Ayam Fillet Dada', qty: '400g (potong dadu)', price: 21600, pantryKey: null },
      { name: 'Beras SPHP', qty: '300g (masak nasi)', price: 3750, pantryKey: 'Beras' },
      { name: 'Saori Teriyaki', qty: '1 sachet', price: 4500, pantryKey: 'Saos Tiram' },
      { name: 'Bawang Putih & Jahe', qty: '3 siung + 1 ruas', price: 3950, pantryKey: 'Bawang Merah/Putih' },
    ],
    steps: [
      'Masak beras di rice cooker hingga pulen.',
      'Potong dadu ayam fillet, marinasi sebentar dengan bawang putih cincang dan jahe parut.',
      'Tumis ayam di wajan panas hingga berubah warna kecokelatan.',
      'Tuang Saori Teriyaki dan 3 sdm air, aduk hingga saus mengental dan meresap.',
      'Sajikan ayam teriyaki di atas mangkuk nasi hangat.'
    ]
  },
  {
    id: 'ayam-ubi-manis',
    name: 'Ayam Ubi Manis',
    englishName: 'Sweet Potato Chicken',
    mealTypes: ['Makan Siang', 'Makan Malam'],
    kcal: 420,
    protein: 35,
    carbs: 44,
    fat: 9,
    prepTime: 10,
    cookTime: 25,
    cost: 31300,
    allergens: [],
    localizationNote: 'Ubi jalar lokal Bandar Lampung — karbohidrat kompleks murah & mengenyangkan',
    image: 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=800&q=80',
    ingredients: [
      { name: 'Ayam Fillet Dada', qty: '400g', price: 21600, pantryKey: null },
      { name: 'Ubi Jalar', qty: '500g (potong dadu)', price: 4000, pantryKey: null },
      { name: 'Wortel', qty: '200g (iris bulat)', price: 3200, pantryKey: 'Wortel' },
      { name: 'Bumbu Dasar & Minyak', qty: 'secukupnya', price: 2500, pantryKey: 'Minyak Goreng' },
    ],
    steps: [
      'Kupas ubi jalar dan wortel, potong dadu seragam agar matang bersamaan.',
      'Lumuri potongan ayam, ubi, dan wortel dengan sedikit minyak, bawang putih bubuk, garam, dan lada.',
      'Panggang di Air Fryer / Oven suhu 190°C selama 20-25 menit (atau tumis di wajan tertutup dengan api kecil).',
      'Balik di pertengahan waktu agar matang merata dan sedikit karamelisasi.',
      'Angkat dan sajikan hangat untuk 2 porsi.'
    ]
  },
  {
    id: 'perkedel-ayam-bayam',
    name: 'Perkedel Ayam Bayam',
    englishName: 'Turkey and Spinach Fritters',
    mealTypes: ['Makan Siang', 'Makan Malam', 'Sarapan'],
    kcal: 380,
    protein: 30,
    carbs: 14,
    fat: 18,
    prepTime: 12,
    cookTime: 15,
    cost: 26990,
    allergens: ['Telur'],
    localizationNote: 'Dada Ayam Fillet cincang pengganti Kalkun (Turkey) yang jarang di Indomaret/Chandra',
    image: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80',
    ingredients: [
      { name: 'Ayam Fillet Cincang', qty: '300g', price: 16200, pantryKey: null },
      { name: 'Bayam Segar', qty: '1 ikat (cincang halus)', price: 5000, pantryKey: null },
      { name: 'Telur Ayam', qty: '1 butir', price: 2790, pantryKey: 'Telur' },
      { name: 'Bumbu & Minyak', qty: 'secukupnya', price: 3000, pantryKey: 'Minyak Goreng' },
    ],
    steps: [
      'Cincang halus ayam fillet dan daun bayam segar.',
      'Campurkan ayam, bayam, 1 butir telur, bawang putih halus, garam, dan lada dalam mangkuk.',
      'Bentuk adonan menjadi bulatan pipih seukuran telapak tangan.',
      'Panaskan sedikit minyak di teflon, masak perkedel 4-5 menit per sisi hingga kuning keemasan dan matang di dalam.',
      'Tiriskan minyak dan sajikan hangat.'
    ]
  },
  {
    id: 'ayam-bungkus-selada',
    name: 'Ayam Bungkus Selada',
    englishName: 'Chicken Lettuce Wraps',
    mealTypes: ['Makan Siang', 'Makan Malam'],
    kcal: 340,
    protein: 32,
    carbs: 5,
    fat: 20,
    prepTime: 10,
    cookTime: 12,
    cost: 44600,
    isHero: true,
    allergens: [],
    localizationNote: 'Resep Favorit! Rendah karbohidrat, tinggi protein, segar & gurih',
    image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
    ingredients: [
      { name: 'Ayam Fillet Dada', qty: '400g (cincang)', price: 21600, pantryKey: null },
      { name: 'Selada Keriting', qty: '250g (cuci utuh)', price: 10000, pantryKey: null },
      { name: 'Paprika, Bawang, Jahe & Kecap', qty: '1 paket bumbu', price: 13000, pantryKey: 'Kecap Manis' },
    ],
    steps: [
      'Cuci bersih daun selada keriting utuh dan tiriskan hingga kering.',
      'Tumis bawang putih, bawang merah, dan jahe cincang hingga harum.',
      'Masukkan ayam cincang dan potongan paprika, masak hingga ayam matang.',
      'Tambahkan Kecap Manis dan sedikit Saori Saus Tiram, aduk rata hingga bumbu meresap.',
      'Sendokkan tumisan ayam ke atas lembaran selada segar, bungkus dan langsung nikmati.'
    ]
  },
  {
    id: 'taco-daging-sapi',
    name: 'Taco Daging Sapi',
    englishName: 'Ground Beef Tacos',
    mealTypes: ['Makan Malam', 'Makan Siang'],
    kcal: 480,
    protein: 31,
    carbs: 34,
    fat: 24,
    prepTime: 10,
    cookTime: 15,
    cost: 50950,
    allergens: ['Gluten', 'Susu'],
    localizationNote: 'Menggunakan Kulit Kebab / Tortilla siap pakai yang mudah ditemukan',
    image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=800&q=80',
    ingredients: [
      { name: 'Daging Sapi Giling', qty: '300g', price: 31658, pantryKey: null },
      { name: 'Tortilla / Kulit Kebab', qty: '4 lembar', price: 8400, pantryKey: null },
      { name: 'Selada & Tomat', qty: '100g + 2 buah', price: 6959, pantryKey: null },
      { name: 'Keju Cheddar Kraft', qty: '20g (parut)', price: 3933, pantryKey: null },
    ],
    steps: [
      'Tumis daging sapi giling tanpa minyak (atau sedikit minyak) bersama bawang putih, garam, lada, dan sedikit cabai bubuk hingga matang.',
      'Hangatkan lembaran tortilla / kulit kebab di teflon kering selama 30 detik per sisi.',
      'Iris tipis selada keriting dan potong dadu tomat segar.',
      'Tata daging sapi giling, selada, tomat, dan taburan keju parut di atas tortilla.',
      'Lipat dua dan sajikan segera selagi hangat.'
    ]
  },
  {
    id: 'telur-selada-sarapan',
    name: 'Telur & Selada Sarapan',
    englishName: 'Egg and Arugula Breakfast',
    mealTypes: ['Sarapan'],
    kcal: 280,
    protein: 20,
    carbs: 4,
    fat: 18,
    prepTime: 5,
    cookTime: 7,
    cost: 19160,
    allergens: ['Telur'],
    localizationNote: 'Selada Keriting segar pengganti Arugula — cepat, hemat, & bernutrisi',
    image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
    ingredients: [
      { name: 'Telur Ayam', qty: '4 butir', price: 11160, pantryKey: 'Telur' },
      { name: 'Selada Keriting', qty: '100g', price: 4000, pantryKey: null },
      { name: 'Minyak, Lada & Garam', qty: 'secukupnya', price: 4000, pantryKey: 'Minyak Goreng' },
    ],
    steps: [
      'Cuci bersih selada keriting, sobek-sobek di atas piring saji.',
      'Panaskan sedikit minyak di wajan, buat telur mata sapi atau orak-arik sesuai selera.',
      'Bumbui telur dengan sejumput garam dan lada hitam.',
      'Letakkan telur hangat di atas hamparan selada segar dan sajikan.'
    ]
  }
];

// ============================================================================
// BASE PRICE DATABASE (BANDAR LAMPUNG - DESEMBER 2026)
// ============================================================================
const INITIAL_STORE_PRICES = [
  // --- INDOMARET ---
  { id: 'ind-ayam', store: 'indomaret', product_id: 'ayam_fillet', product_name: 'Fillet Dada Ayam', unit: '2kg (Rp 54.000/kg)', normal_price: 108000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_klikindomaret', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 14, category: 'Protein' },
  { id: 'ind-daging', store: 'indomaret', product_id: 'daging_giling', product_name: 'Daging Sapi Giling', unit: '500g', normal_price: 79875, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_klikindomaret', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 9, category: 'Protein', tacoOnly: true },
  { id: 'ind-telur', store: 'indomaret', product_id: 'telur_ayam', product_name: 'Telur Ayam Negeri', unit: '30 butir (3x10)', normal_price: 83700, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_klikindomaret', last_updated: '2026-12-01', pantryKey: 'Telur', confirmedCount: 18, category: 'Protein' },
  { id: 'ind-beras', store: 'indomaret', product_id: 'beras_sphp', product_name: 'Beras SPHP', unit: '5kg', normal_price: 62500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Beras', confirmedCount: 22, category: 'Karbo' },
  { id: 'ind-kentang', store: 'indomaret', product_id: 'kentang', product_name: 'Kentang Dieng', unit: '1kg', normal_price: 14000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Kentang', confirmedCount: 11, category: 'Sayur' },
  { id: 'ind-wortel', store: 'indomaret', product_id: 'wortel', product_name: 'Wortel Segar', unit: '1kg', normal_price: 16000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Wortel', confirmedCount: 10, category: 'Sayur' },
  { id: 'ind-ubi', store: 'indomaret', product_id: 'ubi_jalar', product_name: 'Ubi Jalar Madu', unit: '1kg', normal_price: 8000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 8, category: 'Karbo' },
  { id: 'ind-bayam', store: 'indomaret', product_id: 'bayam', product_name: 'Bayam Hijau Segar', unit: '3 ikat', normal_price: 15000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 12, category: 'Sayur' },
  { id: 'ind-selada', store: 'indomaret', product_id: 'selada', product_name: 'Selada Keriting', unit: '500g', normal_price: 20000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 12, category: 'Sayur' },
  { id: 'ind-keju', store: 'indomaret', product_id: 'keju_cheddar', product_name: 'Keju Cheddar Kraft', unit: '150g', normal_price: 32500, promo_price: 29500, promo_start: '2026-12-01', promo_end: '2026-12-09', promo_type: 'PSM', source: 'scraper_klikindomaret', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 15, category: 'Dairy' },
  { id: 'ind-tortilla', store: 'indomaret', product_id: 'tortilla', product_name: 'Tortilla / Kulit Kebab', unit: '10 pcs', normal_price: 21000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_klikindomaret', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 7, category: 'Karbo', tacoOnly: true },
  { id: 'ind-minyak', store: 'indomaret', product_id: 'minyak_goreng', product_name: 'Minyak Goreng Sania', unit: '2L', normal_price: 43100, promo_price: 41100, promo_start: '2026-12-04', promo_end: '2026-12-09', promo_type: 'JSM', source: 'scraper_klikindomaret', last_updated: '2026-12-01', pantryKey: 'Minyak Goreng', confirmedCount: 24, category: 'Bumbu' },
  { id: 'ind-kecap', store: 'indomaret', product_id: 'kecap_manis', product_name: 'Kecap Manis Sedaap', unit: '725g', normal_price: 18900, promo_price: 16900, promo_start: '2026-12-04', promo_end: '2026-12-09', promo_type: 'JSM', source: 'scraper_klikindomaret', last_updated: '2026-12-01', pantryKey: 'Kecap Manis', confirmedCount: 16, category: 'Bumbu' },
  { id: 'ind-saori', store: 'indomaret', product_id: 'saori_tiram', product_name: 'Saori Saus Tiram', unit: '133ml', normal_price: 10900, promo_price: 9900, promo_start: '2026-11-25', promo_end: '2026-11-30', promo_type: 'JSM', source: 'scraper_klikindomaret', last_updated: '2026-12-01', pantryKey: 'Saos Tiram', confirmedCount: 13, category: 'Bumbu' },

  // --- ALFAMART ---
  { id: 'alf-ayam', store: 'alfamart', product_id: 'ayam_fillet', product_name: 'Fillet Dada Ayam', unit: '2kg', normal_price: 110000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 9, category: 'Protein' },
  { id: 'alf-daging', store: 'alfamart', product_id: 'daging_giling', product_name: 'Daging Sapi Giling', unit: '500g', normal_price: 81500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 6, category: 'Protein', tacoOnly: true },
  { id: 'alf-telur', store: 'alfamart', product_id: 'telur_ayam', product_name: 'Telur Ayam Negeri', unit: '30 butir (3x Rp 28.500)', normal_price: 85500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: 'Telur', confirmedCount: 14, category: 'Protein' },
  { id: 'alf-beras', store: 'alfamart', product_id: 'beras_sphp', product_name: 'Beras SPHP', unit: '5kg', normal_price: 62500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: 'Beras', confirmedCount: 11, category: 'Karbo' },
  { id: 'alf-kentang', store: 'alfamart', product_id: 'kentang', product_name: 'Kentang Dieng', unit: '1kg', normal_price: 15000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: 'Kentang', confirmedCount: 5, category: 'Sayur' },
  { id: 'alf-wortel', store: 'alfamart', product_id: 'wortel', product_name: 'Wortel Segar', unit: '1kg', normal_price: 16500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: 'Wortel', confirmedCount: 6, category: 'Sayur' },
  { id: 'alf-ubi', store: 'alfamart', product_id: 'ubi_jalar', product_name: 'Ubi Jalar Madu', unit: '1kg', normal_price: 8500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 4, category: 'Karbo' },
  { id: 'alf-bayam', store: 'alfamart', product_id: 'bayam', product_name: 'Bayam Hijau Segar', unit: '3 ikat', normal_price: 15500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 7, category: 'Sayur' },
  { id: 'alf-selada', store: 'alfamart', product_id: 'selada', product_name: 'Selada Keriting', unit: '500g', normal_price: 21000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 8, category: 'Sayur' },
  { id: 'alf-keju', store: 'alfamart', product_id: 'keju_cheddar', product_name: 'Keju Cheddar Kraft', unit: '150g', normal_price: 31900, promo_price: 28900, promo_start: '2026-12-01', promo_end: '2026-12-09', promo_type: 'PSM', source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 12, category: 'Dairy' },
  { id: 'alf-tortilla', store: 'alfamart', product_id: 'tortilla', product_name: 'Tortilla / Kulit Kebab', unit: '10 pcs', normal_price: 21500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 5, category: 'Karbo', tacoOnly: true },
  { id: 'alf-minyak', store: 'alfamart', product_id: 'minyak_goreng', product_name: 'Minyak Goreng Alfamart', unit: '2L', normal_price: 42900, promo_price: 39900, promo_start: '2026-12-04', promo_end: '2026-12-09', promo_type: 'JSM', source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: 'Minyak Goreng', confirmedCount: 19, category: 'Bumbu' },
  { id: 'alf-kecap', store: 'alfamart', product_id: 'kecap_manis', product_name: 'Kecap Manis Sedaap', unit: '725g', normal_price: 18500, promo_price: 16500, promo_start: '2026-12-04', promo_end: '2026-12-09', promo_type: 'Gajian Untung', source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: 'Kecap Manis', confirmedCount: 11, category: 'Bumbu' },
  { id: 'alf-saori', store: 'alfamart', product_id: 'saori_tiram', product_name: 'Saori Saus Tiram', unit: '133ml', normal_price: 11200, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'scraper_alfamart', last_updated: '2026-12-01', pantryKey: 'Saos Tiram', confirmedCount: 9, category: 'Bumbu' },

  // --- CHANDRA SUPERSTORE BANDAR LAMPUNG ---
  { id: 'chn-ayam', store: 'chandra', product_id: 'ayam_fillet', product_name: 'Fillet Dada Ayam', unit: '2kg (Rp 52.000/kg)', normal_price: 104000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 21, category: 'Protein' },
  { id: 'chn-daging', store: 'chandra', product_id: 'daging_giling', product_name: 'Daging Sapi Giling', unit: '500g', normal_price: 76000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 15, category: 'Protein', tacoOnly: true },
  { id: 'chn-telur', store: 'chandra', product_id: 'telur_ayam', product_name: 'Telur Ayam Negeri', unit: '30 butir', normal_price: 81000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Telur', confirmedCount: 17, category: 'Protein' },
  { id: 'chn-beras', store: 'chandra', product_id: 'beras_sphp', product_name: 'Beras SPHP', unit: '5kg', normal_price: 62500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Beras', confirmedCount: 25, category: 'Karbo' },
  { id: 'chn-kentang', store: 'chandra', product_id: 'kentang', product_name: 'Kentang Dieng', unit: '1kg', normal_price: 14000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Kentang', confirmedCount: 14, category: 'Sayur' },
  { id: 'chn-wortel', store: 'chandra', product_id: 'wortel', product_name: 'Wortel Segar', unit: '1kg', normal_price: 16000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Wortel', confirmedCount: 13, category: 'Sayur' },
  { id: 'chn-ubi', store: 'chandra', product_id: 'ubi_jalar', product_name: 'Ubi Jalar Madu', unit: '1kg', normal_price: 8000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 12, category: 'Karbo' },
  { id: 'chn-bayam', store: 'chandra', product_id: 'bayam', product_name: 'Bayam Hijau Segar', unit: '3 ikat', normal_price: 12000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 16, category: 'Sayur' },
  { id: 'chn-selada', store: 'chandra', product_id: 'selada', product_name: 'Selada Keriting', unit: '500g', normal_price: 20000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 14, category: 'Sayur' },
  { id: 'chn-keju', store: 'chandra', product_id: 'keju_cheddar', product_name: 'Keju Cheddar Kraft', unit: '150g', normal_price: 28900, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 11, category: 'Dairy' },
  { id: 'chn-tortilla', store: 'chandra', product_id: 'tortilla', product_name: 'Tortilla / Kulit Kebab', unit: '10 pcs', normal_price: 20500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 8, category: 'Karbo', tacoOnly: true },
  { id: 'chn-minyak', store: 'chandra', product_id: 'minyak_goreng', product_name: 'Minyak Goreng Sania', unit: '2L', normal_price: 40500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Minyak Goreng', confirmedCount: 18, category: 'Bumbu' },
  { id: 'chn-kecap', store: 'chandra', product_id: 'kecap_manis', product_name: 'Kecap Manis Sedaap', unit: '725g', normal_price: 16500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Kecap Manis', confirmedCount: 12, category: 'Bumbu' },
  { id: 'chn-saori', store: 'chandra', product_id: 'saori_tiram', product_name: 'Saori Saus Tiram', unit: '133ml', normal_price: 10500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'manual_chandra', last_updated: '2026-12-01', pantryKey: 'Saos Tiram', confirmedCount: 10, category: 'Bumbu' },

  // --- SUPER INDO ---
  { id: 'sup-ayam', store: 'super_indo', product_id: 'ayam_fillet', product_name: 'Fillet Dada Ayam', unit: '2kg', normal_price: 109000, promo_price: 99800, promo_start: '2026-12-04', promo_end: '2026-12-09', promo_type: 'JSM', source: 'google_sheet', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 12, category: 'Protein' },
  { id: 'sup-daging', store: 'super_indo', product_id: 'daging_giling', product_name: 'Daging Sapi Giling', unit: '500g', normal_price: 78500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 9, category: 'Protein', tacoOnly: true },
  { id: 'sup-telur', store: 'super_indo', product_id: 'telur_ayam', product_name: 'Telur Ayam Negeri', unit: '30 butir', normal_price: 82500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: 'Telur', confirmedCount: 10, category: 'Protein' },
  { id: 'sup-beras', store: 'super_indo', product_id: 'beras_sphp', product_name: 'Beras SPHP', unit: '5kg', normal_price: 62500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: 'Beras', confirmedCount: 14, category: 'Karbo' },
  { id: 'sup-kentang', store: 'super_indo', product_id: 'kentang', product_name: 'Kentang Dieng', unit: '1kg', normal_price: 14500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: 'Kentang', confirmedCount: 7, category: 'Sayur' },
  { id: 'sup-wortel', store: 'super_indo', product_id: 'wortel', product_name: 'Wortel Segar', unit: '1kg', normal_price: 15500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: 'Wortel', confirmedCount: 8, category: 'Sayur' },
  { id: 'sup-ubi', store: 'super_indo', product_id: 'ubi_jalar', product_name: 'Ubi Jalar Madu', unit: '1kg', normal_price: 8500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 6, category: 'Karbo' },
  { id: 'sup-bayam', store: 'super_indo', product_id: 'bayam', product_name: 'Bayam Hijau Segar', unit: '3 ikat', normal_price: 14500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 9, category: 'Sayur' },
  { id: 'sup-selada', store: 'super_indo', product_id: 'selada', product_name: 'Selada Keriting', unit: '500g', normal_price: 19500, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 8, category: 'Sayur' },
  { id: 'sup-keju', store: 'super_indo', product_id: 'keju_cheddar', product_name: 'Keju Cheddar Kraft', unit: '150g', normal_price: 31500, promo_price: 27900, promo_start: '2026-12-04', promo_end: '2026-12-09', promo_type: 'JSM', source: 'google_sheet', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 11, category: 'Dairy' },
  { id: 'sup-tortilla', store: 'super_indo', product_id: 'tortilla', product_name: 'Tortilla / Kulit Kebab', unit: '10 pcs', normal_price: 21000, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: null, confirmedCount: 6, category: 'Karbo', tacoOnly: true },
  { id: 'sup-minyak', store: 'super_indo', product_id: 'minyak_goreng', product_name: 'Minyak Goreng Tropical', unit: '2L', normal_price: 42500, promo_price: 39800, promo_start: '2026-12-04', promo_end: '2026-12-09', promo_type: 'JSM', source: 'google_sheet', last_updated: '2026-12-01', pantryKey: 'Minyak Goreng', confirmedCount: 16, category: 'Bumbu' },
  { id: 'sup-kecap', store: 'super_indo', product_id: 'kecap_manis', product_name: 'Kecap Manis Bango', unit: '735ml', normal_price: 26900, promo_price: 23900, promo_start: '2026-12-04', promo_end: '2026-12-09', promo_type: 'JSM', source: 'google_sheet', last_updated: '2026-12-01', pantryKey: 'Kecap Manis', confirmedCount: 13, category: 'Bumbu' },
  { id: 'sup-saori', store: 'super_indo', product_id: 'saori_tiram', product_name: 'Saori Saus Tiram', unit: '133ml', normal_price: 10900, promo_price: null, promo_start: null, promo_end: null, promo_type: null, source: 'google_sheet', last_updated: '2026-12-01', pantryKey: 'Saos Tiram', confirmedCount: 8, category: 'Bumbu' },
];

const DEFAULT_WEEKLY_PLAN = {
  Senin: { Sarapan: 'omelet-bayam-keju', 'Makan Siang': 'ayam-teriyaki-rice-bowl', 'Makan Malam': 'ayam-bungkus-selada' },
  Selasa: { Sarapan: 'telur-selada-sarapan', 'Makan Siang': 'ayam-ubi-manis', 'Makan Malam': 'taco-daging-sapi' },
  Rabu: { Sarapan: 'omelet-bayam-keju', 'Makan Siang': 'perkedel-ayam-bayam', 'Makan Malam': 'ayam-teriyaki-rice-bowl' },
  Kamis: { Sarapan: 'telur-selada-sarapan', 'Makan Siang': 'ayam-bungkus-selada', 'Makan Malam': 'ayam-ubi-manis' },
  Jumat: { Sarapan: 'omelet-bayam-keju', 'Makan Siang': 'perkedel-ayam-bayam', 'Makan Malam': 'taco-daging-sapi' },
  Sabtu: { Sarapan: 'telur-selada-sarapan', 'Makan Siang': 'ayam-teriyaki-rice-bowl', 'Makan Malam': 'ayam-bungkus-selada' },
  Minggu: { Sarapan: 'omelet-bayam-keju', 'Makan Siang': 'ayam-ubi-manis', 'Makan Malam': 'perkedel-ayam-bayam' },
};

const ALL_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const MEAL_SLOTS = ['Sarapan', 'Makan Siang', 'Makan Malam'];
const KITCHEN_TOOLS = ['Air Fryer', 'Kompor', 'Oven', 'Microwave', 'Rice Cooker', 'Blender'];
const ALLERGIES = ['Kacang', 'Seafood', 'Telur', 'Susu', 'Gluten'];
const AVOID_FOODS = ['Petai', 'Jengkol', 'Daun Ketumbar', 'Terasi', 'Pedas Ekstrem', 'Santan'];

const REGIONS = [
  'Semua Region',
  'Nusantara Umum',
  'Sumatera',
  'Jawa',
  'Sunda & Betawi',
  'Sulawesi',
  'Bali & Nusa Tenggara',
  'Jepang',
  'Korea',
  'Chinese / Oriental',
  'Western',
  'Timur Tengah & India',
];

const ALL_RECIPES = [
  ...RECIPES.map((r) => ({ ...r, region: 'Nusantara Umum', regionGroup: 'Indonesia', isHalal: true })),
  ...(Array.isArray(KAGGLE_RECIPES) ? KAGGLE_RECIPES : []),
];

const PANTRY_ITEMS = [
  { key: 'Telur', label: 'Telur Ayam (30 butir)', estSavings: 83700 },
  { key: 'Kentang', label: 'Kentang (1kg)', estSavings: 14000 },
  { key: 'Wortel', label: 'Wortel (1kg)', estSavings: 16000 },
  { key: 'Beras', label: 'Beras SPHP (5kg)', estSavings: 62500 },
  { key: 'Minyak Goreng', label: 'Minyak Goreng (2L)', estSavings: 41100 },
  { key: 'Bawang Merah/Putih', label: 'Bawang Merah & Putih', estSavings: 12000 },
  { key: 'Cabai', label: 'Cabai Merah / Rawit', estSavings: 10000 },
  { key: 'Kecap Manis', label: 'Kecap Manis', estSavings: 16900 },
  { key: 'Saos Tiram', label: 'Saori Saus Tiram', estSavings: 10900 },
];

const LOADING_MESSAGES = [
  'Cek promo minggu ini...',
  'Pilih resepmu...',
  'Hitung total belanja...',
  'Cek budget...',
  'Finalisasi rencana...',
];

// ============================================================================
// SAFE IMAGE COMPONENT WITH WARM EDITORIAL FALLBACK
// ============================================================================
const FoodImage = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        style={{ background: 'linear-gradient(135deg, #2C2623 0%, #4A3E36 100%)' }}
        className={`flex items-center justify-center text-[#C5AE96] ${className}`}
      >
        <Utensils className="w-8 h-8 opacity-80" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`object-cover bg-[#F4EBE1] ${className}`}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
};

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================
export default function App() {
  const saved = useMemo(() => loadSavedState(), []);

  // App phase: 'onboarding' | 'loading' | 'main'
  const [phase, setPhase] = useState(saved?.phase || 'onboarding');
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [loadingIdx, setLoadingIdx] = useState(0);

  // Main bottom tab: 'beranda' | 'rencana' | 'belanja' | 'resep' | 'profil'
  const [activeTab, setActiveTab] = useState(saved?.activeTab || 'rencana');
  const [showAdmin, setShowAdmin] = useState(false);

  // Onboarding Preferences State
  const [selectedStore, setSelectedStore] = useState(saved?.selectedStore || 'indomaret');
  const [adults, setAdults] = useState(saved?.adults ?? 2);
  const [kids, setKids] = useState(saved?.kids ?? 0);
  const [selectedMeals, setSelectedMeals] = useState(saved?.selectedMeals || ['Sarapan', 'Makan Siang', 'Makan Malam']);
  const [selectedDays, setSelectedDays] = useState(saved?.selectedDays || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
  const [kitchenTools, setKitchenTools] = useState(saved?.kitchenTools || ['Kompor', 'Rice Cooker']);
  const [diet, setDiet] = useState(saved?.diet || 'Tanpa Pantangan');
  const [halalOnly, setHalalOnly] = useState(saved?.halalOnly ?? true);
  const [vibe, setVibe] = useState(saved?.vibe || 'Masakan Rumahan');
  const [preferredRegion, setPreferredRegion] = useState(saved?.preferredRegion || 'Semua Region');
  const [strictRegionOnly, setStrictRegionOnly] = useState(saved?.strictRegionOnly ?? false);
  const [regionFallbackUsed, setRegionFallbackUsed] = useState(false);
  const [noAllergies, setNoAllergies] = useState(saved?.noAllergies ?? true);
  const [allergies, setAllergies] = useState(saved?.allergies || []);
  const [avoidFoods, setAvoidFoods] = useState(saved?.avoidFoods || []);
  const [pantryChecked, setPantryChecked] = useState(saved?.pantryChecked || ['Telur', 'Kentang', 'Wortel']);
  const [weeklyBudget, setWeeklyBudget] = useState(saved?.weeklyBudget ?? 600000);

  // Meal Plan State & Auto-Swap State
  const [weeklyPlan, setWeeklyPlan] = useState(saved?.weeklyPlan || DEFAULT_WEEKLY_PLAN);
  const [activeDay, setActiveDay] = useState(saved?.activeDay || 'Senin');
  const [autoSwapLogs, setAutoSwapLogs] = useState(saved?.autoSwapLogs || []);

  // Recipe Detail Modal State
  const [selectedRecipeModal, setSelectedRecipeModal] = useState(null);
  const [showSwapPicker, setShowSwapPicker] = useState(false);

  // Price Database State
  const [storePrices, setStorePrices] = useState(() => saved?.storePrices || INITIAL_STORE_PRICES);
  const [lastSyncText, setLastSyncText] = useState(saved?.lastSyncText || 'Senin, 1 Des 2026 06:05 WIB');
  const [checkedShoppingIds, setCheckedShoppingIds] = useState(saved?.checkedShoppingIds || {});
  const [showPantryExcluded, setShowPantryExcluded] = useState(false);

  // Crowdsourced Price Report Modal State
  const [reportModalItem, setReportModalItem] = useState(null);
  const [reportNewPrice, setReportNewPrice] = useState('');
  const [reportPhotoPreview, setReportPhotoPreview] = useState(null);
  const [priceReports, setPriceReports] = useState({});

  // Admin & Supabase Auth State
  const [adminSession, setAdminSession] = useState(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [adminTab, setAdminTab] = useState('indomaret');
  const [scrapeLogs, setScrapeLogs] = useState([
    { id: 1, date: '2026-12-01 06:00 WIB', tool: 'Apify KlikIndomaret + Alfamart', status: 'Sukses', itemsUpdated: 14, note: 'Sync otomatis awal bulan Desember 2026' }
  ]);
  const [showScrapeLogs, setShowScrapeLogs] = useState(false);
  const [rawCatalogText, setRawCatalogText] = useState(
    `KATALOG PROMO JSM INDOMARET 7-13 DES 2026:\n- Minyak Goreng Sania 2L: Rp 39.100 (Normal Rp 43.100) JSM\n- Fillet Dada Ayam 1kg: Rp 51.500 (Normal Rp 54.000) JSM\n- Keju Cheddar Kraft 150g: Beli 2 Gratis 1 (Normal Rp 32.500)\n- Kecap Manis Sedaap 725g: Rp 16.500 (Normal Rp 18.900)`
  );
  const [geminiResult, setGeminiResult] = useState(null);
  const [isParsingGemini, setIsParsingGemini] = useState(false);

  // Resep tab filter
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeFilter, setRecipeFilter] = useState('Semua');
  const [recipeRegionFilter, setRecipeRegionFilter] = useState('Semua Region');

  // Toast Notification
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  // ============================================================================
  // COMPUTED STORE & BASKET ENGINE
  // ============================================================================
  const effectivePriceStore = useMemo(() => {
    const supported = ['indomaret', 'alfamart', 'chandra', 'super_indo'];
    return supported.includes(selectedStore) ? selectedStore : 'indomaret';
  }, [selectedStore]);

  const currentStoreMeta = useMemo(
    () => STORES.find((s) => s.id === selectedStore) || STORES[0],
    [selectedStore]
  );

  const portionFactor = useMemo(() => {
    const totalPortions = adults + kids * 0.5;
    return Math.max(0.5, totalPortions / 2);
  }, [adults, kids]);

  const shoppingCalculation = useMemo(() => {
    return buildDynamicShoppingList({
      weeklyPlan,
      selectedDays,
      selectedMeals,
      allRecipes: ALL_RECIPES,
      storePrices,
      effectivePriceStore,
      pantryChecked,
      weeklyBudget,
      portionFactor,
      todayIso: TODAY_ISO,
    });
  }, [
    weeklyPlan,
    selectedDays,
    selectedMeals,
    storePrices,
    effectivePriceStore,
    pantryChecked,
    weeklyBudget,
    portionFactor,
  ]);

  // ============================================================================
  // PERSONALIZED WEEKLY PLAN & LOADING FLOW
  // ============================================================================
  const runBudgetOptimization = () => {
    const result = buildPersonalizedWeeklyPlan(ALL_RECIPES, {
      selectedDays,
      selectedMeals,
      kitchenTools,
      diet,
      halalOnly,
      vibe,
      allergies,
      avoidFoods,
      pantryChecked,
      weeklyBudget,
      portionFactor,
      preferredRegion,
      strictRegionOnly,
    });

    setWeeklyPlan(result.weeklyPlan);
    setAutoSwapLogs(result.swapLogs);
    setRegionFallbackUsed(result.regionFallbackUsed);
    setActiveDay(selectedDays[0] || 'Senin');
  };

  const startLoadingFlow = () => {
    runBudgetOptimization();
    setPhase('loading');
    setLoadingIdx(0);
  };

  useEffect(() => {
    if (phase !== 'loading') return;

    const timer = setInterval(() => {
      setLoadingIdx((prev) => {
        if (prev >= LOADING_MESSAGES.length - 1) {
          clearInterval(timer);
          setPhase('main');
          return prev;
        }
        return prev + 1;
      });
    }, 650);

    return () => clearInterval(timer);
  }, [phase]);

  // 1. Auto-save state ke localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          phase: phase === 'loading' ? 'main' : phase,
          activeTab,
          selectedStore,
          adults,
          kids,
          selectedMeals,
          selectedDays,
          kitchenTools,
          diet,
          halalOnly,
          vibe,
          preferredRegion,
          strictRegionOnly,
          noAllergies,
          allergies,
          avoidFoods,
          pantryChecked,
          weeklyBudget,
          weeklyPlan,
          activeDay,
          autoSwapLogs,
          storePrices,
          lastSyncText,
          checkedShoppingIds,
        })
      );
    } catch (e) {
      console.warn('Gagal simpan localStorage:', e);
    }
  }, [
    phase, activeTab, selectedStore, adults, kids, selectedMeals, selectedDays,
    kitchenTools, diet, halalOnly, vibe, preferredRegion, strictRegionOnly,
    noAllergies, allergies, avoidFoods, pantryChecked, weeklyBudget,
    weeklyPlan, activeDay, autoSwapLogs, storePrices, lastSyncText, checkedShoppingIds,
  ]);

  // 2. Tarik harga terbaru dari Supabase saat startup
  useEffect(() => {
    if (!isSupabaseReady) return;
    let mounted = true;
    (async () => {
      const remotePrices = await fetchStorePricesFromSupabase();
      if (mounted && remotePrices && remotePrices.length > 0) {
        setStorePrices(remotePrices);
        setLastSyncText('Tersinkron Live • Supabase');
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // 3. Listener sesi Supabase Auth untuk Admin
  useEffect(() => {
    if (!isSupabaseReady || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setAdminSession(data.session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setAdminSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // ============================================================================
  // INTERACTIVE HANDLERS
  // ============================================================================
  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setIsLoggingIn(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    setIsLoggingIn(false);

    if (error) {
      showToast(`Login gagal: ${error.message}`, 'error');
    } else {
      showToast('Login Admin berhasil!');
      setAdminPassword('');
    }
  };

  const handleAdminLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    showToast('Berhasil logout dari Admin.');
  };

  const handleSwapRecipeInPlan = (day, mealType, newRecipeId) => {
    setWeeklyPlan((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [mealType]: newRecipeId,
      },
    }));
    const newRec = ALL_RECIPES.find((r) => r.id === newRecipeId);
    if (newRec) {
      setSelectedRecipeModal({ recipe: newRec, day, mealType });
      setShowSwapPicker(false);
      showToast(`Menu ${day} (${mealType}) diganti ke ${newRec.name}`);
    }
  };

  const submitPriceReport = async (simulateThree = false) => {
    if (!reportModalItem) return;
    const parsedPrice = parseInt(String(reportNewPrice).replace(/\D/g, ''), 10);
    if (!parsedPrice || parsedPrice < 1000) {
      showToast('Masukkan harga baru yang valid (minimal Rp 1.000)', 'error');
      return;
    }

    const key = `${reportModalItem.store}_${reportModalItem.product_id}_${parsedPrice}`;
    const currentCount = priceReports[key] || 0;
    const newCount = simulateThree ? 3 : currentCount + 1;

    setPriceReports((prev) => ({ ...prev, [key]: newCount }));

    let supabaseSynced = false;
    try {
      const reportRes = await sendPriceReportToSupabase({
        store: reportModalItem.store,
        product_id: reportModalItem.product_id,
        reported_price: parsedPrice,
        proof_image_url: reportPhotoPreview || null,
      });
      supabaseSynced = reportRes.ok;
    } catch (err) {
      console.warn('[Racik] Laporan disimpan lokal saja:', err);
    }

    if (newCount >= 3) {
      let promotedItem = null;

      setStorePrices((prev) => {
        const exists = prev.some(
          (item) =>
            item.store === reportModalItem.store &&
            item.product_id === reportModalItem.product_id
        );

        if (exists) {
          return prev.map((item) => {
            if (
              item.store === reportModalItem.store &&
              item.product_id === reportModalItem.product_id
            ) {
              promotedItem = {
                ...item,
                normal_price: parsedPrice,
                promo_price: null,
                source: 'user_report_verified',
                last_updated: TODAY_ISO,
                confirmedCount: (item.confirmedCount || 10) + 3,
              };
              return promotedItem;
            }
            return item;
          });
        }

        promotedItem = {
          id: `usr-${reportModalItem.store}-${reportModalItem.product_id}`,
          store: reportModalItem.store,
          product_id: reportModalItem.product_id,
          product_name: reportModalItem.product_name,
          unit: reportModalItem.unit,
          normal_price: parsedPrice,
          promo_price: null,
          promo_start: null,
          promo_end: null,
          promo_type: null,
          source: 'user_report_verified',
          last_updated: TODAY_ISO,
          pantryKey: reportModalItem.pantryKey || null,
          confirmedCount: 3,
          category: reportModalItem.category || 'Lainnya',
        };
        return [...prev, promotedItem];
      });

      if (isSupabaseReady && promotedItem) {
        try {
          await syncPricesToSupabase([promotedItem]);
        } catch (err) {
          console.warn('[Racik] Gagal sync auto-promote ke Supabase:', err);
        }
      }

      showToast(
        `3 pengguna melaporkan ${formatRp(parsedPrice)}! Harga otomatis diperbarui${
          supabaseSynced ? ' & tersinkron ke Supabase' : ' (user_report_verified)'
        }.`
      );
    } else {
      showToast(
        `Laporan tersimpan${supabaseSynced ? ' ke Supabase' : ''} (${newCount}/3). Butuh ${
          3 - newCount
        } laporan sama lagi untuk auto-update.`
      );
    }

    setReportModalItem(null);
    setReportNewPrice('');
    setReportPhotoPreview(null);
  };

  const handleAdminPriceChange = (id, field, value) => {
    setStorePrices((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (field === 'normal_price' || field === 'promo_price') {
          const num = value === '' ? null : parseInt(String(value).replace(/\D/g, ''), 10);
          return { ...item, [field]: isNaN(num) ? null : num };
        }
        return { ...item, [field]: value || null };
      })
    );
  };

  const runWeeklyScraperSimulation = () => {
    setStorePrices((prev) =>
      prev.map((item) => {
        if (item.store === 'indomaret' && item.product_id === 'minyak_goreng') {
          return {
            ...item,
            promo_price: 39100,
            promo_start: '2026-12-06',
            promo_end: '2026-12-13',
            promo_type: 'JSM',
            source: 'scraper_klikindomaret',
            last_updated: TODAY_ISO,
          };
        }
        if (item.store === 'indomaret' && item.product_id === 'ayam_fillet') {
          return {
            ...item,
            promo_price: 103000,
            promo_start: '2026-12-06',
            promo_end: '2026-12-13',
            promo_type: 'JSM',
            source: 'scraper_klikindomaret',
            last_updated: TODAY_ISO,
          };
        }
        return item;
      })
    );
    const nowLabel = 'Minggu, 6 Des 2026 06:00 WIB';
    setLastSyncText(nowLabel);
    setScrapeLogs((prev) => [
      {
        id: Date.now(),
        date: nowLabel,
        tool: 'Apify KlikIndomaret + Alfamart PDF',
        status: 'Sukses',
        itemsUpdated: 2,
        note: 'Minyak Sania 2L turun Rp 2.000 (Rp 39.100), Ayam Fillet promo Rp 51.500/kg',
      },
      ...prev,
    ]);
    showToast('Weekly Scraper selesai! Minyak Sania & Ayam Fillet terupdate ke Daftar Belanja.');
  };

  const runGeminiCatalogParser = () => {
    setIsParsingGemini(true);
    setTimeout(() => {
      const markdownTable =
`| product_id | product_name | unit | normal_price | promo_price | promo_start | promo_end | promo_type | last_updated | source |
|---|---|---|---|---|---|---|---|---|---|
| minyak_goreng | Minyak Goreng Sania | 2L | 43100 | 39100 | 2026-12-07 | 2026-12-13 | JSM | ${TODAY_ISO} | scraper_klikindomaret |
| ayam_fillet | Fillet Dada Ayam | 1kg | 54000 | 51500 | 2026-12-07 | 2026-12-13 | JSM | ${TODAY_ISO} | scraper_klikindomaret |
| keju_cheddar | Keju Cheddar Kraft | 150g | 32500 | 21667 | 2026-12-07 | 2026-12-13 | Beli 2 Gratis 1 | ${TODAY_ISO} | scraper_klikindomaret |
| kecap_manis | Kecap Manis Sedaap | 725g | 18900 | 16500 | 2026-12-07 | 2026-12-13 | JSM | ${TODAY_ISO} | scraper_klikindomaret |
| beras_sphp | Beras SPHP (Chandra) | 5kg | 62500 | | | | | ${TODAY_ISO} | MANUAL - Need manual check |`;

      const summary =
        'Minggu ini yang promo: Minyak Goreng Sania 2L turun Rp 2.000 (Rp 39.100), Ayam Fillet turun Rp 2.500/kg (Rp 51.500/kg), Keju Kraft Beli 2 Gratis 1 (efektif Rp 21.667/pack), Kecap Sedaap turun Rp 400. Harga Chandra tetap (MANUAL). Estimasi total belanja minggu ini turun Rp 15.233!';

      setGeminiResult({ markdownTable, summary });
      setIsParsingGemini(false);
      showToast('Data katalog berhasil dibersihkan & siap paste ke Google Sheets!');
    }, 900);
  };

  // ============================================================================
  // RENDER: ONBOARDING (WARM EDITORIAL + SIGNATURE GREEN)
  // ============================================================================
  const renderOnboarding = () => {
    const pantrySavings = PANTRY_ITEMS.filter((p) => pantryChecked.includes(p.key)).reduce(
      (acc, p) => acc + p.estSavings,
      0
    );

    return (
      <div className="flex flex-col min-h-screen bg-[#FAF6F1] text-[#2C2623]">
        {/* Top Bar & Hairline Progress */}
        <div className="sticky top-0 z-20 bg-[#FAF6F1]/95 backdrop-blur-md px-5 pt-4 pb-3 border-b border-[#E6DDD3]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              {onboardingStep > 1 ? (
                <button
                  onClick={() => setOnboardingStep((s) => s - 1)}
                  className="p-1.5 -ml-1.5 rounded-full hover:bg-[#F4EBE1] transition text-[#2C2623]"
                  aria-label="Kembali"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              ) : (
                <div className="w-8 h-8 rounded-xl bg-[#1A7F4B] flex items-center justify-center text-white font-extrabold text-sm">
                  R
                </div>
              )}
              <span className="font-extrabold text-lg tracking-tight text-[#2C2623]">Racik</span>
            </div>

            {onboardingStep === 8 ? (
              <button
                onClick={() => setOnboardingStep(9)}
                className="text-xs font-bold uppercase tracking-widest text-[#1A7F4B] bg-emerald-50 px-3.5 py-1.5 rounded-full border border-emerald-200 hover:bg-emerald-100 transition"
              >
                Lewati
              </button>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E655F] bg-white px-3 py-1 rounded-full border border-[#E6DDD3]">
                {onboardingStep} / 10
              </span>
            )}
          </div>

          <div className="w-full h-1.5 bg-[#E6DDD3] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1A7F4B] rounded-full transition-all duration-300"
              style={{ width: `${(onboardingStep / 10) * 100}%` }}
            />
          </div>
        </div>

        {/* Step Body */}
        <div className="flex-1 px-5 py-6 overflow-y-auto pb-28">
          {/* STEP 1: PILIH TOKO */}
          {onboardingStep === 1 && (
            <div className="space-y-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#1A7F4B] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full mb-2.5">
                  <Store className="w-3.5 h-3.5" /> Bandar Lampung • Des 2026
                </div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Biasanya belanja di mana?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Pilih 1 toko utama agar Racik menghitung harga & promo paling akurat.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                {STORES.map((store) => {
                  const active = selectedStore === store.id;
                  return (
                    <button
                      key={store.id}
                      onClick={() => setSelectedStore(store.id)}
                      className={`relative text-left p-3.5 rounded-2xl border transition-all ${
                        active
                          ? 'border-[#1A7F4B] bg-[#F4EBE1] ring-1 ring-[#1A7F4B]'
                          : 'border-[#E6DDD3] bg-white hover:border-[#C5AE96]'
                      }`}
                    >
                      {active && (
                        <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#1A7F4B] text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </div>
                      )}
                      <div className="text-2xl mb-2">{store.emoji}</div>
                      <div className="font-bold text-sm text-[#2C2623] leading-snug">{store.name}</div>
                      <span
                        className={`inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${store.badgeColor}`}
                      >
                        {store.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: SIAPA YANG MAKAN? */}
          {onboardingStep === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Siapa saja yang makan?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Kami akan menyesuaikan takaran bahan dan estimasi biaya belanja.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 bg-[#F4EBE1] text-[#2C2623] font-bold text-xs uppercase tracking-wider px-4 py-2 rounded-full border border-[#C5AE96]">
                <Users className="w-4 h-4 text-[#1A7F4B]" />
                {adults + kids} Porsi per meal
              </div>

              <div className="space-y-3">
                <div className="bg-white p-4 rounded-2xl border border-[#E6DDD3] flex items-center justify-between">
                  <div>
                    <div className="font-bold text-base text-[#2C2623]">Dewasa</div>
                    <div className="font-editorial text-xs text-[#6E655F]">Usia 13 tahun ke atas</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setAdults((a) => Math.max(1, a - 1))}
                      className="w-9 h-9 rounded-full bg-[#F4EBE1] flex items-center justify-center text-[#2C2623] hover:bg-[#E6DDD3]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center font-extrabold text-lg tabular-nums">{adults}</span>
                    <button
                      onClick={() => setAdults((a) => Math.min(8, a + 1))}
                      className="w-9 h-9 rounded-full bg-[#2C2623] flex items-center justify-center text-white hover:bg-black"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-[#E6DDD3] flex items-center justify-between">
                  <div>
                    <div className="font-bold text-base text-[#2C2623]">Anak-anak</div>
                    <div className="font-editorial text-xs text-[#6E655F]">Porsi lebih kecil (0.5x dewasa)</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setKids((k) => Math.max(0, k - 1))}
                      className="w-9 h-9 rounded-full bg-[#F4EBE1] flex items-center justify-center text-[#2C2623] hover:bg-[#E6DDD3]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center font-extrabold text-lg tabular-nums">{kids}</span>
                    <button
                      onClick={() => setKids((k) => Math.min(6, k + 1))}
                      className="w-9 h-9 rounded-full bg-[#2C2623] flex items-center justify-center text-white hover:bg-black"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PILIH MAKANAN & HARI */}
          {onboardingStep === 3 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Jadwal makan apa saja?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Pilih waktu makan dan hari yang ingin direncanakan.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E847D]">Waktu Makan</div>
                {MEAL_SLOTS.map((slot) => {
                  const checked = selectedMeals.includes(slot);
                  return (
                    <button
                      key={slot}
                      onClick={() =>
                        setSelectedMeals((prev) =>
                          prev.includes(slot)
                            ? prev.length > 1 ? prev.filter((x) => x !== slot) : prev
                            : [...prev, slot]
                        )
                      }
                      className={`w-full p-4 rounded-2xl border flex items-center justify-between transition ${
                        checked
                          ? 'border-[#1A7F4B] bg-[#F4EBE1]'
                          : 'border-[#E6DDD3] bg-white'
                      }`}
                    >
                      <span className="font-bold text-[#2C2623]">{slot}</span>
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                          checked ? 'bg-[#1A7F4B] text-white' : 'border border-[#C5AE96]'
                        }`}
                      >
                        {checked && <Check className="w-4 h-4" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E847D]">Hari Memasak</div>
                <div className="flex flex-wrap gap-2">
                  {ALL_DAYS.map((day) => {
                    const active = selectedDays.includes(day);
                    return (
                      <button
                        key={day}
                        onClick={() =>
                          setSelectedDays((prev) =>
                            prev.includes(day)
                              ? prev.length > 1 ? prev.filter((d) => d !== day) : prev
                              : [...prev, day]
                          )
                        }
                        className={`px-4 py-2 rounded-full text-xs font-bold border transition ${
                          active
                            ? 'bg-[#2C2623] text-white border-[#2C2623]'
                            : 'bg-white text-[#6E655F] border-[#E6DDD3]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: PILIH ALAT DAPUR */}
          {onboardingStep === 4 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Alat dapur apa yang tersedia?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Pilih semua alat yang kamu punya di rumah.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {KITCHEN_TOOLS.map((tool) => {
                  const active = kitchenTools.includes(tool);
                  return (
                    <button
                      key={tool}
                      onClick={() =>
                        setKitchenTools((prev) =>
                          prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
                        )
                      }
                      className={`px-4 py-3 rounded-xl text-sm font-bold border flex items-center gap-2 transition ${
                        active
                          ? 'border-[#1A7F4B] bg-[#F4EBE1] text-[#1A7F4B]'
                          : 'border-[#E6DDD3] bg-white text-[#2C2623]'
                      }`}
                    >
                      {active && <Check className="w-4 h-4" />}
                      {tool}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: DIET */}
          {onboardingStep === 5 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Preferensi diet?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Semua resep Racik di Indonesia default 100% Halal.
                </p>
              </div>

              <div className="bg-[#F4EBE1] border border-[#C5AE96] p-4 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1A7F4B] text-white flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-[#2C2623] text-sm">Halal Only</div>
                    <div className="font-editorial text-xs text-[#6E655F]">Aktif otomatis untuk Indonesia</div>
                  </div>
                </div>
                <button
                  onClick={() => setHalalOnly((v) => !v)}
                  className={`w-12 h-7 rounded-full transition-colors p-1 ${
                    halalOnly ? 'bg-[#1A7F4B]' : 'bg-[#D6CBC0]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      halalOnly ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-2.5">
                {['Tanpa Pantangan', 'Rendah Karbo', 'Tinggi Protein'].map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setDiet(opt)}
                    className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition ${
                      diet === opt ? 'border-[#2C2623] bg-[#F4EBE1]' : 'border-[#E6DDD3] bg-white'
                    }`}
                  >
                    <span className="font-bold text-[#2C2623]">{opt}</span>
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        diet === opt ? 'border-[#1A7F4B]' : 'border-[#C5AE96]'
                      }`}
                    >
                      {diet === opt && <div className="w-2.5 h-2.5 rounded-full bg-[#1A7F4B]" />}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 6: VIBE & REGION */}
          {onboardingStep === 6 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Gaya masakan favoritmu?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Pilih vibe menu mingguan dan asal masakan yang paling cocok dengan seleramu.
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  { title: 'Masakan Rumahan', desc: 'Menu klasik nyaman, cocok di lidah Indonesia' },
                  { title: 'Cepat & Praktis (<15 mnt)', desc: 'Sat-set untuk hari kerja sibuk' },
                  { title: 'Hemat Maksimal', desc: 'Fokus bahan paling ekonomis & promo JSM' },
                  { title: 'Sehat & Ringan', desc: 'Tinggi protein, rendah minyak & segar' },
                ].map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setVibe(item.title)}
                    className={`w-full p-4 rounded-2xl border text-left transition ${
                      vibe === item.title
                        ? 'border-[#1A7F4B] bg-[#F4EBE1]'
                        : 'border-[#E6DDD3] bg-white'
                    }`}
                  >
                    <div className="font-bold text-[#2C2623]">{item.title}</div>
                    <div className="font-editorial text-xs text-[#6E655F] mt-0.5">{item.desc}</div>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-[#E6DDD3] space-y-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E847D]">
                  Asal / Region Masakan (Opsional)
                </div>

                <div className="flex flex-wrap gap-2">
                  {REGIONS.map((reg) => {
                    const active = preferredRegion === reg;
                    return (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => {
                          setPreferredRegion(reg);
                          if (reg === 'Semua Region') setStrictRegionOnly(false);
                        }}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold border transition ${
                          active
                            ? 'bg-[#2C2623] text-white border-[#2C2623]'
                            : 'bg-white text-[#6E655F] border-[#E6DDD3] hover:border-[#C5AE96]'
                        }`}
                      >
                        {reg}
                      </button>
                    );
                  })}
                </div>

                {preferredRegion !== 'Semua Region' && (
                  <div className="bg-[#F4EBE1] border border-[#C5AE96] p-4 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3 pr-2">
                      <div className="w-9 h-9 rounded-xl bg-[#1A7F4B] text-white flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-[#2C2623] text-sm">Hanya Region Ini</div>
                        <div className="font-editorial text-xs text-[#6E655F]">
                          Kunci semua menu hanya dari <strong>{preferredRegion}</strong>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStrictRegionOnly((v) => !v)}
                      className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 ${
                        strictRegionOnly ? 'bg-[#1A7F4B]' : 'bg-[#D6CBC0]'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          strictRegionOnly ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 7: ALERGI */}
          {onboardingStep === 7 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Apakah ada alergi makanan?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Kami akan memastikan bahan pemicu alergi tidak masuk ke rencanamu.
                </p>
              </div>

              <button
                onClick={() => {
                  setNoAllergies(true);
                  setAllergies([]);
                }}
                className={`w-full p-4 rounded-2xl border flex items-center justify-between transition ${
                  noAllergies ? 'border-[#1A7F4B] bg-[#F4EBE1]' : 'border-[#E6DDD3] bg-white'
                }`}
              >
                <span className="font-bold text-[#2C2623]">Tidak Ada Alergi</span>
                {noAllergies && <CheckCircle2 className="w-5 h-5 text-[#1A7F4B]" />}
              </button>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {ALLERGIES.map((al) => {
                  const active = allergies.includes(al);
                  return (
                    <button
                      key={al}
                      onClick={() => {
                        setNoAllergies(false);
                        setAllergies((prev) =>
                          prev.includes(al) ? prev.filter((x) => x !== al) : [...prev, al]
                        );
                      }}
                      className={`px-4 py-2.5 rounded-full text-sm font-bold border transition ${
                        active
                          ? 'border-[#B84A39] bg-[#FDF2F0] text-[#B84A39]'
                          : 'border-[#E6DDD3] bg-white text-[#2C2623]'
                      }`}
                    >
                      {al}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 8: BAHAN YANG DIHINDARI */}
          {onboardingStep === 8 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Bahan yang ingin dihindari?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Opsional — kamu bisa langsung tekan <strong>Lewati</strong> jika tidak ada.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {AVOID_FOODS.map((food) => {
                  const active = avoidFoods.includes(food);
                  return (
                    <button
                      key={food}
                      onClick={() =>
                        setAvoidFoods((prev) =>
                          prev.includes(food) ? prev.filter((x) => x !== food) : [...prev, food]
                        )
                      }
                      className={`p-3.5 rounded-xl border text-sm font-bold flex items-center justify-between transition ${
                        active
                          ? 'border-[#B84A39] bg-[#FDF2F0] text-[#B84A39]'
                          : 'border-[#E6DDD3] bg-white text-[#2C2623]'
                      }`}
                    >
                      <span>{food}</span>
                      {active && <Ban className="w-4 h-4 text-[#B84A39]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 9: BAHAN YANG SUDAH ADA */}
          {onboardingStep === 9 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Bahan yang sudah ada di rumah?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Centang stok dapurmu agar tidak ikut terhitung di total belanja.
                </p>
              </div>

              <div className="bg-[#F4EBE1] border border-[#C5AE96] rounded-2xl p-3.5 flex items-start gap-3">
                <PackageCheck className="w-5 h-5 text-[#1A7F4B] shrink-0 mt-0.5" />
                <div className="text-xs text-[#2C2623] leading-relaxed">
                  <div className="font-bold">Bahan yang dicentang otomatis dikecualikan dari total belanja!</div>
                  <div className="mt-0.5 font-extrabold text-[#1A7F4B]">
                    - {formatRp(pantrySavings)} dihemat dari stok rumah
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {PANTRY_ITEMS.map((item) => {
                  const checked = pantryChecked.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      onClick={() =>
                        setPantryChecked((prev) =>
                          prev.includes(item.key)
                            ? prev.filter((x) => x !== item.key)
                            : [...prev, item.key]
                        )
                      }
                      className={`w-full p-3.5 rounded-xl border flex items-center justify-between transition ${
                        checked ? 'border-[#1A7F4B] bg-[#F4EBE1]/70' : 'border-[#E6DDD3] bg-white'
                      }`}
                    >
                      <div className="text-left">
                        <div className="font-bold text-sm text-[#2C2623]">{item.label}</div>
                        <div className="font-editorial text-[11px] text-[#6E655F]">Hemat ~{formatRp(item.estSavings)}</div>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                          checked ? 'bg-[#1A7F4B] text-white' : 'border border-[#C5AE96]'
                        }`}
                      >
                        {checked && <Check className="w-4 h-4" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 10: BUDGET MINGGUAN */}
          {onboardingStep === 10 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2C2623] leading-tight">
                  Berapa budget belanja mingguanmu?
                </h1>
                <p className="font-editorial text-sm text-[#6E655F] mt-1">
                  Geser slider sesuai targetmu. Jika melebihi budget, Racik otomatis menukar resep termahal.
                </p>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-[#E6DDD3] text-center space-y-5">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E847D]">
                  Target Budget Mingguan ({selectedDays.length} Hari)
                </div>
                <div className="text-4xl font-black text-[#1A7F4B] tracking-tight tabular-nums">
                  {formatRp(weeklyBudget)}
                </div>

                <div className="px-2 pt-2">
                  <input
                    type="range"
                    min={150000}
                    max={1500000}
                    step={10000}
                    value={weeklyBudget}
                    onChange={(e) => setWeeklyBudget(Number(e.target.value))}
                    className="w-full accent-[#1A7F4B] h-2 bg-[#F4EBE1] rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-semibold text-[#8E847D] mt-2">
                    <span>Rp 150.000</span>
                    <span>Rp 600.000</span>
                    <span>Rp 1.500.000</span>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {[300000, 450000, 600000, 800000].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setWeeklyBudget(preset)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                        weeklyBudget === preset
                          ? 'bg-[#2C2623] text-white border-[#2C2623]'
                          : 'bg-[#FAF6F1] text-[#6E655F] border-[#E6DDD3]'
                      }`}
                    >
                      {formatRp(preset)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom CTA */}
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-[#FAF6F1]/95 backdrop-blur-md p-4 border-t border-[#E6DDD3] flex gap-3 z-20">
          {onboardingStep === 8 && (
            <button
              onClick={() => setOnboardingStep(9)}
              className="flex-1 py-3.5 rounded-xl font-bold text-xs uppercase tracking-widest text-[#2C2623] bg-white border border-[#E6DDD3] hover:bg-[#F4EBE1] transition"
            >
              Lewati
            </button>
          )}
          <button
            onClick={() => {
              if (onboardingStep < 10) {
                setOnboardingStep((s) => s + 1);
              } else {
                startLoadingFlow();
              }
            }}
            className={`flex-[2] py-3.5 rounded-xl font-extrabold text-xs uppercase tracking-[0.14em] text-white flex items-center justify-center gap-2 transition active:scale-[0.99] ${
              onboardingStep === 10
                ? 'bg-[#1A7F4B] hover:bg-[#15683d]'
                : 'bg-[#2C2623] hover:bg-black'
            }`}
          >
            {onboardingStep === 10 ? (
              <>
                <Sparkles className="w-4 h-4 text-[#C5AE96]" />
                Buat Rencana Makanku
              </>
            ) : (
              <>
                Lanjut
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: CYCLING LOADING SCREEN (WARM ESPRESSO EDITORIAL)
  // ============================================================================
  const renderLoading = () => (
    <div className="min-h-screen bg-[#2C2623] text-[#FAF6F1] flex flex-col items-center justify-center px-8 text-center">
      <div className="w-20 h-20 rounded-2xl bg-[#1A7F4B] flex items-center justify-center mb-8 animate-bounce border border-white/10">
        <Sparkles className="w-10 h-10 text-[#F4EBE1]" />
      </div>

      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C5AE96] mb-2">
        RACIK AI • {currentStoreMeta.name.toUpperCase()}
      </div>

      <h2 className="text-2xl font-extrabold min-h-[64px] flex items-center justify-center transition-all duration-300">
        {LOADING_MESSAGES[loadingIdx]}
      </h2>

      <div className="w-full max-w-[260px] h-1.5 bg-white/15 rounded-full overflow-hidden mt-6">
        <div
          className="h-full bg-[#C5AE96] rounded-full transition-all duration-500"
          style={{ width: `${((loadingIdx + 1) / LOADING_MESSAGES.length) * 100}%` }}
        />
      </div>

      <p className="font-editorial italic text-xs text-[#C5AE96]/80 mt-6">
        Menyesuaikan harga Bandar Lampung & promo aktif Des 2026...
      </p>
    </div>
  );

  // ============================================================================
  // RENDER: TAB RENCANA (WEEKLY PLAN RESULT)
  // ============================================================================
  const renderRencanaTab = () => {
    const { netTotal, savedFromBudget, progressPct } = shoppingCalculation;
    const isUnderBudget = savedFromBudget >= 0;

    return (
      <div className="px-4 pt-4 pb-28 space-y-5">
        {/* Top Budget Summary Card */}
        <div className="bg-white rounded-2xl p-5 border border-[#E6DDD3] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base">{currentStoreMeta.emoji}</span>
              <span className="text-[11px] font-bold text-[#2C2623] bg-[#F4EBE1] px-2.5 py-1 rounded-full">
                {currentStoreMeta.name} • {adults + kids} Porsi
              </span>
            </div>
            <button
              onClick={() => {
                setPhase('onboarding');
                setOnboardingStep(10);
              }}
              className="text-[11px] font-bold text-[#1A7F4B] flex items-center gap-1 hover:underline"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Ubah Budget
            </button>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E847D] mb-1">
              Estimasi Belanja Mingguan
            </div>
            <div className="text-lg font-extrabold text-[#2C2623] leading-snug tabular-nums">
              Total <span className="text-[#1A7F4B]">{formatRp(netTotal)}</span> dari{' '}
              {formatRp(weeklyBudget)}{' '}
              <span className={isUnderBudget ? 'text-[#1A7F4B]' : 'text-[#B84A39]'}>
                {isUnderBudget
                  ? `— Hemat ${formatRp(savedFromBudget)}`
                  : `— Lebih ${formatRp(Math.abs(savedFromBudget))}`}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-2 bg-[#F4EBE1] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  isUnderBudget ? 'bg-[#1A7F4B]' : 'bg-[#B84A39]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-semibold text-[#6E655F]">
              <span>{progressPct}% dari budget terpakai</span>
              <span className="text-[#1A7F4B]">Stok rumah: -{formatRp(shoppingCalculation.excludedTotal)}</span>
            </div>
          </div>
        </div>

        {/* Region Status Banner */}
        {preferredRegion !== 'Semua Region' && (
          <div
            className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs border ${
              regionFallbackUsed
                ? 'bg-[#FDF2F0] border-[#E8C5BE] text-[#B84A39]'
                : 'bg-[#F4EBE1] border-[#C5AE96] text-[#2C2623]'
            }`}
          >
            <div className="flex items-center gap-2 font-bold min-w-0">
              <MapPin className="w-4 h-4 shrink-0 text-[#1A7F4B]" />
              <span className="truncate">
                {regionFallbackUsed
                  ? `Menu ${preferredRegion} bentrok filter, menampilkan alternatif terdekat`
                  : strictRegionOnly
                  ? `Mode Ketat: Hanya Masakan ${preferredRegion}`
                  : `Prioritas Masakan: ${preferredRegion}`}
              </span>
            </div>
            <button
              onClick={() => {
                setPhase('onboarding');
                setOnboardingStep(6);
              }}
              className="text-[11px] font-extrabold text-[#1A7F4B] shrink-0 hover:underline"
            >
              Ubah
            </button>
          </div>
        )}

        {/* Auto-Swap Banner */}
        {autoSwapLogs.length > 0 && (
          <div className="bg-[#F4EBE1] border border-[#C5AE96] rounded-xl p-3.5 flex items-start gap-3">
            <Zap className="w-4 h-4 text-[#1A7F4B] shrink-0 mt-0.5" />
            <div className="text-xs text-[#2C2623] space-y-1">
              <div className="font-bold">Auto-Swap Hemat Budget Aktif</div>
              <p className="font-editorial text-[#6E655F] leading-relaxed">
                Racik otomatis menukar {autoSwapLogs.length} menu termahal (seperti{' '}
                <strong>{autoSwapLogs[0]?.from || 'menu termahal'}</strong> →{' '}
                <strong>{autoSwapLogs[0]?.to || 'menu lebih hemat'}</strong>) agar tetap sesuai budget.
              </p>
            </div>
          </div>
        )}

        {/* Horizontal Day Selector (Minimalist Editorial Tabs) */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar border-b border-[#E6DDD3]">
          {selectedDays.map((day) => {
            const active = activeDay === day;
            return (
              <button
                key={day}
                onClick={() => setActiveDay(day)}
                className={`px-3.5 py-2.5 text-xs font-bold shrink-0 border-b-2 transition ${
                  active
                    ? 'border-[#1A7F4B] text-[#2C2623]'
                    : 'border-transparent text-[#8E847D] hover:text-[#2C2623]'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>

        {/* Meals for Active Day */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm uppercase tracking-[0.12em] text-[#2C2623]">
              Menu Hari {activeDay}
            </h3>
            <span className="font-editorial text-xs text-[#6E655F]">{selectedMeals.length} waktu makan</span>
          </div>

          {selectedMeals.map((slot) => {
            const recipeId = weeklyPlan[activeDay]?.[slot];
            const recipe = ALL_RECIPES.find((r) => r.id === recipeId) || ALL_RECIPES[0];

            return (
              <button
                key={slot}
                onClick={() => {
                  setSelectedRecipeModal({ recipe, day: activeDay, mealType: slot });
                  setShowSwapPicker(false);
                }}
                className="w-full bg-white rounded-2xl overflow-hidden border border-[#E6DDD3] flex items-center text-left hover:border-[#C5AE96] transition active:scale-[0.99]"
              >
                <div className="w-28 h-28 shrink-0 relative">
                  <FoodImage
                    src={recipe.image}
                    alt={recipe.name}
                    className="w-full h-full"
                  />
                  {recipe.isHero && (
                    <span className="absolute top-2 left-2 bg-[#2C2623] text-[#FAF6F1] text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5">
                      FAVORIT
                    </span>
                  )}
                </div>

                <div className="p-3.5 flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A7F4B] bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">
                        {slot}
                      </span>
                      {recipe.region && (
                        <span className="text-[10px] font-semibold text-[#6E655F] bg-[#F4EBE1] px-2 py-0.5 rounded-full truncate">
                          {recipe.region}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-extrabold text-[#2C2623] shrink-0 tabular-nums">
                      {formatRp(Math.round((recipe.cost || 25000) * portionFactor))}
                    </span>
                  </div>
                  <div className="font-extrabold text-sm text-[#2C2623] truncate">{recipe.name}</div>
                  <div className="font-editorial flex items-center gap-3 text-[11px] text-[#6E655F] mt-1.5">
                    <span className="flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-[#C5AE96]" /> {recipe.kcal || 350} kkal
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#C5AE96]" /> {(recipe.prepTime || 10) + (recipe.cookTime || 15)} mnt
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: TAB BELANJA (CLEAN EDITORIAL CHECKLIST)
  // ============================================================================
  const renderBelanjaTab = () => {
    const { activeItems, excludedItems, netTotal, excludedTotal, promoSavingsTotal } = shoppingCalculation;

    return (
      <div className="px-4 pt-4 pb-28 space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {['indomaret', 'alfamart', 'chandra', 'super_indo'].map((sid) => {
            const st = STORES.find((s) => s.id === sid);
            const active = effectivePriceStore === sid;
            return (
              <button
                key={sid}
                onClick={() => setSelectedStore(sid)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-[#2C2623] text-white border-[#2C2623]'
                    : 'bg-white text-[#6E655F] border-[#E6DDD3]'
                }`}
              >
                <span>{st.emoji}</span>
                <span>{st.name}</span>
              </button>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl p-3.5 border border-[#E6DDD3] space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1A7F4B]">
              <ShieldCheck className="w-4 h-4" />
              <span>Terakhir dicek: {currentStoreMeta.lastChecked}</span>
            </div>
            <span className="text-[10px] font-bold bg-[#F4EBE1] text-[#2C2623] px-2 py-0.5 rounded-full">
              {currentStoreMeta.syncType === 'manual' ? 'Manual Mingguan' : 'Katalog Online'}
            </span>
          </div>
          <div className="font-editorial text-[11px] text-[#6E655F]">
            Sumber: <strong>{currentStoreMeta.trustSource}</strong> • Harga bisa beda Rp 1.000-2.000 di toko
          </div>
          {promoSavingsTotal > 0 && (
            <div className="bg-[#FDF2F0] text-[#B84A39] text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 border border-[#E8C5BE]">
              <Tag className="w-3.5 h-3.5" />
              Hemat {formatRp(promoSavingsTotal)} dari promo aktif minggu ini!
            </div>
          )}
        </div>

        {/* Summary Banner (Espresso + Signature Green highlight) */}
        <div className="bg-[#2C2623] text-[#FAF6F1] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#C5AE96]">
              Total Bayar di {currentStoreMeta.name}
            </div>
            <div className="text-2xl font-black tabular-nums mt-0.5">{formatRp(netTotal)}</div>
          </div>
          <div className="text-right text-xs text-[#C5AE96]">
            <div>{activeItems.length} barang</div>
            <div className="font-bold text-emerald-400">Stok rumah: -{formatRp(excludedTotal)}</div>
          </div>
        </div>

        <div className="space-y-2.5">
          {activeItems.map((item) => {
            const isChecked = !!checkedShoppingIds[item.id];
            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl p-3.5 border transition ${
                  isChecked ? 'border-[#E6DDD3] bg-[#F4EBE1]/50 opacity-70' : 'border-[#E6DDD3]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() =>
                      setCheckedShoppingIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className={`mt-0.5 w-6 h-6 rounded-lg shrink-0 flex items-center justify-center border transition ${
                      isChecked
                        ? 'bg-[#1A7F4B] border-[#1A7F4B] text-white'
                        : 'border-[#C5AE96] bg-white'
                    }`}
                  >
                    {isChecked && <Check className="w-4 h-4" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className={`font-bold text-sm text-[#2C2623] ${isChecked ? 'line-through' : ''}`}>
                          {item.product_name}
                        </div>
                        <div className="font-editorial text-xs text-[#6E655F]">{item.unit}</div>
                        {item.usedInRecipes?.length > 0 && (
                          <div className="text-[10px] text-[#1A7F4B] font-medium mt-0.5 line-clamp-1">
                            Untuk {item.usedInRecipes.length} menu: {item.usedInRecipes.slice(0, 2).join(', ')}
                            {item.usedInRecipes.length > 2 ? ` +${item.usedInRecipes.length - 2} lainnya` : ''}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        {item.promoActive ? (
                          <>
                            <div className="text-[11px] text-[#8E847D] line-through">
                              {formatRp(item.scaledNormalPrice)}
                            </div>
                            <div className="font-extrabold text-sm text-[#B84A39]">
                              {formatRp(item.effectivePrice)}
                            </div>
                          </>
                        ) : (
                          <div className="font-extrabold text-sm text-[#2C2623]">
                            {formatRp(item.effectivePrice)}
                          </div>
                        )}
                      </div>
                    </div>

                    {item.promoActive && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="bg-[#B84A39] text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                          PROMO {item.promo_type} • s/d {formatDateShort(item.promo_end)}
                        </span>
                        <span className="bg-[#F4EBE1] text-[#2C2623] text-[10px] font-bold px-2 py-0.5 rounded-full">
                          Hemat {formatRp(item.promoSavings)}
                        </span>
                      </div>
                    )}

                    {item.promoExpired && (
                      <div className="mt-1.5 text-[10px] text-[#6E655F] bg-[#FAF6F1] inline-block px-2 py-0.5 rounded-full border border-[#E6DDD3]">
                        Promo berakhir {formatDateShort(item.promo_end)} • Kembali ke harga normal
                      </div>
                    )}

                    <div className="mt-2.5 pt-2 border-t border-[#F4EBE1] flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#6E655F] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-[#1A7F4B]" />
                        {item.source === 'user_report_verified'
                          ? 'Terverifikasi warga Bandar Lampung'
                          : `Dikonfirmasi ${item.confirmedCount} pengguna`}
                      </span>
                      <button
                        onClick={() => {
                          setReportModalItem(item);
                          setReportNewPrice(String(item.normal_price));
                          setReportPhotoPreview(null);
                        }}
                        className="text-[10px] font-bold text-[#1A7F4B] hover:underline shrink-0"
                      >
                        Harga Beda? Laporkan
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl border border-[#E6DDD3] overflow-hidden">
          <button
            onClick={() => setShowPantryExcluded((v) => !v)}
            className="w-full p-3.5 flex items-center justify-between bg-[#F4EBE1]/70 text-left"
          >
            <div>
              <div className="font-bold text-xs text-[#2C2623]">
                Sudah Ada di Rumah (Dikecualikan)
              </div>
              <div className="text-[11px] text-[#1A7F4B] font-extrabold">
                {excludedItems.length} bahan • Hemat {formatRp(excludedTotal)}
              </div>
            </div>
            {showPantryExcluded ? (
              <ChevronUp className="w-4 h-4 text-[#2C2623]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#2C2623]" />
            )}
          </button>

          {showPantryExcluded && (
            <div className="p-3 space-y-2 border-t border-[#E6DDD3]">
              {excludedItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs text-[#6E655F]">
                  <span className="line-through font-editorial">
                    {item.product_name} ({item.unit})
                  </span>
                  <span className="font-bold text-[#1A7F4B]">-{formatRp(item.effectivePrice)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: TAB RESEP (EDITORIAL CATALOG)
  // ============================================================================
  const renderResepTab = () => {
    const filtered = ALL_RECIPES.filter((r) => {
      const matchSearch = r.name.toLowerCase().includes(recipeSearch.toLowerCase());
      const matchMeal = recipeFilter === 'Semua' || r.mealTypes?.includes(recipeFilter);
      const matchRegion =
        recipeRegionFilter === 'Semua Region' ||
        (r.region || 'Nusantara Umum') === recipeRegionFilter;
      const matchHalal = !halalOnly || r.isHalal !== false;
      return matchSearch && matchMeal && matchRegion && matchHalal;
    });

    return (
      <div className="px-4 pt-4 pb-28 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8E847D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={recipeSearch}
            onChange={(e) => setRecipeSearch(e.target.value)}
            placeholder={`Cari dari ${ALL_RECIPES.length} resep Racik...`}
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:outline-none focus:border-[#2C2623]"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {['Semua', 'Sarapan', 'Makan Siang', 'Makan Malam'].map((cat) => (
            <button
              key={cat}
              onClick={() => setRecipeFilter(cat)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold shrink-0 transition ${
                recipeFilter === cat
                  ? 'bg-[#2C2623] text-white'
                  : 'bg-white text-[#6E655F] border border-[#E6DDD3]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {REGIONS.map((reg) => (
            <button
              key={reg}
              onClick={() => setRecipeRegionFilter(reg)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 border transition ${
                recipeRegionFilter === reg
                  ? 'bg-[#C5AE96] text-[#2C2623] border-[#C5AE96]'
                  : 'bg-white text-[#6E655F] border-[#E6DDD3]'
              }`}
            >
              {reg}
            </button>
          ))}
        </div>

        <div className="text-[11px] font-semibold text-[#8E847D]">
          Menampilkan {Math.min(filtered.length, 30)} dari {filtered.length} resep cocok
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center border border-[#E6DDD3] font-editorial text-xs text-[#6E655F]">
            Belum ada resep untuk kombinasi filter ini. Coba ganti kata kunci atau pilih{' '}
            <strong>Semua Region</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filtered.slice(0, 30).map((recipe) => (
              <button
                key={recipe.id}
                onClick={() => {
                  setSelectedRecipeModal({
                    recipe,
                    day: activeDay,
                    mealType: recipe.mealTypes?.[0] || 'Makan Siang',
                  });
                  setShowSwapPicker(false);
                }}
                className="bg-white rounded-2xl overflow-hidden border border-[#E6DDD3] text-left hover:border-[#C5AE96] transition"
              >
                <div className="h-40 w-full relative">
                  <FoodImage
                    src={recipe.image}
                    alt={recipe.name}
                    className="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {recipe.region && (
                      <span className="bg-[#C5AE96] text-[#2C2623] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5">
                        {recipe.region}
                      </span>
                    )}
                    {(recipe.mealTypes || []).slice(0, 1).map((mt) => (
                      <span
                        key={mt}
                        className="bg-[#2C2623]/80 backdrop-blur-sm text-white text-[10px] font-bold px-2.5 py-0.5"
                      >
                        {mt}
                      </span>
                    ))}
                  </div>
                  <div className="absolute bottom-3 right-3 bg-white/95 text-[#1A7F4B] font-extrabold text-xs px-3 py-1 rounded-full tabular-nums">
                    {formatRp(recipe.cost || 25000)} / 2 porsi
                  </div>
                </div>
                <div className="p-4">
                  <div className="font-extrabold text-base text-[#2C2623]">{recipe.name}</div>
                  {recipe.localizationNote && (
                    <div className="font-editorial text-xs text-[#6E655F] mt-1">{recipe.localizationNote}</div>
                  )}
                  <div className="flex items-center gap-4 mt-3 pt-2.5 border-t border-[#F4EBE1] text-xs font-semibold text-[#6E655F]">
                    <span className="flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-[#C5AE96]" /> {recipe.kcal || 350} kkal
                    </span>
                    <span>Protein {recipe.protein || 20}g</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#C5AE96]" />{' '}
                      {(recipe.prepTime || 10) + (recipe.cookTime || 15)} mnt
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  // ============================================================================
  // RENDER: TAB BERANDA (WARM EDITORIAL HOME)
  // ============================================================================
  const renderBerandaTab = () => {
    const activePromos = storePrices.filter(
      (p) => p.store === effectivePriceStore && isPromoActive(p)
    );
    return (
      <div className="px-4 pt-4 pb-28 space-y-5">
        {/* Editorial Greeting Card */}
        <div className="bg-[#2C2623] rounded-2xl p-5 text-[#FAF6F1] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C5AE96]">
              Bandar Lampung • Des 2026
            </span>
            <button
              onClick={() => setShowAdmin(true)}
              className="text-[10px] font-extrabold uppercase tracking-wider bg-[#C5AE96] text-[#2C2623] px-2.5 py-1 rounded-lg flex items-center gap-1"
            >
              <Database className="w-3 h-3" /> Admin
            </button>
          </div>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Halo, Selamat Memasak!</h2>
            <p className="font-editorial text-xs text-[#E6DDD3] mt-1 leading-relaxed">
              Minggu ini kamu hemat{' '}
              <strong className="text-emerald-400 font-sans">
                {formatRp(Math.max(0, shoppingCalculation.savedFromBudget))}
              </strong>{' '}
              dari budget {formatRp(weeklyBudget)}.
            </p>
          </div>
          <div className="pt-1 flex gap-2">
            <button
              onClick={() => setActiveTab('rencana')}
              className="flex-1 bg-[#1A7F4B] hover:bg-[#15683d] text-white font-extrabold text-[11px] uppercase tracking-wider py-2.5 rounded-xl transition"
            >
              Lihat Rencana
            </button>
            <button
              onClick={() => setActiveTab('belanja')}
              className="flex-1 bg-white/10 hover:bg-white/15 text-[#FAF6F1] font-bold text-[11px] uppercase tracking-wider py-2.5 rounded-xl border border-white/15 transition"
            >
              Daftar Belanja
            </button>
          </div>
        </div>

        {/* Active Promos */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#2C2623]">
              Promo Aktif • {currentStoreMeta.name}
            </h3>
            <button
              onClick={() => setActiveTab('belanja')}
              className="text-xs font-bold text-[#1A7F4B]"
            >
              Lihat Semua
            </button>
          </div>

          {activePromos.length === 0 ? (
            <div className="bg-white rounded-2xl p-4 font-editorial text-xs text-[#6E655F] border border-[#E6DDD3]">
              Tidak ada promo katalog aktif di toko ini. Cek harga reguler terbaik di Daftar Belanja.
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {activePromos.map((p) => (
                <div
                  key={p.id}
                  className="min-w-[195px] bg-white rounded-2xl p-3.5 border border-[#E6DDD3] shrink-0"
                >
                  <span className="bg-[#B84A39] text-white text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full">
                    PROMO {p.promo_type}
                  </span>
                  <div className="font-bold text-sm text-[#2C2623] mt-2">{p.product_name}</div>
                  <div className="text-[11px] text-[#8E847D] line-through mt-1 tabular-nums">
                    {formatRp(p.normal_price)}
                  </div>
                  <div className="font-black text-base text-[#B84A39] tabular-nums">{formatRp(p.promo_price)}</div>
                  <div className="font-editorial text-[10px] text-[#6E655F] mt-1">
                    Berakhir {formatDateShort(p.promo_end)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hero Recipe (Editorial Dark Highlight Title) */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#2C2623]">
            Resep Andalan Minggu Ini
          </h3>
          {(() => {
            const hero = ALL_RECIPES.find((r) => r.isHero) || ALL_RECIPES[0];
            return (
              <button
                onClick={() => setSelectedRecipeModal({ recipe: hero, day: 'Senin', mealType: 'Makan Malam' })}
                className="w-full bg-white rounded-2xl overflow-hidden border border-[#E6DDD3] text-left group"
              >
                <div className="h-44 w-full relative bg-[#2C2623]">
                  <FoodImage
                    src={hero.image}
                    alt={hero.name}
                    className="w-full h-full opacity-90 group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <span className="absolute top-3 left-3 bg-[#C5AE96] text-[#2C2623] text-[9px] font-extrabold uppercase tracking-[0.15em] px-2.5 py-1">
                    HERO RECIPE
                  </span>
                  <div className="absolute bottom-3 left-3 right-3">
                    <div className="text-lg font-extrabold text-white leading-snug">
                      <span className="bg-[#2C2623]/85 px-2 py-0.5 box-decoration-clone">
                        {hero.name}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="p-4 flex items-center justify-between bg-[#F4EBE1]/60">
                  <div className="font-editorial text-xs text-[#6E655F]">
                    {hero.kcal} kkal • {hero.protein}g Protein
                  </div>
                  <div className="text-xs font-extrabold text-[#1A7F4B] tabular-nums">
                    {formatRp(hero.cost)}
                  </div>
                </div>
              </button>
            );
          })()}
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: TAB PROFIL
  // ============================================================================
  const renderProfilTab = () => (
    <div className="px-4 pt-4 pb-28 space-y-4">
      <div className="bg-white rounded-2xl p-5 border border-[#E6DDD3] flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-[#1A7F4B] text-white flex items-center justify-center font-black text-xl">
          R
        </div>
        <div>
          <div className="font-extrabold text-base text-[#2C2623]">Keluarga Racik</div>
          <div className="font-editorial text-xs text-[#6E655F]">Bandar Lampung • {adults} Dewasa, {kids} Anak</div>
          <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-[#1A7F4B] border border-emerald-200 px-2 py-0.5 rounded-full">
            <ShieldCheck className="w-3 h-3" /> {halalOnly ? 'Halal Only' : diet}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-[#E6DDD3] space-y-3 text-xs">
        <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#8E847D]">
          Preferensi Saat Ini
        </div>
        <div className="flex justify-between py-1 border-b border-[#F4EBE1]">
          <span className="font-editorial text-[#6E655F]">Toko Utama</span>
          <span className="font-bold text-[#2C2623]">{currentStoreMeta.name}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-[#F4EBE1]">
          <span className="font-editorial text-[#6E655F]">Budget Mingguan</span>
          <span className="font-bold text-[#1A7F4B] tabular-nums">{formatRp(weeklyBudget)}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-[#F4EBE1]">
          <span className="font-editorial text-[#6E655F]">Vibe Masakan</span>
          <span className="font-bold text-[#2C2623]">{vibe}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-[#F4EBE1]">
          <span className="font-editorial text-[#6E655F]">Region Masakan</span>
          <span className="font-bold text-[#2C2623]">
            {preferredRegion}{strictRegionOnly && preferredRegion !== 'Semua Region' ? ' (Khusus)' : ''}
          </span>
        </div>
        <div className="flex justify-between py-1">
          <span className="font-editorial text-[#6E655F]">Stok di Rumah</span>
          <span className="font-bold text-[#2C2623]">{pantryChecked.length} bahan</span>
        </div>
        <button
          onClick={() => {
            setPhase('onboarding');
            setOnboardingStep(1);
          }}
          className="w-full mt-2 py-2.5 rounded-xl bg-[#F4EBE1] text-[#2C2623] font-bold hover:bg-[#E6DDD3] transition"
        >
          Ulangi Onboarding (Langkah 1-10)
        </button>
      </div>

      <div className="bg-[#2C2623] text-[#FAF6F1] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-[#C5AE96]" />
          <span className="font-extrabold text-sm">Admin Master Harga (Owner)</span>
        </div>
        <p className="font-editorial text-xs text-[#D6CBC0] leading-relaxed">
          Kelola tabel harga (Indomaret, Alfamart, Chandra, Super Indo), jalankan simulasi Weekly Scraper, dan bersihkan katalog promo dengan Gemini AI.
        </p>
        <button
          onClick={() => setShowAdmin(true)}
          className="w-full py-3 rounded-xl bg-[#C5AE96] hover:bg-[#b59c82] text-[#2C2623] font-extrabold text-xs uppercase tracking-widest transition"
        >
          Buka Admin Master Harga
        </button>
      </div>
    </div>
  );

  // ============================================================================
  // RENDER: OWNER ADMIN MASTER HARGA (WITH SUPABASE AUTH GATE)
  // ============================================================================
  const renderAdminScreen = () => {
    if (isSupabaseReady && !adminSession) {
      return (
        <div className="fixed inset-0 z-50 bg-[#FAF6F1] flex flex-col max-w-[430px] mx-auto shadow-2xl">
          <div className="bg-[#2C2623] text-white px-4 py-4 flex items-center justify-between">
            <div className="font-extrabold text-base flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#C5AE96]" />
              Login Admin Racik
            </div>
            <button
              onClick={() => setShowAdmin(false)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 p-5 flex flex-col justify-center">
            <form
              onSubmit={handleAdminLogin}
              className="bg-white rounded-2xl p-5 border border-[#E6DDD3] space-y-4"
            >
              <div>
                <div className="font-extrabold text-sm text-[#2C2623]">Masuk sebagai Owner</div>
                <p className="font-editorial text-xs text-[#6E655F] mt-0.5">
                  Diperlukan sesi admin Supabase untuk mengubah & menyinkronkan Master Harga.
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-[#2C2623]">Email Admin</label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@racik.id"
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] text-sm focus:outline-none focus:border-[#2C2623]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#2C2623]">Password</label>
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] text-sm focus:outline-none focus:border-[#2C2623]"
                />
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 rounded-xl bg-[#1A7F4B] hover:bg-[#15683d] disabled:opacity-60 text-white font-extrabold text-xs uppercase tracking-widest transition"
              >
                {isLoggingIn ? 'Memeriksa...' : 'Masuk ke Admin Master Harga'}
              </button>
            </form>
          </div>
        </div>
      );
    }

    const tabItems = storePrices.filter((p) => p.store === adminTab);

    return (
      <div className="fixed inset-0 z-50 bg-[#FAF6F1] flex flex-col max-w-[430px] mx-auto shadow-2xl">
        <div className="bg-[#2C2623] text-white px-4 py-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-extrabold text-base flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#C5AE96] shrink-0" />
              <span className="truncate">Admin Master Harga</span>
            </div>
            <div className="text-[10px] text-[#C5AE96] mt-0.5 truncate">
              Last Sync: {lastSyncText} • Google Sheets → Supabase
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isSupabaseReady && adminSession && (
              <button
                type="button"
                onClick={handleAdminLogout}
                className="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 text-[10px] font-bold transition"
              >
                Logout
              </button>
            )}
            <button
              onClick={() => setShowAdmin(false)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5 pb-20">
          <div className="flex gap-2">
            <button
              onClick={runWeeklyScraperSimulation}
              className="flex-1 bg-[#1A7F4B] text-white py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#15683d]"
            >
              <RefreshCw className="w-4 h-4" />
              Simulasi Scraper (Senin 06:00)
            </button>
            <button
              onClick={() => setShowScrapeLogs((v) => !v)}
              className="bg-white border border-[#E6DDD3] text-[#2C2623] py-3 px-3 rounded-xl font-bold text-xs flex items-center gap-1"
            >
              <ClipboardList className="w-4 h-4" /> Logs ({scrapeLogs.length})
            </button>
          </div>

          {showScrapeLogs && (
            <div className="bg-[#2C2623] text-[#FAF6F1] rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="font-bold text-[#C5AE96]">Supabase: price_scrape_logs</div>
              {scrapeLogs.map((log) => (
                <div key={log.id} className="border-t border-white/15 pt-2">
                  <div className="flex justify-between font-bold">
                    <span>{log.date}</span>
                    <span className="text-emerald-400">{log.status}</span>
                  </div>
                  <div className="text-[11px] text-[#E6DDD3]">{log.tool}</div>
                  <div className="text-[11px] text-[#C5AE96] mt-0.5">{log.note}</div>
                </div>
              ))}
            </div>
          )}

          <div>
            <div className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar">
              {[
                { id: 'indomaret', label: 'Indomaret' },
                { id: 'alfamart', label: 'Alfamart' },
                { id: 'chandra', label: 'Chandra' },
                { id: 'super_indo', label: 'Super_Indo' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setAdminTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 ${
                    adminTab === t.id
                      ? 'bg-[#2C2623] text-white'
                      : 'bg-white text-[#6E655F] border border-[#E6DDD3]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {adminTab === 'chandra' && (
              <div className="mb-2 text-[11px] bg-[#F4EBE1] text-[#2C2623] border border-[#C5AE96] px-3 py-2 rounded-xl">
                <strong>Chandra Superstore:</strong> Tidak ada katalog online. Diperbarui secara manual setiap Senin.
              </div>
            )}

            <div className="space-y-2">
              {tabItems.map((item) => (
                <div key={item.id} className="bg-white rounded-xl p-3 border border-[#E6DDD3] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs text-[#2C2623]">{item.product_name}</span>
                    <span className="text-[10px] text-[#6E655F]">{item.unit}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-[#6E655F]">Harga Normal (Rp)</label>
                      <input
                        type="number"
                        value={item.normal_price || ''}
                        onChange={(e) => handleAdminPriceChange(item.id, 'normal_price', e.target.value)}
                        className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[#E6DDD3] text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-[#B84A39]">Harga Promo (Rp)</label>
                      <input
                        type="number"
                        placeholder="Kosong"
                        value={item.promo_price || ''}
                        onChange={(e) => handleAdminPriceChange(item.id, 'promo_price', e.target.value)}
                        className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[#E6DDD3] text-xs font-bold text-[#B84A39]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      placeholder="Mulai"
                      value={item.promo_start || ''}
                      onChange={(e) => handleAdminPriceChange(item.id, 'promo_start', e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[#E6DDD3] text-[10px]"
                    />
                    <input
                      type="text"
                      placeholder="Berakhir"
                      value={item.promo_end || ''}
                      onChange={(e) => handleAdminPriceChange(item.id, 'promo_end', e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[#E6DDD3] text-[10px]"
                    />
                    <input
                      type="text"
                      placeholder="Tipe (JSM)"
                      value={item.promo_type || ''}
                      onChange={(e) => handleAdminPriceChange(item.id, 'promo_type', e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[#E6DDD3] text-[10px]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await syncPricesToSupabase(storePrices);
                  const timeNow = new Date().toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  if (res.ok) {
                    setLastSyncText(`Tersinkron ${timeNow} WIB • Supabase`);
                    showToast(`${res.count} harga berhasil disimpan & disinkronkan ke Supabase!`);
                  } else if (res.reason === 'local_only') {
                    setLastSyncText(`Tersimpan ${timeNow} WIB • Mode Lokal`);
                    showToast('Master Harga tersimpan di browser! Isi .env jika ingin sync ke Supabase.');
                  } else {
                    showToast(`Gagal sync ke Supabase: ${res.reason}`, 'error');
                  }
                } catch (err) {
                  showToast(`Terjadi kesalahan saat sync: ${err.message || 'Cek koneksi internet'}`, 'error');
                }
              }}
              className="w-full mt-3 py-3 rounded-xl bg-[#1A7F4B] hover:bg-[#15683d] active:scale-[0.99] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition"
            >
              <RefreshCw className="w-4 h-4" />
              {isSupabaseReady ? 'Simpan & Sync ke Supabase' : 'Simpan Perubahan Harga (Lokal)'}
            </button>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-[#C5AE96] space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-sm text-[#2C2623]">
              <Bot className="w-5 h-5 text-[#1A7F4B]" />
              Gemini Weekly PDF/CSV Parser
            </div>
            <p className="font-editorial text-[11px] text-[#6E655F]">
              Tempel teks mentah hasil scrape katalog Indomaret/Alfamart setiap Senin, lalu bersihkan ke format Google Sheets.
            </p>
            <textarea
              rows={4}
              value={rawCatalogText}
              onChange={(e) => setRawCatalogText(e.target.value)}
              className="w-full p-3 rounded-xl border border-[#E6DDD3] text-xs font-mono bg-[#FAF6F1]"
            />
            <button
              onClick={runGeminiCatalogParser}
              disabled={isParsingGemini}
              className="w-full py-2.5 rounded-xl bg-[#C5AE96] text-[#2C2623] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              {isParsingGemini ? 'Membersihkan Data...' : 'Bersihkan dengan Gemini AI'}
            </button>

            {geminiResult && (
              <div className="space-y-2.5 pt-2 border-t border-[#E6DDD3]">
                <div className="bg-[#F4EBE1] text-[#2C2623] p-3 rounded-xl font-editorial text-xs leading-relaxed">
                  <strong className="font-sans">Ringkasan Mingguan:</strong> {geminiResult.summary}
                </div>
                <div className="bg-[#2C2623] text-emerald-300 p-3 rounded-xl text-[10px] font-mono overflow-x-auto whitespace-pre">
                  {geminiResult.markdownTable}
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(geminiResult.markdownTable);
                    showToast('Tabel Markdown disalin! Siap paste ke Google Sheets.');
                  }}
                  className="w-full py-2 rounded-xl bg-[#F4EBE1] text-[#2C2623] font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" /> Salin Tabel Google Sheets
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: RECIPE DETAIL MODAL (WARM EDITORIAL SPLIT-SCREEN)
  // ============================================================================
  const renderRecipeDetailModal = () => {
    if (!selectedRecipeModal) return null;
    const { recipe, day, mealType } = selectedRecipeModal;

    return (
      <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center md:p-6">
        <div className="bg-white w-full max-w-[430px] md:max-w-5xl max-h-[94vh] md:h-[85vh] rounded-t-3xl md:rounded-2xl overflow-hidden flex flex-col md:flex-row shadow-2xl">
          {/* KIRI: FOTO HERO + JUDUL HIGHLIGHT GELAP */}
          <div className="relative h-64 md:h-full md:w-[46%] shrink-0 bg-[#2C2623]">
            <FoodImage
              src={recipe.image}
              alt={recipe.name}
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

            <button
              onClick={() => setSelectedRecipeModal(null)}
              className="md:hidden absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center backdrop-blur-sm"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="absolute bottom-5 left-5 right-5 space-y-2">
              <span className="inline-block bg-[#C5AE96] text-[#2C2623] text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1">
                {day} • {mealType}
              </span>
              <h2 className="text-2xl md:text-3xl font-extrabold text-white leading-snug">
                <span className="bg-[#2C2623]/90 px-2.5 py-1 box-decoration-clone">
                  {recipe.name}
                </span>
              </h2>
              {recipe.englishName && (
                <p className="font-editorial text-xs md:text-sm italic text-[#E6DDD3]">
                  {recipe.englishName}
                </p>
              )}
            </div>
          </div>

          {/* KANAN: PANEL DETAIL EDITORIAL */}
          <div className="flex-1 flex flex-col min-h-0 bg-white">
            <div className="px-6 py-4 border-b border-[#E6DDD3] flex items-start justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base md:text-lg text-[#2C2623]">
                  {recipe.name}
                </h3>
                <div className="font-editorial flex flex-wrap items-center gap-4 text-xs text-[#6E655F] mt-1">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#C5AE96]" />
                    {(recipe.prepTime || 10) + (recipe.cookTime || 15)} menit
                  </span>
                  <span className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#C5AE96]" />
                    {recipe.kcal || 350} kkal
                  </span>
                  <span className="font-sans font-bold text-[#1A7F4B] tabular-nums">
                    {formatRp(Math.round((recipe.cost || 25000) * portionFactor))} ({adults + kids} porsi)
                  </span>
                </div>
              </div>

              <button
                onClick={() => setSelectedRecipeModal(null)}
                className="hidden md:flex w-8 h-8 rounded-full hover:bg-[#F4EBE1] text-[#6E655F] items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-[#F4EBE1] px-6 py-5 space-y-6">
              {recipe.localizationNote && (
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2C2623] mb-1.5">
                    DESKRIPSI
                  </div>
                  <p className="font-editorial text-xs md:text-sm text-[#6E655F] leading-relaxed">
                    {recipe.localizationNote}
                  </p>
                </div>
              )}

              {showSwapPicker && (() => {
                const swapCandidates = ALL_RECIPES.filter((r) => {
                  if (r.id === recipe.id) return false;
                  if (halalOnly && r.isHalal === false) return false;
                  if (allergies.length > 0 && r.allergens?.some((a) => allergies.includes(a))) return false;
                  if (strictRegionOnly && preferredRegion !== 'Semua Region') {
                    return (r.region || 'Nusantara Umum') === preferredRegion;
                  }
                  return true;
                }).slice(0, 15);

                return (
                  <div className="bg-white border border-[#E6DDD3] rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-bold text-[#2C2623]">
                      Pilih Resep Pengganti ({swapCandidates.length}):
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {swapCandidates.map((r) => (
                        <button
                          key={r.id}
                          onClick={() => handleSwapRecipeInPlan(day, mealType, r.id)}
                          className="w-full bg-[#FAF6F1] hover:bg-[#F4EBE1] p-2.5 rounded-lg flex items-center justify-between text-xs font-bold text-left transition"
                        >
                          <span className="truncate text-[#2C2623]">{r.name}</span>
                          <span className="text-[#1A7F4B] shrink-0 tabular-nums">{formatRp(r.cost || 25000)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2C2623] mb-2.5">
                    BAHAN ({adults + kids} PORSI)
                  </div>
                  <ul className="font-editorial space-y-2 text-xs text-[#2C2623]">
                    {(recipe.ingredients || []).map((ing, idx) => {
                      const inPantry = ing.pantryKey && pantryChecked.includes(ing.pantryKey);
                      return (
                        <li key={idx} className="flex items-start justify-between gap-2">
                          <span className={inPantry ? 'line-through text-[#8E847D]' : ''}>
                            • <strong>{ing.name}</strong> {ing.qty ? `(${ing.qty})` : ''}
                          </span>
                          <span className="text-[11px] font-sans font-semibold text-[#6E655F] shrink-0 tabular-nums">
                            {formatRp(Math.round((ing.price || 0) * portionFactor))}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2C2623] mb-2.5">
                    CARA MEMASAK
                  </div>
                  <ol className="font-editorial space-y-2 text-xs text-[#2C2623] leading-relaxed list-decimal pl-4">
                    {(recipe.steps || []).map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="pt-4 border-t border-[#D6CBC0]">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2C2623] mb-2">
                  INFORMASI NUTRISI
                </div>
                <div className="font-editorial grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs text-[#2C2623]">
                  <div>• Kalori: {recipe.kcal || 350} kkal</div>
                  <div>• Protein: {recipe.protein || 20}g</div>
                  <div>• Karbohidrat: {recipe.carbs || 30}g</div>
                  <div>• Lemak: {recipe.fat || 14}g</div>
                </div>
              </div>
            </div>

            <div className="flex border-t border-[#E6DDD3]">
              <button
                onClick={() => setShowSwapPicker((v) => !v)}
                className="w-1/3 py-4 bg-white hover:bg-[#FAF6F1] text-[#2C2623] text-[11px] font-extrabold uppercase tracking-widest transition"
              >
                Ganti Resep
              </button>
              <button
                onClick={() => {
                  setSelectedRecipeModal(null);
                  setActiveTab('belanja');
                  showToast(`Bahan ${recipe.name} siap dicek di Daftar Belanja!`);
                }}
                className="flex-1 py-4 bg-[#1A7F4B] hover:bg-[#15683d] text-white text-xs font-extrabold uppercase tracking-[0.18em] transition"
              >
                Mulai Masak & Cek Belanja
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: CROWDSOURCED PRICE REPORT MODAL
  // ============================================================================
  const renderPriceReportModal = () => {
    if (!reportModalItem) return null;
    return (
      <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-[390px] rounded-2xl p-5 space-y-4 border border-[#E6DDD3] shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-base text-[#2C2623]">Laporkan Harga Beda</h3>
            <button onClick={() => setReportModalItem(null)} className="p-1 text-[#8E847D]">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="bg-[#FAF6F1] border border-[#E6DDD3] p-3 rounded-xl text-xs">
            <div className="font-bold text-[#2C2623]">{reportModalItem.product_name}</div>
            <div className="font-editorial text-[#6E655F]">
              {currentStoreMeta.name} • Harga saat ini: {formatRp(reportModalItem.normal_price)}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-[#2C2623]">Harga Terbaru di Toko (Rp)</label>
            <input
              type="number"
              value={reportNewPrice}
              onChange={(e) => setReportNewPrice(e.target.value)}
              className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] font-bold text-sm focus:outline-none focus:border-[#2C2623]"
              placeholder="Contoh: 42000"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[#2C2623] block mb-1">
              Foto Struk / Label Harga (Opsional)
            </label>
            <label className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border-2 border-dashed border-[#C5AE96] text-xs font-semibold text-[#6E655F] cursor-pointer hover:bg-[#FAF6F1]">
              <Camera className="w-4 h-4" />
              {reportPhotoPreview ? 'Foto terlampir ✓' : 'Unggah Foto Struk / Rak'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setReportPhotoPreview(URL.createObjectURL(file));
                }}
              />
            </label>
          </div>

          <div className="space-y-2 pt-1">
            <button
              onClick={() => submitPriceReport(false)}
              className="w-full py-3 rounded-xl bg-[#1A7F4B] hover:bg-[#15683d] text-white font-extrabold text-xs uppercase tracking-wider"
            >
              Kirim Laporan Harga
            </button>
            <button
              onClick={() => submitPriceReport(true)}
              className="w-full py-2.5 rounded-xl bg-[#F4EBE1] text-[#2C2623] font-bold text-xs"
            >
              + Simulasi 3 Laporan Sama (Auto-Verifikasi)
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // MAIN SHELL
  // ============================================================================
  return (
    <div className="min-h-screen bg-[#ECE5DC] flex justify-center font-sans">
      <div className="w-full max-w-[430px] min-h-screen bg-[#FAF6F1] shadow-2xl relative flex flex-col">
        {toast && (
          <div
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-[60] max-w-[390px] w-[90%] px-4 py-3 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 ${
              toast.type === 'error' ? 'bg-[#B84A39] text-white' : 'bg-[#2C2623] text-[#FAF6F1]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-[#C5AE96] shrink-0" />
            <span>{toast.msg}</span>
          </div>
        )}

        {phase === 'onboarding' && renderOnboarding()}
        {phase === 'loading' && renderLoading()}

        {phase === 'main' && (
          <>
            <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-[#E6DDD3] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1A7F4B] text-white font-black text-sm flex items-center justify-center">
                  R
                </div>
                <div>
                  <div className="font-extrabold text-base text-[#2C2623] leading-none tracking-tight">Racik</div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8E847D] mt-0.5">
                    Bandar Lampung
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowAdmin(true)}
                className="text-[11px] font-bold bg-[#FAF6F1] border border-[#E6DDD3] text-[#2C2623] px-3 py-1.5 rounded-full flex items-center gap-1.5 hover:bg-[#F4EBE1] transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#1A7F4B]" /> Admin
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {activeTab === 'beranda' && renderBerandaTab()}
              {activeTab === 'rencana' && renderRencanaTab()}
              {activeTab === 'belanja' && renderBelanjaTab()}
              {activeTab === 'resep' && renderResepTab()}
              {activeTab === 'profil' && renderProfilTab()}
            </div>

            <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white border-t border-[#E6DDD3] px-2 py-2 flex justify-around items-center z-30">
              {[
                { id: 'beranda', label: 'Beranda', icon: Home },
                { id: 'rencana', label: 'Rencana', icon: Calendar },
                { id: 'belanja', label: 'Belanja', icon: ShoppingBag },
                { id: 'resep', label: 'Resep', icon: BookOpen },
                { id: 'profil', label: 'Profil', icon: User },
              ].map((nav) => {
                const Icon = nav.icon;
                const active = activeTab === nav.id;
                return (
                  <button
                    key={nav.id}
                    onClick={() => setActiveTab(nav.id)}
                    className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition ${
                      active ? 'text-[#1A7F4B]' : 'text-[#8E847D] hover:text-[#2C2623]'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : ''}`} />
                    <span className={`text-[10px] ${active ? 'font-extrabold' : 'font-semibold'}`}>
                      {nav.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {renderRecipeDetailModal()}
        {renderPriceReportModal()}
        {showAdmin && renderAdminScreen()}
      </div>
    </div>
  );
}
