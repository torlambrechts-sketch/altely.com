import { CircleAlert, Ellipsis, Settings2, Home, Compass, Map, SquareCheck, Calendar, LayoutGrid, Settings, Search, ChevronDown, ChevronUp, ChevronLeft, PanelLeftClose, Building2, HelpCircle, X, SlidersHorizontal, Plus, Trash2, Users, Network, Pencil, ChevronRight, History, Lock, ListPlus, Maximize, Minimize, Sparkles, Minus, SquareDot, ChevronsDown, ChevronsUp, Expand, AtSign, Reply, MessageSquare, Clock, Vote, Check, Circle, ArrowRight, type LucideIcon, Star, ArrowUp, Flag, Layers, Target, ChartLine, Play, Link2, AlignLeft, CornerDownLeft, Diamond, ArrowDown, ArrowUpRight, Bell } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  home: Home, alert: CircleAlert, compass: Compass, map: Map, "square-check": SquareCheck, calendar: Calendar, "layout-grid": LayoutGrid,
  settings: Settings, search: Search, "chevron-down": ChevronDown, "chevron-up": ChevronUp, "chevron-left": ChevronLeft,
  "panel-left-close": PanelLeftClose, building: Building2, help: HelpCircle, x: X, filter: SlidersHorizontal, plus: Plus,
  trash: Trash2, users: Users, network: Network, pencil: Pencil, lock: Lock, "list-plus": ListPlus, "chevron-right": ChevronRight, history: History, maximize: Maximize, minimize: Minimize, sparkles: Sparkles, minus: Minus, "square-dot": SquareDot, "chevrons-down": ChevronsDown, "chevrons-up": ChevronsUp, expand: Expand, "at-sign": AtSign, reply: Reply, "message-square": MessageSquare, clock: Clock, vote: Vote, check: Check, star: Star, "arrow-up": ArrowUp, flag: Flag, circle: Circle, "arrow-right": ArrowRight,
  layers: Layers, target: Target, "chart-line": ChartLine, play: Play, link: Link2, "align-left": AlignLeft, enter: CornerDownLeft, diamond: Diamond, "arrow-down": ArrowDown, "arrow-up-right": ArrowUpRight, bell: Bell, "more-horizontal": Ellipsis, display: Settings2,
};

/** Icon by name (names are stored in the database, e.g. nav_items.icon). */
export function Icon({ name, size = 20, className, fill }: { name: string | null | undefined; size?: number; className?: string; fill?: string }) {
  const I = (name && ICONS[name]) || HelpCircle;
  return <I size={size} strokeWidth={1.8} className={className} fill={fill ?? "none"} aria-hidden />;
}
