import React, { useState } from 'react';
import {
  Search,
  MapPin,
  CheckCircle2,
  Share2,
  X,
  Award,
  BarChart3,
  Plus,
  Trophy,
  DollarSign,
  ArrowRight,
  ChevronDown,
  ExternalLink,
  ShieldCheck,
  Building2,
  Briefcase
} from 'lucide-react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { useUniversities } from '@/contexts/UniversityContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  BarChart,
  Bar
} from 'recharts';
import { University, Facility } from '@/types';
import { computeROI, computeValueScore } from '@/utils/intelligenceEngine';
import { formatINR, formatLPA, copyToClipboard } from '@/utils/formatters';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import { trackActivityField } from '@/services/activityTracker';
import { updatePageMetadata } from '@/services/metadataService';
import { motion } from 'framer-motion';
import { getAdmissionApplicability } from '@/data/admissionApplicability';
import { getCollegeCategory } from '@/utils/collegeCategory';

function ScoreBar({
  label,
  value,
  color,
  icon
}: {
  label: string;
  value: number;
  color: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center text-xs">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
          {icon} {label}
        </div>
        <div className="text-xs font-extrabold" style={{ color }}>{value.toFixed(1)}/10</div>
      </div>
      <div className="h-1.5 bg-chip-bg rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${Math.min(100, value * 10)}%`, background: color }} />
      </div>
    </div>
  );
}

