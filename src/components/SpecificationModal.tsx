import React, { useEffect } from 'react';
import {
  COLOR_OPTIONS,
  HELMET_SIZES,
  HelmetBuildState,
  HelmetSizeId,
  LOGO_OPTIONS,
  MATERIAL_OPTIONS,
  SavedReservation,
  VISOR_OPTIONS,
} from '../data/helmetConfig';

interface SpecificationModalProps {
  isOpen: boolean;
  build: HelmetBuildState;
  reservation: SavedReservation | null;
  onSizeChange: (size: HelmetSizeId) => void;
  onConfirmReservation: () => void;
  onClose: () => void;
}

export const SpecificationModal: React.FC<SpecificationModalProps> = ({
  isOpen,
  build,
  reservation,
  onSizeChange,
  onConfirmReservation,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const colorObj =
    COLOR_OPTIONS.find((c) => c.id === build.color) || COLOR_OPTIONS[0];
  const matObj =
    MATERIAL_OPTIONS.find((m) => m.id === build.material) || MATERIAL_OPTIONS[0];
  const visorObj =
    VISOR_OPTIONS.find((v) => v.id === build.visor) || VISOR_OPTIONS[0];
  const logoObj =
    LOGO_OPTIONS.find((l) => l.id === build.logo) || LOGO_OPTIONS[0];
  const monogramText = (build.monogram || 'AM').toUpperCase();
  const logoLabel =
    build.logo === 'monogram' ? `Monogram (${monogramText})` : logoObj.label;

  return (
    <div
      id="build-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-light-scrim/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <article className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl">
        <header className="flex items-start justify-between gap-gutter-md mb-gutter-md">
          <div>
            <h2
              id="modal-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {reservation ? 'Reservation Confirmed' : 'Custom Specification'}
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              {reservation
                ? `ATELIER MOTO · REF ${reservation.referenceId}`
                : 'ATELIER MOTO · BESPOKE SERIES'}
            </p>
          </div>
          <button
            id="btn-close-modal"
            type="button"
            onClick={onClose}
            aria-label="Close specification dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant transition-colors duration-120 ease-out hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="rounded-md bg-light-surface-container-low p-gutter-md mb-gutter-md space-y-gutter-xs">
          <div className="flex justify-between gap-gutter-md">
            <span className="font-label text-label-sm font-medium text-light-on-surface-variant">
              Color
            </span>
            <span
              id="spec-color"
              className="font-body text-body-md text-light-on-surface"
            >
              {colorObj.label}
            </span>
          </div>
          <div className="flex justify-between gap-gutter-md">
            <span className="font-label text-label-sm font-medium text-light-on-surface-variant">
              Material
            </span>
            <span
              id="spec-material"
              className="font-body text-body-md text-light-on-surface"
            >
              {matObj.label}
            </span>
          </div>
          <div className="flex justify-between gap-gutter-md">
            <span className="font-label text-label-sm font-medium text-light-on-surface-variant">
              Visor
            </span>
            <span
              id="spec-visor"
              className="font-body text-body-md text-light-on-surface"
            >
              {visorObj.label}
            </span>
          </div>
          <div className="flex justify-between gap-gutter-md">
            <span className="font-label text-label-sm font-medium text-light-on-surface-variant">
              Logo
            </span>
            <span
              id="spec-logo"
              className="font-body text-body-md text-light-on-surface"
            >
              {logoLabel}
            </span>
          </div>
          <div className="flex justify-between gap-gutter-md pt-gutter-xs border-t border-light-outline-variant/60">
            <span className="font-label text-label-sm font-medium text-light-on-surface-variant">
              Shell Size
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              {build.size} ·{' '}
              {HELMET_SIZES.find((s) => s.id === build.size)?.cm || '57–58 cm'}
            </span>
          </div>
        </div>

        {!reservation && (
          <div className="mb-gutter-lg">
            <p className="font-label text-label-sm font-medium text-light-on-surface-variant mb-gutter-sm">
              Select Shell Fit
            </p>
            <div className="grid grid-cols-4 gap-gutter-sm">
              {HELMET_SIZES.map((sz) => {
                const selected = build.size === sz.id;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSizeChange(sz.id)}
                    className={
                      selected
                        ? 'rounded-full bg-light-primary text-light-on-primary border border-light-primary py-gutter-xs px-gutter-sm font-mono text-mono-sm transition-colors duration-120 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                        : 'rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant py-gutter-xs px-gutter-sm font-mono text-mono-sm transition-colors duration-120 ease-out hover:border-light-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                    }
                  >
                    {sz.id}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {reservation && (
          <p className="font-body text-body-md text-light-on-surface-variant mb-gutter-lg">
            Your bespoke specification is saved for atelier production. You can
            continue refining this build or start a new configuration at any
            time.
          </p>
        )}

        <footer className="flex items-center justify-end gap-gutter-sm">
          <button
            id="btn-modal-done"
            type="button"
            onClick={onClose}
            className="rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant px-gutter-lg py-gutter-sm font-label text-label-lg font-semibold transition-colors duration-120 ease-out hover:border-light-primary hover:bg-light-surface-container-low whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            Continue editing
          </button>
          {!reservation && (
            <button
              id="btn-confirm-reservation"
              type="button"
              onClick={onConfirmReservation}
              className="rounded-full bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg font-semibold transition-colors duration-120 ease-out hover:bg-light-primary-container whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              Confirm build
            </button>
          )}
        </footer>
      </article>
    </div>
  );
};
