'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

/** The one easing curve shared by every FLORÉ interface motion. */
export const EASE_FLORE: [number, number, number, number] = [0.22, 0.61, 0.36, 1]

/**
 * Shared scroll-reveal motion — Subtle tier: 350ms / 12px, no stagger.
 * Renders children statically (no transform, no opacity) when the user
 * prefers reduced motion, so nothing animates for vestibular-sensitive
 * visitors regardless of the CSS layer underneath.
 */
export function Reveal({
    children,
    className,
    delay = 0,
}: {
    children: ReactNode
    className?: string
    delay?: number
}) {
    const prefersReducedMotion = useReducedMotion()

    if (prefersReducedMotion) {
        return <div className={className}>{children}</div>
    }

    return (
        <motion.div
            className={className}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.35, delay, ease: EASE_FLORE }}
        >
            {children}
        </motion.div>
    )
}
