from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import HTMLResponse
from fastapi import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import uuid
import os

app = FastAPI()

# Mount static folder so css/js are served
app.mount("/static", StaticFiles(directory="static"), name="static")

# Templates folder
templates = Jinja2Templates(directory="templates")

@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    # pass any variables if needed
    return templates.TemplateResponse("index.html", {"request": request})

# Add CORS middleware for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for simplicity; restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Path to the TWL dictionary file
TWL_DICT_PATH = os.path.join(os.getcwd(), "twl.txt")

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

LETTER_AVAILABILITY = {
    'A': 9, 'B': 2, 'C': 2, 'D': 4, 'E': 12, 'F': 2, 'G': 3, 'H': 2, 'I': 9,
    'J': 1, 'K': 1, 'L': 4, 'M': 2, 'N': 6, 'O': 8, 'P': 2, 'Q': 1, 'R': 6,
    'S': 4, 'T': 6, 'U': 4, 'V': 2, 'W': 2, 'X': 1, 'Y': 2, 'Z': 1
}

LETTER_AVAILABILITY_list = []
for x in LETTER_AVAILABILITY:
    for y in range(LETTER_AVAILABILITY[x]):
        LETTER_AVAILABILITY_list.append(x)
        
# Define specialSquares for the board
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

import random

# Add these functions after the existing letter definitions

def create_letter_pool():
    """Create a fresh pool of letters for a new game."""
    pool = []
    for letter, count in LETTER_AVAILABILITY.items():
        pool.extend([letter] * count)
    random.shuffle(pool)
    return pool

def draw_letters(pool: list, count: int) -> list:
    """Draw specified number of letters from the pool."""
    drawn = []
    actual_count = min(count, len(pool))
    for _ in range(actual_count):
        if pool:
            drawn.append(pool.pop())
    return drawn

def validate_player_letters(player_letters: list, played_letters: list) -> bool:
    """Check if player has all the letters they're trying to play."""
    player_letter_count = {}
    for letter in player_letters:
        player_letter_count[letter] = player_letter_count.get(letter, 0) + 1
    
    played_letter_count = {}
    for letter_data in played_letters:
        letter = letter_data['letter']
        played_letter_count[letter] = played_letter_count.get(letter, 0) + 1
    
    # Check if player has enough of each letter
    for letter, count in played_letter_count.items():
        if player_letter_count.get(letter, 0) < count:
            return False
    
    return True

def remove_played_letters(player_letters: list, played_letters: list) -> list:
    """Remove played letters from player's hand."""
    remaining_letters = player_letters.copy()
    for letter_data in played_letters:
        letter = letter_data['letter']
        if letter in remaining_letters:
            remaining_letters.remove(letter)
    return remaining_letters

def sanitize_players_data(players: list, current_player_id: str) -> list:
    """Remove letters from other players' data for privacy"""
    sanitized = []
    for player in players:
        player_copy = player.copy()
        # Only include letters for the current player
        if player["id"] != current_player_id:
            player_copy.pop("letters", None)  # Remove letters for other players
        sanitized.append(player_copy)
    return sanitized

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

def find_words(board: list[list[str]], new_letters: list[dict]=None) -> list[str]:
    """Extract all horizontal and vertical words from the board."""
    words = []
    # Horizontal words
    for r, row in enumerate(board):
        word = ''
        positions = []
        for c, cell in enumerate(row):
            if cell:
                word += cell
                positions.append([r, c])
            else:
                if len(word) > 1:
                    words.append([word, positions.copy()])
                word = ''
                positions = []
        if len(word) > 1:
            words.append([word, positions.copy()])
    
    # Vertical words
    for c in range(15):
        word = ''
        positions = []
        for r in range(15):
            cell = board[r][c]
            if cell:
                word += cell
                positions.append([r, c])
            else:
                if len(word) > 1:
                    words.append([word, positions.copy()])
                word = ''
                positions = []
        if len(word) > 1:
            words.append([word, positions.copy()])
    print("words in function",words)
    new_letter_tuple = [[letter['row'], letter['col']] for letter in new_letters]
    print("new letter tuple",new_letter_tuple)
    new_words = [word[0] for word in words if any(position in new_letter_tuple for position in word[1])]
    new_tuple = [word[1] for word in words if any(position in new_letter_tuple for position in word[1])]
    print(f"new words in function after new letters {new_words}")
    return new_words,new_tuple

