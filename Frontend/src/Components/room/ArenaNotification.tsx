import { Gift, Package, Sparkles } from "lucide-react";

type NotificationType = "boost" | "item" | "package" | "info";

export interface ArenaNotificationData {
  type: NotificationType;
  boosterName?: string;
  boostAmount?: number;
  itemName?: string;
  cost?: number;
  targetPlayerName?: string;
  purchaserName?: string;
  packageName?: string;
  message?: string;
}

interface Props {
  notification: ArenaNotificationData | null;
  onClear: () => void;
}

export function ArenaNotification({ notification, onClear }: Props) {
  if (!notification) return null;

  const renderContent = () => {
    switch (notification.type) {
      case "boost":
        return (
          <>
            <Sparkles className="w-5 h-5 text-amber-300" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-white">
                {notification.boosterName || "Viewer"} boosted the arena!
              </p>
              <p className="text-xs text-amber-100">
                +{notification.boostAmount ?? 0} points
              </p>
            </div>
          </>
        );
      case "item":
        return (
          <>
            <Gift className="w-5 h-5 text-emerald-300" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-white">
                {notification.purchaserName || "Viewer"} purchased{" "}
                {notification.itemName || "an item"}
              </p>
              <p className="text-xs text-emerald-100">
                Target: {notification.targetPlayerName || "Unknown"} • Cost:{" "}
                {notification.cost ?? 0}
              </p>
            </div>
          </>
        );
      case "package":
        return (
          <>
            <Package className="w-5 h-5 text-blue-300" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-white">
                Package drop: {notification.packageName || "Unknown Package"}
              </p>
              <p className="text-xs text-blue-100">
                {notification.message || "Package unlocked for a player."}
              </p>
            </div>
          </>
        );
      default:
        return (
          <>
            <Sparkles className="w-5 h-5 text-white" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-white">
                {notification.message || "Arena update"}
              </p>
            </div>
          </>
        );
    }
  };

  return (
    <div className="fixed top-24 right-4 z-50 max-w-sm w-full">
      <div className="rounded-2xl border border-white/20 bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-black/70 shadow-2xl p-3 flex items-start gap-3">
        {renderContent()}
        <button
          onClick={onClear}
          className="text-xs text-white/60 hover:text-white transition-colors"
        >
          ×
        </button>
      </div>
    </div>
  );
}
