import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

const MESSAGES = [
  'Cek promo minggu ini...',
  'Pilih resepmu...',
  'Hitung total belanja...',
  'Cek budget...',
  'Finalisasi rencana...',
];

export default function LoadingScreen({ onDone }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => {
        if (prev >= MESSAGES.length - 1) {
          clearInterval(interval);
          setTimeout(onDone, 500);
          return prev;
        }
        return prev + 1;
      });
    }, 650);

    return () => clearInterval(interval);
  }, [onDone]);

  return (
    <div className="min-h-screen max-w-md mx-auto bg-[#1A7F4B] text-white flex flex-col items-center justify-center p-8 text-center">
      <div className="w-20 h-20 rounded-3xl bg-[#FFB800] text-slate-900 flex items-center justify-center mb-6 animate-bounce shadow-xl">
        <Sparkles className="w-10 h-10" />
      </div>
      <h2 className="text-2xl font-extrabold mb-3">Racik AI Sedang Bekerja</h2>
      <p className="text-lg font-semibold text-amber-200 min-h-[28px] transition-all">
        {MESSAGES[index]}
      </p>
      <div className="w-56 h-2 bg-white/20 rounded-full overflow-hidden mt-8">
        <div
          className="h-full bg-[#FFB800] transition-all duration-500 rounded-full"
          style={{ width: `${((index + 1) / MESSAGES.length) * 100}%` }}
        />
      </div>
    </div>
  );
}