def calculate_score(board: list[list[str]], word_row_cols: list[list], new_letters: list[dict]) -> int:
    """Calculate total score for specific words based on their coordinates, applying multipliers only to new letters."""
    total_score = 0
    
    # Create a set of new letter positions for quick lookup
    new_letter_positions = {(letter['row'], letter['col']) for letter in new_letters}
    
    print(f"Debug: word_row_cols structure: {word_row_cols}")
    print(f"Debug: new_letter_positions: {new_letter_positions}")
    
    # Calculate score for each word's positions
    for positions in word_row_cols:
        word_multiplier = 1
        letter_score = 0
        word_letters = []
        
        print(f"Debug: processing positions: {positions}")
        
        # Calculate score for each letter position in this word
        for position in positions:
            # Handle different possible structures
            if isinstance(position, list) and len(position) == 2:
                row, col = position[0], position[1]
            else:
                print(f"Error: unexpected position format: {position}")
                continue
                
            letter = board[row][col]
            word_letters.append(letter)
            base_letter_score = LETTER_SCORES.get(letter, 0)
            
            # Apply multipliers only if this is a newly placed letter
            if (row, col) in new_letter_positions:
                lm, wm = get_special_multiplier(row, col)
                letter_score += base_letter_score * lm
                word_multiplier *= wm
            else:
                # Existing letters don't get multipliers
                letter_score += base_letter_score
        
        # Apply word multiplier to the entire word score
        word_score = letter_score * word_multiplier
        total_score += word_score
        
        word_str = ''.join(word_letters)
        print(f"Word '{word_str}' at positions {positions}: {word_score} points")
    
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
                          if not any(letter['row'] == r and letter['col'] == c for letter in new_letters))
    
    # If no existing letters, check if center square is used
    if not existing_letters:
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
            if any(other_letter['row'] == adj_row and other_letter['col'] == adj_col for other_letter in new_letters):
                continue
                
            # If there's a letter in this adjacent cell
            if board[adj_row][adj_col]:
                return True
    
    return False

def check_proper_placement(new_letters):
    """Check if letters are placed in a straight line (horizontally or vertically)"""
    #print(f"DEBUG: new_letters = {new_letters}")
    row_filled = []
    col_filled = []
    for x in new_letters:
        r, c = x['row'], x['col']
        row_filled.append(r)
        col_filled.append(c)
    
    #print(f"DEBUG: rows = {row_filled}, cols = {col_filled}")
    #print(f"DEBUG: unique rows = {set(row_filled)}, unique cols = {set(col_filled)}")
    
    if len(set(row_filled)) == 1:
        #print("DEBUG: Detected horizontal")
        return "horizontal"
    elif len(set(col_filled)) == 1:
        #print("DEBUG: Detected vertical")
        return "vertical"
    #print("DEBUG: Detected wrong placement")
    return "wrong"

def check_continuity(new_letters, placement,board):
    """Check if letters are placed continuously without gaps"""
    if placement == "horizontal":
        row = new_letters[0]['row']
        cols = [x['col'] for x in new_letters]
        cols.sort()
        min_col = min(cols)
        max_col = max(cols)
        for x in range(min_col, max_col+1):
            if board[row][x] == '':
                return False
        return True
    else:  # vertical
        col = new_letters[0]['col']
        rows = [x['row'] for x in new_letters]
        rows.sort()
        min_row = min(rows)
        max_row = max(rows)
        for x in range(min_row, max_row+1):
            if board[x][col] == '':
                return False
        return True

