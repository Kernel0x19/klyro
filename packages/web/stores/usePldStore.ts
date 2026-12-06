import { create } from 'zustand'
import { createPldProgram, type PldProgram } from '@klyro/core'

export const usePldStore = create<{ program: PldProgram; setProgram: (program: PldProgram) => void }>((set) => ({
  program: createPldProgram(),
  setProgram: (program) => set({ program }),
}))
