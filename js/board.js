// Board configuration and creation
const boardSize = 15;
const specialSquares = {
  tripleWord: [
    [0, 0], [0, 7], [0, 14],
    [7, 0], [7, 14],
    [14, 0], [14, 7], [14, 14]
  ],
  doubleWord: [
    [1, 1], [2, 2], [3, 3], [4, 4],
    [13, 13], [12, 12], [11, 11], [10, 10],
    [1, 13], [2, 12], [3, 11], [4, 10],
    [10, 4], [11, 3], [12, 2], [13, 1]
  ],
  tripleLetter: [
    [1, 5], [1, 9],
    [5, 1], [5, 5], [5, 9], [5, 13],
    [9, 1], [9, 5], [9, 9], [9, 13],
    [13, 5], [13, 9]
  ],
  doubleLetter: [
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
};

function createBoard() {
  const board = document.getElementById('board');
  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      const square = document.createElement('div');
      square.classList.add('square');
      square.dataset.row = row;
      square.dataset.col = col;
      
      // Set placeholder variable
      let placeholder = '';
      
      // Assign special square classes and placeholders
      if (row === 7 && col === 7) {
        square.classList.add('center-star');
        placeholder = '★';
      } else if (specialSquares.tripleWord.some(([r, c]) => r === row && c === col)) {
        square.classList.add('triple-word');
        placeholder = 'TW';
      } else if (specialSquares.doubleWord.some(([r, c]) => r === row && c === col)) {
        square.classList.add('double-word');
        placeholder = 'DW';
      } else if (specialSquares.tripleLetter.some(([r, c]) => r === row && c === col)) {
        square.classList.add('triple-letter');
        placeholder = 'TL';
      } else if (specialSquares.doubleLetter.some(([r, c]) => r === row && c === col)) {
        square.classList.add('double-letter');
        placeholder = 'DL';
      }
      
      // Store placeholder in dataset for reference
      square.dataset.placeholder = placeholder;
      
      // Set initial content as placeholder
      square.textContent = placeholder;
      
      // Make smaller font for placeholders
      if (placeholder) {
        square.style.fontSize = '0.75rem';
      }

      // Make editable
      square.contentEditable = true;
      square.addEventListener('input', handleInput);
      square.addEventListener('keydown', handleKeydown);
      square.addEventListener('focus', handleFocus);
      square.addEventListener('blur', handleBlur);

      board.appendChild(square);
    }
  }
}

function refreshBoardDisplay() {
  const squares = document.querySelectorAll('.square');
  squares.forEach(square => {
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);
    
    if (boardState[row][col]) {
      // Display the letter
      square.textContent = boardState[row][col];
      square.classList.add('tile');
      square.style.fontSize = '1.5rem';
    } else {
      // Display placeholder
      square.textContent = square.dataset.placeholder;
      square.classList.remove('tile');
      if (square.dataset.placeholder) {
        square.style.fontSize = '0.75rem';
      }
    }
  });
}

function disableBoard() {
  const squares = document.querySelectorAll('.square');
  squares.forEach(square => {
    square.contentEditable = false;
    square.classList.add('opacity-50');
  });
  
  document.getElementById('submit').disabled = true;
  document.getElementById('end-game').disabled = true;
}

function determineDirection() {
  // Default to horizontal
  return 'horizontal';
}

