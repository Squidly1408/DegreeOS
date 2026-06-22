import { useState } from "react";
import type { FormEvent } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  User, Bell, Palette, Shield, Database,
  ChevronRight, Check, Moon, LogOut
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { updateUserProfile } from "@/services/user.service";
import toast from "react-hot-toast";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

const sections = [
  { id: "profile", label: "Profile", icon: <User size={15} /> },
  { id: "notifications", label: "Notifications", icon: <Bell size={15} /> },
  { id: "appearance", label: "Appearance", icon: <Palette size={15} /> },
  { id: "integrations", label: "Integrations", icon: <Database size={15} /> },
  { id: "security", label: "Security", icon: <Shield size={15} /> },
];

export function SettingsPage() {
  const [activeSection, setActiveSection] = useState("profile");
  const [saving, setSaving] = useState(false);
  const { profile, currentUser, logout, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({
    name: profile?.name || "",
    university: profile?.university || "",
    degree: profile?.degree || "",
    year: profile?.year || 1,
    targetWAM: profile?.targetWAM || 75,
    totalCredits: profile?.totalCredits || 240,
    completedCredits: profile?.completedCredits || 0,
  });

  const initials = profile?.name
    ? profile.name.split(" ").map(n => n[0]).join("").toUpperCase()
    : "?";

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateUserProfile(currentUser.uid, profileForm);
      await refreshProfile();
      toast.success("Profile updated!");
    } catch {
      toast.error("Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    try {
      await logout();
      navigate("/login");
    } catch {
      toast.error("Sign out failed");
    }
  }

  return (
    <div className="p-6 max-w-[1200px]">
      <motion.div {...fadeUp} className="mb-5">
        <h1 className="text-xl font-bold text-white/95">Settings</h1>
        <p className="text-sm text-white/40 mt-0.5">Manage your account and preferences</p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Sidebar nav */}
        <motion.div {...fadeUp}>
          <Card className="p-2 space-y-0.5">
            {sections.map(s => (
              <button
                key={s.id}
                onClick={() => setActiveSection(s.id)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all",
                  activeSection === s.id
                    ? "bg-indigo-500/15 text-white border border-indigo-500/20"
                    : "text-white/50 hover:text-white/80 hover:bg-white/[0.04]"
                )}
              >
                <span className={activeSection === s.id ? "text-indigo-400" : ""}>{s.icon}</span>
                {s.label}
                {activeSection === s.id && <ChevronRight size={13} className="ml-auto text-indigo-400" />}
              </button>
            ))}
            <div className="pt-2 mt-2 border-t border-white/[0.06]">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-red-400 hover:bg-red-500/10 transition-all"
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </Card>
        </motion.div>

        {/* Content */}
        <motion.div key={activeSection} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="lg:col-span-3 space-y-4">

          {activeSection === "profile" && (
            <>
              <Card>
                <CardHeader><CardTitle>Personal Information</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={handleProfileSave} className="space-y-4">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-xl font-bold text-white">
                        {initials}
                      </div>
                      <div>
                        <p className="font-semibold text-white/90">{profile?.name || "Student"}</p>
                        <p className="text-sm text-white/40">{profile?.email || currentUser?.email}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <label className="text-xs text-white/50 mb-1 block">Full Name</label>
                        <Input placeholder="Your name" value={profileForm.name} onChange={e => setProfileForm(p => ({ ...p, name: e.target.value }))} />
                      </div>
                      <div>
                        <label className="text-xs text-white/50 mb-1 block">University</label>
                        <Input placeholder="University of Newcastle" value={profileForm.university} onChange={e => setProfileForm(p => ({ ...p, university: e.target.value }))} />
                      </div>
                      <div>
                        <label className="text-xs text-white/50 mb-1 block">Degree</label>
                        <Input placeholder="Bachelor of Computer Science" value={profileForm.degree} onChange={e => setProfileForm(p => ({ ...p, degree: e.target.value }))} />
                      </div>
                      <div>
                        <label className="text-xs text-white/50 mb-1 block">Current Year</label>
                        <Input type="number" min="1" max="8" value={profileForm.year} onChange={e => setProfileForm(p => ({ ...p, year: +e.target.value }))} />
                      </div>
                      <div>
                        <label className="text-xs text-white/50 mb-1 block">Target WAM</label>
                        <Input type="number" min="0" max="100" value={profileForm.targetWAM} onChange={e => setProfileForm(p => ({ ...p, targetWAM: +e.target.value }))} />
                      </div>
                      <div>
                        <label className="text-xs text-white/50 mb-1 block">Total Credits Required</label>
                        <Input type="number" value={profileForm.totalCredits} onChange={e => setProfileForm(p => ({ ...p, totalCredits: +e.target.value }))} />
                      </div>
                      <div>
                        <label className="text-xs text-white/50 mb-1 block">Credits Completed</label>
                        <Input type="number" value={profileForm.completedCredits} onChange={e => setProfileForm(p => ({ ...p, completedCredits: +e.target.value }))} />
                      </div>
                    </div>
                    <Button type="submit" size="sm" disabled={saving}>
                      {saving ? "Saving..." : "Save Changes"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </>
          )}

          {activeSection === "notifications" && (
            <Card>
              <CardHeader><CardTitle>Notification Preferences</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: "Assignment Due Reminders", sub: "Remind me 3 days before due", enabled: true },
                  { label: "Feedback Received", sub: "When marks are released", enabled: true },
                  { label: "Study Reminders", sub: "Daily study prompt", enabled: false },
                  { label: "Stress Warnings", sub: "When workload is high", enabled: true },
                  { label: "Weekly Summary", sub: "Sunday evening digest", enabled: false },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.03] hover:bg-white/[0.05] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white/80">{item.label}</p>
                      <p className="text-xs text-white/40 mt-0.5">{item.sub}</p>
                    </div>
                    <button className={cn("w-10 h-5 rounded-full transition-all duration-300 relative", item.enabled ? "bg-indigo-600" : "bg-white/[0.1]")}>
                      <div className={cn("w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all duration-300", item.enabled ? "left-5" : "left-0.5")} />
                    </button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {activeSection === "appearance" && (
            <Card>
              <CardHeader><CardTitle>Theme & Display</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-white/50 mb-2">Theme</p>
                  <div className="grid grid-cols-3 gap-2">
                    <button className="flex flex-col items-center gap-2 p-3 rounded-xl border bg-indigo-500/15 border-indigo-500/30 text-indigo-400">
                      <Moon size={16} />
                      <span className="text-xs font-medium">Dark</span>
                      <Check size={12} />
                    </button>
                  </div>
                  <p className="text-xs text-white/30 mt-2">Dark mode only — more themes coming soon</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-white/50 mb-2">Accent Color</p>
                  <div className="flex items-center gap-2">
                    {["#6366f1", "#8b5cf6", "#ec4899", "#14b8a6", "#f59e0b", "#ef4444"].map(color => (
                      <button key={color} className="w-8 h-8 rounded-full border-2 border-transparent hover:border-white/40 transition-all" style={{ backgroundColor: color }} />
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === "integrations" && (
            <Card>
              <CardHeader><CardTitle>Connected Services</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {[
                  { name: "Firebase", desc: "Authentication & Database (Active)", connected: true, icon: "🔥" },
                  { name: "OpenAI", desc: "AI Marker — add VITE_OPENAI_API_KEY to .env", connected: !!import.meta.env.VITE_OPENAI_API_KEY, icon: "🤖" },
                  { name: "Google Calendar", desc: "Sync assignments to calendar", connected: false, icon: "📅" },
                  { name: "GitHub", desc: "Code assignment submissions", connected: false, icon: "🐙" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03]">
                    <span className="text-2xl">{item.icon}</span>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-white/85">{item.name}</p>
                      <p className="text-xs text-white/40">{item.desc}</p>
                    </div>
                    {item.connected
                      ? <Badge variant="success">Active</Badge>
                      : <Badge variant="default">Not Set Up</Badge>
                    }
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {activeSection === "security" && (
            <Card>
              <CardHeader><CardTitle>Account Security</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 rounded-xl bg-white/[0.03] space-y-3">
                  <div>
                    <p className="text-xs text-white/40">Signed in as</p>
                    <p className="text-sm font-medium text-white/80 mt-0.5">{currentUser?.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-white/40">Account created</p>
                    <p className="text-sm font-medium text-white/80 mt-0.5">
                      {currentUser?.metadata.creationTime
                        ? new Date(currentUser.metadata.creationTime).toLocaleDateString()
                        : "—"}
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={handleLogout} className="text-red-400 border-red-500/20 hover:bg-red-500/10">
                  <LogOut size={14} /> Sign Out
                </Button>
              </CardContent>
            </Card>
          )}
        </motion.div>
      </div>
    </div>
  );
}
