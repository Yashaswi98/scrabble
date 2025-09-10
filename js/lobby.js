// Game lobby and room management
let currentRoom = null;
let currentPlayer = null;
let pollingInterval = null;

// Initialize the lobby
function initLobby() {
  document.getElementById('create-game').addEventListener('click', createGame);
  document.getElementById('join-game').addEventListener('click', joinGame);
  document.getElementById('copy-room-id').addEventListener('click', copyRoomId);
  
  // Hide game screen initially
  document.getElementById('lobby-screen').classList.remove('hidden');
  document.getElementById('game-screen').classList.add('hidden');
}

async function createGame() {
  const playerName = document.getElementById('player-name-create').value.trim();
  const roomName = document.getElementById('room-name').value.trim() || "Scrabble Game";
  
  if (!playerName) {
    displayErrorMessage("Please enter your name");
    return;
  }
  
  try {
    // First create the room
    const roomRes = await fetch('http://localhost:8000/create_room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        name: roomName,
        maxPlayers: 4,
        roomId: ''  // Server will generate one
      })
    });
    
    if (!roomRes.ok) throw new Error('Failed to create game room');
    
    const roomData = await roomRes.json();
    
    // Then join as first player
    const joinRes = await fetch(`http://localhost:8000/join_room/${roomData.roomId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: playerName,
        id: '',  // Server will generate one
        score: 0
      })
    });
    
    if (!joinRes.ok) throw new Error('Failed to join game room');
    
    const joinData = await joinRes.json();
    
    // Save current room and player info
    currentRoom = {
      id: joinData.roomId,
      name: roomName,
      status: joinData.status
    };
    
    currentPlayer = {
      id: joinData.playerId,
      name: playerName,
      score: 0
    };
    
    // Switch to game screen
    showGameScreen();
    
    // Start polling for room updates
    startRoomPolling();
    
  } catch (error) {
    console.error('Error creating game:', error);
    displayErrorMessage("Failed to create game. Please try again.");
  }
}

async function joinGame() {
  const playerName = document.getElementById('player-name-join').value.trim();
  const roomId = document.getElementById('room-id').value.trim();
  
  if (!playerName) {
    displayErrorMessage("Please enter your name");
    return;
  }
  
  if (!roomId) {
    displayErrorMessage("Please enter a room ID");
    return;
  }
  
  try {
    // Join the room
    const joinRes = await fetch(`http://localhost:8000/join_room/${roomId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: playerName,
        id: '',  // Server will generate one
        score: 0
      })
    });
    
    if (!joinRes.ok) {
      const errorData = await joinRes.json();
      throw new Error(errorData.detail || 'Failed to join game room');
    }
    
    const joinData = await joinRes.json();
    
    // Save current room and player info
    currentRoom = {
      id: joinData.roomId,
      status: joinData.status
    };
    
    currentPlayer = {
      id: joinData.playerId,
      name: playerName,
      score: 0
    };
    
    // Switch to game screen
    showGameScreen();
    
    // Start polling for room updates
    startRoomPolling();
    
  } catch (error) {
    console.error('Error joining game:', error);
    displayErrorMessage(`Failed to join game: ${error.message}`);
  }
}

function showGameScreen() {
  document.getElementById('lobby-screen').classList.add('hidden');
  document.getElementById('game-screen').classList.remove('hidden');
  
  // Set room ID display
  document.getElementById('display-room-id').textContent = currentRoom.id;
  document.getElementById('room-title').textContent = currentRoom.name || "Game Room";
  
  // Initialize the game board
  initGame(currentRoom.id, currentPlayer.id);
}

function startRoomPolling() {
  // Clear any existing polling
  if (pollingInterval) clearInterval(pollingInterval);
  
  // Poll for room updates every 2 seconds
  pollingInterval = setInterval(pollRoomStatus, 2000);
  
  // Do an immediate poll
  pollRoomStatus();
}

// In your pollRoomStatus function in lobby.js
async function pollRoomStatus() {
  if (!currentRoom || !currentRoom.id) return;
  
  try {
    const res = await fetch(`http://localhost:8000/room/${currentRoom.id}`);
    
    if (!res.ok) {
      if (res.status === 404) {
        // Room no longer exists
        clearInterval(pollingInterval);
        displayErrorMessage("Game room no longer exists");
        return;
      }
      throw new Error('Failed to get room status');
    }
    
    const roomData = await res.json();
    
    // Update room info
    currentRoom.status = roomData.status;
    currentRoom.name = roomData.name;
    
    // Update UI based on room data
    updatePlayersUI(roomData.players);
    updateGameStatusUI(roomData);
    
    // Update board from server
    updateBoardFromServer(roomData.board);
    
    // Get move history to color tiles by player
    if (roomData.moveHistory) {
      updateBoardWithPlayerColors(roomData.moveHistory);
    }
    
  } catch (error) {
    console.error('Error polling room status:', error);
  }
}

function updatePlayersUI(players) {
  const playersList = document.getElementById('players-list');
  playersList.innerHTML = '';
  
  players.forEach(player => {
    const isCurrentPlayer = player.id === currentPlayer.id;
    const isActivePlayer = player.isActive;
    
    const playerCard = document.createElement('div');
    playerCard.className = `p-3 rounded ${isActivePlayer ? 'bg-yellow-100 border-yellow-400' : 'bg-gray-100'} 
                           ${isCurrentPlayer ? 'border-l-4 border-blue-500' : ''}`;
    
    playerCard.innerHTML = `
      <div class="flex justify-between items-center">
        <div>
          <div class="font-bold">${player.name} ${isCurrentPlayer ? '(You)' : ''}</div>
          <div class="text-sm text-gray-600">${isActivePlayer ? 'Current Turn' : ''}</div>
        </div>
        <div class="text-2xl font-bold">${player.score}</div>
      </div>
    `;
    
    playersList.appendChild(playerCard);
  });
}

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
      
      // Stop polling since game is over
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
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
      document.getElementById('submit-move').disabled = false;
      document.getElementById('pass-turn').disabled = false;
    } else {
      currentTurn.textContent = `Waiting for ${roomData.currentPlayer.name} to make a move...`;
      currentTurn.className = 'w-full bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-2 mb-4 rounded';
      document.getElementById('submit-move').disabled = true;
      document.getElementById('pass-turn').disabled = true;
    }
  }
}

function copyRoomId() {
  const roomId = document.getElementById('display-room-id').textContent;
  navigator.clipboard.writeText(roomId).then(() => {
    const copyBtn = document.getElementById('copy-room-id');
    copyBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyBtn.textContent = 'Copy';
    }, 2000);
  });
}

// Initialize the lobby when the page loads
document.addEventListener('DOMContentLoaded', initLobby);