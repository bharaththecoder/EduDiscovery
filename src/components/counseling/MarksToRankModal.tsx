import React, { useMemo, useState } from 'react';
import { Calculator, Sparkles, TrendingUp, SlidersHorizontal, ArrowRight, CheckCircle2 } from 'lucide-react';
import ModalSheet from '@/components/ui/ModalSheet';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { estimateEapcetRank, type ShiftDifficulty } from '@/utils/allotmentSimulator';
import { useUniversities } from '@/contexts/UniversityContext';
import { computeFitScore } from '@/utils/intelligenceEngine';
import { formatRank } from '@/utils/formatters';
import { getAdmissionApplicability } from '@/data/admissionApplicability';

export interface MarksToRankModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyRank: (estimatedRank: number) => void;
  onOpenWebOptions?: (estimatedRank: number) => void;
}

export default function MarksToRankModal({
  isOpen,
  onClose,
  onApplyRank,
  onOpenWebOptions,
}: MarksToRankModalProps) {
  const { universities } = useUniversities();
  const [eapcetMarks, setEapcetMarks] = useState<number>(92);
  const [ipeMarks, setIpeMarks] = useState<number>(540);
  const [includeIpe, setIncludeIpe] = useState<boolean>(true);
  const [shiftDifficulty, setShiftDifficulty] = useState<ShiftDifficulty>('moderate');

  const estimate = useMemo(
    () => estimateEapcetRank(eapcetMarks, ipeMarks, { includeIpe, shiftDifficulty }),
    [eapcetMarks, ipeMarks, includeIpe, shiftDifficulty]
  );

  const topMatches = useMemo(() => {
    if (!universities || universities.length === 0) return [];
    return universities
      .filter((u) => getAdmissionApplicability(u.id).acceptsEapcet)
      .map((u) => ({
        uni: u,
        fit: computeFitScore(u, estimate.midpointRank),
      }))
      .sort((a, b) => b.fit.probability - a.fit.probability)
      .slice(0, 3);
  }, [universities, estimate.midpointRank]);

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      portal
      animated
      maxWidth={560}
      title="AP EAPCET Marks-to-Rank Estimator"
      subtitle="Models 75% EAPCET + 25% IPE weightage with shift-wise normalization"
      icon={
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '12px',
            background: 'var(--primary-light)',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Calculator size={20} />
        </div>
      }
      contentStyle={{ maxHeight: '90vh', overflowY: 'auto' }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* EAPCET Marks Input */}
        <div
          style={{
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '14px 16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <label htmlFor="eapcet-marks-input" style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-main)' }}>
              EAPCET Marks (out of 160)
            </label>
            <input
              id="eapcet-marks-input"
              type="number"
              min={0}
              max={160}
              value={eapcetMarks}
              onChange={(e) => setEapcetMarks(Math.min(160, Math.max(0, Number(e.target.value) || 0)))}
              style={{
                width: '72px',
                padding: '5px 8px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--primary)',
                fontWeight: '900',
                fontSize: '14px',
                textAlign: 'center',
              }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={160}
            value={eapcetMarks}
            onChange={(e) => setEapcetMarks(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            <span>0</span>
            <span>80</span>
            <span>120</span>
            <span>160</span>
          </div>
        </div>

        {/* IPE Weightage Toggle + Marks */}
        <div
          style={{
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '14px 16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: includeIpe ? '10px' : '0' }}>
            <div>
              <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-main)', display: 'block' }}>
                Include 25% IPE MPC Weightage
              </span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Group subjects (Maths + Physics + Chemistry / 600)
              </span>
            </div>
            <label className="toggle">
              <input
                type="checkbox"
                checked={includeIpe}
                onChange={(e) => setIncludeIpe(e.target.checked)}
              />
              <span className="toggle-slider" />
            </label>
          </div>

          {includeIpe && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label htmlFor="ipe-marks-input" style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)' }}>
                  IPE MPC Total (out of 600)
                </label>
                <input
                  id="ipe-marks-input"
                  type="number"
                  min={0}
                  max={600}
                  value={ipeMarks}
                  onChange={(e) => setIpeMarks(Math.min(600, Math.max(0, Number(e.target.value) || 0)))}
                  style={{
                    width: '72px',
                    padding: '4px 8px',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    background: 'var(--surface)',
                    color: 'var(--text-main)',
                    fontWeight: '800',
                    fontSize: '13px',
                    textAlign: 'center',
                  }}
                />
              </div>
              <input
                type="range"
                min={210}
                max={600}
                value={ipeMarks}
                onChange={(e) => setIpeMarks(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer' }}
              />
            </>
          )}
        </div>

        {/* Shift-Wise Normalization Selector */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: '800', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <SlidersHorizontal size={14} color="var(--primary)" />
              Session / Shift Difficulty (Normalization)
            </span>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--primary)' }}>
              {shiftDifficulty === 'tough' ? '+4.5 norm.' : shiftDifficulty === 'easy' ? '-3.5 norm.' : 'Baseline'}
            </span>
          </div>
          <SegmentedControl<ShiftDifficulty>
            columns={3}
            value={shiftDifficulty}
            onChange={setShiftDifficulty}
            options={[
              { value: 'easy', label: 'Easy Shift' },
              { value: 'moderate', label: 'Moderate' },
              { value: 'tough', label: 'Tough Shift' },
            ]}
          />
        </div>

        {/* Estimated Rank Result Card */}
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(14, 165, 233, 0.08))',
            border: '1.5px solid rgba(16, 185, 129, 0.35)',
            borderRadius: '16px',
            padding: '16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <span style={{ fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--primary)' }}>
                Estimated AP EAPCET Rank
              </span>
              <div style={{ fontSize: '28px', fontWeight: '900', color: 'var(--text-main)', lineHeight: 1.15, marginTop: '2px' }}>
                {formatRank(estimate.estimatedRankLow, true)} – {formatRank(estimate.estimatedRankHigh, true)}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Midpoint: <strong style={{ color: 'var(--text-main)' }}>{formatRank(estimate.midpointRank, true)}</strong> · {estimate.tierLabel}
              </div>
            </div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: '800',
                padding: '4px 10px',
                borderRadius: '999px',
                background: 'var(--primary-light)',
                color: 'var(--primary)',
              }}
            >
              {estimate.percentileBand}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '8px',
              marginTop: '12px',
              paddingTop: '12px',
              borderTop: '1px solid rgba(16, 185, 129, 0.2)',
              fontSize: '11.5px',
            }}
          >
            <div>
              <span style={{ color: 'var(--text-muted)', display: 'block' }}>Combined Score</span>
              <strong style={{ color: 'var(--text-main)' }}>{estimate.normalizedCombinedScore} / 100</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)', display: 'block' }}>Tough Shift Best</span>
              <strong style={{ color: '#059669' }}>{formatRank(estimate.toughShiftRank, true)}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)', display: 'block' }}>Easy Shift Floor</span>
              <strong style={{ color: 'var(--text-main)' }}>{formatRank(estimate.easyShiftRank, true)}</strong>
            </div>
          </div>
        </div>

        {/* Top 3 Matching Colleges Preview */}
        {topMatches.length > 0 && (
          <div>
            <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <TrendingUp size={14} color="var(--primary)" />
              Instant College Fit Preview at {formatRank(estimate.midpointRank, true)}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {topMatches.map(({ uni, fit }) => (
                <div
                  key={uni.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    fontSize: '12.5px',
                  }}
                >
                  <span style={{ fontWeight: '700', color: 'var(--text-main)' }}>
                    {uni.shortName || uni.name} <span style={{ color: 'var(--text-muted)', fontWeight: '500' }}>· {uni.city}</span>
                  </span>
                  <span style={{ fontWeight: '800', color: fit.color }}>
                    {fit.probability}% {fit.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
          Note: Official AP EAPCET ranks depend on JNTUK/APSCHE multi-shift normalization and candidate pool density.
        </p>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              onApplyRank(estimate.midpointRank);
              onClose();
            }}
            style={{
              flex: 1,
              minWidth: '170px',
              padding: '12px 16px',
              borderRadius: '12px',
              background: 'var(--primary)',
              color: '#fff',
              border: 'none',
              fontWeight: '800',
              fontSize: '13.5px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <CheckCircle2 size={16} />
            Use Rank {formatRank(estimate.midpointRank, true)}
          </button>

          {onOpenWebOptions && (
            <button
              type="button"
              onClick={() => {
                onApplyRank(estimate.midpointRank);
                onClose();
                onOpenWebOptions(estimate.midpointRank);
              }}
              style={{
                flex: 1,
                minWidth: '170px',
                padding: '12px 16px',
                borderRadius: '12px',
                background: 'var(--surface)',
                color: 'var(--primary)',
                border: '1.5px solid var(--primary)',
                fontWeight: '800',
                fontSize: '13.5px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <Sparkles size={15} />
              Web-Options <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </ModalSheet>
  );
}
