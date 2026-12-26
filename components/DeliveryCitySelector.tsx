'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, ChevronDown, Check } from 'lucide-react'
import { useLanguage } from '@/lib/i18n/LanguageProvider'

type CityKey = 'city.amman' | 'city.zarqa' | 'city.irbid' | 'city.other'

const CITIES: { value: string; labelKey: CityKey }[] = [
    { value: 'amman', labelKey: 'city.amman' },
    { value: 'zarqa', labelKey: 'city.zarqa' },
    { value: 'irbid', labelKey: 'city.irbid' },
    { value: 'other', labelKey: 'city.other' },
]

const TRIGGER_ID = 'flore-city-trigger'
const LISTBOX_ID = 'flore-city-listbox'

export function DeliveryCitySelector() {
    const [city, setCity] = useState('amman')
    const [open, setOpen] = useState(false)
    const [mounted, setMounted] = useState(false)
    const { t } = useLanguage()
    const containerRef = useRef<HTMLDivElement>(null)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const listRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        setMounted(true)
        const saved = localStorage.getItem('flore_delivery_city')
        if (saved) setCity(saved)
    }, [])

    // إغلاق القائمة عند النقر خارجها
    useEffect(() => {
        if (!open) return
        function onPointerDown(e: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('mousedown', onPointerDown)
        return () => document.removeEventListener('mousedown', onPointerDown)
    }, [open])

    // لوحة مفاتيح كاملة: Escape يغلق ويعيد التركيز، والأسهم تتنقل بين المدن
    useEffect(() => {
        if (!open) return
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === 'Escape') {
                setOpen(false)
                triggerRef.current?.focus()
                return
            }
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
            e.preventDefault()
            const options = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]')
            if (!options?.length) return
            const index = Array.from(options).findIndex((option) => option === document.activeElement)
            const next =
                e.key === 'ArrowDown'
                    ? options[(index + 1 + options.length) % options.length]
                    : options[(index - 1 + options.length) % options.length]
            next?.focus()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [open])

    const handleSelect = (value: string) => {
        setCity(value)
        localStorage.setItem('flore_delivery_city', value)
        setOpen(false)
        triggerRef.current?.focus()
    }

    if (!mounted) {
        // هيكل ثابت بنفس الأبعاد لمنع القفز وقت التحميل
        return (
            <div className="h-11 min-w-[132px]" aria-hidden="true" />
        )
    }

    const currentLabel = CITIES.find((c) => c.value === city)?.labelKey
        ? t(CITIES.find((c) => c.value === city)!.labelKey)
        : t('city.amman')

    return (
        <div className="relative" ref={containerRef}>
            <button
                ref={triggerRef}
                id={TRIGGER_ID}
                onClick={() => setOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={LISTBOX_ID}
                className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-flore-border/70 bg-flore-card/60 px-4 py-2 text-xs text-flore-text-secondary transition-all duration-200 ease-flore hover:border-flore-primary/40 hover:text-flore-primary active:scale-[0.97] md:text-sm"
            >
                <MapPin className="h-3.5 w-3.5 text-flore-primary" />
                <span className="hidden sm:inline">{t('city.deliverTo')}</span>
                <span className="font-medium text-flore-text-primary">{currentLabel}</span>
                <ChevronDown
                    className={`h-3 w-3 text-flore-text-secondary transition-transform duration-200 ease-flore ${open ? 'rotate-180' : ''}`}
                />
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div
                        ref={listRef}
                        id={LISTBOX_ID}
                        role="listbox"
                        aria-labelledby={TRIGGER_ID}
                        tabIndex={-1}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: [0.22, 0.61, 0.36, 1] }}
                        className="absolute right-0 top-full z-50 mt-2.5 min-w-[190px] rounded-2xl border border-flore-border/70 bg-flore-card p-1.5 shadow-luxury"
                    >
                        {CITIES.map((c) => (
                            <button
                                key={c.value}
                                role="option"
                                aria-selected={city === c.value}
                                onClick={() => handleSelect(c.value)}
                                className={`flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-all duration-200 ease-flore ${city === c.value
                                        ? 'bg-flore-subtle font-medium text-flore-primary'
                                        : 'text-flore-text-secondary hover:bg-flore-subtle/60 hover:text-flore-text-primary'
                                    }`}
                            >
                                {t(c.labelKey)}
                                {city === c.value && (
                                    <Check className="h-3.5 w-3.5 text-flore-gold-dark" />
                                )}
                            </button>
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
