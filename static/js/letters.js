// Letter scores for display
const LETTER_SCORES = {
    'A': 1, 'B': 3, 'C': 3, 'D': 2, 'E': 1, 'F': 4, 'G': 2, 'H': 4, 'I': 1,
    'J': 8, 'K': 5, 'L': 1, 'M': 3, 'N': 1, 'O': 1, 'P': 3, 'Q': 10, 'R': 1,
    'S': 1, 'T': 1, 'U': 1, 'V': 4, 'W': 4, 'X': 8, 'Y': 4, 'Z': 10
};

let playerLetters = [];

// Display player's letters
function displayPlayerLetters(letters) {
    playerLetters = letters;
    const container = document.getElementById('player-letters');
    container.innerHTML = '';
    
    letters.forEach((letter, index) => {
        const tile = document.createElement('div');
        tile.className = 'letter-tile';
        tile.textContent = letter;
        tile.dataset.index = index;
        tile.dataset.letter = letter;
        
        // Add score display
        const score = document.createElement('span');
        score.className = 'letter-score';
        score.textContent = LETTER_SCORES[letter] || 0;
        tile.appendChild(score);
        
        // Add click handler for letter selection
        tile.addEventListener('click', () => selectLetter(tile));
        
        container.appendChild(tile);
    });
}

// Handle letter selection
function selectLetter(tile) {
    if (tile.classList.contains('used')) return;
    
    // Add letter to currently focused board square
    const focusedSquare = document.querySelector('.square:focus');
    if (focusedSquare && !focusedSquare.textContent.trim()) {
        focusedSquare.textContent = tile.dataset.letter;
        focusedSquare.style.fontSize = '1.5rem';
        
        // Update board state
        const row = parseInt(focusedSquare.dataset.row);
        const col = parseInt(focusedSquare.dataset.col);
        boardState[row][col] = tile.dataset.letter;
        
        // Mark tile as used
        tile.classList.add('used');
        
        // Move focus to next square (optional)
        focusedSquare.blur();
    } else {
        alert('Please click on an empty square on the board first!');
    }
}

// Reset used letters when move is cancelled/invalid
function resetUsedLetters() {
    document.querySelectorAll('.letter-tile.used').forEach(tile => {
        tile.classList.remove('used');
    });
}

// Update letters remaining count
function updateLettersRemaining(count) {
    document.getElementById('letters-count').textContent = count;
}

// Fetch and display player letters
async function fetchPlayerLetters() {
    if (!currentRoom || !currentPlayer) return;
    
    try {
        const res = await fetch(`https://scrabble-production-80d4.up.railway.app/player_letters/${currentRoom.id}/${currentPlayer.id}`);
        if (res.ok) {
            const data = await res.json();
            displayPlayerLetters(data.letters);
            updateLettersRemaining(data.lettersRemaining);
        }
    } catch (error) {
        console.error('Error fetching player letters:', error);
    }
}