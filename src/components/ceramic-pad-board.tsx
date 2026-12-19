import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  useDndContext,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "cn";
import { GripVertical, SlidersHorizontal } from "lucide-react";
import {
  type CSSProperties,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { orderPads, reorderVisiblePads } from "../lib/pad-order";
import { normalizeTags, tagKey } from "../lib/tags";
import {
  LoopToggle,
  SculptedPad,
  VerticalFader,
} from "./hardware-prototype-controls";
import type { Playback, PreviewPad } from "./soundboard-preview";
import { Button } from "./ui/button";

interface BoardProps {
  onEdit: (id: string) => void;
  onLoop: (id: string, loop: boolean) => void;
  onReorder: (ids: string[]) => Promise<boolean | undefined>;
  onTrigger: (id: string) => void;
  onVolume: (id: string, volume: number) => void;
  onVolumeCommit: (id: string, volume: number) => void;
  pads: PreviewPad[];
  playback: Record<string, Playback>;
  reorderDisabled?: boolean;
  selected: string;
  title: string;
}

type PadFilter = "all" | "music" | "ambience" | "effect" | "playing" | "loop";

const filterChips: Array<{ id: PadFilter; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "music", label: "Música" },
  { id: "ambience", label: "Ambiente" },
  { id: "effect", label: "Efeitos" },
  { id: "playing", label: "Tocando" },
  { id: "loop", label: "Em loop" },
];

function FilterChip<T extends string>({
  id,
  label,
  active,
  onSelect,
}: {
  id: T;
  label: string;
  active: boolean;
  onSelect: (id: T) => void;
}) {
  const click = useCallback(() => onSelect(id), [id, onSelect]);
  return (
    <Button
      aria-pressed={active}
      className={cn(
        "relative h-7 max-w-full min-w-[44px] rounded-full px-3 text-xs font-medium shadow-none before:absolute before:inset-x-0 before:top-1/2 before:h-[44px] before:-translate-y-1/2",
        active
          ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          : "border-border text-muted-foreground hover:text-foreground hover:border-primary/40 bg-(--surface-raised)"
      )}
      onClick={click}
      size="sm"
      title={label}
      variant={active ? "default" : "outline"}
    >
      <span className="truncate">{label}</span>
    </Button>
  );
}

type CeramicModuleProps = Omit<
  BoardProps,
  "pads" | "playback" | "selected" | "title" | "onReorder"
> & {
  pad: PreviewPad;
  playback: Playback;
  selected: boolean;
};

function SortableCeramicModule(props: CeramicModuleProps) {
  const { activatorEvent } = useDndContext();
  const sortable = useSortable({
    disabled: props.reorderDisabled,
    id: props.pad.id,
    transition:
      activatorEvent?.type === "keydown"
        ? null
        : {
            duration: 200,
            easing: "cubic-bezier(0.77, 0, 0.175, 1)",
          },
  });
  return <CeramicModule {...props} sortable={sortable} />;
}

