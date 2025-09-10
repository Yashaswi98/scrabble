// UI helper functions
function displayErrorMessage(message) {
  const errorDiv = document.getElementById('error-message');
  errorDiv.textContent = message;
  errorDiv.classList.remove('hidden');
  
  // Auto-hide after 5 seconds
  setTimeout(() => {
    errorDiv.classList.add('hidden');
  }, 5000);
}

// In js/ui.js
function updateGameStatusUI(roomData) {
  const gameStatus = document.getElementById('game-status');
  const currentTurn = document.getElementById('current-turn');
  
  // Update game status
  let statusText = '';
  switch (roomData.status) {
    case 'waiting':
      statusText = 'Waiting for players...';
      break;
    case 'active':
      statusText = 'Game in progress';
      break;
    case 'completed':
      statusText = 'Game over';
      // Disable the board and controls for all players when game ends
      disableBoardEditing();
      break;
  }
  
  gameStatus.textContent = statusText;
  
  // Update current turn indicator
  if (roomData.status === 'completed') {
    // Game is over - show winner information
    let gameOverMessage = 'Game Over!';
    
    // Check if we have winner data from server or stored locally
    if (roomData.winner) {
      const winner = roomData.winner;
      gameOverMessage = `🏆 Winner: ${winner.name} with ${winner.score} points! 🏆`;
    } else if (window.gameEndData && window.gameEndData.winner) {
      const winner = window.gameEndData.winner;
      gameOverMessage = `🏆 Winner: ${winner.name} with ${winner.score} points! 🏆`;
    } else {
      // Fallback: find winner from current player data
      const winner = roomData.players ? roomData.players.reduce((prev, current) => 
        (prev.score > current.score) ? prev : current) : null;
      if (winner) {
        gameOverMessage = `🏆 Winner: ${winner.name} with ${winner.score} points! 🏆`;
      }
    }
    
    currentTurn.textContent = gameOverMessage;
    currentTurn.className = 'w-full bg-red-100 border-l-4 border-red-500 text-red-700 p-2 mb-4 rounded';
    
    // Disable all game controls
    document.getElementById('submit-move').disabled = true;
    document.getElementById('pass-turn').disabled = true;
    document.getElementById('end-game').disabled = true;
  } else if (roomData.currentPlayer) {
    const isMyTurn = roomData.currentPlayer.id === currentPlayer.id;
    
    if (isMyTurn) {
      currentTurn.textContent = 'It\'s your turn!';
      currentTurn.className = 'w-full bg-green-100 border-l-4 border-green-500 text-green-700 p-2 mb-4 rounded';
      enableBoardEditing(); // Make board editable
    } else {
      currentTurn.textContent = `Waiting for ${roomData.currentPlayer.name} to make a move...`;
      currentTurn.className = 'w-full bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-2 mb-4 rounded';
      disableBoardEditing(); // Make board read-only
    }
  }
}

/// Update the enableBoardEditing function in ui.js
function enableBoardEditing() {
  const squares = document.querySelectorAll('.square');
  squares.forEach(square => {
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);
    
    // Only make empty cells editable
    if (!boardState[row][col]) {
      square.contentEditable = 'true';
      square.classList.remove('cursor-not-allowed', 'opacity-80');
    } else {
      // Cells with letters should remain non-editable
      square.contentEditable = 'false';
      // Add a different style to show it's a placed tile
      square.classList.add('placed-tile');
    }
  });
  
  document.getElementById('submit-move').disabled = false;
  document.getElementById('pass-turn').disabled = false;
}

// Update the disableBoardEditing function in ui.js
function disableBoardEditing() {
  const squares = document.querySelectorAll('.square');
  squares.forEach(square => {
    square.contentEditable = 'false';
    
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);
    
    // Style based on whether the cell has a letter or not
    if (boardState[row][col]) {
      square.classList.add('placed-tile');
    } else {
      square.classList.add('cursor-not-allowed', 'opacity-80');
    }
  });
  
  document.getElementById('submit-move').disabled = true;
  document.getElementById('pass-turn').disabled = true;
}

// Add this function to your ui.js
function updateBoardWithPlayerColors(moveHistory) {
  // First reset all tile colors
  document.querySelectorAll('.square.tile').forEach(square => {
    square.classList.remove('player-1-tile', 'player-2-tile', 'player-3-tile', 'player-4-tile');
  });
  
  // Skip if no move history
  if (!moveHistory || moveHistory.length === 0) return;
  
  // Get all players who have made moves
  const players = {};
  let playerIndex = 0;
  
  moveHistory.forEach(move => {
    if (move.playerId && move.boardState) {
      if (!players[move.playerId]) {
        playerIndex++;
        players[move.playerId] = playerIndex;
      }
      
      // For each move, find new letters and color them
      // Note: This is simplified and would need more logic to track exactly which
      // letters were placed in each move
    }
  });
  
  // Apply colors to the current board
  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      if (boardState[row][col]) {
        const square = document.querySelector(`.square[data-row="${row}"][data-col="${col}"]`);
        if (square) {
          const lastPlayer = findLastPlayerToModifyCell(row, col, moveHistory);
          if (lastPlayer && players[lastPlayer]) {
            square.classList.add(`player-${players[lastPlayer]}-tile`);
          }
        }
      }
    }
  }
}

// Helper function to find the last player who modified a cell
function findLastPlayerToModifyCell(row, col, moveHistory) {
  for (let i = moveHistory.length - 1; i >= 0; i--) {
    const move = moveHistory[i];
    if (move.boardState && move.boardState[row][col]) {
      return move.playerId;
    }
  }
  return null;
}