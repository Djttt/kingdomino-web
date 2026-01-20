import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { GamePhase, Domino, Grid, TerrainType } from './types';
import { INITIAL_DECK, BOARD_SIZE } from './constants';
import { createInitialGrid, placeDomino, calculateScore, checkValidPlacement } from './utils/gameLogic';
import Board from './components/Board';
import Drafting from './components/Drafting';
import Controls from './components/Controls';
import Tile from './components/Tile';
import RulesModal from './components/RulesModal';
import { translations, Language } from './translations';
import { Trophy, RefreshCw, BookOpen, Globe } from 'lucide-react';

const App: React.FC = () => {
  // Localization State
  const [lang, setLang] = useState<Language>('zh');
  const t = translations[lang];

  // LAN Room State
  const [serverUrl, setServerUrl] = useState('http://localhost:3001');
  const [roomId, setRoomId] = useState('');
  const [playerName, setPlayerName] = useState('Player');
  const [rooms, setRooms] = useState<Array<{ roomId: string; players: Array<{ playerId: string; name: string; connected: boolean }> }>>([]);
  const [roomState, setRoomState] = useState<{ roomId: string; players: Array<{ playerId: string; name: string; connected: boolean }> } | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const playerIdRef = useRef<string>(crypto.randomUUID());

  // Lobby State
  const [gameStarted, setGameStarted] = useState(false);
  const [botCount, setBotCount] = useState(0);
  const [playerViews, setPlayerViews] = useState<Array<{ id: string; name: string; isBot: boolean; grid: Grid }>>([]);
  const [activePlayerIndex, setActivePlayerIndex] = useState(0);
  const [draftIndex, setDraftIndex] = useState(0);
  const [currentLineTiles, setCurrentLineTiles] = useState<Domino[]>([]);
  const [nextLineTiles, setNextLineTiles] = useState<Domino[]>([]);
  const [currentLineOrder, setCurrentLineOrder] = useState<string[]>([]);
  const [nextLineAssignments, setNextLineAssignments] = useState<Array<string | null>>([]);

  // Game State
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const [deck, setDeck] = useState<Domino[]>([]);
  const [playerGrid, setPlayerGrid] = useState<Grid>(createInitialGrid());
  const [phase, setPhase] = useState<GamePhase>(GamePhase.DRAFTING);
  const [score, setScore] = useState(0);
  
  // Placement State
  const [selectedTile, setSelectedTile] = useState<Domino | null>(null);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Modal State
  const [showRules, setShowRules] = useState(false);

  // Initialize Game
  useEffect(() => {
    if (gameStarted) {
      startNewGame(playerCount);
    }
  }, [playerCount, gameStarted]);

  useEffect(() => {
    refreshRooms();
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const tilesPerRound = useMemo(() => (playerCount === 2 ? 4 : playerCount), [playerCount]);

  const buildDeckForPlayers = (count: 2 | 3 | 4, sourceDeck: Domino[]) => {
    const total = sourceDeck.length;
    if (count === 4) return sourceDeck;
    const removalRatio = count === 3 ? 0.25 : 0.5; // 12/48 or 24/48
    const removeCount = Math.max(0, Math.round(total * removalRatio));
    const targetSize = Math.max(1, total - removeCount);
    return sourceDeck.slice(0, targetSize);
  };

  const buildInitialDraftOrder = (players: Array<{ id: string }>, count: 2 | 3 | 4) => {
    const ids = players.map(p => p.id);
    if (count === 2) {
      const kings = [ids[0], ids[0], ids[1], ids[1]];
      return kings.sort(() => Math.random() - 0.5);
    }
    return ids.sort(() => Math.random() - 0.5);
  };

  const dealLineFromDeck = (source: Domino[], count: number) => {
    const line = source.slice(0, count).sort((a, b) => a.id - b.id);
    const rest = source.slice(count);
    return { line, rest };
  };

  const sendStateUpdate = (views: Array<{ id: string; name: string; isBot: boolean; grid: Grid }>) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'state_update', payload: { players: views } }));
  };

  const generateRoomId = () => {
    const seed = Math.random().toString(36).slice(2, 7);
    return `room-${seed}`;
  };

  const handleCreateRoom = () => {
    const targetRoomId = roomId.trim() || generateRoomId();
    setRoomId(targetRoomId);
    joinRoom(targetRoomId);
  };

  const handleStartGame = () => {
    if (!roomId.trim()) {
      setRoomError(t.roomIdRequired);
      return;
    }
    handleCreateRoom();
    setGameStarted(true);
    startNewGame(playerCount);
  };

  useEffect(() => {
    if (botCount > playerCount - 1) {
      setBotCount(Math.max(0, playerCount - 1));
    }
  }, [botCount, playerCount]);

  const refreshRooms = async () => {
    try {
      setRoomError(null);
      const res = await fetch(`${serverUrl.replace(/\/$/, '')}/rooms`);
      if (!res.ok) throw new Error('fetch_failed');
      const data = await res.json();
      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
    } catch (err) {
      setRoomError(t.roomFetchError);
    }
  };

  const joinRoom = (targetRoomId: string) => {
    if (!targetRoomId.trim()) {
      setRoomError(t.roomIdRequired);
      return;
    }

    setRoomError(null);
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    const base = serverUrl.replace(/^http/, 'ws').replace(/\/$/, '');
    const ws = new WebSocket(`${base}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      const payload = {
        roomId: targetRoomId.trim(),
        playerId: playerIdRef.current,
        name: playerName.trim() || 'Player',
      };
      ws.send(JSON.stringify({ type: 'join_room', payload }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'room_state') {
          setRoomState(msg.payload);
          const remoteState = msg.payload?.state;
          if (remoteState?.players) {
            setPlayerViews(remoteState.players);
            const me = remoteState.players.find((p: { id: string }) => p.id === playerIdRef.current);
            if (me) {
              setPlayerGrid(me.grid);
            }
          }
        } else if (msg.type === 'state_update') {
          if (msg.payload?.players) {
            setPlayerViews(msg.payload.players);
            const me = msg.payload.players.find((p: { id: string }) => p.id === playerIdRef.current);
            if (me) {
              setPlayerGrid(me.grid);
            }
          }
        } else if (msg.type === 'error') {
          setRoomError(t.roomJoinError);
        }
      } catch {
        setRoomError(t.roomJoinError);
      }
    };

    ws.onerror = () => {
      setRoomError(t.roomJoinError);
    };

    ws.onclose = () => {
      wsRef.current = null;
    };
  };

  const startNewGame = (count: 2 | 3 | 4 = playerCount) => {
    // Shuffle deck
    const shuffled = [...INITIAL_DECK].sort(() => Math.random() - 0.5);
    const trimmedDeck = buildDeckForPlayers(count, shuffled);
    setDeck(trimmedDeck);
    const mainGrid = createInitialGrid();
    setPlayerGrid(mainGrid);
    setScore(0);
    setPhase(GamePhase.DRAFTING);
    setSelectedTile(null);
    setRotation(0);
    setErrorMsg(null);
    setDraftIndex(0);
    const totalPlayers = Math.min(count, 1 + botCount);
    const views: Array<{ id: string; name: string; isBot: boolean; grid: Grid }> = [];
    views.push({ id: playerIdRef.current, name: playerName || t.youLabel, isBot: false, grid: mainGrid });
    for (let i = 0; i < totalPlayers - 1; i++) {
      views.push({ id: `bot-${i + 1}`, name: `${t.botLabel} ${i + 1}`, isBot: true, grid: createInitialGrid() });
    }
    setPlayerViews(views);
    setActivePlayerIndex(0);
    const tilesInRound = count === 2 ? 4 : count;
    let rest = trimmedDeck;
    const currentDeal = dealLineFromDeck(rest, tilesInRound);
    rest = currentDeal.rest;
    const nextDeal = dealLineFromDeck(rest, tilesInRound);
    rest = nextDeal.rest;

    setCurrentLineTiles(currentDeal.line);
    setNextLineTiles(nextDeal.line);
    setNextLineAssignments(Array(nextDeal.line.length).fill(null));
    setCurrentLineOrder(buildInitialDraftOrder(views, count));
    setDraftIndex(0);
    setDeck(rest);
    sendStateUpdate(views);
  };

  // Handlers
  const assignNextLineSlot = (tileId: number, playerId: string) => {
    const index = nextLineTiles.findIndex(tile => tile.id === tileId);
    if (index === -1) return false;
    if (nextLineAssignments[index]) return false;
    const updated = [...nextLineAssignments];
    updated[index] = playerId;
    setNextLineAssignments(updated);
    return true;
  };

  const advanceAfterPlacement = () => {
    const nextIndex = draftIndex + 1;

    if (nextIndex >= currentLineTiles.length) {
      if (nextLineTiles.length === 0) {
        setPhase(GamePhase.GAME_OVER);
        return;
      }

      const nextOrder = nextLineAssignments.map(id => id || playerIdRef.current);
      setCurrentLineTiles(nextLineTiles);
      setCurrentLineOrder(nextOrder);

      const deal = dealLineFromDeck(deck, tilesPerRound);
      setNextLineTiles(deal.line);
      setNextLineAssignments(Array(deal.line.length).fill(null));
      setDeck(deal.rest);

      setDraftIndex(0);
      setPhase(GamePhase.DRAFTING);
      setSelectedTile(null);
      setRotation(0);
      return;
    }

    setDraftIndex(nextIndex);
    setPhase(GamePhase.DRAFTING);
    setSelectedTile(null);
    setRotation(0);
  };

  const handleDraftSelect = (domino: Domino) => {
    if (phase !== GamePhase.DRAFTING) return;
    const activePlayerId = currentLineOrder[draftIndex];
    if (activePlayerId !== playerIdRef.current) return;
    if (nextLineTiles.length === 0) return;

    if (!assignNextLineSlot(domino.id, activePlayerId)) return;

    const tileToPlace = currentLineTiles[draftIndex];
    if (tileToPlace) {
      setSelectedTile(tileToPlace);
      setPhase(GamePhase.PLACING);
    }
  };

  useEffect(() => {
    if (phase !== GamePhase.DRAFTING) return;
    const activePlayerId = currentLineOrder[draftIndex];
    if (!activePlayerId || activePlayerId !== playerIdRef.current) return;
    if (nextLineTiles.length > 0) return;
    const tileToPlace = currentLineTiles[draftIndex];
    if (!tileToPlace) return;
    setSelectedTile(tileToPlace);
    setPhase(GamePhase.PLACING);
  }, [phase, draftIndex, currentLineOrder, nextLineTiles, currentLineTiles]);

  useEffect(() => {
    if (phase !== GamePhase.DRAFTING) return;
    const activePlayerId = currentLineOrder[draftIndex];
    if (!activePlayerId || activePlayerId === playerIdRef.current) return;
    const tileToPlace = currentLineTiles[draftIndex];
    if (!tileToPlace) return;

    const timer = setTimeout(() => {
      if (nextLineTiles.length > 0) {
        const availableIndexes = nextLineAssignments
          .map((id, idx) => (id ? null : idx))
          .filter((idx): idx is number => idx !== null);
        const chosenIndex = availableIndexes[Math.floor(Math.random() * availableIndexes.length)];
        if (chosenIndex !== undefined) {
          const updated = [...nextLineAssignments];
          updated[chosenIndex] = activePlayerId;
          setNextLineAssignments(updated);
        }
      }

      setPlayerViews((prev) => {
        const next = prev.map(p => ({ ...p }));
        const botIndex = next.findIndex(p => p.id === activePlayerId);
        if (botIndex === -1) return prev;
        let botGrid = next[botIndex].grid;
        const placement = findValidPlacement(botGrid, tileToPlace);
        if (placement) {
          botGrid = placeDomino(botGrid, tileToPlace, placement.r, placement.c, placement.rotation);
        }
        next[botIndex] = { ...next[botIndex], grid: botGrid };
        sendStateUpdate(next);
        return next;
      });

      advanceAfterPlacement();
    }, 350);

    return () => clearTimeout(timer);
  }, [phase, draftIndex, currentLineOrder, nextLineTiles, nextLineAssignments, currentLineTiles]);

  const handleRotateCW = () => setRotation(r => (r + 90) % 360);
  const handleRotateCCW = () => setRotation(r => (r - 90 + 360) % 360);
  const toggleLanguage = () => setLang(l => l === 'en' ? 'zh' : 'en');

  const handleKeyboard = useCallback((e: KeyboardEvent) => {
    if (phase !== GamePhase.PLACING) return;
    if (e.key === 'e' || e.key === 'ArrowRight') handleRotateCW();
    if (e.key === 'q' || e.key === 'ArrowLeft') handleRotateCCW();
  }, [phase]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyboard);
    return () => window.removeEventListener('keydown', handleKeyboard);
  }, [handleKeyboard]);

  const handlePlaceTile = (r: number, c: number) => {
    if (!selectedTile) return;

    const validation = checkValidPlacement(playerGrid, selectedTile, r, c, rotation);

    if (validation.valid) {
      const newGrid = placeDomino(playerGrid, selectedTile, r, c, rotation);
      setPlayerGrid(newGrid);
      setPlayerViews((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        next[0] = { ...next[0], grid: newGrid, name: playerName || t.youLabel };
        sendStateUpdate(next);
        return next;
      });
      
      // Update Score
      const result = calculateScore(newGrid);
      setScore(result.total);

      finishTurn();
    } else {
      // Map error code to translation
      const msgKey = validation.reason as keyof typeof t;
      const potentialMsg = t[msgKey];
      // Type guard to ensure we are setting a string, not string[] (rulesContent)
      setErrorMsg(typeof potentialMsg === 'string' ? potentialMsg : (validation.reason || t.ERR_INVALID));
      setTimeout(() => setErrorMsg(null), 2000);
    }
  };

  const handleDiscard = () => {
    if(window.confirm(t.confirmDiscard)) {
        finishTurn();
    }
  };

  const findValidPlacement = (grid: Grid, domino: Domino) => {
    const rotations = [0, 90, 180, 270];
    const candidates: Array<{ r: number; c: number; rotation: number }> = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        for (const rot of rotations) {
          const result = checkValidPlacement(grid, domino, r, c, rot);
          if (result.valid) {
            candidates.push({ r, c, rotation: rot });
          }
        }
      }
    }
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  };

  const getPlacedCount = (grid: Grid) => {
    let count = 0;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c].terrain !== TerrainType.EMPTY && grid[r][c].terrain !== TerrainType.CASTLE) {
          count += 1;
        }
      }
    }
    return count;
  };

  const finishTurn = () => {
    setSelectedTile(null);
    setRotation(0);
    advanceAfterPlacement();
  };

  if (!gameStarted) {
    return (
      <div className="min-h-screen bg-stone-900 text-stone-100 flex flex-col">
        {/* Header */}
        <header className="bg-stone-950 p-4 border-b border-stone-800 flex justify-between items-center shadow-lg z-20">
          <div className="flex items-center gap-3">
            <div className="bg-pink-600 p-2 rounded-lg border-2 border-pink-400">
              <CastleIcon size={24} className="text-white" />
            </div>
            <h1 className="text-xl md:text-3xl font-bold text-amber-500 tracking-wider drop-shadow-md hidden md:block">
              {t.title}
            </h1>
          </div>

          <div className="flex gap-2 border-l border-stone-700 pl-4 ml-2">
            <button
              onClick={() => setShowRules(true)}
              className="p-2 hover:bg-stone-800 rounded-full transition-colors text-stone-400 hover:text-white"
              title={t.rules}
            >
              <BookOpen size={20} />
            </button>
            <button
              onClick={toggleLanguage}
              className="p-2 hover:bg-stone-800 rounded-full transition-colors text-stone-400 hover:text-white flex items-center gap-1"
              title="Switch Language"
            >
              <Globe size={20} />
              <span className="text-xs font-bold">{lang === 'en' ? 'ZH' : 'EN'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-3xl bg-stone-950 border border-stone-800 rounded-2xl p-6 md:p-8 shadow-2xl">
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-amber-500 mb-2">{t.createRoomTitle}</h2>
                <p className="text-sm text-stone-400 mb-6">{t.createRoomDesc}</p>

                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs text-stone-500">{t.serverAddress}</label>
                    <input
                      value={serverUrl}
                      onChange={(e) => setServerUrl(e.target.value)}
                      className="bg-stone-900 border border-stone-700 text-stone-200 text-sm rounded-md px-3 py-2"
                      placeholder="http://192.168.1.10:3001"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-xs text-stone-500">{t.roomId}</label>
                    <input
                      value={roomId}
                      onChange={(e) => setRoomId(e.target.value)}
                      className="bg-stone-900 border border-stone-700 text-stone-200 text-sm rounded-md px-3 py-2"
                      placeholder={t.roomIdPlaceholder}
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-xs text-stone-500">{t.playerName}</label>
                    <input
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      className="bg-stone-900 border border-stone-700 text-stone-200 text-sm rounded-md px-3 py-2"
                      placeholder={t.playerNamePlaceholder}
                    />
                  </div>

                  <div className="flex items-center justify-between bg-stone-900 border border-stone-800 rounded-lg px-3 py-2">
                    <span className="text-xs text-stone-400 font-semibold uppercase tracking-wider">{t.playerCount}</span>
                    <select
                      value={playerCount}
                      onChange={(e) => setPlayerCount(Number(e.target.value) as 2 | 3 | 4)}
                      className="bg-stone-950 border border-stone-700 text-stone-200 text-xs rounded-md px-2 py-1"
                    >
                      <option value={2}>{t.twoPlayers}</option>
                      <option value={3}>{t.threePlayers}</option>
                      <option value={4}>{t.fourPlayers}</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between bg-stone-900 border border-stone-800 rounded-lg px-3 py-2">
                    <span className="text-xs text-stone-400 font-semibold uppercase tracking-wider">{t.botCount}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setBotCount((c) => Math.max(0, c - 1))}
                        className="text-xs px-2 py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-100"
                      >
                        -
                      </button>
                      <span className="text-xs text-stone-200">{botCount}</span>
                      <button
                        onClick={() => setBotCount((c) => Math.min(playerCount - 1, c + 1))}
                        className="text-xs px-2 py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-100"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCreateRoom}
                      className="flex-1 text-sm px-4 py-2 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-100"
                    >
                      {t.createRoom}
                    </button>
                    <button
                      onClick={handleStartGame}
                      className="flex-1 text-sm px-4 py-2 rounded-md bg-pink-600 hover:bg-pink-500 text-white font-semibold"
                    >
                      {t.startGame}
                    </button>
                  </div>

                  {roomError && (
                    <div className="text-xs text-red-400">{roomError}</div>
                  )}
                </div>
              </div>

              <div className="flex-1">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-stone-400 font-semibold uppercase tracking-wider">{t.availableRooms}</span>
                  <button
                    onClick={refreshRooms}
                    className="text-xs px-2 py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-200"
                  >
                    {t.refresh}
                  </button>
                </div>

                <div className="flex flex-col gap-2 max-h-72 overflow-auto">
                  {rooms.length === 0 && (
                    <div className="text-xs text-stone-600">{t.noRooms}</div>
                  )}
                  {rooms.map((room) => (
                    <div key={room.roomId} className="flex items-center justify-between bg-stone-900 border border-stone-800 rounded-md px-3 py-2">
                      <div className="text-sm text-stone-200">{room.roomId}</div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-stone-500">{room.players?.filter(p => p.connected).length || 0}/{room.players?.length || 0}</span>
                        <button
                          onClick={() => {
                            setRoomId(room.roomId);
                            joinRoom(room.roomId);
                          }}
                          className="text-xs px-2 py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-100"
                        >
                          {t.quickJoin}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {roomState && (
                  <div className="mt-4 border-t border-stone-800 pt-3">
                    <div className="text-xs text-stone-500 mb-2">{t.currentRoom}: {roomState.roomId}</div>
                    <div className="flex flex-col gap-1">
                      {roomState.players.map((p) => (
                        <div key={p.playerId} className="text-xs text-stone-300">
                          {p.name || p.playerId} {p.connected ? '•' : '○'}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const activeGrid = activePlayerIndex === 0 ? playerGrid : (playerViews[activePlayerIndex]?.grid || createInitialGrid());
  const activePlayerId = currentLineOrder[draftIndex];
  const isHumanTurn = activePlayerId === playerIdRef.current;
  const disabledDominoIds = nextLineAssignments
    .map((id, idx) => (id ? nextLineTiles[idx]?.id : null))
    .filter((id): id is number => id !== null && id !== undefined);

  return (
    <div className="min-h-screen bg-stone-900 text-stone-100 flex flex-col">
      <RulesModal 
        isOpen={showRules} 
        onClose={() => setShowRules(false)} 
        title={t.rulesTitle}
        rules={t.rulesContent}
      />

      {/* Header */}
      <header className="bg-stone-950 p-4 border-b border-stone-800 flex justify-between items-center shadow-lg z-20">
        <div className="flex items-center gap-3">
          <div className="bg-pink-600 p-2 rounded-lg border-2 border-pink-400">
             <CastleIcon size={24} className="text-white" />
          </div>
          <h1 className="text-xl md:text-3xl font-bold text-amber-500 tracking-wider drop-shadow-md hidden md:block">
            {t.title}
          </h1>
        </div>
        
        <div className="flex items-center gap-2 md:gap-6">
          <div className="flex flex-col items-end">
             <span className="text-xs text-stone-400 uppercase tracking-widest">{t.score}</span>
             <div className="flex items-center gap-2 text-2xl font-bold text-yellow-400">
               <Trophy size={20} />
               {score}
             </div>
          </div>
          
          <div className="flex gap-2 border-l border-stone-700 pl-4 ml-2">
            <button 
              onClick={() => setShowRules(true)}
              className="p-2 hover:bg-stone-800 rounded-full transition-colors text-stone-400 hover:text-white"
              title={t.rules}
            >
              <BookOpen size={20} />
            </button>
            <button 
              onClick={toggleLanguage}
              className="p-2 hover:bg-stone-800 rounded-full transition-colors text-stone-400 hover:text-white flex items-center gap-1"
              title="Switch Language"
            >
              <Globe size={20} />
              <span className="text-xs font-bold">{lang === 'en' ? 'ZH' : 'EN'}</span>
            </button>
            <button 
              onClick={startNewGame}
              className="p-2 hover:bg-stone-800 rounded-full transition-colors text-stone-400 hover:text-white"
              title={t.restart}
            >
              <RefreshCw size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col md:flex-row relative">
        
        {/* Left Side: Game Board */}
        <div className="flex-1 flex justify-center items-center p-4 md:p-8 bg-[url('https://www.transparenttextures.com/patterns/wood-pattern.png')] bg-stone-900 relative">
          
          <div className="relative">
             <Board 
               grid={activeGrid} 
               currentDomino={activePlayerIndex === 0 ? selectedTile : null} 
               rotation={rotation} 
               onPlace={activePlayerIndex === 0 ? handlePlaceTile : () => {}}
               isPlacing={phase === GamePhase.PLACING && activePlayerIndex === 0}
             />
             
             {/* Error Toast */}
             {errorMsg && (
                 <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-red-600 text-white px-4 py-2 rounded-full shadow-xl font-bold text-sm animate-bounce z-50 whitespace-nowrap border-2 border-red-400">
                    {errorMsg}
                 </div>
             )}
          </div>
        </div>

        {/* Right Side / Bottom: Controls & Info */}
        <div className="md:w-80 lg:w-96 bg-stone-950 border-t md:border-t-0 md:border-l border-stone-800 p-6 flex flex-col gap-6 shadow-2xl z-10">
          
          {/* Phase Status */}
          <div className="text-center">
             <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold tracking-wider mb-2 ${phase === GamePhase.PLACING ? 'bg-blue-900 text-blue-200' : 'bg-amber-900 text-amber-200'}`}>
                {phase === GamePhase.GAME_OVER ? t.gameOver : phase === GamePhase.PLACING ? t.placementPhase : t.draftPhase}
             </span>
             <p className="text-stone-400 text-sm">
               {phase === GamePhase.DRAFTING && t.draftInstruction}
               {phase === GamePhase.PLACING && t.placeInstruction}
               {phase === GamePhase.GAME_OVER && t.gameOverInstruction}
             </p>
          </div>

          {/* Player Views */}
          {playerViews.length > 0 && (
            <div className="bg-stone-900/60 border border-stone-800 rounded-lg p-4 flex flex-col gap-3">
              <span className="text-xs text-stone-400 font-semibold uppercase tracking-wider">{t.players}</span>
              <div className="flex flex-wrap gap-2">
                {playerViews.map((p, idx) => (
                  <button
                    key={p.id}
                    onClick={() => setActivePlayerIndex(idx)}
                    className={`text-xs px-2 py-1 rounded-md border ${activePlayerIndex === idx ? 'bg-amber-500 text-stone-900 border-amber-400' : 'bg-stone-900 text-stone-200 border-stone-700'}`}
                    title={t.viewingPlayer}
                  >
                    {idx === 0 ? t.youLabel : p.name}
                  </button>
                ))}
              </div>
              <div className="text-xs text-stone-500">
                {t.viewing}: {activePlayerIndex === 0 ? t.youLabel : playerViews[activePlayerIndex]?.name}
              </div>
              <div className="flex flex-col gap-2">
                {playerViews.map((p, idx) => (
                  <div key={`${p.id}-status`} className="flex items-center justify-between text-xs text-stone-400">
                    <span>{idx === 0 ? t.youLabel : p.name}</span>
                    <span className="text-stone-500">
                      {p.isBot ? t.botStatus : t.playerStatus} · {t.tilesPlaced}: {getPlacedCount(p.grid)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}


          {/* Active Area */}
          <div className="flex-1 flex flex-col justify-center items-center gap-6">
            
            {phase === GamePhase.DRAFTING && (
              <div className="text-xs text-stone-500 text-center mb-2">
                {t.draftTurn}: {isHumanTurn ? t.yourTurn : (playerViews.find(p => p.id === activePlayerId)?.name || t.botLabel)}
              </div>
            )}

            {phase === GamePhase.DRAFTING && (
              <div className="flex flex-col items-center gap-3">
                {currentLineTiles[draftIndex] && (
                  <div className="flex flex-col items-center">
                    <span className="text-stone-500 text-xs mb-2">{t.currentTile}</span>
                    <div className="flex">
                      <Tile cell={currentLineTiles[draftIndex].left} />
                      <Tile cell={currentLineTiles[draftIndex].right} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {phase === GamePhase.DRAFTING && (
               <Drafting 
                  availableDominos={nextLineTiles} 
                  onSelect={handleDraftSelect} 
                selectedDominoIds={nextLineAssignments
                  .map((id, idx) => (id === playerIdRef.current ? nextLineTiles[idx]?.id : null))
                  .filter((id): id is number => id !== null && id !== undefined)} 
                selectionsRemaining={isHumanTurn && nextLineTiles.length > 0 ? 1 : 0}
                maxSelections={1}
                disabledDominoIds={disabledDominoIds}
                disabled={!isHumanTurn || nextLineTiles.length === 0}
                texts={{ title: t.chooseTile, noTiles: t.noTilesLeft, picksRemaining: t.picksRemaining }}
               />
            )}

            {phase === GamePhase.PLACING && selectedTile && (
                <div className="flex flex-col items-center gap-6 w-full animate-fade-in">
                    <div className="flex flex-col items-center">
                        <span className="text-stone-500 text-xs mb-2">{t.currentTile}</span>
                        {/* Display tile rotated properly in UI */}
                        <div 
                           className="transform transition-transform duration-300 origin-center"
                           style={{ transform: `rotate(${rotation}deg)` }}
                        >
                            <div className="flex">
                                <Tile cell={selectedTile.left} />
                                <Tile cell={selectedTile.right} />
                            </div>
                        </div>
                    </div>
                    
                    <Controls 
                        rotation={rotation}
                        onRotateCW={handleRotateCW}
                        onRotateCCW={handleRotateCCW}
                        onDiscard={handleDiscard}
                        texts={{ 
                          rotation: t.rotation, 
                          actions: t.actions, 
                          discard: t.discard,
                          rotateLeft: t.rotateLeft,
                          rotateRight: t.rotateRight
                        }}
                    />

                    <div className="text-stone-500 text-xs text-center mt-2">
                        <p>{t.tipRotate}</p>
                        <p>{t.tipMatch}</p>
                    </div>
                </div>
            )}
            
            {phase === GamePhase.GAME_OVER && (
                <div className="text-center animate-pulse">
                    <Trophy size={64} className="text-yellow-500 mx-auto mb-4" />
                    <h2 className="text-3xl font-bold text-white mb-2">{t.kingTitle}</h2>
                    <p className="text-xl text-stone-300">{t.finalScore} {score}</p>
                    <button 
                        onClick={startNewGame}
                        className="mt-8 px-8 py-3 bg-pink-600 hover:bg-pink-500 text-white font-bold rounded-lg shadow-lg transition-all"
                    >
                        {t.playAgain}
                    </button>
                </div>
            )}

          </div>

          {/* Deck Stats */}
          <div className="border-t border-stone-800 pt-4 flex justify-between text-xs text-stone-500">
             <span>{t.deckRemaining}: {deck.length}</span>
             <span>{t.gridSize}: {BOARD_SIZE}x{BOARD_SIZE}</span>
          </div>

        </div>

      </main>
    </div>
  );
};

const CastleIcon: React.FC<{size?: number, className?: string}> = ({size=24, className=""}) => (
    <svg 
    xmlns="http://www.w3.org/2000/svg" 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
    >
        <path d="M22 20v-8h-3.17a3 3 0 0 0-2.83-2H8a3 3 0 0 0-2.83 2H2v8" />
        <path d="M2 20h20" />
        <path d="M7 12V6" />
        <path d="M17 12V6" />
        <path d="M4 6h3" />
        <path d="M17 6h3" />
        <path d="M10 6V4" />
        <path d="M14 6V4" />
        <path d="M9 4h6" />
    </svg>
)

export default App;