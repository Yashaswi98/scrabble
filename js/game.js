// Game state management
let boardState = Array.from({ length: boardSize }, () => Array(boardSize).fill(''));
let lastSubmittedState = Array.from({ length: boardSize }, () => Array(boardSize).fill(''));
let gameSessionId = null;

// Initialize the game
function initGame(roomId, playerId) {
  if (document.getElementById('board').children.length === 0) {
    createBoard();
  }
  console.log('Attaching event listeners');
  
  // Make sure we're using the right button ID
  const endGameBtn = document.getElementById('end-game');
  if (endGameBtn) {
    endGameBtn.addEventListener('click', function() {
      console.log('End game button clicked');
      endGame();
    });
    console.log('End game listener attached');
  } else {
    console.error('End game button not found in the DOM');
  }
  // Add event listeners for game actions
  document.getElementById('submit-move').addEventListener('click', submitMove);
  document.getElementById('pass-turn').addEventListener('click', passTurn);
  document.getElementById('end-game').addEventListener('click', endGame);
}

// Handle user interactions
function handleFocus(e) {
  const square = e.target;
  // Clear placeholder when focused
  if (square.textContent === square.dataset.placeholder) {
    square.textContent = '';
    square.style.fontSize = '1.5rem';
  }
}

function handleBlur(e) {
  const square = e.target;
  const row = parseInt(square.dataset.row);
  const col = parseInt(square.dataset.col);
  
  // If empty, restore placeholder
  if (square.textContent.trim() === '' && !boardState[row][col]) {
    square.textContent = square.dataset.placeholder;
    square.style.fontSize = '0.75rem';
    square.classList.remove('tile');
  }
}

function handleInput(e) {
  const square = e.target;
  const row = parseInt(square.dataset.row);
  const col = parseInt(square.dataset.col);
  let input = square.textContent.trim().toUpperCase();

  // Restrict to single letter A-Z or empty
  if (input.length > 1) {
    // If more than one character, just keep the last one entered
    input = input.charAt(input.length - 1);
    square.textContent = input;
  }

  // Update boardState with the new input (even if empty)
  boardState[row][col] = input;
  
  if (input) {
    square.classList.add('tile');
    square.style.fontSize = '1.5rem';
  } else {
    square.classList.remove('tile');
    // Don't restore placeholder here, as it will be handled by blur event
  }
  
  // Debug - log the current state
  console.log(`Cell (${row},${col}) updated to '${input}'`);
}

// Also update the handleKeydown function:
function handleKeydown(e) {
  const square = e.target;
  const row = parseInt(square.dataset.row);
  const col = parseInt(square.dataset.col);
  
  // Handle Backspace to clear the current cell
  if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault(); // Prevent default backspace behavior
    
    // Clear the current cell
    square.textContent = '';
    boardState[row][col] = '';
    square.classList.remove('tile');
    
    // Don't restore placeholder here, as it will be handled by blur event
    return;
  }
  
  // Handle letter key press (A-Z, a-z)
  if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
    e.preventDefault(); // Prevent default typing behavior
    
    // Replace the current content with the new letter
    const letter = e.key.toUpperCase();
    square.textContent = letter;
    boardState[row][col] = letter;
    square.classList.add('tile');
    square.style.fontSize = '1.5rem';
    
    // Auto-advance to the next cell
    let nextRow = row;
    let nextCol = col;
    
    // Try to determine direction based on recent moves
    const direction = determineDirection();
    
    if (direction === 'horizontal') {
      nextCol = Math.min(boardSize - 1, col + 1);
    } else {
      nextRow = Math.min(boardSize - 1, row + 1);
    }
    
    // Focus the next square
    setTimeout(() => {
      const nextSquare = document.querySelector(`.square[data-row="${nextRow}"][data-col="${nextCol}"]`);
      if (nextSquare) {
        nextSquare.focus();
      }
    }, 10);
    
    return;
  }
  
  // Prevent default Enter behavior (submits forms)
  if (e.key === 'Enter') {
    e.preventDefault();
    return;
  }
  
  // Handle arrow keys for navigation
  if (e.key.startsWith('Arrow')) {
    e.preventDefault(); // Prevent scrolling the page
    
    let nextRow = row;
    let nextCol = col;
    
    switch (e.key) {
      case 'ArrowUp':
        nextRow = Math.max(0, row - 1);
        break;
      case 'ArrowDown':
        nextRow = Math.min(boardSize - 1, row + 1);
        break;
      case 'ArrowLeft':
        nextCol = Math.max(0, col - 1);
        break;
      case 'ArrowRight':
        nextCol = Math.min(boardSize - 1, col + 1);
        break;
    }
    
    // If we moved to a different cell, focus it
    if (nextRow !== row || nextCol !== col) {
      const nextSquare = document.querySelector(`.square[data-row="${nextRow}"][data-col="${nextCol}"]`);
      if (nextSquare) {
        nextSquare.focus();
      }
    }
  }
  
  // Handle Tab key for accessibility (move right, or down+beginning of line on Shift+Tab)
  if (e.key === 'Tab') {
    e.preventDefault(); // Prevent default tab behavior
    
    let nextRow = row;
    let nextCol = col;
    
    if (e.shiftKey) {
      // Move left, or up+end of line if at the beginning of a row
      if (col > 0) {
        nextCol = col - 1;
      } else {
        nextRow = Math.max(0, row - 1);
        nextCol = boardSize - 1;
      }
    } else {
      // Move right, or down+beginning of line if at the end of a row
      if (col < boardSize - 1) {
        nextCol = col + 1;
      } else {
        nextRow = Math.min(boardSize - 1, row + 1);
        nextCol = 0;
      }
    }
    
    const nextSquare = document.querySelector(`.square[data-row="${nextRow}"][data-col="${nextCol}"]`);
    if (nextSquare) {
      nextSquare.focus();
    }
  }
}

// Initialize the game when the page is loaded
document.addEventListener('DOMContentLoaded', initGame);