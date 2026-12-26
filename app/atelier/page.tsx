"use client"

import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react"
import Image from "next/image"
import { createClient } from "@/lib/supabase/client"
import { useCart } from "@/lib/store/cart-store"
import { formatPrice, cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/LanguageProvider"
import type { TranslationKey } from "@/lib/i18n/dictionaries"
import { notifyAddedToCart } from "@/lib/toast-cart"
import { Button } from "@/components/ui/Button"
import { Reveal } from "@/components/ui/Reveal"
import type { Product } from "@/types"
import { toast } from "sonner"
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Flower2,
  Gift,
  Heart,
  Leaf,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Sun,
  Wine,
  type LucideIcon,
} from "lucide-react"

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

type Flower = {
  id: string
  name: string
  name_ar: string | null
  price: number
  image: string | null
  color: string | null
  in_stock: boolean
}

type Greenery = {
  id: string
  name: string
  name_ar: string | null
  price: number
  image: string | null
  in_stock: boolean
}

type Container = {
  id: string
  name: string
  name_ar: string | null
  price: number
  image: string | null
  in_stock: boolean
  container_type: "basket" | "glass_vase" | "wrap" | "luxury_box"
}

type BouquetSize = {
  id: string
  key: string
  label_ar: string
  desc_ar: string | null
  stem_count: number
  price_multiplier: number
}

type StepKey =
  | "flowers"
  | "greenery"
  | "container"
  | "size"
  | "message"

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────

// The API contract (app/api/atelier/generate-preview) accepts at most
// 10 flower types and 10 greenery types, 20 stems of each. The same
// bounds are mirrored in the client so the request can never be rejected.
const MAX_FLOWER_TYPES = 10
const MAX_GREENERY_TYPES = 10
const MAX_PER_TYPE = 20

const CONTAINER_ICONS: Record<Container["container_type"], LucideIcon> = {
  basket: ShoppingBasket,
  glass_vase: Wine,
  wrap: Flower2,
  luxury_box: Gift,
}

const CONTAINER_LABEL_KEYS: Record<
  Container["container_type"],
  TranslationKey
> = {
  basket: "atelier.container.basket",
  glass_vase: "atelier.container.glassVase",
  wrap: "atelier.container.wrap",
  luxury_box: "atelier.container.luxuryBox",
}

const SIZE_LABEL_KEYS: Record<string, TranslationKey> = {
  petite: "atelier.size.petite",
  classic: "atelier.size.classic",
  grand: "atelier.size.grand",
  luxury: "atelier.size.luxury",
}

const SIZE_DESC_KEYS: Record<string, TranslationKey> = {
  petite: "atelier.size.petiteDesc",
  classic: "atelier.size.classicDesc",
  grand: "atelier.size.grandDesc",
  luxury: "atelier.size.luxuryDesc",
}

const PRESETS: {
  id: string
  icon: LucideIcon
  labelKey: TranslationKey
  descKey: TranslationKey
}[] = [
  {
    id: "romantic",
    icon: Heart,
    labelKey: "atelier.preset.romantic",
    descKey: "atelier.preset.romanticDesc",
  },
  {
    id: "elegant",
    icon: Sparkles,
    labelKey: "atelier.preset.elegant",
    descKey: "atelier.preset.elegantDesc",
  },
  {
    id: "fresh",
    icon: Leaf,
    labelKey: "atelier.preset.fresh",
    descKey: "atelier.preset.freshDesc",
  },
  {
    id: "sunshine",
    icon: Sun,
    labelKey: "atelier.preset.sunshine",
    descKey: "atelier.preset.sunshineDesc",
  },
]

const COLOR_FILTERS: {
  value: string
  labelKey: TranslationKey
  color: string
}[] = [
  {
    value: "all",
    labelKey: "atelier.filter.all",
    color: "linear-gradient(135deg,#ccc,#999)",
  },
  {
    value: "#e11d48",
    labelKey: "atelier.filter.red",
    color: "#e11d48",
  },
  {
    value: "#ff6b9d",
    labelKey: "atelier.filter.pink",
    color: "#ff6b9d",
  },
  {
    value: "#f8fafc",
    labelKey: "atelier.filter.white",
    color: "#f8fafc",
  },
  {
    value: "#fbbf24",
    labelKey: "atelier.filter.yellow",
    color: "#fbbf24",
  },
  {
    value: "#a855f7",
    labelKey: "atelier.filter.purple",
    color: "#a855f7",
  },
]

const QUICK_MESSAGE_KEYS: TranslationKey[] = [
  "atelier.message.quick1",
  "atelier.message.quick2",
  "atelier.message.quick3",
  "atelier.message.quick4",
]

const STEPS: {
  key: StepKey
  tabKey: TranslationKey
  titleKey: TranslationKey
  helpKey: TranslationKey
  icon: LucideIcon
}[] = [
  {
    key: "flowers",
    tabKey: "atelier.tab.flowers",
    titleKey: "atelier.step.flowers",
    helpKey: "atelier.step.flowersHelp",
    icon: Flower2,
  },
  {
    key: "greenery",
    tabKey: "atelier.tab.greenery",
    titleKey: "atelier.step.greenery",
    helpKey: "atelier.step.greeneryHelp",
    icon: Leaf,
  },
  {
    key: "container",
    tabKey: "atelier.tab.container",
    titleKey: "atelier.step.container",
    helpKey: "atelier.step.containerHelp",
    icon: Gift,
  },
  {
    key: "size",
    tabKey: "atelier.tab.size",
    titleKey: "atelier.step.size",
    helpKey: "atelier.step.sizeHelp",
    icon: ShoppingBag,
  },
  {
    key: "message",
    tabKey: "atelier.tab.message",
    titleKey: "atelier.step.message",
    helpKey: "atelier.step.messageHelp",
    icon: Heart,
  },
]

// ─────────────────────────────────────────────────────────────
// Deterministic dome slots for the illustrative composition.
// Rings fill from the center outwards; capacity 24 flower stems.
// ─────────────────────────────────────────────────────────────

const DOME_SLOTS = (() => {
  const rings = [
    { cx: 50, cy: 30, rx: 0, ry: 0, count: 1, size: 56 },
    { cx: 50, cy: 36, rx: 21, ry: 13, count: 5, size: 46 },
    { cx: 50, cy: 42, rx: 33, ry: 24, count: 8, size: 38 },
    { cx: 50, cy: 46, rx: 43, ry: 32, count: 10, size: 31 },
  ]

  const slots: {
    x: number
    y: number
    angle: number
    size: number
  }[] = []

  rings.forEach(ring => {
    for (let i = 0; i < ring.count; i++) {
      const angle = (2 * Math.PI * i) / ring.count - Math.PI / 2

      slots.push({
        x: ring.cx + ring.rx * Math.cos(angle),
        y: ring.cy + ring.ry * Math.sin(angle),
        angle,
        size: ring.size,
      })
    }
  })

  return slots
})()

