import { useState, useCallback } from 'react'

// Player colors and configurations
const PLAYERS = {
  red: { name: 'Red', color: 'bg-red-500', textColor: 'text-red-700', startPos: 1 },
  blue: { name: 'Blue', color: 'bg-blue-500', textColor: 'text-blue-700', startPos: 14 },
  green: { name: 'Green', color: 'bg-green-500', textColor: 'text-green-700', startPos: 27 },
  yellow: { name: 'Yellow', color: 'bg-yellow-500', textColor: 'text-yellow-700', startPos: 40 }
}

// Simplified Ludo board - 52 positions around the board
const BOARD_SIZE = 52
const SAFE_POSITIONS = [1, 9, 14, 22, 27, 35, 40, 48] // Safe spots where pieces can't be captured
const HOME_POSITIONS = {
  red: [51, 50, 49, 48, 47, 46], // Final 6 positions for red
  blue: [12, 11, 10, 9, 8, 7],
  green: [25, 24, 23, 22, 21, 20],
  yellow: [38, 37, 36, 35, 34, 33]
}

function App() {
  const [gameStarted, setGameStarted] = useState(false)
  const [selectedPlayers, setSelectedPlayers] = useState(['red', 'blue'])
  const [currentPlayer, setCurrentPlayer] = useState('red')
  const [diceValue, setDiceValue] = useState(null)
  const [gameState, setGameState] = useState('waiting') // waiting, rolling, moving, finished
  const [winner, setWinner] = useState(null)
  const [playerPieces, setPlayerPieces] = useState({
    red: [{ id: 1, position: -1, inHome: false, finished: false }],
    blue: [{ id: 1, position: -1, inHome: false, finished: false }],
    green: [{ id: 1, position: -1, inHome: false, finished: false }],
    yellow: [{ id: 1, position: -1, inHome: false, finished: false }]
  })
  const [moveablePieces, setMoveablePieces] = useState([])
  const [gameHistory, setGameHistory] = useState([])

  // Roll dice
  const rollDice = () => {
    if (gameState !== 'waiting') return
    
    setGameState('rolling')
    
    // Animate dice roll
    let rollCount = 0
    const rollInterval = setInterval(() => {
      setDiceValue(Math.floor(Math.random() * 6) + 1)
      rollCount++
      
      if (rollCount >= 10) {
        clearInterval(rollInterval)
        const finalValue = Math.floor(Math.random() * 6) + 1
        setDiceValue(finalValue)
        
        // Check which pieces can move
        const moveable = getMovablePieces(currentPlayer, finalValue)
        setMoveablePieces(moveable)
        
        if (moveable.length === 0) {
          // No valid moves, switch player
          setTimeout(() => {
            nextPlayer()
          }, 1500)
        } else {
          setGameState('moving')
        }
      }
    }, 100)
  }

  // Get pieces that can move
  const getMovablePieces = useCallback((player, diceRoll) => {
    const pieces = playerPieces[player]
    const moveable = []
    
    pieces.forEach(piece => {
      if (piece.finished) return
      
      // Piece not on board - can only move with 6
      if (piece.position === -1) {
        if (diceRoll === 6) {
          moveable.push(piece.id)
        }
        return
      }
      
      // Piece on board - check if move is valid
      const newPos = calculateNewPosition(player, piece.position, diceRoll)
      if (newPos !== null) {
        moveable.push(piece.id)
      }
    })
    
    return moveable
  }, [playerPieces])

  // Calculate new position after move
  const calculateNewPosition = (player, currentPos, steps) => {
    const startPos = PLAYERS[player].startPos
    
    // If piece is in home stretch
    if (HOME_POSITIONS[player].includes(currentPos)) {
      const homeIndex = HOME_POSITIONS[player].indexOf(currentPos)
      const newHomeIndex = homeIndex + steps
      
      if (newHomeIndex >= HOME_POSITIONS[player].length) {
        return null // Can't move beyond finish
      }
      
      return HOME_POSITIONS[player][newHomeIndex]
    }
    
    // Normal board movement
    let newPos = (currentPos + steps - 1) % BOARD_SIZE + 1
    
    // Check if entering home stretch
    const homeEntry = HOME_POSITIONS[player][0]
    if (currentPos < homeEntry && newPos >= homeEntry) {
      // Calculate how many steps into home stretch
      const stepsIntoHome = newPos - homeEntry
      if (stepsIntoHome < HOME_POSITIONS[player].length) {
        return HOME_POSITIONS[player][stepsIntoHome]
      }
    }
    
    return newPos
  }

  // Move piece
  const movePiece = (pieceId) => {
    if (gameState !== 'moving') return
    
    const player = currentPlayer
    const piece = playerPieces[player].find(p => p.id === pieceId)
    
    if (!piece || !moveablePieces.includes(pieceId)) return
    
    let newPosition
    
    // Piece entering board
    if (piece.position === -1) {
      newPosition = PLAYERS[player].startPos
    } else {
      newPosition = calculateNewPosition(player, piece.position, diceValue)
    }
    
    if (newPosition === null) return
    
    // Check if piece reaches finish
    const isFinished = newPosition === HOME_POSITIONS[player][HOME_POSITIONS[player].length - 1]
    
    // Update piece position
    setPlayerPieces(prev => ({
      ...prev,
      [player]: prev[player].map(p => 
        p.id === pieceId 
          ? { ...p, position: newPosition, finished: isFinished }
          : p
      )
    }))
    
    // Check for captures (simplified - only if not on safe position)
    if (!SAFE_POSITIONS.includes(newPosition) && !isFinished) {
      checkCaptures(newPosition, player)
    }
    
    // Add to history
    setGameHistory(prev => [...prev, {
      player,
      action: piece.position === -1 ? 'entered' : 'moved',
      from: piece.position,
      to: newPosition,
      dice: diceValue
    }])
    
    // Check win condition
    if (isFinished) {
      const allFinished = playerPieces[player].every(p => p.finished || p.id === pieceId)
      if (allFinished) {
        setWinner(player)
        setGameState('finished')
        return
      }
    }
    
    // Next turn (extra turn for 6 or capture)
    if (diceValue === 6) {
      // Extra turn for rolling 6
      setGameState('waiting')
      setMoveablePieces([])
    } else {
      nextPlayer()
    }
  }

  // Check for captures
  const checkCaptures = (position, currentPlayer) => {
    Object.keys(playerPieces).forEach(player => {
      if (player === currentPlayer) return
      
      setPlayerPieces(prev => ({
        ...prev,
        [player]: prev[player].map(piece => 
          piece.position === position 
            ? { ...piece, position: -1 } // Send back to start
            : piece
        )
      }))
    })
  }

  // Next player
  const nextPlayer = () => {
    const players = selectedPlayers
    const currentIndex = players.indexOf(currentPlayer)
    const nextIndex = (currentIndex + 1) % players.length
    setCurrentPlayer(players[nextIndex])
    setGameState('waiting')
    setMoveablePieces([])
  }

  // Start game
  const startGame = () => {
    setGameStarted(true)
    setCurrentPlayer(selectedPlayers[0])
    setGameState('waiting')
    setWinner(null)
    setGameHistory([])
    
    // Initialize pieces for selected players
    const initialPieces = {}
    selectedPlayers.forEach(player => {
      initialPieces[player] = [{ id: 1, position: -1, inHome: false, finished: false }]
    })
    setPlayerPieces(initialPieces)
  }

  // Reset game
  const resetGame = () => {
    setGameStarted(false)
    setCurrentPlayer('red')
    setDiceValue(null)
    setGameState('waiting')
    setWinner(null)
    setMoveablePieces([])
    setGameHistory([])
  }

  // Toggle player selection
  const togglePlayer = (player) => {
    if (selectedPlayers.includes(player)) {
      if (selectedPlayers.length > 2) {
        setSelectedPlayers(prev => prev.filter(p => p !== player))
      }
    } else {
      if (selectedPlayers.length < 4) {
        setSelectedPlayers(prev => [...prev, player])
      }
    }
  }

  // Get piece at position
  const getPieceAtPosition = (position) => {
    for (const [player, pieces] of Object.entries(playerPieces)) {
      if (!selectedPlayers.includes(player)) continue
      
      const piece = pieces.find(p => p.position === position)
      if (piece) {
        return { player, piece }
      }
    }
    return null
  }

  // Render board position
  const renderBoardPosition = (position) => {
    const pieceData = getPieceAtPosition(position)
    const isSafe = SAFE_POSITIONS.includes(position)
    const isMoveable = pieceData && moveablePieces.includes(pieceData.piece.id) && pieceData.player === currentPlayer
    
    return (
      <div
        key={position}
        className={`
          w-8 h-8 border border-gray-400 flex items-center justify-center text-xs font-bold relative
          ${isSafe ? 'bg-yellow-100' : 'bg-white'}
          ${isMoveable ? 'ring-2 ring-blue-500 cursor-pointer animate-pulse' : ''}
        `}
        onClick={() => isMoveable && movePiece(pieceData.piece.id)}
      >
        <span className="text-gray-500">{position}</span>
        
        {pieceData && (
          <div className={`
            absolute inset-1 rounded-full ${PLAYERS[pieceData.player].color} 
            flex items-center justify-center text-white text-xs font-bold
            ${isMoveable ? 'animate-bounce' : ''}
          `}>
            {pieceData.piece.id}
          </div>
        )}
        
        {isSafe && (
          <div className="absolute -top-1 -right-1 text-yellow-600">⭐</div>
        )}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 to-purple-600 flex flex-col items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-4xl w-full">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">🎲 Ludo Mini</h1>
          <p className="text-gray-600">Simplified Ludo for 2-4 players</p>
        </div>

        {/* Player Selection */}
        {!gameStarted && (
          <div className="mb-6">
            <h3 className="font-bold text-gray-800 mb-3">Select Players (2-4):</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(PLAYERS).map(([key, player]) => (
                <button
                  key={key}
                  onClick={() => togglePlayer(key)}
                  className={`
                    p-4 rounded-lg border-2 transition-all
                    ${selectedPlayers.includes(key)
                      ? `${player.color} text-white border-gray-800`
                      : 'bg-gray-100 text-gray-700 border-gray-300 hover:border-gray-400'
                    }
                  `}
                >
                  <div className="font-bold">{player.name}</div>
                  <div className="text-sm">Player {key}</div>
                </button>
              ))}
            </div>
            <p className="text-sm text-gray-600 mt-2">
              Selected: {selectedPlayers.length} players
            </p>
          </div>
        )}

        {/* Game Controls */}
        {!gameStarted && (
          <div className="text-center mb-6">
            <button
              onClick={startGame}
              disabled={selectedPlayers.length < 2}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 text-white font-bold py-3 px-6 rounded-lg transition-colors"
            >
              Start Game
            </button>
          </div>
        )}

        {/* Game Area */}
        {gameStarted && (
          <div className="space-y-6">
            {/* Current Player & Dice */}
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-4">
                <div className={`px-4 py-2 rounded-lg ${PLAYERS[currentPlayer].color} text-white font-bold`}>
                  {PLAYERS[currentPlayer].name}'s Turn
                </div>
                
                {gameState === 'waiting' && (
                  <button
                    onClick={rollDice}
                    className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-lg transition-colors"
                  >
                    Roll Dice 🎲
                  </button>
                )}
              </div>
              
              {diceValue && (
                <div className="flex items-center gap-2">
                  <span className="font-bold">Dice:</span>
                  <div className="w-12 h-12 bg-white border-2 border-gray-800 rounded flex items-center justify-center text-2xl font-bold">
                    {diceValue}
                  </div>
                </div>
              )}
            </div>

            {/* Game Status */}
            <div className="text-center">
              {gameState === 'rolling' && (
                <p className="text-lg font-medium text-gray-700">🎲 Rolling dice...</p>
              )}
              {gameState === 'moving' && moveablePieces.length > 0 && (
                <p className="text-lg font-medium text-green-700">
                  Click a glowing piece to move it!
                </p>
              )}
              {gameState === 'moving' && moveablePieces.length === 0 && (
                <p className="text-lg font-medium text-red-700">No valid moves!</p>
              )}
              {winner && (
                <div className="bg-green-100 p-4 rounded-lg">
                  <p className="text-2xl font-bold text-green-800">
                    🎉 {PLAYERS[winner].name} Wins! 🎉
                  </p>
                </div>
              )}
            </div>

            {/* Simplified Board */}
            <div className="bg-gray-100 p-6 rounded-lg">
              <div className="grid grid-cols-13 gap-1 max-w-2xl mx-auto">
                {/* Top row */}
                {Array.from({length: 13}, (_, i) => renderBoardPosition(i + 1))}
                
                {/* Middle rows with sides */}
                {Array.from({length: 3}, (_, row) => (
                  <div key={`row-${row}`} className="contents">
                    {/* Left side */}
                    {renderBoardPosition(52 - row)}
                    
                    {/* Middle empty spaces */}
                    {Array.from({length: 11}, (_, i) => (
                      <div key={`empty-${row}-${i}`} className="w-8 h-8"></div>
                    ))}
                    
                    {/* Right side */}
                    {renderBoardPosition(14 + row)}
                  </div>
                ))}
                
                {/* Bottom row */}
                {Array.from({length: 13}, (_, i) => renderBoardPosition(39 - i))}
              </div>
            </div>

            {/* Player Status */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {selectedPlayers.map(player => {
                const pieces = playerPieces[player] || []
                const activePieces = pieces.filter(p => p.position !== -1 && !p.finished).length
                const finishedPieces = pieces.filter(p => p.finished).length
                
                return (
                  <div key={player} className={`p-3 rounded-lg border-2 ${
                    currentPlayer === player ? 'border-gray-800 bg-gray-50' : 'border-gray-300'
                  }`}>
                    <div className={`font-bold ${PLAYERS[player].textColor} mb-2`}>
                      {PLAYERS[player].name}
                    </div>
                    <div className="text-sm space-y-1">
                      <div>Home: {pieces.length - activePieces - finishedPieces}</div>
                      <div>Active: {activePieces}</div>
                      <div>Finished: {finishedPieces}</div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Game History */}
            {gameHistory.length > 0 && (
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-bold text-gray-800 mb-2">Recent Moves:</h3>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {gameHistory.slice(-5).map((move, index) => (
                    <div key={index} className="text-sm text-gray-600">
                      <span className={`font-bold ${PLAYERS[move.player].textColor}`}>
                        {PLAYERS[move.player].name}
                      </span>
                      {' '}rolled {move.dice} and {move.action}
                      {move.action === 'moved' && ` from ${move.from} to ${move.to}`}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reset Button */}
            <div className="text-center">
              <button
                onClick={resetGame}
                className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
              >
                New Game
              </button>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="mt-6 text-center">
          <p className="text-gray-600 text-sm">
            🎯 Get your piece around the board and into the finish zone<br/>
            ⭐ Safe positions • 🎲 Roll 6 to enter or get extra turn • 💥 Capture opponents
          </p>
        </div>

        {/* Rules */}
        {!gameStarted && (
          <div className="mt-6 bg-indigo-50 p-4 rounded-lg">
            <h3 className="font-bold text-indigo-800 mb-2">📋 Mini Ludo Rules</h3>
            <ul className="text-sm text-indigo-700 space-y-1">
              <li>• Roll 6 to bring your piece onto the board</li>
              <li>• Move clockwise around the 52-position board</li>
              <li>• Land on opponents to send them back home</li>
              <li>• Safe positions (⭐) protect from capture</li>
              <li>• Rolling 6 gives you an extra turn</li>
              <li>• First to get all pieces to finish wins!</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

export default App