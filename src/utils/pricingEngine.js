import { TODAY_ISO } from '../data/initialData';

export function formatRupiah(amount) {
  const num = Math.round(Number(amount) || 0);
  return 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function isPromoActive(priceRow, todayIso = TODAY_ISO) {
  if (!priceRow || !priceRow.promo_price || !priceRow.promo_start || !priceRow.promo_end) {
    return false;
  }
  return todayIso >= priceRow.promo_start && todayIso <= priceRow.promo_end;
}

export function isPromoExpired(priceRow, todayIso = TODAY_ISO) {
  if (!priceRow || !priceRow.promo_price || !priceRow.promo_end) return false;
  return todayIso > priceRow.promo_end;
}

export function getEffectivePrice(priceRow, todayIso = TODAY_ISO) {
  if (!priceRow) return 0;
  return isPromoActive(priceRow, todayIso) ? priceRow.promo_price : priceRow.normal_price;
}

export function getStoreProductMap(storePrices, selectedStore) {
  const map = {};
  // Fallback ke harga Indomaret sebagai base lengkap jika toko lain belum lengkap itemnya
  storePrices
    .filter((p) => p.store === 'indomaret' && p.is_active)
    .forEach((p) => {
      map[p.product_id] = p;
    });
  // Override dengan harga toko pilihan user
  storePrices
    .filter((p) => p.store === selectedStore && p.is_active)
    .forEach((p) => {
      map[p.product_id] = p;
    });
  return map;
}

export function calculateRecipeCost(recipe, storePrices, selectedStore, todayIso = TODAY_ISO) {
  const productMap = getStoreProductMap(storePrices, selectedStore);
  let dynamicTotal = 0;

  const detailedIngredients = recipe.ingredients.map((ing) => {
    const product = productMap[ing.product_id];
    const unitPrice = product ? getEffectivePrice(product, todayIso) : 0;
    const itemCost = Math.round(unitPrice * (ing.ratio || 1));
    dynamicTotal += itemCost;

    return {
      ...ing,
      product,
      unitPrice,
      itemCost,
      promoActive: product ? isPromoActive(product, todayIso) : false,
    };
  });

  // Jika resep inti memiliki baseCost & pakai Indomaret default, tampilkan perhitungan dinamis yang selaras
  const finalCost = dynamicTotal > 0 ? dynamicTotal : recipe.baseCost || 0;
  return { cost: finalCost, detailedIngredients };
}

export function calculateWeeklyShoppingList(storePrices, selectedStore, pantryOwned = [], servingsMultiplier = 1, todayIso = TODAY_ISO) {
  const productMap = getStoreProductMap(storePrices, selectedStore);
  const items = Object.values(productMap).map((p) => {
    const effectivePrice = getEffectivePrice(p, todayIso);
    const activePromo = isPromoActive(p, todayIso);
    const expiredPromo = isPromoExpired(p, todayIso);
    const qty = Math.max(1, Math.round((p.weeklyQty || 1) * servingsMultiplier));
    const subtotal = effectivePrice * qty;
    const normalSubtotal = p.normal_price * qty;
    const promoSavings = activePromo ? normalSubtotal - subtotal : 0;
    const owned = Boolean(p.pantryKey && pantryOwned.includes(p.pantryKey));

    return {
      ...p,
      qty,
      effectivePrice,
      activePromo,
      expiredPromo,
      subtotal,
      normalSubtotal,
      promoSavings,
      owned,
    };
  });

  const grossTotal = items.reduce((acc, item) => acc + item.subtotal, 0);
  const pantrySavings = items.filter((i) => i.owned).reduce((acc, item) => acc + item.subtotal, 0);
  const promoSavingsTotal = items.filter((i) => !i.owned).reduce((acc, item) => acc + item.promoSavings, 0);
  const netToPay = grossTotal - pantrySavings;

  return {
    items,
    grossTotal,
    pantrySavings,
    promoSavingsTotal,
    netToPay,
  };
}

export function generateWeeklyPlan({
  recipes,
  storePrices,
  selectedStore,
  selectedDays,
  selectedMeals,
  budget,
  pantryOwned,
  allergies,
  servingsMultiplier,
}) {
  // Filter resep berdasarkan alergi
  const safeRecipes = recipes.filter(
    (r) => !r.allergens?.some((al) => allergies.includes(al))
  );
  const pool = safeRecipes.length > 0 ? safeRecipes : recipes;

  const breakfastPool = pool.filter((r) => r.mealTypes.includes('Sarapan'));
  const lunchPool = pool.filter((r) => r.mealTypes.includes('Makan Siang'));
  const dinnerPool = pool.filter((r) => r.mealTypes.includes('Makan Malam'));

  // Susun jadwal default Senin-Jumat (dan akhir pekan jika dipilih)
  const schedule = selectedDays.map((day, dIdx) => {
    const meals = [];
    if (selectedMeals.includes('Sarapan')) {
      const list = breakfastPool.length ? breakfastPool : pool;
      meals.push({ slot: 'Sarapan', recipe: list[dIdx % list.length] });
    }
    if (selectedMeals.includes('Makan Siang')) {
      const list = lunchPool.length ? lunchPool : pool;
      meals.push({ slot: 'Makan Siang', recipe: list[dIdx % list.length] });
    }
    if (selectedMeals.includes('Makan Malam')) {
      const list = dinnerPool.length ? dinnerPool : pool;
      meals.push({ slot: 'Makan Malam', recipe: list[(dIdx + 1) % list.length] });
    }
    return { day, meals };
  });

  const shopping = calculateWeeklyShoppingList(
    storePrices,
    selectedStore,
    pantryOwned,
    servingsMultiplier
  );

  // BUDGET AUTO-SWAP LOGIC: Jika total belanja > budget, ganti resep termahal (misal Taco Daging Sapi)
  // dengan resep paling hemat (Telur & Selada / Perkedel Ayam Bayam) sampai masuk budget.
  let adjustedTotal = shopping.netToPay;
  const swapLogs = [];

  if (adjustedTotal > budget) {
    const cheapestBreakfast =
      pool.find((r) => r.id === 'rcp-07') ||
      [...pool].sort((a, b) => a.baseCost - b.baseCost)[0];
    const cheapestMain =
      pool.find((r) => r.id === 'rcp-04') ||
      [...pool].sort((a, b) => a.baseCost - b.baseCost)[0];

    for (let i = 0; i < schedule.length && adjustedTotal > budget; i++) {
      for (let j = 0; j < schedule[i].meals.length && adjustedTotal > budget; j++) {
        const current = schedule[i].meals[j].recipe;
        const currentCost = calculateRecipeCost(current, storePrices, selectedStore).cost;
        const target =
          schedule[i].meals[j].slot === 'Sarapan' ? cheapestBreakfast : cheapestMain;
        const targetCost = calculateRecipeCost(target, storePrices, selectedStore).cost;

        if (current.id !== target.id && currentCost > targetCost) {
          const diff = currentCost - targetCost;
          schedule[i].meals[j].recipe = target;
          adjustedTotal = Math.max(0, adjustedTotal - diff);
          swapLogs.push(
            `${schedule[i].day} (${schedule[i].meals[j].slot}): ${current.name} → ${target.name} (Hemat ${formatRupiah(diff)})`
          );
        }
      }
    }
  }

  return {
    schedule,
    shopping,
    finalTotal: adjustedTotal,
    savedAmount: budget - adjustedTotal,
    swapLogs,
  };
}