import React from 'react'
import { cn } from '@/lib/utils' // Assuming shadcn's utility for class names

/**
 * @typedef CardItem
 * @property {string | number} id - Unique identifier for the card.
 * @property {string} title - The main title text of the card.
 * @property {string} subtitle - The subtitle or category text.
 * @property {string} imageUrl - The URL for the card's background image.
 * @property {string} [href] - Optional destination; the card is then a link.
 */
export interface CardItem {
  id: string | number
  title: string
  subtitle: string
  imageUrl: string
  href?: string
}

/**
 * @typedef HoverRevealCardsProps
 * @property {CardItem[]} items - An array of card item objects to display.
 * @property {string} [className] - Optional additional class names for the container.
 * @property {string} [cardClassName] - Optional additional class names for individual cards.
 */
export interface HoverRevealCardsProps {
  items: CardItem[]
  className?: string
  cardClassName?: string
}

/**
 * A component that displays a grid of cards with a hover-reveal effect.
 * When a card is hovered or focused, it stands out while others are de-emphasized.
 */
const HoverRevealCards: React.FC<HoverRevealCardsProps> = ({ items, className, cardClassName }) => {
  return (
    // The named group enables styling children on parent hover.
    // (A plain `group` would pick up this app's own .group list style.)
    <div
      role="list"
      className={cn(
        'group/cards grid w-full max-w-6xl grid-cols-1 gap-4 p-4 sm:grid-cols-2 md:grid-cols-4',
        className,
      )}
    >
      {items.map((item) => {
        const Card = item.href ? 'a' : 'div'
        return (
          <div key={item.id} role="listitem" className="contents">
            <Card
              href={item.href}
              aria-label={`${item.title}, ${item.subtitle}`}
              tabIndex={0} // Makes the card focusable for keyboard navigation.
              className={cn(
                'relative block h-80 cursor-pointer overflow-hidden rounded-xl bg-slate-700 bg-cover bg-center no-underline shadow-lg transition-all duration-500 ease-in-out',
                // On parent hover, apply these styles to all children.
                'group-hover/cards:scale-[0.97] group-hover/cards:opacity-60 group-hover/cards:blur-[2px]',
                // On child hover/focus, override parent hover styles to highlight the current item.
                // The `!` is used to ensure these styles take precedence.
                'hover:!scale-105 hover:!opacity-100 hover:!blur-none focus-visible:!scale-105 focus-visible:!opacity-100 focus-visible:!blur-none',
                // Accessibility: Add focus ring using theme variables.
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
                cardClassName,
              )}
              style={{ backgroundImage: `url(${item.imageUrl})` }}
            >
              {/* Gradient overlay for text contrast, a standard UI practice for text on images. */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

              {/* Card Content */}
              <div className="absolute bottom-0 left-0 p-6 text-white">
                <p className="m-0 text-sm font-light uppercase tracking-widest opacity-80">{item.subtitle}</p>
                <h3 className="m-0 mt-1 text-2xl font-semibold">{item.title}</h3>
              </div>
            </Card>
          </div>
        )
      })}
    </div>
  )
}

export default HoverRevealCards
