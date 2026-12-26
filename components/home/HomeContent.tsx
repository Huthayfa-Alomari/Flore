"use client"

import Image from "next/image"
import Link from "next/link"
import { Sparkles, ArrowLeft, Leaf, Truck, PenLine, Flower2 } from "lucide-react"
import { Button } from "@/components/ui/Button"
import { Reveal } from "@/components/ui/Reveal"
import { ProductCard } from "@/components/catalog/ProductCard"
import type { Product } from "@/types"

/* ── Discovery tiles: the six real catalog categories.
      Images are the same Unsplash assets used by the project's own
      supabase seed files (no hotlink-hostile social-CDN pixels). ── */
const CATEGORY_TILES = [
    {
        id: "bouquets",
        label: "باقات زهور",
        image: "https://images.unsplash.com/photo-1619470078666-747f89f2fa32?auto=format&fit=crop&w=1200&q=85",
    },
    {
        id: "preserved",
        label: "زهور محفوظة",
        image: "https://images.unsplash.com/photo-1625552186152-668cd2f0b707?auto=format&fit=crop&w=1200&q=85",
    },
    {
        id: "vases",
        label: "مزهريات",
        image: "https://images.unsplash.com/photo-1558885851-dc8076f4d8fa?auto=format&fit=crop&w=1200&q=85",
    },
    {
        id: "chocolates",
        label: "شوكولاتة",
        image: "https://images.unsplash.com/photo-1653725440988-349d319d985d?auto=format&fit=crop&w=1200&q=85",
    },
    {
        id: "accessories",
        label: "إكسسوارات",
        image: "https://images.unsplash.com/photo-1760804876250-605a3cd49ede?auto=format&fit=crop&w=1200&q=85",
    },
    {
        id: "plants",
        label: "نباتات",
        image: "https://images.unsplash.com/photo-1791575212827-c33c059c95a1?auto=format&fit=crop&w=1200&q=85",
    },
]

/* ── Factual brand promises. No fabricated names, reviews, or ratings:
      every claim is one the shop already makes across its own pages. ── */
const TRUST_POINTS = [
    {
        icon: Truck,
        title: "توصيل سريع وموثوق",
        text: "توصيل خاص في عمّان والزرقاء بسيارات مبردة تحفظ انتعاش الزهور.",
    },
    {
        icon: Leaf,
        title: "زهور طازجة يومياً",
        text: "اختيار يومي من أجود أنواع الورد، وتنسيق يبدأ عند وصول طلبك.",
    },
    {
        icon: PenLine,
        title: "تفاصيل تصنع الفرق",
        text: "تغليف فاخر مدروس، ورسالة إهداء شخصية بخط اليد مع كل هدية.",
    },
]

const HERO_IMAGE =
    "https://images.unsplash.com/photo-1618239265038-9e4c865fbd10?auto=format&fit=crop&w=1600&q=85"

interface HomeContentProps {
    featuredProducts: Product[]
}

