const images = (name) => [
  `https://placehold.co/720x560/181A2B/F5F5FA?text=${encodeURIComponent(`${name}\nFRONT VIEW`)}&font=inter`,
  `https://placehold.co/720x560/0E0F1A/2EE6D6?text=${encodeURIComponent(`${name}\nDETAIL VIEW`)}&font=inter`,
];

export const products = [
  { id: "neon-controller-stand", name: "Neon Controller Stand", category: "Gaming", customizable: false, badge: "3D Printed", price: 7.5, description: "A clean landing spot for your player-one gear.", images: images("Neon Controller Stand") },
  { id: "headset-dock-tower", name: "Headset Dock Tower", category: "Gaming", customizable: false, badge: "3D Printed", price: 9.25, description: "Give your headset its own place in the party.", images: images("Headset Dock Tower") },
  { id: "sakura-figure-base", name: "Sakura Figure Base", category: "Anime", customizable: false, badge: "3D Printed", price: 6.75, description: "A layered display base for a favorite figure.", images: images("Sakura Figure Base") },
  { id: "pixel-keycap-set", name: "Pixel Keycap Set", category: "Gaming", customizable: false, price: 4.5, description: "A little extra pixel energy for your keyboard.", images: images("Pixel Keycap Set") },
  { id: "custom-gamer-nameplate", name: "Custom Gamer Nameplate", category: "Gaming", customizable: true, badge: "Customizable", price: 8.5, description: "Your tag, built into a one-of-one desk piece.", images: images("Custom Gamer Nameplate") },
  { id: "lithophane-moon-lamp", name: "Lithophane Moon Lamp", category: "Anime", customizable: false, badge: "3D Printed", price: 12.75, description: "A soft-lit moon with detail in every layer.", images: images("Lithophane Moon Lamp") },
  { id: "dungeon-desk-diorama", name: "Dungeon Desk Diorama", category: "Gaming", customizable: false, badge: "3D Printed", price: 14.5, description: "A tiny world for the edge of your setup.", images: images("Dungeon Desk Diorama") },
  { id: "ronin-hoodie", name: "Ronin Hoodie", category: "Anime", customizable: false, price: 18, description: "A heavyweight layer for late-night quests.", images: images("Ronin Hoodie") },
  { id: "arcade-pin-pack", name: "Arcade Pin Pack", category: "Gaming", customizable: false, price: 3.75, description: "Three little wins for your jacket or bag.", images: images("Arcade Pin Pack") },
  { id: "spirit-fox-poster", name: "Spirit Fox Poster", category: "Anime", customizable: false, price: 5.5, description: "A vivid original illustration for your wall.", images: images("Spirit Fox Poster") },
  { id: "cable-dragon-organizer", name: "Cable Dragon Organizer", category: "Gaming", customizable: false, badge: "3D Printed", price: 6.25, description: "Tame the wires without losing the magic.", images: images("Cable Dragon Organizer") },
  { id: "mana-potion-mug", name: "Mana Potion Mug", category: "Anime", customizable: false, price: 7, description: "A playful refill for your next long session.", images: images("Mana Potion Mug") },
];
