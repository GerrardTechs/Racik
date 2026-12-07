/**
 * Engine Daftar Belanja Dinamis Racik (Bandar Lampung)
 * Membaca bahan dari resep aktif di weeklyPlan -> menggabungkan item kembar ->
 * mencocokkan harga toko & promo -> memotong stok rumah (Step 9).
 */

// Katalog aturan pencocokan kata kunci bahan -> produk belanja
// item dengan storeProductId akan otomatis mengambil harga & promo dari storePrices (Admin/Supabase)
const INGREDIENT_MATCHERS = [
    // === 14 PRODUK INTI (Sinkron langsung dengan tabel storePrices & Admin) ===
    {
      product_id: 'ayam_fillet',
      keywords: ['ayam', 'fillet dada', 'dada ayam', 'paha ayam', 'ceker', 'ati ampela'],
      basePackCount: 4, // di INITIAL_STORE_PRICES harga tercatat untuk 2kg = 4 x 500g
      unitName: '500g',
      mealsPerPack: 1.5,
      isStaple: false,
    },
    {
      product_id: 'daging_giling',
      keywords: ['daging sapi', 'sapi giling', 'iga sapi', 'sandung lamur', 'tetelan', 'sapi', 'beef'],
      basePackCount: 1, // 500g
      unitName: '500g',
      mealsPerPack: 1.5,
      isStaple: false,
    },
    {
      product_id: 'telur_ayam',
      keywords: ['telur', 'telor'],
      basePackCount: 3, // di INITIAL_STORE_PRICES tercatat 30 butir = 3 x 10 butir
      unitName: '10 butir',
      mealsPerPack: 2.5,
      isStaple: false,
      pantryKey: 'Telur',
    },
    {
      product_id: 'beras_sphp',
      keywords: ['beras', 'nasi putih', 'nasi dingin', 'nasi'],
      basePackCount: 1,
      unitName: '5kg',
      isStaple: true,
      pantryKey: 'Beras',
    },
    {
      product_id: 'kentang',
      keywords: ['kentang'],
      basePackCount: 1,
      unitName: '1kg',
      mealsPerPack: 3,
      isStaple: false,
      pantryKey: 'Kentang',
    },
    {
      product_id: 'wortel',
      keywords: ['wortel'],
      basePackCount: 1,
      unitName: '1kg',
      mealsPerPack: 4,
      isStaple: false,
      pantryKey: 'Wortel',
    },
    {
      product_id: 'ubi_jalar',
      keywords: ['ubi jalar', 'ubi manis', 'ubi'],
      basePackCount: 1,
      unitName: '1kg',
      mealsPerPack: 2,
      isStaple: false,
    },
    {
      product_id: 'bayam',
      keywords: ['bayam'],
      basePackCount: 3, // di INITIAL_STORE_PRICES tercatat 3 ikat
      unitName: 'ikat',
      mealsPerPack: 1,
      isStaple: false,
    },
    {
      product_id: 'selada',
      keywords: ['selada'],
      basePackCount: 2, // di INITIAL_STORE_PRICES tercatat 500g = 2 x 250g
      unitName: '250g',
      mealsPerPack: 1.5,
      isStaple: false,
    },
    {
      product_id: 'keju_cheddar',
      keywords: ['keju', 'cheddar', 'mozarella'],
      basePackCount: 1,
      unitName: '150g',
      isStaple: true,
    },
    {
      product_id: 'tortilla',
      keywords: ['tortilla', 'kulit kebab', 'kulit lumpia', 'kulit pangsit'],
      basePackCount: 1,
      unitName: '10 pcs',
      isStaple: true,
    },
    {
      product_id: 'minyak_goreng',
      keywords: ['minyak goreng', 'minyak sayur', 'minyak untuk menggoreng', 'minyak'],
      basePackCount: 1,
      unitName: '2L',
      isStaple: true,
      pantryKey: 'Minyak Goreng',
    },
    {
      product_id: 'kecap_manis',
      keywords: ['kecap manis', 'kecap asin', 'kecap inggris', 'kecap'],
      basePackCount: 1,
      unitName: '725g',
      isStaple: true,
      pantryKey: 'Kecap Manis',
    },
    {
      product_id: 'saori_tiram',
      keywords: ['saus tiram', 'saos tiram', 'saori', 'teriyaki'],
      basePackCount: 1,
      unitName: '133ml',
      isStaple: true,
      pantryKey: 'Saos Tiram',
    },
  
    // === KATALOG TAMBAHAN BANDAR LAMPUNG (Untuk resep Kaggle lintas region) ===
    {
      product_id: 'tempe_papan',
      keywords: ['tempe'],
      fallbackName: 'Tempe Segar',
      fallbackPrice: 5000,
      unitName: 'papan',
      mealsPerPack: 1,
      category: 'Protein',
      isStaple: false,
    },
    {
      product_id: 'tahu_pack',
      keywords: ['tahu'],
      fallbackName: 'Tahu Putih / Kuning',
      fallbackPrice: 6000,
      unitName: 'pack (10 pcs)',
      mealsPerPack: 1.5,
      category: 'Protein',
      isStaple: false,
    },
    {
      product_id: 'udang_segar',
      keywords: ['udang', 'ebi'],
      fallbackName: 'Udang Segar',
      fallbackPrice: 38000,
      unitName: '500g',
      mealsPerPack: 1.5,
      category: 'Protein',
      isStaple: false,
    },
    {
      product_id: 'ikan_segar',
      keywords: ['ikan', 'tongkol', 'tuna', 'lele', 'patin', 'kembung', 'bandeng', 'cakalang', 'teri', 'cumi', 'salmon'],
      fallbackName: 'Ikan Segar / Fillet',
      fallbackPrice: 24000,
      unitName: '500g',
      mealsPerPack: 1.5,
      category: 'Protein',
      isStaple: false,
    },
    {
      product_id: 'daging_kambing',
      keywords: ['kambing', 'iga kambing'],
      fallbackName: 'Daging Kambing Potong',
      fallbackPrice: 65000,
      unitName: '500g',
      mealsPerPack: 1.5,
      category: 'Protein',
      isStaple: false,
    },
    {
      product_id: 'bawang_paket',
      keywords: ['bawang merah', 'bawang putih', 'bawang bombay', 'bawang bombai', 'bamer', 'baput'],
      fallbackName: 'Bawang Merah & Putih',
      fallbackPrice: 12000,
      unitName: 'paket 250g',
      category: 'Bumbu',
      isStaple: true,
      pantryKey: 'Bawang Merah/Putih',
    },
    {
      product_id: 'cabai_paket',
      keywords: ['cabai', 'cabe', 'rawit', 'paprika'],
      fallbackName: 'Cabai Merah & Rawit',
      fallbackPrice: 10000,
      unitName: '250g',
      category: 'Bumbu',
      isStaple: true,
      pantryKey: 'Cabai',
    },
    {
      product_id: 'tomat_segar',
      keywords: ['tomat'],
      fallbackName: 'Tomat Segar',
      fallbackPrice: 7000,
      unitName: '500g',
      category: 'Sayur',
      isStaple: true,
    },
    {
      product_id: 'santan_instan',
      keywords: ['santan', 'kara'],
      fallbackName: 'Santan Instan 65ml',
      fallbackPrice: 4500,
      unitName: 'sachet',
      mealsPerPack: 1,
      category: 'Bumbu',
      isStaple: false,
    },
    {
      product_id: 'tepung_terigu',
      keywords: ['terigu', 'tepung bumbu', 'tepung beras', 'maizena', 'tapioka', 'tepung'],
      fallbackName: 'Tepung Terigu / Serbaguna',
      fallbackPrice: 13000,
      unitName: '1kg',
      category: 'Karbo',
      isStaple: true,
    },
    {
      product_id: 'sayur_pelengkap',
      keywords: ['kangkung', 'sawi', 'kol', 'kubis', 'buncis', 'kacang panjang', 'tauge', 'toge', 'brokoli', 'terong', 'labu', 'jagung', 'daun bawang', 'seledri', 'kemangi', 'timun'],
      fallbackName: 'Sayur Segar Pelengkap',
      fallbackPrice: 6000,
      unitName: 'ikat / pack',
      mealsPerPack: 2,
      category: 'Sayur',
      isStaple: false,
    },
    {
      product_id: 'saus_pelengkap',
      keywords: ['saus sambal', 'saus tomat', 'sambal', 'mayones', 'mayonaise'],
      fallbackName: 'Saus Sambal / Tomat',
      fallbackPrice: 12500,
      unitName: 'botol',
      category: 'Bumbu',
      isStaple: true,
    },
    {
      product_id: 'margarin_pack',
      keywords: ['margarin', 'mentega', 'butter', 'blue band'],
      fallbackName: 'Margarin Sachet 200g',
      fallbackPrice: 11500,
      unitName: 'pack',
      category: 'Dairy',
      isStaple: true,
    },
    {
      product_id: 'mie_pasta',
      keywords: ['mie', 'spaghetti', 'pasta', 'bihun', 'kwetiau', 'makaroni', 'soun'],
      fallbackName: 'Mie Telur / Pasta',
      fallbackPrice: 9500,
      unitName: 'pack',
      mealsPerPack: 1.5,
      category: 'Karbo',
      isStaple: false,
    },
    {
      product_id: 'bumbu_aromatik',
      keywords: ['jahe', 'kunyit', 'lengkuas', 'laos', 'serai', 'sereh', 'daun salam', 'daun jeruk', 'kemiri', 'ketumbar', 'merica', 'lada', 'kaldu', 'royco', 'masako', 'jeruk nipis', 'asam jawa', 'kayu manis', 'cengkeh', 'kapulaga'],
      fallbackName: 'Paket Bumbu Dapur & Rempah',
      fallbackPrice: 8000,
      unitName: 'paket mingguan',
      category: 'Bumbu',
      isStaple: true,
    },
  ];
  
  // Penyesuaian harga katalog tambahan per toko di Bandar Lampung
  const STORE_PRICE_FACTOR = {
    indomaret: 1.0,
    alfamart: 1.03,
    chandra: 0.95,
    super_indo: 0.98,
  };
  
  function isPromoActiveOnDate(item, todayIso) {
    if (!item?.promo_price || !item?.promo_start || !item?.promo_end) return false;
    return todayIso >= item.promo_start && todayIso <= item.promo_end;
  }
  
  function isPromoExpiredOnDate(item, todayIso) {
    if (!item?.promo_price || !item?.promo_end) return false;
    return todayIso > item.promo_end;
  }
  
  function matchIngredientToCatalog(rawText) {
    const lower = String(rawText || '').toLowerCase();
    if (!lower || lower.includes('air matang') || /^air\b/.test(lower) || lower === 'air') {
      return null;
    }
    for (const rule of INGREDIENT_MATCHERS) {
      if (rule.keywords.some((kw) => lower.includes(kw))) {
        return rule;
      }
    }
    return null;
  }
  
  export function buildDynamicShoppingList({
    weeklyPlan,
    selectedDays,
    selectedMeals,
    allRecipes,
    storePrices,
    effectivePriceStore,
    pantryChecked,
    weeklyBudget,
    portionFactor = 1,
    todayIso = '2026-12-06',
  }) {
    // 1. Kumpulkan semua bahan dari menu yang aktif di jadwal user
    const usageMap = new Map(); // product_id -> { rule, mealSlots: Set, recipeNames: Set }
  
    selectedDays.forEach((day) => {
      selectedMeals.forEach((slot) => {
        const recipeId = weeklyPlan?.[day]?.[slot];
        if (!recipeId) return;
        const recipe = allRecipes.find((r) => r.id === recipeId);
        if (!recipe) return;
  
        const matchedInThisMeal = new Set();
  
        (recipe.ingredients || []).forEach((ing) => {
          const text = `${ing.name || ''} ${ing.qty || ''}`;
          const rule = matchIngredientToCatalog(text);
          if (!rule) return;
  
          // Cegah 1 resep yang sama menghitung 2x bahan sejenis (misal: bawang merah + bawang putih -> 1 paket bawang)
          if (matchedInThisMeal.has(rule.product_id)) return;
          matchedInThisMeal.add(rule.product_id);
  
          if (!usageMap.has(rule.product_id)) {
            usageMap.set(rule.product_id, {
              rule,
              mealCount: 0,
              recipeNames: new Set(),
            });
          }
          const entry = usageMap.get(rule.product_id);
          entry.mealCount += 1;
          entry.recipeNames.add(recipe.name);
        });
      });
    });
  
    // 2. Bangun daftar belanja final dengan harga dari storePrices (atau katalog Bandar Lampung)
    const storeItems = storePrices.filter((p) => p.store === effectivePriceStore);
    const storeFactor = STORE_PRICE_FACTOR[effectivePriceStore] || 1.0;
  
    const activeItems = [];
    const excludedItems = [];
    let grossTotal = 0;
    let excludedTotal = 0;
    let promoSavingsTotal = 0;
  
    usageMap.forEach(({ rule, mealCount, recipeNames }) => {
      const dbItem = storeItems.find((p) => p.product_id === rule.product_id);
  
      // Hitung jumlah pack/unit yang realistis untuk dibeli di toko
      const scaledMeals = mealCount * portionFactor;
      const packsNeeded = rule.isStaple
        ? Math.max(1, Math.ceil(portionFactor > 1.5 ? 2 : 1))
        : Math.max(1, Math.ceil(scaledMeals / (rule.mealsPerPack || 1.5)));
  
      let unitNormalPrice = 0;
      let unitEffectivePrice = 0;
      let promoActive = false;
      let promoExpired = false;
  
      if (dbItem) {
        const divider = rule.basePackCount || 1;
        promoActive = isPromoActiveOnDate(dbItem, todayIso);
        promoExpired = isPromoExpiredOnDate(dbItem, todayIso);
        unitNormalPrice = Math.round(dbItem.normal_price / divider);
        unitEffectivePrice = promoActive
          ? Math.round(dbItem.promo_price / divider)
          : unitNormalPrice;
      } else {
        unitNormalPrice = Math.round((rule.fallbackPrice || 10000) * storeFactor / 100) * 100;
        unitEffectivePrice = unitNormalPrice;
      }
  
      const totalNormal = unitNormalPrice * packsNeeded;
      const totalEffective = unitEffectivePrice * packsNeeded;
      const pantryKey = dbItem?.pantryKey || rule.pantryKey || null;
      const isExcluded = Boolean(pantryKey && pantryChecked.includes(pantryKey));
      const usedList = Array.from(recipeNames);
  
      const enriched = {
        id: dbItem?.id || `dyn-${effectivePriceStore}-${rule.product_id}`,
        store: effectivePriceStore,
        product_id: rule.product_id,
        product_name: dbItem?.product_name || rule.fallbackName,
        unit: `${packsNeeded} × ${rule.unitName}`,
        normal_price: dbItem?.normal_price || unitNormalPrice,
        promo_price: dbItem?.promo_price || null,
        promo_start: dbItem?.promo_start || null,
        promo_end: dbItem?.promo_end || null,
        promo_type: dbItem?.promo_type || null,
        source:
          dbItem?.source ||
          (effectivePriceStore === 'chandra' ? 'manual_chandra' : 'estimasi_bandarlampung'),
        confirmedCount: dbItem?.confirmedCount || 8,
        category: dbItem?.category || rule.category || 'Lainnya',
        pantryKey,
        effectivePrice: totalEffective,
        scaledNormalPrice: totalNormal,
        promoActive,
        promoExpired,
        promoSavings: promoActive ? Math.max(0, totalNormal - totalEffective) : 0,
        isExcluded,
        usedInRecipes: usedList,
        usageCount: mealCount,
        isFromStoreDb: Boolean(dbItem),
      };
  
      grossTotal += totalEffective;
      if (isExcluded) {
        excludedTotal += totalEffective;
        excludedItems.push(enriched);
      } else {
        if (promoActive) promoSavingsTotal += enriched.promoSavings;
        activeItems.push(enriched);
      }
    });
  
    // Urutkan: Protein di atas, lalu Karbo, Sayur, Dairy, Bumbu
    const categoryOrder = { Protein: 1, Karbo: 2, Sayur: 3, Dairy: 4, Bumbu: 5, Lainnya: 6 };
    activeItems.sort(
      (a, b) =>
        (categoryOrder[a.category] || 9) - (categoryOrder[b.category] || 9) ||
        b.effectivePrice - a.effectivePrice
    );
  
    const netTotal = grossTotal - excludedTotal;
    const savedFromBudget = weeklyBudget - netTotal;
    const progressPct = Math.min(100, Math.round((netTotal / Math.max(1, weeklyBudget)) * 100));
  
    return {
      activeItems,
      excludedItems,
      grossTotal,
      excludedTotal,
      netTotal,
      savedFromBudget,
      promoSavingsTotal,
      progressPct,
    };
  }