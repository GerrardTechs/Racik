import json
import re
import time
import urllib.request
import zipfile
import pandas as pd

INPUT_ZIP = "scripts/Indonesian_Food_Recipes.csv.zip"
CSV_INSIDE_ZIP = "Indonesian_Food_Recipes.csv"
RECIPES_JSON = "src/data/recipes.json"

# Foto cadangan per kategori jika link Cookpad 404 / diblokir
FALLBACK_BY_CATEGORY = {
    "ayam": "https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=800&q=80",
    "sapi": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
    "kambing": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
    "telur": "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80",
    "udang": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
    "ikan": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
    "tahu": "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80",
    "tempe": "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80",
}

def extract_og_image(url):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            html = resp.read().decode("utf-8", errors="ignore")
        m = re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', html, re.I)
        if not m:
            m = re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']', html, re.I)
        if m:
            img_url = m.group(1).strip()
            # Abaikan logo default Cookpad jika resep tidak punya foto
            if "cookpad" in img_url and "logo" not in img_url.lower():
                return img_url
    except Exception:
        pass
    return ""

def main():
    with zipfile.ZipFile(INPUT_ZIP, "r") as z:
        with z.open(CSV_INSIDE_ZIP) as f:
            df = pd.read_csv(f, usecols=["URL"])

    with open(RECIPES_JSON, "r", encoding="utf-8") as f:
        recipes = json.load(f)

    found_real = 0
    for i, r in enumerate(recipes):
        # Lewati jika sudah punya gambar (aman jika script dijalankan ulang)
        if r.get("image"):
            continue

        img = ""
        if str(r.get("id", "")).startswith("idn-"):
            idx = int(r["id"].split("-")[1])
            if idx in df.index:
                url = str(df.loc[idx, "URL"])
                img = extract_og_image(url)

        if img:
            r["image"] = img
            found_real += 1
            status = "ASLI"
        else:
            r["image"] = FALLBACK_BY_CATEGORY.get(
                r.get("category", "ayam"),
                FALLBACK_BY_CATEGORY["ayam"],
            )
            status = "CADANGAN"

        print(f"[{i+1}/{len(recipes)}] {r['name'][:35]:35} -> {status}")

        # Simpan progres tiap 15 resep agar aman jika koneksi terputus
        if (i + 1) % 15 == 0:
            with open(RECIPES_JSON, "w", encoding="utf-8") as out:
                json.dump(recipes, out, ensure_ascii=False, indent=2)

        time.sleep(0.4)  # Jeda sopan agar tidak kena rate-limit

    with open(RECIPES_JSON, "w", encoding="utf-8") as out:
        json.dump(recipes, out, ensure_ascii=False, indent=2)

    print(f"\nSelesai! Foto asli Cookpad: {found_real}/{len(recipes)}, sisanya pakai foto cadangan kategori.")

if __name__ == "__main__":
    main()