# Define data models
class Player(BaseModel):
    id: str = ""
    name: str
    score: int = 0
    isActive: bool = False
    lastMoveTimestamp: Optional[str] = None
    letters: list[str] = []  # Add this field for player's current letters

class Board(BaseModel):
    board: Optional[List[List[str]]] = None
    boardState: Optional[List[List[str]]] = None
    newLetters: Optional[List] = None
    finalBoardState: Optional[List[List[str]]] = None
    sessionId: Optional[str] = None
    playerId: Optional[str] = None  # Player making the move

class GameRoom(BaseModel):
    roomId: str = ""
    name: str = "Scrabble Game"
    maxPlayers: int = 4
    status: str = "waiting"
    players: list = []
    currentPlayerIndex: int = 0

# Storage for game rooms and sessions
game_rooms = {}
game_states = {}

# Add this after the imports
print("Starting Scrabble server...")
print(f"Initial letter pool size: {len(LETTER_AVAILABILITY_list)}")

# Global debug variable
game_rooms = {}
print("Game rooms storage initialized")

# Create a new game room
@app.post("/create_room")
def create_room(room_data: GameRoom):
    print(f"DEBUG: Creating room with data: {room_data}")
    
    if not room_data.roomId:
        room_data.roomId = str(uuid.uuid4())
    
    print(f"DEBUG: Generated room ID: {room_data.roomId}")
    
    # Initialize game state for the room
    game_rooms[room_data.roomId] = {
        "info": room_data.dict(),
        "board": [['' for _ in range(15)] for _ in range(15)],
        "moveHistory": [],
        "created_at": datetime.now().isoformat(),
        "last_updated": datetime.now().isoformat(),
        "letter_pool": create_letter_pool()
    }
    
    print(f"DEBUG: Room created successfully. Total rooms: {len(game_rooms)}")
    print(f"DEBUG: Available room IDs: {list(game_rooms.keys())}")
    
    return {
        "roomId": room_data.roomId,
        "name": room_data.name,
        "status": "waiting",
        "maxPlayers": room_data.maxPlayers
    }

# Join a game room
@app.post("/join_room/{room_id}")
def join_room(room_id: str, player_data: Player):
    if room_id not in game_rooms:
        raise HTTPException(status_code=404, detail="Game room not found")
    
    room = game_rooms[room_id]["info"]
    
    # Check if room is full
    if len(room["players"]) >= room["maxPlayers"]:
        raise HTTPException(status_code=400, detail="Game room is full")
    
    # Check if player name is unique
    if any(p["name"] == player_data.name for p in room["players"]):
        raise HTTPException(status_code=400, detail="Player name already taken")
    
    # Generate player ID if not provided
    if not player_data.id:
        player_data.id = str(uuid.uuid4())
    
    # IMPORTANT: Draw 7 letters for the new player from the letter pool
    player_data.letters = draw_letters(game_rooms[room_id]["letter_pool"], 7)
    print(f"DEBUG: Player {player_data.name} got letters: {player_data.letters}")
    print(f"DEBUG: Letters remaining in pool: {len(game_rooms[room_id]['letter_pool'])}")
    
    # Add player to room
    player_dict = player_data.dict()
    room["players"].append(player_dict)
    
    # If this is the first player, make them active
    if len(room["players"]) == 1:
        room["players"][0]["isActive"] = True
    
    # If we now have 2+ players, game can start
    if len(room["players"]) >= 2 and room["status"] == "waiting":
        room["status"] = "active"
    
    game_rooms[room_id]["last_updated"] = datetime.now().isoformat()
    
    return {
        "roomId": room_id,
        "playerId": player_data.id,
        "players": room["players"],
        "status": room["status"],
        "playerLetters": player_data.letters,  # Return the player's letters
        "lettersRemaining": len(game_rooms[room_id]["letter_pool"]),
        "name": room["name"]  # Add this line to include room name
    }

