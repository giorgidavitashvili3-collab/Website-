import { useEffect, useState } from 'react';
import { BuildMaterialsPage } from './components/BuildMaterialsPage';
import { CustomizerDrawer } from './components/CustomizerDrawer';
import { HelmetStage } from './components/HelmetStage';
import { SpecificationModal } from './components/SpecificationModal';
import {
  COLOR_OPTIONS,
  DEFAULT_BUILD_STATE,
  HelmetBuildState,
  HelmetSizeId,
  LOGO_OPTIONS,
  LogoId,
  MATERIAL_OPTIONS,
  MaterialId,
  PanelKey,
  SavedReservation,
  ShellColorId,
  VISOR_OPTIONS,
  VisorId,
} from './data/helmetConfig';

type AppPage = 'studio' | 'materials';

const STORAGE_BUILD_KEY = 'atelier_moto_current_build_v1';
const STORAGE_RESERVATION_KEY = 'atelier_moto_last_reservation_v1';

function getInitialPage(): AppPage {
  if (
    typeof window !== 'undefined' &&
    (window.location.hash === '#build-journey' ||
      window.location.hash === '#build-journal')
  ) {
    return 'materials';
  }
  return 'studio';
}

function loadSavedBuild(): HelmetBuildState {
  try {
    const raw = window.localStorage.getItem(STORAGE_BUILD_KEY);
    if (!raw) return DEFAULT_BUILD_STATE;
    const parsed = JSON.parse(raw) as Partial<HelmetBuildState>;
    return {
      color: COLOR_OPTIONS.some((c) => c.id === parsed.color)
        ? (parsed.color as ShellColorId)
        : DEFAULT_BUILD_STATE.color,
      material: MATERIAL_OPTIONS.some((m) => m.id === parsed.material)
        ? (parsed.material as MaterialId)
        : DEFAULT_BUILD_STATE.material,
      visor: VISOR_OPTIONS.some((v) => v.id === parsed.visor)
        ? (parsed.visor as VisorId)
        : DEFAULT_BUILD_STATE.visor,
      logo: LOGO_OPTIONS.some((l) => l.id === parsed.logo)
        ? (parsed.logo as LogoId)
        : DEFAULT_BUILD_STATE.logo,
      monogram:
        typeof parsed.monogram === 'string' && parsed.monogram.trim().length > 0
          ? parsed.monogram.slice(0, 2).toUpperCase()
          : DEFAULT_BUILD_STATE.monogram,
      size:
        parsed.size === 'S' ||
        parsed.size === 'M' ||
        parsed.size === 'L' ||
        parsed.size === 'XL'
          ? parsed.size
          : DEFAULT_BUILD_STATE.size,
    };
  } catch {
    return DEFAULT_BUILD_STATE;
  }
}

