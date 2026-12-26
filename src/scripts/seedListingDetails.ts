import type {
  IListingDelivery,
  ListingConditionGrade,
} from "../modules/listings/Models/Listing.js";

type SeedListingRef = {
  key: string;
  title: string;
  categorySlug: string;
  condition: "new" | "like-new" | "used" | "refurbished";
  price: number;
};

export type SeedListingDetails = {
  specifications: Record<string, string>;
  delivery: IListingDelivery;
  conditionGrade?: ListingConditionGrade;
  warranty?: string;
  isNegotiable: boolean;
  originalPrice?: number;
};

/**
 * Realistic "original / retail price" values for a few sample listings only.
 * No entry means the listing has no originalPrice (UI hides the discount).
 */
const ORIGINAL_PRICE_OVERRIDES: Record<string, number> = {
  sony: 22000,
  macbook: 92000,
  armchair: 15500,
  nike: 8200,
  ipad: 64000,
  watch: 19500,
  "giant-bike": 52000,
  "casio-keyboard": 19500,
  "lego-classic": 6800,
  "bosch-drill": 15500,
  "chanel-perfume": 21500,
  "retro-fridge": 61000,
  "sectional-sofa": 29000,
};

const BRAND_PATTERNS: Array<[RegExp, string]> = [
  [/\bSony\b/i, "Sony"],
  [/\bApple\b|\bMacBook\b|\biPhone\b|\biPad\b|\bAirPods\b/i, "Apple"],
  [/\bSamsung\b/i, "Samsung"],
  [/\bCanon\b/i, "Canon"],
  [/\bBreville\b/i, "Breville"],
  [/\bNike\b/i, "Nike"],
  [/\bLevi's\b/i, "Levi's"],
  [/\bYamaha\b/i, "Yamaha"],
  [/\bHonda\b/i, "Honda"],
  [/\bToyota\b/i, "Toyota"],
  [/\bVespa\b/i, "Vespa"],
  [/\bSuzuki\b/i, "Suzuki"],
  [/\bGiant\b/i, "Giant"],
  [/\bCasio\b/i, "Casio"],
  [/\bEpiphone\b/i, "Epiphone"],
  [/\bAudio-Technica\b/i, "Audio-Technica"],
  [/\bLEGO\b/i, "LEGO"],
  [/\bDUPLO\b/i, "LEGO DUPLO"],
  [/\bCatan\b/i, "Catan"],
  [/\bINKEY\b/i, "The INKEY List"],
  [/\bChanel\b/i, "Chanel"],
  [/\bTom Ford\b|\bBlack Orchid\b/i, "Tom Ford"],
  [/\bBosch\b/i, "Bosch"],
  [/\bDeWalt\b/i, "DeWalt"],
  [/\bHaier\b/i, "Haier"],
];

const DELIVERY_BY_CATEGORY: Record<
  string,
  { estimatedDays: string; shippingCharge: number; returnPolicy: string }
> = {
  electronics: {
    estimatedDays: "1–3 working days",
    shippingCharge: 150,
    returnPolicy: "7-day return if the item is not as described.",
  },
  furniture: {
    estimatedDays: "3–6 working days",
    shippingCharge: 600,
    returnPolicy: "7-day return if the item is not as described.",
  },
  vehicles: {
    estimatedDays: "3–7 working days",
    shippingCharge: 2500,
    returnPolicy: "Inspection before handover; returns only for material misrepresentation.",
  },
  books: {
    estimatedDays: "1–3 working days",
    shippingCharge: 60,
    returnPolicy: "7-day return if the item is not as described.",
  },
  fashion: {
    estimatedDays: "1–3 working days",
    shippingCharge: 90,
    returnPolicy: "7-day return if the item is not as described.",
  },
  "home-appliances": {
    estimatedDays: "2–5 working days",
    shippingCharge: 450,
    returnPolicy: "7-day return if the item is not as described.",
  },
  "sports-outdoors": {
    estimatedDays: "2–4 working days",
    shippingCharge: 200,
    returnPolicy: "7-day return if the item is not as described.",
  },
  "musical-instruments": {
    estimatedDays: "2–4 working days",
    shippingCharge: 250,
    returnPolicy: "7-day return if the item is not as described.",
  },
  "toys-games": {
    estimatedDays: "1–3 working days",
    shippingCharge: 100,
    returnPolicy: "7-day return if the item is not as described.",
  },
  "health-beauty": {
    estimatedDays: "1–2 working days",
    shippingCharge: 70,
    returnPolicy: "Sealed items only; 7-day return if the item is not as described.",
  },
  "baby-kids": {
    estimatedDays: "1–3 working days",
    shippingCharge: 90,
    returnPolicy: "7-day return if the item is not as described.",
  },
  "tools-diy": {
    estimatedDays: "2–4 working days",
    shippingCharge: 160,
    returnPolicy: "7-day return if the item is not as described.",
  },
};

function detectBrand(title: string): string | undefined {
  for (const [pattern, brand] of BRAND_PATTERNS) {
    if (pattern.test(title)) return brand;
  }
  return undefined;
}

function detectColor(title: string): string | undefined {
  const colors = [
    "Mustard Yellow",
    "Mint Green",
    "Navy",
    "Red",
    "Green",
    "Cream",
    "Pastel",
    "White",
    "Black",
    "Phantom Black",
    "Space Grey",
    "Midnight",
  ];
  return colors.find((color) => new RegExp(`\\b${color}\\b`, "i").test(title));
}

function cleanTitle(title: string): string {
  return title
    .replace(/\([^)]*\)/g, "")
    .replace(/[—–-].*$/, "")
    .replace(/\b(19|20)\d{2}\b/g, "")
    .replace(/\b(with|and)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function inferType(title: string, categorySlug: string): string | undefined {
  const map: Record<string, Array<[RegExp, string]>> = {
    electronics: [
      [/headphones/i, "Wireless over-ear headphones"],
      [/airpods|earbuds/i, "True wireless earbuds"],
      [/macbook|laptop/i, "Laptop"],
      [/iphone\s*1[34]|galaxy s22/i, "Smartphone"],
      [/ipad|galaxy tab/i, "Tablet"],
      [/watch/i, "Smartwatch"],
      [/mirrorless|film camera/i, "Camera"],
      [/keyboard/i, "Keyboard"],
      [/playstation/i, "Game console"],
    ],
    furniture: [
      [/sectional sofa/i, "Sectional sofa"],
      [/sofa/i, "Sofa"],
      [/armchair|accent chair/i, "Accent chair"],
      [/office chair/i, "Office chair"],
      [/study desk|desk/i, "Study desk"],
      [/bed frame/i, "Bed frame"],
      [/dining table/i, "Dining table set"],
      [/bookshelf/i, "Bookshelf"],
    ],
    vehicles: [
      [/mountain bike|bicycle|road bicycle/i, "Bicycle"],
      [/motorcycle|cruiser|hornet/i, "Motorcycle"],
      [/scooter|vespa/i, "Scooter"],
      [/corolla|swift/i, "Car"],
    ],
    books: [
      [/box set|collection|bundle/i, "Book set"],
      [/paperback/i, "Paperback"],
    ],
    fashion: [
      [/air force|air max|jeans/i, "Footwear"],
      [/backpack/i, "Laptop backpack"],
      [/sunglasses/i, "Sunglasses"],
      [/handbag/i, "Handbag"],
      [/jacket/i, "Outerwear"],
    ],
    "home-appliances": [
      [/espresso/i, "Espresso machine"],
      [/washing machine/i, "Washing machine"],
      [/refrigerator/i, "Refrigerator"],
      [/robot vacuum/i, "Robot vacuum"],
    ],
    "sports-outdoors": [
      [/barbell/i, "Barbell & weight plate set"],
      [/tent/i, "Camping tent"],
      [/yoga mat/i, "Yoga mat"],
      [/backpack/i, "Hiking backpack"],
      [/football/i, "Football"],
    ],
    "musical-instruments": [
      [/acoustic guitar/i, "Acoustic guitar"],
      [/electric guitar/i, "Electric guitar"],
      [/keyboard/i, "Electronic keyboard"],
      [/microphone/i, "Handheld dynamic microphone"],
      [/ukulele/i, "Concert ukulele"],
    ],
    "toys-games": [
      [/bricks|duplo/i, "Building bricks set"],
      [/board game|catan|chess/i, "Board game"],
      [/action figure/i, "Action figure set"],
      [/teddy/i, "Plush toy"],
    ],
    "health-beauty": [
      [/cleanser/i, "Facial cleanser"],
      [/body lotion/i, "Body lotion"],
      [/perfume|eau de parfum/i, "Eau de parfum"],
      [/makeup/i, "Makeup gift set"],
      [/skincare/i, "Skincare gift set"],
    ],
    "baby-kids": [
      [/swaddle/i, "Swaddle blanket set"],
      [/stacking ring/i, "Stacking ring toy"],
      [/swim float/i, "Inflatable swim float"],
      [/sleeping bag/i, "Baby sleeping bag"],
      [/jacket/i, "Hooded jacket"],
    ],
    "tools-diy": [
      [/hammer drill/i, "Cordless hammer drill"],
      [/cordless drill/i, "Cordless drill kit"],
      [/wrench/i, "Wrench set"],
      [/tool kit/i, "Home tool kit"],
      [/workbench/i, "Workbench & hand tool set"],
    ],
  };
  const rules = map[categorySlug] ?? [];
  for (const [pattern, type] of rules) {
    if (pattern.test(title)) return type;
  }
  return undefined;
}

function buildSpecifications(listing: SeedListingRef): Record<string, string> {
  const { title, categorySlug } = listing;
  const specs: Record<string, string> = {};
  const brand = detectBrand(title);
  if (brand) specs.Brand = brand;

  const type = inferType(title, categorySlug);
  if (type) specs["Product Type"] = type;

  const color = detectColor(title);
  if (color) specs.Color = color;

  if (categorySlug === "electronics") {
    const storage = title.match(/\b(\d+\s?(?:GB|TB))\b/i);
    if (storage) specs.Storage = storage[1].toUpperCase();
    if (/\bM1\b/.test(title)) specs.Chip = "Apple M1";
    const size = title.match(/\b(\d+mm)\b/);
    if (size) specs["Case Size"] = size[1];
    if (/Headphones|AirPods/i.test(title)) specs.Connectivity = "Bluetooth";
    if (/WH-1000XM4/i.test(title)) specs["Battery Life"] = "Up to 30 hours";
    if (/PlayStation 5/i.test(title)) specs.Edition = "Disc Edition";
    if (/Keyboard/i.test(title)) specs["Key Switches"] = "Mechanical";
  }

  if (categorySlug === "furniture") {
    const material = title.match(/\b(Oak|Wood|Wooden|Velvet|Mesh|Leather|Upholstered)\b/i)?.[1];
    if (material) specs.Material = material[0].toUpperCase() + material.slice(1).toLowerCase();
    const seats = title.match(/(\d)-Seater/i);
    if (seats) specs.Seating = `${seats[1]} seats`;
    if (/\bQueen\b/i.test(title)) specs.Size = "Queen";
  }

  if (categorySlug === "vehicles") {
    const year = title.match(/\b(19|20)\d{2}\b/);
    if (year) specs.Year = year[0];
    const model = cleanTitle(title).replace(brand ?? "", "").trim();
    if (model) specs.Model = model;
    if (/Mountain Bike/i.test(title)) specs["Bike Type"] = "Mountain bike";
    if (/Mountain Bike/i.test(title)) {
      const wheel = title.match(/(\d+\.?\d*)"/);
      if (wheel) specs["Wheel Size"] = `${wheel[1]}″`;
    }
    if (/Road Bicycle/i.test(title)) specs["Bike Type"] = "Road bicycle";
    if (/Reconditioned/i.test(title)) specs["Condition Note"] = "Reconditioned";
    if (/Hybrid|Scooter|Motorcycle/i.test(title)) specs["Fuel Type"] = "Petrol";
  }

  if (categorySlug === "books") {
    specs.Format = /Box Set|Set/i.test(title) ? "Paperback box set" : "Paperback";
    specs.Language = "English";
    if (/Atomic Habits/i.test(title)) specs.Author = "James Clear";
    const books = title.match(/\((\d+)\s*Books?\)/i);
    if (books) specs["Books Included"] = books[1];
    if (/Poetry/i.test(title)) specs.Genre = "Poetry & modern classics";
  }

  if (categorySlug === "fashion") {
    const size = title.match(/\b(UK\s*\d+|W\d+\s*L\d+|Size\s*[A-Z0-9]+)\b/i);
    if (size) specs.Size = size[1].replace(/\s+/g, " ").toUpperCase();
    if (/\bLeather\b/i.test(title)) specs.Material = "Leather";
    if (/\bJeans\b/i.test(title)) specs.Fit = "Slim fit";
    if (/\bUV400\b/i.test(title)) specs.Lens = "UV400";
    if (/\bWater-Resistant\b/i.test(title)) specs.Features = "Water-resistant";
  }

  if (categorySlug === "home-appliances") {
    const capacity = title.match(/\b\d+(?:\.\d+)?\s?(?:kg|L)\b/i);
    if (capacity) specs.Capacity = capacity[0].replace(/\s+/g, "");
    if (/Top-Load/i.test(title)) specs["Load Type"] = "Top load";
    if (/Front-Load/i.test(title)) specs["Load Type"] = "Front load";
    if (/Robot Vacuum/i.test(title)) specs.Control = "App control";
  }

  if (categorySlug === "sports-outdoors") {
    const weight = title.match(/\b(\d+)\s?kg\b/i);
    if (weight) specs.Weight = `${weight[1]} kg`;
    const volume = title.match(/\b(\d+)\s?L\b/);
    if (volume) specs.Capacity = `${volume[1]} L`;
    const thickness = title.match(/\b(\d+mm)\b/i);
    if (thickness) specs.Thickness = thickness[1];
    const size = title.match(/\bSize\s*(\d+)\b/i);
    if (size) specs.Size = `Size ${size[1]}`;
    if (/4-Person/i.test(title)) specs.Capacity = "4 people";
    if (/\bTPE\b/i.test(title)) specs.Material = "TPE";
    if (/Anti-Slip/i.test(title)) specs.Features = "Anti-slip";
    if (/Waterproof/i.test(title)) specs.Features = "Waterproof";
  }

  if (categorySlug === "musical-instruments") {
    const keys = title.match(/(\d+)\s*Keys?/i);
    if (keys) specs.Keys = keys[1];
    const included = title.match(/\bwith\s+(.+)$/i);
    if (included && !/Keys/i.test(included[1])) specs.Included = included[1];
    if (/Dynamic Microphone/i.test(title)) specs["Microphone Type"] = "Dynamic";
  }

  if (categorySlug === "toys-games") {
    const pieces = title.match(/(\d+)\s*(?:pcs|Piece|pieces)/i);
    if (pieces) specs.Pieces = pieces[1];
    const age = title.match(/\b(\d+\s*[–-]\s*\d+\s*Y)\b/i);
    if (age) specs["Age Range"] = age[1];
    if (/Board Game/i.test(title)) specs["Game Type"] = "Family strategy";
  }

  if (categorySlug === "health-beauty") {
    const volume = title.match(/\b(\d+\s?ml)\b/i);
    if (volume) specs.Volume = volume[0].replace(/\s+/g, "");
    const setSize = title.match(/\((\d+)\s*(?:Pieces?|Products?)\)/i);
    if (setSize) specs["Set Size"] = `${setSize[1]} pieces`;
    if (/Salicylic Acid/i.test(title)) specs["Key Ingredient"] = "Salicylic acid";
  }

  if (categorySlug === "baby-kids") {
    const age = title.match(/\b(\d+\s*[–-]\s*\d+\s*[MY])\b/i);
    if (age) specs["Age Range"] = age[1].replace("Y", " years").replace("M", " months");
    const pieces = title.match(/(\d+)\s*pcs/i);
    if (pieces) specs.Pieces = pieces[1];
    if (/\bCotton\b/i.test(title)) specs.Material = "Cotton";
  }

  if (categorySlug === "tools-diy") {
    if (/Cordless/i.test(title)) specs["Power Source"] = "Cordless";
    const pieces = title.match(/(\d+)[-\s](?:Piece|pcs)/i);
    if (pieces) specs.Pieces = pieces[1];
    if (/Chrome Vanadium/i.test(title)) specs.Material = "Chrome vanadium steel";
  }

  if (Object.keys(specs).length === 0) {
    specs["Product Type"] = cleanTitle(title) || "Marketplace item";
  }

  return specs;
}

export function buildSeedListingDetails(
  listing: SeedListingRef
): SeedListingDetails {
  const deliveryConfig = DELIVERY_BY_CATEGORY[listing.categorySlug] ?? {
    estimatedDays: "2–5 working days",
    shippingCharge: 150,
    returnPolicy: "7-day return if the item is not as described.",
  };

  const delivery: IListingDelivery = {
    available: true,
    estimatedDays: deliveryConfig.estimatedDays,
    shippingCharge: deliveryConfig.shippingCharge,
    pickupAvailable: true,
    returnPolicy: deliveryConfig.returnPolicy,
  };

  const conditionGrade: ListingConditionGrade | undefined =
    listing.condition === "like-new"
      ? "like-new"
      : listing.condition === "used" || listing.condition === "refurbished"
        ? "good"
        : undefined;

  const warrantyCategories = new Set([
    "electronics",
    "home-appliances",
    "musical-instruments",
    "tools-diy",
  ]);
  const warranty = warrantyCategories.has(listing.categorySlug)
    ? "7-day seller warranty"
    : undefined;

  const originalPrice = ORIGINAL_PRICE_OVERRIDES[listing.key];

  return {
    specifications: buildSpecifications(listing),
    delivery,
    conditionGrade,
    warranty,
    isNegotiable: listing.price >= 5000,
    ...(originalPrice && originalPrice > listing.price ? { originalPrice } : {}),
  };
}
