import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { ComponentPalette } from './components/ComponentPalette';
import { DecalGridSlicerModal } from './components/DecalGridSlicerModal';
import { GalleryPage } from './components/GalleryPage';
import { InspectorPanel } from './components/InspectorPanel';
import { LandingPage } from './components/LandingPage';
import { McpModal } from './components/McpModal';
import { PlayPage, PlayRuntimeSnapshot } from './components/PlayPage';
import { PlayfieldCanvas } from './components/PlayfieldCanvas';
import { AppPage, TopBar } from './components/TopBar';
import {
  PRESET_TABLES,
  createDefaultElement,
  createDefaultTrigger,
  ensureShooterLaneElements,
  nextElementId,
} from './data/presets';
import {
  SHOOTER_DIVIDER_X,
  createInitialRuntime,
  releasePlunger,
  spawnTestBallAt,
  stepPhysics,
  triggerNudge,
} from './physics/engine';
import {
  DecalLibraryItem,
  ElementType,
  GameRuntime,
  PhysicsSettings,
  PlayfieldDecal,
  SoundLibraryItem,
  TableConfig,
  TableElement,
  TriggerBuiltinSound,
  TriggerComponent,
} from './types/pinball';
import {
  createDecalFromLibraryItem,
  createDecalId,
  processUploadedDecalFile,
} from './utils/decals';
import {
  SOUND_LIBRARY_STORAGE_KEY,
  loadSoundLibraryFromStorage,
  processUploadedAudioFile,
  saveSoundLibraryToStorage,
} from './utils/sounds';

const SAVED_TABLES_KEY = 'pinball_foundry_saved_tables_v1';
const HIGH_SCORES_KEY = 'pinball_foundry_high_scores_v1';
const DECAL_LIBRARY_KEY = 'pinball_foundry_decal_library_v1';
const SOUND_LIBRARY_KEY = SOUND_LIBRARY_STORAGE_KEY;

function cloneTable(t: TableConfig): TableConfig {
  return ensureShooterLaneElements(JSON.parse(JSON.stringify(t)) as TableConfig);
}

function mirrorElementAcrossCenter(el: TableElement): TableElement {
  const center = (18 + SHOOTER_DIVIDER_X) / 2; // 243
  const copy = JSON.parse(JSON.stringify(el)) as TableElement;
  copy.id = nextElementId(el.type);

  if (copy.type === 'wall') {
    copy.x1 = Math.round(2 * center - copy.x1);
    copy.x2 = Math.round(2 * center - copy.x2);
    if (copy.controlPoints) {
      copy.controlPoints = copy.controlPoints.map((pt) => ({
        x: Math.round(2 * center - pt.x),
        y: pt.y,
      }));
    }
  } else if (copy.type === 'slingshot') {
    copy.x1 = Math.round(2 * center - copy.x1);
    copy.x2 = Math.round(2 * center - copy.x2);
    copy.x3 = Math.round(2 * center - copy.x3);
  } else if (copy.type === 'flipper') {
    copy.x = Math.round(2 * center - copy.x);
    copy.side = copy.side === 'left' ? 'right' : 'left';
    copy.restAngle = 180 - copy.restAngle;
    copy.activeAngle = 180 - copy.activeAngle;
  } else {
    copy.x = Math.round(2 * center - copy.x);
    if (copy.type === 'saucer') {
      copy.ejectAngle = 180 - copy.ejectAngle;
    } else if (
      copy.type === 'target' ||
      copy.type === 'spinner' ||
      copy.type === 'booster'
    ) {
      copy.angle = copy.type === 'booster' ? 180 - copy.angle : -copy.angle;
    } else if (copy.type === 'rollover' && copy.angle) {
      copy.angle = -copy.angle;
    }
  }
  return copy;
}

