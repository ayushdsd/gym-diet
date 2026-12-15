"""
Common Indian (and gym) foods with macros per serving.

Values are typical home-style estimates per serving, rounded to whole grams,
based on IFCT 2017 ingredient values and standard home recipes. Restaurant
versions usually have more oil. Calories are always worked out from macros
(4/4/9) so they match the rest of the app.

Each row: id, name, aliases (Hindi / Hinglish / spellings), unit, grams per
unit, protein, carbs, fats (grams per unit), veg, category.
"""
from __future__ import annotations

from typing import TypedDict

# fmt: off
_ROWS = [
    # --- Breads ---
    ("roti", "Roti / chapati", "chapati,chapatti,phulka,fulka,rotis,rotiyan,roti", "roti", 40, 3, 18, 1, True, "breads"),
    ("roti_ghee", "Roti with ghee", "ghee roti,chupri roti,butter roti", "roti", 45, 3, 18, 5, True, "breads"),
    ("tandoori_roti", "Tandoori roti", "tandoori", "roti", 60, 5, 30, 1, True, "breads"),
    ("paratha_plain", "Plain paratha", "paratha,parantha,parotha,lachha paratha", "paratha", 80, 5, 32, 9, True, "breads"),
    ("aloo_paratha", "Aloo paratha", "aloo parantha,alu paratha", "paratha", 130, 6, 40, 12, True, "breads"),
    ("paneer_paratha", "Paneer paratha", "paneer parantha", "paratha", 130, 11, 34, 14, True, "breads"),
    ("gobi_paratha", "Gobi paratha", "gobhi paratha", "paratha", 120, 5, 36, 11, True, "breads"),
    ("missi_roti", "Missi roti", "besan roti", "roti", 60, 6, 24, 4, True, "breads"),
    ("makki_roti", "Makki ki roti", "makki roti,makke di roti", "roti", 70, 4, 34, 6, True, "breads"),
    ("bajra_roti", "Bajra roti", "bajre ki roti", "roti", 60, 4, 30, 3, True, "breads"),
    ("naan", "Naan", "plain naan", "naan", 90, 8, 45, 5, True, "breads"),
    ("butter_naan", "Butter naan", "butter nan", "naan", 100, 8, 46, 10, True, "breads"),
    ("puri", "Puri", "poori,pooris,puris", "puri", 25, 2, 10, 5, True, "breads"),
    ("bhatura", "Bhatura", "bhature,bhatoora", "bhatura", 80, 6, 34, 12, True, "breads"),
    ("bread_slice", "Bread slice (white)", "bread,white bread,slice", "slice", 25, 2, 12, 1, True, "breads"),
    ("brown_bread", "Brown bread slice", "brown bread,whole wheat bread,atta bread", "slice", 27, 3, 11, 1, True, "breads"),
    # --- Rice and grains ---
    ("rice", "Steamed rice", "chawal,chaawal,plain rice,white rice,bhaat,bhat,rice", "katori", 150, 4, 42, 0, True, "rice"),
    ("brown_rice", "Brown rice", "brown chawal", "katori", 150, 4, 37, 1, True, "rice"),
    ("jeera_rice", "Jeera rice", "jeera chawal", "katori", 150, 4, 42, 5, True, "rice"),
    ("veg_pulao", "Veg pulao", "pulao,pulav", "katori", 150, 5, 38, 6, True, "rice"),
    ("veg_biryani", "Veg biryani", "veg biryani", "plate", 250, 9, 70, 14, True, "rice"),
    ("chicken_biryani", "Chicken biryani", "biryani,biriyani,chicken biriyani", "plate", 300, 25, 70, 18, False, "rice"),
    ("mutton_biryani", "Mutton biryani", "mutton biriyani", "plate", 300, 24, 68, 24, False, "rice"),
    ("khichdi", "Khichdi", "khichri,dal khichdi", "katori", 200, 8, 40, 5, True, "rice"),
    ("curd_rice", "Curd rice", "dahi chawal,thayir sadam", "katori", 200, 6, 36, 6, True, "rice"),
    ("lemon_rice", "Lemon rice", "chitranna", "katori", 150, 4, 40, 7, True, "rice"),
    ("poha", "Poha", "pohe,aval", "plate", 150, 4, 40, 7, True, "rice"),
    ("upma", "Upma", "rava upma,suji upma", "plate", 200, 6, 38, 9, True, "rice"),
    ("oats", "Oats (cooked with water)", "oatmeal,daliya oats", "katori", 40, 5, 27, 3, True, "rice"),
    ("oats_milk", "Oats with milk", "oats milk,milk oats", "katori", 40, 11, 37, 8, True, "rice"),
    ("daliya", "Daliya (sweet, with milk)", "dalia,broken wheat", "katori", 200, 8, 36, 5, True, "rice"),
    ("quinoa", "Quinoa (cooked)", "quinoa", "katori", 150, 6, 32, 3, True, "rice"),
    ("cornflakes_milk", "Cornflakes with milk", "cornflakes,cereal,muesli", "katori", 230, 9, 45, 5, True, "rice"),
    # --- Dals and legumes ---
    ("dal", "Dal (toor / moong / masoor)", "daal,dal tadka,toor dal,arhar dal,moong dal,masoor dal,yellow dal,dal fry", "katori", 150, 7, 18, 4, True, "dals"),
    ("dal_makhani", "Dal makhani", "dal makhni,maa ki dal,kaali dal", "katori", 150, 8, 20, 12, True, "dals"),
    ("rajma", "Rajma", "rajma curry,kidney beans", "katori", 150, 8, 22, 5, True, "dals"),
    ("chole", "Chole", "chana masala,chhole,chickpea curry,choley", "katori", 150, 8, 24, 7, True, "dals"),
    ("kala_chana", "Kala chana (boiled)", "black chana,boiled chana,chana", "katori", 100, 9, 27, 3, True, "dals"),
    ("sprouts", "Moong sprouts", "sprouts,ankurit moong,sprout salad", "katori", 100, 7, 15, 1, True, "dals"),
    ("sambar", "Sambar", "sambhar", "katori", 150, 5, 15, 4, True, "dals"),
    ("kadhi", "Kadhi", "kadhi pakora,punjabi kadhi", "katori", 150, 5, 12, 8, True, "dals"),
    ("soya_chunks", "Soya chunks (cooked curry)", "soya,soyabean chunks,nutrela,soya chunk", "katori", 150, 17, 15, 6, True, "dals"),
    ("soya_chunks_dry", "Soya chunks (dry, 50 g)", "raw soya chunks,dry soya", "serving", 50, 26, 17, 0, True, "dals"),
    ("besan_chilla", "Besan chilla", "chilla,cheela,besan cheela", "chilla", 80, 7, 14, 5, True, "dals"),
    ("moong_chilla", "Moong dal chilla", "moong cheela,pesarattu", "chilla", 80, 8, 14, 4, True, "dals"),
    ("peanuts", "Peanuts (30 g)", "moongfali,mungfali,groundnuts", "handful", 30, 8, 5, 15, True, "dals"),
    ("roasted_chana", "Roasted chana (30 g)", "bhuna chana,bhune chane", "handful", 30, 6, 17, 2, True, "dals"),
    # --- Vegetables / sabzi ---
    ("mixed_veg", "Mixed veg sabzi", "sabzi,sabji,subzi,mix veg,veg curry", "katori", 150, 4, 14, 7, True, "veg"),
    ("aloo_sabzi", "Aloo sabzi", "aloo,alu sabji,aloo ki sabzi,potato curry", "katori", 150, 3, 24, 8, True, "veg"),
    ("aloo_gobi", "Aloo gobi", "aloo gobhi,gobi aloo", "katori", 150, 4, 18, 8, True, "veg"),
    ("bhindi", "Bhindi sabzi", "bhindi fry,okra,lady finger", "katori", 150, 3, 12, 9, True, "veg"),
    ("palak_paneer", "Palak paneer", "saag paneer", "katori", 150, 11, 9, 16, True, "veg"),
    ("paneer_butter_masala", "Paneer butter masala", "shahi paneer,paneer makhani,butter paneer", "katori", 150, 12, 12, 24, True, "veg"),
    ("kadai_paneer", "Kadai paneer", "paneer sabzi,matar paneer,paneer curry", "katori", 150, 13, 10, 18, True, "veg"),
    ("paneer_bhurji", "Paneer bhurji", "paneer bhurji", "katori", 120, 18, 6, 22, True, "veg"),
    ("baingan_bharta", "Baingan bharta", "bharta,brinjal", "katori", 150, 3, 12, 8, True, "veg"),
    ("lauki", "Lauki / tori sabzi", "lauki,ghiya,tori,tinda,bottle gourd", "katori", 150, 2, 9, 5, True, "veg"),
    ("sarson_saag", "Sarson ka saag", "saag,sarson saag", "katori", 150, 5, 10, 9, True, "veg"),
    ("mushroom_masala", "Mushroom masala", "mushroom,mushroom curry", "katori", 150, 5, 10, 9, True, "veg"),
    ("salad", "Green salad", "salad,kachumber,cucumber salad", "plate", 100, 1, 6, 0, True, "veg"),
    # --- Dairy ---
    ("paneer_raw", "Paneer (100 g)", "paneer,cottage cheese,raw paneer", "100 g", 100, 18, 3, 21, True, "dairy"),
    ("low_fat_paneer", "Low-fat paneer (100 g)", "low fat paneer,skimmed paneer", "100 g", 100, 22, 4, 8, True, "dairy"),
    ("tofu", "Tofu (100 g)", "tofu", "100 g", 100, 12, 3, 6, True, "dairy"),
    ("milk", "Milk (toned)", "doodh,toned milk,milk", "glass", 250, 8, 12, 8, True, "dairy"),
    ("milk_full", "Milk (full cream)", "full cream milk,buffalo milk,bhains ka doodh", "glass", 250, 8, 12, 15, True, "dairy"),
    ("milk_skim", "Milk (double toned / skimmed)", "skimmed milk,skim milk,double toned milk", "glass", 250, 8, 12, 4, True, "dairy"),
    ("curd", "Curd / dahi", "dahi,yogurt,yoghurt,curd", "katori", 150, 5, 7, 6, True, "dairy"),
    ("greek_yogurt", "Greek yogurt", "hung curd,greek yoghurt", "cup", 150, 15, 6, 4, True, "dairy"),
    ("raita", "Raita", "boondi raita,cucumber raita", "katori", 150, 5, 9, 5, True, "dairy"),
    ("lassi_sweet", "Sweet lassi", "lassi,meethi lassi", "glass", 250, 7, 35, 7, True, "dairy"),
    ("chaas", "Chaas / buttermilk", "chhach,chaach,buttermilk,mattha", "glass", 250, 3, 5, 2, True, "dairy"),
    ("cheese_slice", "Cheese slice", "cheese", "slice", 20, 4, 1, 5, True, "dairy"),
    ("ghee", "Ghee (1 tsp)", "desi ghee", "tsp", 5, 0, 0, 5, True, "dairy"),
    ("butter", "Butter (1 tsp)", "makhan,amul butter", "tsp", 5, 0, 0, 4, True, "dairy"),
    # --- Eggs, meat, fish ---
    ("egg_whole", "Whole egg (boiled)", "egg,anda,ande,boiled egg,eggs,boiled eggs", "egg", 50, 6, 0, 5, False, "protein"),
    ("egg_white", "Egg white", "egg whites,safedi,white of egg", "egg", 33, 4, 0, 0, False, "protein"),
    ("omelette", "Omelette (2 eggs)", "omelet,omlet,anda omelette,masala omelette", "omelette", 120, 13, 2, 15, False, "protein"),
    ("egg_bhurji", "Egg bhurji (2 eggs)", "anda bhurji,scrambled eggs", "plate", 120, 13, 4, 14, False, "protein"),
    ("egg_curry", "Egg curry (2 eggs)", "anda curry", "katori", 200, 14, 8, 18, False, "protein"),
    ("chicken_breast", "Chicken breast (100 g cooked)", "chicken breast,grilled chicken,boiled chicken", "100 g", 100, 31, 0, 4, False, "protein"),
    ("chicken_curry", "Chicken curry", "chicken,chicken masala,home style chicken", "katori", 150, 20, 6, 14, False, "protein"),
    ("butter_chicken", "Butter chicken", "murgh makhani,butter chicken", "katori", 150, 18, 8, 20, False, "protein"),
    ("tandoori_chicken", "Tandoori chicken", "tandoori,chicken tikka", "piece", 100, 25, 3, 8, False, "protein"),
    ("chicken_tikka", "Chicken tikka (6 pieces)", "tikka", "plate", 150, 33, 5, 10, False, "protein"),
    ("mutton_curry", "Mutton curry", "mutton,goat curry,rogan josh", "katori", 150, 18, 5, 20, False, "protein"),
    ("fish_curry", "Fish curry", "machli,machhi,fish", "katori", 150, 18, 6, 10, False, "protein"),
    ("fish_fry", "Fish fry", "fried fish,fish tawa fry", "piece", 100, 20, 6, 12, False, "protein"),
    ("prawns_curry", "Prawn curry", "jhinga,prawns,shrimp", "katori", 150, 18, 6, 9, False, "protein"),
    ("keema", "Chicken keema", "keema,kheema,mince", "katori", 150, 22, 6, 14, False, "protein"),
    # --- Supplements ---
    ("whey", "Whey protein scoop", "whey,whey shake,protein shake,protein,whey protein,scoop,protein powder", "scoop", 30, 24, 3, 1, True, "supplements"),
    ("whey_milk", "Whey shake with milk", "whey with milk,protein shake milk", "shake", 280, 32, 15, 9, True, "supplements"),
    ("protein_bar", "Protein bar", "bar,protein bar", "bar", 60, 20, 22, 7, True, "supplements"),
    ("peanut_butter", "Peanut butter (1 tbsp)", "pb,peanut butter", "tbsp", 16, 4, 3, 8, True, "supplements"),
    ("mass_gainer", "Mass gainer scoop", "gainer", "scoop", 75, 15, 55, 2, True, "supplements"),
    # --- South Indian ---
    ("idli", "Idli", "idly,idlis", "idli", 40, 2, 8, 0, True, "south"),
    ("dosa_plain", "Plain dosa", "dosa,dosai", "dosa", 100, 4, 30, 6, True, "south"),
    ("masala_dosa", "Masala dosa", "masala dosai", "dosa", 180, 6, 46, 12, True, "south"),
    ("uttapam", "Uttapam", "uthappam,onion uttapam", "uttapam", 150, 5, 34, 7, True, "south"),
    ("medu_vada", "Medu vada", "vada,vadai,wada", "vada", 50, 3, 10, 7, True, "south"),
    ("coconut_chutney", "Coconut chutney", "chutney,nariyal chutney", "tbsp", 30, 1, 2, 5, True, "south"),
    # --- Snacks and street food ---
    ("samosa", "Samosa", "samosas,samose", "samosa", 70, 4, 24, 13, True, "snacks"),
    ("kachori", "Kachori", "khasta kachori", "kachori", 60, 4, 22, 13, True, "snacks"),
    ("pakora", "Pakora (4 pieces)", "pakoda,bhajji,bhajiya,pakode", "plate", 80, 5, 18, 14, True, "snacks"),
    ("dhokla", "Dhokla (2 pieces)", "khaman,khaman dhokla", "plate", 80, 5, 18, 4, True, "snacks"),
    ("pav_bhaji", "Pav bhaji", "pav bhaaji", "plate", 300, 10, 60, 20, True, "snacks"),
    ("vada_pav", "Vada pav", "wada pav,vadapav", "piece", 130, 6, 40, 12, True, "snacks"),
    ("chole_bhature", "Chole bhature", "chole bhatura", "plate", 350, 18, 90, 35, True, "snacks"),
    ("maggi", "Maggi / instant noodles", "maggi,noodles,instant noodles", "packet", 70, 6, 42, 14, True, "snacks"),
    ("momos_veg", "Veg momos (6)", "momos,momo,dumplings", "plate", 180, 7, 42, 8, True, "snacks"),
    ("momos_chicken", "Chicken momos (6)", "chicken momo", "plate", 180, 16, 38, 9, False, "snacks"),
    ("sandwich_veg", "Veg sandwich", "sandwich,grilled sandwich", "sandwich", 150, 7, 36, 9, True, "snacks"),
    ("bhel_puri", "Bhel puri", "bhel,bhelpuri", "plate", 100, 5, 30, 6, True, "snacks"),
    ("pani_puri", "Pani puri (6)", "golgappe,gol gappe,puchka,golgappa", "plate", 120, 4, 30, 8, True, "snacks"),
    ("namkeen", "Namkeen / bhujia (30 g)", "bhujia,mixture,namkeen", "handful", 30, 4, 14, 10, True, "snacks"),
    ("biscuits", "Biscuits (2)", "biscuit,parle g,marie", "serving", 20, 1, 15, 3, True, "snacks"),
    ("makhana", "Roasted makhana (30 g)", "makhane,fox nuts,lotus seeds", "katori", 30, 3, 20, 2, True, "snacks"),
    ("almonds", "Almonds (10)", "badam,almond", "handful", 12, 3, 3, 6, True, "snacks"),
    ("mixed_nuts", "Mixed nuts (30 g)", "dry fruits,nuts,kaju,cashew,walnut,akhrot", "handful", 30, 5, 7, 16, True, "snacks"),
    # --- Fruit ---
    ("banana", "Banana", "kela,kele,bananas", "banana", 120, 1, 27, 0, True, "fruit"),
    ("apple", "Apple", "seb,apples", "apple", 180, 0, 25, 0, True, "fruit"),
    ("orange", "Orange", "santra,narangi,kinnow", "orange", 150, 1, 15, 0, True, "fruit"),
    ("papaya", "Papaya", "papita", "katori", 150, 1, 16, 0, True, "fruit"),
    ("mango", "Mango", "aam", "mango", 200, 2, 34, 1, True, "fruit"),
    ("guava", "Guava", "amrood", "guava", 150, 4, 21, 1, True, "fruit"),
    ("watermelon", "Watermelon", "tarbooz,tarbuz", "katori", 200, 1, 15, 0, True, "fruit"),
    ("grapes", "Grapes", "angoor", "katori", 100, 1, 17, 0, True, "fruit"),
    ("dates", "Dates (2)", "khajoor,khajur", "serving", 16, 0, 12, 0, True, "fruit"),
    # --- Drinks and sweets ---
    ("chai", "Chai with milk and sugar", "chai,tea,cutting chai,masala chai", "cup", 150, 2, 12, 3, True, "drinks"),
    ("coffee_milk", "Coffee with milk and sugar", "coffee,filter coffee,cold coffee", "cup", 150, 3, 12, 3, True, "drinks"),
    ("black_coffee", "Black coffee", "black coffee,americano", "cup", 200, 0, 0, 0, True, "drinks"),
    ("banana_shake", "Banana shake", "banana milkshake,shake", "glass", 300, 9, 45, 8, True, "drinks"),
    ("coconut_water", "Coconut water", "nariyal pani", "glass", 250, 1, 9, 0, True, "drinks"),
    ("soft_drink", "Soft drink (300 ml)", "coke,pepsi,cold drink,thums up,sprite", "can", 300, 0, 33, 0, True, "drinks"),
    ("fruit_juice", "Fruit juice", "juice,orange juice,mosambi juice", "glass", 250, 1, 26, 0, True, "drinks"),
    ("gulab_jamun", "Gulab jamun", "gulab jamun", "piece", 50, 2, 25, 7, True, "sweets"),
    ("rasgulla", "Rasgulla", "rosogolla,rasgulla", "piece", 50, 2, 20, 1, True, "sweets"),
    ("kheer", "Kheer", "rice kheer,payasam", "katori", 150, 6, 32, 8, True, "sweets"),
    ("halwa", "Sooji / gajar halwa", "halwa,gajar ka halwa,suji halwa", "katori", 100, 4, 36, 14, True, "sweets"),
    ("ladoo", "Ladoo", "laddu,besan ladoo,motichoor", "piece", 40, 3, 20, 9, True, "sweets"),
    ("jalebi", "Jalebi (2)", "jalebis", "serving", 50, 1, 30, 8, True, "sweets"),
    ("ice_cream", "Ice cream scoop", "icecream,ice-cream", "scoop", 65, 2, 16, 7, True, "sweets"),
    ("sugar", "Sugar (1 tsp)", "cheeni,shakkar", "tsp", 5, 0, 5, 0, True, "sweets"),
]
# fmt: on


class Food(TypedDict):
    id: str
    name: str
    aliases: list[str]
    unit: str
    grams: int
    protein: int
    carbs: int
    fats: int
    calories: int
    veg: bool
    category: str


FOODS: list[Food] = [
    {
        "id": r[0],
        "name": r[1],
        "aliases": [a.strip() for a in r[2].split(",") if a.strip()],
        "unit": r[3],
        "grams": r[4],
        "protein": r[5],
        "carbs": r[6],
        "fats": r[7],
        "calories": r[5] * 4 + r[6] * 4 + r[7] * 9,
        "veg": r[8],
        "category": r[9],
    }
    for r in _ROWS
]

FOODS_BY_ID: dict[str, Food] = {f["id"]: f for f in FOODS}
