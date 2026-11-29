import { useState } from "react";
import { GripVertical, Plus, Search } from "lucide-react";
import { useHops, useMalts, useMiscIngredients, useYeasts } from "../../api/hooks";
import type { Hop, Malt, MiscIngredient, Yeast } from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { BeerColorBadge, Card, Input } from "../ui/primitives";

export type DraggedIngredientPayload =
  | { kind: "malt"; item: Malt }
  | { kind: "hop"; item: Hop }
  | { kind: "yeast"; item: Yeast }
  | { kind: "misc"; item: MiscIngredient };

export const DND_MIME = "application/x-brewforge-ingredient";

interface Props {
  onQuickAdd: (payload: DraggedIngredientPayload) => void;
}

export function IngredientPalette({ onQuickAdd }: Props) {
  const { tr } = useI18n();
  const [tab, setTab] = useState<"malt" | "hop" | "yeast" | "misc">("malt");
  const [q, setQ] = useState("");
  const { data: malts = [] } = useMalts();
  const { data: hops = [] } = useHops();
  const { data: yeasts = [] } = useYeasts();
  const { data: miscs = [] } = useMiscIngredients();

  const query = q.trim().toLowerCase();

  const startDrag = (e: React.DragEvent, payload: DraggedIngredientPayload) => {
    e.dataTransfer.setData(DND_MIME, JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "copy";
  };

  return (
    <Card className="sticky top-4 overflow-hidden">
      <div className="border-b border-stone-100 dark:border-stone-800 bg-amber-50/50 dark:bg-amber-950/30 px-4 py-3">
        <div className="text-xs font-bold uppercase tracking-wide text-amber-900 dark:text-amber-300">
          {tr("Zutaten-Palette (Drag & Drop)", "Ingredient Palette (Drag & Drop)")}
        </div>
        <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
          {tr(
            "Ziehe Rohstoffe direkt ins Rezept oder klicke auf +.",
            "Drag ingredients directly into the recipe or click +."
          )}
        </p>
      </div>

      <div className="p-3 space-y-2.5">
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-stone-100 dark:bg-stone-800 p-0.5 text-[11px] font-medium">
          {(
            [
              ["malt", tr("Malz", "Malt")],
              ["hop", tr("Hopfen", "Hops")],
              ["yeast", tr("Hefe", "Yeast")],
              ["misc", tr("Zusatz", "Misc")],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-md py-1 cursor-pointer transition-colors ${
                tab === k
                  ? "bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 shadow-xs"
                  : "text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-400" />
          <Input
            placeholder={tr("Filtern…", "Filter…")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-8 py-1 text-xs"
          />
        </div>

        <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-0.5">
          {tab === "malt" &&
            malts
              .filter((m) => !query || m.name.toLowerCase().includes(query))
              .map((m) => (
                <div
                  key={m.id}
                  draggable
                  onDragStart={(e) => startDrag(e, { kind: "malt", item: m })}
                  className="group flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-950 px-2.5 py-2 text-xs hover:border-amber-400 hover:bg-amber-50/40 dark:hover:bg-amber-950/30 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="h-3.5 w-3.5 text-stone-300 dark:text-stone-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-stone-900 dark:text-stone-100 truncate">{m.name}</div>
                      <div className="text-[10px] text-stone-400">
                        {m.category} · {tr("Lager", "Stock")} {formatNum(m.stock_kg, 1)} kg
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <BeerColorBadge ebc={m.color_ebc} size="sm" />
                    <button
                      type="button"
                      onClick={() => onQuickAdd({ kind: "malt", item: m })}
                      className="rounded p-1 text-stone-400 hover:bg-amber-100 hover:text-amber-800 cursor-pointer"
                      title={tr("Zur Schüttung hinzufügen", "Add to grain bill")}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

          {tab === "hop" &&
            hops
              .filter((h) => !query || h.name.toLowerCase().includes(query))
              .map((h) => (
                <div
                  key={h.id}
                  draggable
                  onDragStart={(e) => startDrag(e, { kind: "hop", item: h })}
                  className="group flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-950 px-2.5 py-2 text-xs hover:border-emerald-400 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/30 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="h-3.5 w-3.5 text-stone-300 dark:text-stone-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-stone-900 dark:text-stone-100 truncate">{h.name}</div>
                      <div className="text-[10px] text-stone-400">
                        {formatNum(h.alpha_acid_pct, 1)} % α · {tr("Lager", "Stock")} {formatNum(h.stock_g, 0)} g
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAdd({ kind: "hop", item: h })}
                    className="rounded p-1 text-stone-400 hover:bg-emerald-100 hover:text-emerald-800 cursor-pointer"
                    title={tr("Als Hopfengabe hinzufügen", "Add as hop addition")}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

          {tab === "yeast" &&
            yeasts
              .filter((y) => !query || y.name.toLowerCase().includes(query))
              .map((y) => (
                <div
                  key={y.id}
                  draggable
                  onDragStart={(e) => startDrag(e, { kind: "yeast", item: y })}
                  className="group flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-950 px-2.5 py-2 text-xs hover:border-sky-400 hover:bg-sky-50/40 dark:hover:bg-sky-950/30 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="h-3.5 w-3.5 text-stone-300 dark:text-stone-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-stone-900 dark:text-stone-100 truncate">{y.name}</div>
                      <div className="text-[10px] text-stone-400">
                        {y.yeast_type} · {tr("EVG", "Att.")} {y.attenuation_pct} %
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAdd({ kind: "yeast", item: y })}
                    className="rounded p-1 text-stone-400 hover:bg-sky-100 hover:text-sky-800 cursor-pointer"
                    title={tr("Hefe hinzufügen", "Add yeast")}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

          {tab === "misc" &&
            miscs
              .filter((m) => !query || m.name.toLowerCase().includes(query))
              .map((m) => (
                <div
                  key={m.id}
                  draggable
                  onDragStart={(e) => startDrag(e, { kind: "misc", item: m })}
                  className="group flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-950 px-2.5 py-2 text-xs hover:border-amber-400 hover:bg-amber-50/40 dark:hover:bg-amber-950/30 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="h-3.5 w-3.5 text-stone-300 dark:text-stone-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-stone-900 dark:text-stone-100 truncate">{m.name}</div>
                      <div className="text-[10px] text-stone-400">
                        {m.category} · {formatNum(m.stock_amount, 0)} {m.unit}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAdd({ kind: "misc", item: m })}
                    className="rounded p-1 text-stone-400 hover:bg-amber-100 hover:text-amber-800 cursor-pointer"
                    title={tr("Zutat hinzufügen", "Add ingredient")}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
        </div>
      </div>
    </Card>
  );
}