function CeramicModule({
  pad,
  playback,
  selected,
  onEdit,
  onTrigger,
  onVolume,
  onVolumeCommit,
  onLoop,
  reorderDisabled,
  lifted = false,
  sortable,
}: CeramicModuleProps & {
  lifted?: boolean;
  sortable?: ReturnType<typeof useSortable>;
}) {
  const dragStyle: CSSProperties & { "--ceramic-sort-transition": string } = {
    "--ceramic-sort-transition":
      sortable?.transition ?? "box-shadow 200ms ease, border-color 200ms ease",
    transform: sortable
      ? CSS.Transform.toString(sortable.transform)
      : undefined,
  };
  const sound = {
    ...playback,
    id: pad.id,
    loop: Boolean(pad.loop),
    name: pad.name,
  };
  const edit = useCallback(() => onEdit(pad.id), [onEdit, pad.id]);

  const track = pad.playlistData?.tracks[playback.track];
  let detail = {
    ambience: "Ambiente",
    effect: "Efeito",
    music: "Música",
    playlist: "Playlist",
  }[pad.kind];
  if (pad.playlistData) {
    detail =
      playback.status === "idle"
        ? `${pad.playlistData.tracks.length} músicas`
        : (track ?? "Áudio indisponível");
  }
  return (
    <div
      aria-hidden={lifted || undefined}
      className={cn(
        "short:w-auto short:max-w-none short:shrink-0 short:grid-cols-[auto_44px_88px] short:gap-x-2 relative grid w-full max-w-[200px] min-w-0 grid-cols-[minmax(0,1fr)_44px] content-start gap-x-3 gap-y-2 rounded-2xl border p-2 select-none [transition:var(--ceramic-sort-transition)] motion-reduce:transition-none",
        lifted
          ? "border-primary ring-primary/20 transform-[rotate(2.5deg)_scale(1.03)] bg-(--surface-raised) shadow-2xl ring-2 motion-reduce:transform-none"
          : "hover:border-primary/30 border-transparent",
        sortable?.isDragging && "opacity-0"
      )}
      data-ceramic-module={pad.id}
      data-lifted={lifted ? "true" : undefined}
      inert={lifted || undefined}
      ref={sortable?.setNodeRef}
      style={dragStyle}
    >
      <SculptedPad
        className="short:h-[calc(100cqh-16px)] short:w-auto"
        onTrigger={onTrigger}
        selected={selected}
        sound={sound}
        subtitle={detail}
      />
      <div className="min-h-0 shrink-0">
        <VerticalFader
          className="h-full"
          onVolume={onVolume}
          onVolumeCommit={onVolumeCommit}
          sound={sound}
        />
      </div>
      <div className="short:col-span-1 col-span-2 min-w-0">
        <div className="short:h-full short:content-center short:gap-x-0 flex min-h-11 flex-wrap items-center justify-between gap-1">
          <div>
            {pad.kind === "playlist" ? (
              <span className="text-muted-foreground text-[11px]">
                Playlist
              </span>
            ) : (
              <LoopToggle onLoop={onLoop} sound={sound} />
            )}
          </div>
          <Button
            {...sortable?.attributes}
            {...sortable?.listeners}
            aria-label={`Mover ${pad.name}`}
            aria-roledescription="pad reorganizável"
            className="text-muted-foreground hover:bg-primary/10 hover:text-primary size-[44px] shrink-0 cursor-grab touch-none rounded-md p-0 active:cursor-grabbing"
            data-pad-drag-handle
            disabled={reorderDisabled}
            ref={sortable?.setActivatorNodeRef}
            size="icon"
            title={`Mover ${pad.name}`}
            variant="ghost"
          >
            <GripVertical aria-hidden="true" className="size-5" />
          </Button>
          <div>
            <Button
              aria-label={`Editar ${pad.name}`}
              className="text-muted-foreground hover:bg-primary/10 hover:text-primary size-[44px] shrink-0 rounded-md p-0"
              onClick={edit}
              size="icon"
              title={`Editar ${pad.name} sem interromper a reprodução`}
              variant="ghost"
            >
              <SlidersHorizontal aria-hidden="true" className="size-6" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function usePadFilters(
  displayedPads: PreviewPad[],
  isAllPads: boolean,
  playback: Record<string, Playback>
) {
  const [kindFilter, setKindFilter] = useState<PadFilter>("all");
  const [tagFilter, setTagFilter] = useState("");
  const kindPads = useMemo(() => {
    if (!isAllPads || kindFilter === "all") {
      return displayedPads;
    }
    if (kindFilter === "music") {
      return displayedPads.filter(
        (pad) => pad.kind === "music" || pad.kind === "playlist"
      );
    }
    if (kindFilter === "ambience") {
      return displayedPads.filter((pad) => pad.kind === "ambience");
    }
    if (kindFilter === "effect") {
      return displayedPads.filter((pad) => pad.kind === "effect");
    }
    if (kindFilter === "playing") {
      return displayedPads.filter(
        (pad) => playback[pad.id]?.status === "playing"
      );
    }
    if (kindFilter === "loop") {
      return displayedPads.filter((pad) => pad.loop);
    }
    return displayedPads;
  }, [isAllPads, kindFilter, displayedPads, playback]);
  const tags = useMemo(
    () =>
      isAllPads && kindFilter !== "all"
        ? normalizeTags(kindPads.flatMap((pad) => pad.tags ?? [])).sort(
            (a, b) => a.localeCompare(b, "pt-BR")
          )
        : [],
    [isAllPads, kindFilter, kindPads]
  );
  const activeTag = tags.some((tag) => tagKey(tag) === tagFilter)
    ? tagFilter
    : "";
  const filteredPads = useMemo(
    () =>
      activeTag
        ? kindPads.filter((pad) =>
            pad.tags?.some((tag) => tagKey(tag) === activeTag)
          )
        : kindPads,
    [activeTag, kindPads]
  );
  const selectFilter = useCallback((id: PadFilter) => {
    setKindFilter((current) => (current === id ? "all" : id));
    setTagFilter("");
  }, []);
  const selectTag = useCallback((id: string) => {
    setTagFilter((current) => (current === id ? "" : id));
  }, []);
  return { activeTag, filteredPads, kindFilter, selectFilter, selectTag, tags };
}

function dropSlotStyle(
  rect: Pick<DOMRect, "height" | "left" | "top" | "width">,
  host: HTMLDivElement | null
): CSSProperties | undefined {
  if (!host) {
    return;
  }
  const bounds = host.getBoundingClientRect();
  return {
    height: rect.height,
    left: rect.left - bounds.left + host.scrollLeft,
    top: rect.top - bounds.top + host.scrollTop,
    width: rect.width,
  };
}

export function CeramicPadBoard({
  pads,
  playback,
  selected,
  title,
  onReorder,
  ...controls
}: BoardProps) {
  const host = useRef<HTMLDivElement>(null);
  const keyboardDrop = useRef<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const [slots, setSlots] = useState<{
    origin?: CSSProperties;
    target?: CSSProperties;
  }>({});
  const isAllPads = title === "Todos os pads";
  const displayedPads = useMemo(
    () => (pendingOrder ? orderPads(pads, pendingOrder) : pads),
    [pads, pendingOrder]
  );
  const { activeTag, filteredPads, kindFilter, selectFilter, selectTag, tags } =
    usePadFilters(displayedPads, isAllPads, playback);
  const activePad = filteredPads.find((pad) => pad.id === activeId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      scrollBehavior: "auto",
    })
  );
  const startDrag = useCallback(({ active }: DragStartEvent) => {
    setActiveId(String(active.id));
    const rect = host.current
      ?.querySelector<HTMLElement>(`[data-ceramic-module="${active.id}"]`)
      ?.getBoundingClientRect();
    setSlots({ origin: rect ? dropSlotStyle(rect, host.current) : undefined });
  }, []);
  const moveDrag = useCallback(({ active, over }: DragOverEvent) => {
    const target =
      over && over.id !== active.id
        ? dropSlotStyle(over.rect, host.current)
        : undefined;
    setSlots((current) => ({ ...current, target }));
  }, []);
  const cancelDrag = useCallback(() => {
    setActiveId(null);
    setSlots({});
  }, []);
  const reorder = useCallback(
    async ({ active, over, activatorEvent }: DragEndEvent) => {
      cancelDrag();
      if (
        !over ||
        active.id === over.id ||
        controls.reorderDisabled ||
        pendingOrder
      ) {
        return;
      }
      const filteredIds = filteredPads.map((pad) => pad.id);
      const from = filteredIds.indexOf(String(active.id));
      const to = filteredIds.indexOf(String(over.id));
      if (from >= 0 && to >= 0) {
        keyboardDrop.current =
          activatorEvent.type === "keydown" ? String(active.id) : null;
        const ids = reorderVisiblePads(
          pads,
          filteredIds,
          arrayMove(filteredIds, from, to)
        );
        // Keep dnd-kit's preview in place until the central save succeeds or rolls back.
        setPendingOrder(ids);
        try {
          await onReorder(ids);
        } finally {
          setPendingOrder(null);
        }
      }
    },
    [
      cancelDrag,
      controls.reorderDisabled,
      filteredPads,
      onReorder,
      pads,
      pendingOrder,
    ]
  );
  useLayoutEffect(() => {
    if (!keyboardDrop.current || controls.reorderDisabled) {
      return;
    }
    if (!filteredPads.some((pad) => pad.id === keyboardDrop.current)) {
      keyboardDrop.current = null;
      return;
    }
    // Central saves can remount columns after dnd-kit's own focus restoration.
    host.current
      ?.querySelector<HTMLButtonElement>(
        `[data-ceramic-module="${keyboardDrop.current}"] [data-pad-drag-handle]`
      )
      ?.focus();
    keyboardDrop.current = null;
  }, [filteredPads, controls.reorderDisabled]);

  return (
    <section
      aria-label={`Pads de ${title}`}
      className="flex min-h-0 flex-1 flex-col gap-4"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1
            className="min-w-0 truncate text-[18px] font-semibold tracking-normal"
            title={title}
          >
            {title}
          </h1>
          {isAllPads && (
            <fieldset className="m-0 flex flex-wrap items-center gap-x-1.5 gap-y-[20px] border-0 p-0">
              <legend className="sr-only">Filtrar por tipo</legend>
              {filterChips.map((chip) => (
                <FilterChip
                  active={kindFilter === chip.id}
                  id={chip.id}
                  key={chip.id}
                  label={chip.label}
                  onSelect={selectFilter}
                />
              ))}
            </fieldset>
          )}
        </div>
        <p className="text-muted-foreground short:hidden shrink-0 text-[11px]">
          {filteredPads.length} {filteredPads.length === 1 ? "pad" : "pads"}
        </p>
      </div>
      {tags.length > 0 && (
        <fieldset className="m-0 flex min-w-0 shrink-0 flex-wrap items-center gap-x-1.5 gap-y-[20px] border-0 px-0 py-2">
          <legend className="sr-only">Filtrar por tag</legend>
          <FilterChip
            active={!activeTag}
            id=""
            label="Todas"
            onSelect={selectTag}
          />
          {tags.map((tag) => (
            <FilterChip
              active={activeTag === tagKey(tag)}
              id={tagKey(tag)}
              key={tagKey(tag)}
              label={tag}
              onSelect={selectTag}
            />
          ))}
        </fieldset>
      )}
      <DndContext
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Para mover este pad, pressione espaço. Use as setas para escolher a posição. Pressione espaço para confirmar ou Escape para cancelar.",
          },
        }}
        collisionDetection={closestCenter}
        onDragCancel={cancelDrag}
        onDragEnd={reorder}
        onDragOver={moveDrag}
        onDragStart={startDrag}
        sensors={sensors}
      >
        <SortableContext
          items={filteredPads.map((pad) => pad.id)}
          strategy={rectSortingStrategy}
        >
          <div
            className="short:flex short:flex-wrap short:py-1 short:gap-x-3 short:[container-type:size] relative grid min-h-0 flex-1 grid-cols-2 content-start justify-start gap-x-6 gap-y-7 overflow-x-hidden overflow-y-auto py-2 sm:grid-cols-[repeat(auto-fill,200px)] lg:grid-cols-[repeat(4,200px)] lg:landscape:any-pointer-coarse:grid-cols-[repeat(5,minmax(0,200px))]"
            data-ceramic-pad-grid
            ref={host}
          >
            {filteredPads.length === 0 && pads.length > 0 && (
              <p className="text-muted-foreground col-span-full text-sm">
                Nenhum pad corresponde a este filtro.
              </p>
            )}
            {filteredPads.map((pad) => (
              <SortableCeramicModule
                {...controls}
                key={pad.id}
                pad={pad}
                playback={playback[pad.id]}
                reorderDisabled={
                  controls.reorderDisabled || pendingOrder !== null
                }
                selected={selected === pad.id}
              />
            ))}
            {activeId !== null &&
              (["origin", "target"] as const).map((slot) =>
                slots[slot] ? (
                  <div
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute z-10 rounded-2xl border-2 border-dashed",
                      slot === "origin"
                        ? "border-muted-foreground/50"
                        : "border-primary bg-primary/5"
                    )}
                    data-pad-drop-slot={slot}
                    key={slot}
                    style={slots[slot]}
                  />
                ) : null
              )}
          </div>
        </SortableContext>
        {typeof document !== "undefined" &&
          createPortal(
            <DragOverlay
              className="pointer-events-none"
              dropAnimation={null}
              transition="none"
            >
              {activePad && (
                <div className="short:size-full short:[container-type:size]">
                  <CeramicModule
                    {...controls}
                    lifted
                    pad={activePad}
                    playback={playback[activePad.id]}
                    selected={selected === activePad.id}
                  />
                </div>
              )}
            </DragOverlay>,
            document.body
          )}
      </DndContext>
    </section>
  );
}
