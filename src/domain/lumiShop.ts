import type {
  LumiAccessoryId,
  LumiSceneryId,
  LumiCustomization
} from './types.ts';

export type LumiItemCategory = 'head' | 'face' | 'neck' | 'hand' | 'scenery';

export interface LumiShopItem {
  id: LumiAccessoryId | LumiSceneryId;
  category: LumiItemCategory;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  costStars: number;
  icon: string;
  badge?: string;
}

export const DEFAULT_LUMI_CUSTOMIZATION: LumiCustomization = {
  equippedScenery: 'cozy_room',
  unlockedItems: ['cozy_room']
};

export const LUMI_SHOP_ITEMS: LumiShopItem[] = [
  // --- CENÁRIOS ---
  {
    id: 'cozy_room',
    category: 'scenery',
    name: 'Quarto Aconchegante',
    nameEn: 'Cozy Bedroom',
    description: 'O cantinho clássico e acolhedor da Lumi com tons suaves de ouro.',
    descriptionEn: 'Lumi classic warm and cozy corner with golden gentle tones.',
    costStars: 0,
    icon: '🏠',
    badge: 'Inicial'
  },
  {
    id: 'enchanted_forest',
    category: 'scenery',
    name: 'Floresta Encantada',
    nameEn: 'Enchanted Forest',
    description: 'Árvores mágicas, musgos brilhantes e vaga-lumes dourados.',
    descriptionEn: 'Magic trees, glowing moss, and dancing golden fireflies.',
    costStars: 15,
    icon: '🌲'
  },
  {
    id: 'space_galaxy',
    category: 'scenery',
    name: 'Galáxia Estelar',
    nameEn: 'Starry Galaxy',
    description: 'Céu noturno profundo, constelações brilhantes e uma lua amigável.',
    descriptionEn: 'Deep night sky, twinkling constellations, and a friendly moon.',
    costStars: 25,
    icon: '🌌',
    badge: 'Mágico'
  },
  {
    id: 'dream_park',
    category: 'scenery',
    name: 'Parque dos Sonhos',
    nameEn: 'Dreamy Sunny Park',
    description: 'Nuvens fofinhas, grama verdinha e um arco-íris radiante.',
    descriptionEn: 'Fluffy clouds, green grass, and a radiant gentle rainbow.',
    costStars: 20,
    icon: '🌈'
  },

  // --- CABEÇA / CHAPÉUS ---
  {
    id: 'wizard_hat',
    category: 'head',
    name: 'Chapéu de Mago das Estrelas',
    nameEn: 'Star Wizard Hat',
    description: 'Gorro roxo com estrelas douradas para lançar feitiços de rotina!',
    descriptionEn: 'Purple pointed hat with golden stars to cast routine magic spells!',
    costStars: 15,
    icon: '🧙'
  },
  {
    id: 'star_crown',
    category: 'head',
    name: 'Coroa da Realeza Estelar',
    nameEn: 'Royal Star Crown',
    description: 'Coroa brilhante de ouro para os maiores conquistadores de hábitos.',
    descriptionEn: 'Shining gold crown for the greatest habit champions.',
    costStars: 20,
    icon: '👑',
    badge: 'Raro'
  },
  {
    id: 'adventurer_cap',
    category: 'head',
    name: 'Boné de Aventureiro',
    nameEn: 'Adventurer Cap',
    description: 'Boné estiloso para explorar novas missões todos os dias.',
    descriptionEn: 'Cool sporty cap to explore exciting missions every single day.',
    costStars: 10,
    icon: '🧢'
  },
  {
    id: 'flower_wreath',
    category: 'head',
    name: 'Tiara de Flores Silvestres',
    nameEn: 'Wildflower Crown',
    description: 'Flores coloridas colhidas no jardim mágico da cooperação.',
    descriptionEn: 'Colorful cheerful blossoms gathered from the magical garden.',
    costStars: 12,
    icon: '🌸'
  },
  {
    id: 'party_hat',
    category: 'head',
    name: 'Chapéu de Festa Festivo',
    nameEn: 'Festive Party Hat',
    description: 'Listrado e com pompom para comemorar cada meta atingida.',
    descriptionEn: 'Striped cone with a joyful pompom to celebrate every win.',
    costStars: 8,
    icon: '🎉'
  },

  // --- ROSTO / ÓCULOS ---
  {
    id: 'star_glasses',
    category: 'face',
    name: 'Óculos em Formato de Estrela',
    nameEn: 'Star-Shaped Glasses',
    description: 'Armação dourada divertida que faz tudo parecer mais brilhante.',
    descriptionEn: 'Fun golden star frames that make everything look brighter.',
    costStars: 10,
    icon: '⭐'
  },
  {
    id: 'cool_shades',
    category: 'face',
    name: 'Óculos Escuros Radicais',
    nameEn: 'Cool Sunglasses',
    description: 'Para a Lumi ficar puro estilo enquanto cumpre suas tarefas.',
    descriptionEn: 'For Lumi to look super cool while conquering daily routines.',
    costStars: 12,
    icon: '🕶️'
  },
  {
    id: 'reading_glasses',
    category: 'face',
    name: 'Óculos Redondos de Leitor',
    nameEn: 'Wise Reader Glasses',
    description: 'Óculos clássicos perfeitos para as missões de leitura e estudos.',
    descriptionEn: 'Round vintage glasses perfect for reading and learning time.',
    costStars: 8,
    icon: '👓'
  },

  // --- PESCOÇO / CAPAS / LAÇOS ---
  {
    id: 'magic_cape',
    category: 'neck',
    name: 'Capa de Super-Herói',
    nameEn: 'Superhero Cape',
    description: 'Capa vermelha com forro de cetim que esvoaça com a coragem.',
    descriptionEn: 'Red hero cape with satin lining that flutters with courage.',
    costStars: 18,
    icon: '🦸'
  },
  {
    id: 'cozy_scarf',
    category: 'neck',
    name: 'Cachecol Aconchegante',
    nameEn: 'Cozy Wool Scarf',
    description: 'Feito de lã quentinha para os dias fresquinhos de inverno.',
    descriptionEn: 'Warm soft knitted scarf for chilly breezy mornings.',
    costStars: 10,
    icon: '🧣'
  },
  {
    id: 'bowtie',
    category: 'neck',
    name: 'Gravata Borboleta Elegante',
    nameEn: 'Gentleman Bowtie',
    description: 'Um toque clássico e charmoso para ocasiões especiais.',
    descriptionEn: 'A sharp, charming bow tie for special family occasions.',
    costStars: 8,
    icon: '🎀'
  },
  {
    id: 'hero_badge',
    category: 'neck',
    name: 'Medalha do Campeão',
    nameEn: 'Champion Hero Medal',
    description: 'Fita azul com medalha dourada gravada com uma estrela.',
    descriptionEn: 'Blue ribbon with a golden medal stamped with a superstar.',
    costStars: 14,
    icon: '🏅'
  },

  // --- MÃO / ITENS MÁGICOS ---
  {
    id: 'magic_wand',
    category: 'hand',
    name: 'Varinha Mágica com Estrela',
    nameEn: 'Sparkling Magic Wand',
    description: 'Solta faíscas brilhantes ao acenar para comemorar missões.',
    descriptionEn: 'Sends out gentle twinkling sparkles when waving at routines.',
    costStars: 16,
    icon: '🪄'
  },
  {
    id: 'star_lantern',
    category: 'hand',
    name: 'Lanterna das Estrelas',
    nameEn: 'Star Glow Lantern',
    description: 'Ilumina o caminho para a hora de dormir com calma e serenidade.',
    descriptionEn: 'Lights the path to peaceful bedtime with serenity and warmth.',
    costStars: 15,
    icon: '🏮'
  }
];

export function isItemUnlocked(
  customization: LumiCustomization | undefined,
  itemId: LumiAccessoryId | LumiSceneryId
): boolean {
  if (itemId === 'cozy_room') return true;
  if (!customization) return false;
  return Array.isArray(customization.unlockedItems) && customization.unlockedItems.includes(itemId);
}

export function isItemEquipped(
  customization: LumiCustomization | undefined,
  itemId: LumiAccessoryId | LumiSceneryId
): boolean {
  if (!customization) return itemId === 'cozy_room';
  return (
    customization.equippedScenery === itemId ||
    customization.equippedHead === itemId ||
    customization.equippedFace === itemId ||
    customization.equippedNeck === itemId ||
    customization.equippedHand === itemId
  );
}

export function getLumiItemById(
  itemId: LumiAccessoryId | LumiSceneryId
): LumiShopItem | undefined {
  return LUMI_SHOP_ITEMS.find((item) => item.id === itemId);
}


