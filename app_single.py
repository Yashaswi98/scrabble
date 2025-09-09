from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import json

#missed a case where helLo

app = FastAPI()

# Add CORS middleware for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for simplicity; restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In app.py

# Add these imports
import os

# Path to the TWL dictionary file
TWL_DICT_PATH = os.path.join(os.path.dirname(__file__), "twl.txt")

# Load the TWL dictionary
def load_twl_dictionary():
    try:
        with open(TWL_DICT_PATH, 'r') as f:
            return set(word.strip().upper() for word in f)
    except FileNotFoundError:
        print(f"Warning: Dictionary file not found at {TWL_DICT_PATH}")
        return set()

# Initialize the dictionary
VALID_WORDS = load_twl_dictionary()
print(f"Loaded {len(VALID_WORDS)} words from TWL dictionary")

# Function to check if a word is valid
def is_valid_word(word):
    return word.upper() in VALID_WORDS

# Scrabble letter scores
LETTER_SCORES = {
    'A': 1, 'B': 3, 'C': 3, 'D': 2, 'E': 1, 'F': 4, 'G': 2, 'H': 4, 'I': 1,
    'J': 8, 'K': 5, 'L': 1, 'M': 3, 'N': 1, 'O': 1, 'P': 3, 'Q': 10, 'R': 1,
    'S': 1, 'T': 1, 'U': 1, 'V': 4, 'W': 4, 'X': 8, 'Y': 4, 'Z': 10
}

def get_special_multiplier(row: int, col: int) -> tuple[int, int]:
    """Get letter and word multipliers for a square."""
    if [row, col] in specialSquares['tripleWord']:
        return 1, 3
    elif [row, col] in specialSquares['doubleWord']:
        return 1, 2
    elif [row, col] in specialSquares['tripleLetter']:
        return 3, 1
    elif [row, col] in specialSquares['doubleLetter']:
        return 2, 1
    else:
        return 1, 1

# Define specialSquares here since it's backend
specialSquares = {
    'tripleWord': [
        [0, 0], [0, 7], [0, 14],
        [7, 0], [7, 14],
        [14, 0], [14, 7], [14, 14]
    ],
    'doubleWord': [
        [1, 1], [2, 2], [3, 3], [4, 4],
        [13, 13], [12, 12], [11, 11], [10, 10],
        [1, 13], [2, 12], [3, 11], [4, 10],
        [10, 4], [11, 3], [12, 2], [13, 1]
    ],
    'tripleLetter': [
        [1, 5], [1, 9],
        [5, 1], [5, 5], [5, 9], [5, 13],
        [9, 1], [9, 5], [9, 9], [9, 13],
        [13, 5], [13, 9]
    ],
    'doubleLetter': [
        [0, 3], [0, 11],
        [2, 6], [2, 8],
        [3, 0], [3, 7], [3, 14],
        [6, 2], [6, 6], [6, 8], [6, 12],
        [7, 3], [7, 11],
        [8, 2], [8, 6], [8, 8], [8, 12],
        [11, 0], [11, 7], [11, 14],
        [12, 6], [12, 8],
        [14, 3], [14, 11]
    ]
}

def find_words(board: list[list[str]]) -> list[str]:
    """Extract all horizontal and vertical words from the board."""
    words = []
    # Horizontal words
    for row in board:
        word = ''
        for cell in row:
            if cell:
                word += cell
            else:
                if len(word) > 1:
                    words.append(word)
                word = ''
        if len(word) > 1:
            words.append(word)
    
    # Vertical words
    for col in range(15):
        word = ''
        for row in range(15):
            cell = board[row][col]
            if cell:
                word += cell
            else:
                if len(word) > 1:
                    words.append(word)
                word = ''
        if len(word) > 1:
            words.append(word)
    
    return words

