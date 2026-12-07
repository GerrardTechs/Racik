import React from 'react';
import { X, Clock, Flame, RefreshCw, ShoppingCart, CheckCircle2 } from 'lucide-react';
import { calculateRecipeCost, formatRupiah } from '../utils/pricingEngine';

export default function RecipeDetailModal({
  recipe,
  storePrices,
  selectedStore,
  pantryOwned,
  allRecipes,
  onClose,
  onSwapRecipe,
  onAddToShopping,
}) {
  if (!recipe) return null;
  const { cost, detailedIngredients } = calculateRecipeCost(recipe, storePrices, selectedStore);

  const handleQuickSwap = () => {
    const others = allRecipes.filter((r) => r.id !== recipe.id);
    if (others.length === 0) return;
    const nextRecipe = others[Math.floor(Math.random() * others.length)];
    onSwapRecipe(nextRecipe);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="bg-[#FFF9F0] w-full max-w-md max-h-[92vh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl">
        {/* Hero Image */}
        <div className="relative h-56 shrink-0">
          <img src={recipe.imageUrl} alt={recipe.name} className="w-full h-full object-cover" />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center backdrop-blur"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-3 left-4 bg-[#1A7F4B] text-white px-3 py-1 rounded-full text-xs font-extrabold shadow">
            Estimasi 2 Porsi: {formatRupiah(cost)}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">{recipe.name}</h2>
            <p className="text-xs text-slate-500 mt-1">{recipe.localizationNote}</p>
          </div>

          {/* Macros & Time */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="bg-white p-2.5 rounded-2xl border border-amber-100">
              <Flame className="w-4 h-4 text-orange-500 mx-auto mb-1" />
              <p className="text-xs font-extrabold">{recipe.kcal}</p>
              <p className="text-[10px] text-slate-500">kkal</p>
            </div>
            <div className="bg-white p-2.5 rounded-2xl border border-amber-100">
              <p className="text-xs font-extrabold text-[#1A7F4B] mt-1">{recipe.macros.protein}g</p>
              <p className="text-[10px] text-slate-500">Protein</p>
            </div>
            <div className="bg-white p-2.5 rounded-2xl border border-amber-100">
              <p className="text-xs font-extrabold text-amber-600 mt-1">{recipe.macros.carbs}g</p>
              <p className="text-[10px] text-slate-500">Karbo</p>
            </div>
            <div className="bg-white p-2.5 rounded-2xl border border-amber-100">
              <p className="text-xs font-extrabold text-rose-600 mt-1">{recipe.macros.fat}g</p>
              <p className="text-[10px] text-slate-500">Lemak</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 bg-white px-4 py-3 rounded-2xl border border-amber-100">
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#1A7F4B]" /> Persiapan: {recipe.prepTime}
            </span>
            <span>•</span>
            <span>Masak: {recipe.cookTime}</span>
          </div>

          {/* Ingredients */}
          <div>
            <h3 className="font-extrabold text-slate-900 mb-2.5">Bahan & Harga per Porsi</h3>
            <div className="space-y-2">
              {detailedIngredients.map((ing, i) => {
                const isOwned = ing.pantryKey && pantryOwned.includes(ing.pantryKey);
                return (
                  <div
                    key={i}
                    className="bg-white p-3 rounded-2xl border border-amber-100 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-800">{ing.label}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        {isOwned && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Sudah ada di dapur
                          </span>
                        )}
                        {ing.promoActive && (
                          <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                            Harga Promo Aktif
                          </span>
                        )}
                      </div>
                    </div>
                    <p
                      className={`text-sm font-extrabold ${
                        isOwned ? 'line-through text-slate-400' : 'text-[#1A7F4B]'
                      }`}
                    >
                      {formatRupiah(ing.itemCost)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Steps */}
          <div>
            <h3 className="font-extrabold text-slate-900 mb-2.5">Cara Membuat</h3>
            <ol className="space-y-2.5">
              {recipe.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="bg-white p-3.5 rounded-2xl border border-amber-100 flex gap-3 text-sm text-slate-700"
                >
                  <span className="w-6 h-6 rounded-full bg-[#FFB800] text-slate-900 font-extrabold text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-white border-t border-amber-100 flex gap-2.5">
          {onSwapRecipe && (
            <button
              onClick={handleQuickSwap}
              className="flex-1 py-3 rounded-2xl border-2 border-[#1A7F4B] text-[#1A7F4B] font-extrabold text-sm flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" /> Ganti Resep
            </button>
          )}
          <button
            onClick={() => {
              onAddToShopping(recipe);
              onClose();
            }}
            className="flex-1 py-3 rounded-2xl bg-[#1A7F4B] text-white font-extrabold text-sm flex items-center justify-center gap-1.5"
          >
            <ShoppingCart className="w-4 h-4" /> Tambah Belanja
          </button>
        </div>
      </div>
    </div>
  );
}