function parseHashPage(): AppPage {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash
    .replace(/^#\/?/, '')
    .split('?')[0]
    .toLowerCase();
  if (hash === 'gallery') return 'gallery';
  if (hash === 'play') return 'play';
  if (hash === 'editor') return 'editor';
  return 'landing';
}

function pageToHash(page: AppPage): string {
  return page === 'landing' ? '#/' : `#/${page}`;
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>(() => parseHashPage());
  const mode: 'edit' | 'play' = activePage === 'play' ? 'play' : 'edit';
  const [table, setTable] = useState<TableConfig>(() =>
    cloneTable(PRESET_TABLES[0])
  );
  const [history, setHistory] = useState<TableConfig[]>([]);
  const [future, setFuture] = useState<TableConfig[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDecalId, setSelectedDecalId] = useState<string | null>(null);
  const [selectedTriggerId, setSelectedTriggerId] = useState<string | null>(null);
  const [pickingTriggerActionId, setPickingTriggerActionId] = useState<
    string | null
  >(null);
  const [placingType, setPlacingType] = useState<ElementType | null>(null);
  const [gridSnap, setGridSnap] = useState(true);
  const [practiceMode, setPracticeMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [showGridSlicer, setShowGridSlicer] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  // Responsive panel state for iPad (2-col tabbed) & mobile (3-tab)
  const [tabletRightTab, setTabletRightTab] = useState<'primary' | 'secondary'>(
    'secondary'
  );
  const [mobileView, setMobileView] = useState<'table' | 'parts' | 'inspector'>(
    'table'
  );

  const [savedTables, setSavedTables] = useState<TableConfig[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_TABLES_KEY);
      if (!raw) return [];
      return (JSON.parse(raw) as TableConfig[]).map((t) =>
        ensureShooterLaneElements(t)
      );
    } catch {
      return [];
    }
  });

  const [highScores, setHighScores] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(HIGH_SCORES_KEY);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });
  const highScoresRef = useRef(highScores);
  highScoresRef.current = highScores;

  const [decalLibrary, setDecalLibrary] = useState<DecalLibraryItem[]>(() => {
    try {
      const raw = localStorage.getItem(DECAL_LIBRARY_KEY);
      return raw ? (JSON.parse(raw) as DecalLibraryItem[]) : [];
    } catch {
      return [];
    }
  });

  const [soundLibrary, setSoundLibrary] = useState<SoundLibraryItem[]>(() => {
    try {
      const raw = localStorage.getItem(SOUND_LIBRARY_KEY);
      return raw ? (JSON.parse(raw) as SoundLibraryItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let active = true;
    loadSoundLibraryFromStorage().then((items) => {
      if (active && items.length > 0) {
        setSoundLibrary((prev) => (prev.length === 0 ? items : prev));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    for (const s of soundLibrary) {
      soundEngine.preloadCustomSound(s.src);
    }
  }, [soundLibrary]);

  const handleUploadSoundFile = useCallback(async (file: File) => {
    try {
      soundEngine.unlock();
      const item = await processUploadedAudioFile(file);
      soundEngine.preloadCustomSound(item.src);
      setSoundLibrary((prev) => {
        const next = [item, ...prev].slice(0, 50);
        void saveSoundLibraryToStorage(next);
        return next;
      });
      showToast(`Loaded sound "${item.name}"`);
    } catch {
      showToast('Failed to load audio file');
    }
  }, [showToast]);

  const handleDeleteSoundItem = useCallback((id: string) => {
    setSoundLibrary((prev) => {
      const next = prev.filter((s) => s.id !== id);
      void saveSoundLibraryToStorage(next);
      return next;
    });
    showToast('Removed sound from library');
  }, [showToast]);

  const handlePlaySoundItem = useCallback((src: string) => {
    soundEngine.unlock();
    void soundEngine.playCustomSound(src);
  }, []);

  const runtimeRef = useRef<GameRuntime | null>(null);
  const [runtimeSnapshot, setRuntimeSnapshot] =
    useState<PlayRuntimeSnapshot | null>(null);



  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Two-way live sync between browser editor and server MCP workspace
  const clientIdRef = useRef<string>(
    `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  );
  const serverVersionRef = useRef<number>(0);
  const skipNextSyncRef = useRef<boolean>(false);

  useEffect(() => {
    const es = new EventSource('/api/table/events');
    const onTableEvent = (ev: MessageEvent) => {
      try {
        const snap = JSON.parse(ev.data) as {
          version?: number;
          table?: TableConfig;
          savedTables?: TableConfig[];
          soundLibrary?: SoundLibraryItem[];
          sourceClientId?: string;
        };
        if (
          typeof snap.version === 'number' &&
          snap.version > serverVersionRef.current
        ) {
          serverVersionRef.current = snap.version;
        }
        if (
          snap.table &&
          snap.sourceClientId !== clientIdRef.current &&
          snap.version !== 1
        ) {
          skipNextSyncRef.current = true;
          setTable(snap.table);
          if (Array.isArray(snap.savedTables) && snap.savedTables.length > 0) {
            setSavedTables(snap.savedTables);
          }
          if (Array.isArray(snap.soundLibrary)) {
            setSoundLibrary(snap.soundLibrary);
            void saveSoundLibraryToStorage(snap.soundLibrary);
          }
          showToast(`Updated via MCP agent: "${snap.table.name}"`);
        }
      } catch {
        // ignore malformed SSE message
      }
    };
    es.addEventListener('table', onTableEvent);
    return () => {
      es.removeEventListener('table', onTableEvent);
      es.close();
    };
  }, [showToast]);

  useEffect(() => {
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetch('/api/table/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          table,
          savedTables,
          decalLibrary,
          soundLibrary,
          clientId: clientIdRef.current,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res && typeof res.version === 'number') {
            serverVersionRef.current = res.version;
          }
        })
        .catch(() => {
          // ignore network errors when offline
        });
    }, 180);
    return () => clearTimeout(timer);
  }, [table, savedTables, decalLibrary, soundLibrary]);

  const commitTableChange = useCallback(
    (updater: (prev: TableConfig) => TableConfig) => {
      setTable((prev) => {
        setHistory((h) => [...h.slice(-29), cloneTable(prev)]);
        setFuture([]);
        return updater(prev);
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setTable((curr) => {
        setFuture((f) => [...f, cloneTable(curr)]);
        return previous;
      });
      return h.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[f.length - 1];
      setTable((curr) => {
        setHistory((h) => [...h, cloneTable(curr)]);
        return next;
      });
      return f.slice(0, -1);
    });
  }, []);

  const syncSnapshot = useCallback((rt: GameRuntime) => {
    setRuntimeSnapshot({
      score: rt.score,
      highScore: rt.highScore,
      ballNumber: rt.ballNumber,
      maxBalls: rt.maxBalls,
      multiplier: rt.multiplier,
      scoreMultiplierValue: rt.scoreMultiplierValue,
      scoreMultiplierTimer: rt.scoreMultiplierTimer,
      comboCount: rt.comboCount,
      practiceMode: rt.practiceMode,
      gameOver: rt.gameOver,
      tilted: rt.tilted,
      tiltMeter: rt.tiltMeter,
      plungerPull: rt.plungerPull,
      plungerCharging: rt.plungerCharging,
      leftFlipperPressed: rt.leftFlipperPressed,
      rightFlipperPressed: rt.rightFlipperPressed,
      lastEventText: rt.lastEventText,
    });
  }, []);

  const startPlaySession = useCallback(
    (targetTable: TableConfig, practice: boolean) => {
      keyboardLeftKeysRef.current.clear();
      keyboardRightKeysRef.current.clear();
      pointerLeftRef.current = false;
      pointerRightRef.current = false;
      const existingHigh = highScoresRef.current[targetTable.id] || 0;
      const rt = createInitialRuntime(targetTable, existingHigh, practice);
      runtimeRef.current = rt;
      syncSnapshot(rt);
    },
    [syncSnapshot]
  );

  const navigateToPage = useCallback(
    (nextPage: AppPage, overrideTable?: TableConfig) => {
      const targetTable = overrideTable ?? table;
      if (activePage === 'play' && nextPage !== 'play') {
        keyboardLeftKeysRef.current.clear();
        keyboardRightKeysRef.current.clear();
        pointerLeftRef.current = false;
        pointerRightRef.current = false;
        runtimeRef.current = null;
        setRuntimeSnapshot(null);
      }

      if (nextPage === 'play') {
        soundEngine.unlock();
        for (const s of soundLibrary) {
          soundEngine.preloadCustomSound(s.src);
        }
        setPlacingType(null);
        setSelectedId(null);
        setSelectedDecalId(null);
        setSelectedTriggerId(null);
        setPickingTriggerActionId(null);
        startPlaySession(targetTable, practiceMode);
      }

      if (nextPage === 'editor') {
        setMobileView('table');
      }

      setActivePage(nextPage);
      const nextHash = pageToHash(nextPage);
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
    },
    [activePage, practiceMode, soundLibrary, startPlaySession, table]
  );

  // Sync browser back/forward buttons & direct #/play entry
  useEffect(() => {
    const onHashChange = () => {
      const targetPage = parseHashPage();
      if (targetPage !== 'play') {
        keyboardLeftKeysRef.current.clear();
        keyboardRightKeysRef.current.clear();
        pointerLeftRef.current = false;
        pointerRightRef.current = false;
        runtimeRef.current = null;
        setRuntimeSnapshot(null);
      } else if (!runtimeRef.current) {
        startPlaySession(table, practiceMode);
      }
      setActivePage(targetPage);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [practiceMode, startPlaySession, table]);

  useEffect(() => {
    if (activePage === 'play' && !runtimeRef.current) {
      startPlaySession(table, practiceMode);
    }
  }, [activePage, practiceMode, startPlaySession, table]);

  // Physics loop in Play Page
  useEffect(() => {
    if (activePage !== 'play') return;

    let lastTime = performance.now();
    let uiTimer = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const rt = runtimeRef.current;
      if (rt) {
        stepPhysics(rt, table, dt, soundLibrary);
        uiTimer += dt;
        if (uiTimer >= 0.04) {
          uiTimer = 0;
          syncSnapshot(rt);

          const currentHighs = highScoresRef.current;
          const storedHigh = currentHighs[table.id] || 0;
          if (rt.highScore > storedHigh) {
            const nextHighs = { ...currentHighs, [table.id]: rt.highScore };
            highScoresRef.current = nextHighs;
            setHighScores(nextHighs);
            try {
              localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(nextHighs));
            } catch {
              // ignore storage quota errors
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activePage, soundLibrary, syncSnapshot, table]);

  const handlePlayTable = useCallback(
    (targetTable: TableConfig) => {
      const cloned = cloneTable(targetTable);
      setTable(cloned);
      setHistory([]);
      setFuture([]);
      setSelectedId(null);
      setSelectedDecalId(null);
      setSelectedTriggerId(null);
      setPickingTriggerActionId(null);
      setPlacingType(null);
      navigateToPage('play', cloned);
    },
    [navigateToPage]
  );

  const handleEditTable = useCallback(
    (targetTable: TableConfig) => {
      const cloned = cloneTable(targetTable);
      setTable(cloned);
      setHistory([]);
      setFuture([]);
      setSelectedId(null);
      setSelectedDecalId(null);
      setSelectedTriggerId(null);
      setPickingTriggerActionId(null);
      setPlacingType(null);
      navigateToPage('editor', cloned);
    },
    [navigateToPage]
  );

  const handleCreateNewTable = useCallback(() => {
    const blank =
      PRESET_TABLES.find((p) => p.id === 'preset-blank-workbench') ??
      PRESET_TABLES[PRESET_TABLES.length - 1];
    handleEditTable(blank);
  }, [handleEditTable]);

  const handleSelectElement = (id: string | null) => {
    setSelectedId(id);
    setPickingTriggerActionId(null);
    if (id) {
      setSelectedDecalId(null);
      setSelectedTriggerId(null);
      setTabletRightTab('secondary');
    } else {
      setSelectedTriggerId(null);
    }
  };

  const handleSelectDecal = (id: string | null) => {
    setSelectedDecalId(id);
    setPickingTriggerActionId(null);
    if (id) {
      setSelectedId(null);
      setSelectedTriggerId(null);
      setPlacingType(null);
      setTabletRightTab('secondary');
    }
  };

  const handleSelectTrigger = useCallback((id: string | null) => {
    setSelectedTriggerId(id);
    setPickingTriggerActionId(null);
    if (id) {
      setSelectedId(null);
      setSelectedDecalId(null);
      setPlacingType(null);
      setTabletRightTab('secondary');
    }
  }, []);

  const handleAddTrigger = useCallback(() => {
    const nextName = `Trigger ${(table.triggers?.length ?? 0) + 1}`;
    const trigger = createDefaultTrigger(nextName);
    commitTableChange((prev) => ({
      ...prev,
      triggers: [...(prev.triggers ?? []), trigger],
    }));
    setSelectedId(null);
    setSelectedDecalId(null);
    setPlacingType(null);
    setPickingTriggerActionId(null);
    setSelectedTriggerId(trigger.id);
    setTabletRightTab('secondary');
    setMobileView('inspector');
    showToast(`Created "${trigger.name}"`);
  }, [commitTableChange, showToast, table.triggers]);

  const handleCreateAndLinkTrigger = useCallback(
    (onCreated: (triggerId: string) => void) => {
      const nextName = `Trigger ${(table.triggers?.length ?? 0) + 1}`;
      const trigger = createDefaultTrigger(nextName);
      commitTableChange((prev) => ({
        ...prev,
        triggers: [...(prev.triggers ?? []), trigger],
      }));
      onCreated(trigger.id);
      showToast(`Created & linked "${trigger.name}"`);
    },
    [commitTableChange, showToast, table.triggers]
  );

  const handleUpdateTrigger = useCallback(
    (updated: TriggerComponent) => {
      commitTableChange((prev) => ({
        ...prev,
        triggers: (prev.triggers ?? []).map((t) =>
          t.id === updated.id ? updated : t
        ),
      }));
    },
    [commitTableChange]
  );

  const handleDuplicateTrigger = useCallback(
    (id: string) => {
      const target = (table.triggers ?? []).find((t) => t.id === id);
      if (!target) return;
      const copy = JSON.parse(JSON.stringify(target)) as TriggerComponent;
      copy.id = nextElementId('trigger');
      copy.name = `${target.name} Copy`.slice(0, 32);
      copy.actions = copy.actions.map((a) => ({
        ...a,
        id: nextElementId('act'),
      }));
      commitTableChange((prev) => ({
        ...prev,
        triggers: [...(prev.triggers ?? []), copy],
      }));
      setSelectedTriggerId(copy.id);
      setPickingTriggerActionId(null);
    },
    [commitTableChange, table.triggers]
  );

  const handleDeleteTrigger = useCallback(
    (id: string) => {
      commitTableChange((prev) => ({
        ...prev,
        triggers: (prev.triggers ?? []).filter((t) => t.id !== id),
        elements: prev.elements.map((el) => {
          const hasTrigger = el.triggerId === id;
          const hasGroupTrigger =
            el.type === 'rollover' && el.groupTriggerId === id;
          if (!hasTrigger && !hasGroupTrigger) return el;
          const copy = { ...el };
          if (hasTrigger) delete copy.triggerId;
          if (copy.type === 'rollover' && hasGroupTrigger) {
            delete copy.groupTriggerId;
          }
          return copy;
        }),
      }));
      if (selectedTriggerId === id) {
        setSelectedTriggerId(null);
        setPickingTriggerActionId(null);
      }
    },
    [commitTableChange, selectedTriggerId]
  );

  const handlePickTriggerLocation = useCallback(
    (x: number, y: number) => {
      if (!selectedTriggerId || !pickingTriggerActionId) return;
      commitTableChange((prev) => ({
        ...prev,
        triggers: (prev.triggers ?? []).map((tr) =>
          tr.id !== selectedTriggerId
            ? tr
            : {
                ...tr,
                actions: tr.actions.map((act) =>
                  act.id === pickingTriggerActionId && act.type === 'add_ball'
                    ? { ...act, x, y }
                    : act
                ),
              }
        ),
      }));
      setPickingTriggerActionId(null);
      showToast(`Ball spawn set at (${x}, ${y})`);
    },
    [commitTableChange, pickingTriggerActionId, selectedTriggerId, showToast]
  );

  const handlePlaceElement = (el: TableElement) => {
    commitTableChange((prev) => ({
      ...prev,
      elements: [...prev.elements, el],
    }));
    setSelectedId(el.id);
    setSelectedDecalId(null);
    setSelectedTriggerId(null);
    setPickingTriggerActionId(null);
  };

  const handleQuickAddElement = (type: ElementType) => {
    const jitter = () => Math.round((Math.random() - 0.5) * 40);
    const el = createDefaultElement(type, 240 + jitter(), 360 + jitter());
    handlePlaceElement(el);
    setPlacingType(null);
    setMobileView('table');
  };

  const handleUploadDecalFile = async (
    file: File,
    x = 243,
    y = 410
  ) => {
    try {
      const { libraryItem, decal } = await processUploadedDecalFile(file, x, y);
      setDecalLibrary((prev) => {
        const next = [
          libraryItem,
          ...prev.filter((item) => item.src !== libraryItem.src),
        ];
        try {
          localStorage.setItem(DECAL_LIBRARY_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
      commitTableChange((prev) => ({
        ...prev,
        decals: [...(prev.decals ?? []), decal],
      }));
      setSelectedId(null);
      setSelectedDecalId(decal.id);
      setPlacingType(null);
      setTabletRightTab('secondary');
      setMobileView('table');
      showToast(`Saved "${libraryItem.name}" to library & placed`);
    } catch {
      showToast('Could not load image file');
    }
  };

  const handleStampLibraryDecal = (item: DecalLibraryItem) => {
    const existingCount = (table.decals ?? []).length;
    const offset = (existingCount % 5) * 16 - 32;
    const decal = createDecalFromLibraryItem(item, 243 + offset, 410 + offset);
    commitTableChange((prev) => ({
      ...prev,
      decals: [...(prev.decals ?? []), decal],
    }));
    setSelectedId(null);
    setSelectedDecalId(decal.id);
    setPlacingType(null);
    setTabletRightTab('secondary');
    setMobileView('table');
  };

  const handleDeleteLibraryDecal = (id: string) => {
    setDecalLibrary((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem(DECAL_LIBRARY_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleSaveSlicedDecals = (
    items: DecalLibraryItem[],
    cols: number,
    rows: number,
    placeOnTable: boolean
  ) => {
    setDecalLibrary((prev) => {
      const next = [...items, ...prev];
      try {
        localStorage.setItem(DECAL_LIBRARY_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });

    if (placeOnTable && items.length > 0) {
      const sample = items[0];
      const maxSpanW = 390;
      const maxSpanH = 540;
      const stepX = Math.min(sample.width + 6, Math.floor(maxSpanW / Math.max(1, cols)));
      const stepY = Math.min(sample.height + 6, Math.floor(maxSpanH / Math.max(1, rows)));
      const scaleFit = Math.min(1, stepX / sample.width, stepY / sample.height);
      const tileW = Math.max(28, Math.round(sample.width * scaleFit));
      const tileH = Math.max(28, Math.round(sample.height * scaleFit));

      const startX = 243 - ((cols - 1) * stepX) / 2;
      const startY = 380 - ((rows - 1) * stepY) / 2;

      const placed: PlayfieldDecal[] = items.map((item, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const decal = createDecalFromLibraryItem(
          item,
          Math.round(startX + c * stepX),
          Math.round(startY + r * stepY)
        );
        decal.width = tileW;
        decal.height = tileH;
        return decal;
      });

      commitTableChange((prev) => ({
        ...prev,
        decals: [...(prev.decals ?? []), ...placed],
      }));
      setSelectedId(null);
      setSelectedDecalId(placed[0].id);
      setPlacingType(null);
      setMobileView('table');
      showToast(`Sliced & placed ${items.length} decals (${cols}×${rows})`);
    } else {
      showToast(`Saved ${items.length} sliced decals to library (${cols}×${rows})`);
    }
  };

  const dragStartSnapshotRef = useRef<TableConfig | null>(null);
  const handleUpdateElementLive = (
    updated: TableElement,
    commitHistory: boolean
  ) => {
    if (!commitHistory) {
      if (!dragStartSnapshotRef.current) {
        dragStartSnapshotRef.current = cloneTable(table);
      }
      setTable((prev) => ({
        ...prev,
        elements: prev.elements.map((el) =>
          el.id === updated.id ? updated : el
        ),
      }));
    } else {
      if (dragStartSnapshotRef.current) {
        const snap = dragStartSnapshotRef.current;
        setHistory((h) => [...h.slice(-29), snap]);
        setFuture([]);
        dragStartSnapshotRef.current = null;
      }
      setTable((prev) => ({
        ...prev,
        elements: prev.elements.map((el) =>
          el.id === updated.id ? updated : el
        ),
      }));
    }
  };

  const handleUpdateDecalLive = (
    updated: PlayfieldDecal,
    commitHistory: boolean
  ) => {
    if (!commitHistory) {
      if (!dragStartSnapshotRef.current) {
        dragStartSnapshotRef.current = cloneTable(table);
      }
      setTable((prev) => ({
        ...prev,
        decals: (prev.decals ?? []).map((d) =>
          d.id === updated.id ? updated : d
        ),
      }));
    } else {
      if (dragStartSnapshotRef.current) {
        const snap = dragStartSnapshotRef.current;
        setHistory((h) => [...h.slice(-29), snap]);
        setFuture([]);
        dragStartSnapshotRef.current = null;
      }
      setTable((prev) => ({
        ...prev,
        decals: (prev.decals ?? []).map((d) =>
          d.id === updated.id ? updated : d
        ),
      }));
    }
  };

  const handleUpdateDecalFromInspector = (updated: PlayfieldDecal) => {
    commitTableChange((prev) => ({
      ...prev,
      decals: (prev.decals ?? []).map((d) =>
        d.id === updated.id ? updated : d
      ),
    }));
  };

  const handleReorderDecal = (id: string, dir: 'up' | 'down') => {
    commitTableChange((prev) => {
      const list = [...(prev.decals ?? [])];
      const idx = list.findIndex((d) => d.id === id);
      if (idx === -1) return prev;
      const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= list.length) return prev;
      [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
      return { ...prev, decals: list };
    });
  };

  const handleDuplicateDecal = useCallback(
    (id: string) => {
      const target = (table.decals ?? []).find((d) => d.id === id);
      if (!target) return;
      const copy: PlayfieldDecal = {
        ...target,
        id: createDecalId(),
        x: target.x + 18,
        y: target.y + 18,
      };
      commitTableChange((prev) => ({
        ...prev,
        decals: [...(prev.decals ?? []), copy],
      }));
      setSelectedDecalId(copy.id);
    },
    [commitTableChange, table.decals]
  );

  const handleDeleteDecal = useCallback(
    (id: string) => {
      commitTableChange((prev) => ({
        ...prev,
        decals: (prev.decals ?? []).filter((d) => d.id !== id),
      }));
      if (selectedDecalId === id) setSelectedDecalId(null);
    },
    [commitTableChange, selectedDecalId]
  );

  const handleToggleDecalLock = useCallback(
    (id: string) => {
      commitTableChange((prev) => ({
        ...prev,
        decals: (prev.decals ?? []).map((d) =>
          d.id === id ? { ...d, locked: !d.locked } : d
        ),
      }));
    },
    [commitTableChange]
  );

  const handleUpdateElementFromInspector = (updated: TableElement) => {
    commitTableChange((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        el.id === updated.id ? updated : el
      ),
    }));
  };

  const handleDuplicateElement = useCallback(
    (id: string) => {
      const target = table.elements.find((e) => e.id === id);
      if (!target) return;
      const copy = JSON.parse(JSON.stringify(target)) as TableElement;
      copy.id = nextElementId(copy.type);
      if (copy.type === 'wall') {
        copy.x1 += 16;
        copy.y1 += 16;
        copy.x2 += 16;
        copy.y2 += 16;
        if (copy.controlPoints) {
          copy.controlPoints = copy.controlPoints.map((pt) => ({
            x: pt.x + 16,
            y: pt.y + 16,
          }));
        }
      } else if (copy.type === 'slingshot') {
        copy.x1 += 16;
        copy.y1 += 16;
        copy.x2 += 16;
        copy.y2 += 16;
        copy.x3 += 16;
        copy.y3 += 16;
      } else {
        copy.x += 16;
        copy.y += 16;
      }
      handlePlaceElement(copy);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table.elements]
  );

  const handleMirrorElement = (id: string) => {
    const target = table.elements.find((e) => e.id === id);
    if (!target) return;
    const mirrored = mirrorElementAcrossCenter(target);
    handlePlaceElement(mirrored);
  };

  const handleDeleteElement = useCallback(
    (id: string) => {
      commitTableChange((prev) => ({
        ...prev,
        elements: prev.elements.filter((e) => e.id !== id),
      }));
      if (selectedId === id) setSelectedId(null);
    },
    [commitTableChange, selectedId]
  );

  const handleClearPlayfield = () => {
    commitTableChange((prev) => ({
      ...prev,
      elements: prev.elements.filter((el) => {
        if (el.type === 'flipper' && el.y > 700) return true;
        if (el.type === 'wall' && el.y1 > 600 && el.y2 > 600) return true;
        if (el.id === 'wall-shooter-divider' || el.id === 'wall-shooter-gate')
          return true;
        return false;
      }),
    }));
    setSelectedId(null);
    showToast('Cleared upper playfield');
  };

  const handleSaveTable = () => {
    const customId = table.id.startsWith('custom-')
      ? table.id
      : `custom-${Date.now().toString(36)}`;
    const toSave: TableConfig = {
      ...cloneTable(table),
      id: customId,
      author: 'Custom Builder',
    };
    setTable(toSave);
    setSavedTables((prev) => {
      const exists = prev.some((t) => t.id === customId);
      const next = exists
        ? prev.map((t) => (t.id === customId ? toSave : t))
        : [toSave, ...prev];
      try {
        localStorage.setItem(SAVED_TABLES_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
    showToast(`Saved "${toSave.name}"`);
  };

  const handleLoadSavedTable = (saved: TableConfig) => {
    const cloned = cloneTable(saved);
    setTable(cloned);
    setHistory([]);
    setFuture([]);
    setSelectedId(null);
    setSelectedDecalId(null);
    setSelectedTriggerId(null);
    setPickingTriggerActionId(null);
    setMobileView('table');
    showToast(`Loaded "${cloned.name}"`);
  };

  const handleDeleteSavedTable = (id: string) => {
    setSavedTables((prev) => {
      const next = prev.filter((t) => t.id !== id);
      try {
        localStorage.setItem(SAVED_TABLES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(table, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${table.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pinball.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported table JSON');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as TableConfig;
      if (!parsed || !Array.isArray(parsed.elements) || !parsed.physics) {
        showToast('Invalid pinball table file');
        return;
      }
      const imported = ensureShooterLaneElements({
        ...parsed,
        id: `custom-${Date.now().toString(36)}`,
      });
      setTable(imported);
      setHistory([]);
      setFuture([]);
      setSelectedId(null);
      setSelectedDecalId(null);
      setSelectedTriggerId(null);
      setPickingTriggerActionId(null);
      showToast(`Imported "${imported.name}"`);
    } catch {
      showToast('Could not parse JSON file');
    }
  };

  // Track keyboard and pointer flipper inputs independently so neither can get stuck
  const keyboardLeftKeysRef = useRef<Set<string>>(new Set());
  const keyboardRightKeysRef = useRef<Set<string>>(new Set());
  const pointerLeftRef = useRef(false);
  const pointerRightRef = useRef(false);

  const playSideFlipperAudio = useCallback(
    (side: 'left' | 'right', pressed: boolean) => {
      soundEngine.unlock();
      if (pressed) {
        const customFlipper = table.elements.find(
          (el) => el.type === 'flipper' && el.side === side && el.customSoundId
        );
        if (customFlipper?.customSoundId) {
          const soundItem = soundLibrary.find(
            (s) => s.id === customFlipper.customSoundId
          );
          if (soundItem) {
            void soundEngine.playCustomSound(soundItem.src, () =>
              soundEngine.playFlipper(true)
            );
            return;
          }
        }
      }
      soundEngine.playFlipper(pressed);
    },
    [soundLibrary, table.elements]
  );

  const updateCombinedFlippers = useCallback(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    const nextLeft = pointerLeftRef.current || keyboardLeftKeysRef.current.size > 0;
    const nextRight =
      pointerRightRef.current || keyboardRightKeysRef.current.size > 0;

    if (rt.leftFlipperPressed !== nextLeft) {
      playSideFlipperAudio('left', nextLeft);
      rt.leftFlipperPressed = nextLeft;
    }
    if (rt.rightFlipperPressed !== nextRight) {
      playSideFlipperAudio('right', nextRight);
      rt.rightFlipperPressed = nextRight;
    }
    syncSnapshot(rt);
  }, [playSideFlipperAudio, syncSnapshot]);

  const handleLeftFlipper = useCallback(
    (pressed: boolean) => {
      pointerLeftRef.current = pressed;
      updateCombinedFlippers();
    },
    [updateCombinedFlippers]
  );

  const handleRightFlipper = useCallback(
    (pressed: boolean) => {
      pointerRightRef.current = pressed;
      updateCombinedFlippers();
    },
    [updateCombinedFlippers]
  );

  const handlePlungerHold = useCallback(
    (charging: boolean) => {
      if (!runtimeRef.current) return;
      if (charging) {
        runtimeRef.current.plungerCharging = true;
      } else {
        releasePlunger(runtimeRef.current, table);
      }
      syncSnapshot(runtimeRef.current);
    },
    [syncSnapshot, table]
  );

  const handleNudge = useCallback(() => {
    if (!runtimeRef.current) return;
    triggerNudge(runtimeRef.current, (Math.random() - 0.5) * 0.6, -1);
    syncSnapshot(runtimeRef.current);
  }, [syncSnapshot]);

  // Reset all held flipper/plunger inputs when switching modes or losing focus
  const releaseAllHeldControls = useCallback(() => {
    keyboardLeftKeysRef.current.clear();
    keyboardRightKeysRef.current.clear();
    pointerLeftRef.current = false;
    pointerRightRef.current = false;
    const rt = runtimeRef.current;
    if (rt) {
      rt.leftFlipperPressed = false;
      rt.rightFlipperPressed = false;
      if (rt.plungerCharging) {
        releasePlunger(rt, table);
      }
      syncSnapshot(rt);
    }
  }, [syncSnapshot, table]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (activePage === 'landing' || activePage === 'gallery') {
        return;
      }

      if (activePage === 'editor') {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
          e.preventDefault();
          handleRedo();
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
          if (selectedId) {
            e.preventDefault();
            handleDuplicateElement(selectedId);
            return;
          }
          if (selectedDecalId) {
            e.preventDefault();
            handleDuplicateDecal(selectedDecalId);
            return;
          }
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
          if (selectedId) {
            e.preventDefault();
            handleDeleteElement(selectedId);
            return;
          }
          if (selectedDecalId) {
            e.preventDefault();
            handleDeleteDecal(selectedDecalId);
            return;
          }
          if (selectedTriggerId) {
            e.preventDefault();
            handleDeleteTrigger(selectedTriggerId);
            return;
          }
        }
        if (e.key === 'Escape') {
          if (pickingTriggerActionId) {
            setPickingTriggerActionId(null);
          } else {
            setPlacingType(null);
            setSelectedId(null);
            setSelectedDecalId(null);
            setSelectedTriggerId(null);
          }
        }
        return;
      }

      // Release any held controls if system modifier shortcuts are pressed so keys never lock up
      if (e.metaKey || e.ctrlKey || e.altKey) {
        releaseAllHeldControls();
        return;
      }

      const rt = runtimeRef.current;
      if (!rt) return;

      const lowerKey = e.key.toLowerCase();
      if (
        e.code === 'KeyZ' ||
        e.code === 'KeyA' ||
        e.code === 'ArrowLeft' ||
        lowerKey === 'z' ||
        lowerKey === 'a' ||
        e.key === 'ArrowLeft'
      ) {
        e.preventDefault();
        const token = e.code || lowerKey;
        keyboardLeftKeysRef.current.add(token);
        updateCombinedFlippers();
      } else if (
        e.code === 'Slash' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowRight' ||
        lowerKey === '/' ||
        lowerKey === '?' ||
        lowerKey === 'd' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        const token = e.code || (lowerKey === '?' ? '/' : lowerKey);
        keyboardRightKeysRef.current.add(token);
        updateCombinedFlippers();
      } else if (
        e.code === 'Space' ||
        e.code === 'ArrowDown' ||
        e.key === ' ' ||
        e.key === 'ArrowDown'
      ) {
        e.preventDefault();
        rt.plungerCharging = true;
        syncSnapshot(rt);
      } else if (
        (e.code === 'KeyW' ||
          e.code === 'ArrowUp' ||
          lowerKey === 'w' ||
          e.key === 'ArrowUp') &&
        !e.repeat
      ) {
        e.preventDefault();
        handleNudge();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (activePage !== 'play') return;
      const rt = runtimeRef.current;
      if (!rt) return;

      if (e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt') {
        if (
          keyboardLeftKeysRef.current.size > 0 ||
          keyboardRightKeysRef.current.size > 0
        ) {
          keyboardLeftKeysRef.current.clear();
          keyboardRightKeysRef.current.clear();
          updateCombinedFlippers();
        }
        return;
      }

      const lowerKey = e.key.toLowerCase();
      if (
        e.code === 'KeyZ' ||
        e.code === 'KeyA' ||
        e.code === 'ArrowLeft' ||
        lowerKey === 'z' ||
        lowerKey === 'a' ||
        e.key === 'ArrowLeft'
      ) {
        keyboardLeftKeysRef.current.delete(e.code || lowerKey);
        keyboardLeftKeysRef.current.delete(lowerKey);
        updateCombinedFlippers();
      } else if (
        e.code === 'Slash' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowRight' ||
        lowerKey === '/' ||
        lowerKey === '?' ||
        lowerKey === 'd' ||
        e.key === 'ArrowRight'
      ) {
        keyboardRightKeysRef.current.delete(e.code || lowerKey);
        keyboardRightKeysRef.current.delete('/');
        keyboardRightKeysRef.current.delete('?');
        keyboardRightKeysRef.current.delete(lowerKey);
        updateCombinedFlippers();
      } else if (
        e.code === 'Space' ||
        e.code === 'ArrowDown' ||
        e.key === ' ' ||
        e.key === 'ArrowDown'
      ) {
        handlePlungerHold(false);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) releaseAllHeldControls();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAllHeldControls);
    window.addEventListener('contextmenu', releaseAllHeldControls);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAllHeldControls);
      window.removeEventListener('contextmenu', releaseAllHeldControls);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    activePage,
    handleDeleteDecal,
    handleDeleteElement,
    handleDeleteTrigger,
    handleDuplicateDecal,
    handleDuplicateElement,
    handleNudge,
    handlePlungerHold,
    handleRedo,
    handleUndo,
    pickingTriggerActionId,
    releaseAllHeldControls,
    selectedDecalId,
    selectedId,
    selectedTriggerId,
    syncSnapshot,
    updateCombinedFlippers,
  ]);

  const selectedElement =
    table.elements.find((e) => e.id === selectedId) ?? null;
  const selectedDecal =
    (table.decals ?? []).find((d) => d.id === selectedDecalId) ?? null;
  const selectedTrigger =
    (table.triggers ?? []).find((t) => t.id === selectedTriggerId) ?? null;

  const paletteNode = (
    <ComponentPalette
      mode={mode}
      placingType={placingType}
      onSelectPlacingType={(type) => {
        setPlacingType(type);
        if (type) setMobileView('table');
      }}
      onQuickAddElement={handleQuickAddElement}
      elements={table.elements}
      selectedElementId={selectedId}
      onSelectElement={(id) => {
        setPlacingType(null);
        handleSelectElement(id);
        if (id) setMobileView('inspector');
      }}
      onDeleteElement={handleDeleteElement}
      decals={table.decals ?? []}
      decalLibrary={decalLibrary}
      soundLibrary={soundLibrary}
      triggers={table.triggers ?? []}
      selectedDecalId={selectedDecalId}
      selectedTriggerId={selectedTriggerId}
      onSelectTrigger={(id) => {
        handleSelectTrigger(id);
        if (id) setMobileView('inspector');
      }}
      onAddTrigger={handleAddTrigger}
      onDeleteTrigger={handleDeleteTrigger}
      onUploadDecalFile={(file) => handleUploadDecalFile(file)}
      onOpenGridSlicer={() => setShowGridSlicer(true)}
      onStampLibraryDecal={handleStampLibraryDecal}
      onDeleteLibraryDecal={handleDeleteLibraryDecal}
      onSelectDecal={handleSelectDecal}
      onToggleDecalLock={handleToggleDecalLock}
      onDeleteDecal={handleDeleteDecal}
      onUploadSoundFile={handleUploadSoundFile}
      onDeleteSoundItem={handleDeleteSoundItem}
      onPlaySoundItem={handlePlaySoundItem}
      savedTables={savedTables}
      activeTableId={table.id}
      onSaveTable={handleSaveTable}
      onLoadSavedTable={handleLoadSavedTable}
      onDeleteSavedTable={handleDeleteSavedTable}
      practiceMode={practiceMode}
      onTogglePracticeMode={() => {
        const next = !practiceMode;
        setPracticeMode(next);
        if (runtimeRef.current) {
          runtimeRef.current.practiceMode = next;
          syncSnapshot(runtimeRef.current);
        }
      }}
      onDropTestBall={() => {
        if (runtimeRef.current) {
          runtimeRef.current.balls.push(
            spawnTestBallAt(
              240 + (Math.random() - 0.5) * 80,
              180,
              table.physics.ballRadius
            )
          );
          runtimeRef.current.lastEventText = 'Extra ball dropped onto playfield';
          syncSnapshot(runtimeRef.current);
        }
      }}
      onResetGame={() => startPlaySession(table, practiceMode)}
      muted={muted}
      onToggleMute={() => {
        const next = !muted;
        setMuted(next);
        soundEngine.setMuted(next);
      }}
      onOpenMcp={() => {
        releaseAllHeldControls();
        setShowMcpModal(true);
      }}
      onBrowseGallery={() => navigateToPage('gallery')}
    />
  );

  const inspectorNode = (
    <InspectorPanel
      mode={mode}
      table={table}
      selectedElement={selectedElement}
      selectedDecal={selectedDecal}
      selectedTrigger={selectedTrigger}
      pickingTriggerActionId={pickingTriggerActionId}
      soundLibrary={soundLibrary}
      onPlaySoundItem={handlePlaySoundItem}
      onPreviewTriggerSound={(preset: TriggerBuiltinSound) => {
        soundEngine.unlock();
        soundEngine.playTriggerSound(preset);
      }}
      onUpdateTableMeta={(patch) =>
        commitTableChange((prev) => ({ ...prev, ...patch }))
      }
      onUpdatePhysics={(patch: Partial<PhysicsSettings>) =>
        commitTableChange((prev) => ({
          ...prev,
          physics: { ...prev.physics, ...patch },
        }))
      }
      onUpdateElement={handleUpdateElementFromInspector}
      onUpdateDecal={handleUpdateDecalFromInspector}
      onUpdateTrigger={handleUpdateTrigger}
      onSelectTrigger={(id) => {
        handleSelectTrigger(id);
        if (id) setMobileView('inspector');
      }}
      onDuplicateTrigger={handleDuplicateTrigger}
      onDeleteTrigger={handleDeleteTrigger}
      onCreateAndLinkTrigger={handleCreateAndLinkTrigger}
      onTogglePickTriggerLocation={(actId) => {
        setPickingTriggerActionId(actId);
        if (actId) setMobileView('table');
      }}
      onReorderDecal={handleReorderDecal}
      onDuplicateDecal={handleDuplicateDecal}
      onDeleteDecal={handleDeleteDecal}
      onDuplicateElement={handleDuplicateElement}
      onMirrorElement={handleMirrorElement}
      onDeleteElement={handleDeleteElement}
      onExportJson={handleExportJson}
      onImportJson={handleImportJson}
      runtimeSnapshot={runtimeSnapshot}
      onRestartGame={() => startPlaySession(table, practiceMode)}
    />
  );

  const handleTogglePracticeMode = useCallback(() => {
    const next = !practiceMode;
    setPracticeMode(next);
    if (runtimeRef.current) {
      runtimeRef.current.practiceMode = next;
      syncSnapshot(runtimeRef.current);
    }
  }, [practiceMode, syncSnapshot]);

  const handleDropTestBall = useCallback(() => {
    if (runtimeRef.current) {
      runtimeRef.current.balls.push(
        spawnTestBallAt(
          240 + (Math.random() - 0.5) * 80,
          180,
          table.physics.ballRadius
        )
      );
      runtimeRef.current.lastEventText = 'Extra ball dropped onto playfield';
      syncSnapshot(runtimeRef.current);
    }
  }, [syncSnapshot, table.physics.ballRadius]);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  }, [muted]);

  const handlePrimaryTopBarAction = useCallback(() => {
    if (activePage === 'editor') {
      navigateToPage('play');
    } else {
      navigateToPage('editor');
    }
  }, [activePage, navigateToPage]);

  return (
    <div className="h-[100dvh] flex flex-col bg-[#0B0E14] text-slate-100 overflow-hidden">
      <TopBar
        activePage={activePage}
        onNavigate={(page) => navigateToPage(page)}
        onPrimaryAction={handlePrimaryTopBarAction}
      />

      {activePage === 'landing' && (
        <LandingPage
          highScores={highScores}
          savedCount={savedTables.length}
          onNavigate={(page) => navigateToPage(page)}
          onPlayTable={handlePlayTable}
          onEditTable={handleEditTable}
        />
      )}

      {activePage === 'gallery' && (
        <GalleryPage
          savedTables={savedTables}
          highScores={highScores}
          onPlayTable={handlePlayTable}
          onEditTable={handleEditTable}
          onDeleteSavedTable={handleDeleteSavedTable}
          onCreateNewTable={handleCreateNewTable}
        />
      )}

      {activePage === 'play' && (
        <PlayPage
          table={table}
          savedTables={savedTables}
          runtimeRef={runtimeRef}
          runtimeSnapshot={runtimeSnapshot}
          practiceMode={practiceMode}
          muted={muted}
          onSelectTable={handlePlayTable}
          onBrowseGallery={() => navigateToPage('gallery')}
          onEditTable={() => navigateToPage('editor')}
          onTogglePracticeMode={handleTogglePracticeMode}
          onDropTestBall={handleDropTestBall}
          onResetGame={() => startPlaySession(table, practiceMode)}
          onToggleMute={handleToggleMute}
          onLeftFlipper={handleLeftFlipper}
          onRightFlipper={handleRightFlipper}
          onPlungerHold={handlePlungerHold}
          onNudge={handleNudge}
        />
      )}

      {activePage === 'editor' && (
        <>
          {/* Mobile Edit Mode View Switcher (< 768px) */}
          <div className="grid grid-cols-3 gap-1 p-1.5 mx-3 mt-2 rounded-lg bg-[#10151F] border border-slate-800 md:hidden shrink-0">
            {(
              [
                ['table', 'Playfield'],
                ['parts', 'Parts'],
                [
                  'inspector',
                  selectedTrigger
                    ? 'Trigger'
                    : selectedDecal
                    ? 'Decal'
                    : selectedElement
                    ? 'Element'
                    : 'Physics',
                ],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMobileView(id)}
                className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  mobileView === id
                    ? 'bg-slate-800 text-amber-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Main Responsive Editor Workbench */}
          <div className="flex-1 flex flex-row min-h-0 overflow-hidden">
            {/* Desktop Left Sidebar (>= 1280px) */}
            <aside className="hidden xl:block w-72 border-r border-slate-800/90 bg-[#10151F] min-h-0 shrink-0">
              {paletteNode}
            </aside>

            {/* Center Playfield Canvas */}
            <div
              className={`flex-1 min-w-0 min-h-0 flex ${
                mobileView !== 'table' ? 'hidden md:flex' : 'flex'
              }`}
            >
              <PlayfieldCanvas
                mode="edit"
                table={table}
                runtimeRef={runtimeRef}
                selectedId={selectedId}
                selectedDecalId={selectedDecalId}
                selectedTrigger={selectedTrigger}
                pickingTriggerLocation={Boolean(pickingTriggerActionId)}
                placingType={placingType}
                gridSnap={gridSnap}
                canUndo={history.length > 0}
                canRedo={future.length > 0}
                leftFlipperActive={false}
                rightFlipperActive={false}
                plungerCharging={false}
                onSelectElement={handleSelectElement}
                onSelectDecal={handleSelectDecal}
                onPickTriggerLocation={handlePickTriggerLocation}
                onPlaceElement={handlePlaceElement}
                onUpdateElementLive={handleUpdateElementLive}
                onUpdateDecalLive={handleUpdateDecalLive}
                onDropImageFile={(file, x, y) =>
                  handleUploadDecalFile(file, x, y)
                }
                onDeleteSelected={() => {
                  if (selectedId) handleDeleteElement(selectedId);
                  else if (selectedDecalId) handleDeleteDecal(selectedDecalId);
                  else if (selectedTriggerId)
                    handleDeleteTrigger(selectedTriggerId);
                }}
                onToggleGridSnap={() => setGridSnap((g) => !g)}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onClearPlayfield={handleClearPlayfield}
                onFinishPlacing={() => setPlacingType(null)}
                onLeftFlipper={handleLeftFlipper}
                onRightFlipper={handleRightFlipper}
                onPlungerHold={handlePlungerHold}
                onNudge={handleNudge}
              />
            </div>

            {/* Mobile Parts / Inspector Views (< 768px) */}
            {mobileView === 'parts' && (
              <div className="flex-1 md:hidden bg-[#10151F] min-h-0 overflow-hidden">
                {paletteNode}
              </div>
            )}
            {mobileView === 'inspector' && (
              <div className="flex-1 md:hidden bg-[#10151F] min-h-0 overflow-hidden">
                {inspectorNode}
              </div>
            )}

            {/* iPad / Tablet Tabbed Right Sidebar (768px - 1279px) */}
            <aside className="hidden md:flex xl:hidden flex-col w-64 lg:w-72 border-l border-slate-800/90 bg-[#10151F] min-h-0 shrink-0">
              <div className="p-2.5 border-b border-slate-800/80 shrink-0">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0E14] border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setTabletRightTab('primary')}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      tabletRightTab === 'primary'
                        ? 'bg-slate-800 text-amber-400'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Components
                  </button>
                  <button
                    type="button"
                    onClick={() => setTabletRightTab('secondary')}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      tabletRightTab === 'secondary'
                        ? 'bg-slate-800 text-amber-400'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {selectedTrigger
                      ? 'Trigger'
                      : selectedDecal
                      ? 'Decal'
                      : selectedElement
                      ? 'Element'
                      : 'Physics'}
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                {tabletRightTab === 'primary' ? paletteNode : inspectorNode}
              </div>
            </aside>

            {/* Desktop Right Sidebar (>= 1280px) */}
            <aside className="hidden xl:block w-80 border-l border-slate-800/90 bg-[#10151F] min-h-0 shrink-0">
              {inspectorNode}
            </aside>
          </div>
        </>
      )}

      {toastMessage && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#161D2B] border border-slate-700 text-xs font-medium text-slate-100 shadow-lg pointer-events-none z-50">
          {toastMessage}
        </div>
      )}

      <McpModal open={showMcpModal} onClose={() => setShowMcpModal(false)} />
      <DecalGridSlicerModal
        open={showGridSlicer}
        onClose={() => setShowGridSlicer(false)}
        onComplete={handleSaveSlicedDecals}
      />
    </div>
  );
}