def calculate_score(board: list[list[str]]) -> int:
    """Calculate total score for all words on the board, applying multipliers."""
    total_score = 0
    
    # Score horizontal words
    for r in range(15):
        word = ''
        word_multiplier = 1
        letter_score = 0
        for c in range(15):
            cell = board[r][c]
            if cell:
                word += cell
                lm, wm = get_special_multiplier(r, c)
                letter_score += LETTER_SCORES.get(cell, 0) * lm
                word_multiplier *= wm
            else:
                if len(word) > 1:
                    total_score += letter_score * word_multiplier
                word = ''
                word_multiplier = 1
                letter_score = 0
        if len(word) > 1:
            total_score += letter_score * word_multiplier
    
    # Score vertical words
    for c in range(15):
        word = ''
        word_multiplier = 1
        letter_score = 0
        for r in range(15):
            cell = board[r][c]
            if cell:
                word += cell
                lm, wm = get_special_multiplier(r, c)
                letter_score += LETTER_SCORES.get(cell, 0) * lm
                word_multiplier *= wm
            else:
                if len(word) > 1:
                    total_score += letter_score * word_multiplier
                word = ''
                word_multiplier = 1
                letter_score = 0
        if len(word) > 1:
            total_score += letter_score * word_multiplier
    
    return total_score

def check_adjacent_to_existing(new_letters, board):
    """
    Check if any of the new letters are adjacent to existing letters on the board.
    Returns True if at least one new letter is adjacent to an existing letter.
    Returns False if none of the new letters are adjacent to existing letters.
    First play is exempt if center square is used.
    """
    # If this is the first play, check if center square is used
    existing_letters = any(board[r][c] for r in range(15) for c in range(15) 
                          if not any(nl['row'] == r and nl['col'] == c for nl in new_letters))
    
    # If no existing letters, check if center square is used
    if not existing_letters:
        print("in this")
        for letter in new_letters:
            if letter['row'] == 7 and letter['col'] == 7:
                return True
        # First play must include center square
        return False
    
    # Check if any new letter is adjacent to an existing letter
    for letter in new_letters:
        row, col = letter['row'], letter['col']
        
        # Check adjacent cells (up, down, left, right)
        adjacent_cells = [
            (row-1, col), (row+1, col), 
            (row, col-1), (row, col+1)
        ]
        
        for adj_row, adj_col in adjacent_cells:
            # Skip if out of bounds
            if not (0 <= adj_row < 15 and 0 <= adj_col < 15):
                continue
                
            # Skip if this is also a new letter
            if any(nl['row'] == adj_row and nl['col'] == adj_col for nl in new_letters):
                continue
                
            # If there's a letter in this adjacent cell
            if board[adj_row][adj_col]!='':
                return True
    
    return False

def check_proper_placement(new_letters):
        row_filled=[]
        col_filled=[]
        for x in new_letters:
            r, c = x['row'], x['col']
            row_filled.append(r)
            col_filled.append(c)
        
        if len(set(row_filled)) == 1:
            return "horizontal"
        elif len(set(col_filled)) == 1:
            return "vertical"
        return "wrong"

def check_continuity(new_letters,placement):
    if placement=="horizontal":
        row=new_letters[0]['row']
        cols=[x['col'] for x in new_letters]
        cols.sort()
        for x in range(len(cols)-1):
            if (cols[x+1]-cols[x])!=1:
                return False
        return True
    else:
        col=new_letters[0]['col']
        rows=[x['row'] for x in new_letters]
        rows.sort()
        for x in range(len(rows)-1):
            if (rows[x+1]-rows[x])!=1:
                return False
        return True

# Add these imports at the top
from datetime import datetime
import uuid

# Add these variables to store game states
game_states = {}  # Dictionary to store game states by session ID

# Update your Board model class
class Board(BaseModel):
    board: list[list[str]] = None
    boardState: list[list[str]] = None
    newLetters: list = None
    finalBoardState: list[list[str]] = None
    sessionId: str = None  # Add session ID field

# Create a new session if none exists
@app.post("/new_session")
def create_session():
    session_id = str(uuid.uuid4())
    game_states[session_id] = {
        "states": [],
        "created_at": datetime.now().isoformat(),
        "last_updated": datetime.now().isoformat()
    }
    return {"sessionId": session_id}

