import os
TWL_DICT_PATH = os.path.join(os.path.dirname(__file__), "twl.txt")

def load_twl_dictionary():
    try:
        with open(TWL_DICT_PATH, 'r') as f:
            return set(word.strip().upper() for word in f)
    except FileNotFoundError:
        print(f"Warning: Dictionary file not found at {TWL_DICT_PATH}")
        return set()

# Initialize the dictionary
VALID_WORDS = load_twl_dictionary()
print("AUNT" in VALID_WORDS)  # Example check
print(f"Loaded {len(VALID_WORDS)} words into the dictionary.")