# Get room status
# In app.py, update get_room function
@app.get("/room/{room_id}")
def get_room(room_id: str, player_id: str = None):
    print(f"DEBUG: Looking for room: {room_id}")
    print(f"DEBUG: Available rooms: {list(game_rooms.keys())}")
    print(f"DEBUG: Total rooms: {len(game_rooms)}")
    
    if room_id not in game_rooms:
        print(f"DEBUG: Room {room_id} not found!")
        raise HTTPException(status_code=404, detail="Game room not found")
    
    room = game_rooms[room_id]["info"]
    print(f"DEBUG: Found room: {room['name']} with {len(room['players'])} players")
    
    response = {
        "roomId": room_id,
        "name": room["name"],
        "players": sanitize_players_data(room["players"], player_id) if player_id else room["players"],
        "status": room["status"],
        "currentPlayerIndex": room["currentPlayerIndex"],
        "currentPlayer": room["players"][room["currentPlayerIndex"]] if room["players"] else None,
        "board": game_rooms[room_id]["board"],
        "moveHistory": game_rooms[room_id]["moveHistory"],
        "lettersRemaining": len(game_rooms[room_id]["letter_pool"])
    }
    
    # Include current player's letters if player_id is provided
    if player_id:
        for player in room["players"]:
            if player["id"] == player_id:
                response["playerLetters"] = player.get("letters", [])
                break
    
    # Include winner information if game is completed
    if room["status"] == "completed" and "winner" in room:
        response["winner"] = room["winner"]
    
    return response

# Pass turn
@app.post("/pass_turn")
def pass_turn(data: dict):
    room_id = data.get("roomId")
    player_id = data.get("playerId")
    
    if not room_id or room_id not in game_rooms:
        raise HTTPException(status_code=400, detail="Invalid or missing room ID")
    
    room = game_rooms[room_id]["info"]
    
    # Check if it's this player's turn
    current_player = room["players"][room["currentPlayerIndex"]]
    if current_player["id"] != player_id:
        raise HTTPException(status_code=400, detail="Not your turn")
    
    # Move to next player's turn
    room["currentPlayerIndex"] = (room["currentPlayerIndex"] + 1) % len(room["players"])
    room["players"][room["currentPlayerIndex"]]["isActive"] = True
    current_player["isActive"] = False
    
    game_rooms[room_id]["moveHistory"].append({
        "playerId": player_id,
        "playerName": current_player["name"],
        "action": "pass",
        "timestamp": datetime.now().isoformat()
    })
    
    game_rooms[room_id]["last_updated"] = datetime.now().isoformat()
    
    return {
        "status": "success",
        "message": "Turn passed",
        "nextPlayer": room["players"][room["currentPlayerIndex"]],
        "allPlayers": sanitize_players_data(room["players"], player_id)
    }

@app.get("/player_letters/{room_id}/{player_id}")
def get_player_letters(room_id: str, player_id: str):
    if room_id not in game_rooms:
        raise HTTPException(status_code=404, detail="Game room not found")
    
    room = game_rooms[room_id]["info"]
    
    # Find the player
    for player in room["players"]:
        if player["id"] == player_id:
            return {
                "letters": player["letters"],
                "lettersRemaining": len(game_rooms[room_id]["letter_pool"])
            }
    
    raise HTTPException(status_code=404, detail="Player not found")

