// Zentrale Icon-Registry: Die Daten referenzieren Icons per Name (z. B. "Bitcoin"),
// damit marketData.js reine Daten bleibt (JSON-kompatibel, später aus einer API ladbar).
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, Atom, BarChart3, Bitcoin, Building2,
  CandlestickChart, ChevronDown, Clock, Coins, Cpu, Flame, Gauge, Gem, Globe, Info, Landmark,
  Layers, LineChart, Minus, Moon, Network, Newspaper, Percent, PieChart, Radio, RefreshCw,
  RotateCcw, Scale, ShieldAlert, SlidersHorizontal, Sparkles, Sun, TrendingDown, TrendingUp,
  Wallet, Waves, Zap, Factory, Lock, Droplet,
} from 'lucide-react';
import { html } from '../lib/html.js';

export const ICONS = {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, Atom, BarChart3, Bitcoin, Building2,
  CandlestickChart, ChevronDown, Clock, Coins, Cpu, Flame, Gauge, Gem, Globe, Info, Landmark,
  Layers, LineChart, Minus, Moon, Network, Newspaper, Percent, PieChart, Radio, RefreshCw,
  RotateCcw, Scale, ShieldAlert, SlidersHorizontal, Sparkles, Sun, TrendingDown, TrendingUp,
  Wallet, Waves, Zap, Factory, Lock, Droplet,
};

export function Icon({ name, size = 18, className = '', strokeWidth = 2 }) {
  const Cmp = ICONS[name] || Info;
  return html`<${Cmp} size=${size} className=${className} strokeWidth=${strokeWidth} aria-hidden="true" />`;
}
