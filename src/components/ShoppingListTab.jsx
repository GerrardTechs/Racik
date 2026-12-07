import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Check,
  Camera,
  X,
  TrendingDown,
  Users,
} from 'lucide-react';
import { STORES } from '../data/initialData';
import { formatRupiah } from '../utils/pricingEngine';

export default function ShoppingListTab({
  shopping,
  selectedStore,
  onSubmitPriceReport,
}) {
  const [checkedIds, setCheckedIds] = useState([]);
  const [reportItem, setReportItem] = useState(null);
  const [newPrice, setNewPrice] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [toast, setToast] = useState('');

  const storeMeta = STORES.find((s) => s.id === selectedStore) || STORES[0];

  const toggleChecked = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSendReport = (e, forceThreeReports = false) => {
    e.preventDefault();
    if (!newPrice) return;
    const resultMsg = onSubmitPriceReport({
      store: selectedStore,
      product_id: reportItem.product_id,
      product_name: reportItem.product_name,
      reported_price: Number(newPrice),
      photoName: photoName || 'foto_struk_bandarlampung.jpg',
      forceThreeReports,
    });
    setReportItem(null);
    setNewPrice('');
    setPhotoName('');
    setToast(resultMsg);
    setTimeout(() => setToast(''), 4500);
  };

  return (
    <div className="space-y-4 pb-24">
      {toast && (
        <div className="p-3.5 rounded-2xl bg-[#1A7F4B] text-white text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}

      {/* Ringkasan Belanja */}
      <div className="bg-[#1A7F4B] text-white p-5 rounded-3xl shadow-md">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-bold text-emerald-100 uppercase">
            Daftar Belanja • {storeMeta.name}
          </span>
          {storeMeta.isManual ? (
            <span className="text-[10px] bg-[#FFB800] text-slate-900 font-extrabold px-2.5 py-0.5 rounded-full">
              Manual - Update tiap Senin
            </span>
          ) : (
            <span className="text-[10px] bg-white/20 text-white font-bold px-2.5 py-0.5 rounded-full">
              Auto-Sync Katalog
            </span>
          )}
        </div>

        <p className="text-3xl font-extrabold mt-1">{formatRupiah(shopping.netToPay)}</p>
        <div className="flex flex-wrap gap-3 text-xs text-emerald-100 mt-2">
          <span>Total Kotor: {formatRupiah(shopping.grossTotal)}</span>
          <span>•</span>
          <span className="text-[#FFB800] font-bold">
            Potongan Bahan Ada: -{formatRupiah(shopping.pantrySavings)}
          </span>
        </div>

        {shopping.promoSavingsTotal > 0 && (
          <div className="mt-3 bg-white/15 rounded-xl px-3 py-2 text-xs font-bold flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-[#FFB800]" />
            Kamu hemat tambahan {formatRupiah(shopping.promoSavingsTotal)} dari Promo aktif!
          </div>
        )}
      </div>

      {/* Trust Badge Global */}
      <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-2xl text-xs text-amber-900 flex gap-2.5">
        <ShieldCheck className="w-5 h-5 text-[#1A7F4B] shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">
            {storeMeta.isManual
              ? 'Terakhir dicek: Senin, 1 Des 2026 • Manual - Updated every Monday (Chandra Bandar Lampung)'
              : `Terakhir dicek: Senin, 1 Des 2026 • Sumber: Katalog ${storeMeta.name}`}
          </p>
          <p className="text-[11px] text-amber-800/80 mt-0.5">
            Harga bisa beda Rp 1.000–2.000 di toko cabang tertentu.
          </p>
        </div>
      </div>

      {/* Item Belanja */}
      <div className="space-y-3">
        {shopping.items.map((item) => {
          const isChecked = checkedIds.includes(item.id) || item.owned;
          return (
            <div
              key={item.id}
              className={`bg-white p-4 rounded-2xl border transition-all ${
                item.owned
                  ? 'border-emerald-200 bg-emerald-50/40 opacity-75'
                  : 'border-amber-100 shadow-sm'
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  onClick={() => toggleChecked(item.id)}
                  className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border-2 ${
                    isChecked
                      ? 'bg-[#1A7F4B] border-[#1A7F4B] text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isChecked && <Check className="w-4 h-4" />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p
                        className={`font-extrabold text-sm ${
                          isChecked ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {item.weeklyLabel || item.product_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.qty} × {formatRupiah(item.effectivePrice)} / {item.unit}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {item.activePromo ? (
                        <>
                          <p className="text-[11px] line-through text-slate-400">
                            {formatRupiah(item.normalSubtotal)}
                          </p>
                          <p className="text-sm font-extrabold text-red-600">
                            {formatRupiah(item.subtotal)}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm font-extrabold text-slate-900">
                          {formatRupiah(item.subtotal)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    {item.owned && (
                      <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                        Sudah Ada (Tidak Dihitung)
                      </span>
                    )}
                    {item.activePromo && (
                      <>
                        <span className="text-[10px] font-extrabold bg-red-600 text-white px-2 py-0.5 rounded-full">
                          PROMO {item.promo_type} - Berakhir {item.promo_end.slice(8)} Des
                        </span>
                        <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                          Hemat {formatRupiah(item.promoSavings)}
                        </span>
                      </>
                    )}
                    {item.expiredPromo && (
                      <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                        Promo berakhir → Harga Normal
                      </span>
                    )}
                    {item.source === 'user_report_verified' && (
                      <span className="text-[10px] font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                        Terverifikasi Pengguna
                      </span>
                    )}
                  </div>

                  {/* Verification & Report Footer */}
                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100">
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#1A7F4B]" />
                      Dikonfirmasi {item.verified_count || 12} pengguna di Bandar Lampung
                    </span>
                    <button
                      onClick={() => {
                        setReportItem(item);
                        setNewPrice(String(item.effectivePrice));
                      }}
                      className="text-[11px] font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1"
                    >
                      <AlertTriangle className="w-3 h-3" /> Harga Beda? Laporkan
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Crowdsourced Price Report */}
      {reportItem && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-extrabold text-slate-900">Laporkan Harga Beda</h3>
              <button onClick={() => setReportItem(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Produk: <b>{reportItem.product_name}</b> ({storeMeta.name})
            </p>
            <form onSubmit={(e) => handleSendReport(e, false)} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Harga Baru di Toko (Rp)</label>
                <input
                  type="number"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">
                  Foto Label Harga / Struk Belanja
                </label>
                <label className="mt-1 border-2 border-dashed border-amber-300 bg-amber-50/50 rounded-xl p-3 flex items-center justify-center gap-2 cursor-pointer text-xs font-bold text-amber-900">
                  <Camera className="w-4 h-4" />
                  <span>{photoName || 'Unggah Foto Struk / Rak'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setPhotoName(e.target.files?.[0]?.name || '')}
                  />
                </label>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#1A7F4B] text-white font-extrabold text-sm"
              >
                Kirim Laporan Harga
              </button>
              <button
                type="button"
                onClick={(e) => handleSendReport(e, true)}
                className="w-full py-2.5 rounded-xl bg-amber-100 text-amber-900 font-bold text-xs"
              >
                Demo: Simulasi 3 Pelapor Sama (Auto-Update Harga)
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}