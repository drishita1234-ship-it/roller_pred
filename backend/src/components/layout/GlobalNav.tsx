"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { useRollers } from "@/contexts/RollersContext";
import {
  LayoutDashboard,
  BarChart3,
  AlertTriangle,
  Zap,
  Activity,
  ClipboardList,
  FlaskConical,
  TrendingUp,
  Blocks,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/dashboard",   label: "Dashboard",   icon: LayoutDashboard },
  { href: "/graphs",      label: "Graphs",      icon: BarChart3 },
  { href: "/planner",    label: "Planner",     icon: ClipboardList },
  { href: "/simulator",  label: "Simulator",   icon: FlaskConical },
  { href: "/impact",     label: "Impact",      icon: TrendingUp },
  { href: "/alerts",     label: "Alerts",      icon: AlertTriangle },
  { href: "/blockchain", label: "Blockchain",   icon: Blocks },
];

export function GlobalNav() {
  const pathname = usePathname();
  const { isError, alerts } = useRollers();

  const criticalCount = alerts.filter((a) => a.severity === "critical").length;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-background/80 backdrop-blur-md">
      <div className="container mx-auto px-4 h-14 flex items-center justify-between gap-6">

        {/* Logo */}
        <Link href="/dashboard" className="flex items-center gap-3 shrink-0">
          <motion.div
            initial={{ rotate: 0 }}
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center border border-primary/40 neon-glow-blue"
          >
            <Zap className="text-primary w-4 h-4" />
          </motion.div>
          <div className="hidden sm:block">
            <p className="font-headline text-base font-bold tracking-wider text-primary leading-none">
              GLASSFORGE SENTINEL
            </p>
            <p className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground leading-none mt-0.5">
              Industrial AI Monitor
            </p>
          </div>
        </Link>

        {/* Nav Links */}
        <nav className="flex items-center gap-1">
          {NAV_LINKS.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "relative flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-headline uppercase tracking-[0.15em] transition-all duration-200",
                  isActive
                    ? "text-primary bg-primary/10"
                    : "text-muted-foreground hover:text-white hover:bg-white/5"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
                {label === "Alerts" && criticalCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-mono rounded-full flex items-center justify-center neon-glow-red">
                    {criticalCount}
                  </span>
                )}
                {isActive && (
                  <motion.div
                    layoutId="nav-active-indicator"
                    className="absolute bottom-0 left-2 right-2 h-[2px] bg-primary rounded-full"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Connection Status */}
        <div className="flex items-center gap-2 text-[10px] font-headline uppercase tracking-widest shrink-0">
          <motion.div
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            className={cn(
              "w-2 h-2 rounded-full",
              isError ? "bg-red-500 neon-glow-red" : "bg-green-500 neon-glow-green"
            )}
          />
          <span className={isError ? "text-red-400" : "text-green-400"}>
            {isError ? "Offline" : "Live"}
          </span>
          <Activity className="w-3 h-3 text-muted-foreground ml-1" />
        </div>
      </div>
    </header>
  );
}