@app.post("/process_board")
def process_board(data: Board):
    # Use boardState if provided, otherwise use board
    # print("board state", data.boardState)
    # print("board", data.board)
    
    board = data.boardState if data.boardState is not None else data.board
    if not board:
        raise HTTPException(status_code=400, detail="No board data provided")
    
    if len(board) != 15 or any(len(row) != 15 for row in board):
        raise HTTPException(status_code=400, detail="Invalid board size")
    
    # Get or create session ID
    session_id = data.sessionId
    if not session_id:
        session_id = str(uuid.uuid4())
    
    # Initialize session if it doesn't exist
    if session_id not in game_states:
        game_states[session_id] = {
            "states": [],
            "created_at": datetime.now().isoformat(),
            "last_updated": datetime.now().isoformat()
        }
    
    # Save the current board state
    game_states[session_id]["states"].append({
        "boardState": board,
        "timestamp": datetime.now().isoformat(),
        "newLetters": data.newLetters
    })
    # print("game states",game_states)
    game_states[session_id]["last_updated"] = datetime.now().isoformat()
    
    # Process the board
    # Check whether the words are placed properly
    new_letters = game_states[session_id]["states"][-1]["newLetters"]
    # print("new letters", new_letters)

    proper_placement = check_proper_placement(new_letters)
    if proper_placement=="wrong":
        game_states[session_id]["states"].pop()  # Remove the invalid state
        return {
            "status": "invalid", 
            "score": 0,
            "sessionId": session_id,
            "stateCount": len(game_states[session_id]["states"]),
            "Message": "Letters must be placed in a straight line"
        }
    if not check_continuity(new_letters, proper_placement):
        game_states[session_id]["states"].pop()  # Remove the invalid state
        return {
            "status": "invalid", 
            "score": 0,
            "sessionId": session_id,
            "stateCount": len(game_states[session_id]["states"]),
            "Message": "Letters must be placed continuously without gaps"
        }
    
    if not check_adjacent_to_existing(new_letters, board):
        game_states[session_id]["states"].pop()  # Remove the invalid state
        return {
            "status": "invalid", 
            "score": 0,
            "sessionId": session_id,
            "stateCount": len(game_states[session_id]["states"]),
            "Message": "At least one letter must be adjacent to existing letters on the board"
        }
    words = find_words(board)
    invalid_words = [w for w in words if not is_valid_word(w)]
    
    if invalid_words:
        return {
            "status": "invalid", 
            "invalid_words": invalid_words, 
            "score": 0,
            "sessionId": session_id,
            "stateCount": len(game_states[session_id]["states"])
        }
    
    score = calculate_score(board)
    return {
        "status": "valid", 
        "words": words, 
        "score": score,
        "sessionId": session_id,
        "stateCount": len(game_states[session_id]["states"])
    }

@app.post("/end_game")
def end_game(data: Board):
    board = data.finalBoardState
    
    if not board:
        raise HTTPException(status_code=400, detail="No final board state provided")
        
    if len(board) != 15 or any(len(row) != 15 for row in board):
        raise HTTPException(status_code=400, detail="Invalid board size")
    
    # Get session ID
    session_id = data.sessionId
    if not session_id or session_id not in game_states:
        raise HTTPException(status_code=400, detail="Invalid or missing session ID")
    
    # Save the final state
    game_states[session_id]["states"].append({
        "boardState": board,
        "timestamp": datetime.now().isoformat(),
        "isFinal": True
    })
    
    game_states[session_id]["completed_at"] = datetime.now().isoformat()
    game_states[session_id]["last_updated"] = datetime.now().isoformat()
    
    words = find_words(board)
    score = calculate_score(board)
    
    # Store all the game states history for potential future analysis
    game_history = game_states[session_id]["states"]
    
    return {
        "status": "game_ended", 
        "words": words, 
        "score": score,
        "message": "Game has ended successfully",
        "stateCount": len(game_states[session_id]["states"]),
        "history": game_history  # Include the full history in the response
    }

# Add an endpoint to get game history
@app.get("/game_history/{session_id}")
def get_game_history(session_id: str):
    if session_id not in game_states:
        raise HTTPException(status_code=404, detail="Game session not found")
    
    return game_states[session_id]

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0")