# Process a player's move on the board
@app.post("/process_board")
def process_board(data: Board):
    print(f"DEBUG: Received process_board request")
    print(f"DEBUG: sessionId: {data.sessionId}")
    print(f"DEBUG: playerId: {data.playerId}")
    print(f"DEBUG: newLetters: {data.newLetters}")
    
    # Use boardState if provided, otherwise use board
    board = data.boardState if data.boardState is not None else data.board
    if not board:
        print("DEBUG: No board data provided")
        raise HTTPException(status_code=400, detail="No board data provided")
    
    if len(board) != 15 or any(len(row) != 15 for row in board):
        print("DEBUG: Invalid board size")
        raise HTTPException(status_code=400, detail="Invalid board size")
    
    # Get room ID and player ID
    room_id = data.sessionId
    player_id = data.playerId
    
    print(f"DEBUG: Looking for room: {room_id}")
    print(f"DEBUG: Available rooms: {list(game_rooms.keys())}")
    
    if not room_id or room_id not in game_rooms:
        print("DEBUG: Invalid or missing room ID")
        raise HTTPException(status_code=400, detail="Invalid or missing room ID")
    
    room = game_rooms[room_id]["info"]
    print(f"DEBUG: Room players: {[p['id'] for p in room['players']]}")
    print(f"DEBUG: Current player index: {room['currentPlayerIndex']}")
    
    # Check if it's this player's turn
    current_player = room["players"][room["currentPlayerIndex"]]
    if current_player["id"] != player_id:
        print(f"DEBUG: Not player's turn. Current: {current_player['id']}, Requesting: {player_id}")
        raise HTTPException(status_code=400, detail="Not your turn")
    
    # Get the new letters placed on the board
    new_letters = data.newLetters
    if not new_letters or len(new_letters) == 0:
        print("DEBUG: No new letters provided")
        raise HTTPException(status_code=400, detail="No new letters provided")
    
    # Get current player's letters
    current_player_letters = current_player.get("letters", [])
    print(f"DEBUG: Player has letters: {current_player_letters}")
    print(f"DEBUG: Player trying to play: {[l['letter'] for l in new_letters]}")
    
    if not current_player_letters:
        print("DEBUG: Player has no letters")
        raise HTTPException(status_code=400, detail="Player has no letters")

    # Validate that player has the required letters
    if not validate_player_letters(current_player_letters, new_letters):
        print("DEBUG: Player doesn't have required letters")
        return {
            "status": "invalid",
            "score": 0,
            "roomId": room_id,
            "playerId": player_id,
            "message": "You don't have the required letters to make this move"
        }

    # Check if letters are placed properly
    proper_placement = check_proper_placement(new_letters)
    if proper_placement == "wrong":
        return {
            "status": "invalid", 
            "score": 0,
            "roomId": room_id,
            "playerId": player_id,
            "message": "Letters must be placed in a straight line"
        }
    
    # Check if letters are continuous
    if not check_continuity(new_letters, proper_placement, board):
        return {
            "status": "invalid", 
            "score": 0,
            "roomId": room_id,
            "playerId": player_id,
            "message": "Letters must be placed continuously without gaps"
        }
    
    # Check if letters are adjacent to existing letters
    if not check_adjacent_to_existing(new_letters, board):
        return {
            "status": "invalid", 
            "score": 0,
            "roomId": room_id,
            "playerId": player_id,
            "message": "At least one letter must be adjacent to existing letters on the board"
        }
    
    # Find all words formed by this move
    print("new letters", new_letters)
    words, word_row_cols = find_words(board,new_letters)
    print("words found", words)
    invalid_words = [w for w in words if not is_valid_word(w)]
    
    if invalid_words:
        return {
            "status": "invalid", 
            "invalid_words": invalid_words, 
            "score": 0,
            "roomId": room_id,
            "playerId": player_id,
            "message": f"Invalid word(s): {', '.join(invalid_words)}"
        }
    
    # Calculate score for this move
    move_score = calculate_score(board, word_row_cols, new_letters)

    
    
    # Update player's letters and score (KEEP THIS BLOCK)
    for player in room["players"]:
        if player["id"] == player_id:
            # Remove played letters from player's hand
            player["letters"] = remove_played_letters(player["letters"], new_letters)
            
            # Draw new letters to replace played ones (handle edge case)
            letters_needed = len(new_letters)
            available_letters = len(game_rooms[room_id]["letter_pool"])
            letters_to_draw = min(letters_needed, available_letters)
            
            if letters_to_draw > 0:
                new_drawn_letters = draw_letters(game_rooms[room_id]["letter_pool"], letters_to_draw)
                player["letters"].extend(new_drawn_letters)
            
            # Update score and timestamp
            player["score"] += move_score
            player["lastMoveTimestamp"] = datetime.now().isoformat()
            break
    
    # Save the current board state
    game_rooms[room_id]["board"] = board
    game_rooms[room_id]["moveHistory"].append({
        "boardState": board,
        "playerId": player_id,
        "playerName": current_player["name"],
        "score": move_score,
        "words": words,
        "timestamp": datetime.now().isoformat()
    })
    
    # Move to next player's turn
    room["currentPlayerIndex"] = (room["currentPlayerIndex"] + 1) % len(room["players"])
    room["players"][room["currentPlayerIndex"]]["isActive"] = True
    current_player["isActive"] = False
    
    game_rooms[room_id]["last_updated"] = datetime.now().isoformat()
    
    return {
        "status": "valid", 
        "words": words, 
        "score": move_score,
        "totalScore": current_player["score"],
        "roomId": room_id,
        "nextPlayer": room["players"][room["currentPlayerIndex"]],
        "allPlayers": sanitize_players_data(room["players"], player_id),
        "lettersRemaining": len(game_rooms[room_id]["letter_pool"])
    }

