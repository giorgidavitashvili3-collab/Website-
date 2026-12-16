import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BUILD_STAGES,
  BuildMaterialItem,
  BuildMaterialRecord,
  BuildStageId,
  deleteMaterialRecord,
  deleteSeededMaterial,
  formatFileSize,
  loadAllMaterials,
  loadSeededMaterials,
  readImageDimensions,
  saveMaterialRecord,
  stripFileExtension,
  updateSeededMaterial,
} from '../utils/materialsStore';

export const BuildMaterialsPage: React.FC = () => {
  const [items, setItems] = useState<BuildMaterialItem[]>([]);
  const [recordsMap, setRecordsMap] = useState<Record<string, BuildMaterialRecord>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [uploadStage, setUploadStage] = useState<BuildStageId>('design');
  const [filterStage, setFilterStage] = useState<BuildStageId | 'all'>('all');
  const [isDragActive, setIsDragActive] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [activeLightboxId, setActiveLightboxId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<Record<string, string>>({});

  // Load persisted materials from IndexedDB plus attached Build Journey materials
  useEffect(() => {
    let cancelled = false;
    loadAllMaterials().then((records) => {
      if (cancelled) return;
      const nextMap: Record<string, BuildMaterialRecord> = {};
      const uploadedItems: BuildMaterialItem[] = records.map((rec) => {
        nextMap[rec.id] = rec;
        const url = URL.createObjectURL(rec.blob);
        objectUrlsRef.current[rec.id] = url;
        return {
          id: rec.id,
          title: rec.title,
          stage: rec.stage,
          notes: rec.notes,
          fileName: rec.fileName,
          mimeType: rec.mimeType,
          fileSize: rec.fileSize,
          width: rec.width,
          height: rec.height,
          createdAt: rec.createdAt,
          previewUrl: url,
          isImage: rec.mimeType.startsWith('image/'),
          isSeeded: false,
        };
      });
      const seededItems = loadSeededMaterials();
      setRecordsMap(nextMap);
      setItems([...uploadedItems, ...seededItems]);
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
      Object.values(objectUrlsRef.current).forEach((url) =>
        URL.revokeObjectURL(url)
      );
      objectUrlsRef.current = {};
    };
  }, []);

  const ingestFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setUploadError(null);
      const addedItems: BuildMaterialItem[] = [];
      const addedRecords: Record<string, BuildMaterialRecord> = {};

      for (const file of files) {
        const isImage = file.type.startsWith('image/');
        const isPdf = file.type === 'application/pdf';
        if (!isImage && !isPdf) {
          setUploadError(
            'Unsupported file format. Please upload PNG, JPG, WebP, GIF, SVG, or PDF files.'
          );
          continue;
        }

        const id = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const dims = await readImageDimensions(file);
        const title =
          stripFileExtension(file.name) ||
          `Build Screenshot ${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`;

        const record: BuildMaterialRecord = {
          id,
          title,
          stage: uploadStage,
          notes: '',
          fileName: file.name || `${id}.png`,
          mimeType: file.type || 'image/png',
          fileSize: file.size,
          width: dims.width,
          height: dims.height,
          createdAt: new Date().toISOString(),
          blob: file,
        };

        await saveMaterialRecord(record);
        const previewUrl = URL.createObjectURL(file);
        objectUrlsRef.current[id] = previewUrl;
        addedRecords[id] = record;
        addedItems.push({
          id,
          title: record.title,
          stage: record.stage,
          notes: record.notes,
          fileName: record.fileName,
          mimeType: record.mimeType,
          fileSize: record.fileSize,
          width: record.width,
          height: record.height,
          createdAt: record.createdAt,
          previewUrl,
          isImage,
          isSeeded: false,
        });
      }

      if (addedItems.length > 0) {
        setRecordsMap((prev) => ({ ...prev, ...addedRecords }));
        setItems((prev) => [...addedItems, ...prev]);
        if (filterStage !== 'all' && filterStage !== uploadStage) {
          setFilterStage('all');
        }
      }
    },
    [uploadStage, filterStage]
  );

  // Support pasting screenshots directly from clipboard (Ctrl+V / Cmd+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      const clipFiles = e.clipboardData?.files;
      if (clipFiles && clipFiles.length > 0) {
        e.preventDefault();
        void ingestFiles(clipFiles);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [ingestFiles]);

  const handleUpdateItem = async (
    id: string,
    patch: Partial<Pick<BuildMaterialItem, 'title' | 'stage' | 'notes'>>
  ) => {
    const targetItem = items.find((i) => i.id === id);
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
    if (targetItem?.isSeeded) {
      updateSeededMaterial(id, patch);
      return;
    }
    const existing = recordsMap[id];
    if (existing) {
      const updated: BuildMaterialRecord = { ...existing, ...patch };
      setRecordsMap((prev) => ({ ...prev, [id]: updated }));
      await saveMaterialRecord(updated);
    }
  };

  const handleDeleteItem = async (id: string) => {
    const targetItem = items.find((i) => i.id === id);
    if (activeLightboxId === id) {
      setActiveLightboxId(null);
    }
    const url = objectUrlsRef.current[id];
    if (url) {
      URL.revokeObjectURL(url);
      delete objectUrlsRef.current[id];
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (targetItem?.isSeeded) {
      deleteSeededMaterial(id);
      return;
    }
    setRecordsMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    await deleteMaterialRecord(id);
  };

  const handleDownloadItem = (item: BuildMaterialItem) => {
    const a = document.createElement('a');
    a.href = item.previewUrl;
    a.download = item.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const filteredItems =
    filterStage === 'all'
      ? items
      : items.filter((item) => item.stage === filterStage);

  const activeLightboxIndex = activeLightboxId
    ? filteredItems.findIndex((i) => i.id === activeLightboxId)
    : -1;
  const activeLightboxItem =
    activeLightboxIndex >= 0 ? filteredItems[activeLightboxIndex] : null;

  // Lightbox keyboard navigation
  useEffect(() => {
    if (!activeLightboxItem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.key === 'Escape') {
        setActiveLightboxId(null);
      } else if (!isEditingText && e.key === 'ArrowLeft' && filteredItems.length > 1) {
        const prevIdx =
          (activeLightboxIndex - 1 + filteredItems.length) %
          filteredItems.length;
        setActiveLightboxId(filteredItems[prevIdx].id);
      } else if (!isEditingText && e.key === 'ArrowRight' && filteredItems.length > 1) {
        const nextIdx = (activeLightboxIndex + 1) % filteredItems.length;
        setActiveLightboxId(filteredItems[nextIdx].id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeLightboxItem, activeLightboxIndex, filteredItems]);

  const stageLabel = (stageId: BuildStageId) =>
    BUILD_STAGES.find((s) => s.id === stageId)?.label || stageId;

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  return (
    <main className="flex-1 flex flex-col gap-gutter-xl py-gutter-lg md:py-gutter-xl">
      {/* Editorial Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg pb-gutter-lg border-b border-light-outline-variant/60">
        <div className="max-w-2xl">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
            How this studio was built
          </h1>
          <p className="mt-gutter-sm font-body text-body-lg text-light-on-surface-variant">
            Upload screenshots, wireframe studies, 3D modeling captures, and
            process notes documenting the making of Atelier Moto.
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap shrink-0">
          <span>{items.length} {items.length === 1 ? 'material' : 'materials'}</span>
          <span aria-hidden="true">·</span>
          <span>Saved locally</span>
        </div>
      </section>

      {/* Upload Dropzone & Stage Selector */}
      <section aria-label="Upload build materials">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragActive(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragActive(false);
            if (e.dataTransfer.files?.length) {
              void ingestFiles(e.dataTransfer.files);
            }
          }}
          className={
            isDragActive
              ? 'rounded-lg bg-light-surface-container-low border-2 border-dashed border-light-primary p-gutter-xl transition-colors duration-120 ease-out'
              : 'rounded-lg bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-gutter-xl transition-colors duration-120 ease-out'
          }
        >
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg">
            <div className="flex items-start gap-gutter-md">
              <div className="w-11 h-11 rounded-full bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center shrink-0 text-light-on-surface">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  add_photo_alternate
                </span>
              </div>
              <div>
                <h2 className="font-title text-title-md font-semibold text-light-on-surface">
                  Add screenshots or process files
                </h2>
                <p className="mt-gutter-xs font-body text-body-md text-light-on-surface-variant">
                  Drag and drop images here, browse from your computer, or press{' '}
                  <span className="font-mono text-mono-sm text-light-on-surface">
                    Ctrl+V
                  </span>{' '}
                  to paste a screenshot directly from your clipboard.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
              <label htmlFor="upload-stage-select" className="sr-only">
                Default build stage for uploaded files
              </label>
              <select
                id="upload-stage-select"
                value={uploadStage}
                onChange={(e) => setUploadStage(e.target.value as BuildStageId)}
                className="rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-sm font-medium focus:border-light-primary focus:outline-none"
              >
                {BUILD_STAGES.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.label}
                  </option>
                ))}
              </select>

              <input
                ref={fileInputRef}
                id="material-file-input"
                type="file"
                multiple
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void ingestFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />

              <button
                id="btn-choose-files"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg font-semibold transition-colors duration-120 ease-out hover:bg-light-primary-container whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  upload_file
                </span>
                <span>Choose files</span>
              </button>
            </div>
          </div>

          {uploadError && (
            <p
              role="alert"
              className="mt-gutter-md font-body text-body-md text-light-error"
            >
              {uploadError}
            </p>
          )}
        </div>
      </section>

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div
          role="tablist"
          aria-label="Filter materials by build stage"
          className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filterStage === 'all'}
            onClick={() => setFilterStage('all')}
            className={
              filterStage === 'all'
                ? 'rounded-full bg-light-primary text-light-on-primary px-gutter-md py-gutter-xs font-label text-label-sm font-medium transition-colors duration-120 ease-out whitespace-nowrap shrink-0'
                : 'rounded-full text-light-on-surface-variant hover:text-light-on-surface px-gutter-md py-gutter-xs font-label text-label-sm font-medium transition-colors duration-120 ease-out whitespace-nowrap shrink-0'
            }
          >
            All ({items.length})
          </button>

          {BUILD_STAGES.map((stage) => {
            const count = items.filter((i) => i.stage === stage.id).length;
            const active = filterStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterStage(stage.id)}
                className={
                  active
                    ? 'rounded-full bg-light-primary text-light-on-primary px-gutter-md py-gutter-xs font-label text-label-sm font-medium transition-colors duration-120 ease-out whitespace-nowrap shrink-0'
                    : 'rounded-full text-light-on-surface-variant hover:text-light-on-surface px-gutter-md py-gutter-xs font-label text-label-sm font-medium transition-colors duration-120 ease-out whitespace-nowrap shrink-0'
                }
              >
                {stage.label} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Materials Gallery */}
      {isLoading ? (
        <div className="py-section text-center font-body text-body-md text-light-on-surface-variant">
          Loading saved materials...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center justify-center gap-gutter-sm min-h-[240px]">
          <span
            className="material-symbols-outlined text-headline-md text-light-on-surface-variant"
            aria-hidden="true"
          >
            photo_library
          </span>
          <h3 className="font-title text-title-md font-semibold text-light-on-surface">
            {items.length === 0
              ? 'No build screenshots uploaded yet'
              : 'No materials in this stage'}
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            {items.length === 0
              ? 'Upload your design mockups, 3D geometry iterations, or browser screenshots above to assemble your build archive.'
              : 'Select another stage filter or upload a new screenshot for this phase.'}
          </p>
        </div>
      ) : (
        <section
          aria-label="Uploaded build materials gallery"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg"
        >
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="group rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between transition-colors duration-120 ease-out hover:border-light-primary"
            >
              <div>
                {/* Media Preview */}
                <button
                  type="button"
                  onClick={() => setActiveLightboxId(item.id)}
                  aria-label={`Inspect ${item.title}`}
                  className="w-full aspect-[4/3] bg-light-surface-container-low overflow-hidden relative block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-light-primary"
                >
                  {item.isImage ? (
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-gutter-xs p-gutter-md text-light-on-surface-variant">
                      <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                        description
                      </span>
                      <span className="font-mono text-mono-sm truncate max-w-full">
                        {item.fileName}
                      </span>
                    </div>
                  )}
                </button>

                {/* Card Details */}
                <div className="p-gutter-md flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-xs font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    <span>{stageLabel(item.stage)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(item.createdAt)}</span>
                    {item.width && item.height && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.width}×{item.height}
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="font-title text-title-md font-semibold text-light-on-surface truncate">
                    {item.title}
                  </h3>

                  {item.notes ? (
                    <p className="font-body text-body-md text-light-on-surface-variant line-clamp-2">
                      {item.notes}
                    </p>
                  ) : (
                    <p className="font-body text-body-md text-light-on-surface-variant/70 italic">
                      Click inspect to add process notes
                    </p>
                  )}
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="px-gutter-md py-gutter-sm border-t border-light-outline-variant/60 flex items-center justify-between gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setActiveLightboxId(item.id)}
                  className="font-label text-label-sm font-medium text-light-on-surface hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary whitespace-nowrap"
                >
                  Inspect & edit
                </button>

                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => handleDownloadItem(item)}
                    aria-label={`Download ${item.title}`}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 ease-out"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      download
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteItem(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/50 transition-colors duration-120 ease-out"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      delete
                    </span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* High-Resolution Lightbox & Metadata Editor */}
      {activeLightboxItem && (
        <div
          id="material-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lightbox-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md md:p-gutter-xl bg-light-scrim/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveLightboxId(null);
          }}
        >
          <div className="w-full max-w-5xl max-h-[92vh] rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            {/* Media Viewport */}
            <div className="lg:col-span-8 bg-light-surface-container-low flex items-center justify-center relative min-h-[280px] max-h-[60vh] lg:max-h-[92vh] p-gutter-md">
              {activeLightboxItem.isImage ? (
                <img
                  src={activeLightboxItem.previewUrl}
                  alt={activeLightboxItem.title}
                  className="max-w-full max-h-full object-contain rounded-sm"
                />
              ) : (
                <iframe
                  title={activeLightboxItem.title}
                  src={activeLightboxItem.previewUrl}
                  className="w-full h-[60vh] rounded-sm border border-light-outline-variant bg-white"
                />
              )}

              {filteredItems.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous material"
                    onClick={() => {
                      const prevIdx =
                        (activeLightboxIndex - 1 + filteredItems.length) %
                        filteredItems.length;
                      setActiveLightboxId(filteredItems[prevIdx].id);
                    }}
                    className="absolute left-gutter-md top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center hover:border-light-primary transition-colors duration-120 ease-out"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      chevron_left
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Next material"
                    onClick={() => {
                      const nextIdx =
                        (activeLightboxIndex + 1) % filteredItems.length;
                      setActiveLightboxId(filteredItems[nextIdx].id);
                    }}
                    className="absolute right-gutter-md top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center hover:border-light-primary transition-colors duration-120 ease-out"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      chevron_right
                    </span>
                  </button>
                </>
              )}
            </div>

            {/* Metadata & Notes Sidebar */}
            <div className="lg:col-span-4 p-gutter-lg flex flex-col justify-between gap-gutter-md border-t lg:border-t-0 lg:border-l border-light-outline-variant overflow-y-auto">
              <div className="flex flex-col gap-gutter-md">
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div>
                    <h2
                      id="lightbox-title"
                      className="font-headline text-headline-md text-light-on-surface"
                    >
                      Material Details
                    </h2>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {formatFileSize(activeLightboxItem.fileSize)}
                      {activeLightboxItem.width && activeLightboxItem.height
                        ? ` · ${activeLightboxItem.width}×${activeLightboxItem.height}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveLightboxId(null)}
                    aria-label="Close material inspector"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      close
                    </span>
                  </button>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-material-title"
                    className="font-label text-label-sm font-medium text-light-on-surface-variant"
                  >
                    Title
                  </label>
                  <input
                    id="edit-material-title"
                    type="text"
                    value={activeLightboxItem.title}
                    onChange={(e) =>
                      void handleUpdateItem(activeLightboxItem.id, {
                        title: e.target.value,
                      })
                    }
                    className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-material-stage"
                    className="font-label text-label-sm font-medium text-light-on-surface-variant"
                  >
                    Build Stage
                  </label>
                  <select
                    id="edit-material-stage"
                    value={activeLightboxItem.stage}
                    onChange={(e) =>
                      void handleUpdateItem(activeLightboxItem.id, {
                        stage: e.target.value as BuildStageId,
                      })
                    }
                    className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  >
                    {BUILD_STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-material-notes"
                    className="font-label text-label-sm font-medium text-light-on-surface-variant"
                  >
                    How it was built
                  </label>
                  <textarea
                    id="edit-material-notes"
                    rows={5}
                    value={activeLightboxItem.notes}
                    onChange={(e) =>
                      void handleUpdateItem(activeLightboxItem.id, {
                        notes: e.target.value,
                      })
                    }
                    placeholder="Describe the design decision, shader tweak, or layout iteration shown in this screenshot..."
                    className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-y"
                  />
                </div>
              </div>

              <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => void handleDeleteItem(activeLightboxItem.id)}
                  className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-lowest text-light-error border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-sm font-medium hover:border-light-error transition-colors duration-120 ease-out"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    delete
                  </span>
                  <span>Remove</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadItem(activeLightboxItem)}
                  className="inline-flex items-center gap-gutter-xs rounded-full bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm font-label text-label-sm font-medium hover:bg-light-primary-container transition-colors duration-120 ease-out"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    download
                  </span>
                  <span>Download</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