export default function App() {
  const [page, setPage] = useState<AppPage>(getInitialPage);
  const [build, setBuild] = useState<HelmetBuildState>(loadSavedBuild);
  const [activePanel, setActivePanel] = useState<PanelKey | null>(null);
  const [angleIndex, setAngleIndex] = useState<number>(0);
  const [presetTriggerKey, setPresetTriggerKey] = useState<number>(0);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [activeReservation, setActiveReservation] =
    useState<SavedReservation | null>(null);

  useEffect(() => {
    const handleHashChange = () => {
      setPage(
        window.location.hash === '#build-journey' ||
          window.location.hash === '#build-journal'
          ? 'materials'
          : 'studio'
      );
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_BUILD_KEY, JSON.stringify(build));
    } catch {
      // Ignore storage quota errors
    }
  }, [build]);

  const navigateTo = (nextPage: AppPage) => {
    setPage(nextPage);
    const nextHash = nextPage === 'materials' ? '#build-journey' : '#studio';
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const colorObj =
    COLOR_OPTIONS.find((c) => c.id === build.color) || COLOR_OPTIONS[0];
  const matObj =
    MATERIAL_OPTIONS.find((m) => m.id === build.material) || MATERIAL_OPTIONS[0];
  const visorObj =
    VISOR_OPTIONS.find((v) => v.id === build.visor) || VISOR_OPTIONS[0];
  const logoObj =
    LOGO_OPTIONS.find((l) => l.id === build.logo) || LOGO_OPTIONS[0];

  const visorSummaryLabel =
    visorObj.id === 'none' ? 'No Visor' : `${visorObj.label} Visor`;
  const monogramSummary = (build.monogram || 'AM').toUpperCase();
  const logoSummaryLabel =
    build.logo === 'monogram' ? `Monogram (${monogramSummary})` : logoObj.label;

  const togglePanel = (panel: PanelKey) => {
    setActivePanel((prev) => (prev === panel ? null : panel));
  };

  const handleSelectOption = (panel: PanelKey, value: string) => {
    setActiveReservation(null);
    setBuild((prev) => {
      if (panel === 'color') return { ...prev, color: value as ShellColorId };
      if (panel === 'material')
        return { ...prev, material: value as MaterialId };
      if (panel === 'visor') return { ...prev, visor: value as VisorId };
      if (panel === 'logo') return { ...prev, logo: value as LogoId };
      return prev;
    });
  };

  const handleMonogramChange = (value: string) => {
    setActiveReservation(null);
    setBuild((prev) => ({ ...prev, monogram: value }));
  };

  const handleSizeChange = (size: HelmetSizeId) => {
    setBuild((prev) => ({ ...prev, size }));
  };

  const handlePresetSelect = (nextIndex: number) => {
    setAngleIndex(nextIndex);
    setPresetTriggerKey((k) => k + 1);
  };

  const handleReset = () => {
    setBuild(DEFAULT_BUILD_STATE);
    setActivePanel(null);
    setAngleIndex(0);
    setPresetTriggerKey((k) => k + 1);
    setActiveReservation(null);
  };

  const handleHome = () => {
    navigateTo('studio');
    setActivePanel(null);
    setAngleIndex(0);
    setPresetTriggerKey((k) => k + 1);
    setIsModalOpen(false);
  };

  const handleConfirmReservation = () => {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const saved: SavedReservation = {
      ...build,
      monogram: (build.monogram || 'AM').toUpperCase(),
      referenceId: `AM-${suffix}`,
      reservedAt: new Date().toISOString(),
    };
    setActiveReservation(saved);
    try {
      window.localStorage.setItem(
        STORAGE_RESERVATION_KEY,
        JSON.stringify(saved)
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  const calloutButtonClass = (panel: PanelKey) => {
    const isActive = activePanel === panel;
    return isActive
      ? 'callout-trigger inline-flex items-center gap-gutter-sm rounded-full bg-light-primary text-light-on-primary border border-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg font-semibold transition-colors duration-120 ease-out whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
      : 'callout-trigger inline-flex items-center gap-gutter-sm rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant px-gutter-lg py-gutter-sm font-label text-label-lg font-semibold transition-colors duration-120 ease-out hover:border-light-primary hover:bg-light-surface-container-low whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary';
  };

  return (
    <div className="min-h-screen flex flex-col justify-between max-w-6xl mx-auto px-gutter-lg md:px-page-margin py-gutter-lg md:py-gutter-xl">
      {/* Top Navigation */}
      <header className="flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <button
            id="btn-home"
            type="button"
            onClick={handleHome}
            className="inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant px-gutter-lg py-gutter-sm font-label text-label-lg font-semibold transition-colors duration-120 ease-out hover:border-light-primary hover:bg-light-surface-container-low whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              home
            </span>
            <span>Home</span>
          </button>
        </div>

        <nav
          aria-label="Primary studio navigation"
          className="flex items-center gap-gutter-lg"
        >
          <button
            id="nav-studio"
            type="button"
            onClick={() => navigateTo('studio')}
            aria-current={page === 'studio' ? 'page' : undefined}
            className={
              page === 'studio'
                ? 'font-label text-label-lg font-semibold text-light-on-surface underline underline-offset-8 decoration-2 decoration-light-primary whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-light-primary'
                : 'font-label text-label-lg font-medium text-light-on-surface-variant hover:text-light-on-surface hover:underline hover:underline-offset-8 whitespace-nowrap shrink-0 transition-colors duration-120 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-light-primary'
            }
          >
            Studio
          </button>
          <button
            id="nav-materials"
            type="button"
            onClick={() => navigateTo('materials')}
            aria-current={page === 'materials' ? 'page' : undefined}
            className={
              page === 'materials'
                ? 'font-label text-label-lg font-semibold text-light-on-surface underline underline-offset-8 decoration-2 decoration-light-primary whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-light-primary'
                : 'font-label text-label-lg font-medium text-light-on-surface-variant hover:text-light-on-surface hover:underline hover:underline-offset-8 whitespace-nowrap shrink-0 transition-colors duration-120 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-light-primary'
            }
          >
            Build Journey
          </button>
        </nav>

        <div className="flex items-center gap-gutter-sm">
          <span className="hidden md:inline-block font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
            ATELIER MOTO · NO. 01
          </span>
          {page === 'studio' && (
            <button
              id="btn-reset"
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-sm font-medium transition-colors duration-120 ease-out hover:border-light-primary hover:bg-light-surface-container-low whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              Reset
            </button>
          )}
        </div>
      </header>

      {page === 'studio' ? (
        <>
          {/* Main Interactive Helmet Stage */}
          <main className="flex-1 flex flex-col items-center justify-center py-gutter-lg md:py-gutter-xl">
            <div className="w-full grid grid-cols-1 md:grid-cols-12 items-center gap-gutter-lg md:gap-gutter-md relative">
              {/* Left Callouts: Logo (top) & Material (bottom) */}
              <div className="order-2 md:order-1 md:col-span-3 flex flex-row md:flex-col justify-center md:justify-between items-center md:items-end gap-gutter-md md:gap-section">
                <div className="relative flex items-center gap-gutter-sm">
                  <button
                    id="trigger-logo"
                    type="button"
                    aria-expanded={activePanel === 'logo'}
                    onClick={() => togglePanel('logo')}
                    className={calloutButtonClass('logo')}
                  >
                    <span
                      className="material-symbols-outlined text-title-md"
                      aria-hidden="true"
                    >
                      verified
                    </span>
                    <span>Logo</span>
                  </button>
                  <span
                    className="hidden md:block w-12 h-px bg-light-outline-variant"
                    aria-hidden="true"
                  />
                </div>

                <div className="relative flex items-center gap-gutter-sm">
                  <button
                    id="trigger-material"
                    type="button"
                    aria-expanded={activePanel === 'material'}
                    onClick={() => togglePanel('material')}
                    className={calloutButtonClass('material')}
                  >
                    <span
                      className="material-symbols-outlined text-title-md"
                      aria-hidden="true"
                    >
                      texture
                    </span>
                    <span>Material</span>
                  </button>
                  <span
                    className="hidden md:block w-12 h-px bg-light-outline-variant"
                    aria-hidden="true"
                  />
                </div>
              </div>

              {/* Centerpiece: 3D Rotatable Interactive Helmet */}
              <div className="order-1 md:order-2 md:col-span-6 flex flex-col items-center justify-center relative">
                <HelmetStage
                  build={build}
                  angleIndex={angleIndex}
                  presetTriggerKey={presetTriggerKey}
                  onAngleChange={setAngleIndex}
                  onPresetSelect={handlePresetSelect}
                  onSelectZone={(panel) => setActivePanel(panel)}
                />

                <CustomizerDrawer
                  activePanel={activePanel}
                  build={build}
                  onSelectOption={handleSelectOption}
                  onMonogramChange={handleMonogramChange}
                  onClose={() => setActivePanel(null)}
                />
              </div>

              {/* Right Callouts: Color (top) & Visor (bottom) */}
              <div className="order-3 md:col-span-3 flex flex-row md:flex-col justify-center md:justify-between items-center md:items-start gap-gutter-md md:gap-section">
                <div className="relative flex items-center gap-gutter-sm">
                  <span
                    className="hidden md:block w-12 h-px bg-light-outline-variant"
                    aria-hidden="true"
                  />
                  <button
                    id="trigger-color"
                    type="button"
                    aria-expanded={activePanel === 'color'}
                    onClick={() => togglePanel('color')}
                    className={calloutButtonClass('color')}
                  >
                    <span
                      id="color-dot"
                      className="w-3.5 h-3.5 rounded-full border border-light-outline-variant shrink-0"
                      style={{ backgroundColor: colorObj.mid }}
                      aria-hidden="true"
                    />
                    <span>Color</span>
                  </button>
                </div>

                <div className="relative flex items-center gap-gutter-sm">
                  <span
                    className="hidden md:block w-12 h-px bg-light-outline-variant"
                    aria-hidden="true"
                  />
                  <button
                    id="trigger-visor"
                    type="button"
                    aria-expanded={activePanel === 'visor'}
                    onClick={() => togglePanel('visor')}
                    className={calloutButtonClass('visor')}
                  >
                    <span
                      className="material-symbols-outlined text-title-md"
                      aria-hidden="true"
                    >
                      visibility
                    </span>
                    <span>Visor</span>
                  </button>
                </div>
              </div>
            </div>
          </main>

          {/* Bottom Title & Concise Action */}
          <footer className="flex flex-col items-center text-center gap-gutter-md pt-gutter-md">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
              Build your own helmet
            </h1>

            <p
              id="build-summary"
              className="font-mono text-mono-sm text-light-on-surface-variant"
            >
              {`${colorObj.label} · ${matObj.label} · ${visorSummaryLabel} · ${logoSummaryLabel}`}
            </p>

            <div className="flex items-center gap-gutter-sm">
              <button
                id="btn-save-build"
                type="button"
                onClick={() => {
                  setActiveReservation(null);
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary px-gutter-xl py-gutter-sm font-label text-label-lg font-semibold transition-colors duration-120 ease-out hover:bg-light-primary-container active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
              >
                Reserve custom build
              </button>
            </div>
          </footer>

          <SpecificationModal
            isOpen={isModalOpen}
            build={build}
            reservation={activeReservation}
            onSizeChange={handleSizeChange}
            onConfirmReservation={handleConfirmReservation}
            onClose={() => setIsModalOpen(false)}
          />
        </>
      ) : (
        <>
          <BuildMaterialsPage />

          <footer className="flex items-center justify-between gap-gutter-md pt-gutter-md border-t border-light-outline-variant/60 font-mono text-mono-sm text-light-on-surface-variant">
            <span>ATELIER MOTO · BUILD JOURNEY</span>
            <button
              type="button"
              onClick={() => navigateTo('studio')}
              className="font-label text-label-sm font-medium text-light-on-surface hover:underline whitespace-nowrap"
            >
              Return to 3D Studio
            </button>
          </footer>
        </>
      )}
    </div>
  );
}
