import { ChatInterface } from "../Components/room/ChatInterface";
import { RoomHeader, ChessBoard, MoveHistory } from "../Components";
import { PlayerInfo } from "../Components/chess";
import { ConfirmDialog } from "../Components/ConfirmDialog";
import { GameMessages } from "../types/chess";
import { useGameStore } from "../stores/useGameStore";
import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useMemo, memo, useCallback, useState, useRef } from "react";
import { roomSocketManager } from "../lib/RoomSocketManager";
import { useUserQuery } from "../hooks/useUserQuery";
import { ArrowLeft } from "lucide-react";
import {
  ArenaMonitoring,
  MonitorEvent,
} from "../Components/room/ArenaMonitoring";
import {
  ArenaNotification,
  ArenaNotificationData,
} from "../Components/room/ArenaNotification";
import { ArenaGameService, GameState } from "../lib/arenaGameService";
import {
  parseImmediateItemDrop,
  isShieldMoveItem,
} from "../lib/immediateItemDropManager";

// Memoized Game Controls Component
const GameControls = memo(
  ({
    isGameActive,
    drawOfferSent,
    onResign,
    onOfferDraw,
  }: {
    isGameActive: boolean;
    drawOfferSent: boolean;
    onResign: () => void;
    onOfferDraw: () => void;
  }) => (
    <div className="bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-800 border border-slate-200 dark:border-slate-700 p-4 rounded-2xl shadow-xl w-full">
      <div className="flex items-center justify-center gap-4">
        <button
          onClick={onResign}
          disabled={!isGameActive}
          className="flex items-center gap-2 px-4 py-2 bg-red-100 hover:bg-red-200 dark:bg-red-900/30 dark:hover:bg-red-900/50 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-700 rounded-lg transition-colors duration-150 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="text-sm">Resign</span>
        </button>
        <button
          onClick={onOfferDraw}
          disabled={!isGameActive || drawOfferSent}
          className="flex items-center gap-2 px-4 py-2 bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-700 rounded-lg transition-colors duration-150 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="text-sm">
            {drawOfferSent ? "Draw Offer Sent" : "Offer Draw"}
          </span>
        </button>
      </div>
    </div>
  )
);
GameControls.displayName = "GameControls";

