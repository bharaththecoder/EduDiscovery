import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';

export interface ModalSheetProps {
  isOpen?: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: string | number;
  zIndex?: number;
  portal?: boolean;
  animated?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  overlayStyle?: React.CSSProperties;
  contentStyle?: React.CSSProperties;
  titleStyle?: React.CSSProperties;
}

/**
 * Shared accessible modal overlay & bottom/centered sheet with scroll lock and Escape-to-close.
 */
export default function ModalSheet({
  isOpen = true,
  onClose,
  title,
  subtitle,
  icon,
  children,
  maxWidth,
  zIndex = 99999,
  portal = false,
  animated = false,
  ariaLabel,
  ariaLabelledBy,
  overlayStyle,
  contentStyle,
  titleStyle,
}: ModalSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sheetStyle: React.CSSProperties = {
    position: 'relative',
    ...(maxWidth !== undefined ? { maxWidth } : {}),
    ...contentStyle,
  };

  const sheetBody = (
    <>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close dialog"
        className="tap-target-44"
        style={{
          position: 'absolute',
          top: '16px',
          right: '16px',
          background: 'var(--primary-light)',
          color: 'var(--primary)',
          width: '36px',
          height: '36px',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '18px',
          border: 'none',
          cursor: 'pointer',
          zIndex: 2,
        }}
      >
        ×
      </button>

      {(title || icon) && (
        <div
          style={{
            display: 'flex',
            alignItems: icon ? 'center' : 'flex-start',
            gap: '10px',
            marginBottom: subtitle ? '14px' : '20px',
            paddingRight: '42px',
          }}
        >
          {icon}
          <div>
            {title && (
              <h2
                id={ariaLabelledBy}
                style={{
                  fontSize: '20px',
                  fontWeight: '800',
                  margin: 0,
                  color: 'var(--text-main)',
                  ...titleStyle,
                }}
              >
                {title}
              </h2>
            )}
            {subtitle && (
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
        </div>
      )}

      {children}
    </>
  );

  const modalNode = animated ? (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="overlay"
      onClick={onClose}
      style={{ zIndex, ...overlayStyle }}
    >
      <motion.div
        initial={{ y: 24, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 24, opacity: 0, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 280, damping: 28 }}
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={(e) => e.stopPropagation()}
        style={sheetStyle}
      >
        {sheetBody}
      </motion.div>
    </motion.div>
  ) : (
    <div
      className="overlay"
      onClick={onClose}
      style={{ zIndex, ...overlayStyle }}
    >
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={(e) => e.stopPropagation()}
        style={sheetStyle}
      >
        {sheetBody}
      </div>
    </div>
  );

  return portal && typeof document !== 'undefined'
    ? createPortal(modalNode, document.body)
    : modalNode;
}
