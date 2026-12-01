import { useEffect, useRef } from 'react'
import { useMotionValue, useTransform, animate, motion } from 'framer-motion'

// Counts up from its previous value to the new `value` whenever `value`
// changes. Used on dashboard stat cards so a number update (e.g. after
// adding stock or cutting tape) reads as a live, responsive figure
// instead of silently swapping text. Numbers are formatted with commas
// to match the rest of the dashboard (toLocaleString()).
export default function AnimatedCounter({ value, prefix = '', suffix = '' }) {
  const numericValue = Number(value) || 0
  const motionValue = useMotionValue(numericValue)
  const rounded = useTransform(motionValue, latest =>
    `${prefix}${Math.round(latest).toLocaleString()}${suffix}`
  )
  const previousValue = useRef(numericValue)

  useEffect(() => {
    const controls = animate(motionValue, numericValue, {
      duration: 0.7,
      ease: 'easeOut'
    })

    previousValue.current = numericValue
    return () => controls.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numericValue])

  return <motion.span>{rounded}</motion.span>
}
