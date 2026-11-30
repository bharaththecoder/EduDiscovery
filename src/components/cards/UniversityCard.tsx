import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Heart, MapPin, TrendingUp } from 'lucide-react';
import { useWishlist } from '@/contexts/WishlistContext';
import { useToast } from '@/contexts/ToastContext';
import { AnimatedCounter3D } from '@/components/Animation3DComponents';
import { CAMPUS_FALLBACK_IMAGE as FALLBACK, normalizeCampusImageUrl } from '@/constants/assets';
import { getCollegeCategory } from '@/utils/collegeCategory';

interface Props {
  university: any;
  compact?: boolean;
  reasons?: string[];
  breakdown?: {
    branchPct: number;
    budgetPct: number;
    locationPct: number;
    typePct: number;
    rankPct: number;
  };
}

const UniversityCard = React.memo(({ university, compact = false, reasons = [], breakdown }: Props) => {
  const navigate = useNavigate();
  const { toggleWishlist, isWishlisted } = useWishlist();
  const { showToast } = useToast();
  const saved = isWishlisted(university.id);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleWishlist(university);
    showToast(saved ? 'Removed from wishlist' : 'Saved to wishlist', saved ? 'info' : 'success');
  };

  const [imgSrc, setImgSrc] = useState(normalizeCampusImageUrl(university.image));
  const [showAllReasons, setShowAllReasons] = useState(false);

  useEffect(() => {
    setImgSrc(normalizeCampusImageUrl(university.image));
  }, [university.image, university.id]);

  const location = useLocation();
  const handleClick = () => navigate(`/university/${university.id}`, {
    state: { from: location.pathname + location.search }
  });

  // ─── Compact Card (horizontal scroll on mobile, grid on desktop) ───
  if (compact) {
    return (
      <div
        onClick={handleClick}
        className="compact-card glow-up group cursor-pointer active:scale-[0.98]"
        style={{}}
      >
        <div style={{ position: 'relative', height: '120px', flexShrink: 0, overflow: 'hidden', borderTopLeftRadius: 'var(--radius-md)', borderTopRightRadius: 'var(--radius-md)' }}>
          <img
            src={imgSrc}
            alt={university.name}
            onError={() => setImgSrc(FALLBACK)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            decoding="async"
          />
          {university.naac && (
            <div style={{
              position: 'absolute', top: '8px', left: '8px', fontSize: '10px',
              background: '#0F172A', color: '#ffffff', padding: '4px 8px',
              borderRadius: 'var(--radius-full)', fontWeight: '800', letterSpacing: '0.5px'
            }}>
              NAAC {university.naac}
            </div>
          )}
          <button
            onClick={handleToggle}
            className="transition-transform active:scale-90"
            style={{
              position: 'absolute', top: '8px', right: '8px',
              background: 'rgba(255,255,255,0.92)', border: 'none',
              borderRadius: '50%', width: '28px', height: '28px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              zIndex: 10
            }}
          >
            <Heart size={13} fill={saved ? 'var(--accent)' : 'none'} color={saved ? 'var(--accent)' : '#999'} />
          </button>
        </div>
        <div style={{ padding: '10px 12px', flex: 1 }}>
          <p style={{ fontSize: '13px', fontWeight: '700', lineHeight: 1.3, marginBottom: '4px', color: 'var(--text-main)' }}>
            {university.shortName || university.name}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)', fontSize: '11px', marginBottom: '8px' }}>
            <MapPin size={10} /> {university.city}
          </div>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {(university.tags || []).slice(0, 2).map((tag: string) => (
              <span
                key={tag}
                className="tag"
                style={{ fontSize: '10px', padding: '2px 7px', display: 'inline-block' }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Full Card ────────────────────────────────────────────────
  return (
    <div
      onClick={handleClick}
      className="glow-up group cursor-pointer active:scale-[0.98]"
      style={{
        borderRadius: 'var(--radius-lg)',
        background: 'var(--surface)',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
    >
      {/* Image */}
      <div style={{ position: 'relative', width: '100%', height: '160px', overflow: 'hidden', flexShrink: 0, borderTopLeftRadius: 'var(--radius-lg)', borderTopRightRadius: 'var(--radius-lg)' }}>
        <img
          src={imgSrc}
          alt={university.name}
          onError={() => setImgSrc(FALLBACK)}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
          decoding="async"
        />
        {/* Gradient overlay */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to top, rgba(0,0,0,0.65) 0%, transparent 60%)',
        }} />

        {/* NAAC Badge */}
        {university.naac && (
          <div style={{
            position: 'absolute', top: '8px', left: '8px',
            background: '#0F172A', color: '#ffffff', padding: '4px 8px',
            borderRadius: 'var(--radius-full)', fontWeight: '800', fontSize: '10px',
            letterSpacing: '0.5px', zIndex: 10
          }}>
            NAAC {university.naac}
          </div>
        )}

        {/* Wishlist button */}
        <button
          onClick={handleToggle}
          className="transition-transform active:scale-90"
          style={{
            position: 'absolute', top: '7px', right: '7px',
            background: 'rgba(255,255,255,0.92)', border: 'none',
            borderRadius: '50%', width: '30px', height: '30px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
            zIndex: 10,
          }}
        >
          <Heart size={14} fill={saved ? 'var(--accent)' : 'none'} color={saved ? 'var(--accent)' : '#666'} />
        </button>

        {/* Name on image bottom */}
        <div style={{ position: 'absolute', bottom: '8px', left: '10px', right: '40px' }}>
          <p style={{ color: '#fff', fontSize: '13px', fontWeight: '800', lineHeight: 1.2, textShadow: '0 1px 6px rgba(0,0,0,0.5)' }}>
            {university.name}
          </p>
        </div>
      </div>

      {/* Body */}
      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'nowrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)', fontSize: '11px', minWidth: 0, flex: 1 }}>
            <MapPin size={11} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {university.city}, {university.state}
            </span>
          </div>
          <span style={{
            fontSize: '10px',
            fontWeight: '700',
            padding: '2px 7px',
            borderRadius: '999px',
            background: 'var(--primary-light)',
            color: 'var(--primary)',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}>
            {getCollegeCategory(university)}
          </span>
        </div>

        {university.nirf && university.nirf !== '—' && (
          <div style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <TrendingUp size={11} /> NIRF {university.nirf}
          </div>
        )}

        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
          {(university.tags || []).slice(0, 4).map((tag: string) => (
            <span
              key={tag}
              className="tag"
              style={{ fontSize: '10px', padding: '2px 8px', display: 'inline-block' }}
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Reasons / Explanation */}
        {reasons && reasons.length > 0 && (
          <div style={{
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}>
            <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>
              Why this college?
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {(showAllReasons ? reasons : reasons.slice(0, 2)).map((reason, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '8px', fontSize: '13px', color: 'var(--text-main)', alignItems: 'flex-start' }}>
                  <span style={{ color: '#10b981', fontWeight: '900', fontSize: '14px', flexShrink: 0 }}>✓</span>
                  <span style={{ lineHeight: 1.4 }}>{reason}</span>
                </div>
              ))}
            </div>
            {reasons.length > 2 && (
              <button
                onClick={(e) => { e.stopPropagation(); setShowAllReasons(!showAllReasons); }}
                style={{
                  fontSize: '12px',
                  fontWeight: '700',
                  color: 'var(--primary)',
                  marginTop: '4px',
                  textAlign: 'left',
                  padding: 0,
                  width: 'fit-content'
                }}
              >
                {showAllReasons ? 'Show less ↑' : `View ${reasons.length - 2} more reasons ↓`}
              </button>
            )}
          </div>
        )}

        {/* Match Breakdown Section */}
        {breakdown && (
          <div style={{
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}>
            <p style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Match Breakdown
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <BreakdownRow label="Course Match" value={breakdown.branchPct} color="#a855f7" />
              <BreakdownRow label="Budget Fit" value={breakdown.budgetPct} color="#10b981" />
              <BreakdownRow label="Location Match" value={breakdown.locationPct} color="#f59e0b" />
              <BreakdownRow label="College Type" value={breakdown.typePct} color="#3b82f6" />
              <BreakdownRow label="Rank Fit" value={breakdown.rankPct} color="#06b6d4" />
            </div>
          </div>
        )}

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        <button
          onClick={handleClick}
          className="btn btn-primary btn-sm btn-full shine-on-hover"
          style={{ marginTop: '4px', position: 'relative', overflow: 'hidden' }}
        >
          View Details
        </button>
      </div>
    </div>
  );
});

export default UniversityCard;

function BreakdownRow({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-muted)' }}>{label}</span>
        <span style={{ fontSize: '11px', fontWeight: '800', color: color, display: 'flex', alignItems: 'center' }}>
          <AnimatedCounter3D value={value} duration={1} />%
        </span>
      </div>
      <div style={{ width: '100%', height: '5px', background: 'var(--bg)', borderRadius: '999px', overflow: 'hidden' }}>
        <div
          className="progress-fill-animate"
          style={{
            width: `${value}%`,
            height: '100%',
            background: `linear-gradient(90deg, ${color}88, ${color})`,
            borderRadius: '999px',
          }}
        />
      </div>
    </div>
  );
}

import { UniversityCardSkeleton } from './UniversityCardSkeleton';
export { UniversityCardSkeleton };
