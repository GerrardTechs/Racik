import json
import re
import zipfile
import pandas as pd

INPUT_ZIP = "scripts/Indonesian_Food_Recipes.csv.zip"
CSV_INSIDE_ZIP = "Indonesian_Food_Recipes.csv"
OUTPUT_JSON = "src/data/recipes.json"
PER_CATEGORY_LIMIT = 30  # 30 x 8 kategori = 240 resep (ubah jadi None jika ingin semua 10.470 resep)

NON_HALAL_KW = ["babi", "pork", "bacon", "lard", "ham", "samcan", "mirin", "arak", "sake", "angciu", "wine", "rum"]

REGION_RULES = [
    ("Jepang", "Internasional", r"\b(?:teriyaki|katsu|yakiniku|karage|karaage|ramen|udon|sushi|tamago|gyudon|oyakodon|tempura|shoyu|miso|jepang)\b"),
    ("Korea", "Internasional", r"\b(?:korea|korean|bulgogi|kimchi|gochujang|tteokbokki|bibimbap|dakgalbi|japchae|yangnyeom)\b"),
    ("Chinese / Oriental", "Internasional", r"\b(?:kungpao|kung pao|capcay|fuyunghai|sapo|kwetiau|dimsum|koloke|asam manis|lada hitam|oriental|chinese|hainam|hainan)\b"),
    ("Western", "Internasional", r"\b(?:steak|pasta|spaghetti|carbonara|bolognese|taco|burger|sandwich|omelet|omelette|scramble|bbq|barbeque|salad|lasagna|pizza|creamy|garlic butter|butter garlic)\b"),
    ("Timur Tengah & India", "Internasional", r"\b(?:kari|curry|briyani|biryani|kebuli|kabsah|mandhi|tikka|masala|shawarma|kebab)\b"),
    ("Sumatera", "Indonesia", r"\b(?:padang|minang|rendang|balado|palembang|pempek|pindang|lampung|seruit|aceh|medan|batak|arsik|gulai|kalio|dendeng)\b"),
    ("Jawa", "Indonesia", r"\b(?:jawa|solo|jogja|yogya|surabaya|madura|semarang|gudeg|rawon|pecel|bacem|opor|semur|garang asem|tongseng|tengkleng|soto lamongan|penyet|geprek|mangut|oseng)\b"),
    ("Sunda & Betawi", "Indonesia", r"\b(?:sunda|bandung|betawi|jakarta|karedok|lotek|pepes|soto betawi|semur betawi|asinan|seblak|tutug oncom)\b"),
    ("Sulawesi", "Indonesia", r"\b(?:manado|makassar|woku|rica|cakalang|coto|konro|pallubasa|dabu|paniki|tinutuan)\b"),
    ("Bali & Nusa Tenggara", "Indonesia", r"\b(?:bali|betutu|matah|lilit|taliwang|lombok|plecing|sei|kupang)\b"),
]

ALLERGEN_MAP = {
    "Kacang": ["kacang", "peanut", "almond", "mede", "kenari", "wijen"],
    "Seafood": ["udang", "cumi", "ikan", "kerang", "kepiting", "teri", "tongkol", "tuna", "salmon", "patin", "lele", "ebi"],
    "Telur": ["telur", "telor", "mayones", "mayonaise"],
    "Susu": ["susu", "keju", "cheddar", "mozarella", "mentega", "butter", "krim", "cream", "yogurt"],
    "Gluten": ["terigu", "roti", "mie", "mi ", "pasta", "spaghetti", "makaroni", "tortilla", "tepung roti", "panir"],
}

AVOID_MAP = {
    "Petai": ["petai", "pete"],
    "Jengkol": ["jengkol"],
    "Daun Ketumbar": ["daun ketumbar", "cilantro"],
    "Terasi": ["terasi", "belacan"],
    "Pedas Ekstrem": ["cabai rawit", "cabe rawit", "boncabe", "rica-rica", "geprek", "seblak", "mercon"],
    "Santan": ["santan", "kara"],
}

PANTRY_MAP = {
    "Telur": ["telur", "telor"],
    "Kentang": ["kentang"],
    "Wortel": ["wortel"],
    "Beras": ["beras", "nasi"],
    "Minyak Goreng": ["minyak goreng", "minyak sayur", "minyak"],
    "Bawang Merah/Putih": ["bawang merah", "bawang putih"],
    "Cabai": ["cabai", "cabe"],
    "Kecap Manis": ["kecap manis"],
    "Saos Tiram": ["saus tiram", "saori", "saos tiram"],
}

