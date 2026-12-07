import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Check, Store, Users, Sparkles } from 'lucide-react';
import {
  STORES,
  DAYS,
  MEAL_TYPES,
  APPLIANCES,
  DIETS,
  VIBES,
  ALLERGIES,
  FOODS_TO_AVOID,
  PANTRY_ITEMS,
} from '../data/initialData';
import { formatRupiah } from '../utils/pricingEngine';

export default function Onboarding({ config, setConfig, onComplete }) {
  const [step, setStep] = useState(1);
  const totalSteps = 10;

  const toggleArrayItem = (key, value) => {
    setConfig((prev) => {
      const exists = prev[key].includes(value);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((i) => i !== value) : [...prev[key], value],
      };
    });
  };

  const next = () => {
    if (step < totalSteps) setStep(step + 1);
    else onComplete();
  };

  const back = () => {
    if (step > 1) setStep(step - 1);
  };

  return (
    <div className="min-h-screen bg-[#FFF9F0] flex flex-col max-w-md mx-auto shadow-xl border-x border-amber-100">
      {/* Header Progress */}
      <div className="px-5 pt-6 pb-3 bg-white/80 backdrop-blur sticky top-0 z-10 border-b border-amber-100">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={back}
            disabled={step === 1}
            className="p-2 rounded-full bg-amber-50 text-slate-700 disabled:opacity-30"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1A7F4B]">
              Racik • Langkah {step} dari {totalSteps}
            </span>
          </div>
          <div className="w-9" />
        </div>
        <div className="w-full h-2 bg-amber-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#1A7F4B] transition-all duration-300 rounded-full"
            style={{ width: `${(step / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      {/* Step Content */}
      <div className="flex-1 p-5 overflow-y-auto">
        {step === 1 && (
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Pilih Toko Belanjamu</h1>
            <p className="text-sm text-slate-600 mb-5">
              Harga & promo otomatis disesuaikan untuk wilayah <b>Bandar Lampung</b>.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {STORES.map((store) => {
                const selected = config.store === store.id;
                return (
                  <button
                    key={store.id}
                    onClick={() => setConfig({ ...config, store: store.id })}
                    className={`p-4 rounded-2xl border-2 text-left transition-all ${
                      selected
                        ? 'border-[#1A7F4B] bg-emerald-50 shadow-sm'
                        : 'border-amber-100 bg-white hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white"
                        style={{ backgroundColor: store.color }}
                      >
                        <Store className="w-4 h-4" />
                      </span>
                      {selected && <Check className="w-5 h-5 text-[#1A7F4B]" />}
                    </div>
                    <p className="font-bold text-slate-900 text-sm">{store.name}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{store.tag}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Siapa yang Makan?</h1>
            <p className="text-sm text-slate-600 mb-6">
              Takaran resep dan total belanja akan disesuaikan otomatis.
            </p>
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-amber-100 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">Dewasa</p>
                  <p className="text-xs text-slate-500">Porsi standar dewasa</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() =>
                      setConfig({ ...config, adults: Math.max(1, config.adults - 1) })
                    }
                    className="w-9 h-9 rounded-full bg-amber-100 font-bold text-lg"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-extrabold text-lg">{config.adults}</span>
                  <button
                    onClick={() => setConfig({ ...config, adults: config.adults + 1 })}
                    className="w-9 h-9 rounded-full bg-[#1A7F4B] text-white font-bold text-lg"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-amber-100 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">Anak-anak</p>
                  <p className="text-xs text-slate-500">0.5 porsi per anak</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() =>
                      setConfig({ ...config, kids: Math.max(0, config.kids - 1) })
                    }
                    className="w-9 h-9 rounded-full bg-amber-100 font-bold text-lg"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-extrabold text-lg">{config.kids}</span>
                  <button
                    onClick={() => setConfig({ ...config, kids: config.kids + 1 })}
                    className="w-9 h-9 rounded-full bg-[#1A7F4B] text-white font-bold text-lg"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                <Users className="w-5 h-5 text-[#1A7F4B]" />
                <p className="text-sm font-bold text-[#1A7F4B]">
                  {config.adults + config.kids * 0.5} Porsi per meal
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Pilih Makanan & Hari</h1>
            <p className="text-sm text-slate-600 mb-5">
              Default: Senin–Jumat untuk Sarapan, Makan Siang & Makan Malam.
            </p>
            <p className="text-xs font-bold uppercase text-slate-500 mb-2">Waktu Makan</p>
            <div className="space-y-2 mb-6">
              {MEAL_TYPES.map((meal) => {
                const checked = config.meals.includes(meal);
                return (
                  <button
                    key={meal}
                    onClick={() => toggleArrayItem('meals', meal)}
                    className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between ${
                      checked ? 'border-[#1A7F4B] bg-emerald-50' : 'border-amber-100 bg-white'
                    }`}
                  >
                    <span className="font-bold text-slate-800">{meal}</span>
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                        checked ? 'bg-[#1A7F4B] text-white' : 'bg-amber-100'
                      }`}
                    >
                      {checked && <Check className="w-4 h-4" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-bold uppercase text-slate-500 mb-2">Hari Memasak</p>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const checked = config.days.includes(day);
                return (
                  <button
                    key={day}
                    onClick={() => toggleArrayItem('days', day)}
                    className={`px-4 py-2.5 rounded-xl font-bold text-sm border-2 ${
                      checked
                        ? 'bg-[#1A7F4B] text-white border-[#1A7F4B]'
                        : 'bg-white text-slate-700 border-amber-100'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Pilih Alat Dapur</h1>
            <p className="text-sm text-slate-600 mb-5">
              Kami hanya sarankan resep yang sesuai alat dapur di rumahmu.
            </p>
            <div className="flex flex-wrap gap-2.5">
              {APPLIANCES.map((tool) => {
                const checked = config.appliances.includes(tool);
                return (
                  <button
                    key={tool}
                    onClick={() => toggleArrayItem('appliances', tool)}
                    className={`px-4 py-3 rounded-2xl font-bold text-sm border-2 transition-all ${
                      checked
                        ? 'bg-[#1A7F4B] text-white border-[#1A7F4B]'
                        : 'bg-white text-slate-700 border-amber-100'
                    }`}
                  >
                    {tool}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Preferensi Diet</h1>
            <p className="text-sm text-slate-600 mb-5">
              Mode <b>Halal Only</b> aktif otomatis untuk Indonesia.
            </p>
            <div className="space-y-3">
              {DIETS.map((diet) => (
                <button
                  key={diet}
                  onClick={() => setConfig({ ...config, diet })}
                  className={`w-full p-4 rounded-2xl border-2 text-left flex items-center justify-between ${
                    config.diet === diet
                      ? 'border-[#1A7F4B] bg-emerald-50'
                      : 'border-amber-100 bg-white'
                  }`}
                >
                  <div>
                    <p className="font-bold text-slate-900">{diet}</p>
                    {diet === 'Halal Only' && (
                      <p className="text-xs text-emerald-700">100% bahan halal lokal Indonesia</p>
                    )}
                  </div>
                  {config.diet === diet && <Check className="w-5 h-5 text-[#1A7F4B]" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Vibe Masakan Minggu Ini</h1>
            <p className="text-sm text-slate-600 mb-5">Pilih gaya menu favorit keluargamu.</p>
            <div className="space-y-3">
              {VIBES.map((vibe) => (
                <button
                  key={vibe}
                  onClick={() => setConfig({ ...config, vibe })}
                  className={`w-full p-4 rounded-2xl border-2 text-left flex items-center justify-between ${
                    config.vibe === vibe
                      ? 'border-[#1A7F4B] bg-emerald-50'
                      : 'border-amber-100 bg-white'
                  }`}
                >
                  <span className="font-bold text-slate-900">{vibe}</span>
                  {config.vibe === vibe && <Check className="w-5 h-5 text-[#1A7F4B]" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 7 && (
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Apakah Ada Alergi?</h1>
            <p className="text-sm text-slate-600 mb-5">
              Default: Tidak Ada Alergi. Pilih jika ada bahan yang harus dihindari.
            </p>
            <button
              onClick={() => setConfig({ ...config, allergies: [] })}
              className={`w-full p-4 mb-3 rounded-2xl border-2 text-left font-bold flex items-center justify-between ${
                config.allergies.length === 0
                  ? 'border-[#1A7F4B] bg-emerald-50 text-[#1A7F4B]'
                  : 'border-amber-100 bg-white text-slate-700'
              }`}
            >
              <span>Tidak Ada Alergi</span>
              {config.allergies.length === 0 && <Check className="w-5 h-5" />}
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              {ALLERGIES.map((al) => {
                const checked = config.allergies.includes(al);
                return (
                  <button
                    key={al}
                    onClick={() => toggleArrayItem('allergies', al)}
                    className={`p-3.5 rounded-2xl border-2 font-bold text-sm ${
                      checked
                        ? 'border-red-500 bg-red-50 text-red-700'
                        : 'border-amber-100 bg-white text-slate-700'
                    }`}
                  >
                    {al}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 8 && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <h1 className="text-2xl font-extrabold text-slate-900">Bahan yang Dihindari</h1>
              <button
                onClick={next}
                className="text-sm font-bold text-[#1A7F4B] underline underline-offset-4"
              >
                Lewati
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-5">
              Opsional — pilih bahan yang kurang kamu suka, atau tekan <b>Lewati</b>.
            </p>
            <div className="flex flex-wrap gap-2.5">
              {FOODS_TO_AVOID.map((food) => {
                const checked = config.avoidFoods.includes(food);
                return (
                  <button
                    key={food}
                    onClick={() => toggleArrayItem('avoidFoods', food)}
                    className={`px-4 py-2.5 rounded-2xl border-2 font-bold text-sm ${
                      checked
                        ? 'border-amber-500 bg-amber-100 text-amber-900'
                        : 'border-amber-100 bg-white text-slate-700'
                    }`}
                  >
                    {food}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 9 && (
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Bahan yang Sudah Ada</h1>
            <p className="text-sm text-slate-600 mb-5">
              Centang bahan yang sudah ada di kulkas/dapurmu — <b>otomatis dipotong</b> dari total
              belanja!
            </p>
            <div className="space-y-2.5">
              {PANTRY_ITEMS.map((item) => {
                const checked = config.pantryOwned.includes(item);
                return (
                  <button
                    key={item}
                    onClick={() => toggleArrayItem('pantryOwned', item)}
                    className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between ${
                      checked ? 'border-[#1A7F4B] bg-emerald-50' : 'border-amber-100 bg-white'
                    }`}
                  >
                    <span className="font-bold text-slate-800">{item}</span>
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                        checked ? 'bg-[#1A7F4B] text-white' : 'bg-amber-100'
                      }`}
                    >
                      {checked && <Check className="w-4 h-4" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 10 && (
          <div className="flex flex-col items-center text-center pt-4">
            <div className="w-14 h-14 rounded-2xl bg-[#FFB800]/20 text-[#1A7F4B] flex items-center justify-center mb-4">
              <Sparkles className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Budget Belanja Mingguan</h1>
            <p className="text-sm text-slate-600 mb-8">
              Geser sesuai target mingguanmu. Racik akan otomatis menyesuaikan menu agar tidak jebol!
            </p>

            <div className="w-full bg-white p-6 rounded-3xl border-2 border-emerald-100 shadow-sm mb-6">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Target Mingguan (Senin–Jumat)
              </p>
              <p className="text-4xl font-extrabold text-[#1A7F4B] mb-6">
                {formatRupiah(config.budget)}
              </p>
              <input
                type="range"
                min={150000}
                max={1500000}
                step={25000}
                value={config.budget}
                onChange={(e) => setConfig({ ...config, budget: Number(e.target.value) })}
                className="w-full accent-[#1A7F4B] h-2 bg-amber-100 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-xs font-semibold text-slate-400 mt-2">
                <span>Rp 150.000</span>
                <span>Rp 600.000</span>
                <span>Rp 1.500.000</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer CTA */}
      <div className="p-5 bg-white border-t border-amber-100">
        <button
          onClick={next}
          className="w-full py-4 rounded-2xl bg-[#1A7F4B] hover:bg-[#13633A] text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/15 transition-all"
        >
          <span>{step === totalSteps ? 'Buat Rencana Makanku' : 'Lanjut'}</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}