type CompositionNode = {
  key: string
  kind: "flower" | "greenery"
  image: string | null
  color: string
  width: number
  height: number
  x: number
  y: number
  rotation: number
  z: number
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function normalizeText(value: string | null | undefined) {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
}

function flowerMatchesColor(
  flower: Flower,
  targetColor: string
): boolean {
  const color = normalizeText(flower.color)
  const nameAr = normalizeText(flower.name_ar)
  const name = normalizeText(flower.name)

  if (!color && !nameAr && !name) {
    return false
  }

  const target = normalizeText(targetColor)

  // Direct HEX comparison
  if (color === target) {
    return true
  }

  // Common Arabic color names
  const colorAliases: Record<string, string[]> = {
    "#e11d48": [
      "أحمر",
      "احمر",
      "حمراء",
      "red",
      "#e11d48",
    ],
    "#ff6b9d": [
      "وردي",
      "ورديه",
      "وردية",
      "زهري",
      "pink",
      "#ff6b9d",
    ],
    "#f8fafc": [
      "أبيض",
      "ابيض",
      "بيضاء",
      "white",
      "#f8fafc",
    ],
    "#fbbf24": [
      "أصفر",
      "اصفر",
      "صفراء",
      "yellow",
      "#fbbf24",
    ],
    "#a855f7": [
      "بنفسجي",
      "بنفسجية",
      "purple",
      "#a855f7",
    ],
  }

  const aliases = colorAliases[target] || []

  return aliases.some(
    alias =>
      color.includes(alias) ||
      nameAr.includes(alias) ||
      name.includes(alias)
  )
}

/**
 * Expands a { id → qty } selection into a stem list, interleaving
 * the types round-robin so mixed bouquets read as a mixed dome
 * instead of color blocks.
 */
function roundRobinStems<T extends { id: string }>(
  selection: Record<string, number>,
  rows: T[]
) {
  const byType = Object.entries(selection)
    .map(([id, qty]) => ({
      row: rows.find(item => item.id === id),
      qty,
    }))
    .filter(
      (entry): entry is { row: T; qty: number } =>
        Boolean(entry.row)
    )

  const stems: { key: string; row: T; index: number }[] = []

  const maxLen = byType.reduce(
    (max, entry) => Math.max(max, entry.qty),
    0
  )

  for (let i = 0; i < maxLen; i++) {
    byType.forEach(entry => {
      if (i < entry.qty) {
        stems.push({
          key: `${entry.row.id}-${i}`,
          row: entry.row,
          index: i,
        })
      }
    })
  }

  return stems
}

/**
 * The illustrative bouquet composition: flowers fill the dome
 * rings from the center outwards, greenery sprigs sit behind the
 * dome around its perimeter. Fully deterministic, updates live.
 */
function buildComposition(
  selectedFlowers: Record<string, number>,
  flowers: Flower[],
  selectedGreenery: Record<string, number>,
  greeneries: Greenery[]
) {
  const flowerStems = roundRobinStems(selectedFlowers, flowers)
  const renderedFlowers = flowerStems.slice(0, DOME_SLOTS.length)
  const overflow = flowerStems.length - renderedFlowers.length

  // Sparse bouquets drop toward the container rim: measure the lowest
  // slot actually used and slide the cluster down so small bouquets
  // sit in the lower half; full domes keep their natural height.
  const usedMaxY = DOME_SLOTS.slice(
    0,
    renderedFlowers.length
  ).reduce((max, slot) => Math.max(max, slot.y), 0)

  const domeShift = Math.max(
    0,
    Math.min(30, (76 - usedMaxY) * 0.85)
  )

  const flowerNodes: CompositionNode[] = renderedFlowers.map(
    (stem, i) => {
      const slot = DOME_SLOTS[i]
      const flower = stem.row as Flower

      return {
        key: stem.key,
        kind: "flower",
        image: flower.image,
        color: flower.color || "#ff6b9d",
        width: slot.size,
        height: slot.size,
        x: slot.x,
        y: Math.min(slot.y + domeShift, 72),
        rotation: ((slot.angle * 180) / Math.PI) * 0.15,
        z: 40 + i,
      }
    }
  )

  const greeneryStems = roundRobinStems(
    selectedGreenery,
    greeneries
  ).slice(0, 14)

  const greeneryNodes: CompositionNode[] = greeneryStems.map(
    (stem, j) => {
      const angle =
        (2 * Math.PI * j) / Math.max(greeneryStems.length, 1) -
        Math.PI / 2

      return {
        key: stem.key,
        kind: "greenery",
        image: (stem.row as Greenery).image,
        color: "",
        width: 13,
        height: 38,
        x: 50 + 46 * Math.cos(angle),
        y: Math.min(38 + domeShift + 33 * Math.sin(angle), 90),
        rotation: (angle * 180) / Math.PI,
        z: 30 + j,
      }
    }
  )

  return {
    nodes: [...greeneryNodes, ...flowerNodes],
    overflow,
  }
}

/** A calm neutral silhouette per container type (used when the DB row has no image). */
function ContainerSilhouette({
  type,
}: {
  type: Container["container_type"]
}) {
  switch (type) {
    case "wrap":
      return (
        <div className="relative h-[86%] w-[56%]">
          <div
            className="absolute inset-0 rounded-b-2xl bg-gradient-to-b from-flore-blush to-flore-blush-deep [clip-path:polygon(50%_0%,100%_24%,78%_100%,22%_100%,0%_24%)]"
            aria-hidden="true"
          />
          <div
            className="absolute left-1/2 top-0 h-4 w-16 -translate-x-1/2 rounded-full border border-flore-gold-dark/40 bg-flore-gold"
            aria-hidden="true"
          />
        </div>
      )

    case "glass_vase":
      return (
        <div
          className="h-[78%] w-[42%] rounded-t-lg rounded-b-[46%] border-2 border-flore-primary/45 bg-gradient-to-b from-flore-subtle to-flore-primary/15"
          aria-hidden="true"
        />
      )

    case "basket":
      return (
        <div
          className="h-[72%] w-[54%] rounded-t-md rounded-b-[38%] border border-flore-gold-dark/40 bg-gradient-to-b from-flore-gold to-flore-gold-dark"
          aria-hidden="true"
        />
      )

    case "luxury_box":
      return (
        <div className="relative h-[64%] w-[52%]">
          <div
            className="absolute inset-0 rounded-xl border-2 border-flore-gold-dark/50 bg-gradient-to-b from-flore-gold to-flore-gold-dark"
            aria-hidden="true"
          />
          <div
            className="absolute inset-x-0 top-[22%] h-px bg-flore-text-primary/15"
            aria-hidden="true"
          />
        </div>
      )
  }
}

/** Local step header — the numbered pattern of the guided flow. */
function SectionHeader({
  id,
  index,
  icon: Icon,
  title,
  help,
  meta,
}: {
  id?: string
  index: number
  icon: LucideIcon
  title: string
  help: string
  meta?: string
}) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-3.5">
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-flore-border/70 bg-flore-subtle text-flore-primary">
          <Icon className="h-5 w-5" aria-hidden="true" />
          <span
            className="absolute -top-1.5 -start-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-flore-gold text-[10px] font-bold text-flore-text-primary"
            aria-hidden="true"
          >
            {index}
          </span>
        </span>
        <h2 id={id} className="font-amiri text-2xl font-bold" dir="auto">
          {title}
        </h2>
        {meta && (
          <span
            className="ms-auto rounded-full bg-flore-subtle px-3 py-1.5 text-xs font-bold text-flore-primary"
            dir="auto"
          >
            {meta}
          </span>
        )}
      </div>
      <p className="mt-2 text-sm text-flore-text-secondary" dir="auto">
        {help}
      </p>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

export default function AtelierPage() {
  const { t, lang, dir } = useLanguage()
  const { addItem } = useCart()

  const supabaseRef = useRef(createClient())
  const supabase = supabaseRef.current

  // ───────────────────────────────────────────────────────────
  // Data
  // ───────────────────────────────────────────────────────────

  const [flowers, setFlowers] = useState<Flower[]>([])
  const [greeneries, setGreeneries] = useState<Greenery[]>([])
  const [containers, setContainers] = useState<Container[]>([])
  const [bouquetSizes, setBouquetSizes] = useState<BouquetSize[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // ───────────────────────────────────────────────────────────
  // Selection — persists while the customer moves between steps
  // ───────────────────────────────────────────────────────────

  const [selectedFlowers, setSelectedFlowers] =
    useState<Record<string, number>>({})

  const [selectedGreenery, setSelectedGreenery] =
    useState<Record<string, number>>({})

  const [selectedContainer, setSelectedContainer] =
    useState<string | null>(null)

  const [selectedSize, setSelectedSize] = useState<string>("")

  const [giftMessage, setGiftMessage] = useState("")

  // ───────────────────────────────────────────────────────────
  // Wizard
  // ───────────────────────────────────────────────────────────

  const [activeStep, setActiveStep] = useState<StepKey>("flowers")
  const [maxUnlocked, setMaxUnlocked] = useState(0)

  const contentRef = useRef<HTMLDivElement | null>(null)

  // ───────────────────────────────────────────────────────────
  // UI
  // ───────────────────────────────────────────────────────────

  const [colorFilter, setColorFilter] = useState("all")
  const [showPresets, setShowPresets] = useState(true)
  const [added, setAdded] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const addedTimerRef = useRef<number | null>(null)
  const resetTimerRef = useRef<number | null>(null)

  // ───────────────────────────────────────────────────────────
  // AI Preview
  // ───────────────────────────────────────────────────────────

  const [aiImageUrl, setAiImageUrl] = useState<string | null>(null)
  const [isGeneratingAi, setIsGeneratingAi] = useState(false)
  const [aiRemaining, setAiRemaining] = useState<number | null>(null)
  const [aiFailed, setAiFailed] = useState(false)

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current)
      }
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  // ───────────────────────────────────────────────────────────
  // Load Data — the queries and the error semantics are unchanged:
  // flowers + containers are required, greenery + sizes are optional.
  // ───────────────────────────────────────────────────────────

  useEffect(() => {
    let isMounted = true

    async function loadData() {
      try {
        setError(null)

        const [flowersRes, containersRes, greeneryRes, sizesRes] = await Promise.all([
          supabase
            .from("flower_types")
            .select("*")
            .eq("in_stock", true)
            .order("price"),

          supabase
            .from("vase_options")
            .select("*")
            .eq("in_stock", true)
            .order("price"),

          supabase
            .from("greenery_options")
            .select("*")
            .eq("in_stock", true)
            .order("price"),

          supabase
            .from("bouquet_sizes")
            .select("*")
            .order("stem_count"),
        ])

        if (!isMounted) return

        if (flowersRes.error || containersRes.error) {
          console.error("[atelier] load error:", flowersRes.error || containersRes.error)
          throw new Error("load-failed")
        }

        if (greeneryRes.error) {
          console.warn("[atelier] greenery_options unavailable:", greeneryRes.error.message)
        }
        if (sizesRes.error) {
          console.warn("[atelier] bouquet_sizes unavailable:", sizesRes.error.message)
        }

        setFlowers((flowersRes.data || []) as Flower[])
        setContainers((containersRes.data || []) as Container[])
        setGreeneries((greeneryRes.data || []) as Greenery[])
        setBouquetSizes((sizesRes.data || []) as BouquetSize[])
      } catch (err: unknown) {
        if (!isMounted) return

        console.error("[atelier] loadData failed:", err)

        setError("load-failed")
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadData()

    return () => {
      isMounted = false
    }
  }, [supabase])

  // ───────────────────────────────────────────────────────────
  // Default Size — prefer the 20-stem classic, fall back to the
  // smallest available size (the server applies the same rules).
  // ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (bouquetSizes.length === 0) return

    const currentExists = bouquetSizes.some(
      size => size.key === selectedSize
    )

    if (!currentExists) {
      const classic = bouquetSizes.find(
        size => size.key === "classic"
      )

      setSelectedSize(
        classic?.key || bouquetSizes[0].key
      )
    }
  }, [bouquetSizes, selectedSize])

  // ───────────────────────────────────────────────────────────
  // Bilingual names
  // ───────────────────────────────────────────────────────────

  const nameOf = useCallback(
    (row: { name: string; name_ar: string | null }) =>
      lang === "en" ? row.name : (row.name_ar || row.name),
    [lang]
  )

  const containerLabelOf = useCallback(
    (container: Container) =>
      lang === "en"
        ? container.name || t(CONTAINER_LABEL_KEYS[container.container_type])
        : container.name_ar || t(CONTAINER_LABEL_KEYS[container.container_type]),
    [lang, t]
  )

  const sizeLabelOf = useCallback(
    (size: BouquetSize) =>
      SIZE_LABEL_KEYS[size.key]
        ? t(SIZE_LABEL_KEYS[size.key])
        : size.label_ar,
    [t]
  )

  const sizeDescOf = useCallback(
    (size: BouquetSize) =>
      SIZE_DESC_KEYS[size.key]
        ? t(SIZE_DESC_KEYS[size.key])
        : (size.desc_ar || ""),
    [t]
  )

  // ───────────────────────────────────────────────────────────
  // Derived values
  // ───────────────────────────────────────────────────────────

  const filteredFlowers = useMemo(() => {
    if (colorFilter === "all") {
      return flowers
    }

    return flowers.filter(flower =>
      flowerMatchesColor(flower, colorFilter)
    )
  }, [flowers, colorFilter])

  const flowersTotalPrice = useMemo(() => {
    return Object.entries(selectedFlowers).reduce(
      (sum, [id, qty]) => {
        const flower = flowers.find(
          item => item.id === id
        )

        return (
          sum +
          (flower?.price || 0) * qty
        )
      },
      0
    )
  }, [selectedFlowers, flowers])

  const greeneryTotalPrice = useMemo(() => {
    return Object.entries(selectedGreenery).reduce(
      (sum, [id, qty]) => {
        const greenery = greeneries.find(
          item => item.id === id
        )

        return (
          sum +
          (greenery?.price || 0) * qty
        )
      },
      0
    )
  }, [selectedGreenery, greeneries])

  const selectedContainerObj = useMemo(
    () =>
      containers.find(
        container =>
          container.id === selectedContainer
      ),
    [containers, selectedContainer]
  )

  const selectedSizeObj = useMemo(
    () =>
      bouquetSizes.find(
        size => size.key === selectedSize
      ),
    [bouquetSizes, selectedSize],
  )

  const sizeMultiplier =
    selectedSizeObj?.price_multiplier || 1

  const containerPrice = selectedContainerObj?.price || 0

  // ── Authoritative pricing rule (mirrors app/api/orders/create):
  //    total = (flowers + greenery + container) × size multiplier.
  //    The client only *estimates*; the server recomputes at checkout.
  const totalPrice = useMemo(() => {
    const bouquetSubtotal =
      flowersTotalPrice +
      greeneryTotalPrice +
      containerPrice

    return bouquetSubtotal * sizeMultiplier
  }, [
    flowersTotalPrice,
    greeneryTotalPrice,
    containerPrice,
    sizeMultiplier,
  ])

  const flowerTypesCount = useMemo(
    () => Object.keys(selectedFlowers).length,
    [selectedFlowers]
  )

  const greeneryTypesCount = useMemo(
    () => Object.keys(selectedGreenery).length,
    [selectedGreenery]
  )

  const totalFlowers = useMemo(
    () =>
      Object.values(selectedFlowers).reduce(
        (total, qty) => total + qty,
        0
      ),
    [selectedFlowers]
  )

  // A selected size is a contractual stem count, not just a price multiplier.
  // If size data is unavailable, keep the existing graceful fallback.
  const isStemCountComplete =
    totalFlowers > 0 &&
    (!selectedSizeObj || totalFlowers === selectedSizeObj.stem_count)

  const stemCountStatusText = selectedSizeObj
    ? totalFlowers === selectedSizeObj.stem_count
      ? t("atelier.size.stemsComplete", { target: selectedSizeObj.stem_count })
      : totalFlowers < selectedSizeObj.stem_count
        ? t("atelier.size.stemsRemaining", {
            count: selectedSizeObj.stem_count - totalFlowers,
            target: selectedSizeObj.stem_count,
          })
        : t("atelier.size.stemsExcess", {
            count: totalFlowers - selectedSizeObj.stem_count,
            target: selectedSizeObj.stem_count,
          })
    : ""

  const totalGreenery = useMemo(
    () =>
      Object.values(selectedGreenery).reduce(
        (total, qty) => total + qty,
        0
      ),
    [selectedGreenery]
  )

  const hasSelection =
    flowerTypesCount > 0 ||
    greeneryTypesCount > 0 ||
    selectedContainer !== null

  const composition = useMemo(
    () =>
      buildComposition(
        selectedFlowers,
        flowers,
        selectedGreenery,
        greeneries
      ),
    [selectedFlowers, flowers, selectedGreenery, greeneries]
  )

  const hasVisual =
    composition.nodes.length > 0 || selectedContainerObj !== null

  const liveSummary = t("atelier.summary.live", {
    types: flowerTypesCount,
    stems: totalFlowers,
    total: formatPrice(totalPrice, t("common.currency")),
  })

  const quotaText =
    aiRemaining === null
      ? t("atelier.ai.quotaInitial")
      : aiRemaining > 0
        ? t("atelier.ai.quotaLeft", { count: aiRemaining })
        : t("atelier.ai.quotaExhausted")

  const stepIndex = useMemo(
    () => STEPS.findIndex(step => step.key === activeStep),
    [activeStep]
  )

  const isLastStep = stepIndex === STEPS.length - 1

  // ───────────────────────────────────────────────────────────
  // Quantities — capped to the API contract, friendly toasts
  // instead of silent rejections.
  // ───────────────────────────────────────────────────────────

  const updateFlowerQty = useCallback(
    (id: string, delta: number) => {
      setSelectedFlowers(prev => {
        const current = prev[id] || 0
        const isNewType = current === 0 && delta > 0
        const typeCount = Object.keys(prev).length

        if (
          isNewType &&
          typeCount >= MAX_FLOWER_TYPES &&
          delta > 0
        ) {
          toast.info(t("atelier.limit.types"))
          return prev
        }

        if (delta > 0 && current >= MAX_PER_TYPE) {
          toast.info(t("atelier.limit.qty"))
          return prev
        }

        const qty = Math.max(0, current + delta)

        const next = { ...prev }

        if (qty === 0) {
          delete next[id]
        } else {
          next[id] = qty
        }

        return next
      })

      setAiImageUrl(null)
    },
    [t]
  )

  const updateGreeneryQty = useCallback(
    (id: string, delta: number) => {
      setSelectedGreenery(prev => {
        const current = prev[id] || 0
        const isNewType = current === 0 && delta > 0
        const typeCount = Object.keys(prev).length

        if (
          isNewType &&
          typeCount >= MAX_GREENERY_TYPES &&
          delta > 0
        ) {
          toast.info(t("atelier.limit.types"))
          return prev
        }

        if (delta > 0 && current >= MAX_PER_TYPE) {
          toast.info(t("atelier.limit.qty"))
          return prev
        }

        const qty = Math.max(0, current + delta)

        const next = { ...prev }

        if (qty === 0) {
          delete next[id]
        } else {
          next[id] = qty
        }

        return next
      })

      setAiImageUrl(null)
    },
    [t]
  )

  // ───────────────────────────────────────────────────────────
  // Presets — same matching logic; unavailable becomes a toast.
  // ───────────────────────────────────────────────────────────

  const applyPreset = useCallback(
    (presetId: string) => {
      const next: Record<string, number> = {}

      if (presetId === "romantic") {
        const romanticFlowers = flowers.filter(
          flower =>
            flowerMatchesColor(
              flower,
              "#e11d48"
            ) ||
            flowerMatchesColor(
              flower,
              "#ff6b9d"
            )
        )

        romanticFlowers
          .slice(0, 2)
          .forEach((flower, index) => {
            next[flower.id] =
              index === 0 ? 5 : 3
          })
      }

      if (presetId === "elegant") {
        const elegantFlowers =
          flowers.filter(flower => {
            const text =
              `${flower.name_ar || ""} ${flower.name || ""
                }`.toLowerCase()

            return (
              text.includes("أوركيد") ||
              text.includes("اوركيد") ||
              text.includes("orchid") ||
              text.includes("كالا") ||
              text.includes("calla") ||
              text.includes("لافندر") ||
              text.includes("lavender") ||
              flowerMatchesColor(
                flower,
                "#a855f7"
              )
            )
          })

        elegantFlowers
          .slice(0, 2)
          .forEach((flower, index) => {
            next[flower.id] =
              index === 0 ? 4 : 2
          })
      }

      if (presetId === "fresh") {
        const whiteFlowers =
          flowers.filter(flower =>
            flowerMatchesColor(
              flower,
              "#f8fafc"
            )
          )

        whiteFlowers
          .slice(0, 2)
          .forEach((flower, index) => {
            next[flower.id] =
              index === 0 ? 6 : 2
          })
      }

      if (presetId === "sunshine") {
        const sunnyFlowers =
          flowers.filter(flower => {
            const text =
              `${flower.name_ar || ""} ${flower.name || ""
                }`.toLowerCase()

            return (
              flowerMatchesColor(
                flower,
                "#fbbf24"
              ) ||
              text.includes("عباد الشمس") ||
              text.includes("sunflower") ||
              text.includes("دوار الشمس") ||
              text.includes("برتقال")
            )
          })

        sunnyFlowers
          .slice(0, 2)
          .forEach((flower, index) => {
            next[flower.id] =
              index === 0 ? 5 : 2
          })
      }

      if (Object.keys(next).length === 0) {
        toast.info(t("atelier.preset.unavailable"))
        return
      }

      setSelectedFlowers(next)
      setShowPresets(false)
      setAiImageUrl(null)
    },
    [flowers, t]
  )

  // ───────────────────────────────────────────────────────────
  // Reset — two-step confirmation so a slip never wipes a design
  // ───────────────────────────────────────────────────────────

  const clearAll = useCallback(() => {
    setSelectedFlowers({})
    setSelectedGreenery({})
    setSelectedContainer(null)

    if (bouquetSizes.length > 0) {
      const classic = bouquetSizes.find(
        size => size.key === "classic"
      )

      setSelectedSize(
        classic?.key || bouquetSizes[0].key
      )
    } else {
      setSelectedSize("")
    }

    setGiftMessage("")
    setShowPresets(true)
    setAiImageUrl(null)
    setAiRemaining(null)
    setAiFailed(false)
    setAdded(false)
    setColorFilter("all")
    setActiveStep("flowers")
    setMaxUnlocked(0)
  }, [bouquetSizes])

  const handleReset = useCallback(() => {
    if (!confirmReset) {
      setConfirmReset(true)

      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }

      resetTimerRef.current = window.setTimeout(
        () => setConfirmReset(false),
        4000
      )

      return
    }

    setConfirmReset(false)

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current)
    }

    clearAll()
  }, [confirmReset, clearAll])

  // ───────────────────────────────────────────────────────────
  // Selection handlers
  // ───────────────────────────────────────────────────────────

  const handleContainerSelect = useCallback(
    (containerId: string) => {
      setSelectedContainer(prev =>
        prev === containerId
          ? null
          : containerId
      )

      setAiImageUrl(null)
    },
    []
  )

  const handleSizeSelect = useCallback(
    (sizeKey: string) => {
      setSelectedSize(sizeKey)
      setAiImageUrl(null)
    },
    []
  )

  // ───────────────────────────────────────────────────────────
  // Wizard navigation — validation happens before advancing,
  // and every step stays reachable once it has been unlocked.
  // ───────────────────────────────────────────────────────────

  const scrollToStep = useCallback(() => {
    // jsdom has no scrollIntoView; smoothness comes from the global
    // scroll-behavior (and respects prefers-reduced-motion via CSS).
    contentRef.current?.scrollIntoView?.({ block: "start" })
  }, [])

  const stepIsValid = useCallback(
    (step: StepKey) => {
      if (step === "flowers") {
        return totalFlowers > 0
      }

      if (step === "size" && selectedSizeObj) {
        return totalFlowers === selectedSizeObj.stem_count
      }

      // Greenery, container, size and message are optional when size data is unavailable.
      return true
    },
    [totalFlowers, selectedSizeObj]
  )

  const goToStep = useCallback(
    (index: number) => {
      if (index > maxUnlocked || index === stepIndex) return

      setActiveStep(STEPS[index].key)
      scrollToStep()
    },
    [maxUnlocked, stepIndex, scrollToStep]
  )

  const nextStep = useCallback(() => {
    if (!stepIsValid(activeStep)) {
      toast.error(
        activeStep === "size" && selectedSizeObj
          ? t("atelier.validation.stemCount", { count: selectedSizeObj.stem_count })
          : t("atelier.validation.needFlowers")
      )
      return
    }

    const nextIndex = Math.min(stepIndex + 1, STEPS.length - 1)

    setActiveStep(STEPS[nextIndex].key)
    setMaxUnlocked(current => Math.max(current, nextIndex))
    scrollToStep()
  }, [activeStep, stepIndex, stepIsValid, selectedSizeObj, t, scrollToStep])

  const prevStep = useCallback(() => {
    const prevIndex = Math.max(stepIndex - 1, 0)

    setActiveStep(STEPS[prevIndex].key)
    scrollToStep()
  }, [stepIndex, scrollToStep])

  // ───────────────────────────────────────────────────────────
  // AI Preview — same API contract and quota accounting. The
  // illustrative composition stays visible under the loading
  // overlay, and failures never masquerade as a generated image.
  // ───────────────────────────────────────────────────────────

  const handleGenerateAiPreview =
    useCallback(async () => {
      if (totalFlowers === 0) {
        toast.error(t("atelier.ai.needFlowers"))
        return
      }

      if (!isStemCountComplete) {
        toast.error(t("atelier.validation.stemCount", {
          count: selectedSizeObj?.stem_count || totalFlowers,
        }))
        return
      }

      if (isGeneratingAi) {
        return
      }

      if (aiRemaining === 0) {
        toast.error(t("atelier.ai.quotaExhausted"))
        return
      }

      setIsGeneratingAi(true)
      setAiFailed(false)
      setAiImageUrl(null)

      try {
        const res = await fetch(
          "/api/atelier/generate-preview",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              flowers:
                Object.entries(
                  selectedFlowers
                ).map(([id, qty]) => ({
                  id,
                  qty,
                })),

              greenery:
                Object.entries(
                  selectedGreenery
                ).map(([id, qty]) => ({
                  id,
                  qty,
                })),

              containerId:
                selectedContainer,

              sizeKey:
                selectedSize,
            }),
          }
        )

        const data = (await res.json()) as {
          imageUrl?: string
          remaining?: number
          error?: string
        }

        if (!res.ok) {
          // Arabic users get the exact server message; English users
          // get a clean translated one (server messages are Arabic).
          toast.error(
            lang === "ar" && data.error
              ? data.error
              : t("atelier.ai.errorGeneric")
          )

          setAiFailed(true)

          if (
            typeof data.remaining ===
            "number"
          ) {
            setAiRemaining(
              data.remaining
            )
          }

          return
        }

        if (!data.imageUrl) {
          throw new Error(
            "AI response did not include imageUrl"
          )
        }

        setAiImageUrl(data.imageUrl)
        setAiFailed(false)

        if (
          typeof data.remaining ===
          "number"
        ) {
          setAiRemaining(
            data.remaining
          )
        }
      } catch (err) {
        console.error(
          "[atelier] AI preview failed:",
          err
        )

        setAiFailed(true)
        toast.error(t("atelier.ai.errorGeneric"))
      } finally {
        setIsGeneratingAi(false)
      }
    }, [
      totalFlowers,
      isStemCountComplete,
      selectedSizeObj,
      isGeneratingAi,
      aiRemaining,
      selectedFlowers,
      selectedGreenery,
      selectedContainer,
      selectedSize,
      lang,
      t,
    ])

  // ───────────────────────────────────────────────────────────
  // Add To Cart — the payload keeps the exact contract the
  // checkout route expects. Every container (including wraps)
  // travels through vaseId because that is the field the server
  // prices and validates ("vaseId يمثل الآن الحاوية الموحّدة").
  // ───────────────────────────────────────────────────────────

  const handleAddToCart = useCallback(() => {
    if (totalFlowers === 0) {
      toast.error(t("atelier.ai.needFlowers"))
      return
    }

    if (!isStemCountComplete) {
      toast.error(t("atelier.validation.stemCount", {
        count: selectedSizeObj?.stem_count || totalFlowers,
      }))
      return
    }

    const listByLang = (forLang: "ar" | "en") => {
      const separator = forLang === "ar" ? "، " : ", "

      return Object.entries(selectedFlowers)
        .map(([id, qty]) => {
          const flower = flowers.find(
            item => item.id === id
          )

          if (!flower) return ""

          const name =
            forLang === "ar"
              ? flower.name_ar || flower.name
              : flower.name

          return `${name} ×${qty}`
        })
        .filter(Boolean)
        .join(separator)
    }

    const flowerListAr = listByLang("ar")
    const flowerListEn = listByLang("en")
    const activeList = lang === "en" ? flowerListEn : flowerListAr

    const nameAr = `باقة مخصصة — ${flowerListAr}`
    const nameEn = `Custom bouquet — ${flowerListEn}`
    const bouquetName = lang === "en" ? nameEn : nameAr

    const now =
      new Date().toISOString()

    const containerName =
      selectedContainerObj
        ? containerLabelOf(selectedContainerObj)
        : ""

    const sizeName =
      selectedSizeObj
        ? sizeLabelOf(selectedSizeObj)
        : ""

    const descriptionParts = [
      t("atelier.custom.flowers", { list: activeList }),
    ]

    if (containerName) {
      descriptionParts.push(
        t("atelier.custom.container", { name: containerName })
      )
    }

    if (sizeName) {
      descriptionParts.push(
        t("atelier.custom.size", { name: sizeName })
      )
    }

    if (giftMessage.trim()) {
      descriptionParts.push(
        t("atelier.custom.message", { text: giftMessage.trim() })
      )
    }

    const fallbackImage =
      flowers.find(
        flower =>
          selectedFlowers[flower.id]
      )?.image || ""

    const customProduct: Product = {
      id: `custom-${Date.now()}`,

      name: bouquetName,

      name_en: nameEn,

      category: "custom" as const,

      price: totalPrice,

      currency: "JOD",

      image:
        aiImageUrl ||
        fallbackImage,

      images: [],

      description:
        descriptionParts.join(" | "),

      description_en: null,

      badge: t("atelier.badge"),

      badge_color: "#5E7261",

      in_stock: true,

      model_url: null,

      ar_enabled: false,

      created_at: now,

      updated_at: now,
    }

    addItem({
      product: customProduct,

      quantity: 1,

      customization: {
        flowers:
          Object.entries(
            selectedFlowers
          ).map(([id, qty]) => {
            const flower =
              flowers.find(
                item => item.id === id
              )

            const name = lang === "en"
              ? flower?.name || ""
              : flower?.name_ar || flower?.name || ""

            return `${name} ×${qty}`
          }),

        // Cart display keeps the wrap/vase wording split; the
        // server rebuilds these strings from bouquet_selection.
        wrap:
          selectedContainerObj
            ?.container_type ===
            "wrap"
            ? containerName
            : "",

        vase:
          selectedContainerObj
            ?.container_type !==
            "wrap"
            ? containerName
            : "",

        message:
          giftMessage,
      },

      bouquetSelection: {
        flowers:
          Object.entries(
            selectedFlowers
          ).map(([id, qty]) => ({
            id,
            qty,
          })),

        greenery:
          Object.entries(
            selectedGreenery
          ).map(([id, qty]) => ({
            id,
            qty,
          })),

        // The unified container the server prices and validates.
        wrapId: null,

        vaseId: selectedContainerObj
          ? selectedContainerObj.id
          : null,

        sizeKey: selectedSize,
      },
    })

    notifyAddedToCart(
      t("toast.added", { name: t("atelier.custom.name") }),
      t("toast.viewCart")
    )

    setAdded(true)

    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current)
    }

    addedTimerRef.current = window.setTimeout(
      () => setAdded(false),
      3000
    )
  }, [
    totalFlowers,
    isStemCountComplete,
    selectedFlowers,
    selectedGreenery,
    selectedSize,
    flowers,
    selectedContainerObj,
    selectedSizeObj,
    totalPrice,
    giftMessage,
    addItem,
    aiImageUrl,
    lang,
    t,
    containerLabelOf,
    sizeLabelOf,
  ])

  // ───────────────────────────────────────────────────────────
  // Loading
  // ───────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flore-atelier-page flex min-h-screen items-center justify-center bg-flore-bg px-4">
        <div className="text-center">
          <span
            className="mx-auto mb-5 block h-14 w-14 animate-spin rounded-full border-2 border-flore-subtle border-t-flore-primary"
            aria-hidden="true"
          />
          <p className="flore-eyebrow mb-2">{t("atelier.eyebrow")}</p>
          <p className="text-sm text-flore-text-secondary" dir="auto">
            {t("atelier.loading")}
          </p>
        </div>
      </div>
    )
  }

  // ───────────────────────────────────────────────────────────
  // Error — رسالة ودّية للعميل، التفاصيل التقنية في الـ console فقط
  // ───────────────────────────────────────────────────────────

  if (error) {
    return (
      <div className="flore-atelier-page flex min-h-screen items-center justify-center bg-flore-bg px-4">
        <div className="max-w-sm mx-auto rounded-3xl border border-flore-border/70 bg-flore-card p-10 text-center shadow-luxury-soft">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-flore-error/10">
            <AlertCircle className="h-9 w-9 text-flore-error" strokeWidth={1.5} aria-hidden="true" />
          </div>

          <h1 className="font-amiri text-2xl font-bold text-flore-text-primary mb-2" dir="auto">
            {t("atelier.error.title")}
          </h1>

          <p className="text-sm leading-loose text-flore-text-secondary mb-8" dir="auto">
            {t("atelier.error.text")}
          </p>

          <Button
            variant="primary"
            onClick={() => window.location.reload()}
            className="mx-auto"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("atelier.error.retry")}
          </Button>
        </div>
      </div>
    )
  }

  // ───────────────────────────────────────────────────────────
  // Render helpers
  // ───────────────────────────────────────────────────────────

  const flowersMeta =
    flowerTypesCount > 0
      ? t("atelier.summary.flowersValue", {
        types: flowerTypesCount,
        stems: totalFlowers,
      })
      : undefined

  const greeneryMeta =
    greeneryTypesCount > 0
      ? t("atelier.summary.pieces", { count: totalGreenery })
      : undefined

  /** The shared summary card — one instance per breakpoint, ids suffixed. */
  const renderSummaryCard = (variant: "desktop" | "mobile") => (
    <div className="overflow-hidden rounded-3xl border border-flore-border/70 bg-flore-card shadow-luxury">
      <div className="border-b border-flore-border/60 px-6 py-5 text-center">
        <h2
          id={`atelier-summary-title-${variant}`}
          className="font-amiri text-xl font-bold text-flore-text-primary"
          dir="auto"
        >
          {t("atelier.summary.title")}
        </h2>
      </div>

      {/* Preview slot */}
      <div className="relative aspect-[3/4] overflow-hidden border-b border-flore-border/60 bg-gradient-to-b from-flore-bg-alt to-flore-subtle/40">
        {aiImageUrl ? (
          <>
            <Image
              src={aiImageUrl}
              alt={t("atelier.ai.previewAlt")}
              fill
              sizes="(max-width: 1024px) 100vw, 400px"
              className="object-cover"
            />

            <span
              className="absolute top-3 start-3 z-10 rounded-full bg-flore-primary px-3 py-1 text-xs font-bold text-white"
              dir="auto"
            >
              {t("atelier.ai.badge")}
            </span>
          </>
        ) : (
          <>
            {hasVisual && (
              <div
                className="absolute bottom-[36%] left-1/2 h-5 w-[62%] -translate-x-1/2 rounded-[100%] bg-flore-text-primary/10 blur-md"
                aria-hidden="true"
              />
            )}

            <div
              className="absolute inset-x-0 bottom-[36%] top-0"
              aria-hidden="true"
            >
              {composition.nodes.map(node => (
                <div
                  key={node.key}
                  className="absolute transition-[left,top] duration-500 ease-flore"
                  style={{
                    left: `${node.x}%`,
                    top: `${node.y}%`,
                    width: node.width,
                    height: node.height,
                    transform: `translate(-50%, -50%) rotate(${node.rotation}deg)`,
                    zIndex: node.z,
                  }}
                >
                  {node.kind === "flower" ? (
                    node.image ? (
                      <Image
                        src={node.image}
                        alt=""
                        width={node.width}
                        height={node.height}
                        className="h-full w-full rounded-full border-2 border-white object-cover shadow-luxury-soft"
                      />
                    ) : (
                      <div
                        className="h-full w-full rounded-full border-2 border-white shadow-luxury-soft"
                        style={{ backgroundColor: node.color }}
                      />
                    )
                  ) : node.image ? (
                    <Image
                      src={node.image}
                      alt=""
                      width={node.width}
                      height={node.height}
                      className="h-full w-full rounded-full border border-white/70 object-cover"
                    />
                  ) : (
                    <div
                      className="h-full w-full rounded-full"
                      style={{
                        background:
                          "linear-gradient(160deg, var(--flore-sage), var(--flore-primary-dark))",
                      }}
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Container zone */}
            <div
              className="absolute inset-x-0 bottom-0 flex h-[38%] items-end justify-center pb-4"
              aria-hidden="true"
            >
              {selectedContainerObj &&
                (selectedContainerObj.image ? (
                  <div className="relative h-full w-[72%] overflow-hidden rounded-t-3xl">
                    <Image
                      src={selectedContainerObj.image}
                      alt=""
                      fill
                      sizes="(max-width: 1024px) 100vw, 400px"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <ContainerSilhouette
                    type={selectedContainerObj.container_type}
                  />
                ))}
            </div>

            {hasVisual && (
              <span
                className="absolute top-3 start-3 z-20 rounded-full border border-flore-border/70 bg-flore-card/90 px-3 py-1 text-[11px] font-bold text-flore-text-secondary backdrop-blur-sm"
                dir="auto"
              >
                {t("atelier.preview.illustrative")}
              </span>
            )}

            {composition.overflow > 0 && (
              <span
                className="absolute bottom-3 end-3 z-20 rounded-full border border-flore-border/60 bg-flore-card/95 px-2.5 py-1 text-[11px] font-bold text-flore-text-primary shadow-luxury-soft"
                dir="auto"
              >
                {t("atelier.overflow", { count: composition.overflow })}
              </span>
            )}

            {!hasVisual && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <Flower2 className="h-10 w-10 text-flore-sage" strokeWidth={1.25} aria-hidden="true" />

                <p className="max-w-[220px] text-xs leading-relaxed text-flore-text-secondary" dir="auto">
                  {t("atelier.summary.empty")}
                </p>
              </div>
            )}

            {isGeneratingAi && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-flore-bg/85 p-6 text-center backdrop-blur-[2px]">
                <span
                  className="h-10 w-10 animate-spin rounded-full border-2 border-flore-primary/20 border-t-flore-primary"
                  aria-hidden="true"
                />

                <p className="text-sm font-bold text-flore-text-primary" dir="auto">
                  {t("atelier.ai.generating")}
                </p>

                <p className="text-xs text-flore-text-secondary" dir="auto">
                  {t("atelier.ai.generatingHint")}
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Rows */}
      <div className="space-y-4 p-6">
        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-flore-text-secondary" dir="auto">
              {t("atelier.summary.flowers")}
            </span>

            <span className="flex items-baseline gap-2">
              <span className="font-bold text-flore-text-primary" dir="auto">
                {flowerTypesCount > 0
                  ? t("atelier.summary.flowersValue", {
                    types: flowerTypesCount,
                    stems: totalFlowers,
                  })
                  : "—"}
              </span>

              {flowersTotalPrice > 0 && (
                <span className="text-xs font-medium text-flore-text-secondary">
                  <span className="flore-price" dir="ltr">
                    {formatPrice(flowersTotalPrice, "")}
                  </span>{" "}
                  {t("common.currency")}
                </span>
              )}
            </span>
          </div>

          {greeneries.length > 0 && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-flore-text-secondary" dir="auto">
                {t("atelier.summary.greenery")}
              </span>

              <span className="flex items-baseline gap-2">
                <span className="font-bold text-flore-text-primary" dir="auto">
                  {greeneryTypesCount > 0
                    ? t("atelier.summary.pieces", { count: totalGreenery })
                    : "—"}
                </span>

                {greeneryTotalPrice > 0 && (
                  <span className="text-xs font-medium text-flore-text-secondary">
                    <span className="flore-price" dir="ltr">
                      {formatPrice(greeneryTotalPrice, "")}
                    </span>{" "}
                    {t("common.currency")}
                  </span>
                )}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <span className="text-flore-text-secondary" dir="auto">
              {t("atelier.summary.container")}
            </span>

            <span className="flex items-baseline gap-2">
              <span className="font-bold text-flore-text-primary" dir="auto">
                {selectedContainerObj
                  ? containerLabelOf(selectedContainerObj)
                  : "—"}
              </span>

              {containerPrice > 0 && (
                <span className="text-xs font-medium text-flore-text-secondary">
                  <span className="flore-price" dir="ltr">
                    {formatPrice(containerPrice, "")}
                  </span>{" "}
                  {t("common.currency")}
                </span>
              )}
            </span>
          </div>

          {bouquetSizes.length > 0 && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-flore-text-secondary" dir="auto">
                {t("atelier.summary.size")}
              </span>

              <span className="font-bold text-flore-text-primary" dir="auto">
                {selectedSizeObj
                  ? `${sizeLabelOf(selectedSizeObj)} · ${t("atelier.size.stems", { count: selectedSizeObj.stem_count })}`
                  : "—"}
              </span>
            </div>
          )}

          {selectedSizeObj && !isStemCountComplete && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-flore-gold/10 px-3 py-2 text-xs font-medium text-flore-text-primary"
              dir="auto"
            >
              {stemCountStatusText}
            </p>
          )}
        </div>

        {/* Estimated total */}
        <div className="space-y-2 border-t border-dashed border-flore-border pt-4">
          {sizeMultiplier !== 1 && (
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-flore-text-secondary" dir="auto">
                {t("atelier.summary.multiplier", { value: sizeMultiplier })}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="font-bold text-flore-text-primary" dir="auto">
              {t("atelier.summary.estimated")}
            </span>

            <span className="font-amiri text-2xl font-bold text-flore-primary">
              <span
                data-testid={`atelier-total-${variant}`}
                className="flore-price"
                dir="ltr"
              >
                {formatPrice(totalPrice, "")}
              </span>
              <span className="text-sm"> {t("common.currency")}</span>
            </span>
          </div>

          <p className="text-xs text-flore-text-secondary" dir="auto">
            {t("atelier.summary.priceNote")}
          </p>
        </div>

        {/* CTAs */}
        <Button
          variant="primary"
          size="lg"
          className="w-full"
          onClick={handleGenerateAiPreview}
          disabled={!isStemCountComplete || aiRemaining === 0}
          isLoading={isGeneratingAi}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {aiImageUrl
            ? t("atelier.ai.regenerate")
            : aiFailed
              ? t("atelier.ai.retry")
              : t("atelier.ai.show")}
        </Button>

        {aiFailed && !isGeneratingAi && (
          <p className="text-center text-xs text-flore-error" dir="auto">
            {t("atelier.ai.errorGeneric")}
          </p>
        )}

        <p className="text-center text-xs text-flore-text-secondary" dir="auto">
          {t("atelier.ai.disclaimer")}
        </p>

        <p className="text-center text-xs text-flore-text-secondary" dir="auto">
          {quotaText}
        </p>

        <Button
          variant="gold"
          size="lg"
          className="w-full"
          onClick={handleAddToCart}
          disabled={!isStemCountComplete || added}
        >
          {added ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              {t("atelier.added")}
            </>
          ) : (
            <>
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {t("atelier.add")}
            </>
          )}
        </Button>

        {hasSelection && (
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "w-full",
              confirmReset && "text-flore-error hover:text-flore-error"
            )}
            onClick={handleReset}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {confirmReset
              ? t("atelier.reset.confirm")
              : t("atelier.reset")}
          </Button>
        )}
      </div>
    </div>
  )

  // ───────────────────────────────────────────────────────────
  // Render
  // ───────────────────────────────────────────────────────────

  const nextIcon = (
    <ChevronLeft
      className={cn("h-4 w-4", dir === "ltr" && "rotate-180")}
      aria-hidden="true"
    />
  )

  const backIcon = (
    <ChevronRight
      className={cn("h-4 w-4", dir === "ltr" && "rotate-180")}
      aria-hidden="true"
    />
  )

  return (
    <div className="flore-atelier-page min-h-screen bg-flore-bg pb-44 md:pb-16">
      <div className="flore-container py-8 md:py-14">

        {/* ─────────────────────────────────────────────── */}
        {/* Header */}
        {/* ─────────────────────────────────────────────── */}

        <header className="text-center">
          <p className="flore-eyebrow">{t("atelier.eyebrow")}</p>

          <h1 className="mt-4 font-amiri text-4xl font-bold text-flore-text-primary md:text-5xl" dir="auto">
            {t("atelier.title")}
          </h1>

          <div className="my-4 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px w-12 bg-flore-gold-dark/50" />
            <span className="h-1 w-1 rotate-45 bg-flore-gold-dark" />
            <span className="h-px w-12 bg-flore-gold-dark/50" />
          </div>

          <p className="mx-auto max-w-lg leading-relaxed text-flore-text-secondary" dir="auto">
            {t("atelier.subtitle")}
          </p>
        </header>

        <p role="status" aria-atomic="true" className="sr-only">
          {liveSummary}
        </p>

        {/* ─────────────────────────────────────────────── */}
        {/* Stepper */}
        {/* ─────────────────────────────────────────────── */}

        <nav aria-label={t("atelier.progress")} className="mt-10 mb-8 md:mb-10">
          <ol
            className="flex items-center justify-center gap-1 overflow-x-auto pb-2 md:gap-2"
            role="list"
          >
            {STEPS.map((step, idx) => {
              const isActive = idx === stepIndex
              const isPast = idx < stepIndex
              const isUnlocked = idx <= maxUnlocked

              return (
                <li key={step.key} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => goToStep(idx)}
                    disabled={!isUnlocked}
                    aria-current={isActive ? "step" : undefined}
                    aria-label={t(step.titleKey)}
                    title={t(step.titleKey)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 py-2",
                      !isUnlocked && "cursor-not-allowed opacity-35"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors duration-200",
                        isActive
                          ? "border-flore-primary bg-flore-primary text-white"
                          : isPast
                            ? "border-flore-primary text-flore-primary"
                            : "border-flore-border text-flore-text-secondary"
                      )}
                    >
                      {isPast ? (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        String(idx + 1).padStart(2, "0")
                      )}
                    </span>

                    <span
                      className={cn(
                        "hidden whitespace-nowrap text-sm font-medium sm:inline",
                        isActive
                          ? "font-bold text-flore-text-primary"
                          : "text-flore-text-secondary"
                      )}
                      dir="auto"
                    >
                      {t(step.tabKey)}
                    </span>
                  </button>

                  {idx < STEPS.length - 1 && (
                    <span
                      className={cn(
                        "mx-0.5 h-px w-4 md:w-8",
                        idx < maxUnlocked
                          ? "bg-flore-primary/40"
                          : "bg-flore-border"
                      )}
                      aria-hidden="true"
                    />
                  )}
                </li>
              )
            })}
          </ol>

          <p className="mt-1 text-center text-[11px] text-flore-text-secondary" dir="auto">
            {t("atelier.stepOf", {
              current: stepIndex + 1,
              total: STEPS.length,
            })}
          </p>
        </nav>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-5 lg:gap-8">

          {/* ─────────────────────────────────────────────── */}
          {/* Active step */}
          {/* ─────────────────────────────────────────────── */}

          <div ref={contentRef} className="scroll-mt-24 space-y-10 lg:col-span-3">

            {/* ── 1. Flowers ── */}

            {activeStep === "flowers" && (
              <Reveal>
                <section aria-labelledby="atelier-step-flowers">
                  <SectionHeader
                    id="atelier-step-flowers"
                    index={1}
                    icon={Flower2}
                    title={t("atelier.step.flowers")}
                    help={t("atelier.step.flowersHelp")}
                    meta={flowersMeta}
                  />

                  {showPresets && flowerTypesCount === 0 && (
                    <div className="mb-6 rounded-3xl border border-flore-border/70 bg-flore-card p-5 shadow-luxury-soft">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <h3 className="text-sm font-bold text-flore-text-secondary" dir="auto">
                          {t("atelier.presets.title")}
                        </h3>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowPresets(false)}
                        >
                          {t("atelier.presets.skip")}
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        {PRESETS.map(preset => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset.id)}
                            className="flore-lift rounded-2xl border border-flore-border bg-flore-bg p-4 text-start transition-colors hover:border-flore-primary/60"
                          >
                            <preset.icon className="mb-2 h-5 w-5 text-flore-primary" aria-hidden="true" />
                            <p className="text-sm font-bold text-flore-text-primary" dir="auto">
                              {t(preset.labelKey)}
                            </p>
                            <p className="mt-0.5 text-xs text-flore-text-secondary" dir="auto">
                              {t(preset.descKey)}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div
                    className="mb-4 flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label={t("atelier.filter.label")}
                  >
                    {COLOR_FILTERS.map(cf => {
                      const isActive = colorFilter === cf.value

                      return (
                        <button
                          key={cf.value}
                          type="button"
                          onClick={() => setColorFilter(cf.value)}
                          aria-pressed={isActive}
                          className={cn(
                            "flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors",
                            isActive
                              ? "border-flore-primary bg-flore-primary/10 text-flore-primary"
                              : "border-flore-border bg-flore-card text-flore-text-secondary hover:border-flore-primary/50"
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 rounded-full border border-black/10"
                            style={{ background: cf.color }}
                          />
                          <span dir="auto">{t(cf.labelKey)}</span>
                        </button>
                      )
                    })}
                  </div>

                  {flowers.length === 0 ? (
                    <div className="rounded-3xl border border-flore-border/70 bg-flore-card p-10 text-center">
                      <p className="text-flore-text-secondary" dir="auto">
                        {t("atelier.emptyData")}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                      {filteredFlowers.map(flower => {
                        const qty = selectedFlowers[flower.id] || 0
                        const isSelected = qty > 0
                        const name = nameOf(flower)

                        return (
                          <div
                            key={flower.id}
                            className={cn(
                              "flore-product-card flore-lift group relative overflow-hidden rounded-3xl border",
                              isSelected
                                ? "border-flore-primary shadow-luxury"
                                : "border-flore-border/70"
                            )}
                          >
                            <div className="relative h-36 overflow-hidden bg-flore-bg-alt">
                              {flower.image ? (
                                <Image
                                  src={flower.image}
                                  alt={name}
                                  fill
                                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 400px"
                                  className="object-cover transition-transform duration-500 ease-flore group-hover:scale-105"
                                />
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span
                                    className="h-16 w-16 rounded-full opacity-30"
                                    style={{
                                      backgroundColor:
                                        flower.color ||
                                        "#ff6b9d",
                                    }}
                                  />
                                </div>
                              )}

                              {isSelected && (
                                <span className="absolute top-3 start-3 rounded-full bg-flore-primary px-2.5 py-1 text-xs font-bold text-white" dir="ltr">
                                  {qty}
                                </span>
                              )}
                            </div>

                            <div className="space-y-3 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-bold text-flore-text-primary" dir="auto">
                                  {name}
                                </p>

                                <p className="shrink-0 text-sm font-bold text-flore-primary">
                                  <span className="flore-price" dir="ltr">{formatPrice(flower.price, "")}</span>
                                  <span className="text-xs font-medium text-flore-text-secondary"> {t("common.currency")}</span>
                                </p>
                              </div>

                              <div className="flex items-center justify-between rounded-full border border-flore-border bg-flore-subtle">
                                <button
                                  type="button"
                                  onClick={() => updateFlowerQty(flower.id, -1)}
                                  disabled={qty === 0}
                                  aria-label={t("atelier.qty.decrease", { name })}
                                  className="flex h-11 w-11 items-center justify-center rounded-full bg-flore-card text-flore-text-secondary transition-colors hover:bg-flore-bg disabled:opacity-40"
                                >
                                  <Minus className="h-4 w-4" aria-hidden="true" />
                                </button>

                                <span className="min-w-10 text-center text-sm font-bold tabular-nums text-flore-text-primary" aria-hidden="true">
                                  {qty}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => updateFlowerQty(flower.id, 1)}
                                  aria-label={t("atelier.qty.increase", { name })}
                                  className="flex h-11 w-11 items-center justify-center rounded-full bg-flore-primary text-white transition-colors hover:bg-flore-primary-dark"
                                >
                                  <Plus className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {filteredFlowers.length === 0 && flowers.length > 0 && (
                    <div className="mt-4 rounded-3xl border border-flore-border/70 bg-flore-card p-10 text-center">
                      <p className="text-flore-text-secondary" dir="auto">
                        {t("atelier.filter.empty")}
                      </p>

                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={() => setColorFilter("all")}
                      >
                        {t("atelier.filter.emptyReset")}
                      </Button>
                    </div>
                  )}
                </section>
              </Reveal>
            )}

            {/* ── 2. Greenery ── */}

            {activeStep === "greenery" && (
              <Reveal>
                <section aria-labelledby="atelier-step-greenery">
                  <SectionHeader
                    id="atelier-step-greenery"
                    index={2}
                    icon={Leaf}
                    title={t("atelier.step.greenery")}
                    help={t("atelier.step.greeneryHelp")}
                    meta={greeneryMeta}
                  />

                  {greeneries.length === 0 ? (
                    <div className="rounded-3xl border border-flore-border/70 bg-flore-card p-10 text-center">
                      <p className="text-flore-text-secondary" dir="auto">
                        {t("atelier.emptyData")}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                      {greeneries.map(item => {
                        const qty = selectedGreenery[item.id] || 0
                        const isSelected = qty > 0
                        const name = nameOf(item)

                        return (
                          <div
                            key={item.id}
                            className={cn(
                              "flore-product-card flore-lift group relative overflow-hidden rounded-3xl border",
                              isSelected
                                ? "border-flore-primary shadow-luxury"
                                : "border-flore-border/70"
                            )}
                          >
                            <div className="relative h-24 overflow-hidden bg-flore-bg-alt">
                              {item.image ? (
                                <Image
                                  src={item.image}
                                  alt={name}
                                  fill
                                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 400px"
                                  className="object-cover transition-transform duration-500 ease-flore group-hover:scale-105"
                                />
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center text-flore-sage">
                                  <Leaf className="h-8 w-8" strokeWidth={1.25} aria-hidden="true" />
                                </div>
                              )}

                              {isSelected && (
                                <span className="absolute top-3 start-3 rounded-full bg-flore-primary px-2.5 py-1 text-xs font-bold text-white" dir="ltr">
                                  {qty}
                                </span>
                              )}
                            </div>

                            <div className="space-y-3 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-bold text-flore-text-primary" dir="auto">
                                  {name}
                                </p>

                                <p className="shrink-0 text-sm font-bold text-flore-primary">
                                  <span className="flore-price" dir="ltr">{formatPrice(item.price, "")}</span>
                                  <span className="text-xs font-medium text-flore-text-secondary"> {t("common.currency")}</span>
                                </p>
                              </div>

                              <div className="flex items-center justify-between rounded-full border border-flore-border bg-flore-subtle">
                                <button
                                  type="button"
                                  onClick={() => updateGreeneryQty(item.id, -1)}
                                  disabled={qty === 0}
                                  aria-label={t("atelier.qty.decrease", { name })}
                                  className="flex h-11 w-11 items-center justify-center rounded-full bg-flore-card text-flore-text-secondary transition-colors hover:bg-flore-bg disabled:opacity-40"
                                >
                                  <Minus className="h-4 w-4" aria-hidden="true" />
                                </button>

                                <span className="min-w-10 text-center text-sm font-bold tabular-nums text-flore-text-primary" aria-hidden="true">
                                  {qty}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => updateGreeneryQty(item.id, 1)}
                                  aria-label={t("atelier.qty.increase", { name })}
                                  className="flex h-11 w-11 items-center justify-center rounded-full bg-flore-primary text-white transition-colors hover:bg-flore-primary-dark"
                                >
                                  <Plus className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              </Reveal>
            )}

            {/* ── 3. Container ── */}

            {activeStep === "container" && (
              <Reveal>
                <section aria-labelledby="atelier-step-container">
                  <SectionHeader
                    id="atelier-step-container"
                    index={3}
                    icon={Gift}
                    title={t("atelier.step.container")}
                    help={t("atelier.step.containerHelp")}
                  />

                  {containers.length === 0 ? (
                    <div className="rounded-3xl border border-flore-border/70 bg-flore-card p-10 text-center">
                      <p className="text-flore-text-secondary" dir="auto">
                        {t("atelier.emptyData")}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                      {containers.map(container => {
                        const isSelected =
                          selectedContainer === container.id
                        const Icon =
                          CONTAINER_ICONS[
                          container.container_type
                          ]
                        const name = containerLabelOf(container)

                        return (
                          <button
                            key={container.id}
                            type="button"
                            onClick={() => handleContainerSelect(container.id)}
                            aria-pressed={isSelected}
                            className={cn(
                              "flore-lift rounded-3xl border p-5 text-center",
                              isSelected
                                ? "border-flore-primary bg-flore-primary/5 shadow-luxury-soft"
                                : "border-flore-border/70 bg-flore-card hover:border-flore-primary/50"
                            )}
                          >
                            <span className="relative mx-auto mb-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-flore-subtle">
                              {container.image ? (
                                <Image
                                  src={container.image}
                                  alt=""
                                  fill
                                  sizes="64px"
                                  className="object-cover"
                                />
                              ) : (
                                <Icon className="h-7 w-7 text-flore-primary" strokeWidth={1.25} aria-hidden="true" />
                              )}

                              {isSelected && (
                                <span className="absolute inset-0 flex items-center justify-center bg-flore-primary/30">
                                  <Check className="h-6 w-6 text-white" aria-hidden="true" />
                                </span>
                              )}
                            </span>

                            <p className="text-sm font-bold text-flore-text-primary" dir="auto">
                              {name}
                            </p>

                            <p className="mt-1 text-xs">
                              {container.price > 0 ? (
                                <span className="font-bold text-flore-primary">
                                  + <span className="flore-price" dir="ltr">{formatPrice(container.price, "")}</span>{" "}
                                  {t("common.currency")}
                                </span>
                              ) : (
                                <span className="font-bold text-flore-success" dir="auto">
                                  {t("atelier.container.free")}
                                </span>
                              )}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </section>
              </Reveal>
            )}

            {/* ── 4. Size ── */}

            {activeStep === "size" && (
              <Reveal>
                <section aria-labelledby="atelier-step-size">
                  <SectionHeader
                    id="atelier-step-size"
                    index={4}
                    icon={ShoppingBag}
                    title={t("atelier.step.size")}
                    help={t("atelier.step.sizeHelp")}
                  />

                  {bouquetSizes.length === 0 ? (
                    <div className="rounded-3xl border border-flore-border/70 bg-flore-card p-10 text-center">
                      <p className="text-flore-text-secondary" dir="auto">
                        {t("atelier.size.empty")}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                      {bouquetSizes.map(size => {
                        const isSelected = selectedSize === size.key

                        return (
                          <button
                            key={size.id}
                            type="button"
                            onClick={() => handleSizeSelect(size.key)}
                            aria-pressed={isSelected}
                            className={cn(
                              "flore-lift rounded-3xl border p-5 text-start",
                              isSelected
                                ? "border-flore-primary bg-flore-primary/5 shadow-luxury-soft"
                                : "border-flore-border/70 bg-flore-card hover:border-flore-primary/50"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-amiri text-lg font-bold text-flore-text-primary" dir="auto">
                                {sizeLabelOf(size)}
                              </p>

                              {isSelected && (
                                <Check className="h-5 w-5 shrink-0 text-flore-primary" aria-hidden="true" />
                              )}
                            </div>

                            <p className="mt-1 text-xs text-flore-text-secondary" dir="auto">
                              {sizeDescOf(size)}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-1.5">
                              <span className="rounded-full bg-flore-subtle px-2.5 py-1 text-[11px] font-bold text-flore-primary" dir="auto">
                                {t("atelier.size.stems", { count: size.stem_count })}
                              </span>

                              {size.price_multiplier !== 1 && (
                                <span className="rounded-full bg-flore-gold/15 px-2.5 py-1 text-[11px] font-bold text-flore-gold-ink" dir="auto">
                                  {t("atelier.size.multiplier", { value: size.price_multiplier })}
                                </span>
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {selectedSizeObj && (
                    <p
                      role="status"
                      aria-live="polite"
                      className={cn(
                        "mt-5 rounded-2xl border px-4 py-3 text-sm font-medium",
                        isStemCountComplete
                          ? "border-flore-success/30 bg-flore-success/5 text-flore-success"
                          : "border-flore-gold/30 bg-flore-gold/10 text-flore-text-primary"
                      )}
                      dir="auto"
                    >
                      {stemCountStatusText}
                    </p>
                  )}
                </section>
              </Reveal>
            )}

            {/* ── 5. Message ── */}

            {activeStep === "message" && (
              <Reveal>
                <section aria-labelledby="atelier-step-message">
                  <SectionHeader
                    id="atelier-step-message"
                    index={5}
                    icon={Heart}
                    title={t("atelier.step.message")}
                    help={t("atelier.step.messageHelp")}
                  />

                  <div className="rounded-3xl border border-flore-border/70 bg-flore-card p-5 shadow-luxury-soft md:p-6">
                    <label
                      htmlFor="atelier-gift-message"
                      className="mb-2 block text-sm font-bold text-flore-text-primary"
                      dir="auto"
                    >
                      {t("atelier.message.label")}
                    </label>

                    <textarea
                      id="atelier-gift-message"
                      value={giftMessage}
                      onChange={e =>
                        setGiftMessage(
                          e.target.value
                        )
                      }
                      placeholder={t("atelier.message.placeholder")}
                      rows={4}
                      maxLength={200}
                      aria-describedby="atelier-gift-counter"
                      dir="auto"
                      className="w-full resize-none rounded-2xl border border-flore-border bg-flore-bg p-4 text-base leading-relaxed text-flore-text-primary placeholder:text-flore-text-secondary focus:border-flore-primary focus:outline-none"
                    />

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                      <span
                        id="atelier-gift-counter"
                        className="text-xs tabular-nums text-flore-text-secondary"
                        dir="ltr"
                      >
                        {t("atelier.message.counter", { count: giftMessage.length })}
                      </span>

                      <div className="flex flex-wrap gap-2">
                        {QUICK_MESSAGE_KEYS.map(key => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setGiftMessage(t(key))}
                            className="flex min-h-11 items-center rounded-full border border-flore-border bg-flore-bg px-4 text-xs text-flore-text-secondary transition-colors hover:border-flore-primary hover:text-flore-primary"
                            dir="auto"
                          >
                            {t(key)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

                {/* The full summary finishes the mobile journey right
                    before the sticky bar's primary action. */}
                <div className="md:hidden">{renderSummaryCard("mobile")}</div>
              </Reveal>
            )}

            {/* ── Desktop in-flow navigation ── */}

            <div className="hidden items-center justify-between gap-3 pt-2 md:flex">
              {stepIndex > 0 ? (
                <Button variant="outline" onClick={prevStep}>
                  {backIcon}
                  {t("atelier.back")}
                </Button>
              ) : (
                <span aria-hidden="true" />
              )}

              {!isLastStep && (
                <Button variant="primary" onClick={nextStep}>
                  {t("atelier.next")}
                  {nextIcon}
                </Button>
              )}
            </div>
          </div>

          {/* ─────────────────────────────────────────────── */}
          {/* Persistent summary (md and up; sticky on lg) */}
          {/* ─────────────────────────────────────────────── */}

          <aside className="hidden md:block lg:col-span-2">
            <div className="lg:sticky lg:top-24">
              {renderSummaryCard("desktop")}
            </div>
          </aside>
        </div>
      </div>

      {/* ─────────────────────────────────────────────── */}
      {/* Mobile sticky summary — sits above the bottom nav */}
      {/* ─────────────────────────────────────────────── */}

      <div
        className="fixed inset-x-0 z-40 md:hidden"
        style={{
          bottom: "calc(env(safe-area-inset-bottom, 0px) + 68px)",
        }}
      >
        <div className="border-t border-flore-border bg-flore-bg/95 px-4 py-3 shadow-luxury-soft backdrop-blur-xl">
          <div className="mx-auto flex max-w-lg items-center gap-3">
            {stepIndex > 0 && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("atelier.back")}
                onClick={prevStep}
              >
                {backIcon}
              </Button>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] text-flore-text-secondary" dir="auto">
                {t("atelier.summary.estimated")}
              </p>

              <p className="font-amiri text-xl font-bold leading-tight text-flore-primary">
                <span className="flore-price" dir="ltr">
                  {formatPrice(totalPrice, "")}
                </span>
                <span className="text-xs"> {t("common.currency")}</span>
              </p>
            </div>

            {isLastStep ? (
              <Button
                variant="gold"
                className="min-h-[48px] px-6"
                onClick={handleAddToCart}
                disabled={!isStemCountComplete || added}
              >
                {added ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                )}
                {added ? t("atelier.added") : t("atelier.add")}
              </Button>
            ) : (
              <Button
                variant="primary"
                className="min-h-[48px] px-6"
                onClick={nextStep}
              >
                {t("atelier.next")}
                {nextIcon}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
