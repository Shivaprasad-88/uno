import React, { useEffect, useState, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { motion, AnimatePresence } from "motion/react";
import { Users, Play, RotateCcw, ArrowRight, AlertCircle, Trophy, Send, MessageSquare, X, UserPlus, UserMinus, Home, LogOut } from "lucide-react";
import confetti from "canvas-confetti";

type CardColor = "red" | "blue" | "green" | "yellow" | "wild";
type CardType = "number" | "skip" | "reverse" | "draw2" | "wild" | "wild4";

interface Card {
  id: string;
  color: CardColor;
  value: string | number;
  type: CardType;
}

interface Player {
  id: string;
  name: string;
  handCount: number;
  isUno: boolean;
  isCPU?: boolean;
}

interface GameState {
  players: Player[];
  discardPile: Card[];
  currentPlayerIndex: number;
  direction: 1 | -1;
  gameStarted: boolean;
  winner: Player | null;
  lastAction: string;
  myHand: Card[];
  myId: string;
  drawPileCount: number;
  hostId: string;
  roomCode: string;
}

interface CardProps {
  card: Card;
  onClick?: () => void;
  disabled?: boolean;
}

const CardComponent: React.FC<CardProps> = ({ card, onClick, disabled }) => {
  const colorMap: Record<CardColor, string> = {
    red: "#ff5555",
    blue: "#5555ff",
    green: "#55aa55",
    yellow: "#ffaa00",
    wild: "#222222"
  };

  const isWild = card.color === "wild";
  const bgColor = colorMap[card.color];

  return (
    <motion.div
      layout
      initial={{ scale: 0.8, opacity: 0, y: 20 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      whileHover={!disabled ? { y: -15, scale: 1.1, rotate: 2 } : {}}
      onClick={!disabled ? onClick : undefined}
      className={`relative w-24 h-36 sm:w-28 sm:h-40 rounded-xl cursor-pointer shadow-2xl transition-all border-[3px] border-white overflow-hidden ${disabled ? "opacity-50 grayscale-[0.3] cursor-not-allowed" : ""}`}
      style={{ backgroundColor: bgColor }}
    >
      {/* Black Border Inner */}
      <div className="absolute inset-0.5 border-[1.5px] border-black/20 rounded-lg pointer-events-none" />
      
      {/* Corner Values */}
      <div className="absolute top-1 left-1.5 text-white font-black text-lg leading-none drop-shadow-md select-none">
        {card.value}
      </div>
      <div className="absolute bottom-1 right-1.5 text-white font-black text-lg leading-none drop-shadow-md select-none rotate-180">
        {card.value}
      </div>

      {/* Center Oval */}
      <div className="absolute inset-4 bg-white rounded-[40%] rotate-[-25deg] shadow-inner flex items-center justify-center overflow-hidden">
        <div className="rotate-[25deg] flex flex-col items-center">
          {isWild ? (
            <div className="grid grid-cols-2 w-12 h-12 rounded-full overflow-hidden border-2 border-black/10">
              <div className="bg-[#ff5555]" />
              <div className="bg-[#5555ff]" />
              <div className="bg-[#ffaa00]" />
              <div className="bg-[#55aa55]" />
            </div>
          ) : (
            <span 
              className="text-5xl sm:text-6xl font-black italic tracking-tighter select-none"
              style={{ color: bgColor, textShadow: "2px 2px 0px rgba(0,0,0,0.1)" }}
            >
              {card.value}
            </span>
          )}
        </div>
      </div>

      {/* Glossy Overlay */}
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/20 pointer-events-none" />
    </motion.div>
  );
};

export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [joined, setJoined] = useState(false);
  const [view, setView] = useState<"home" | "join" | "lobby" | "game">("home");
  const [error, setError] = useState<string | null>(null);
  const [showWildModal, setShowWildModal] = useState<{ cardId: string } | null>(null);
  const [chatMessages, setChatMessages] = useState<{ sender: string, text: string, timestamp: number }[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isChatOpen, setIsChatOpen] = useState(false);

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);

    newSocket.on("joinSuccess", ({ roomCode }: { roomCode: string }) => {
      setJoined(true);
      setRoomCode(roomCode);
      setView("lobby");
    });

    newSocket.on("gameState", (state: GameState) => {
      setGameState(prev => prev ? { ...prev, ...state } : state);
      if (state.gameStarted) setView("game");
      if (state.winner) {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 }
        });
      }
    });

    newSocket.on("privateUpdate", (data: any) => {
      setGameState(prev => prev ? { ...prev, ...data } : data);
    });

    newSocket.on("chatMessage", (msg: any) => {
      setChatMessages(prev => [...prev, msg]);
    });

    newSocket.on("kicked", () => {
      setJoined(false);
      setView("home");
      setGameState(null);
      setError("You were kicked from the room");
      setTimeout(() => setError(null), 3000);
    });

    newSocket.on("error", (msg: string) => {
      setError(msg);
      setTimeout(() => setError(null), 3000);
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const createRoom = () => {
    if (!name.trim()) return;
    socket?.emit("createRoom", { name });
  };

  const joinGame = () => {
    if (!name.trim() || !roomCode.trim()) return;
    socket?.emit("join", { name, roomCode });
  };

  const startSinglePlayer = () => {
    if (!name.trim()) return;
    socket?.emit("createRoom", { name });
    // We'll wait for joinSuccess to add CPU
    const handleJoin = (data: any) => {
      socket?.emit("addCPU");
      socket?.off("joinSuccess", handleJoin);
    };
    socket?.on("joinSuccess", handleJoin);
  };

  const addCPU = () => {
    socket?.emit("addCPU");
  };

  const kickPlayer = (id: string) => {
    socket?.emit("kickPlayer", id);
  };

  const leaveRoom = () => {
    window.location.reload(); // Simplest way to reset everything and disconnect
  };

  const startGame = () => {
    socket?.emit("startGame");
  };

  const playCard = (cardId: string, color?: CardColor) => {
    socket?.emit("playCard", { cardId, newColor: color });
    setShowWildModal(null);
  };

  const drawCard = () => {
    socket?.emit("drawCard");
  };

  const sayUno = () => {
    socket?.emit("sayUno");
  };

  const sendChatMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatInput.trim()) return;
    socket?.emit("sendMessage", chatInput);
    setChatInput("");
  };

  if (view === "home") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-zinc-900 to-black">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-zinc-800 p-8 rounded-3xl shadow-2xl border border-white/10"
        >
          <div className="flex justify-center mb-8">
            <div className="w-20 h-20 bg-red-600 rounded-2xl flex items-center justify-center shadow-lg rotate-12">
              <span className="text-white text-4xl font-black italic">U</span>
            </div>
            <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg -rotate-12 -ml-6">
              <span className="text-white text-4xl font-black italic">N</span>
            </div>
            <div className="w-20 h-20 bg-yellow-500 rounded-2xl flex items-center justify-center shadow-lg rotate-6 -ml-6">
              <span className="text-white text-4xl font-black italic">O</span>
            </div>
          </div>
          
          <h1 className="text-4xl font-black text-center mb-2 tracking-tighter italic">UNO ULTIMATE</h1>
          <p className="text-zinc-500 text-center mb-10 text-sm">Select your game mode to begin</p>

          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest ml-1">Your Name</label>
              <input
                type="text"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-zinc-900 border border-white/5 rounded-2xl p-4 focus:ring-2 focus:ring-red-500 outline-none transition-all font-bold"
              />
            </div>

            <div className="grid grid-cols-1 gap-4">
              <button
                onClick={startSinglePlayer}
                disabled={!name.trim()}
                className="group relative overflow-hidden bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 disabled:cursor-not-allowed p-6 rounded-2xl transition-all border border-white/5 flex items-center gap-4"
              >
                <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Play size={24} className="text-white fill-current" />
                </div>
                <div className="text-left">
                  <h3 className="font-black text-lg leading-tight">SINGLE PLAYER</h3>
                  <p className="text-xs text-zinc-400">Play against smart CPU</p>
                </div>
              </button>

              <button
                onClick={() => setView("join")}
                disabled={!name.trim()}
                className="group relative overflow-hidden bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 disabled:cursor-not-allowed p-6 rounded-2xl transition-all border border-white/5 flex items-center gap-4"
              >
                <div className="w-12 h-12 bg-red-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Users size={24} className="text-white" />
                </div>
                <div className="text-left">
                  <h3 className="font-black text-lg leading-tight">MULTIPLAYER</h3>
                  <p className="text-xs text-zinc-400">Play with friends online</p>
                </div>
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-6 text-center text-red-500 text-sm font-bold flex items-center justify-center gap-2">
              <AlertCircle size={16} /> {error}
            </p>
          )}
        </motion.div>
      </div>
    );
  }

  if (view === "join") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-zinc-900 to-black">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-zinc-800 p-8 rounded-3xl shadow-2xl border border-white/10"
        >
          <button onClick={() => setView("home")} className="mb-6 text-zinc-500 hover:text-white flex items-center gap-2 text-sm font-bold transition-colors">
            <Home size={16} /> Back to Home
          </button>

          <h1 className="text-3xl font-black text-center mb-8 tracking-tighter italic">MULTIPLAYER</h1>
          
          <div className="space-y-8">
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest ml-1">Create a new room</h3>
              <button
                onClick={createRoom}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2"
              >
                <UserPlus size={20} />
                CREATE ROOM
              </button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/5"></div></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-zinc-800 px-4 text-zinc-500 font-bold">OR JOIN EXISTING</span></div>
            </div>

            <div className="space-y-4">
              <input
                type="text"
                placeholder="ENTER ROOM CODE"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                className="w-full bg-zinc-900 border border-white/5 rounded-2xl p-4 focus:ring-2 focus:ring-red-500 outline-none transition-all uppercase font-mono tracking-widest text-center text-xl font-black"
                onKeyDown={(e) => e.key === "Enter" && joinGame()}
              />
              <button
                onClick={joinGame}
                disabled={!roomCode.trim()}
                className="w-full bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 text-white font-black py-4 rounded-2xl transition-all border border-white/5 flex items-center justify-center gap-2"
              >
                <Users size={20} />
                JOIN ROOM
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!gameState) return <div className="flex items-center justify-center h-screen">Connecting...</div>;

  if (view === "lobby") {
    const isHost = gameState.hostId === gameState.myId;
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-zinc-900">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-2xl bg-zinc-800 p-8 rounded-3xl shadow-2xl border border-white/10"
        >
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
               <button onClick={leaveRoom} className="p-2 hover:bg-white/5 rounded-full text-zinc-500 hover:text-white transition-colors">
                  <LogOut size={20} />
               </button>
               <div>
                  <h2 className="text-3xl font-black tracking-tighter italic">ROOM: {roomCode}</h2>
                  <p className="text-zinc-500 text-sm font-mono">Share this code with your team</p>
               </div>
            </div>
            <div className="flex items-center gap-2 bg-zinc-700 px-4 py-2 rounded-full">
              <Users size={18} className="text-zinc-400" />
              <span className="font-bold">{gameState.players.length} / 5</span>
            </div>
          </div>

          <div className="space-y-4 mb-8">
            <div className="flex items-center justify-between">
              <p className="text-zinc-400 font-medium uppercase text-xs tracking-widest">Players Ready</p>
              <div className="flex items-center gap-4">
                {isHost && gameState.players.length < 5 && (
                  <button onClick={addCPU} className="text-xs font-bold text-green-400 hover:text-green-300 transition-colors flex items-center gap-1">
                    <UserPlus size={12} /> Add CPU
                  </button>
                )}
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(roomCode);
                    alert("Room code copied!");
                  }}
                  className="text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
                >
                  Copy Code
                </button>
              </div>
            </div>
            {gameState.players.map((p, i) => (
              <motion.div 
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: i * 0.1 }}
                key={p.id} 
                className="flex items-center justify-between p-4 bg-zinc-700/50 rounded-2xl border border-white/5"
              >
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black ${p.isCPU ? "bg-blue-600/20 text-blue-400" : "bg-zinc-600"}`}>
                    {p.isCPU ? "C" : p.name[0].toUpperCase()}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-lg">{p.name} {p.id === gameState.myId && "(You)"}</span>
                    {p.isCPU && <span className="text-[10px] text-blue-500 font-bold uppercase tracking-widest">Bot Player</span>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {p.id === gameState.hostId && <span className="text-[10px] bg-yellow-500/20 text-yellow-500 px-3 py-1 rounded-full font-black uppercase tracking-widest">Host</span>}
                  {isHost && p.id !== gameState.myId && (
                    <button 
                      onClick={() => kickPlayer(p.id)}
                      className="p-2 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded-full transition-all"
                      title="Kick Player"
                    >
                      <UserMinus size={18} />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>

          {isHost ? (
            <button
              onClick={startGame}
              disabled={gameState.players.length < 2}
              className={`w-full py-5 rounded-2xl font-black text-xl tracking-tighter italic transition-all shadow-lg flex items-center justify-center gap-3 ${
                gameState.players.length >= 2 
                  ? "bg-green-600 hover:bg-green-700 text-white shadow-green-900/20" 
                  : "bg-zinc-700 text-zinc-500 cursor-not-allowed"
              }`}
            >
              <Play size={24} className="fill-current" />
              START GAME
            </button>
          ) : (
            <div className="text-center p-6 bg-zinc-900/50 rounded-2xl border border-dashed border-white/10">
              <p className="text-zinc-400 font-medium">Waiting for the host to start the game...</p>
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  const isMyTurn = gameState.currentPlayerIndex !== -1 && gameState.players[gameState.currentPlayerIndex]?.id === gameState.myId;
  const me = gameState.players?.find(p => p?.id === gameState.myId);

  return (
    <div className="h-screen flex flex-col bg-zinc-900 relative overflow-hidden">
      {/* Header */}
      <div className="p-4 flex justify-between items-center bg-black/20 backdrop-blur-md border-b border-white/5 z-10">
        <div className="flex items-center gap-3">
          <button onClick={leaveRoom} className="p-2 hover:bg-white/5 rounded-full text-zinc-500 hover:text-white transition-colors">
            <Home size={18} />
          </button>
          <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center">
            <span className="text-white text-xs font-black italic">U</span>
          </div>
          <span className="font-bold tracking-tight hidden sm:inline">UNO ULTIMATE</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex -space-x-2">
            {gameState.players.map((p, i) => (
              <div 
                key={p.id}
                className={`w-8 h-8 rounded-full border-2 border-zinc-900 flex items-center justify-center text-[10px] font-bold ${
                  gameState.currentPlayerIndex === i ? "bg-green-500 ring-2 ring-green-500/50" : "bg-zinc-700"
                }`}
                title={p.name}
              >
                {p.name[0].toUpperCase()}
              </div>
            ))}
          </div>
          {!gameState.gameStarted && gameState.players.length >= 2 && (
            <button 
              onClick={startGame}
              className="bg-green-600 hover:bg-green-700 px-4 py-1.5 rounded-full text-sm font-bold transition-colors flex items-center gap-2"
            >
              <Play size={14} /> Start
            </button>
          )}
        </div>
      </div>

      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 bg-red-500 text-white px-6 py-3 rounded-full shadow-xl z-50 flex items-center gap-2 font-bold"
          >
            <AlertCircle size={20} />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Area */}
      <div className="flex-1 relative flex flex-col items-center justify-center p-4">
        {/* Opponents */}
        <div className="absolute top-8 w-full flex justify-center gap-8">
          {gameState.players?.filter(p => p && p.id !== gameState.myId).map(p => (
            <div key={p.id} className="flex flex-col items-center gap-2">
              <div className="relative">
                <div className={`w-12 h-16 rounded-lg overflow-hidden border-2 flex items-center justify-center shadow-md ${p.isCPU ? "bg-blue-900 border-blue-400/40" : "bg-red-700 border-white/40"}`}>
                   <div className="bg-white rounded-[40%] w-[80%] h-[60%] rotate-[-25deg] flex items-center justify-center">
                      <span className={`text-[8px] font-black italic rotate-[25deg] ${p.isCPU ? "text-blue-900" : "text-red-700"}`}>UNO</span>
                   </div>
                  <span className="absolute text-xl font-bold text-white drop-shadow-lg z-10">{p.handCount}</span>
                </div>
                {p.isUno && (
                  <div className="absolute -top-2 -right-2 bg-red-600 text-[8px] font-black px-1 rounded-sm animate-bounce shadow-lg ring-1 ring-white">UNO!</div>
                )}
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-tighter ${p.isCPU ? "text-blue-400" : "opacity-60"}`}>{p.name}</span>
            </div>
          ))}
        </div>

        {/* Center Table */}
        <div className="flex items-center gap-12 sm:gap-24">
          {/* Draw Pile */}
          <div 
            onClick={isMyTurn ? drawCard : undefined}
            className={`relative w-24 h-36 sm:w-28 sm:h-40 bg-zinc-800 rounded-xl overflow-hidden shadow-2xl flex flex-col items-center justify-center cursor-pointer group transition-all border-[3px] border-white/20 ${
              isMyTurn ? "hover:scale-105 ring-4 ring-yellow-500/50 border-white/40" : "opacity-50"
            }`}
          >
            <div className="absolute inset-0 bg-red-700 flex items-center justify-center">
              <div className="w-full h-full bg-black/10 absolute inset-0" />
              <div className="bg-white rounded-[40%] w-[80%] h-[60%] rotate-[-25deg] flex items-center justify-center shadow-lg">
                <span className="text-red-700 text-3xl font-black italic tracking-tighter rotate-[25deg]">UNO</span>
              </div>
            </div>
            <div className="absolute bottom-2 bg-black/60 px-2 py-0.5 rounded text-[10px] font-bold text-white z-10">DRAW ({gameState.drawPileCount})</div>
          </div>

          {/* Discard Pile */}
          <div className="relative w-24 h-36 sm:w-28 sm:h-40">
            {gameState.discardPile.slice(-3).map((card, i) => (
              <div 
                key={card.id} 
                className="absolute inset-0 transition-transform duration-500"
                style={{ 
                  transform: `rotate(${(i - 1) * 5}deg) translate(${(i - 1) * 5}px, ${(i - 1) * 2}px)`,
                  zIndex: i
                }}
              >
                <CardComponent card={card} disabled />
              </div>
            ))}
          </div>
        </div>

        {/* Status Message */}
        <div className="mt-12 text-center">
          <p className="text-zinc-400 text-sm font-medium mb-1">LAST ACTION</p>
          <p className="text-xl font-bold tracking-tight text-white/90">{gameState.lastAction}</p>
          {isMyTurn && (
            <motion.div 
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="mt-4 text-green-400 font-bold flex items-center justify-center gap-2"
            >
              <ArrowRight size={20} /> YOUR TURN
            </motion.div>
          )}
        </div>
      </div>

      {/* Player Hand */}
      <div className="h-48 sm:h-56 bg-black/40 backdrop-blur-xl border-t border-white/5 p-4 flex flex-col">
        <div className="flex justify-between items-center mb-4 px-2">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Your Hand ({gameState.myHand.length})</span>
          <button 
            onClick={sayUno}
            className={`px-6 py-1 rounded-full text-xs font-black italic transition-all ${
              me?.isUno ? "bg-red-600 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)]" : "bg-zinc-800 text-zinc-500 hover:bg-zinc-700"
            }`}
          >
            SAY UNO!
          </button>
        </div>
        <div className="flex-1 overflow-x-auto overflow-y-hidden flex gap-2 sm:gap-4 pb-2 scrollbar-hide px-2">
          {gameState.myHand?.filter(card => !!card).map((card) => (
            <CardComponent 
              key={card.id} 
              card={card} 
              disabled={!isMyTurn}
              onClick={() => {
                if (card.color === "wild") {
                  setShowWildModal({ cardId: card.id });
                } else {
                  playCard(card.id);
                }
              }}
            />
          ))}
        </div>
      </div>

      {/* Wild Color Modal */}
      <AnimatePresence>
        {showWildModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <div className="bg-zinc-800 p-8 rounded-3xl max-w-sm w-full border border-white/10 shadow-2xl">
              <h3 className="text-2xl font-bold text-center mb-8">Select Color</h3>
              <div className="grid grid-cols-2 gap-4">
                {(["red", "blue", "green", "yellow"] as CardColor[]).map(color => (
                  <button
                    key={color}
                    onClick={() => playCard(showWildModal.cardId, color)}
                    className={`h-24 rounded-2xl transition-transform hover:scale-105 active:scale-95 card-${color} shadow-lg`}
                  />
                ))}
              </div>
              <button 
                onClick={() => setShowWildModal(null)}
                className="w-full mt-8 text-zinc-400 font-bold hover:text-white transition-colors"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Winner Modal */}
      <AnimatePresence>
        {gameState.winner && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center p-4"
          >
            <div className="text-center">
              <div className="inline-block p-6 bg-yellow-500 rounded-full mb-6 shadow-[0_0_50px_rgba(234,179,8,0.3)]">
                <Trophy size={64} className="text-white" />
              </div>
              <h2 className="text-5xl font-black italic mb-2 tracking-tighter">VICTORY!</h2>
              <p className="text-2xl font-bold text-zinc-400 mb-12">{gameState.winner.name} won the game!</p>
              <button 
                onClick={startGame}
                className="bg-white text-black font-black px-12 py-4 rounded-full hover:bg-zinc-200 transition-colors flex items-center gap-2 mx-auto"
              >
                <RotateCcw size={20} /> PLAY AGAIN
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Chat Toggle Button */}
      <button
        onClick={() => setIsChatOpen(true)}
        className="fixed bottom-24 right-6 w-14 h-14 bg-zinc-800 text-white rounded-full shadow-2xl flex items-center justify-center hover:bg-zinc-700 transition-all z-40 border border-white/10"
      >
        <MessageSquare size={24} />
        {chatMessages.length > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-zinc-900">
            {chatMessages.length}
          </span>
        )}
      </button>

      {/* Chat Sidebar */}
      <AnimatePresence>
        {isChatOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsChatOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              className="fixed top-0 right-0 h-full w-full max-w-sm bg-zinc-900 shadow-2xl z-50 flex flex-col border-l border-white/10"
            >
              <div className="p-4 border-b border-white/10 flex items-center justify-between bg-zinc-800">
                <div className="flex items-center gap-2">
                  <MessageSquare size={20} className="text-zinc-400" />
                  <h3 className="font-bold">Room Chat</h3>
                </div>
                <button onClick={() => setIsChatOpen(false)} className="p-2 hover:bg-white/5 rounded-full">
                  <X size={20} />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
                {chatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-2">
                    <MessageSquare size={48} className="opacity-20" />
                    <p className="text-sm">No messages yet. Say hi!</p>
                  </div>
                ) : (
                  chatMessages.map((msg, i) => (
                    <div key={i} className={`flex flex-col ${msg.sender === me?.name ? "items-end" : "items-start"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">{msg.sender}</span>
                      </div>
                      <div className={`px-4 py-2 rounded-2xl max-w-[85%] text-sm ${
                        msg.sender === me?.name 
                          ? "bg-red-600 text-white rounded-tr-none" 
                          : "bg-zinc-800 text-zinc-200 rounded-tl-none"
                      }`}>
                        {msg.text}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={sendChatMessage} className="p-4 bg-zinc-800 border-t border-white/10 flex gap-2">
                <input
                  type="text"
                  placeholder="Type a message..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 bg-zinc-900 border-none rounded-xl px-4 py-2 text-sm focus:ring-1 focus:ring-red-500 outline-none"
                />
                <button type="submit" className="p-2 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors">
                  <Send size={18} />
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
