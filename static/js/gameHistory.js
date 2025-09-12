// Game History Display Functions

function displayGameHistory(moveHistory, players) {
    const container = document.getElementById('players-moves');
    if (!container) return;
    
    container.innerHTML = '';
    
    // Group moves by player
    const playerMoves = {};
    players.forEach(player => {
        playerMoves[player.id] = {
            name: player.name,
            score: player.score,
            moves: []
        };
    });
    
    // Add moves to respective players
    moveHistory.forEach(move => {
        if (move.playerId && move.words && move.score !== undefined) {
            if (playerMoves[move.playerId]) {
                playerMoves[move.playerId].moves.push({
                    words: move.words,
                    score: move.score,
                    timestamp: move.timestamp
                });
            }
        }
    });
    
    // Create UI for each player
    Object.values(playerMoves).forEach(playerData => {
        const playerDiv = createPlayerMovesDisplay(playerData);
        container.appendChild(playerDiv);
    });
}

function createPlayerMovesDisplay(playerData) {
    const div = document.createElement('div');
    div.className = 'border rounded-lg p-3 bg-gray-50 mb-3';
    
    // Player header
    const header = document.createElement('div');
    header.className = 'flex justify-between items-center mb-2 pb-2 border-b';
    header.innerHTML = `
        <h3 class="font-bold text-lg">${playerData.name}</h3>
        <span class="bg-blue-500 text-white px-3 py-1 rounded-full text-sm font-bold">
            ${playerData.score} points
        </span>
    `;
    div.appendChild(header);
    
    // Player moves
    const movesContainer = document.createElement('div');
    movesContainer.className = 'space-y-2 max-h-40 overflow-y-auto';
    
    if (playerData.moves.length === 0) {
        const noMoves = document.createElement('div');
        noMoves.className = 'text-gray-500 text-sm italic';
        noMoves.textContent = 'No moves yet';
        movesContainer.appendChild(noMoves);
    } else {
        playerData.moves.forEach((move, index) => {
            const moveDiv = document.createElement('div');
            moveDiv.className = 'flex justify-between items-center bg-white p-2 rounded border';
            
            const wordsSpan = document.createElement('span');
            wordsSpan.className = 'font-medium text-blue-700';
            wordsSpan.textContent = Array.isArray(move.words) ? move.words.join(', ') : move.words;
            
            const scoreSpan = document.createElement('span');
            scoreSpan.className = 'bg-green-100 text-green-800 px-2 py-1 rounded text-sm font-bold';
            scoreSpan.textContent = `+${move.score}`;
            
            moveDiv.appendChild(wordsSpan);
            moveDiv.appendChild(scoreSpan);
            movesContainer.appendChild(moveDiv);
        });
    }
    
    div.appendChild(movesContainer);
    return div;
}

function updateLastMove(data) {
    const lastMoveEl = document.getElementById('last-move');
    if (!lastMoveEl) return;
    
    if (data.status === 'valid') {
        // Show brief success message
        lastMoveEl.innerHTML = `
            <div class="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
                <strong>Move Successful!</strong><br>
                Words: ${data.words.join(', ')}<br>
                Score: +${data.score} points
            </div>
        `;
    } else {
        // Show error message
        lastMoveEl.innerHTML = `
            <div class="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                <strong>Invalid Move:</strong><br>
                ${data.message || 'Unknown error'}
            </div>
        `;
    }
    
    // Clear the message after 5 seconds
    setTimeout(() => {
        if (lastMoveEl) {
            lastMoveEl.innerHTML = '<div class="text-gray-500 text-sm">No recent moves</div>';
        }
    }, 5000);
}