# Base harga per 2 porsi berdasarkan kategori protein (Bandar Lampung, Des 2026)
CATEGORY_BASE_COST = {
    "sapi": 48000,
    "kambing": 52000,
    "udang": 40000,
    "ikan": 27000,
    "ayam": 29000,
    "telur": 18000,
    "tempe": 14000,
    "tahu": 14000,
}

CATEGORY_GRADIENT = {
    "ayam": "from-orange-400 to-amber-600",
    "sapi": "from-red-500 to-rose-800",
    "kambing": "from-amber-700 to-stone-800",
    "udang": "from-rose-400 to-orange-600",
    "ikan": "from-sky-500 to-teal-700",
    "telur": "from-yellow-400 to-amber-600",
    "tempe": "from-amber-500 to-yellow-700",
    "tahu": "from-emerald-400 to-teal-600",
}

def clean_title(text):
    t = re.sub(r"#\S+", "", str(text))
    t = re.sub(r"[^\w\s\-\(\)&/,.\']", "", t)
    t = re.sub(r"\s+", " ", t).strip(" .-")
    return t[:1].upper() + t[1:] if t else ""

def parse_ingredients(raw_ing, total_cost):
    parts = [p.strip(" -•\t") for p in str(raw_ing).split("--") if len(p.strip(" -•\t")) > 1]
    if not parts:
        return []
    avg_price = max(1000, round(total_cost / len(parts)))
    result = []
    for p in parts:
        p_low = p.lower()
        pantry_key = next((k for k, kws in PANTRY_MAP.items() if any(kw in p_low for kw in kws)), None)
        result.append({
            "name": p,
            "qty": "sesuai resep",
            "price": avg_price,
            "pantryKey": pantry_key,
        })
    return result

def parse_steps(raw_steps):
    lines = [l.strip() for l in re.split(r"\r?\n", str(raw_steps)) if l.strip()]
    cleaned = []
    for line in lines:
        # Hapus nomor bawaan Cookpad seperti "1) ", "2. ", "Langkah 1:"
        step = re.sub(r"^(?:langkah\s*)?\d+\s*[\)\.\-:]\s*", "", line, flags=re.IGNORECASE).strip()
        if len(step) > 3:
            cleaned.append(step)
    return cleaned

def detect_region(title, ing_cleaned):
    combined = f"{title} {ing_cleaned}".lower()
    for sub_region, group, pattern in REGION_RULES:
        if re.search(pattern, combined):
            return group, sub_region
    return "Indonesia", "Nusantara Umum"

def detect_tools(steps_lower):
    tools = []
    if any(k in steps_lower for k in ["oven", "panggang suhu"]):
        tools.append("Oven")
    if "air fryer" in steps_lower:
        tools.append("Air Fryer")
    if "microwave" in steps_lower:
        tools.append("Microwave")
    if any(k in steps_lower for k in ["blender", "chopper"]):
        tools.append("Blender")
    if any(k in steps_lower for k in ["rice cooker", "magicom", "magic com"]):
        tools.append("Rice Cooker")
    if not tools or any(k in steps_lower for k in ["tumis", "goreng", "rebus", "kukus", "wajan", "panci", "api"]):
        tools.append("Kompor")
    return list(set(tools))

