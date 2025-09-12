// Game lobby and room management
let currentRoom = null;
let currentPlayer = null;
let pollingInterval = null;

// Initialize the lobby
function initLobby() {
  console.log("Initializing lobby...");
  
  const createBtn = document.getElementById('create-game');
  const joinBtn = document.getElementById('join-game');
  const copyBtn = document.getElementById('copy-room-id');
  
  console.log("Create button:", createBtn);
  console.log("Join button:", joinBtn);
  console.log("Copy button:", copyBtn);
  
  if (createBtn) createBtn.addEventListener('click', createGame);
  if (joinBtn) joinBtn.addEventListener('click', joinGame);
  if (copyBtn) copyBtn.addEventListener('click', copyRoomId);
  
  // Hide game screen initially
  const lobbyScreen = document.getElementById('lobby-screen');
  const gameScreen = document.getElementById('game-screen');
  
  if (lobbyScreen) lobbyScreen.classList.remove('hidden');
  if (gameScreen) gameScreen.classList.add('hidden');
  
  console.log("Lobby initialized successfully");
}

// Call initLobby when the page loads
document.addEventListener('DOMContentLoaded', initLobby);

async function createGame() {
  const playerName = document.getElementById('player-name-create').value.trim(); // Fixed ID
  const roomName = document.getElementById('room-name').value.trim() || 'My Scrabble Game';
  
  if (!playerName) {
    displayErrorMessage("Please enter your name");
    return;
  }

  console.log('Creating game with name:', roomName);

  try {
    // Create room
    const roomRes = await fetch('http://localhost:8000/create_room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        name: roomName,
        maxPlayers: 4
      })
    });
    
    if (!roomRes.ok) {
      const errorText = await roomRes.text();
      console.error('Room creation failed:', errorText);
      throw new Error(`Failed to create game room: ${errorText}`);
    }
    
    const roomData = await roomRes.json();
    console.log('Room created:', roomData);
    
    // Wait a moment before joining (to avoid race condition)
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Join the created room
    const joinRes = await fetch(`http://localhost:8000/join_room/${roomData.roomId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: playerName,
        score: 0
      })
    });
    
    if (!joinRes.ok) {
      const errorText = await joinRes.text();
      console.error('Join room failed:', errorText);
      throw new Error(`Failed to join game room: ${errorText}`);
    }
    
    const joinData = await joinRes.json();
    console.log('Joined room:', joinData);
    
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
    
    // Display initial letters if provided
    if (joinData.playerLetters) {
      displayPlayerLetters(joinData.playerLetters);
    }
    
    // Update letters remaining count
    if (joinData.lettersRemaining !== undefined) {
      updateLettersRemaining(joinData.lettersRemaining);
    }
    
    // Switch to game screen
    showGameScreen();
    
    // Wait a moment before starting polling
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Start polling for room updates
    startRoomPolling();
    
  } catch (error) {
    console.error('Error creating game:', error);
    displayErrorMessage(`Failed to create game: ${error.message}`);
  }
}

async function joinGame() {
  console.log("=== JOIN GAME FUNCTION CALLED ===");
  
  const playerNameElement = document.getElementById('player-name-join');
  const roomIdElement = document.getElementById('room-id');
  
  console.log("Player name element:", playerNameElement);
  console.log("Room ID element:", roomIdElement);
  
  const playerName = playerNameElement ? playerNameElement.value.trim() : '';
  const roomIdInput = roomIdElement ? roomIdElement.value.trim() : '';
  
  console.log("Player name:", playerName);
  console.log("Room ID:", roomIdInput);
  
  if (!playerName || !roomIdInput) {
    console.log("Missing required fields");
    displayErrorMessage("Please enter your name and room ID");
    return;
  }

  try {
    const joinRes = await fetch(`http://localhost:8000/join_room/${roomIdInput}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: playerName,
        score: 0
      })
    });
    
    if (!joinRes.ok) throw new Error('Failed to join game room');
    
    const joinData = await joinRes.json();
    console.log('Joined room:', joinData); // Add debugging
    
    // Save current room and player info
    currentRoom = {
      id: joinData.roomId,
      name: joinData.name || `Room ${roomIdInput}`, // Now this should work with the backend fix
      status: joinData.status
    };
    
    currentPlayer = {
      id: joinData.playerId,
      name: playerName,
      score: 0
    };
    
    // Display initial letters if provided
    if (joinData.playerLetters) {
      displayPlayerLetters(joinData.playerLetters);
    }
    
    // Update letters remaining count
    if (joinData.lettersRemaining !== undefined) {
      updateLettersRemaining(joinData.lettersRemaining);
    }
    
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
    const res = await fetch(`http://localhost:8000/room/${currentRoom.id}?player_id=${currentPlayer.id}`);
    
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
    
    // Update player letters if available
    if (roomData.playerLetters) {
      displayPlayerLetters(roomData.playerLetters);
    }
    
    // Update letters remaining
    if (roomData.lettersRemaining !== undefined) {
      updateLettersRemaining(roomData.lettersRemaining);
    }
    
    // Update game history display
    if (roomData.moveHistory && roomData.players) {
      displayGameHistory(roomData.moveHistory, roomData.players);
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