import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Database, Terminal, Cpu, CheckCircle2, Sparkles, ShieldAlert, Plus, Edit3, Trash2, Search } from 'lucide-react';
import { MagneticButton, HolographicBadge, ConfettiExplosion, SpotlightCard, InteractiveFluidParticles } from '@/components/Animation3DComponents';
import { useAuth } from '@/contexts/AuthContext';
import { useUniversities } from '@/contexts/UniversityContext';
import { useToast } from '@/contexts/ToastContext';
import { auth } from '@/services/firebase';
import { clearCollegesCache } from '@/services/collegeQueries';
import { COLLEGE_CATEGORIES } from '@/utils/collegeCategory';
import ModalSheet from '@/components/ui/ModalSheet';
import type { MgmtFeeBasis } from '@/types';

export default function AdminSeed() {
  const { currentUser } = useAuth();
  const { universities: liveUniversities, refreshColleges } = useUniversities();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [showConfetti, setShowConfetti] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    async function verifyAdmin() {
      if (!auth.currentUser) {
        if (!cancelled) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
        return;
      }
      try {
        const idToken = await auth.currentUser.getIdToken();
        const resp = await fetch('/api/colleges?adminCheck=1', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!cancelled) setIsAdmin(resp.ok);
      } catch {
        if (!cancelled) setIsAdmin(false);
      } finally {
        if (!cancelled) setCheckingAdmin(false);
      }
    }
    verifyAdmin();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  // Admin College Manager State
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingCollege, setEditingCollege] = useState<{
    id: string;
    name: string;
    shortName: string;
    code: string;
    city: string;
    category: string;
    convenerFee: number;
    mgmtFee: number;
    mgmtFeeBasis: MgmtFeeBasis;
    sourceUrl: string;
    isNew?: boolean;
  } | null>(null);
  const [savingCollege, setSavingCollege] = useState(false);

  const filteredColleges = liveUniversities.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    if (checkingAdmin) {
    return (
      <div className="page" style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--text-muted)', fontWeight: '700' }}>Verifying administrator privileges...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="page" style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: '440px', width: '100%', background: 'var(--surface)', border: '1.5px solid var(--border)', borderRadius: '20px', padding: '32px', textAlign: 'center', boxShadow: 'var(--shadow-sm)' }}>
          <ShieldAlert size={36} color="#ef4444" style={{ margin: '0 auto 12px' }} />
          <h2 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: '900', color: 'var(--text-main)' }}>Admin Access Restricted</h2>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
            This console is restricted to authorized EduDiscovery administrators. Please sign in with an account listed in <code>ADMIN_EMAILS</code>.
          </p>
        </div>
      </div>
    );
  }

  return (
      c.name.toLowerCase().includes(q) ||
      (c.shortName || '').toLowerCase().includes(q) ||
      (c.code || '').toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q)
    );
  });

  const handleSaveCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCollege || !auth.currentUser) {
      setLogs((prev) => [...prev, '❌ Sign in with an admin account to save changes.']);
      return;
    }
    setSavingCollege(true);
    try {
      const idToken = await auth.currentUser.getIdToken(true);
      const method = editingCollege.isNew ? 'POST' : 'PATCH';
      const resp = await fetch('/api/colleges', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          id: editingCollege.id,
          name: editingCollege.name,
          shortName: editingCollege.shortName || editingCollege.name,
          code: editingCollege.code,
          city: editingCollege.city,
          category: editingCollege.category,
          convenerFee: Number(editingCollege.convenerFee) || 0,
          mgmtFee: Number(editingCollege.mgmtFee) || 0,
          feeAttribution: {
            mgmtFeeBasis: editingCollege.mgmtFeeBasis,
            sourceUrl: editingCollege.sourceUrl || undefined,
            verifiedAt: new Date().toISOString().slice(0, 10),
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to save college');
      setLogs((prev) => [...prev, `🎉 Saved ${editingCollege.name} (${editingCollege.id}) to live API.`]);
      showToast(`Saved ${editingCollege.name}`, 'success');
      setEditingCollege(null);
      localStorage.removeItem('edudiscovery_colleges_slim_v1');
      clearCollegesCache();
      await refreshColleges();
    } catch (err: any) {
      setLogs((prev) => [...prev, `❌ Save failed: ${err.message}`]);
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setSavingCollege(false);
    }
  };

  const handleDeleteCollege = async (id: string, name: string) => {
    if (!auth.currentUser) return;
    try {
      const idToken = await auth.currentUser.getIdToken(true);
      const resp = await fetch(`/api/colleges?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Delete failed');
      setLogs((prev) => [...prev, `🗑️ Deleted ${name} (${id}) from live API.`]);
      showToast(`Deleted ${name}`, 'info');
      setConfirmDeleteId(null);
      localStorage.removeItem('edudiscovery_colleges_slim_v1');
      clearCollegesCache();
      await refreshColleges();
    } catch (err: any) {
      setLogs((prev) => [...prev, `❌ Delete failed: ${err.message}`]);
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  const [bulkJson, setBulkJson] = useState('');

  const seedDatabase = async () => {
    if (!auth.currentUser) {
      setLogs(['❌ Error: You must be signed in with an authorized administrator account to run bulk import.']);
      return;
    }

    let parsed: any[];
    try {
      const json = JSON.parse(bulkJson);
      parsed = Array.isArray(json) ? json : Array.isArray(json?.colleges) ? json.colleges : [];
      if (parsed.length === 0) {
        throw new Error('Provide a non-empty JSON array of college objects.');
      }
      for (const item of parsed) {
        if (!item?.id || typeof item.id !== 'string' || !/^[a-z0-9-]{2,80}$/.test(item.id)) {
          throw new Error(`Invalid college id: "${item?.id}" (must be lowercase alphanumeric + hyphens).`);
        }
        if (!item?.name || typeof item.name !== 'string') {
          throw new Error(`Missing college name for "${item.id}".`);
        }
        if (item.convenerFee !== undefined && (typeof item.convenerFee !== 'number' || item.convenerFee < 0)) {
          throw new Error(`Invalid convenerFee for "${item.id}".`);
        }
        if (item.mgmtFee !== undefined && (typeof item.mgmtFee !== 'number' || item.mgmtFee < 0)) {
          throw new Error(`Invalid mgmtFee for "${item.id}".`);
        }
      }
    } catch (validationErr: any) {
      setLogs([`❌ Validation failed: ${validationErr.message}`]);
      showToast(validationErr.message, 'error');
      return;
    }

    setLoading(true);
    setLogs([`🚀 Validated ${parsed.length} colleges. Handshaking with /api/seed...`]);

    try {
      const idToken = await auth.currentUser.getIdToken(true);
      const response = await fetch('/api/seed', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`,
        },
        body: JSON.stringify({ colleges: parsed })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to seed database');
      }

      setLogs(prev => [
        ...prev,
        `🎉 Bulk import complete! Synced ${data.seeded || parsed.length} colleges to Firestore.`
      ]);
      showToast(`Imported ${data.seeded || parsed.length} colleges`, 'success');
      localStorage.removeItem('edudiscovery_colleges_slim_v1');
      clearCollegesCache();
      await refreshColleges();
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);
    } catch (err: any) {
      console.error(err);
      setLogs(prev => [...prev, `❌ Bulk import error: ${err.message}`]);
      showToast(err.message || 'Bulk import failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (checkingAdmin) {
    return (
      <div className="page" style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--text-muted)', fontWeight: '700' }}>Verifying administrator privileges...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="page" style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: '440px', width: '100%', background: 'var(--surface)', border: '1.5px solid var(--border)', borderRadius: '20px', padding: '32px', textAlign: 'center', boxShadow: 'var(--shadow-sm)' }}>
          <ShieldAlert size={36} color="#ef4444" style={{ margin: '0 auto 12px' }} />
          <h2 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: '900', color: 'var(--text-main)' }}>Admin Access Restricted</h2>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
            This console is restricted to authorized EduDiscovery administrators. Please sign in with an account listed in <code>ADMIN_EMAILS</code>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', position: 'relative', overflow: 'hidden' }}>
      <InteractiveFluidParticles count={25} color="rgba(16,185,129,0.14)" style={{ pointerEvents: 'none', zIndex: 0 }} />
      
      {showConfetti && <ConfettiExplosion count={80} />}

      <div className="page" style={{ paddingTop: '32px', paddingBottom: '60px', position: 'relative', zIndex: 2 }}>
        
        {/* Header Block */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 22 }}
          style={{ textAlign: 'center', marginBottom: '40px' }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '14px' }}>
            <HolographicBadge>
              <Cpu size={12} style={{ color: 'var(--primary)', marginRight: '4px' }} />
              <span style={{ color: 'var(--primary)' }}>SYSTEM UTILITY</span>
            </HolographicBadge>
          </div>
          
          <h1 className="wave-underline" style={{ fontSize: '32px', fontWeight: '900', color: 'var(--text-main)', display: 'inline-block', margin: '0 auto 12px' }}>
            Admin College &amp; API Console
          </h1>
          <p style={{ color: 'var(--text-muted)', maxWidth: '580px', margin: '0 auto', fontSize: '14px', lineHeight: 1.6 }}>
            Manage your live Cloud Firestore catalog, update verified fees &amp; citations via <strong>/api/colleges</strong>, or bulk-sync the statutory dataset.
          </p>
        </motion.div>

        {/* Dashboard Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '32px', maxWidth: '800px', margin: '0 auto' }}>
          
          {/* Seeding Control Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 180, damping: 20, delay: 0.15 }}
          >
            <SpotlightCard
              className="neon-border"
              style={{
                background: 'var(--surface)',
                borderRadius: '24px',
                padding: '32px',
                boxShadow: 'var(--shadow-md)',
                textAlign: 'center',
                position: 'relative',
              }}
            >
              {/* Pulsating system status indicator */}
              <div style={{
                position: 'absolute', top: '20px', right: '20px',
                display: 'flex', alignItems: 'center', gap: '6px'
              }}>
                <span className={`w-2.5 h-2.5 rounded-full ${loading ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500 animate-ping'}`} />
                <span style={{ fontSize: '10px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {loading ? 'Executing' : 'Online'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
                <motion.div
                  animate={loading ? { rotate: 360 } : { y: [0, -6, 0] }}
                  transition={loading ? { repeat: Infinity, duration: 4, ease: 'linear' } : { repeat: Infinity, duration: 3, ease: 'easeInOut' }}
                  style={{
                    width: '72px', height: '72px', borderRadius: '50%',
                    background: 'var(--primary-light)', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', color: 'var(--primary)',
                    border: '2px solid var(--primary-glow)',
                    boxShadow: '0 0 20px rgba(16,185,129,0.15)'
                  }}
                >
                  <Database size={32} />
                </motion.div>
              </div>

              <h2 style={{ fontSize: '18px', fontWeight: '800', marginBottom: '10px', color: 'var(--text-main)' }}>
                Bulk JSON College Import
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px', lineHeight: 1.5, maxWidth: '480px', margin: '0 auto 14px' }}>
                Paste or upload a validated JSON array (up to 500 colleges) to batch-import into Firestore via <code>/api/seed</code>.
              </p>

              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  file.text().then((txt) => setBulkJson(txt)).catch(() => {});
                }}
                style={{ fontSize: '12px', marginBottom: '10px', width: '100%', color: 'var(--text-muted)' }}
              />

              <textarea
                value={bulkJson}
                onChange={(e) => setBulkJson(e.target.value)}
                placeholder='[{"id":"new-college-id","name":"College Name","city":"Vijayawada","category":"Autonomous","convenerFee":70000,"mgmtFee":210000}]'
                rows={4}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--text-main)',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  marginBottom: '14px',
                  resize: 'vertical',
                }}
              />

              {!currentUser && (
                <div style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  padding: '12px 16px',
                  borderRadius: '12px',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  color: '#EF4444',
                  fontSize: '13px',
                  fontWeight: '600',
                  textAlign: 'left'
                }}>
                  <ShieldAlert size={20} style={{ flexShrink: 0 }} />
                  <span>Administrative authentication required. Please sign in with an authorized Google account holding admin privileges to run vector seeding.</span>
                </div>
              )}

              <MagneticButton
                onClick={seedDatabase}
                disabled={loading || !currentUser}
                className="btn btn-primary shine-on-hover animate-glow-breathe"
                style={{
                  padding: '16px 40px',
                  fontSize: '15px',
                  fontWeight: '800',
                  borderRadius: '999px',
                  margin: '0 auto',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: (loading || !currentUser) ? 'not-allowed' : 'pointer',
                  opacity: (!currentUser && !loading) ? 0.6 : 1
                }}
              >
                {loading ? (
                  <>
                    <span className="animate-spin" style={{ width: '16px', height: '16px', border: '2.5px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block' }} />
                    Seeding Firestore...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    Sync Statutory Catalog to Firestore
                  </>
                )}
              </MagneticButton>
            </SpotlightCard>
          </motion.div>

          {/* Console Log Panel */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 180, damping: 22, delay: 0.3 }}
            style={{
              background: '#0F172A',
              borderRadius: '24px',
              border: '2px solid #1E293B',
              padding: '24px',
              fontFamily: 'monospace',
              fontSize: '13px',
              color: '#34D399',
              boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
              minHeight: '260px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1E293B', paddingBottom: '14px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#94A3B8' }}>
                <Terminal size={16} />
                <span style={{ fontWeight: '700', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Pipeline Execution Console</span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#EF4444' }} />
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#F59E0B' }} />
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10B981' }} />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, overflowY: 'auto' }} className="no-scrollbar">
              {logs.length === 0 && (
                <span style={{ color: '#64748B', fontStyle: 'italic' }}>System ready. Awaiting trigger signal...</span>
              )}
              
              <AnimatePresence>
                {logs.map((log, idx) => {
                  const isError = log.includes('❌');
                  const isSuccess = log.includes('🎉');
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, type: 'spring', stiffness: 200 }}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '8px',
                        color: isError ? '#F87171' : isSuccess ? '#34D399' : '#E2E8F0',
                        lineHeight: 1.4,
                      }}
                    >
                      {isSuccess ? (
                        <CheckCircle2 size={14} style={{ color: '#34D399', marginTop: '3px', flexShrink: 0 }} />
                      ) : (
                        <span style={{ color: '#64748B', flexShrink: 0 }}>&gt;</span>
                      )}
                      <span>{log}</span>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </motion.div>

        </div>

        {/* ── Live College Manager (200+ Catalog CRUD) ── */}
        <div
          style={{
            marginTop: '36px',
            background: 'var(--surface)',
            border: '1.5px solid var(--border)',
            borderRadius: '24px',
            padding: '24px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '19px', fontWeight: '900', color: 'var(--text-main)' }}>
                Admin College Manager ({liveUniversities.length} Live)
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                Add, update, or remove colleges directly in Firestore via /api/colleges without redeploying.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditingCollege({
                  id: '',
                  name: '',
                  shortName: '',
                  code: '',
                  city: '',
                  category: COLLEGE_CATEGORIES[0],
                  convenerFee: 0,
                  mgmtFee: 0,
                  mgmtFeeBasis: 'Published Official',
                  sourceUrl: '',
                  isNew: true,
                })
              }
              className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 16px', fontSize: '13px', borderRadius: '12px' }}
            >
              <Plus size={15} /> Add College
            </button>
          </div>

          <div style={{ position: 'relative', marginBottom: '16px' }}>
            <Search size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search colleges by name, code, or city..."
              style={{
                width: '100%',
                padding: '10px 14px 10px 40px',
                borderRadius: '12px',
                border: '1.5px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--text-main)',
                fontSize: '13.5px',
              }}
            />
          </div>

          {editingCollege && (
            <ModalSheet
              onClose={() => setEditingCollege(null)}
              maxWidth={560}
              title={editingCollege.isNew ? 'Add New College' : `Edit ${editingCollege.shortName || editingCollege.name}`}
              subtitle="Changes save directly to Firestore via /api/colleges"
            >
              <form onSubmit={handleSaveCollege} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>Slug ID</label>
                    <input
                      required
                      disabled={!editingCollege.isNew}
                      placeholder="e.g. rvrit-guntur"
                      value={editingCollege.id}
                      onChange={(e) => setEditingCollege({ ...editingCollege, id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px', opacity: editingCollege.isNew ? 1 : 0.7 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>EAPCET Code</label>
                    <input
                      placeholder="e.g. RVRJ"
                      value={editingCollege.code}
                      onChange={(e) => setEditingCollege({ ...editingCollege, code: e.target.value.toUpperCase() })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px' }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>College Name</label>
                  <input
                    required
                    placeholder="Full official college name"
                    value={editingCollege.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setEditingCollege((prev) =>
                        prev
                          ? {
                              ...prev,
                              name: nextName,
                              id: prev.isNew && (!prev.id || prev.id === prev.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
                                ? nextName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
                                : prev.id,
                            }
                          : null
                      );
                    }}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>City</label>
                    <input
                      required
                      placeholder="e.g. Guntur"
                      value={editingCollege.city}
                      onChange={(e) => setEditingCollege({ ...editingCollege, city: e.target.value })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>Category</label>
                    <select
                      value={editingCollege.category}
                      onChange={(e) => setEditingCollege({ ...editingCollege, category: e.target.value })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px' }}
                    >
                      {COLLEGE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>Convenor Fee (₹/yr)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingCollege.convenerFee}
                      onChange={(e) => setEditingCollege({ ...editingCollege, convenerFee: Number(e.target.value) })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>Management Fee (₹/yr)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingCollege.mgmtFee}
                      onChange={(e) => setEditingCollege({ ...editingCollege, mgmtFee: Number(e.target.value) })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>Mgmt Fee Basis</label>
                    <select
                      value={editingCollege.mgmtFeeBasis}
                      onChange={(e) => setEditingCollege({ ...editingCollege, mgmtFeeBasis: e.target.value as MgmtFeeBasis })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px' }}
                    >
                      <option value="Published Official">Published Official</option>
                      <option value="APHERMC 3x Ceiling">APHERMC 3x Ceiling</option>
                      <option value="Direct / Entrance Tier">Direct / Entrance Tier</option>
                      <option value="No Mgmt Quota">No Mgmt Quota</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>Official Source URL</label>
                    <input
                      placeholder="https://..."
                      value={editingCollege.sourceUrl}
                      onChange={(e) => setEditingCollege({ ...editingCollege, sourceUrl: e.target.value })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-main)', fontSize: '13px' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                  <button type="button" onClick={() => setEditingCollege(null)} className="btn btn-ghost" style={{ padding: '10px 16px', fontSize: '13px', borderRadius: '10px' }}>
                    Cancel
                  </button>
                  <button type="submit" disabled={savingCollege} className="btn btn-primary" style={{ padding: '10px 20px', fontSize: '13px', borderRadius: '10px' }}>
                    {savingCollege ? 'Saving...' : editingCollege.isNew ? 'Create College' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </ModalSheet>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '520px', overflowY: 'auto' }}>
            {filteredColleges.slice(0, 100).map((col) => (
              <div
                key={col.id}
                className="transition-colors hover:border-primary/50 hover:bg-surface-hover"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 16px',
                  borderRadius: '14px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {col.name} {col.code ? `(${col.code})` : ''}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    {col.city} · {col.category} · Conv: ₹{(col.convenerFee ?? 0).toLocaleString('en-IN')} · Mgmt: ₹{(col.mgmtFee ?? 0).toLocaleString('en-IN')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                  <button
                    type="button"
                    className="transition-all hover:border-primary hover:text-primary active:scale-95"
                    onClick={() =>
                      setEditingCollege({
                        id: col.id,
                        name: col.name,
                        shortName: col.shortName || col.name,
                        code: col.code || '',
                        city: col.city,
                        category: col.category,
                        convenerFee: col.convenerFee ?? 0,
                        mgmtFee: col.mgmtFee ?? 0,
                        mgmtFeeBasis: col.feeAttribution?.mgmtFeeBasis || 'Published Official',
                        sourceUrl: col.feeAttribution?.sourceUrl || '',
                        isNew: false,
                      })
                    }
                    style={{ padding: '7px 12px', borderRadius: '9px', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-main)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '700' }}
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                  {confirmDeleteId === col.id ? (
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        className="transition-transform active:scale-95"
                        onClick={() => handleDeleteCollege(col.id, col.name)}
                        style={{ padding: '7px 11px', borderRadius: '9px', border: 'none', background: '#ef4444', color: '#fff', cursor: 'pointer', fontSize: '12px', fontWeight: '800' }}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="transition-transform active:scale-95"
                        onClick={() => setConfirmDeleteId(null)}
                        style={{ padding: '7px 9px', borderRadius: '9px', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="transition-all hover:bg-red-500/20 active:scale-95"
                      onClick={() => setConfirmDeleteId(col.id)}
                      style={{ padding: '7px 11px', borderRadius: '9px', border: '1px solid rgba(239, 68, 68, 0.35)', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: '700' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
