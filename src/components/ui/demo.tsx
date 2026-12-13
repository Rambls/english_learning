// Example from the component's author; not used by the app. Images: Unsplash.
import HoverRevealCards, { type CardItem } from '@/components/ui/cards'

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&q=70&auto=format&fit=crop`

// Sample data for the demo, matching the structure of the CardItem interface.
const demoItems: CardItem[] = [
  { id: 1, title: 'Echoes', subtitle: 'Grand Canyon', imageUrl: photo('1474044159687-1ee9f3a51722') },
  { id: 2, title: 'Highest Mountain', subtitle: 'Yosemite', imageUrl: photo('1506905925346-21bda4d32df4') },
  { id: 3, title: 'Deep Desert', subtitle: 'Sahara', imageUrl: photo('1509316785289-025f5b846b35') },
  { id: 4, title: 'Breath-taking', subtitle: 'Landscape', imageUrl: photo('1501785888041-af3ef285b470') },
]

/**
 * A demo page to showcase the HoverRevealCards component.
 */
const HoverRevealCardsDemo = () => {
  return (
    // Centering the component for a clean preview.
    // `bg-background` ensures it adapts to the current theme (light/dark).
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-4">
      <HoverRevealCards items={demoItems} />
    </div>
  )
}

export default HoverRevealCardsDemo
