import {
  Activity,
  BadgeCheck,
  CheckCircle,
  Clock,
  Gift,
  Loader2,
  Package,
  Radio,
  Wifi,
  WifiOff,
  Zap,
} from "lucide-react";
import { useMemo } from "react";

export interface MonitorEvent {
  type: string;
  data: any;
  timestamp: Date;
}

export interface ArenaMonitoringProps {
  arenaGameState: any;
  statusLabel: "pending" | "live" | "completed" | "stopped" | null;
  monitorCountdown: number | null;
  monitorArenaActive: boolean;
  monitorEvents: MonitorEvent[];
  currentCycle: any;
  lastBoost: any;
  lastDrop: any;
  streamUrl: string;
  onStreamUrlChange: (url: string) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  isLoading: boolean;
  showDisconnect: boolean;
  isGameCreator?: boolean;
}

const badgeColors: Record<
  NonNullable<ArenaMonitoringProps["statusLabel"]>,
  string
> = {
  live: "bg-green-500/20 border-green-500/50 text-green-200",
  pending: "bg-yellow-500/20 border-yellow-500/50 text-yellow-200",
  completed: "bg-blue-500/20 border-blue-500/50 text-blue-200",
  stopped: "bg-slate-500/20 border-slate-500/40 text-slate-200",
};

