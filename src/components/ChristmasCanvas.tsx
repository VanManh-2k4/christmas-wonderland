import { useEffect, useRef } from 'react'
import { ChristmasWorld, type WorldInteractionEvent } from '../scene/ChristmasWorld'
import type { TreePhase } from '../scene/buildChristmasTree'

export interface ChristmasCanvasProps {
  unlocked: boolean
  snowEnabled: boolean
  fireworksEnabled: boolean
  autoRotate: boolean
  resetTrigger: number
  onInteract: (ev: WorldInteractionEvent) => void
  onTreePhaseChange: (phase: TreePhase) => void
}

export function ChristmasCanvas({
  unlocked,
  snowEnabled,
  fireworksEnabled,
  autoRotate,
  resetTrigger,
  onInteract,
  onTreePhaseChange,
}: ChristmasCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const worldRef = useRef<ChristmasWorld | null>(null)
  const onInteractRef = useRef(onInteract)
  const onPhaseRef = useRef(onTreePhaseChange)
  onInteractRef.current = onInteract
  onPhaseRef.current = onTreePhaseChange

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const world = new ChristmasWorld({
      container: el,
      onInteract: (ev) => onInteractRef.current(ev),
      onTreePhaseChange: (phase) => onPhaseRef.current(phase),
    })
    worldRef.current = world

    world.setSnowEnabled(snowEnabled)
    world.setFireworksEnabled(fireworksEnabled)
    world.setAutoRotate(autoRotate)

    return () => {
      world.dispose()
      worldRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (unlocked) {
      worldRef.current?.unlockExperience()
    }
  }, [unlocked])

  useEffect(() => {
    worldRef.current?.setSnowEnabled(snowEnabled)
  }, [snowEnabled])

  useEffect(() => {
    worldRef.current?.setFireworksEnabled(fireworksEnabled)
  }, [fireworksEnabled])

  useEffect(() => {
    worldRef.current?.setAutoRotate(autoRotate)
  }, [autoRotate])

  useEffect(() => {
    if (resetTrigger > 0) {
      worldRef.current?.resetCamera()
    }
  }, [resetTrigger])

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full touch-none"
      aria-label="Không gian Giáng sinh 3D tương tác"
    />
  )
}