function RoomChessPageComponent() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { data: user } = useUserQuery();
  const socketInitialized = useRef(false);
  const arenaServiceRef = useRef<ArenaGameService | null>(null);

  // State for resign confirmation dialog
  const [showResignConfirm, setShowResignConfirm] = useState(false);
  const [arenaGameState, setArenaGameState] = useState<GameState | null>(null);
  const [statusLabel, setStatusLabel] = useState<
    "pending" | "live" | "completed" | "stopped" | null
  >(null);
  const [monitorCountdown, setMonitorCountdown] = useState<number | null>(null);
  const [monitorArenaActive, setMonitorArenaActive] = useState(false);
  const [monitorEvents, setMonitorEvents] = useState<MonitorEvent[]>([]);
  const [currentCycle, setCurrentCycle] = useState<any>(null);
  const [lastBoost, setLastBoost] = useState<any>(null);
  const [lastDrop, setLastDrop] = useState<any>(null);
  const [streamUrl, setStreamUrl] = useState("");
  const [isArenaLoading, setIsArenaLoading] = useState(false);
  const [showDisconnect, setShowDisconnect] = useState(false);
  const [notification, setNotification] =
    useState<ArenaNotificationData | null>(null);
  const [lastBoostCycleUpdate, setLastBoostCycleUpdate] = useState<any>(null);
  const applyArenaEventRef = useRef<(eventType: string, payload: any) => void>(() => {});
  const lastSyncedArenaToOpponentId = useRef<number | null>(null);

  // ✅ Optimized: Use selective subscriptions to prevent unnecessary re-renders
  const roomCode = useGameStore((state) => state.roomId);
  const roomStatus = useGameStore((state) => state.roomStatus);
  const isRoomCreator = useGameStore((state) => state.isRoomCreator);
  const opponentId = useGameStore((state) => state.opponentId);
  const opponentName = useGameStore((state) => state.opponentName);
  const whiteTimer = useGameStore((state) => state.whiteTimer);
  const blackTimer = useGameStore((state) => state.blackTimer);
  const gameStatus = useGameStore((state) => state.gameStatus);
  const drawOfferSent = useGameStore((state) => state.drawOfferSent);
  const color = useGameStore((state) => state.color);

  // ✅ Memoize computed values
  const playerCount = useMemo(() => (opponentId ? 2 : 1), [opponentId]);
  const isGameActive = useMemo(
    () => gameStatus === GameMessages.GAME_ACTIVE,
    [gameStatus]
  );

  // Apply relayed arena events (for non-creator / black). Mirrors creator's arena handlers.
  const applyArenaEvent = useCallback((eventType: string, payload: any) => {
    const addEvent = (type: string, data: any) =>
      setMonitorEvents((prev) => [...prev, { type, data, timestamp: new Date() }]);

    switch (eventType) {
      case "arena_initial_state":
        setArenaGameState(payload ?? null);
        if (payload) {
          const status =
            payload.status === "active"
              ? "live"
              : payload.status === "completed"
                ? "completed"
                : "pending";
          setStatusLabel(status);
          setMonitorArenaActive(!!payload.arenaActive);
        }
        break;
      case "arena_countdown_started":
        setStatusLabel("pending");
        setMonitorCountdown(payload?.secondsRemaining ?? null);
        addEvent("arena_countdown_started", payload);
        break;
      case "countdown_update":
        setMonitorCountdown(payload?.secondsRemaining ?? null);
        addEvent("countdown_update", payload);
        break;
      case "arena_begins":
        setStatusLabel("live");
        setMonitorArenaActive(true);
        addEvent("arena_begins", payload);
        break;
      case "player_boost_activated":
        setLastBoost(payload);
        addEvent("player_boost_activated", payload);
        setNotification({
          type: "boost",
          boosterName:
            payload?.boosterUsername || payload?.playerName || "Viewer",
          boostAmount:
            Number(payload?.boostAmount) ||
            Number(payload?.currentCyclePoints) ||
            0,
        });
        break;
      case "boost_cycle_update":
        setCurrentCycle(payload?.currentCycle || payload?.cycle || null);
        setLastBoostCycleUpdate(payload);
        addEvent("boost_cycle_update", payload);
        break;
      case "boost_cycle_complete":
        addEvent("boost_cycle_complete", payload);
        break;
      case "package_drop": {
        const playerPackageDrops = payload?.playerPackageDrops || [];
        const playerWithPackage = playerPackageDrops.find(
          (p: any) => p.eligiblePackages && p.eligiblePackages.length > 0
        );
        const packageData = playerWithPackage?.eligiblePackages?.[0];
        const dropInfo = packageData
          ? {
              packageName: packageData?.name || "Unknown Package",
              packageImage: packageData?.image,
              playerName: playerWithPackage?.playerName || "Unknown",
              playerPoints: playerWithPackage?.playerPoints || 0,
              cost: packageData?.cost || 0,
              stats: packageData?.stats || [],
            }
          : payload;
        setLastDrop(dropInfo);
        addEvent("package_drop", dropInfo);
        setNotification({
          type: "package",
          packageName: dropInfo.packageName || "Unknown",
          message: `${dropInfo.playerName || "Someone"} unlocked a package`,
        });
        break;
      }
      case "immediate_item_drop": {
        const itemData = payload?.item || payload;
        const packageData = payload?.package || payload;
        const itemName =
          itemData?.name ||
          packageData?.name ||
          payload?.itemName ||
          "Unknown Item";
        const purchaserUsername = payload?.purchaserUsername || "Unknown";
        const targetPlayerName = payload?.targetPlayerName || "Unknown";
        const cost =
          payload?.cost || packageData?.cost || itemData?.cost || 0;
        addEvent("immediate_item_drop", payload);
        setNotification({
          type: "item",
          itemName,
          cost,
          targetPlayerName,
          purchaserName: purchaserUsername,
        });
        const parsed = parseImmediateItemDrop(payload);
        if (parsed && isShieldMoveItem(parsed) && parsed.targetColor != null) {
          useGameStore.getState().setShieldOwner(parsed.targetColor);
        }
        break;
      }
      case "event_triggered":
        addEvent("event_triggered", payload);
        break;
      case "player_joined":
        addEvent("player_joined", payload);
        break;
      case "game_completed":
        setStatusLabel("completed");
        addEvent("game_completed", payload);
        break;
      case "game_stopped":
        setStatusLabel("stopped");
        setMonitorArenaActive(false);
        addEvent("game_stopped", payload);
        break;
      default:
        break;
    }
  }, []);

  useEffect(() => {
    applyArenaEventRef.current = applyArenaEvent;
  }, [applyArenaEvent]);

  // Register relayed arena event handler (non-creator receives events here)
  useEffect(() => {
    roomSocketManager.setOnArenaEvent((eventType, payload) => {
      applyArenaEventRef.current?.(eventType, payload);
    });
    return () => {
      roomSocketManager.setOnArenaEvent(null);
    };
  }, []);

  // When joiner (black) joins and creator already has arena connected, sync initial arena state once
  useEffect(() => {
    if (
      !isRoomCreator ||
      !arenaGameState ||
      !roomCode ||
      !opponentId ||
      lastSyncedArenaToOpponentId.current === opponentId
    )
      return;
    lastSyncedArenaToOpponentId.current = opponentId;
    roomSocketManager.sendArenaEvent(roomCode, "arena_initial_state", arenaGameState);
  }, [isRoomCreator, arenaGameState, roomCode, opponentId]);

  // Auto-clear arena notification
  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => setNotification(null), 5000);
    return () => clearTimeout(timer);
  }, [notification]);

  // Cleanup arena service on unmount
  useEffect(() => {
    return () => {
      arenaServiceRef.current?.disconnect();
    };
  }, []);

  // Format timer for display (MM:SS)
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const ensureArenaService = useCallback(() => {
    if (!arenaServiceRef.current) {
      arenaServiceRef.current = new ArenaGameService();

      // Wire handlers once
      arenaServiceRef.current.onArenaCountdownStarted = (data) => {
        setStatusLabel("pending");
        setMonitorCountdown(data?.secondsRemaining ?? null);
        setMonitorEvents((prev) => [
          ...prev,
          { type: "arena_countdown_started", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "arena_countdown_started", data);
      };

      arenaServiceRef.current.onCountdownUpdate = (data) => {
        setMonitorCountdown(data?.secondsRemaining ?? null);
        setMonitorEvents((prev) => [
          ...prev,
          { type: "countdown_update", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "countdown_update", data);
      };

      arenaServiceRef.current.onArenaBegins = (data) => {
        setStatusLabel("live");
        setMonitorArenaActive(true);
        setMonitorEvents((prev) => [
          ...prev,
          { type: "arena_begins", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "arena_begins", data);
      };

      arenaServiceRef.current.onPlayerBoostActivated = (data) => {
        setLastBoost(data);
        setMonitorEvents((prev) => [
          ...prev,
          { type: "player_boost_activated", data, timestamp: new Date() },
        ]);

        const boostAmount =
          Number(data?.boostAmount) || Number(data?.currentCyclePoints) || 0;
        const boosterName =
          data?.boosterUsername || data?.playerName || "Viewer";
        setNotification({
          type: "boost",
          boosterName,
          boostAmount,
        });
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "player_boost_activated", data);
      };

      arenaServiceRef.current.onBoostCycleUpdate = (data) => {
        const cycle = data?.currentCycle || data?.cycle || null;
        setCurrentCycle(cycle);
        setLastBoostCycleUpdate(data);
        setMonitorEvents((prev) => [
          ...prev,
          { type: "boost_cycle_update", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "boost_cycle_update", data);
      };

      arenaServiceRef.current.onBoostCycleComplete = (data) => {
        setMonitorEvents((prev) => [
          ...prev,
          { type: "boost_cycle_complete", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "boost_cycle_complete", data);
      };

      arenaServiceRef.current.onPackageDrop = (data) => {
        const playerPackageDrops = data?.playerPackageDrops || [];
        const playerWithPackage = playerPackageDrops.find(
          (p: any) => p.eligiblePackages && p.eligiblePackages.length > 0
        );
        const packageData = playerWithPackage?.eligiblePackages?.[0];
        const packageName = packageData?.name || "Unknown Package";
        const packageImage = packageData?.image;
        const playerName = playerWithPackage?.playerName || "Unknown";
        const playerPoints = playerWithPackage?.playerPoints || 0;
        const cost = packageData?.cost || 0;
        const stats = packageData?.stats || [];
        const dropInfo = {
          packageName,
          packageImage,
          playerName,
          playerPoints,
          cost,
          stats,
        };

        setLastDrop(dropInfo);
        setMonitorEvents((prev) => [
          ...prev,
          { type: "package_drop", data: dropInfo, timestamp: new Date() },
        ]);
        setNotification({
          type: "package",
          packageName,
          message: `${playerName} unlocked ${packageName} (cost ${cost})`,
        });
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "package_drop", data);
      };

      arenaServiceRef.current.onImmediateItemDrop = (data) => {
        const itemData = data?.item || data;
        const packageData = data?.package || data;
        const itemName =
          itemData?.name || packageData?.name || data?.itemName || "Unknown Item";
        const purchaserUsername = data?.purchaserUsername || "Unknown";
        const targetPlayerName = data?.targetPlayerName || "Unknown";
        const cost = data?.cost || packageData?.cost || itemData?.cost || 0;

        setMonitorEvents((prev) => [
          ...prev,
          { type: "immediate_item_drop", data, timestamp: new Date() },
        ]);

        setNotification({
          type: "item",
          itemName,
          cost,
          targetPlayerName,
          purchaserName: purchaserUsername,
        });

        // Apply in-game effects (e.g. Shield Move → takeback for target player)
        const parsed = parseImmediateItemDrop(data);
        if (parsed && isShieldMoveItem(parsed) && parsed.targetColor != null) {
          useGameStore.getState().setShieldOwner(parsed.targetColor);
        }
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "immediate_item_drop", data);
      };

      arenaServiceRef.current.onEventTriggered = (data) => {
        setMonitorEvents((prev) => [
          ...prev,
          { type: "event_triggered", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "event_triggered", data);
      };

      arenaServiceRef.current.onPlayerJoined = (data) => {
        setMonitorEvents((prev) => [
          ...prev,
          { type: "player_joined", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "player_joined", data);
      };

      arenaServiceRef.current.onGameCompleted = (data) => {
        setStatusLabel("completed");
        setMonitorEvents((prev) => [
          ...prev,
          { type: "game_completed", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "game_completed", data);
      };

      arenaServiceRef.current.onGameStopped = (data) => {
        setStatusLabel("stopped");
        setMonitorArenaActive(false);
        setMonitorEvents((prev) => [
          ...prev,
          { type: "game_stopped", data, timestamp: new Date() },
        ]);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "game_stopped", data);
      };
    }
    return arenaServiceRef.current;
  }, []);

  const handleArenaConnect = useCallback(async () => {
    if (!isRoomCreator) return;
    const token =
      typeof window !== "undefined" ? localStorage.getItem("authToken") : null;
    if (!token) {
      setNotification({
        type: "info",
        message: "Missing Vorld auth token. Please sign in with Vorld.",
      });
      return;
    }

    const service = ensureArenaService();
    setIsArenaLoading(true);
    try {
      const res = await service.initializeGame(streamUrl, token);
      console.log("res initializeGame", res);
      if (res.success && res.data) {
        setArenaGameState(res.data);
        const status =
          res.data.status === "active"
            ? "live"
            : res.data.status === "completed"
            ? "completed"
            : "pending";
        setStatusLabel(status);
        setMonitorArenaActive(!!res.data.arenaActive);
        setShowDisconnect(true);
        const roomId = useGameStore.getState().roomId;
        if (roomId) roomSocketManager.sendArenaEvent(roomId, "arena_initial_state", res.data);
      } else {
        setNotification({
          type: "info",
          message: res.error || "Failed to connect arena.",
        });
      }
    } catch (err) {
      console.error("Arena connect failed", err);
      setNotification({
        type: "info",
        message: "Arena connection failed.",
      });
    } finally {
      setIsArenaLoading(false);
    }
  }, [ensureArenaService, isRoomCreator, streamUrl]);

  const handleArenaDisconnect = useCallback(() => {
    arenaServiceRef.current?.disconnect();
    setArenaGameState(null);
    setMonitorArenaActive(false);
    setMonitorCountdown(null);
    setStatusLabel("stopped");
    setShowDisconnect(false);
  }, []);

  // ✅ Memoize callback functions to prevent re-creation
  const handleStartGame = useCallback(() => {
    const { startRoomGame } = useGameStore.getState();
    startRoomGame();
  }, []);

  const handleResign = useCallback(() => {
    if (!isGameActive) return;
    setShowResignConfirm(true);
  }, [isGameActive]);

  const confirmResign = useCallback(() => {
    setShowResignConfirm(false);
    const { resignRoomGame } = useGameStore.getState();
    resignRoomGame();
  }, []);

  const handleOfferDraw = useCallback(() => {
    const { offerDraw } = useGameStore.getState();
    offerDraw();
  }, []);

  const handleLeaveRoom = useCallback(async () => {
    const {
      leaveRoom,
      exitRoom,
      resignRoomGame,
      roomGameId,
      winner,
      gameStatus,
    } = useGameStore.getState();

    // Check if game is over (winner exists or gameStatus is GAME_OVER)
    const isGameOver = winner !== null || gameStatus === "GAME_OVER";

    if (isGameOver) {
      // Game is over - just exit without calling cancel API
      exitRoom();
    } else if (roomGameId) {
      // Game is active - resign from the game
      resignRoomGame();
      // After resigning, also exit the room
      setTimeout(() => {
        exitRoom();
      }, 1000);
    } else {
      // No game started - cancel the room via API
      await leaveRoom();
    }

    navigate("/room");
  }, [navigate]);

  // Validate room ID and sync with store
  useEffect(() => {
    if (!roomId) {
      navigate("/room");
      return;
    }

    // ✅ Sync room ID from URL if store doesn't have it or it's different
    if (!roomCode || roomCode !== roomId) {
      const { syncRoomId } = useGameStore.getState();
      syncRoomId(roomId);
    }

    // ✅ Initialize room WebSocket (authenticated via JWT cookie)
    if (!socketInitialized.current && !roomSocketManager.isConnected()) {
      console.log(
        `🔌 RoomChessPage: Connecting RoomSocketManager for room ${roomId}`
      );
      roomSocketManager
        .connect()
        .then(() => {
          console.log(
            `✅ RoomChessPage: RoomSocketManager connected successfully`
          );
          socketInitialized.current = true;
        })
        .catch((err) => {
          console.error(
            `❌ RoomChessPage: Failed to connect RoomSocketManager:`,
            err
          );
        });
    } else if (roomSocketManager.isConnected()) {
      console.log(
        `✅ RoomChessPage: WebSocket already connected, reusing connection`
      );
      socketInitialized.current = true;
    }

    // NOTE: Don't disconnect on unmount - only disconnect when explicitly leaving
    // The socket needs to stay connected for reconnection scenarios
    return () => {
      console.log(
        `🧹 RoomChessPage: Component unmounting (but keeping socket connected)`
      );
      socketInitialized.current = false;
    };
  }, [roomId, roomCode, navigate, user?.id]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-amber-50 to-orange-50 dark:from-black dark:via-gray-900 dark:to-amber-950 p-4">
      <ArenaNotification
        notification={notification}
        onClear={() => setNotification(null)}
      />
      <div className="w-full max-w-7xl mx-auto flex flex-col gap-4">
        {/* Back Button */}
        <button
          onClick={() => navigate("/home")}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 hover:bg-slate-700/50 border border-slate-600 text-slate-300 rounded-lg transition-colors duration-150 font-medium w-fit"
        >
          <ArrowLeft size={18} />
          <span className="text-sm">Back to Home</span>
        </button>

        <ArenaMonitoring
          arenaGameState={arenaGameState}
          statusLabel={statusLabel}
          monitorCountdown={monitorCountdown}
          monitorArenaActive={monitorArenaActive}
          monitorEvents={monitorEvents}
          currentCycle={currentCycle || lastBoostCycleUpdate}
          lastBoost={lastBoost}
          lastDrop={lastDrop}
          streamUrl={streamUrl}
          onStreamUrlChange={setStreamUrl}
          onConnect={handleArenaConnect}
          onDisconnect={handleArenaDisconnect}
          isLoading={isArenaLoading}
          showDisconnect={showDisconnect}
          isGameCreator={isRoomCreator}
        />

        {/* Room Header */}
        <RoomHeader
          roomCode={roomCode || roomId || ""}
          playerCount={playerCount}
          maxPlayers={2}
          status={roomStatus || "WAITING"}
          opponentName={opponentName}
          isCreator={isRoomCreator}
          gameActive={isGameActive}
          whiteTimer={whiteTimer}
          blackTimer={blackTimer}
          onLeave={handleLeaveRoom}
          onStartGame={handleStartGame}
        />

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-4 w-full">
          {/* Chat Interface - Left side */}
          <div className="lg:col-span-2 order-3 lg:order-1">
            <ChatInterface />
          </div>

          {/* Game Board Section - Center */}
          <div className="lg:col-span-3 order-1 lg:order-2 flex flex-col items-center gap-4">
            {/* Chessboard with Player Info */}
            <div className="w-full max-w-full">
              {gameStatus === GameMessages.SEARCHING ? (
                <div className="flex items-center justify-center h-full aspect-square text-center text-xl font-semibold text-slate-600 dark:text-slate-400 bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl">
                  <p>Waiting for game to start...</p>
                </div>
              ) : (
                <div className="w-full flex flex-col gap-0">
                  {/* Opponent Info (Top) */}
                  <div className="w-full">
                    <PlayerInfo
                      playerName={opponentName || "Opponent"}
                      playerColor={color === "w" ? "black" : "white"}
                      timeLeft={
                        color === "w"
                          ? formatTimer(blackTimer)
                          : formatTimer(whiteTimer)
                      }
                      position="top"
                    />
                  </div>

                  {/* Chess Board */}
                  <div className="w-full aspect-square -mt-[1px]">
                    <ChessBoard />
                  </div>

                  {/* Current Player Info (Bottom) */}
                  <div className="w-full -mt-[1px]">
                    <PlayerInfo
                      playerName={user?.name || "You"}
                      playerColor={color === "w" ? "white" : "black"}
                      timeLeft={
                        color === "w"
                          ? formatTimer(whiteTimer)
                          : formatTimer(blackTimer)
                      }
                      position="bottom"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Game Controls - Bottom */}
            <GameControls
              isGameActive={isGameActive}
              drawOfferSent={drawOfferSent}
              onResign={handleResign}
              onOfferDraw={handleOfferDraw}
            />
          </div>

          {/* Right Panel - Move History */}
          <div className="lg:col-span-2 order-2 lg:order-3">
            <MoveHistory />
          </div>
        </div>
      </div>

      {/* Draw Offer Dialog */}
      {/* Resign Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showResignConfirm}
        onClose={() => setShowResignConfirm(false)}
        onConfirm={confirmResign}
        title="Resign Game"
        message="Are you sure you want to resign? This will end the game and you will lose."
        confirmText="Resign"
        cancelText="Cancel"
      />
    </div>
  );
}

export { RoomChessPageComponent as RoomChessPage };
