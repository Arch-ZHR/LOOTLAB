const images = (id) => [
  `/images/products/${id}-front.webp`,
  `/images/products/${id}-angle.webp`,
];

export const products = [
  { id: "neon-controller-stand", name: "Neon Controller Stand", category: "Gaming", customizable: false, badge: "3D Printed", price: 7.5, description: "A clean landing spot for your player-one gear.", images: images("neon-controller-stand") },
  { id: "headset-dock-tower", name: "Headset Dock Tower", category: "Gaming", customizable: false, badge: "3D Printed", price: 9.25, description: "Give your headset its own place in the party.", images: images("headset-dock-tower") },
  { id: "sakura-figure-base", name: "Sakura Figure Base", category: "Anime", customizable: false, badge: "3D Printed", price: 6.75, description: "A layered display base for a favorite figure.", images: images("sakura-figure-base") },
  { id: "pixel-keycap-set", name: "Pixel Keycap Set", category: "Gaming", customizable: false, price: 4.5, description: "A little extra pixel energy for your keyboard.", images: images("pixel-keycap-set") },
  { id: "custom-gamer-nameplate", name: "Custom Gamer Nameplate", category: "Gaming", customizable: true, badge: "Customizable", price: 6, description: "Your tag, built into a one-of-one desk piece.", images: images("custom-gamer-nameplate") },
  { id: "lithophane-moon-lamp", name: "Lithophane Moon Lamp", category: "Anime", customizable: false, badge: "3D Printed", price: 12.75, description: "A soft-lit moon with detail in every layer.", images: images("lithophane-moon-lamp") },
  { id: "dungeon-desk-diorama", name: "Dungeon Desk Diorama", category: "Gaming", customizable: false, badge: "3D Printed", price: 14.5, description: "A tiny world for the edge of your setup.", images: images("dungeon-desk-diorama") },
  { id: "ronin-hoodie", name: "Ronin Hoodie", category: "Anime", customizable: false, price: 18, description: "A heavyweight layer for late-night quests.", images: images("ronin-hoodie") },
  { id: "arcade-pin-pack", name: "Arcade Pin Pack", category: "Gaming", customizable: false, price: 3.75, description: "Three little wins for your jacket or bag.", images: images("arcade-pin-pack") },
  { id: "spirit-fox-poster", name: "Spirit Fox Poster", category: "Anime", customizable: false, price: 5.5, description: "A vivid original illustration for your wall.", images: images("spirit-fox-poster") },
  { id: "cable-dragon-organizer", name: "Cable Dragon Organizer", category: "Gaming", customizable: false, badge: "3D Printed", price: 6.25, description: "Tame the wires without losing the magic.", images: images("cable-dragon-organizer") },
  { id: "mana-potion-mug", name: "Mana Potion Mug", category: "Anime", customizable: false, price: 7, description: "A playful refill for your next long session.", images: images("mana-potion-mug") },
];
