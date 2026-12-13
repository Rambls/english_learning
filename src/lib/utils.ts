import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** shadcn's class name helper: joins classes, later Tailwind classes win. */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