export default function ComparePage() {
  const { currentUser } = useAuth();

  React.useEffect(() => {
    updatePageMetadata({
      title: 'Compare Engineering Colleges Side-by-Side | EduDiscovery AP',
      description: 'Compare AP engineering colleges side-by-side: placements, highest packages, tuition fees, faculty ratings, infrastructure, and EAPCET admission criteria.',
      keywords: 'compare engineering colleges, AP EAPCET college comparison, college placement comparison, fee comparison',
      url: typeof window !== 'undefined' ? window.location.href : 'https://edu-discovery.vercel.app/compare',
      type: 'website'
    });
  }, []);

  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const lastCollegesParamRef = React.useRef<string | null>(null);
  const isInitialMount = React.useRef(true);
  const { universities, loading: loadingColleges } = useUniversities();
  const [selectedColleges, setSelectedColleges] = useState<(University | null)[]>([null, null]);
  const [chartType, setChartType] = useState<'overall' | 'placements' | 'fees'>('overall');
  const [mobileTab, setMobileTab] = useState<'all' | number>('all');
  const { showToast } = useToast() as { showToast: (msg: string, type: string) => void };
  const lastTrackedCompareRef = React.useRef<string>('');

  React.useEffect(() => {
    const active = selectedColleges.filter((u): u is University => !!u);
    if (!currentUser?.id || active.length < 2) return;
    const key = active.map((u) => u.id).sort().join(',');
    if (key === lastTrackedCompareRef.current) return;
    lastTrackedCompareRef.current = key;
    void trackActivityField(currentUser.id, 'comparisons', {
      collegeIds: active.map((u) => u.id),
      collegeNames: active.map((u) => u.shortName || u.name),
    }, 15);
  }, [selectedColleges, currentUser?.id]);

  // Parse 'colleges' query parameter from URL (e.g. ?colleges=vit-ap,srm-ap)
  React.useEffect(() => {
    const collegesParam = searchParams.get('colleges');
    if (collegesParam && collegesParam !== lastCollegesParamRef.current && universities.length > 0) {
      lastCollegesParamRef.current = collegesParam;
      const ids = collegesParam.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
      const matched = ids
        .map(id => universities.find(u => u.id.toLowerCase() === id || u.shortName?.toLowerCase() === id))
        .filter((u): u is University => !!u);
      if (matched.length > 0) {
        const slots: (University | null)[] = [...matched];
        while (slots.length < 2) {
          slots.push(null);
        }
        setSelectedColleges(slots.slice(0, 4));
      }
    }
  }, [searchParams, universities]);

  // Synchronize URL query params whenever selected comparison slots change
  React.useEffect(() => {
    if (isInitialMount.current) {
      if (universities.length > 0) {
        isInitialMount.current = false;
      }
      return;
    }
    const ids = selectedColleges.filter((c): c is University => c !== null).map(c => c.id).join(',');
    if (ids && ids !== searchParams.get('colleges')) {
      setSearchParams({ colleges: ids }, { replace: true });
    }
  }, [selectedColleges, setSearchParams, searchParams, universities.length]);

  const validColleges = selectedColleges.filter((c): c is University => c !== null);

  const handleShare = async () => {
    if (validColleges.length === 0) return;

    let report = `EDUDISCOVERY AP - COLLEGE COMPARISON REPORT\n`;
    report += `==============================================\n\n`;

    validColleges.forEach((c: University, idx: number) => {
      const minFee = c.branchFees ? Math.min(...(Object.values(c.branchFees) as number[])) : 100000;
      const app = getAdmissionApplicability(c.id);
      report += `${idx + 1}. ${c.name} (${c.shortName || c.id})\n`;
      report += `   - City: ${c.city}\n`;
      report += `   - Admission Channel: ${app?.channelDisplayName || 'APSCHE Convenor Quota'}\n`;
      report += `   - NAAC: ${c.naac} | NIRF: ${c.nirf || 'N/A'}\n`;
      report += `   - ROI Score: ${computeROI(c)}/10 | Value Score: ${computeValueScore(c)}/10\n`;
      report += `   - Avg Package: ${formatLPA(c.avgPackage || 0)}\n`;
      report += `   - Minimum Tuition Fee: ${formatINR(minFee)}/yr\n\n`;
    });

    const copied = await copyToClipboard(report);
    if (copied) {
      showToast('Comparison summary copied to clipboard', 'success');
    } else {
      showToast('Could not copy report to clipboard', 'error');
    }
  };

  const generatePlacementData = () => {
    return validColleges.map(c => ({
      name: c.shortName || c.name.slice(0, 10),
      "Avg Package (LPA)": c.avgPackage ? c.avgPackage / 100000 : 0,
      "Placement Rate (%)": c.placementRate || 0,
    }));
  };

  const generateFeeData = () => {
    const branchesSet = new Set<string>();
    validColleges.forEach(c => {
      if (c.branchFees) {
        Object.keys(c.branchFees).forEach(b => branchesSet.add(b));
      }
    });
    const branches = Array.from(branchesSet);

    return branches.map(branch => {
      const dataPoint: Record<string, string | number> = { branch };
      validColleges.forEach(c => {
        const feeVal = c.branchFees?.[branch];
        dataPoint[c.shortName || c.name.slice(0, 10)] = feeVal ? feeVal / 1000 : 0;
      });
      return dataPoint;
    });
  };

  const handleSelect = (index: number, universityId: string) => {
    const uni = universities.find(c => c.id === universityId) || null;
    const newSelected = [...selectedColleges];
    newSelected[index] = uni;
    setSelectedColleges(newSelected);
  };

  const addCollegeSlot = () => {
    if (selectedColleges.length < 4) {
      setSelectedColleges([...selectedColleges, null]);
    }
  };

  const removeCollegeSlot = (index: number) => {
    if (selectedColleges.length > 2) {
      const newSelected = [...selectedColleges];
      newSelected.splice(index, 1);
      setSelectedColleges(newSelected);
    } else {
      handleSelect(index, '');
    }
  };

  const getLowestFeeForBranch = (branch: string) => {
    const fees = validColleges
      .filter(c => c.branchFees && c.branchFees[branch] !== undefined)
      .map(c => c.branchFees![branch] as number);

    if (fees.length < 2) return null;
    return Math.min(...fees);
  };

  const generateRadarData = () => {
    if (validColleges.length === 0) return [];

    const categories = ['Placements', 'ROI', 'Infrastructure', 'Academics', 'Reputation'];

    return categories.map((cat) => {
      const dataPoint: Record<string, string | number> = { subject: cat };
      validColleges.forEach((c) => {
        let val = 0;
        if (cat === 'Placements') {
          val = (c.placementRate || 60) / 10;
        } else if (cat === 'ROI') {
          val = computeROI(c);
        } else if (cat === 'Infrastructure') {
          const acres = c.acres || 20;
          val = 5 + (Math.min(acres, 100) / 100) * 5;
        } else if (cat === 'Academics') {
          const naacValues: Record<string, number> = { 'A++': 10, 'A+': 9, 'A': 8, 'B++': 7, 'B+': 6, 'B': 5 };
          const naacScore = naacValues[c.naac] || 5;
          const strScore = (c.ratio ? 1 : 0);
          val = Math.min(10, naacScore + strScore);
        } else if (cat === 'Reputation') {
          const naacValues: Record<string, number> = { 'A++': 9, 'A+': 8, 'A': 7, 'B++': 6, 'B+': 5, 'B': 4 };
          const nirf = c.nirf || '';
          const hasTopNirf = nirf.includes('#') && parseInt(nirf.replace(/[^0-9]/g, '')) < 100;
          val = naacValues[c.naac] || 5;
          if (hasTopNirf) val = 10;
        }

        dataPoint[c.shortName || c.name.slice(0, 10)] = Math.min(10, Math.max(1, Number(val.toFixed(1))));
      });
      return dataPoint;
    });
  };

  const radarData = generateRadarData();
  const chartColors = ["#10b981", "#0ea5e9", "#f59e0b", "#ec4899"];

  return (
    <div className="page" style={{ paddingBottom: '80px' }}>
      {/* Header */}
      <div className="pt-2 pb-6 mb-8 border-b border-border">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="wave-underline" style={{ fontSize: 'clamp(24px, 4vw, 32px)', fontWeight: '900', margin: 0, color: 'var(--primary)', display: 'inline-block' }}>
              Compare AP Colleges
            </h1>
            <p style={{ color: 'var(--text-muted)', marginTop: '8px', fontSize: '14.5px', lineHeight: 1.6 }}>
              Side-by-side verified admission pathways, statutory fees, cutoffs, and audited placement analytics for up to 4 institutions.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {validColleges.length > 0 && (
              <button
                onClick={handleShare}
                className="btn btn-ghost text-xs font-bold px-4 py-2.5 rounded-full border border-primary/40 text-primary hover:bg-primary/10 flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Share2 size={14} /> Copy Comparison
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Guest Exploration Banner */}
      {!currentUser && (
        <div className="mb-6 p-4 rounded-2xl border border-primary/20 bg-primary/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Award size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Guest College Comparison</p>
              <p className="text-xs text-muted-foreground">Compare institutions freely without signing in. To save these institutions to your personal wishlist or calculate EAPCET probability, log in anytime.</p>
            </div>
          </div>
          <Link
            to="/"
            className="shrink-0 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:opacity-95 transition-opacity inline-flex items-center gap-1.5"
          >
            Sign In Free <ArrowRight size={13} />
          </Link>
        </div>
      )}

      {/* Mobile Slot Switcher */}
      <div className="flex md:hidden items-center justify-between bg-surface border border-border p-1.5 rounded-xl mb-4 gap-1">
        <button
          onClick={() => setMobileTab('all')}
          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all ${
            mobileTab === 'all'
              ? 'bg-primary text-white shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Side-by-Side
        </button>
        {selectedColleges.map((selected, idx) => (
          <button
            key={idx}
            onClick={() => setMobileTab(idx)}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold truncate transition-all ${
              mobileTab === idx
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {selected?.shortName || `College ${idx + 1}`}
          </button>
        ))}
      </div>

      {/* Responsive Comparison Grid */}
      <div
        className={`grid grid-cols-1 ${
          selectedColleges.length === 2
            ? 'md:grid-cols-2'
            : selectedColleges.length === 3
            ? 'md:grid-cols-2 lg:grid-cols-3'
            : 'md:grid-cols-2 lg:grid-cols-4'
        } items-stretch gap-5 md:gap-6 mb-8`}
      >
        {selectedColleges.map((selected, idx) => {
          const isHiddenOnMobile = mobileTab !== 'all' && mobileTab !== idx;
          const applicability = selected ? getAdmissionApplicability(selected.id) : null;

          return (
            <div key={idx} className={`flex flex-col h-full ${isHiddenOnMobile ? 'hidden md:flex' : 'flex'}`}>
              {/* Slot Header with Selector */}
              <div className="flex justify-between items-center mb-2.5">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  Institution {idx + 1}
                </span>
                <div className="flex items-center gap-2">
                  {selected && (
                    <button
                      onClick={() => removeCollegeSlot(idx)}
                      className="text-xs font-bold text-destructive hover:underline transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <X size={13} /> {selectedColleges.length > 2 ? 'Remove' : 'Clear'}
                    </button>
                  )}
                </div>
              </div>

              {/* Dropdown Selector */}
              <div className="relative mb-5">
                <div
                  className="relative w-full rounded-2xl border border-border bg-surface shadow-xs transition-all duration-200 hover:border-primary/50 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: '6px 14px',
                    boxSizing: 'border-box'
                  }}
                >
                  <Search size={16} className="text-primary shrink-0 mr-2.5 pointer-events-none" />
                  <select
                    value={selected?.id || ''}
                    onChange={(e) => handleSelect(idx, e.target.value)}
                    className="w-full bg-transparent text-[14px] py-2.5 font-bold text-foreground outline-none cursor-pointer pr-7 truncate"
                    style={{
                      border: 'none',
                      outline: 'none',
                      boxShadow: 'none',
                      WebkitAppearance: 'none',
                      MozAppearance: 'none',
                      appearance: 'none',
                      backgroundColor: 'transparent'
                    }}
                  >
                    <option value="" className="text-muted-foreground">
                      {loadingColleges ? 'Loading colleges...' : 'Choose a college...'}
                    </option>
                    {!loadingColleges && universities.map(c => (
                      <option
                        key={c.id}
                        value={c.id}
                        disabled={selectedColleges.some((sc, sIdx) => sIdx !== idx && sc?.id === c.id)}
                        style={{ background: 'var(--surface)', color: 'var(--text-main)' }}
                      >
                        {c.name} {c.code ? `(${c.code})` : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} className="text-muted-foreground shrink-0 pointer-events-none absolute right-3.5" />
                </div>
              </div>

              {/* College Card Details or Compact Empty Slot */}
              {selected ? (
                <Card className="glow-up rounded-2xl overflow-hidden flex flex-col flex-1 border border-border bg-surface shadow-sm">
                  <div className="h-44 overflow-hidden relative group shrink-0">
                    <img
                      src={selected.image}
                      alt={selected.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2">
                      <span className="text-white text-xs font-bold px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-sm border border-white/20 shrink-0">
                        {selected.code || selected.shortName}
                      </span>
                      <span className="text-white text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-950/75 backdrop-blur-sm border border-emerald-500/30 truncate">
                        {getCollegeCategory(selected)}
                      </span>
                    </div>
                  </div>

                  <CardHeader className="p-5 pb-3 min-h-[84px] flex flex-col justify-between">
                    <CardTitle className="text-lg font-black text-foreground leading-snug line-clamp-2">
                      {selected.shortName || selected.name}
                    </CardTitle>
                    <div className="flex items-center gap-1.5 text-muted-foreground text-xs mt-1.5 font-medium truncate">
                      <MapPin size={13} className="text-primary shrink-0" />
                      <span className="truncate">{selected.city}, {selected.district || selected.region || 'AP'}</span>
                    </div>
                  </CardHeader>

                  <CardContent className="p-5 pt-2 flex flex-col gap-4 flex-1">
                    {/* Accreditation & Fit */}
                    <div className="space-y-3.5">
                      <div className="flex gap-2 items-center">
                        <Badge variant="outline" className="font-bold border-primary/40 text-primary flex items-center gap-1 px-2.5 py-0.5">
                          <Award size={12} /> NAAC {selected.naac || 'A'}
                        </Badge>
                        {selected.nirf && (
                          <Badge variant="outline" className="font-bold border-border text-muted-foreground px-2.5 py-0.5">
                            NIRF #{selected.nirf}
                          </Badge>
                        )}
                      </div>

                      <div className="space-y-2.5 pt-1">
                        <ScoreBar
                          label="ROI Score"
                          value={computeROI(selected)}
                          color="#10b981"
                          icon={<DollarSign size={13} />}
                        />
                        <ScoreBar
                          label="Value Score"
                          value={computeValueScore(selected)}
                          color="#059669"
                          icon={<Trophy size={12} />}
                        />
                      </div>
                    </div>

                    {/* Verified Admission Pathway Panel */}
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 min-h-[120px] flex flex-col justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck size={14} /> Admission Pathway
                      </div>
                      <div className="text-xs font-bold text-foreground">
                        {applicability?.channelDisplayName || 'APSCHE Convenor Quota'}
                      </div>
                      <div className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {applicability?.evidence?.description || applicability?.verifiedAdmissionRoute || 'Admissions governed by statutory state counseling quotas.'}
                      </div>
                      {applicability?.officialAdmissionsUrl && (
                        <div className="pt-1">
                          <a
                            href={applicability.officialAdmissionsUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                          >
                            Official Portal <ExternalLink size={12} />
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Placements & Package */}
                    <div className="bg-chip-bg rounded-xl border border-border" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-extrabold uppercase tracking-wider mb-1">
                        <Briefcase size={13} className="text-primary" /> Placements & Packages
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-muted-foreground font-medium">Average Package:</span>
                        <span className="font-bold text-foreground">{formatLPA(selected.avgPackage || 0)}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-muted-foreground font-medium">Highest Package:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {selected.topRecruiters?.[0]?.package || (selected.avgPackage ? formatLPA(selected.avgPackage * 1.8) : '₹12.0 LPA')}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-muted-foreground font-medium">Placement Rate:</span>
                        <span className="font-bold text-foreground">{selected.placementRate || 75}%</span>
                      </div>
                    </div>

                    {/* Branch-wise Fees Section */}
                    <div className="bg-chip-bg rounded-xl border border-border p-4 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-extrabold uppercase tracking-wider">
                          <DollarSign size={13} className="text-primary" /> Statutory Tuition Fees (/yr)
                        </div>
                        {selected.feeAttribution?.mgmtFeeBasis && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                            {selected.feeAttribution.mgmtFeeBasis}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 h-[176px] overflow-y-auto pr-1">
                        {selected.branchFees ? (
                          Object.entries(selected.branchFees).map(([branch, fee]) => {
                            if (fee === undefined || fee === null) return null;
                            const lowest = getLowestFeeForBranch(branch);
                            const isLowest = lowest !== null && fee === lowest;
                            return (
                              <div key={branch} className="flex justify-between items-center text-xs py-0.5">
                                <span className="text-muted-foreground font-medium">{branch}</span>
                                <span className={`font-bold flex items-center gap-1.5 ${isLowest ? 'text-primary bg-primary/10 px-2 py-0.5 rounded-md' : 'text-foreground'}`}>
                                  ₹{Number(fee).toLocaleString()}
                                  {isLowest && (
                                    <span className="text-[9px] font-extrabold uppercase text-emerald-600 dark:text-emerald-400 tracking-wide">
                                      Best
                                    </span>
                                  )}
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-xs text-muted-foreground">
                          {(selected.convenerFee ?? 0) === 0 && (selected.mgmtFee ?? 0) === 0
                            ? 'Tuition: ₹0 (Free Education)'
                            : (selected.convenerFee ?? 0) > 0
                              ? `Standard convenor fee: ₹${selected.convenerFee!.toLocaleString('en-IN')}/yr`
                              : `Direct admission fee: ₹${(selected.mgmtFee ?? 0).toLocaleString('en-IN')}/yr`}
                        </div>
                        )}
                      </div>
                    </div>

                    {/* Campus & Facilities */}
                    <div className="space-y-2.5 min-h-[112px]">
                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-extrabold uppercase tracking-wider">
                        <Building2 size={13} className="text-primary" /> Campus Infrastructure
                      </div>
                      <div className="text-xs font-semibold text-foreground">
                        {selected.acres ? `${selected.acres} Acres Campus` : 'State-of-art Campus'}
                      </div>
                      <div className="flex flex-col gap-2 pt-1">
                        {(selected.facilities || []).slice(0, 3).map((f: Facility, i: number) => (
                          <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                            <CheckCircle2 size={13} className="text-primary shrink-0" />
                            <span className="truncate">{f.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Footer Action - Passes navigation state so back button returns here */}
                    <div className="border-t border-border pt-4 mt-auto">
                      <Link
                        to={`/university/${selected.id}`}
                        state={{ from: location.pathname + location.search }}
                        className="btn btn-primary btn-full flex items-center justify-center gap-2 py-3 font-bold text-xs rounded-xl shadow-xs hover:shadow-sm"
                      >
                        Full College Profile <ArrowRight size={14} />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-2xl border-2 border-dashed border-border/80 flex flex-col items-center justify-center text-center p-8 text-muted-foreground bg-surface hover:border-primary/50 transition-all duration-200"
                  style={{
                    minHeight: '340px',
                    gap: '16px',
                    boxSizing: 'border-box'
                  }}
                >
                  <div className="w-14 h-14 rounded-full bg-primary-light flex items-center justify-center text-primary border border-primary/25 shadow-xs">
                    <Search size={24} />
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-foreground tracking-tight">Select College {idx + 1}</p>
                    <p className="text-xs text-muted-foreground mt-2 max-w-[240px] leading-relaxed mx-auto">
                      Use the dropdown selector above to choose an institution for side-by-side analysis.
                    </p>
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
      </div>

      {/* Integrated Add Slot Control Bar */}
      {selectedColleges.length < 4 && (
        <div className="flex justify-center mt-1 mb-8">
          <button
            onClick={addCollegeSlot}
            className="group flex items-center gap-2 px-5 py-2.5 rounded-full border-1.5 border-dashed border-primary/60 hover:border-primary bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold transition-all duration-200 shadow-xs hover:shadow-sm hover:scale-[1.02] cursor-pointer"
          >
            <div className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center transition-transform group-hover:rotate-90">
              <Plus size={13} />
            </div>
            <span>Add College Slot ({selectedColleges.length + 1} of 4)</span>
          </button>
        </div>
      )}

      {/* Advanced Chart Comparison */}
      {validColleges.length > 1 && (
        <div
          id="comparison-charts-section"
          className="mt-10 overflow-hidden shadow-sm rounded-2xl border border-border bg-surface"
        >
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border bg-surface-hover">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 size={18} className="text-primary" />
                <CardTitle className="text-base sm:text-lg font-extrabold text-foreground">
                  Visual Metric Comparison
                </CardTitle>
              </div>
              <p className="text-xs font-medium text-muted-foreground mt-1">
                Side-by-side metric evaluation across placements, ROI, infrastructure, academics, and peer standing.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex bg-chip-bg p-1 rounded-xl border border-border gap-1">
                {(['overall', 'placements', 'fees'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setChartType(tab)}
                    className={`text-xs font-bold px-3 py-1 rounded-lg transition-all border-none cursor-pointer ${
                      chartType === tab
                        ? 'bg-surface text-primary shadow-sm'
                        : 'bg-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab === 'overall' ? 'Radar Overview' : tab === 'placements' ? 'Placements' : 'Tuition Fees'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <CardContent className="p-4 sm:p-6">
            <div className="w-full h-[340px] sm:h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'overall' ? (
                  <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                    <PolarGrid stroke="var(--border)" strokeOpacity={0.6} />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--text-main)', fontSize: 12, fontWeight: 700 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 10]} tick={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        borderRadius: '12px',
                        color: 'var(--text-main)',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
                        padding: '10px 14px'
                      }}
                      itemStyle={{ fontWeight: 700, color: 'var(--text-main)' }}
                    />
                    <Legend wrapperStyle={{ paddingTop: '16px' }} />

                    {validColleges.map((c, i) => (
                      <Radar
                        key={c.id}
                        name={c.shortName || c.name}
                        dataKey={c.shortName || c.name.slice(0, 10)}
                        stroke={chartColors[i % chartColors.length]}
                        fill={chartColors[i % chartColors.length]}
                        fillOpacity={0.3}
                      />
                    ))}
                  </RadarChart>
                ) : chartType === 'placements' ? (
                  <BarChart data={generatePlacementData()} margin={{ top: 20, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" strokeOpacity={0.4} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }} stroke="var(--border)" />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} stroke="var(--border)" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        borderRadius: '12px',
                        color: 'var(--text-main)',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
                        padding: '10px 14px'
                      }}
                      itemStyle={{ fontWeight: 700 }}
                    />
                    <Legend wrapperStyle={{ paddingTop: '16px' }} />
                    <Bar name="Avg Package (LPA)" dataKey="Avg Package (LPA)" fill="#10b981" radius={[8, 8, 0, 0]} />
                    <Bar name="Placement Rate (%)" dataKey="Placement Rate (%)" fill="#0ea5e9" radius={[8, 8, 0, 0]} />
                  </BarChart>
                ) : (
                  <BarChart data={generateFeeData()} margin={{ top: 20, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" strokeOpacity={0.4} vertical={false} />
                    <XAxis dataKey="branch" tick={{ fill: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }} stroke="var(--border)" />
                    <YAxis
                      label={{ value: 'Fee (₹k / yr)', angle: -90, position: 'insideLeft', offset: -2, style: { fill: 'var(--text-muted)', fontWeight: 600, fontSize: 11 } }}
                      tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                      stroke="var(--border)"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        borderRadius: '12px',
                        color: 'var(--text-main)',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
                        padding: '10px 14px'
                      }}
                      itemStyle={{ fontWeight: 700 }}
                      formatter={(value) => [`₹${(Number(value) * 1000).toLocaleString()}/yr`, '']}
                    />
                    <Legend wrapperStyle={{ paddingTop: '16px' }} />
                    {validColleges.map((c, i) => (
                      <Bar
                        key={c.id}
                        name={c.shortName || c.name}
                        dataKey={c.shortName || c.name.slice(0, 10)}
                        fill={chartColors[i % chartColors.length]}
                        radius={[6, 6, 0, 0]}
                      />
                    ))}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </CardContent>
        </div>
      )}
    </div>
  );
}
