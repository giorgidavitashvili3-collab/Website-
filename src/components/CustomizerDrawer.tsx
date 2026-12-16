import React from 'react';
import {
  COLOR_OPTIONS,
  HelmetBuildState,
  LOGO_OPTIONS,
  MATERIAL_OPTIONS,
  PANEL_TITLES,
  PanelKey,
  VISOR_OPTIONS,
} from '../data/helmetConfig';

interface CustomizerDrawerProps {
  activePanel: PanelKey | null;
  build: HelmetBuildState;
  onSelectOption: (panel: PanelKey, value: string) => void;
  onMonogramChange: (value: string) => void;
  onClose: () => void;
}

export const CustomizerDrawer: React.FC<CustomizerDrawerProps> = ({
  activePanel,
  build,
  onSelectOption,
  onMonogramChange,
  onClose,
}) => {
  if (!activePanel) return null;

  const activeColor =
    COLOR_OPTIONS.find((c) => c.id === build.color) || COLOR_OPTIONS[0];
  const monogramLetters = (build.monogram || 'AM').toUpperCase();

  let activeLabel = '';
  if (activePanel === 'color') {
    activeLabel = activeColor.label;
  } else if (activePanel === 'material') {
    activeLabel =
      MATERIAL_OPTIONS.find((m) => m.id === build.material)?.label || '';
  } else if (activePanel === 'visor') {
    activeLabel = VISOR_OPTIONS.find((v) => v.id === build.visor)?.label || '';
  } else if (activePanel === 'logo') {
    activeLabel = LOGO_OPTIONS.find((l) => l.id === build.logo)?.label || '';
  }

  return (
    <div
      id="customizer-drawer"
      className="mt-gutter-md w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg transition-opacity duration-200"
      role="region"
      aria-live="polite"
      aria-label={PANEL_TITLES[activePanel]}
    >
      {/* Self-contained SVG gradients and patterns for material & visor swatches */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <radialGradient id="swatchGloss" cx="35%" cy="26%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="swatchMatte" cx="50%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
          </radialGradient>
          <pattern id="swatchBrushed" width="48" height="4" patternUnits="userSpaceOnUse">
            <line x1="0" y1="1" x2="48" y2="1" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1" />
            <line x1="0" y1="3" x2="48" y2="3" stroke="#000000" strokeOpacity="0.22" strokeWidth="1" />
          </pattern>
          <pattern id="swatchCarbon" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
            <rect width="4" height="4" fill="#FFFFFF" fillOpacity="0.18" />
            <rect x="4" y="0" width="4" height="4" fill="#000000" fillOpacity="0.28" />
            <rect x="0" y="4" width="4" height="4" fill="#000000" fillOpacity="0.38" />
            <rect x="4" y="4" width="4" height="4" fill="#FFFFFF" fillOpacity="0.08" />
          </pattern>
          <linearGradient id="swatchVisorSmoked" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#222629" stopOpacity="0.78" />
            <stop offset="50%" stopColor="#484F54" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#1A1D20" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id="swatchVisorClear" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#DCE6EC" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="swatchVisorAmber" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#B8621B" stopOpacity="0.68" />
            <stop offset="50%" stopColor="#F2B866" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#8C4812" stopOpacity="0.72" />
          </linearGradient>
          <linearGradient id="swatchVisorChrome" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F4F7F8" stopOpacity="0.92" />
            <stop offset="30%" stopColor="#767D82" stopOpacity="0.86" />
            <stop offset="60%" stopColor="#DCE2E6" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#52585D" stopOpacity="0.90" />
          </linearGradient>
        </defs>
      </svg>

      <div className="flex items-center justify-between gap-gutter-md mb-gutter-md">
        <div>
          <h2
            id="drawer-title"
            className="font-title text-title-md font-semibold text-light-on-surface"
          >
            {PANEL_TITLES[activePanel]}
          </h2>
          <p
            id="drawer-subtitle"
            className="font-body text-body-md text-light-on-surface-variant"
          >
            {activeLabel}
          </p>
        </div>
        <button
          id="btn-close-drawer"
          type="button"
          onClick={onClose}
          aria-label="Close customization panel"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant transition-colors duration-120 ease-out hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <div
        id="drawer-options"
        className="flex flex-wrap items-center justify-center gap-gutter-md"
      >
        {activePanel === 'color' &&
          COLOR_OPTIONS.map((item) => {
            const isSelected = build.color === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={isSelected}
                title={item.label}
                onClick={() => onSelectOption('color', item.id)}
                className={
                  isSelected
                    ? 'group relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low border-2 border-light-primary ring-2 ring-light-primary/20 transition-transform duration-120 ease-out scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                    : 'group relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low border border-light-outline-variant transition-transform duration-120 ease-out hover:border-light-primary hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                }
                style={{
                  background: `radial-gradient(circle at 32% 28%, ${item.hi} 0%, ${item.mid} 52%, ${item.lo} 100%)`,
                }}
              />
            );
          })}

        {activePanel === 'material' &&
          MATERIAL_OPTIONS.map((item) => {
            const isSelected = build.material === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={isSelected}
                title={item.label}
                onClick={() => onSelectOption('material', item.id)}
                className={
                  isSelected
                    ? 'group relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low border-2 border-light-primary ring-2 ring-light-primary/20 transition-transform duration-120 ease-out scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                    : 'group relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low border border-light-outline-variant transition-transform duration-120 ease-out hover:border-light-primary hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                }
              >
                <svg
                  viewBox="0 0 48 48"
                  className="w-11 h-11 rounded-full"
                  aria-hidden="true"
                >
                  <circle cx="24" cy="24" r="20" fill={activeColor.mid} />
                  {item.id === 'gloss' && (
                    <>
                      <circle cx="24" cy="24" r="20" fill="url(#swatchGloss)" />
                      <path
                        d="M 11 16 C 14 10, 21 8, 28 9"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeOpacity="0.65"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </>
                  )}
                  {item.id === 'matte' && (
                    <circle cx="24" cy="24" r="20" fill="url(#swatchMatte)" />
                  )}
                  {item.id === 'brushed' && (
                    <>
                      <circle cx="24" cy="24" r="20" fill="url(#swatchBrushed)" />
                      <path
                        d="M 10 18 L 36 14"
                        stroke="#FFFFFF"
                        strokeOpacity="0.28"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </>
                  )}
                  {item.id === 'carbon' && (
                    <circle cx="24" cy="24" r="20" fill="url(#swatchCarbon)" />
                  )}
                </svg>
              </button>
            );
          })}

        {activePanel === 'visor' &&
          VISOR_OPTIONS.map((item) => {
            const isSelected = build.visor === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={isSelected}
                title={item.label}
                onClick={() => onSelectOption('visor', item.id)}
                className={
                  isSelected
                    ? 'group relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low border-2 border-light-primary ring-2 ring-light-primary/20 transition-transform duration-120 ease-out scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                    : 'group relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low border border-light-outline-variant transition-transform duration-120 ease-out hover:border-light-primary hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                }
              >
                {item.id === 'none' ? (
                  <svg viewBox="0 0 48 48" className="w-10 h-10" aria-hidden="true">
                    <circle
                      cx="24"
                      cy="24"
                      r="14"
                      fill="none"
                      stroke="#747878"
                      strokeWidth="1.6"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1="14"
                      y1="34"
                      x2="34"
                      y2="14"
                      stroke="#747878"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
                    <path
                      d="M 10 16 C 20 13, 33 15, 37 22 C 39 28, 37 34, 31 36 C 24 38, 15 36, 11 31 C 9 26, 9 20, 10 16 Z"
                      fill={item.swatchId}
                      stroke="#747878"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M 15 19 C 22 18, 29 19, 32 23"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeOpacity="0.6"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="11"
                      cy="24"
                      r="2.5"
                      fill="#B8B6B2"
                      stroke="#444748"
                      strokeWidth="0.8"
                    />
                  </svg>
                )}
              </button>
            );
          })}

        {activePanel === 'logo' &&
          LOGO_OPTIONS.map((item) => {
            const isSelected = build.logo === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={isSelected}
                title={item.label}
                onClick={() => onSelectOption('logo', item.id)}
                className={
                  isSelected
                    ? 'group relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low border-2 border-light-primary ring-2 ring-light-primary/20 transition-transform duration-120 ease-out scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                    : 'group relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low border border-light-outline-variant transition-transform duration-120 ease-out hover:border-light-primary hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                }
              >
                {item.id === 'crest' && (
                  <svg viewBox="0 0 48 48" className="w-10 h-10" aria-hidden="true">
                    <path
                      d="M 24 10 L 35 15 L 35 26 C 35 33, 24 38, 24 38 C 24 38, 13 33, 13 26 L 13 15 Z"
                      fill="#F3EFE6"
                      stroke="#8C735B"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M 19 22 L 24 18 L 29 22 L 27 29 L 21 29 Z"
                      fill="none"
                      stroke="#1C1C1C"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                {item.id === 'monogram' && (
                  <svg viewBox="0 0 48 48" className="w-10 h-10" aria-hidden="true">
                    <circle
                      cx="24"
                      cy="24"
                      r="14"
                      fill="#F3EFE6"
                      stroke="#8C735B"
                      strokeWidth="1.8"
                    />
                    <text
                      x="24"
                      y="28"
                      textAnchor="middle"
                      fill="#1C1C1C"
                      fontFamily="Libre Baskerville, serif"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {monogramLetters}
                    </text>
                  </svg>
                )}
                {item.id === 'stripe' && (
                  <svg viewBox="0 0 48 48" className="w-10 h-10" aria-hidden="true">
                    <rect x="8" y="19" width="32" height="5" rx="1" fill="#1C1C1C" />
                    <rect
                      x="8"
                      y="26"
                      width="32"
                      height="2.5"
                      rx="1"
                      fill="#B59B6D"
                    />
                  </svg>
                )}
                {item.id === 'none' && (
                  <svg viewBox="0 0 48 48" className="w-10 h-10" aria-hidden="true">
                    <circle
                      cx="24"
                      cy="24"
                      r="14"
                      fill="none"
                      stroke="#747878"
                      strokeWidth="1.6"
                      strokeDasharray="3 3"
                    />
                  </svg>
                )}
              </button>
            );
          })}
      </div>

      {activePanel === 'logo' && build.logo === 'monogram' && (
        <div
          id="monogram-input-wrap"
          className="mt-gutter-md pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-md"
        >
          <label
            htmlFor="monogram-input"
            className="font-label text-label-sm font-medium text-light-on-surface-variant"
          >
            Initials (2 letters)
          </label>
          <input
            id="monogram-input"
            type="text"
            maxLength={2}
            value={build.monogram}
            onChange={(e) => {
              const sanitized = e.target.value
                .replace(/[^a-zA-Z0-9]/g, '')
                .slice(0, 2)
                .toUpperCase();
              onMonogramChange(sanitized);
            }}
            placeholder="AM"
            className="w-20 text-center uppercase rounded-full bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </div>
      )}
    </div>
  );
};
