// API interaction functions
async function submitMove() {
  const responseEl = document.getElementById('last-move');
  responseEl.textContent = 'Submitting...';

  // Find newly added letters since last submission
  const newLetters = [];
  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      if (boardState[row][col] && boardState[row][col] !== lastSubmittedState[row][col]) {
        newLetters.push({
          row: row,
          col: col,
          letter: boardState[row][col]
        });
      }
    }
  }

  // If no new letters, show a message
  if (newLetters.length === 0) {
    responseEl.textContent = 'No new letters to submit.';
    return;
  }

  // Store the current state before submitting in case we need to revert
  const currentBoardState = JSON.parse(JSON.stringify(boardState));

  try {
    const res = await fetch('https://scrabble-production-80d4.up.railway.app/process_board', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        newLetters: newLetters,
        boardState: JSON.parse(JSON.stringify(boardState)),
        sessionId: currentRoom.id,
        playerId: currentPlayer.id
      })
    });

    if (!res.ok) throw new Error('Network response was not ok');

    const data = await res.json();
    responseEl.textContent = JSON.stringify(data, null, 2);
    
    // Check if the move was valid
    if (data.status === 'valid') {
      // Update player's score
      currentPlayer.score = data.totalScore;
      
      // Update lastSubmittedState with current state after successful submission
      lastSubmittedState = JSON.parse(JSON.stringify(boardState));
    } else {
      // If invalid, revert the board to the last submitted state
      boardState = JSON.parse(JSON.stringify(lastSubmittedState));
      
      // Update the UI to reflect the reverted state
      refreshBoardDisplay();
      
      // Display error message
      displayErrorMessage(data.message || "Invalid move");
    }
  } catch (error) {
    responseEl.textContent = `Error: ${error.message}`;
    
    // Revert board state on error
    boardState = JSON.parse(JSON.stringify(lastSubmittedState));
    refreshBoardDisplay();
    displayErrorMessage("Connection error. Please try again.");
  }
}

async function passTurn() {
  try {
    const res = await fetch(`https://scrabble-production-80d4.up.railway.app/pass_turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        roomId: currentRoom.id,
        playerId: currentPlayer.id
      })
    });

    if (!res.ok) throw new Error('Failed to pass turn');
    
    const data = await res.json();
    document.getElementById('last-move').textContent = "Turn passed.";
    
  } catch (error) {
    console.error('Error passing turn:', error);
    displayErrorMessage("Failed to pass turn. Please try again.");
  }
}

async function endGame() {
  console.log('EndGame called for player:', currentPlayer.id, 'in room:', currentRoom.id);
  
  try {
    const res = await fetch('https://scrabble-production-80d4.up.railway.app/end_game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        roomId: currentRoom.id,
        playerId: currentPlayer.id
      })
    });
    
    console.log('EndGame response status:', res.status, res.ok);

    if (!res.ok) {
      const errorData = await res.json();
      throw new Error(errorData.detail || 'Failed to end game');
    }

    const data = await res.json();
    
    // Store the game end data globally so all players can access it
    if (data.status === 'game_ended') {
      window.gameEndData = data;
      
      // Display the winner information in last-move section
      document.getElementById('last-move').textContent = data.message;
      
      // Clear any previous error messages since the game ended successfully
      const errorDiv = document.getElementById('error-message');
      if (errorDiv) {
        errorDiv.classList.add('hidden');
      }
      
      console.log('Game ended successfully:', data.message);
    }
    
    // Disable the board
    disableBoard();
    
    // Don't stop polling - let it continue so we can see the final game state
    // The polling will handle disabling the UI for all players when status becomes "completed"
    
  } catch (error) {
    console.error('Error ending game:', error);
    console.log('Error message:', error.message); // Debug log
    
    // Don't show error if the game has actually ended successfully
    if (window.gameEndData && window.gameEndData.status === 'game_ended') {
      console.log('Game already ended successfully, not showing error');
      return;
    }
    
    // Show more specific error message based on the actual error
    let errorMsg = "Failed to end game. Please try again.";
    
    if (error.message.includes('current player') || 
        error.message.includes('game creator') || 
        error.message.includes('Only the current player')) {
      errorMsg = "Only the current player or game creator can end the game.";
    } else if (error.message.includes('Invalid') || 
               error.message.includes('missing room')) {
      errorMsg = "Invalid room. Please refresh the page.";
    } else if (error.message.includes('Network') || 
               error.message.includes('fetch')) {
      errorMsg = "Connection error. Please check your internet and try again.";
    }
    
    displayErrorMessage(errorMsg);
  }
}

// In api.js, modify the updateBoardFromServer function
function updateBoardFromServer(serverBoard) {
  // Only update if the server board is different from our current board
  let isDifferent = false;
  
  // IMPORTANT: Don't overwrite letters that the current player just typed
  // but haven't submitted yet!
  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      // Only update cells that:
      // 1. Are different from our current state AND
      // 2. Haven't been modified by the current player since last submission
      const isModifiedByCurrentPlayer = boardState[row][col] !== lastSubmittedState[row][col];
      
      if (serverBoard[row][col] !== boardState[row][col] && !isModifiedByCurrentPlayer) {
        isDifferent = true;
        boardState[row][col] = serverBoard[row][col];
      }
    }
  }
  
  if (isDifferent) {
    // CRITICAL FIX: Update lastSubmittedState to reflect the server's board
    // This ensures that only the current player's new letters are detected as "new"
    lastSubmittedState = JSON.parse(JSON.stringify(boardState));
    refreshBoardDisplay();
  }
}