"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Users, 
  ShieldCheck, 
  Settings, 
  Edit3, 
  Filter, 
  Search, 
  MoreVertical, 
  Smartphone, 
  Wallet, 
  Layers, 
  Terminal, 
  Lock, 
  CheckCircle2,
  ChevronRight,
  Zap,
  Info
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getUsers, registerStaff, updateUserRole } from "@/app/actions/staff";
import { Role } from "@prisma/client";

export default function StaffPermissions() {
  const { systemName } = useConfig();
  const { isSidebarMinimized } = useConfig();
  const [staff, setStaff] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createRole, setCreateRole] = useState<Role>(Role.MANAGER);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [editRole, setEditRole] = useState<Role>(Role.MANAGER);

  const refresh = async () => {
    const res = await getUsers();
    const users = res.success ? ((res.data as any) || []) : [];
    setStaff(users);
    setIsLoading(false);
  };

  useEffect(() => {
    refresh();
  }, []);

  const visibleUsers = useMemo(() => {
    return staff.filter((u) => [Role.MANAGER, Role.AGENT, Role.RIDER, Role.SALES_BOY].includes(u.role));
  }, [staff]);

  const totalStaff = useMemo(() => staff.filter((u) => [Role.MANAGER, Role.AGENT, Role.RIDER, Role.SALES_BOY].includes(u.role)).length, [staff]);

  const roleBadge = (role: Role) => {
    if (role === Role.MANAGER) return { cls: "bg-primary/10 text-primary border-primary/20", label: "Manager" };
    if (role === Role.AGENT) return { cls: "bg-secondary/10 text-secondary border-secondary/20", label: "Agent" };
    if (role === Role.RIDER) return { cls: "bg-white/5 text-white border-white/10", label: "Rider" };
    if (role === Role.SALES_BOY) return { cls: "bg-white/5 text-white border-white/10", label: "Sales" };
    return { cls: "bg-white/5 text-white border-white/10", label: "User" };
  };

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-32 px-6 md:px-10 max-w-[1800px] mx-auto relative overflow-hidden transition-all duration-500`}>
        {/* Background Mesh */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_0%,_rgb(var(--color-surface-container-high))_0%,_rgb(var(--color-background))_100%)] opacity-60" />
        </div>

        <div className="relative z-10 space-y-12">
          {/* Header Section */}
          <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
            <div className="space-y-4">
              <motion.span 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-primary text-[10px] font-black tracking-[0.3em] uppercase bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20"
              >
                Security Center
              </motion.span>
              <motion.h1 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-5xl md:text-6xl font-black tracking-tighter text-white leading-none"
              >
                Staff <span className="text-secondary">&</span> Access
              </motion.h1>
              <p className="text-on-surface-variant max-w-xl text-lg font-light leading-relaxed">Manage organizational hierarchy and define granular permission levels for your global operations team.</p>
            </div>
            <div className="bg-white/5 backdrop-blur-xl rounded-full px-8 py-4 flex items-center gap-4 border border-white/10 shadow-2xl">
              <Users className="text-primary h-6 w-6" />
              <span className="text-sm font-black uppercase tracking-widest text-white">{totalStaff} Total Staff</span>
            </div>
          </header>

          {/* Main Layout Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Personnel List */}
            <section className="lg:col-span-12 glass-card p-10 rounded-xl border border-white/5 inner-glow shadow-premium">
              <div className="flex items-center justify-between mb-10">
                <h3 className="text-2xl font-bold text-white italic">Active Personnel</h3>
                <div className="flex gap-3">
                  <button onClick={() => setIsCreateOpen(true)} className="px-6 py-3 bg-primary text-on-primary font-black uppercase tracking-widest text-[10px] rounded-xl shadow-lg hover:brightness-110 active:scale-95 transition-all">
                    Add Staff
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-12 gap-4 px-6 text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-4">
                  <div className="col-span-5">Member</div>
                  <div className="col-span-3">Role</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-2 text-right">Actions</div>
                </div>

                {isLoading ? (
                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                    <p className="text-on-surface-variant font-bold">Loading staff…</p>
                  </div>
                ) : visibleUsers.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                    <p className="text-on-surface-variant font-bold">No staff found.</p>
                  </div>
                ) : visibleUsers.map((member, i) => {
                  const badge = roleBadge(member.role);
                  return (
                  <motion.div 
                    key={member.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="grid grid-cols-12 gap-4 p-6 items-center rounded-2xl transition-all duration-300 cursor-pointer group bg-white/[0.02] border border-white/5 hover:bg-white/5"
                  >
                    <div className="col-span-5 flex items-center gap-5">
                      <div className="relative">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center text-white font-bold text-sm border-2 border-white/10">
                          {String(member.name || "U").trim().slice(0, 2).toUpperCase()}
                        </div>
                        <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-surface bg-primary shadow-[0_0_10px_rgb(var(--color-primary))]" />
                      </div>
                      <div>
                        <div className="font-bold text-white text-lg group-hover:text-primary transition-colors">{member.name}</div>
                        <div className="text-xs text-zinc-500 font-medium">{member.email}</div>
                      </div>
                    </div>
                    <div className="col-span-3">
                      <span className={`text-[9px] px-3 py-1 rounded-full font-black uppercase tracking-widest border ${badge.cls}`}>{badge.label}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs font-bold text-zinc-400">Active</span>
                    </div>
                    <div className="col-span-2 text-right">
                      <button
                        onClick={() => {
                          setEditUser(member);
                          setEditRole(member.role);
                        }}
                        className="p-2 text-zinc-600 hover:text-primary transition-colors group-hover:bg-white/5 rounded-lg"
                        type="button"
                      >
                        <Edit3 className="h-5 w-5" />
                      </button>
                    </div>
                  </motion.div>
                )})}
              </div>
            </section>

          </div>
        </div>
      </main>

      <AnimatePresence>
        {isCreateOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 10 }}
              className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-primary/30 relative shadow-2xl"
            >
              <button
                onClick={() => setIsCreateOpen(false)}
                className="absolute top-6 right-6 text-on-surface-variant hover:text-white transition-colors"
                type="button"
              >
                <ChevronRight className="h-6 w-6 rotate-180" />
              </button>

              <h2 className="text-2xl font-black text-white mb-2">Add Staff</h2>
              <p className="text-on-surface-variant text-sm mb-8">Creates a staff user account.</p>

              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Name</label>
                    <input
                      value={createName}
                      onChange={(e) => setCreateName(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                      type="text"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Role</label>
                    <select
                      value={createRole}
                      onChange={(e) => setCreateRole(e.target.value as Role)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value={Role.MANAGER}>MANAGER</option>
                      <option value={Role.AGENT}>AGENT</option>
                      <option value={Role.RIDER}>RIDER</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Email</label>
                  <input
                    value={createEmail}
                    onChange={(e) => setCreateEmail(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="email"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Password</label>
                  <input
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="password"
                  />
                </div>

                {formError && <p className="text-xs font-bold text-error">{formError}</p>}

                <button
                  onClick={async () => {
                    setIsSaving(true);
                    setFormError(null);
                    const res = await registerStaff({ name: createName, email: createEmail, password: createPassword, role: createRole });
                    if (!res.success) {
                      setFormError(typeof res.error === "string" ? res.error : "Failed to create staff");
                      setIsSaving(false);
                      return;
                    }
                    setCreateName("");
                    setCreateEmail("");
                    setCreatePassword("");
                    setCreateRole(Role.MANAGER);
                    setIsCreateOpen(false);
                    await refresh();
                    setIsSaving(false);
                  }}
                  disabled={isSaving}
                  className="w-full py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
                  type="button"
                >
                  {isSaving ? "Creating…" : "Create Staff"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {editUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 10 }}
              className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-primary/30 relative shadow-2xl"
            >
              <button
                onClick={() => setEditUser(null)}
                className="absolute top-6 right-6 text-on-surface-variant hover:text-white transition-colors"
                type="button"
              >
                <ChevronRight className="h-6 w-6 rotate-180" />
              </button>

              <h2 className="text-2xl font-black text-white mb-2">Edit User</h2>
              <p className="text-on-surface-variant text-sm mb-8">Update role and access level.</p>

              <div className="space-y-5">
                <div className="bg-white/5 border border-white/10 rounded-2xl px-5 py-4">
                  <p className="text-xs text-on-surface-variant font-bold uppercase tracking-widest">User</p>
                  <p className="text-white font-black mt-2">{editUser.name || "—"}</p>
                  <p className="text-xs text-on-surface-variant font-bold mt-1">{editUser.email || editUser.phone || editUser.id}</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as Role)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value={Role.MANAGER}>MANAGER</option>
                    <option value={Role.AGENT}>AGENT</option>
                    <option value={Role.RIDER}>RIDER</option>
                    <option value={Role.CUSTOMER}>CUSTOMER</option>
                  </select>
                </div>

                {formError && <p className="text-xs font-bold text-error">{formError}</p>}

                <button
                  onClick={async () => {
                    setIsSaving(true);
                    setFormError(null);
                    const res = await updateUserRole({ userId: editUser.id, role: editRole });
                    if (!res.success) {
                      setFormError(typeof res.error === "string" ? res.error : "Failed to update role");
                      setIsSaving(false);
                      return;
                    }
                    setEditUser(null);
                    await refresh();
                    setIsSaving(false);
                  }}
                  disabled={isSaving}
                  className="w-full py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
                  type="button"
                >
                  {isSaving ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
