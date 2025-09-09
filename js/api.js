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
    const res = await fetch('http://localhost:8000/process_board', {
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
    const res = await fetch(`http://localhost:8000/pass_turn`, {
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
  try {
    const res = await fetch('http://localhost:8000/end_game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        roomId: currentRoom.id,
        playerId: currentPlayer.id
      })
    });

    if (!res.ok) throw new Error('Network response was not ok');

    const data = await res.json();
    document.getElementById('last-move').textContent = JSON.stringify(data, null, 2);
    
    // Disable the board
    disableBoard();
    
    // Stop polling
    if (pollingInterval) clearInterval(pollingInterval);
    
  } catch (error) {
    console.error('Error ending game:', error);
    displayErrorMessage("Failed to end game. Please try again.");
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
    refreshBoardDisplay();
  }
}