import React, { useState } from 'react';
import { User, BookOpen, Briefcase, Plus, X } from 'lucide-react';
import { useAuth, type AppUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { AP_CITIES } from '@/constants/counseling';
import ModalSheet from '@/components/ui/ModalSheet';

const AVAILABLE_TAGS = [
  'Early Action', 'Stem Scholar', 'Sports Quota', 'First Gen',
  'Merit Student', 'Research Focused', 'Entrepreneurial', 'AP EAPCET 2026',
];

interface ProfileEditModalProps {
  currentUser: AppUser | null;
  updateUserDoc?: (data: Record<string, unknown>) => Promise<void>;
  onClose: () => void;
}

export default function ProfileEditModal({ currentUser, updateUserDoc: propUpdateUserDoc, onClose }: ProfileEditModalProps) {
  const { updateUserDoc: ctxUpdateUserDoc } = useAuth();
  const updateUserDoc = propUpdateUserDoc || ctxUpdateUserDoc;
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: currentUser?.name || '',
    bio: currentUser?.bio || '',
    city: currentUser?.city || '',
    phone: (currentUser?.phone as string) || '',
    hallTicketNumber: (currentUser?.hallTicketNumber as string) || '',
    targetBranch: (currentUser?.targetBranch as string) || 'Computer Science (CSE)',
    educationBoard: (currentUser?.educationBoard as string) || 'BIEAP (Andhra Pradesh State Board)',
    interGroup: (currentUser?.interGroup as string) || 'MPC (Mathematics, Physics, Chemistry)',
  });
  const [selectedTags, setSelectedTags] = useState<string[]>(currentUser?.tags || []);
  const [customTagInput, setCustomTagInput] = useState('');

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const trimmed = customTagInput.trim();
    if (trimmed && !selectedTags.includes(trimmed)) {
      setSelectedTags((prev) => [...prev, trimmed]);
      setCustomTagInput('');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateUserDoc({
        name: form.name,
        bio: form.bio,
        city: form.city,
        phone: form.phone,
        hallTicketNumber: form.hallTicketNumber,
        targetBranch: form.targetBranch,
        educationBoard: form.educationBoard,
        interGroup: form.interGroup,
        tags: selectedTags,
      });
      showToast('Profile and academic records synced to cloud', 'success');
      onClose();
    } catch {
      showToast('Failed to sync profile', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalSheet
      onClose={onClose}
      title="Edit Profile & Scholar Details"
      subtitle="Personalize your candidate identity, academic records, and professional interest tags."
      contentStyle={{ maxHeight: '90vh', overflowY: 'auto' }}
    >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Section 1: Candidate Identity */}
          <div>
            <label style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <User size={15} className="text-primary" /> Candidate Identity
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Display Name</span>
                <div className="input-wrap">
                  <input
                    type="text"
                    placeholder="e.g. Bharath Raavi"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Student Bio</span>
                <div className="input-wrap">
                  <input
                    type="text"
                    placeholder="e.g. Aspiring AI & Data Engineer • AP Student"
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Home City / District</span>
                  <select
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: '10px',
                      background: 'var(--bg)', border: '1.5px solid var(--border)',
                      fontSize: '13px', fontWeight: '700', color: 'var(--text-main)', outline: 'none',
                    }}
                  >
                    <option value="">Select City / Town</option>
                    {AP_CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Contact Phone (Optional)</span>
                  <div className="input-wrap">
                    <input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^0-9]/g, '') })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: AP EAPCET & Academic Background */}
          <div>
            <label style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BookOpen size={15} className="text-primary" /> Academic &amp; Hall Ticket Records
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>AP EAPCET Hall Ticket Number</span>
                <div className="input-wrap">
                  <input
                    type="text"
                    placeholder="e.g. 2650123456"
                    value={form.hallTicketNumber}
                    onChange={(e) => setForm({ ...form, hallTicketNumber: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Intermediate Board</span>
                  <select
                    value={form.educationBoard}
                    onChange={(e) => setForm({ ...form, educationBoard: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: '10px',
                      background: 'var(--bg)', border: '1.5px solid var(--border)',
                      fontSize: '13px', fontWeight: '700', color: 'var(--text-main)', outline: 'none',
                    }}
                  >
                    <option value="BIEAP (Andhra Pradesh State Board)">BIEAP (AP State Board)</option>
                    <option value="TSBIE (Telangana Board)">TSBIE (Telangana Board)</option>
                    <option value="CBSE (Central Board)">CBSE (Central Board)</option>
                    <option value="ICSE / ISC">ICSE / ISC</option>
                  </select>
                </div>

                <div>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Stream / Group</span>
                  <select
                    value={form.interGroup}
                    onChange={(e) => setForm({ ...form, interGroup: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: '10px',
                      background: 'var(--bg)', border: '1.5px solid var(--border)',
                      fontSize: '13px', fontWeight: '700', color: 'var(--text-main)', outline: 'none',
                    }}
                  >
                    <option value="MPC (Mathematics, Physics, Chemistry)">MPC Group (Engineering)</option>
                    <option value="BiPC (Biology, Physics, Chemistry)">BiPC Group (Agri / Pharmacy)</option>
                    <option value="MBiPC (Both)">MBiPC (Dual Stream)</option>
                  </select>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Primary Target Engineering Branch</span>
                <select
                  value={form.targetBranch}
                  onChange={(e) => setForm({ ...form, targetBranch: e.target.value })}
                  style={{
                    width: '100%', padding: '10px 12px', borderRadius: '10px',
                    background: 'var(--bg)', border: '1.5px solid var(--border)',
                    fontSize: '13px', fontWeight: '700', color: 'var(--text-main)', outline: 'none',
                  }}
                >
                  <option value="Computer Science (CSE)">Computer Science &amp; Engineering (CSE)</option>
                  <option value="AI & Machine Learning (CSM)">Artificial Intelligence &amp; ML (CSM)</option>
                  <option value="Data Science (CSD)">Data Science &amp; Big Data (CSD)</option>
                  <option value="Information Tech (INF)">Information Technology (IT / INF)</option>
                  <option value="Electronics & Comm (ECE)">Electronics &amp; Communication (ECE)</option>
                  <option value="Electrical & Electronics (EEE)">Electrical &amp; Electronics (EEE)</option>
                  <option value="Mechanical Engg (MEC)">Mechanical Engineering (MEC)</option>
                  <option value="Civil Engg (CIV)">Civil Engineering (CIV)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Professional & Scholar Tags */}
          <div>
            <label style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Briefcase size={15} className="text-primary" /> Scholar &amp; Professional Tags
            </label>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '0 0 10px 0' }}>
              Select badges or add custom keywords that reflect your candidate profile.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
              {AVAILABLE_TAGS.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '999px',
                      fontSize: '12px',
                      fontWeight: '700',
                      border: `1.5px solid ${isSelected ? 'var(--primary)' : 'var(--border)'}`,
                      background: isSelected ? 'var(--primary)' : 'var(--bg)',
                      color: isSelected ? '#fff' : 'var(--text-main)',
                      transition: 'all 0.15s',
                      cursor: 'pointer',
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
              {selectedTags.filter((t) => !AVAILABLE_TAGS.includes(t)).map((tag) => (
                <span
                  key={tag}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    fontSize: '12px',
                    fontWeight: '700',
                    border: '1.5px solid var(--primary)',
                    background: 'var(--primary-light)',
                    color: 'var(--primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => toggleTag(tag)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--primary)', display: 'flex' }}
                  >
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <div className="input-wrap" style={{ flex: 1 }}>
                <input
                  type="text"
                  placeholder="Add custom tag (e.g. Robotics Club, Coding Enthusiast)"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={handleAddCustomTag}
                  style={{ fontSize: '12px' }}
                />
              </div>
              <button
                type="button"
                onClick={handleAddCustomTag}
                style={{
                  padding: '8px 14px', borderRadius: '10px',
                  background: 'var(--bg)', border: '1.5px solid var(--border)',
                  color: 'var(--text-main)', fontSize: '12px', fontWeight: '800',
                  display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer',
                }}
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary btn-full" style={{ padding: '14px', marginTop: '6px', fontSize: '14px', fontWeight: '800' }}>
            {loading ? 'Syncing to Cloud...' : 'Save & Sync Profile'}
          </button>
        </form>
    </ModalSheet>
  );
}
