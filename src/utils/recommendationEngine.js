/**
 * Menghasilkan jadwal mingguan yang dipersonalisasi dari Onboarding + Filter Region.
 * Dijamin tidak ada 2 menu identik dalam satu hari yang sama (selama kandidat >= jumlah slot/hari).
 */
export function buildPersonalizedWeeklyPlan(allRecipes, prefs) {
  const {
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
    portionFactor = 1,
    preferredRegion = 'Semua Region',
    strictRegionOnly = false,
  } = prefs;

  const isRegionLocked =
    strictRegionOnly && preferredRegion && preferredRegion !== 'Semua Region';

  const passesSafety = (r) => {
    if (halalOnly && r.isHalal === false) return false;
    if (allergies.length > 0 && r.allergens?.some((a) => allergies.includes(a))) return false;
    return true;
  };

  const matchesLockedRegion = (r) => {
    if (!isRegionLocked) return true;
    const recipeRegion = r.region || 'Nusantara Umum';
    return recipeRegion === preferredRegion;
  };

  // 1. HARD FILTER
  let regionFallbackUsed = false;

  let candidates = allRecipes.filter((r) => {
    if (!passesSafety(r)) return false;
    if (!matchesLockedRegion(r)) return false;
    if (avoidFoods.length > 0 && r.avoidTags?.some((v) => avoidFoods.includes(v))) return false;

    const needsSpecialTool = (r.requiredTools || []).filter((t) => t !== 'Kompor');
    if (needsSpecialTool.length > 0 && !needsSpecialTool.every((t) => kitchenTools.includes(t))) {
      return false;
    }
    return true;
  });

  // Safety Net 1: Longgarkan alat & bahan dihindari, tetap kunci Halal, Alergi, & Region
  if (candidates.length === 0 || (!isRegionLocked && candidates.length < 5)) {
    candidates = allRecipes.filter((r) => passesSafety(r) && matchesLockedRegion(r));
  }

  // Safety Net 2: Jika masih 0 resep, longgarkan region & tandai peringatan
  if (candidates.length === 0) {
    regionFallbackUsed = isRegionLocked;
    candidates = allRecipes.filter((r) => passesSafety(r));
  }

  // 2. SOFT SCORING
  const totalSlots = Math.max(1, selectedDays.length * selectedMeals.length);
  const targetCostPerMeal = weeklyBudget / totalSlots;

  const scored = candidates.map((r) => {
    let score = 0;
    const scaledCost = (r.cost || 25000) * portionFactor;

    if (!isRegionLocked && preferredRegion && preferredRegion !== 'Semua Region') {
      if (r.region === preferredRegion) score += 45;
      else if (r.regionGroup === preferredRegion) score += 25;
    }

    if (r.vibes?.includes(vibe)) score += 30;
    if (diet !== 'Tanpa Pantangan' && r.diets?.includes(diet)) score += 30;

    const matchedPantry = (r.pantryKeys || []).filter((k) => pantryChecked.includes(k)).length;
    score += matchedPantry * 12;

    if (scaledCost <= targetCostPerMeal) score += 25;
    else if (scaledCost <= targetCostPerMeal * 1.25) score += 10;
    else score -= 20;

    score += Math.min(15, Math.log10((r.loves || 1) + 1) * 5);

    return {
      ...r,
      matchScore: Math.round(score),
      effectiveMealCost: Math.max(5000, Math.round(scaledCost - matchedPantry * 2500)),
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);

  // 3. SUSUN JADWAL MINGGUAN (Anti duplikat dalam satu hari)
  const weeklyPlan = {};
  const usedIds = new Set();

  selectedDays.forEach((day) => {
    weeklyPlan[day] = {};
    const usedToday = new Set();

    selectedMeals.forEach((slot) => {
      let pick = scored.find(
        (r) => r.mealTypes?.includes(slot) && !usedIds.has(r.id) && !usedToday.has(r.id)
      );
      if (!pick) pick = scored.find((r) => !usedIds.has(r.id) && !usedToday.has(r.id));
      if (!pick) pick = scored.find((r) => r.mealTypes?.includes(slot) && !usedToday.has(r.id));
      if (!pick) pick = scored.find((r) => !usedToday.has(r.id));
      if (!pick) pick = scored[0];

      weeklyPlan[day][slot] = pick.id;
      usedIds.add(pick.id);
      usedToday.add(pick.id);
    });
  });

  // 4. BUDGET GUARD (Auto-Swap tanpa pernah menduplikasi menu di hari yang sama)
  const calcPlanCost = () => {
    let total = 0;
    selectedDays.forEach((d) => {
      selectedMeals.forEach((s) => {
        const rec = scored.find((r) => r.id === weeklyPlan[d][s]);
        if (rec) total += rec.effectiveMealCost;
      });
    });
    return total;
  };

  const swapLogs = [];
  const skippedSlots = new Set();
  const cheapestFirst = [...scored].sort((a, b) => a.effectiveMealCost - b.effectiveMealCost);

  let guard = 0;
  while (calcPlanCost() > weeklyBudget && guard < 20) {
    guard++;
    let maxSlot = null;
    let maxCost = -1;

    selectedDays.forEach((day) => {
      selectedMeals.forEach((slot) => {
        const slotKey = `${day}-${slot}`;
        if (skippedSlots.has(slotKey)) return;
        const rec = scored.find((r) => r.id === weeklyPlan[day][slot]);
        if (rec && rec.effectiveMealCost > maxCost) {
          maxCost = rec.effectiveMealCost;
          maxSlot = { day, slot, slotKey, rec };
        }
      });
    });

    if (!maxSlot) break;

    const dayRecipeIds = new Set(Object.values(weeklyPlan[maxSlot.day]));

    const replacement =
      cheapestFirst.find(
        (r) =>
          !dayRecipeIds.has(r.id) &&
          r.mealTypes?.includes(maxSlot.slot) &&
          r.effectiveMealCost < maxSlot.rec.effectiveMealCost
      ) ||
      cheapestFirst.find(
        (r) => !dayRecipeIds.has(r.id) && r.effectiveMealCost < maxSlot.rec.effectiveMealCost
      );

    if (!replacement) {
      skippedSlots.add(maxSlot.slotKey);
      continue;
    }

    weeklyPlan[maxSlot.day][maxSlot.slot] = replacement.id;
    swapLogs.push({
      day: maxSlot.day,
      slot: maxSlot.slot,
      from: maxSlot.rec.name,
      to: replacement.name,
      saved: maxSlot.rec.effectiveMealCost - replacement.effectiveMealCost,
    });
  }

  return {
    weeklyPlan,
    swapLogs,
    estimatedTotal: calcPlanCost(),
    matchedCount: scored.length,
    regionFallbackUsed,
  };
}