export default function HomeContent({
    featuredProducts,
}: HomeContentProps) {
    return (
        <div>
            {/* ═══ Hero — one image, content-driven height, Arabic-first ═══ */}
            <section dir="rtl" className="relative overflow-hidden bg-flore-bg">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-40 top-10 h-80 w-80 rounded-full bg-flore-blush/25 blur-3xl"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-flore-sage/15 blur-3xl"
                />

                <div className="flore-container relative grid items-center gap-10 pb-14 pt-10 sm:pt-14 lg:grid-cols-2 lg:gap-14 lg:pb-20 lg:pt-16">
                    <Reveal>
                        <p className="flore-eyebrow flore-eyebrow-right mb-6">
                            فن الإهداء · عمّان، الأردن
                        </p>
                        <h1 className="mb-6 font-amiri text-4xl font-bold leading-[1.25] tracking-tight text-flore-text-primary sm:text-5xl lg:text-6xl">
                            بعض المشاعر،
                            <span className="mt-1 block text-flore-primary">
                                لا تُقال. بل تُهدى.
                            </span>
                        </h1>
                        <p className="mb-8 max-w-md text-base leading-8 text-flore-text-secondary sm:text-lg">
                            هدايا زهرية تُصمَّم حول شخص واحد، ولحظة واحدة، ومعنى
                            يبقى أطول من الورد.
                        </p>
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <Link href="/atelier" className="w-full sm:w-auto">
                                <Button size="lg" className="w-full gap-2">
                                    اصنع هديتك
                                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                                </Button>
                            </Link>
                            <Link href="/catalog" className="w-full sm:w-auto">
                                <Button variant="outline" size="lg" className="w-full gap-2">
                                    اكتشف المجموعة
                                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                </Button>
                            </Link>
                        </div>
                    </Reveal>

                    <Reveal delay={0.1} className="lg:order-2">
                        <div className="relative mx-auto aspect-[4/4.6] w-full max-w-xl overflow-hidden rounded-[1.75rem] border border-flore-border/60 bg-flore-bg-alt shadow-luxury">
                            <Image
                                src={HERO_IMAGE}
                                alt="باقة ورد فاخرة من FLORÉ بتنسيق أنيق"
                                fill
                                priority
                                sizes="(max-width: 1024px) 100vw, 50vw"
                                className="object-cover"
                            />
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent"
                            />
                        </div>
                    </Reveal>
                </div>
            </section>

            {/* ═══ منتجات مميزة ═══ */}
            <section dir="rtl" className="flore-container py-16 md:py-20" aria-labelledby="featured-heading">
                <Reveal className="mb-10 text-center md:mb-12">
                    <p className="flore-eyebrow mb-4">مختارة لك</p>
                    <h2 id="featured-heading" className="mb-3 font-amiri text-3xl font-bold text-flore-text-primary md:text-4xl">
                        منتجات مميزة
                    </h2>
                    <p className="text-flore-text-secondary">
                        اخترناها لك بعناية
                    </p>
                </Reveal>

                {featuredProducts.length > 0 ? (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8 lg:grid-cols-3">
                        {featuredProducts.map((product) => (
                            <ProductCard key={product.id} product={product} />
                        ))}
                    </div>
                ) : (
                    <div className="border-y border-flore-border/70 py-12 text-center">
                        <Flower2 className="mx-auto mb-4 h-8 w-8 text-flore-gold-dark" strokeWidth={1.2} aria-hidden="true" />
                        <p className="font-amiri text-xl text-flore-text-primary">المجموعة الجديدة قيد التجهيز</p>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-flore-text-secondary">
                            يمكنك استكشاف مجموعتنا أو تصميم هديتك الخاصة من الأتيليه.
                        </p>
                        <div className="mt-6 flex flex-wrap justify-center gap-3">
                            <Link href="/catalog" className="inline-flex min-h-11 items-center border border-flore-border px-5 text-sm transition-colors hover:border-flore-gold-dark">
                                استكشف المجموعة
                            </Link>
                            <Link href="/atelier" className="inline-flex min-h-11 items-center bg-flore-primary px-5 text-sm text-white transition-colors hover:bg-flore-primary-dark">
                                صمّم هديتك
                            </Link>
                        </div>
                    </div>
                )}
            </section>

            {/* ═══ شبكة الاستكشاف الموحدة — الفئات الست ═══ */}
            <section dir="rtl" className="bg-flore-bg-alt py-16 md:py-20" aria-labelledby="discover-heading">
                <div className="flore-container">
                    <Reveal className="mb-10 text-center md:mb-12">
                        <p className="flore-eyebrow mb-4">استكشف</p>
                        <h2 id="discover-heading" className="mb-3 font-amiri text-3xl font-bold text-flore-text-primary md:text-4xl">
                            تصفّح حسب الفئة
                        </h2>
                        <p className="mx-auto max-w-md text-flore-text-secondary">
                            من البوكيهات الطازجة إلى النباتات — لكل ذوق هدية تناسبه.
                        </p>
                    </Reveal>

                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-5 lg:grid-cols-6">
                        {CATEGORY_TILES.map((category) => (
                            <Link
                                key={category.id}
                                href={`/catalog?category=${category.id}`}
                                aria-label={`تصفح ${category.label}`}
                                className="group relative block aspect-square overflow-hidden rounded-3xl bg-flore-subtle cursor-pointer focus-visible:ring-2 focus-visible:ring-flore-primary focus-visible:ring-offset-4 focus-visible:ring-offset-flore-bg-alt"
                            >
                                <Image
                                    src={category.image}
                                    alt={category.label}
                                    fill
                                    sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 16vw"
                                    className="object-cover transition-transform duration-500 ease-flore group-hover:scale-105"
                                />
                                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
                                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                                    <h3 className="font-amiri text-base font-bold leading-snug md:text-lg">
                                        {category.label}
                                    </h3>
                                </div>
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 rounded-3xl border border-white/0 transition-colors duration-300 group-hover:border-white/30"
                                />
                            </Link>
                        ))}
                    </div>
                </div>
            </section>

            {/* ═══ لماذا فلوري — سطر هادئ من وعود العلامة ═══ */}
            <section dir="rtl" className="flore-container py-16 md:py-20" aria-labelledby="trust-heading">
                <Reveal className="mb-10 text-center md:mb-12">
                    <h2 id="trust-heading" className="font-amiri text-3xl font-bold text-flore-text-primary md:text-4xl">
                        لماذا FLORÉ؟
                    </h2>
                </Reveal>

                <div className="grid gap-5 md:grid-cols-3 md:gap-6">
                    {TRUST_POINTS.map((point) => {
                        const Icon = point.icon
                        return (
                            <Reveal key={point.title}>
                                <div className="h-full rounded-3xl border border-flore-border/70 bg-flore-card p-6 shadow-luxury-soft">
                                    <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-flore-subtle">
                                        <Icon className="h-5 w-5 text-flore-primary" aria-hidden="true" />
                                    </span>
                                    <h3 className="mb-2 font-amiri text-lg font-bold text-flore-text-primary">
                                        {point.title}
                                    </h3>
                                    <p className="text-sm leading-7 text-flore-text-secondary">
                                        {point.text}
                                    </p>
                                </div>
                            </Reveal>
                        )
                    })}
                </div>
            </section>

            {/* ═══ شريط الدعوة الأخير — الأتيليه والمجموعة ═══ */}
            <section dir="rtl" className="flore-container pb-20 pt-2 md:pb-24">
                <Reveal>
                    <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-bl from-flore-primary to-flore-primary-dark p-8 text-white shadow-luxury md:p-14">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-flore-gold/15 blur-3xl"
                        />
                        <div className="relative flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
                            <div className="max-w-xl">
                                <h2 className="mb-3 font-amiri text-3xl font-bold md:text-4xl">
                                    صمّم هديتك بنفسك
                                </h2>
                                <p className="leading-loose text-white/80">
                                    اختر الزهور، الألوان، التغليف والمزهرية — واصنع
                                    بوكيه فريد يعبّر عن مشاعرك. يمكنك أيضاً معاينة
                                    باقات مختارة بالواقع المعزّز من صفحة كل منتج.
                                </p>
                            </div>
                            <div className="flex w-full flex-col gap-3 sm:flex-row md:w-auto">
                                <Link href="/atelier" className="w-full sm:w-auto">
                                    <Button variant="gold" size="lg" className="w-full gap-2">
                                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                                        ابدأ التصميم
                                    </Button>
                                </Link>
                                <Link href="/catalog" className="w-full sm:w-auto">
                                    <Button
                                        variant="outline"
                                        size="lg"
                                        className="w-full gap-2 border-white/40 bg-transparent text-white hover:border-white/70 hover:bg-white/10"
                                    >
                                        اكتشف المجموعة
                                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    </div>
                </Reveal>
            </section>
        </div>
    )
}