def main():
    with zipfile.ZipFile(INPUT_ZIP, "r") as z:
        with z.open(CSV_INSIDE_ZIP) as f:
            df = pd.read_csv(f)

    # Deduplikasi pakai Title Cleaned, pertahankan yang paling banyak Loves
    df["clean_key"] = df["Title Cleaned"].fillna(df["Title"]).str.lower().str.strip()
    df = df.sort_values("Loves", ascending=False).drop_duplicates(subset=["clean_key"])

    # Filter resep yang realistis dimasak rumahan (3-18 bahan, minimal 2 langkah)
    df = df[(df["Total Ingredients"] >= 3) & (df["Total Ingredients"] <= 18) & (df["Total Steps"] >= 2)]

    # Ambil seimbang per kategori protein
    if PER_CATEGORY_LIMIT:
        df = df.groupby("Category", group_keys=False).head(PER_CATEGORY_LIMIT)

    recipes = []
    for idx, row in df.iterrows():
        title = clean_title(row["Title"])
        if len(title) < 3:
            continue

        cat = str(row["Category"]).lower().strip()
        ing_cleaned = str(row["Ingredients Cleaned"]).lower()
        steps_list = parse_steps(row["Steps"])
        if len(steps_list) < 2:
            continue

        steps_lower = " ".join(steps_list).lower()
        full_text = f"{title.lower()} {ing_cleaned} {steps_lower}"

        # Deteksi atribut personalisasi
        is_halal = not any(k in full_text for k in NON_HALAL_KW)
        allergens = [tag for tag, kws in ALLERGEN_MAP.items() if any(kw in ing_cleaned for kw in kws)]
        if cat in ["udang", "ikan"] and "Seafood" not in allergens:
            allergens.append("Seafood")
        if cat == "telur" and "Telur" not in allergens:
            allergens.append("Telur")

        avoid_tags = [tag for tag, kws in AVOID_MAP.items() if any(kw in full_text for kw in kws)]
        pantry_keys = [tag for tag, kws in PANTRY_MAP.items() if any(kw in ing_cleaned for kw in kws)]
        tools = detect_tools(steps_lower)
        region_group, region = detect_region(title, ing_cleaned)

        base_cost = CATEGORY_BASE_COST.get(cat, 22000)
        est_cost = base_cost + min(int(row["Total Ingredients"]), 12) * 800

        # Klasifikasi mealTypes, vibes, diets
        t_low = title.lower()
        if cat == "telur" or any(k in t_low for k in ["bubur", "omelet", "dadar", "ceplok", "orak", "nasi goreng", "roti", "sandwich"]):
            meal_types = ["Sarapan", "Makan Malam"]
        elif int(row["Total Steps"]) <= 4 and est_cost <= 24000:
            meal_types = ["Sarapan", "Makan Siang"]
        else:
            meal_types = ["Makan Siang", "Makan Malam"]

        vibes = ["Masakan Rumahan"]
        if int(row["Total Steps"]) <= 4 and int(row["Total Ingredients"]) <= 9:
            vibes.append("Cepat & Praktis (<15 mnt)")
        if est_cost <= 25000:
            vibes.append("Hemat Maksimal")
        if "Santan" not in avoid_tags and "goreng" not in t_low:
            vibes.append("Sehat & Ringan")

        diets = ["Tanpa Pantangan"]
        if cat in ["ayam", "sapi", "kambing", "ikan", "udang", "telur", "tempe", "tahu"]:
            diets.append("Tinggi Protein")
        if not any(k in ing_cleaned for k in ["beras", "nasi", "mie", "terigu", "kentang"]):
            diets.append("Rendah Karbo")

        recipes.append({
            "id": f"idn-{idx}",
            "name": title,
            "category": cat,
            "regionGroup": region_group,
            "region": region,
            "mealTypes": meal_types,
            "isHalal": is_halal,
            "allergens": allergens,
            "avoidTags": avoid_tags,
            "requiredTools": tools,
            "vibes": vibes,
            "diets": diets,
            "pantryKeys": pantry_keys,
            "kcal": 440 if cat in ["sapi", "kambing"] else 350 if cat in ["ayam", "ikan", "udang"] else 290,
            "protein": 32 if cat in ["ayam", "sapi", "kambing", "ikan", "udang"] else 18,
            "carbs": 14 if "Rendah Karbo" in diets else 36,
            "fat": 18 if "Santan" in avoid_tags else 12,
            "prepTime": 10,
            "cookTime": min(45, max(10, int(row["Total Steps"]) * 5)),
            "cost": est_cost,
            "loves": int(row["Loves"]),
            "localizationNote": f"Masakan {region} • Kategori {cat.capitalize()}",
            "image": "",
            "fallbackGradient": CATEGORY_GRADIENT.get(cat, "from-emerald-500 to-teal-700"),
            "ingredients": parse_ingredients(row["Ingredients"], est_cost),
            "steps": steps_list,
        })

    with open(OUTPUT_JSON, "w", encoding="utf-8") as out:
        json.dump(recipes, out, ensure_ascii=False, indent=2)

    print(f"Selesai! {len(recipes)} resep tersimpan di {OUTPUT_JSON}")

if __name__ == "__main__":
    main()