# End a game
@app.post("/end_game")
def end_game(data: dict):
    room_id = data.get("roomId")
    player_id = data.get("playerId")
    
    if not room_id or room_id not in game_rooms:
        raise HTTPException(status_code=400, detail="Invalid or missing room ID")
    
    room = game_rooms[room_id]["info"]
    
    # Only allow current player or game creator to end the game
    current_player = room["players"][room["currentPlayerIndex"]]
    if player_id != current_player["id"] and player_id != room["players"][0]["id"]:
        raise HTTPException(status_code=400, detail="Only the current player or game creator can end the game")
    
    # Set game status to completed
    room["status"] = "completed"
    
    # Calculate final scores
    final_board = game_rooms[room_id]["board"]
    # final_words = find_words(final_board)
    
    # Find winner
    winner = max(room["players"], key=lambda p: p["score"])
    
    # Store winner information in room for all players to access
    room["winner"] = winner
    
    game_rooms[room_id]["moveHistory"].append({
        "action": "end_game",
        "playerId": player_id,
        "timestamp": datetime.now().isoformat()
    })
    
    game_rooms[room_id]["completed_at"] = datetime.now().isoformat()
    game_rooms[room_id]["last_updated"] = datetime.now().isoformat()
    
    return {
        "status": "game_ended",
        # "words": final_words,
        "players": room["players"],
        "winner": winner,
        "message": f"Game ended. Winner: {winner['name']} with {winner['score']} points"
    }

# Get game history
@app.get("/game_history/{room_id}")
def get_game_history(room_id: str):
    if room_id not in game_rooms:
        raise HTTPException(status_code=404, detail="Game room not found")
    
    return {
        "roomId": room_id,
        "moveHistory": game_rooms[room_id]["moveHistory"],
        "players": game_rooms[room_id]["info"]["players"],
        "created_at": game_rooms[room_id]["created_at"],
        "last_updated": game_rooms[room_id]["last_updated"],
        "completed_at": game_rooms[room_id].get("completed_at")
    }

# For backward compatibility with single-player mode
@app.post("/new_session")
def create_session():
    session_id = str(uuid.uuid4())
    game_states[session_id] = {
        "states": [],
        "created_at": datetime.now().isoformat(),
        "last_updated": datetime.now().isoformat()
    }
    return {"sessionId": session_id}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)