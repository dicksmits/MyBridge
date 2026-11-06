import os

# Mapping van diverse benamingen naar gestandaardiseerde waarden en kleuren
suits_map = {
    'C': 'clubs', 'kreuz': 'clubs', 'clubs': 'clubs', 'trefle': 'clubs', 'klaveren': 'clubs',
    'D': 'diamonds', 'karo': 'diamonds', 'diamonds': 'diamonds', 'carreau': 'diamonds', 'ruiten': 'diamonds',
    'H': 'hearts', 'herz': 'hearts', 'hearts': 'hearts', 'coeur': 'hearts', 'harten': 'hearts',
    'S': 'spades', 'pik': 'spades', 'spades': 'spades', 'pique': 'spades', 'schoppen': 'spades'
}

values_map = {
    '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9', '10': '10',
    'A': 'ace', 'ass': 'ace', 'ace': 'ace', 'as': 'ace',
    'B': 'jack', 'bube': 'jack', 'jack': 'jack', 'valet': 'jack', 'boer': 'jack',
    'D': 'queen', 'dame': 'queen', 'queen': 'queen', 'vrouw': 'queen', 'Q': 'queen',
    'K': 'king', 'koenig': 'king', 'king': 'king', 'roi': 'king', 'heer': 'king', 'R': 'king', 'V': 'jack' # V in Frans is Valet
}

def normalize_filename(filename):
    name, ext = os.path.splitext(filename)
    if ext.lower() != '.svg':
        return None
    
    parts = name.lower().split('_')
    
    # Probeer te parren op basis van bekende structuren
    suit = None
    value = None
    
    for part in parts:
        if part in suits_map:
            suit = suits_map[part]
        if part in values_map:
            value = values_map[part]
            
    # Specifieke afhandeling voor Duitse/Franse/Engelse afwijkendenamen
    if not suit or not value:
        if 'herz' in name or 'hearts' in name or 'coeur' in name or 'harten' in name:
            suit = 'hearts'
        elif 'karo' in name or 'diamonds' in name or 'carreau' in name or 'ruiten' in name:
            suit = 'diamonds'
        elif 'kreuz' in name or 'clubs' in name or 'trefle' in name or 'klaveren' in name:
            suit = 'clubs'
        elif 'pik' in name or 'spades' in name or 'pique' in name or 'schoppen' in name:
            suit = 'spades'
            
        for v_key, v_val in values_map.items():
            if v_key in parts or any(v_key in p for p in parts):
                value = v_val
                break
                
    if suit and value:
        return f"{suit}_{value}.svg"
    return None

base_cards_dir = 'cards'
for set_name in os.listdir(base_cards_dir):
    set_path = os.path.join(base_cards_dir, set_name)
    if os.path.isdir(set_path):
        for lang in os.listdir(set_path):
            lang_path = os.path.join(set_path, lang)
            if os.path.isdir(lang_path):
                print(val := f"Normaliseren van set: {set_name}/{lang}")
                for filename in os.listdir(lang_path):
                    old_file = os.path.join(lang_path, filename)
                    if os.path.isfile(old_file):
                        new_name = normalize_filename(filename)
                        if new_name:
                            new_file = os.path.join(lang_path, new_name)
                            if old_file != new_file:
                                os.rename(old_file, new_file)

print("Normalisatie van kaart-assets voltooid!")