export function ArenaMonitoring({
  arenaGameState,
  statusLabel,
  monitorCountdown,
  monitorArenaActive,
  monitorEvents,
  currentCycle,
  lastBoost,
  lastDrop,
  streamUrl,
  onStreamUrlChange,
  onConnect,
  onDisconnect,
  isLoading,
  showDisconnect,
  isGameCreator = false,
}: ArenaMonitoringProps) {
  const statusClass = useMemo(() => {
    if (!statusLabel) return badgeColors.stopped;
    return badgeColors[statusLabel] ?? badgeColors.stopped;
  }, [statusLabel]);

  const formatTimestamp = (date: Date) =>
    new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/80 via-slate-900/70 to-black/80 shadow-2xl">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.08),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.05),transparent_40%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(45deg,rgba(255,255,255,0.04)_25%,transparent_25%,transparent_75%,rgba(255,255,255,0.04)_75%,rgba(255,255,255,0.04)),linear-gradient(45deg,rgba(255,255,255,0.04)_25%,transparent_25%,transparent_75%,rgba(255,255,255,0.04)_75%,rgba(255,255,255,0.04))] bg-[length:20px_20px] [background-position:0_0,10px_10px] opacity-20" />

      <div className="relative p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/5 border border-white/10">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-white/60 font-semibold">
                Arena Monitoring
              </p>
              <p className="text-sm text-white/70">Live stream integration</p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-xl text-xs font-bold border ${statusClass}`}
          >
            {statusLabel ? statusLabel.toUpperCase() : "DISCONNECTED"}
          </span>
        </div>

        {/* Connection controls */}
        {!arenaGameState && (
          <div className="mt-4 grid gap-3 sm:grid-cols-[2fr,1fr]">
            {isGameCreator ? (
              <>
                <input
                  value={streamUrl}
                  onChange={(e) => onStreamUrlChange(e.target.value)}
                  placeholder="https://twitch.tv/yourchannel"
                  className="w-full rounded-xl bg-white/5 border border-white/15 text-white placeholder:text-white/40 px-3 py-2 outline-none focus:ring-2 focus:ring-amber-400/60"
                />
                <button
                  onClick={onConnect}
                  disabled={isLoading || !streamUrl}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-white to-slate-100 text-slate-900 font-semibold px-3 py-2 border border-white/40 shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      <Wifi className="w-4 h-4" />
                      Connect
                    </>
                  )}
                </button>
              </>
            ) : (
              <div className="col-span-full text-center py-3 text-white/60 flex items-center justify-center gap-2">
                <Radio className="w-4 h-4" />
                Waiting for game creator to connect...
              </div>
            )}
          </div>
        )}

        {(showDisconnect || (arenaGameState && isGameCreator && statusLabel !== "completed" && statusLabel !== "stopped")) && (
          <div className="mt-4">
            <button
              onClick={onDisconnect}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-900/30 text-red-100 font-semibold px-4 py-2 hover:bg-red-900/40 transition-colors"
            >
              <WifiOff className="w-4 h-4" />
              {statusLabel === "live" ? "Stop & Disconnect Arena" : "Disconnect Arena"}
            </button>
          </div>
        )}

        {/* Metrics grid */}
        {(arenaGameState || monitorCountdown !== null || monitorArenaActive || currentCycle || lastBoost || lastDrop || monitorEvents.length > 0) && (
          <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {arenaGameState?.gameId && (
              <Box title="Game ID" icon={<Activity className="w-4 h-4 text-white/70" />}>
                <p className="text-xs font-mono text-white truncate">
                  {arenaGameState.gameId}
                </p>
              </Box>
            )}

            {monitorCountdown !== null && (
              <Box title="Countdown" icon={<Clock className="w-4 h-4 text-yellow-300" />} accent="from-yellow-500/15 to-yellow-600/10">
                <p className="text-2xl font-black text-yellow-300 tabular-nums">
                  {monitorCountdown}s
                </p>
              </Box>
            )}

            {monitorArenaActive && (
              <Box title="Arena" icon={<CheckCircle className="w-4 h-4 text-green-400" />} accent="from-green-500/15 to-green-600/10">
                <p className="text-sm font-semibold text-green-200">Active</p>
              </Box>
            )}

            {currentCycle && (
              <Box title="Cycle" icon={<Zap className="w-4 h-4 text-yellow-300" />}>
                <p className="text-sm font-semibold text-white">
                  {currentCycle.currentCycle || currentCycle.cycle || "N/A"}
                </p>
              </Box>
            )}

            {lastBoost && (
              <Box title="Last Boost" icon={<BadgeCheck className="w-4 h-4 text-amber-300" />}>
                <p className="text-xs text-white/70 truncate">
                  {lastBoost.playerName || lastBoost.boosterUsername || "Unknown"}
                </p>
                <p className="text-lg font-black text-amber-200">
                  {lastBoost.boostAmount || lastBoost.currentCyclePoints || lastBoost.amount || 0}
                </p>
              </Box>
            )}

            {lastDrop && (
              <Box title="Last Drop" icon={<Gift className="w-4 h-4 text-purple-300" />}>
                <p className="text-xs text-white/70 truncate">
                  {lastDrop.packageName || lastDrop.itemName || "Unknown"}
                </p>
                {lastDrop.cost && (
                  <p className="text-sm font-semibold text-amber-200">{lastDrop.cost}</p>
                )}
              </Box>
            )}

            {monitorEvents.length > 0 && (
              <Box title="Events" icon={<Activity className="w-4 h-4 text-white/70" />}>
                <p className="text-2xl font-black text-white">{monitorEvents.length}</p>
              </Box>
            )}
          </div>
        )}

        {/* Events log */}
        {monitorEvents.length > 0 && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/5">
            <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 text-xs font-semibold text-white uppercase tracking-[0.2em]">
              <Activity className="w-3 h-3" />
              Events Log ({monitorEvents.length})
            </div>
            <div className="max-h-48 overflow-y-auto px-3 py-2 space-y-2">
              {monitorEvents
                .slice()
                .reverse()
                .slice(0, 12)
                .map((event, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-xl border border-white/10 bg-black/30 text-[11px] text-white/80"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="px-2 py-0.5 rounded-lg border border-white/20 text-[10px] uppercase tracking-wide">
                        {event.type}
                      </span>
                      <span className="font-mono text-[10px] text-white/50">
                        {formatTimestamp(event.timestamp)}
                      </span>
                    </div>
                    <div className="text-white/70 font-mono break-all text-[11px]">
                      {JSON.stringify(event.data).slice(0, 120)}
                      {JSON.stringify(event.data).length > 120 ? "..." : ""}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {!arenaGameState && monitorEvents.length === 0 && (
          <div className="mt-4 text-center text-white/50 text-sm flex items-center justify-center gap-2 py-4">
            <Activity className="w-4 h-4 opacity-70" />
            No arena connection
          </div>
        )}
      </div>
    </div>
  );
}

function Box({
  title,
  icon,
  children,
  accent,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  accent?: string;
}) {
  return (
    <div
      className={`relative p-3 rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm ${
        accent ? `bg-gradient-to-br ${accent}` : ""
      }`}
    >
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-[11px] uppercase tracking-[0.2em] text-white/70 font-semibold">
          {title}
        </span>
      </div>
      {children}
    </div>
  );
}
