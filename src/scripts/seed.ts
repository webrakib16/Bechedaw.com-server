import "dotenv/config";
import { ObjectId } from "mongodb";
import { connectDB, disconnectDB, getCollection } from "../config/Database.js";
import { setupIndexes } from "../config/indexes.js";
import { getAuthForRoute } from "../config/auth.js";
import type { IUser, SellerStatus, UserRole } from "../modules/users/Models/User.js";
import type { ISellerApplication } from "../modules/users/Models/SellerApplication.js";
import type { ICategory } from "../modules/categories/Models/Category.js";
import type { IListing } from "../modules/listings/Models/Listing.js";
import type {
  IOrder,
  OrderPaymentStatus,
  OrderStatus,
} from "../modules/orders/Models/Order.js";
import type { IPayment, PaymentStatus } from "../modules/payments/Models/Payment.js";
import type { IReview } from "../modules/reviews/Models/Review.js";
import type { IFavorite } from "../modules/favorites/Models/Favorite.js";
import type { ITestimonial } from "../modules/testimonials/Models/Testimonial.js";
import type { IInquiry } from "../modules/inquiries/Models/Inquiry.js";
import { listingImageOverrides } from "./seedListingImages.js";
import { buildSeedListingDetails } from "./seedListingDetails.js";

/**
 * Idempotent demo seed for Bechedaw.com.
 * Run with: npm run db:seed
 *
 * Demo accounts (all use password: Demo@1234):
 * - admin@bechedaw.com           platform admin
 * - seller@bechedaw.com          approved seller (TechHub BD)
 * - seller2@bechedaw.com         approved seller (Nest & Nook)
 * - seller3@bechedaw.com         approved seller (Urban Wheels BD)
 * - seller4@bechedaw.com         approved seller (Tune Room)
 * - seller5@bechedaw.com         approved seller (PlayNest BD)
 * - seller6@bechedaw.com         approved seller (Glow & Care BD)
 * - seller7@bechedaw.com         approved seller (Tiny Feet & Co.)
 * - seller8@bechedaw.com         approved seller (ToolMart BD)
 * - pending.seller@bechedaw.com  buyer with pending seller application
 * - rejected.seller@bechedaw.com buyer with rejected seller application
 * - buyer@bechedaw.com           buyer with orders, reviews and favorites
 * - buyer2@bechedaw.com          buyer with orders and favorites
 */

const DEMO_PASSWORD = "Demo@1234";
const now = new Date();
const daysAgo = (days: number) =>
  new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

type DemoUserKey =
  | "admin"
  | "techhub"
  | "nestnook"
  | "urbanwheels"
  | "tuneroom"
  | "playnest"
  | "glowcare"
  | "tinyfeet"
  | "toolmart"
  | "pendingSeller"
  | "rejectedSeller"
  | "buyer"
  | "buyer2";

type DemoProfile = {
  key: DemoUserKey;
  email: string;
  name: string;
  role: UserRole;
  sellerStatus: SellerStatus;
  isSellerApproved: boolean;
  businessName?: string;
  businessDescription?: string;
  phone: string;
  address: string;
  image: string;
  daysAgo: number;
};

const demoProfiles: DemoProfile[] = [
  {
    key: "admin",
    email: "admin@bechedaw.com",
    name: "Bechedaw Admin",
    role: "admin",
    sellerStatus: "none",
    isSellerApproved: false,
    phone: "+8801700000000",
    address: "Gulshan 1, Dhaka",
    image:
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 365,
  },
  {
    key: "techhub",
    email: "seller@bechedaw.com",
    name: "Arif Hossain",
    role: "seller",
    sellerStatus: "approved",
    isSellerApproved: true,
    businessName: "TechHub BD",
    businessDescription:
      "Pre-owned phones, laptops and audio gear, tested and cleaned before every handover.",
    phone: "+8801711556677",
    address: "Gulshan 2, Dhaka",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 290,
  },
  {
    key: "nestnook",
    email: "seller2@bechedaw.com",
    name: "Nusrat Jahan",
    role: "seller",
    sellerStatus: "approved",
    isSellerApproved: true,
    businessName: "Nest & Nook",
    businessDescription:
      "Pre-loved furniture, books and home essentials, checked and cleaned before every sale.",
    phone: "+8801722667788",
    address: "Dhanmondi 27, Dhaka",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 270,
  },
  {
    key: "urbanwheels",
    email: "seller3@bechedaw.com",
    name: "Tanvir Ahmed",
    role: "seller",
    sellerStatus: "approved",
    isSellerApproved: true,
    businessName: "Urban Wheels BD",
    businessDescription:
      "Commuter motorcycles, bicycles and outdoor gear inspected by experienced riders.",
    phone: "+8801733445566",
    address: "Uttara Sector 7, Dhaka",
    image:
      "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 250,
  },
  {
    key: "tuneroom",
    email: "seller4@bechedaw.com",
    name: "Sadia Rahman",
    role: "seller",
    sellerStatus: "approved",
    isSellerApproved: true,
    businessName: "Tune Room",
    businessDescription:
      "Guitars, keyboards, drums and studio gear tested by working musicians.",
    phone: "+8801744556677",
    address: "Banani, Dhaka",
    image:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 220,
  },
  {
    key: "playnest",
    email: "seller5@bechedaw.com",
    name: "Farhan Kabir",
    role: "seller",
    sellerStatus: "approved",
    isSellerApproved: true,
    businessName: "PlayNest BD",
    businessDescription:
      "Board games, building sets and collectible figures checked for completeness.",
    phone: "+8801755667788",
    address: "Mohammadpur, Dhaka",
    image:
      "https://images.unsplash.com/photo-1568602471122-7832951cc4c5?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 190,
  },
  {
    key: "glowcare",
    email: "seller6@bechedaw.com",
    name: "Ayesha Siddika",
    role: "seller",
    sellerStatus: "approved",
    isSellerApproved: true,
    businessName: "Glow & Care BD",
    businessDescription:
      "Authentic skincare, fragrance and grooming products with sealed packaging.",
    phone: "+8801766778899",
    address: "Bashundhara R/A, Dhaka",
    image:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 160,
  },
  {
    key: "tinyfeet",
    email: "seller7@bechedaw.com",
    name: "Rezaul Karim",
    role: "seller",
    sellerStatus: "approved",
    isSellerApproved: true,
    businessName: "Tiny Feet & Co.",
    businessDescription:
      "Swaddles, toys and toddler essentials from trusted brands.",
    phone: "+8801777889900",
    address: "Mirpur DOHS, Dhaka",
    image:
      "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 130,
  },
  {
    key: "toolmart",
    email: "seller8@bechedaw.com",
    name: "Jahid Hasan",
    role: "seller",
    sellerStatus: "approved",
    isSellerApproved: true,
    businessName: "ToolMart BD",
    businessDescription:
      "Power tools, hand tools and workshop supplies tested before every handover.",
    phone: "+8801788990011",
    address: "Tejgaon, Dhaka",
    image:
      "https://images.unsplash.com/photo-1552058544-f2b08422138a?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 100,
  },
  {
    key: "pendingSeller",
    email: "pending.seller@bechedaw.com",
    name: "Kamal Uddin",
    role: "seller",
    sellerStatus: "pending",
    isSellerApproved: false,
    businessName: "Gadget Corner",
    businessDescription:
      "Second-hand smartphones, tablets and accessories with honest condition notes.",
    phone: "+8801614778899",
    address: "Mirpur 10, Dhaka",
    image:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 3,
  },
  {
    key: "rejectedSeller",
    email: "rejected.seller@bechedaw.com",
    name: "Mim Akter",
    role: "user",
    sellerStatus: "rejected",
    isSellerApproved: false,
    businessName: "Mim Vintage",
    businessDescription:
      "Curated vintage clothing, bags and accessories from local collections.",
    phone: "+8801811223344",
    address: "Khulshi, Chattogram",
    image:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 14,
  },
  {
    key: "buyer",
    email: "buyer@bechedaw.com",
    name: "Rafiqul Islam",
    role: "user",
    sellerStatus: "none",
    isSellerApproved: false,
    phone: "+8801711223344",
    address: "House 12, Road 7, Dhanmondi, Dhaka",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 200,
  },
  {
    key: "buyer2",
    email: "buyer2@bechedaw.com",
    name: "Tahmina Mim",
    role: "user",
    sellerStatus: "none",
    isSellerApproved: false,
    phone: "+8801812334455",
    address: "Sector 11, Uttara, Dhaka",
    image:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
    daysAgo: 180,
  },
];

async function ensureDemoUser(profile: DemoProfile): Promise<IUser> {
  const users = getCollection<IUser>("users");
  let user = await users.findOne({ email: profile.email });

  if (!user) {
    const auth = await getAuthForRoute();
    await auth.api.signUpEmail({
      body: {
        email: profile.email,
        password: DEMO_PASSWORD,
        name: profile.name,
      },
    });
    user = await users.findOne({ email: profile.email });
  }

  if (!user?._id) {
    throw new Error(`Could not create demo user ${profile.email}`);
  }

  const setFields: Partial<IUser> = {
    name: profile.name,
    email: profile.email,
    role: profile.role,
    isSellerApproved: profile.isSellerApproved,
    sellerApplicationStatus: profile.sellerStatus,
    sellerStatus: profile.sellerStatus,
    isBanned: false,
    emailVerified: true,
    phone: profile.phone,
    address: profile.address,
    image: profile.image,
    avatar: profile.image,
    profileImage: profile.image,
    createdAt: daysAgo(profile.daysAgo),
    updatedAt: now,
  };
  if (profile.businessName) setFields.businessName = profile.businessName;
  if (profile.businessDescription) {
    setFields.businessDescription = profile.businessDescription;
  }

  await users.updateOne({ _id: user._id }, { $set: setFields });
  const updated = await users.findOne({ _id: user._id });
  if (!updated) throw new Error(`Demo user disappeared: ${profile.email}`);
  return updated;
}

const categorySeeds = [
  {
    name: "Electronics",
    slug: "electronics",
    description: "Phones, laptops, cameras and everyday gadgets.",
    image:
      "https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 1,
    daysAgo: 330,
  },
  {
    name: "Furniture",
    slug: "furniture",
    description: "Chairs, tables, sofas and home decor.",
    image:
      "https://images.unsplash.com/photo-1617364852223-75f57e78dc96?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 2,
    daysAgo: 330,
  },
  {
    name: "Vehicles",
    slug: "vehicles",
    description: "Bicycles, motorcycles, cars and spare parts.",
    image:
      "https://images.unsplash.com/photo-1688156608228-b85e7d550d07?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 3,
    daysAgo: 330,
  },
  {
    name: "Books",
    slug: "books",
    description: "Novels, textbooks, comics and magazines.",
    image:
      "https://images.unsplash.com/photo-1781629784120-3c0cc98b233f?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 4,
    daysAgo: 330,
  },
  {
    name: "Fashion",
    slug: "fashion",
    description: "Clothing, shoes, bags and accessories.",
    image:
      "https://images.unsplash.com/photo-1621252346441-c42a54aa8707?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 5,
    daysAgo: 330,
  },
  {
    name: "Home Appliances",
    slug: "home-appliances",
    description: "Fridges, washing machines and kitchen gear.",
    image:
      "https://images.unsplash.com/photo-1637029436347-e33bf98a5412?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 6,
    daysAgo: 330,
  },
  {
    name: "Sports & Outdoors",
    slug: "sports-outdoors",
    description: "Fitness gear, rackets, cycling and outdoor essentials.",
    image:
      "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 7,
    daysAgo: 330,
  },
  {
    name: "Musical Instruments",
    slug: "musical-instruments",
    description: "Guitars, keyboards, drums and audio equipment.",
    image:
      "https://images.unsplash.com/photo-1610087844449-5b1e6f34032e?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 8,
    daysAgo: 330,
  },
  {
    name: "Toys & Games",
    slug: "toys-games",
    description: "Board games, puzzles, action figures and kids' favourites.",
    image:
      "https://images.unsplash.com/photo-1568828668638-b1b4014d91a2?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 9,
    daysAgo: 330,
  },
  {
    name: "Health & Beauty",
    slug: "health-beauty",
    description: "Skincare, fragrances, grooming tools and wellness products.",
    image:
      "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 10,
    daysAgo: 330,
  },
  {
    name: "Baby & Kids",
    slug: "baby-kids",
    description: "Strollers, clothing, nursery essentials and kids' gear.",
    image:
      "https://images.unsplash.com/photo-1620900161361-465d68a8ba0f?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 11,
    daysAgo: 330,
  },
  {
    name: "Tools & DIY",
    slug: "tools-diy",
    description: "Power tools, hand tools, hardware and home improvement gear.",
    image:
      "https://images.unsplash.com/photo-1426927308491-6380b6a9936f?auto=format&fit=crop&w=1200&h=1200&q=85",
    sortOrder: 12,
    daysAgo: 330,
  },
];

type ListingSeed = {
  key: string;
  title: string;
  description: string;
  images: string[];
  price: number;
  categorySlug: string;
  condition: IListing["condition"];
  location: string;
  sellerKey:
    | "techhub"
    | "nestnook"
    | "urbanwheels"
    | "tuneroom"
    | "playnest"
    | "glowcare"
    | "tinyfeet"
    | "toolmart";
  status: IListing["status"];
  isFeatured: boolean;
  views: number;
  daysAgo: number;
  rejectionReason?: string;
};

const listingSeeds: ListingSeed[] = [
  {
    key: "sony",
    title: "Sony WH-1000XM4 Wireless Headphones",
    description:
      "Noise-cancelling over-ear headphones with up to 30 hours of battery life. Comes with the original case, charging cable and a 3.5mm audio cable. Lightly used for six months and kept in excellent condition.",
    images: [
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 18500,
    categorySlug: "electronics",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: true,
    views: 342,
    daysAgo: 15,
  },
  {
    key: "macbook",
    title: "Apple MacBook Air M1 (2020)",
    description:
      "13-inch MacBook Air with the M1 chip, 8GB RAM and 256GB SSD. Battery holds a full day of work; a few faint marks on the lid, fully functional and ready for a new home.",
    images: [
      "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 78000,
    categorySlug: "electronics",
    condition: "used",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 198,
    daysAgo: 21,
  },
  {
    key: "armchair",
    title: "Mustard Yellow Accent Armchair",
    description:
      "Mid-century inspired accent chair upholstered in soft mustard fabric with solid wood legs. Sturdy frame, clean upholstery and only minor signs of use in a child-free home.",
    images: [
      "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 12500,
    categorySlug: "furniture",
    condition: "like-new",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: true,
    views: 276,
    daysAgo: 13,
  },
  {
    key: "books",
    title: "Paperback Collection — Poetry & Modern Classics",
    description:
      "Six well-kept paperbacks including Milk and Honey by Rupi Kaur. No missing pages, no highlighting and no water damage — perfect for a new reader.",
    images: [
      "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1850,
    categorySlug: "books",
    condition: "like-new",
    location: "Khulshi, Chattogram",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: true,
    views: 156,
    daysAgo: 12,
  },
  {
    key: "nike",
    title: "Nike Air Force 1 Shadow — Pastel (UK 7)",
    description:
      "Authentic pastel colourway worn only a handful of times indoors. Clean soles, original laces included and no creasing on the toe box.",
    images: [
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 6800,
    categorySlug: "fashion",
    condition: "like-new",
    location: "Banani, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 97,
    daysAgo: 9,
  },
  {
    key: "desk",
    title: "Scandinavian Oak Study Desk",
    description:
      "Compact solid oak desk with two drawers and a cable cut-out. Light wear on the desktop edge, sturdy legs and smooth drawer runners.",
    images: [
      "https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 9800,
    categorySlug: "furniture",
    condition: "used",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 132,
    daysAgo: 40,
  },
  {
    key: "espresso",
    title: "Breville Barista Espresso Machine",
    description:
      "Well-maintained espresso machine with steam wand and portafilter. Descaled regularly and comes with original accessories and manual.",
    images: [
      "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 42000,
    categorySlug: "home-appliances",
    condition: "used",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 187,
    daysAgo: 17,
  },
  {
    key: "watch",
    title: "Samsung Galaxy Watch 6 (44mm)",
    description:
      "Bluetooth smartwatch with box, charger and extra silicone strap. Screen is flawless and battery easily lasts a full day.",
    images: [
      "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 16500,
    categorySlug: "electronics",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 118,
    daysAgo: 8,
  },
  {
    key: "camera",
    title: "Canon EOS M50 Mirrorless Camera",
    description:
      "Includes 15-45mm kit lens, battery, charger and 32GB SD card. Shutter count is low and the sensor is clean; ideal starter mirrorless kit.",
    images: [
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 48000,
    categorySlug: "electronics",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 246,
    daysAgo: 6,
  },
  {
    key: "galaxy",
    title: "Samsung Galaxy S22 Ultra 256GB",
    description:
      "Phantom Black 256GB model with S Pen and clear case. Screen has no scratches and battery health is excellent.",
    images: [
      "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 52000,
    categorySlug: "electronics",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "pending",
    isFeatured: false,
    views: 41,
    daysAgo: 2,
  },
  {
    key: "chair",
    title: "Ergonomic Mesh Office Chair",
    description:
      "Adjustable lumbar support, armrests and smooth casters. Mesh is intact with no tears; minor scuffs on the base.",
    images: [
      "https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 11500,
    categorySlug: "furniture",
    condition: "used",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 26,
    daysAgo: 1,
  },
  {
    key: "keyboard",
    title: "Damaged Mechanical Keyboard",
    description:
      "Mechanical keyboard with a few non-working keys. Suitable for spare switches and keycaps only.",
    images: [
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1200,
    categorySlug: "electronics",
    condition: "used",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "rejected",
    isFeatured: false,
    views: 22,
    daysAgo: 5,
    rejectionReason: "Item condition does not match listing photos.",
  },
  {
    key: "filmcam",
    title: "Retro 35mm Film Camera",
    description:
      "Classic 35mm film camera in working condition with strap. Light meter works and lens glass is clear.",
    images: [
      "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 5400,
    categorySlug: "electronics",
    condition: "used",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "active",
    isFeatured: false,
    views: 114,
    daysAgo: 30,
  },
  {
    key: "sold_iphone",
    title: "Apple iPhone 13 128GB",
    description:
      "Midnight 128GB iPhone 13 with 89% battery health. Face ID works, screen is clean and the phone comes with a case.",
    images: [
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 54000,
    categorySlug: "electronics",
    condition: "used",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "sold",
    isFeatured: false,
    views: 389,
    daysAgo: 155,
  },
  {
    key: "sold_bookshelf",
    title: "Vintage Wooden Bookshelf",
    description:
      "Tall five-shelf wooden bookshelf with a warm walnut finish. Solid joinery and only minor surface scratches.",
    images: [
      "https://images.unsplash.com/photo-1594620302200-9a762244a156?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 6500,
    categorySlug: "furniture",
    condition: "used",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "sold",
    isFeatured: false,
    views: 321,
    daysAgo: 100,
  },
  {
    key: "sold_jacket",
    title: "Genuine Leather Biker Jacket — Size L",
    description:
      "Black genuine leather jacket with quilted shoulders and zip pockets. Soft broken-in feel with no tears or peeling.",
    images: [
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 9500,
    categorySlug: "fashion",
    condition: "used",
    location: "Banani, Dhaka",
    sellerKey: "nestnook",
    status: "sold",
    isFeatured: false,
    views: 223,
    daysAgo: 64,
  },
  {
    key: "sold_bicycle",
    title: "White Road Bicycle — Lightweight Alloy Frame",
    description:
      "Lightweight alloy frame with a single-speed drivetrain, new tyres and fresh brake pads. Great for daily commuting around the city.",
    images: [
      "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1571068316344-75bc76f77890?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 14500,
    categorySlug: "vehicles",
    condition: "used",
    location: "Uttara, Dhaka",
    sellerKey: "nestnook",
    status: "sold",
    isFeatured: false,
    views: 412,
    daysAgo: 34,
  },
  {
    key: "sold_washer",
    title: "Samsung 8kg Front-Load Washing Machine",
    description:
      "8kg front-load washer with quick wash and eco modes. Recently serviced, drum is clean and all hoses are included.",
    images: [
      "https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 34000,
    categorySlug: "home-appliances",
    condition: "like-new",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "sold",
    isFeatured: false,
    views: 301,
    daysAgo: 14,
  },
  {
    key: "sold_ps5",
    title: "Sony PlayStation 5 Slim (Disc Edition)",
    description:
      "PS5 Slim disc edition with one DualSense controller, HDMI cable and original box. Well cared for in a smoke-free home.",
    images: [
      "https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 65000,
    categorySlug: "electronics",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "sold",
    isFeatured: false,
    views: 365,
    daysAgo: 5,
  },

  // ---- Expanded marketplace catalogue across all categories ----
  // Electronics
  {
    key: "airpods",
    title: "Apple AirPods Pro (2nd Gen) with MagSafe Case",
    description:
      "Genuine AirPods Pro with active noise cancellation and wireless charging case. Includes ear tips, charging cable and box. Battery and microphones are in perfect working order.",
    images: [
      "https://images.unsplash.com/photo-1572569511254-d8f925fe2cbb?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 22500,
    categorySlug: "electronics",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 164,
    daysAgo: 7,
  },
  {
    key: "ipad",
    title: "Apple iPad Air 5 (64GB Wi-Fi)",
    description:
      "10.9-inch iPad Air in space grey with 64GB storage. Screen is clean, no dents and battery health is excellent. Comes with original charger and cable.",
    images: [
      "https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 52000,
    categorySlug: "electronics",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: true,
    views: 211,
    daysAgo: 11,
  },
  {
    key: "galaxy-tab",
    title: "Samsung Galaxy Tab S6 Lite with Book Cover",
    description:
      "10.4-inch tablet with S Pen and official book cover. Used mainly for note-taking; light wear on the cover, screen is flawless.",
    images: [
      "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 28500,
    categorySlug: "electronics",
    condition: "used",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 88,
    daysAgo: 19,
  },
  {
    key: "iphone14",
    title: "Apple iPhone 14 128GB",
    description:
      "Blue 128GB iPhone 14 with 92% battery health. Face ID works perfectly, no scratches on screen and comes with a protective case.",
    images: [
      "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 82000,
    categorySlug: "electronics",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 257,
    daysAgo: 4,
  },

  // Furniture
  {
    key: "sectional-sofa",
    title: "Green Velvet 3-Seater Sectional Sofa",
    description:
      "Deep green velvet sectional with solid wood legs and comfortable high-density cushions. Professionally cleaned, no tears or stains.",
    images: [
      "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 24500,
    categorySlug: "furniture",
    condition: "like-new",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: true,
    views: 231,
    daysAgo: 10,
  },
  {
    key: "bed-frame",
    title: "Queen Size Upholstered Bed Frame",
    description:
      "Queen bed frame with padded headboard and wooden slats. Sturdily built with minor scuffs on the lower rail; mattress not included.",
    images: [
      "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 32000,
    categorySlug: "furniture",
    condition: "used",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 143,
    daysAgo: 22,
  },
  {
    key: "dining-set",
    title: "6-Seater Solid Wood Dining Table Set",
    description:
      "Solid wood dining table with six matching chairs in a warm finish. Tabletop has light everyday wear, all joints are tight and stable.",
    images: [
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 38500,
    categorySlug: "furniture",
    condition: "used",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: true,
    views: 189,
    daysAgo: 16,
  },
  {
    key: "tufted-chair",
    title: "Cream Tufted Accent Chair",
    description:
      "Button-tufted cream accent chair with carved wooden legs. Upholstery is clean and the frame is solid; ideal for a bedroom or reading corner.",
    images: [
      "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 13500,
    categorySlug: "furniture",
    condition: "like-new",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 104,
    daysAgo: 6,
  },

  // Vehicles
  {
    key: "yamaha-fzs",
    title: "Yamaha Bolt Cruiser Motorcycle (2019)",
    description:
      "Single-owner cruiser-style motorcycle with 18,000 km on the odometer. Regularly serviced, new tyres, all papers and registration up to date.",
    images: [
      "https://images.unsplash.com/photo-1558981285-6f0c94958bb6?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 168000,
    categorySlug: "vehicles",
    condition: "used",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: true,
    views: 388,
    daysAgo: 12,
  },
  {
    key: "honda-hornet",
    title: "Honda CB Hornet 160R (2020)",
    description:
      "Well-maintained Hornet 160R with 24,000 km. Engine is smooth, brakes and chain recently serviced, comes with original documents.",
    images: [
      "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 145000,
    categorySlug: "vehicles",
    condition: "used",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: false,
    views: 274,
    daysAgo: 26,
  },
  {
    key: "corolla",
    title: "Toyota Corolla GLi 2014 — Reconditioned",
    description:
      "Family-used Corolla GLi with 92,000 km, full servicing history and fresh tax token. Interior is clean and AC cools perfectly.",
    images: [
      "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1950000,
    categorySlug: "vehicles",
    condition: "used",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: true,
    views: 512,
    daysAgo: 35,
  },
  {
    key: "giant-bike",
    title: "Giant Talon 3 Mountain Bike (27.5\")",
    description:
      "Alloy mountain bike with 21-speed gears and hydraulic disc brakes. Recently tuned, new grips and tyres in good condition.",
    images: [
      "https://images.unsplash.com/photo-1502744688674-c619d1586c9e?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 42000,
    categorySlug: "vehicles",
    condition: "like-new",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: false,
    views: 167,
    daysAgo: 9,
  },
  {
    key: "vespa",
    title: "Vespa Primavera 150 Scooter (2019)",
    description:
      "Classic mint scooter with 9,500 km. Kept garaged, clean bodywork with minor scratch on the rear panel; papers clear.",
    images: [
      "https://images.unsplash.com/photo-1688156608228-b85e7d550d07?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 285000,
    categorySlug: "vehicles",
    condition: "used",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: false,
    views: 305,
    daysAgo: 18,
  },
  {
    key: "suzuki-swift",
    title: "Suzuki Swift GLX 2016 Hatchback",
    description:
      "Fuel-efficient hatchback with 78,000 km, new battery and fresh servicing. Minor paint touch-up on the rear bumper, otherwise clean.",
    images: [
      "https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1150000,
    categorySlug: "vehicles",
    condition: "used",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: false,
    views: 441,
    daysAgo: 28,
  },

  // Books
  {
    key: "atomic-habits",
    title: "Atomic Habits by James Clear — Paperback",
    description:
      "Read once and kept in great condition. No highlighting or bent corners. A practical guide to building better habits.",
    images: [
      "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 650,
    categorySlug: "books",
    condition: "like-new",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: true,
    views: 208,
    daysAgo: 8,
  },
  {
    key: "classic-fiction-set",
    title: "Classic Fiction Box Set (5 Books)",
    description:
      "Box set of five modern classics in good condition. Spines intact, pages clean and no missing volumes.",
    images: [
      "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 2450,
    categorySlug: "books",
    condition: "like-new",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 122,
    daysAgo: 15,
  },
  {
    key: "business-books",
    title: "Business & Self-Help Book Bundle (4 Books)",
    description:
      "Four popular business and productivity titles including How Innovation Works. Light shelf wear, all pages intact.",
    images: [
      "https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1850,
    categorySlug: "books",
    condition: "used",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 87,
    daysAgo: 21,
  },
  {
    key: "textbook-bundle",
    title: "Used Engineering & Math Textbook Bundle",
    description:
      "University-level calculus, physics and programming textbooks. Covers show wear but pages are complete and readable.",
    images: [
      "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 3200,
    categorySlug: "books",
    condition: "used",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 73,
    daysAgo: 30,
  },
  {
    key: "harry-potter-set",
    title: "Harry Potter Paperback Box Set (7 Books)",
    description:
      "Complete seven-book paperback collection in the original box. Minimal reading creases, no water damage or missing pages.",
    images: [
      "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 4200,
    categorySlug: "books",
    condition: "like-new",
    location: "Dhanmondi, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: true,
    views: 264,
    daysAgo: 5,
  },

  // Fashion
  {
    key: "levis-jeans",
    title: "Levi's 511 Slim Fit Jeans — W32 L32",
    description:
      "Dark indigo Levi's 511 in W32 L32. Worn a few times, no fading, no rips and original buttons and zipper work smoothly.",
    images: [
      "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 2800,
    categorySlug: "fashion",
    condition: "used",
    location: "Banani, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 96,
    daysAgo: 14,
  },
  {
    key: "air-max",
    title: "Nike Air Max 270 — Red (UK 9)",
    description:
      "Authentic red Air Max 270 worn indoors only a handful of times. Clean uppers and soles, original box included.",
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 8500,
    categorySlug: "fashion",
    condition: "like-new",
    location: "Banani, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: true,
    views: 183,
    daysAgo: 7,
  },
  {
    key: "laptop-backpack",
    title: "Navy Water-Resistant Laptop Backpack",
    description:
      "Padded 15.6-inch laptop compartment, USB charging port and water-resistant fabric. Zippers and straps in excellent condition.",
    images: [
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 3200,
    categorySlug: "fashion",
    condition: "used",
    location: "Banani, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 71,
    daysAgo: 23,
  },
  {
    key: "sunglasses",
    title: "Round Metal Frame UV400 Sunglasses",
    description:
      "Lightweight round metal-frame sunglasses with UV400 lenses and protective pouch. No scratches on the lenses.",
    images: [
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 2200,
    categorySlug: "fashion",
    condition: "like-new",
    location: "Banani, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 64,
    daysAgo: 12,
  },
  {
    key: "red-handbag",
    title: "Red Leather Handbag with Shoulder Strap",
    description:
      "Structured red handbag with gold-tone hardware and detachable shoulder strap. Interior is clean with no tears.",
    images: [
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 4800,
    categorySlug: "fashion",
    condition: "used",
    location: "Banani, Dhaka",
    sellerKey: "nestnook",
    status: "approved",
    isFeatured: false,
    views: 119,
    daysAgo: 9,
  },

  // Home Appliances
  {
    key: "washing-machine",
    title: "Haier 7.5kg Top-Load Washing Machine",
    description:
      "Reliable top-load washer with quick wash and soak modes. Recently serviced, drum is clean and inlet hose is included.",
    images: [
      "https://images.unsplash.com/photo-1610557892470-55d9e80c0bce?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 28500,
    categorySlug: "home-appliances",
    condition: "used",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 154,
    daysAgo: 20,
  },
  {
    key: "retro-fridge",
    title: "Mint Green Retro Double-Door Refrigerator 260L",
    description:
      "Stylish compact double-door fridge with strong cooling and low power consumption. Freezer works well, minor mark on the side.",
    images: [
      "https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 52000,
    categorySlug: "home-appliances",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: true,
    views: 207,
    daysAgo: 14,
  },
  {
    key: "robot-vacuum",
    title: "Smart Robot Vacuum Cleaner with App Control",
    description:
      "Wi-Fi robot vacuum with mapping, scheduling and auto-recharge. New brush and filter installed; ideal for apartments.",
    images: [
      "https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 32500,
    categorySlug: "home-appliances",
    condition: "like-new",
    location: "Gulshan, Dhaka",
    sellerKey: "techhub",
    status: "approved",
    isFeatured: false,
    views: 171,
    daysAgo: 11,
  },

  // Sports & Outdoors
  {
    key: "barbell-set",
    title: "Olympic Barbell & 60kg Weight Plate Set",
    description:
      "20kg Olympic bar with 60kg of rubber-coated plates and spring collars. Plates show light use, bar spins freely.",
    images: [
      "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 28000,
    categorySlug: "sports-outdoors",
    condition: "used",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: true,
    views: 142,
    daysAgo: 17,
  },
  {
    key: "camping-tent",
    title: "4-Person Waterproof Camping Tent",
    description:
      "Easy-pitch dome tent with rainfly and carry bag. Waterproof seams intact, used on two trips and cleaned afterwards.",
    images: [
      "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 7500,
    categorySlug: "sports-outdoors",
    condition: "like-new",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: false,
    views: 118,
    daysAgo: 13,
  },
  {
    key: "yoga-mat",
    title: "TPE Anti-Slip Yoga Mat (6mm)",
    description:
      "6mm TPE yoga mat with non-slip texture and carrying strap. Clean surface with no peeling or deep marks.",
    images: [
      "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1650,
    categorySlug: "sports-outdoors",
    condition: "like-new",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: false,
    views: 92,
    daysAgo: 8,
  },
  {
    key: "hiking-backpack",
    title: "50L Waterproof Hiking Backpack",
    description:
      "50-litre trekking pack with rain cover, hip belt and adjustable straps. Zippers and buckles all work properly.",
    images: [
      "https://images.unsplash.com/photo-1622260614153-03223fb72052?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 4200,
    categorySlug: "sports-outdoors",
    condition: "used",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: false,
    views: 76,
    daysAgo: 24,
  },
  {
    key: "match-football",
    title: "Match Football — Size 5",
    description:
      "Hand-stitched size 5 match football with durable PU cover. Lightly used on turf, holds air perfectly.",
    images: [
      "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1800,
    categorySlug: "sports-outdoors",
    condition: "like-new",
    location: "Uttara, Dhaka",
    sellerKey: "urbanwheels",
    status: "approved",
    isFeatured: false,
    views: 83,
    daysAgo: 5,
  },

  // Musical Instruments
  {
    key: "acoustic-guitar",
    title: "Yamaha F310 Acoustic Guitar with Gig Bag",
    description:
      "Full-size dreadnought acoustic guitar with warm tone and low action. Includes padded gig bag, strap and spare strings.",
    images: [
      "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 12500,
    categorySlug: "musical-instruments",
    condition: "used",
    location: "Banani, Dhaka",
    sellerKey: "tuneroom",
    status: "approved",
    isFeatured: true,
    views: 196,
    daysAgo: 15,
  },
  {
    key: "casio-keyboard",
    title: "Casio CT-S300 Electronic Keyboard (61 Keys)",
    description:
      "61-key portable keyboard with touch response and 48-note polyphony. All keys and speakers tested, includes power adapter.",
    images: [
      "https://images.unsplash.com/photo-1520523839897-bd0b52f945a0?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 16800,
    categorySlug: "musical-instruments",
    condition: "like-new",
    location: "Banani, Dhaka",
    sellerKey: "tuneroom",
    status: "approved",
    isFeatured: false,
    views: 131,
    daysAgo: 9,
  },
  {
    key: "epiphone-guitar",
    title: "Epiphone Les Paul Special Electric Guitar",
    description:
      "Solid-body electric guitar with humbuckers and smooth fretboard. Setup done recently, includes strap and cable.",
    images: [
      "https://images.unsplash.com/photo-1550985616-10810253b84d?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 28500,
    categorySlug: "musical-instruments",
    condition: "used",
    location: "Banani, Dhaka",
    sellerKey: "tuneroom",
    status: "approved",
    isFeatured: false,
    views: 157,
    daysAgo: 20,
  },
  {
    key: "vocal-mic",
    title: "Audio-Technica Handheld Dynamic Microphone",
    description:
      "Dynamic vocal microphone for stage and studio use. Clean grille, no crackle and comes with a 3m XLR cable.",
    images: [
      "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 6200,
    categorySlug: "musical-instruments",
    condition: "like-new",
    location: "Banani, Dhaka",
    sellerKey: "tuneroom",
    status: "approved",
    isFeatured: false,
    views: 88,
    daysAgo: 12,
  },
  {
    key: "ukulele",
    title: "Concert Ukulele with Padded Case",
    description:
      "Mahogany concert ukulele with warm sound and comfortable neck. Includes padded case and extra set of strings.",
    images: [
      "https://images.unsplash.com/photo-1610087844449-5b1e6f34032e?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 3800,
    categorySlug: "musical-instruments",
    condition: "like-new",
    location: "Banani, Dhaka",
    sellerKey: "tuneroom",
    status: "approved",
    isFeatured: false,
    views: 69,
    daysAgo: 6,
  },

  // Toys & Games
  {
    key: "lego-classic",
    title: "LEGO Classic Creative Bricks Set (500 pcs)",
    description:
      "Large mixed brick set washed and sorted. All pieces in good condition, includes storage box and idea booklet.",
    images: [
      "https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 5500,
    categorySlug: "toys-games",
    condition: "like-new",
    location: "Mohammadpur, Dhaka",
    sellerKey: "playnest",
    status: "approved",
    isFeatured: false,
    views: 148,
    daysAgo: 10,
  },
  {
    key: "catan",
    title: "Catan Board Game — 5th Edition",
    description:
      "Complete 5th edition base game with all cards, tiles and pieces counted and bagged. Box shows light shelf wear.",
    images: [
      "https://images.unsplash.com/photo-1606503153255-59d8b8b82176?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 3200,
    categorySlug: "toys-games",
    condition: "like-new",
    location: "Mohammadpur, Dhaka",
    sellerKey: "playnest",
    status: "approved",
    isFeatured: true,
    views: 203,
    daysAgo: 14,
  },
  {
    key: "duplo-set",
    title: "DUPLO Creative Building Set (120 pcs)",
    description:
      "Chunky colourful building blocks for toddlers, cleaned and sanitised. Comes in a handy storage tub.",
    images: [
      "https://images.unsplash.com/photo-1611996575749-79a3a250f948?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 2900,
    categorySlug: "toys-games",
    condition: "used",
    location: "Mohammadpur, Dhaka",
    sellerKey: "playnest",
    status: "approved",
    isFeatured: false,
    views: 81,
    daysAgo: 18,
  },
  {
    key: "chess-set",
    title: "Family Strategy Board Game — Complete Set",
    description:
      "Complete family strategy board game with miniatures, dice and cards. All pieces counted and bagged; box shows light wear.",
    images: [
      "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1850,
    categorySlug: "toys-games",
    condition: "like-new",
    location: "Mohammadpur, Dhaka",
    sellerKey: "playnest",
    status: "approved",
    isFeatured: false,
    views: 67,
    daysAgo: 7,
  },
  {
    key: "mario-figures",
    title: "Mario, Luigi & Peach Action Figure Set",
    description:
      "Set of three collectible figures with display bases. No broken parts or paint damage; ideal gift for Nintendo fans.",
    images: [
      "https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 2400,
    categorySlug: "toys-games",
    condition: "like-new",
    location: "Mohammadpur, Dhaka",
    sellerKey: "playnest",
    status: "approved",
    isFeatured: false,
    views: 112,
    daysAgo: 5,
  },
  {
    key: "teddy-bear",
    title: "Classic Teddy Bear with Knit Blanket",
    description:
      "Soft plush teddy bear with a knitted blanket, freshly washed and odour-free. Around 45cm tall, perfect newborn gift.",
    images: [
      "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1450,
    categorySlug: "toys-games",
    condition: "like-new",
    location: "Mohammadpur, Dhaka",
    sellerKey: "playnest",
    status: "approved",
    isFeatured: false,
    views: 94,
    daysAgo: 9,
  },

  // Health & Beauty
  {
    key: "inkey-cleanser",
    title: "The INKEY List Salicylic Acid Cleanser 150ml",
    description:
      "Blemish-fighting daily cleanser with salicylic acid. Brand new and sealed, expiry date late 2027.",
    images: [
      "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1650,
    categorySlug: "health-beauty",
    condition: "new",
    location: "Bashundhara R/A, Dhaka",
    sellerKey: "glowcare",
    status: "approved",
    isFeatured: false,
    views: 76,
    daysAgo: 8,
  },
  {
    key: "body-lotion",
    title: "Daily Moisturising Body Lotion 200ml",
    description:
      "Fragrance-free body lotion with ceramides for dry skin. New and sealed bottle, suitable for sensitive skin.",
    images: [
      "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1350,
    categorySlug: "health-beauty",
    condition: "new",
    location: "Bashundhara R/A, Dhaka",
    sellerKey: "glowcare",
    status: "approved",
    isFeatured: false,
    views: 64,
    daysAgo: 11,
  },
  {
    key: "chanel-perfume",
    title: "Chanel No. 5 Eau de Parfum 100ml",
    description:
      "Authentic floral aldehyde fragrance in a sealed 100ml bottle. Comes with original box, ideal gift.",
    images: [
      "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 18500,
    categorySlug: "health-beauty",
    condition: "new",
    location: "Bashundhara R/A, Dhaka",
    sellerKey: "glowcare",
    status: "approved",
    isFeatured: true,
    views: 192,
    daysAgo: 6,
  },
  {
    key: "black-orchid-perfume",
    title: "Black Orchid Eau de Parfum 50ml",
    description:
      "Rich oriental fragrance with notes of black truffle and dark chocolate. Sealed bottle, 50ml.",
    images: [
      "https://images.unsplash.com/photo-1585386959984-a4155224a1ad?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 9800,
    categorySlug: "health-beauty",
    condition: "new",
    location: "Bashundhara R/A, Dhaka",
    sellerKey: "glowcare",
    status: "approved",
    isFeatured: false,
    views: 103,
    daysAgo: 9,
  },
  {
    key: "makeup-kit",
    title: "Professional Makeup Gift Set (12 Pieces)",
    description:
      "Complete makeup kit with eyeshadow palette, blush, lipsticks and brushes. All items new and unused.",
    images: [
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 4500,
    categorySlug: "health-beauty",
    condition: "new",
    location: "Bashundhara R/A, Dhaka",
    sellerKey: "glowcare",
    status: "approved",
    isFeatured: false,
    views: 118,
    daysAgo: 12,
  },
  {
    key: "skincare-set",
    title: "Skincare Essentials Gift Set (5 Products)",
    description:
      "Gentle skincare routine set with cleanser, toner, serum and moisturiser for all skin types. Factory sealed.",
    images: [
      "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 5200,
    categorySlug: "health-beauty",
    condition: "new",
    location: "Bashundhara R/A, Dhaka",
    sellerKey: "glowcare",
    status: "approved",
    isFeatured: false,
    views: 131,
    daysAgo: 7,
  },

  // Baby & Kids
  {
    key: "baby-swaddle",
    title: "Baby Swaddle Blanket & Knit Wrap Set",
    description:
      "Soft breathable cotton swaddle and knit wrap set for newborns. Washed with baby-safe detergent, no stains.",
    images: [
      "https://images.unsplash.com/photo-1620900161361-465d68a8ba0f?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1250,
    categorySlug: "baby-kids",
    condition: "like-new",
    location: "Mirpur DOHS, Dhaka",
    sellerKey: "tinyfeet",
    status: "approved",
    isFeatured: false,
    views: 86,
    daysAgo: 8,
  },
  {
    key: "stacking-rings",
    title: "Colorful Stacking Ring Toy (12 pcs)",
    description:
      "BPA-free stacking ring toy that helps develop motor skills. Clean, complete and suitable from 6 months.",
    images: [
      "https://images.unsplash.com/photo-1618842676088-c4d48a6a7c9d?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 950,
    categorySlug: "baby-kids",
    condition: "like-new",
    location: "Mirpur DOHS, Dhaka",
    sellerKey: "tinyfeet",
    status: "approved",
    isFeatured: false,
    views: 73,
    daysAgo: 12,
  },
  {
    key: "baby-float",
    title: "Inflatable Baby Swim Float with Sun Canopy",
    description:
      "Safe inflatable swim ring with adjustable seat and sun canopy for babies 6–24 months. Wipe-clean and leak-free.",
    images: [
      "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1450,
    categorySlug: "baby-kids",
    condition: "like-new",
    location: "Mirpur DOHS, Dhaka",
    sellerKey: "tinyfeet",
    status: "approved",
    isFeatured: false,
    views: 104,
    daysAgo: 6,
  },
  {
    key: "baby-sleepsack",
    title: "Cotton Baby Sleeping Bag (0–6M)",
    description:
      "Soft cotton sleeping bag with two-way zipper and breathable lining. Gently used twice, freshly washed.",
    images: [
      "https://images.unsplash.com/photo-1544126592-807ade215a0b?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1100,
    categorySlug: "baby-kids",
    condition: "like-new",
    location: "Mirpur DOHS, Dhaka",
    sellerKey: "tinyfeet",
    status: "approved",
    isFeatured: false,
    views: 77,
    daysAgo: 15,
  },
  {
    key: "kids-jacket",
    title: "Kids Warm Hooded Jacket (2–3Y)",
    description:
      "Padded winter jacket with fleece lining and hood for toddlers aged 2–3 years. Clean zipper and no stains.",
    images: [
      "https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 1850,
    categorySlug: "baby-kids",
    condition: "like-new",
    location: "Mirpur DOHS, Dhaka",
    sellerKey: "tinyfeet",
    status: "approved",
    isFeatured: false,
    views: 91,
    daysAgo: 19,
  },

  // Tools & DIY
  {
    key: "bosch-drill",
    title: "Bosch GSB 120-LI Cordless Drill Kit",
    description:
      "12V cordless drill with two batteries, charger and 24-piece bit set in a carry case. Motor runs smoothly.",
    images: [
      "https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 12500,
    categorySlug: "tools-diy",
    condition: "like-new",
    location: "Tejgaon, Dhaka",
    sellerKey: "toolmart",
    status: "approved",
    isFeatured: true,
    views: 176,
    daysAgo: 13,
  },
  {
    key: "dewalt-drill",
    title: "DeWalt 20V Cordless Hammer Drill",
    description:
      "Heavy-duty brushless hammer drill with metal chuck and belt clip. Used on home projects, chuck and motor in great shape.",
    images: [
      "https://images.unsplash.com/photo-1572981779307-38b8cabb2407?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 18500,
    categorySlug: "tools-diy",
    condition: "used",
    location: "Tejgaon, Dhaka",
    sellerKey: "toolmart",
    status: "approved",
    isFeatured: false,
    views: 129,
    daysAgo: 17,
  },
  {
    key: "wrench-set",
    title: "Chrome Vanadium Wrench Set (24 pcs)",
    description:
      "Complete spanner set in a wall-mount holder, sizes 6mm to 32mm. No bent or rounded jaws.",
    images: [
      "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 4200,
    categorySlug: "tools-diy",
    condition: "like-new",
    location: "Tejgaon, Dhaka",
    sellerKey: "toolmart",
    status: "approved",
    isFeatured: false,
    views: 84,
    daysAgo: 9,
  },
  {
    key: "home-toolkit",
    title: "150-Piece Home Tool Kit with Case",
    description:
      "All-in-one household tool kit with hammer, pliers, screwdrivers and sockets in a sturdy plastic case.",
    images: [
      "https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 6800,
    categorySlug: "tools-diy",
    condition: "like-new",
    location: "Tejgaon, Dhaka",
    sellerKey: "toolmart",
    status: "approved",
    isFeatured: false,
    views: 152,
    daysAgo: 11,
  },
  {
    key: "workbench-set",
    title: "Carpenter's Workbench & Hand Tool Set",
    description:
      "Sturdy wooden workbench with hand tools including saw, chisels and clamps. Shows light workshop wear; fully functional.",
    images: [
      "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=1200&q=80",
    ],
    price: 22500,
    categorySlug: "tools-diy",
    condition: "used",
    location: "Tejgaon, Dhaka",
    sellerKey: "toolmart",
    status: "approved",
    isFeatured: false,
    views: 97,
    daysAgo: 23,
  },
];

type OrderSeed = {
  key: string;
  listingKey: string;
  buyerKey: "buyer" | "buyer2";
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  paymentStatusRecord: PaymentStatus;
  daysAgo: number;
  notes?: string;
  review?: { rating: number; comment: string };
};

const orderSeeds: OrderSeed[] = [
  {
    key: "iphone",
    listingKey: "sold_iphone",
    buyerKey: "buyer2",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 150,
    notes: "Demo order — delivered.",
    review: {
      rating: 5,
      comment:
        "Phone arrived exactly as described. Battery health was great and the seller packaged it safely.",
    },
  },
  {
    key: "bookshelf",
    listingKey: "sold_bookshelf",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 95,
    notes: "Demo order — delivered.",
    review: {
      rating: 4,
      comment:
        "Solid bookshelf with only a small scratch on the back. Easy handover in Dhanmondi.",
    },
  },
  {
    key: "jacket",
    listingKey: "sold_jacket",
    buyerKey: "buyer2",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 60,
    notes: "Demo order — delivered.",
    review: {
      rating: 5,
      comment:
        "Jacket fits perfectly and smells fresh. Great communication from the seller.",
    },
  },
  {
    key: "bicycle",
    listingKey: "sold_bicycle",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 30,
    notes: "Demo order — delivered.",
    review: {
      rating: 4,
      comment: "Rides smoothly after a quick tune-up. Good value for the price.",
    },
  },
  {
    key: "washer",
    listingKey: "sold_washer",
    buyerKey: "buyer2",
    status: "shipped",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 10,
    notes: "Demo order — shipped.",
  },
  {
    key: "ps5",
    listingKey: "sold_ps5",
    buyerKey: "buyer",
    status: "confirmed",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 3,
    notes: "Demo order — ready for handover.",
  },
  {
    key: "sony-pending",
    listingKey: "sony",
    buyerKey: "buyer",
    status: "pending",
    paymentStatus: "unpaid",
    paymentStatusRecord: "pending",
    daysAgo: 1,
    notes: "Demo order awaiting payment.",
  },
  {
    key: "armchair-cancelled",
    listingKey: "armchair",
    buyerKey: "buyer2",
    status: "cancelled",
    paymentStatus: "failed",
    paymentStatusRecord: "failed",
    daysAgo: 4,
    notes: "Demo order — payment failed.",
  },
  // Delivered + paid demo orders that make verified product reviews available
  // on active listings. "books-delivered" is intentionally left unreviewed so
  // the demo buyer account can test the review eligibility + submission flow.
  {
    key: "sony-delivered",
    listingKey: "sony",
    buyerKey: "buyer2",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 16,
    notes: "Demo order — delivered.",
    review: {
      rating: 5,
      comment:
        "Headphones arrived in the original case and sound fantastic. Noise cancelling works just like new.",
    },
  },
  {
    key: "camera-delivered",
    listingKey: "camera",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 22,
    notes: "Demo order — delivered.",
    review: {
      rating: 4,
      comment:
        "Camera was well packed and the shutter count matched the listing. Smooth handover.",
    },
  },
  {
    key: "armchair-delivered",
    listingKey: "armchair",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 18,
    notes: "Demo order — delivered.",
    review: {
      rating: 5,
      comment:
        "The mustard fabric is gorgeous and the chair is sturdy. Delivery was handled with care.",
    },
  },
  {
    key: "books-delivered",
    listingKey: "books",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 9,
    notes: "Demo order — delivered, awaiting your review.",
  },
  {
    key: "nike-delivered",
    listingKey: "nike",
    buyerKey: "buyer2",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 14,
    notes: "Demo order — delivered.",
    review: {
      rating: 4,
      comment:
        "Shoes fit true to size and looked barely worn. Quick delivery too.",
    },
  },
  {
    key: "giant-delivered",
    listingKey: "giant-bike",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 26,
    notes: "Demo order — delivered.",
    review: {
      rating: 5,
      comment:
        "Bike was tuned and ready to ride. Seller answered every question before handover.",
    },
  },
  {
    key: "casio-delivered",
    listingKey: "casio-keyboard",
    buyerKey: "buyer2",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 13,
    notes: "Demo order — delivered.",
    review: {
      rating: 4,
      comment:
        "Keys all respond well and the keyboard looks new. Great starter keyboard.",
    },
  },
  {
    key: "lego-delivered",
    listingKey: "lego-classic",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 12,
    notes: "Demo order — delivered.",
    review: {
      rating: 5,
      comment:
        "All 500 bricks were counted and clean. My nephew has not stopped building since.",
    },
  },
  {
    key: "chanel-delivered",
    listingKey: "chanel-perfume",
    buyerKey: "buyer2",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 11,
    notes: "Demo order — delivered.",
    review: {
      rating: 4,
      comment:
        "Authentic scent and sealed box. Packaging was very secure for a fragrance.",
    },
  },
  {
    key: "kids-jacket-delivered",
    listingKey: "kids-jacket",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 8,
    notes: "Demo order — delivered.",
    review: {
      rating: 4,
      comment: "Warm jacket, true to size and no stains. Good value.",
    },
  },
  {
    key: "bosch-drill-delivered",
    listingKey: "bosch-drill",
    buyerKey: "buyer2",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 10,
    notes: "Demo order — delivered.",
    review: {
      rating: 5,
      comment:
        "Drill holds its charge well and came with the full kit. Feels barely used.",
    },
  },
  {
    key: "retro-fridge-delivered",
    listingKey: "retro-fridge",
    buyerKey: "buyer",
    status: "delivered",
    paymentStatus: "paid",
    paymentStatusRecord: "paid",
    daysAgo: 19,
    notes: "Demo order — delivered.",
    review: {
      rating: 4,
      comment:
        "Fridge cools well and the mint finish looks great in our kitchen. Delivery took a bit longer than expected.",
    },
  },
];

type InquirySeed = {
  key: string;
  listingKey: string;
  buyerKey: "buyer" | "buyer2";
  question: string;
  daysAgo: number;
  reply?: string;
};

const inquirySeeds: InquirySeed[] = [
  {
    key: "sony-case",
    listingKey: "sony",
    buyerKey: "buyer",
    question: "Does it come with the original charging cable and travel case?",
    daysAgo: 6,
    reply:
      "Yes — the original case, charging cable and 3.5mm audio cable are all included and pictured.",
  },
  {
    key: "sony-battery",
    listingKey: "sony",
    buyerKey: "buyer2",
    question: "How is the battery health after six months of use?",
    daysAgo: 4,
    reply:
      "Still excellent — about 28–30 hours on a full charge with noise cancelling on.",
  },
  {
    key: "macbook-cycles",
    listingKey: "macbook",
    buyerKey: "buyer",
    question: "How many battery cycles does the MacBook have?",
    daysAgo: 5,
    reply:
      "Around 120 cycles and it still holds a full day of light work.",
  },
  {
    key: "camera-lens",
    listingKey: "camera",
    buyerKey: "buyer2",
    question: "Does the camera include the kit lens and charger?",
    daysAgo: 3,
    reply:
      "Yes, the 15-45mm kit lens, charger and original strap are included.",
  },
  {
    key: "armchair-fabric",
    listingKey: "armchair",
    buyerKey: "buyer",
    question: "Does the mustard fabric have any stains or pet hair?",
    daysAgo: 7,
    reply:
      "None — it was recently cleaned and comes from a smoke-free, pet-free home.",
  },
  {
    key: "armchair-delivery",
    listingKey: "armchair",
    buyerKey: "buyer2",
    question: "Can you deliver to Banani or is pickup only?",
    daysAgo: 1,
  },
  {
    key: "books-quality",
    listingKey: "books",
    buyerKey: "buyer",
    question: "Are all the books readable with no missing pages?",
    daysAgo: 4,
    reply:
      "Yes — all pages are intact and only the spines show light shelf wear.",
  },
  {
    key: "nike-sole",
    listingKey: "nike",
    buyerKey: "buyer2",
    question: "Is the sole still grippy enough for daily use?",
    daysAgo: 2,
    reply:
      "Definitely — the tread is in great shape with plenty of grip left.",
  },
  {
    key: "giant-frame",
    listingKey: "giant-bike",
    buyerKey: "buyer",
    question: "What rider height is the 27.5 frame best for?",
    daysAgo: 5,
    reply: "It suits riders around 5'6\"–5'11\" comfortably.",
  },
  {
    key: "casio-adapter",
    listingKey: "casio-keyboard",
    buyerKey: "buyer2",
    question: "Does the keyboard include a power adapter?",
    daysAgo: 1,
  },
  {
    key: "casio-keys",
    listingKey: "casio-keyboard",
    buyerKey: "buyer",
    question: "Do all 61 keys respond properly?",
    daysAgo: 6,
    reply:
      "Every key and button works cleanly; I tested the full keybed before listing.",
  },
  {
    key: "lego-pieces",
    listingKey: "lego-classic",
    buyerKey: "buyer",
    question: "Are all 500 bricks included and sorted by colour?",
    daysAgo: 3,
    reply:
      "All 500 pieces are counted and packed in the original storage bag.",
  },
  {
    key: "chanel-sealed",
    listingKey: "chanel-perfume",
    buyerKey: "buyer2",
    question: "Is the perfume box sealed?",
    daysAgo: 2,
    reply: "Yes, it is brand new and factory sealed in cellophane.",
  },
  {
    key: "kids-jacket-fit",
    listingKey: "kids-jacket",
    buyerKey: "buyer",
    question: "Would this fit a tall 3-year-old?",
    daysAgo: 4,
    reply:
      "It runs true to size for 2–3Y, so it fits a tall 3-year-old as well.",
  },
  {
    key: "bosch-batteries",
    listingKey: "bosch-drill",
    buyerKey: "buyer2",
    question: "Does the drill come with two batteries in the kit?",
    daysAgo: 3,
    reply:
      "It includes two 12V batteries, the charger and the carry case.",
  },
];

type ListingMapEntry = {
  id: ObjectId;
  price: number;
  sellerId: ObjectId;
};

async function seed() {
  await connectDB();
  await setupIndexes();

  const users = getCollection<IUser>("users");
  const applications = getCollection<ISellerApplication>("sellerApplications");
  const categories = getCollection<ICategory>("categories");
  const listings = getCollection<IListing>("listings");
  const orders = getCollection<IOrder>("orders");
  const payments = getCollection<IPayment>("payments");
  const reviews = getCollection<IReview>("reviews");
  const favorites = getCollection<IFavorite>("favorites");
  const testimonials = getCollection<ITestimonial>("testimonials");
  const inquiries = getCollection<IInquiry>("inquiries");

  // 1. Demo user accounts
  const demoUsers = new Map<DemoUserKey, IUser>();
  for (const profile of demoProfiles) {
    const user = await ensureDemoUser(profile);
    demoUsers.set(profile.key, user);
  }
  const admin =
    demoUsers.get("admin") ?? (await users.findOne({ role: "admin" })) ?? undefined;
  console.log(`\u2713 ${demoUsers.size} demo accounts ready`);

  const userByKey = (key: DemoUserKey): IUser => {
    const user = demoUsers.get(key);
    if (!user?._id) throw new Error(`Missing demo user: ${key}`);
    return user;
  };
  const userIdByKey = (key: DemoUserKey): ObjectId =>
    userByKey(key)._id as ObjectId;

  // 2. Seller applications (audit history + one pending and one rejected)
  const appSeeds: Array<{
    userKey: DemoUserKey;
    status: ISellerApplication["status"];
    createdAtDaysAgo: number;
    reviewedDaysAgo?: number;
    rejectionReason?: string;
  }> = [
    {
      userKey: "techhub",
      status: "approved",
      createdAtDaysAgo: 282,
      reviewedDaysAgo: 280,
    },
    {
      userKey: "nestnook",
      status: "approved",
      createdAtDaysAgo: 262,
      reviewedDaysAgo: 260,
    },
    {
      userKey: "urbanwheels",
      status: "approved",
      createdAtDaysAgo: 242,
      reviewedDaysAgo: 240,
    },
    {
      userKey: "tuneroom",
      status: "approved",
      createdAtDaysAgo: 212,
      reviewedDaysAgo: 210,
    },
    {
      userKey: "playnest",
      status: "approved",
      createdAtDaysAgo: 182,
      reviewedDaysAgo: 180,
    },
    {
      userKey: "glowcare",
      status: "approved",
      createdAtDaysAgo: 152,
      reviewedDaysAgo: 150,
    },
    {
      userKey: "tinyfeet",
      status: "approved",
      createdAtDaysAgo: 122,
      reviewedDaysAgo: 120,
    },
    {
      userKey: "toolmart",
      status: "approved",
      createdAtDaysAgo: 92,
      reviewedDaysAgo: 90,
    },
    {
      userKey: "pendingSeller",
      status: "pending",
      createdAtDaysAgo: 2,
    },
    {
      userKey: "rejectedSeller",
      status: "rejected",
      createdAtDaysAgo: 12,
      reviewedDaysAgo: 10,
      rejectionReason:
        "Business details could not be verified. Please re-apply with a valid trade document.",
    },
  ];

  for (const app of appSeeds) {
    const user = userByKey(app.userKey);
    if (!user._id || !user.businessName) continue;
    const filter = { userId: user._id, businessName: user.businessName };
    const createdAt = daysAgo(app.createdAtDaysAgo);
    const updatedAt = daysAgo(app.reviewedDaysAgo ?? app.createdAtDaysAgo);
    await applications.updateOne(
      filter,
      {
        $set: {
          userId: user._id,
          businessName: user.businessName,
          businessDescription: user.businessDescription ?? "",
          businessAddress: user.address ?? "",
          businessPhone: user.phone ?? "",
          nidOrDocument: "NID-DEMO-0000000000",
          status: app.status,
          ...(app.reviewedDaysAgo !== undefined && admin?._id
            ? { reviewedBy: admin._id, reviewedAt: updatedAt }
            : {}),
          ...(app.rejectionReason
            ? { rejectionReason: app.rejectionReason }
            : {}),
          createdAt,
          updatedAt,
        },
      },
      { upsert: true }
    );
  }
  console.log("\u2713 seller applications ready");

  // 3. Categories
  const categoriesBySlug = new Map<string, ICategory>();
  for (const seedCategory of categorySeeds) {
    await categories.updateOne(
      { slug: seedCategory.slug },
      {
        $set: {
          name: seedCategory.name,
          slug: seedCategory.slug,
          description: seedCategory.description,
          image: seedCategory.image,
          isActive: true,
          sortOrder: seedCategory.sortOrder,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: daysAgo(seedCategory.daysAgo) },
      },
      { upsert: true }
    );
    const category = await categories.findOne({ slug: seedCategory.slug });
    if (!category?._id) {
      throw new Error(`Could not seed category ${seedCategory.slug}`);
    }
    categoriesBySlug.set(seedCategory.slug, category);
  }
  console.log(`\u2713 ${categoriesBySlug.size} categories ready`);

  // 4. Listings
  const listingMap = new Map<string, ListingMapEntry>();
  for (const seedListing of listingSeeds) {
    const category = categoriesBySlug.get(seedListing.categorySlug);
    if (!category?._id) {
      throw new Error(`Missing category ${seedListing.categorySlug}`);
    }
    const sellerId = userIdByKey(seedListing.sellerKey);
    const seedDetails = buildSeedListingDetails(seedListing);
    const seedImages =
      listingImageOverrides[seedListing.key] ?? seedListing.images;
    const filter = { title: seedListing.title, isSample: true };
    const setFields: Partial<IListing> = {
      title: seedListing.title,
      description: seedListing.description,
      images: [...new Set(seedImages)],
      price: seedListing.price,
      ...(seedDetails.originalPrice !== undefined
        ? { originalPrice: seedDetails.originalPrice }
        : {}),
      isNegotiable: seedDetails.isNegotiable,
      ...(seedDetails.warranty ? { warranty: seedDetails.warranty } : {}),
      categoryId: category._id,
      condition: seedListing.condition,
      ...(seedDetails.conditionGrade
        ? { conditionGrade: seedDetails.conditionGrade }
        : {}),
      specifications: seedDetails.specifications,
      delivery: seedDetails.delivery,
      location: seedListing.location,
      sellerId,
      status: seedListing.status,
      isFeatured: seedListing.isFeatured,
      views: seedListing.views,
      isSample: true,
      ...(seedListing.rejectionReason
        ? { rejectionReason: seedListing.rejectionReason }
        : {}),
      createdAt: daysAgo(seedListing.daysAgo),
      updatedAt: now,
    };

    const unsetFields: Record<string, ""> = {};
    if (seedDetails.originalPrice === undefined) unsetFields.originalPrice = "";
    if (!seedDetails.conditionGrade) unsetFields.conditionGrade = "";
    if (!seedDetails.warranty) unsetFields.warranty = "";
    if (!seedListing.rejectionReason) unsetFields.rejectionReason = "";

    await listings.updateOne(
      filter,
      {
        $set: setFields,
        ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
      },
      { upsert: true }
    );
    const listing = await listings.findOne(filter);
    if (!listing?._id) {
      throw new Error(`Could not seed listing ${seedListing.key}`);
    }
    listingMap.set(seedListing.key, {
      id: listing._id,
      price: listing.price,
      sellerId: listing.sellerId,
    });
  }
  console.log(`\u2713 ${listingMap.size} listings ready`);

  // 5. Orders, payments, and reviews
  for (const seedOrder of orderSeeds) {
    const listing = listingMap.get(seedOrder.listingKey);
    const buyer = userByKey(seedOrder.buyerKey);
    if (!listing || !buyer._id) {
      throw new Error(`Missing order dependencies for ${seedOrder.key}`);
    }
    const buyerId = buyer._id;
    const createdAt = daysAgo(seedOrder.daysAgo);
    const updatedAt = daysAgo(Math.max(0, seedOrder.daysAgo - 1));
    const stripeSessionId = `seed_checkout_${seedOrder.key}`;

    const shippingAddress = {
      name: buyer.name,
      phone: buyer.phone ?? "+8801700000000",
      address: buyer.address ?? "House 12, Road 7, Dhanmondi",
      city: "Dhaka",
      state: "Dhaka",
      postalCode: "1209",
      country: "Bangladesh",
    };

    await orders.updateOne(
      { stripeSessionId },
      {
        $set: {
          listingId: listing.id,
          buyerId,
          sellerId: listing.sellerId,
          amount: listing.price,
          currency: "bdt",
          status: seedOrder.status,
          paymentStatus: seedOrder.paymentStatus,
          stripeSessionId,
          ...(seedOrder.notes ? { notes: seedOrder.notes } : {}),
          shippingAddress,
          createdAt,
          updatedAt,
        },
      },
      { upsert: true }
    );
    const order = await orders.findOne({ stripeSessionId });
    if (!order?._id) {
      throw new Error(`Could not seed order ${seedOrder.key}`);
    }

    const paymentCreatedAt = new Date(createdAt.getTime() + 2 * 60 * 1000);
    const paymentUpdatedAt = new Date(createdAt.getTime() + 5 * 60 * 1000);
    const paymentSet: Partial<IPayment> = {
      orderId: order._id,
      buyerId,
      sellerId: listing.sellerId,
      transactionId: `TXN-SEED-${seedOrder.key.toUpperCase()}`,
      stripeSessionId,
      amount: listing.price,
      currency: "bdt",
      method: "stripe",
      status: seedOrder.paymentStatusRecord,
      gatewayResponse: { seeded: true, status: seedOrder.paymentStatusRecord },
      createdAt: paymentCreatedAt,
      updatedAt: paymentUpdatedAt,
    };
    if (seedOrder.paymentStatusRecord === "paid") {
      paymentSet.paymentIntentId = `seed_pi_${seedOrder.key}`;
    }
    await payments.updateOne(
      { orderId: order._id },
      { $set: paymentSet },
      { upsert: true }
    );

    if (seedOrder.review) {
      const reviewCreatedAt = daysAgo(Math.max(0, seedOrder.daysAgo - 3));
      await reviews.updateOne(
        { orderId: order._id },
        {
          $set: {
            orderId: order._id,
            listingId: listing.id,
            reviewerId: buyerId,
            buyerId,
            sellerId: listing.sellerId,
            userId: buyerId,
            rating: seedOrder.review.rating,
            comment: seedOrder.review.comment,
            content: seedOrder.review.comment,
            createdAt: reviewCreatedAt,
            updatedAt: reviewCreatedAt,
          },
        },
        { upsert: true }
      );
    }
  }
  console.log(`\u2713 ${orderSeeds.length} orders, payments and reviews ready`);

  // 5b. Product inquiries (answered + a couple of open buyer questions)
  for (const seedInquiry of inquirySeeds) {
    const listing = listingMap.get(seedInquiry.listingKey);
    const buyer = userByKey(seedInquiry.buyerKey);
    if (!listing || !buyer._id) {
      throw new Error(`Missing inquiry dependencies for ${seedInquiry.key}`);
    }
    const buyerId = buyer._id;
    const createdAt = daysAgo(seedInquiry.daysAgo);
    const repliedAt = seedInquiry.reply
      ? daysAgo(Math.max(0, seedInquiry.daysAgo - 1))
      : undefined;
    const filter = {
      listingId: listing.id,
      buyerId,
      question: seedInquiry.question,
    };
    await inquiries.updateOne(
      filter,
      {
        $set: {
          listingId: listing.id,
          sellerId: listing.sellerId,
          buyerId,
          buyerName: buyer.name.trim() || "Buyer",
          question: seedInquiry.question,
          status: seedInquiry.reply ? "answered" : "open",
          ...(seedInquiry.reply
            ? { reply: seedInquiry.reply, repliedAt }
            : {}),
          createdAt,
          updatedAt: repliedAt ?? createdAt,
        },
        ...(seedInquiry.reply
          ? {}
          : { $unset: { reply: "", repliedAt: "" } }),
      },
      { upsert: true }
    );
  }
  console.log(`\u2713 ${inquirySeeds.length} product inquiries ready`);

  // 6. Favorites
  const favoriteSeeds: Array<{
    userKey: DemoUserKey;
    listingKey: string;
    daysAgo: number;
  }> = [
    { userKey: "buyer", listingKey: "sony", daysAgo: 10 },
    { userKey: "buyer", listingKey: "armchair", daysAgo: 8 },
    { userKey: "buyer", listingKey: "macbook", daysAgo: 4 },
    { userKey: "buyer2", listingKey: "books", daysAgo: 6 },
    { userKey: "buyer2", listingKey: "nike", daysAgo: 5 },
    { userKey: "buyer2", listingKey: "camera", daysAgo: 2 },
  ];
  for (const favoriteSeed of favoriteSeeds) {
    const listing = listingMap.get(favoriteSeed.listingKey);
    if (!listing) continue;
    const userId = userIdByKey(favoriteSeed.userKey);
    await favorites.updateOne(
      { userId, listingId: listing.id },
      {
        $setOnInsert: {
          userId,
          listingId: listing.id,
          createdAt: daysAgo(favoriteSeed.daysAgo),
        },
      },
      { upsert: true }
    );
  }
  console.log("\u2713 favorites ready");

  // 7. Testimonials
  const testimonialSeeds: Array<{
    userKey: DemoUserKey;
    content: string;
    rating: number;
    daysAgo: number;
  }> = [
    {
      userKey: "buyer",
      content:
        "I found a barely used bookshelf for less than half the store price. The seller was verified, the condition matched the photos, and the whole handover took one afternoon.",
      rating: 5,
      daysAgo: 20,
    },
    {
      userKey: "buyer2",
      content:
        "Selling my old washing machine was quick and stress-free. The moderation step made the buyer trust the listing right away.",
      rating: 5,
      daysAgo: 12,
    },
    {
      userKey: "pendingSeller",
      content:
        "The application review was clear and fair. I like that every seller is verified before listings go live — it makes the marketplace feel safe.",
      rating: 4,
      daysAgo: 6,
    },
  ];
  for (const testimonialSeed of testimonialSeeds) {
    const userId = userIdByKey(testimonialSeed.userKey);
    await testimonials.updateOne(
      { userId, content: testimonialSeed.content },
      {
        $set: {
          userId,
          content: testimonialSeed.content,
          rating: testimonialSeed.rating,
          isApproved: true,
          isFeatured: true,
          createdAt: daysAgo(testimonialSeed.daysAgo),
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  }
  console.log("\u2713 testimonials ready");

  // Summary
  const counts = await Promise.all([
    users.countDocuments(),
    categories.countDocuments(),
    listings.countDocuments(),
    orders.countDocuments(),
    payments.countDocuments(),
    reviews.countDocuments(),
    favorites.countDocuments(),
    applications.countDocuments(),
    testimonials.countDocuments(),
    inquiries.countDocuments(),
  ]);
  console.log(
    `\nSeed complete: users=${counts[0]}, categories=${counts[1]}, listings=${counts[2]}, orders=${counts[3]}, payments=${counts[4]}, reviews=${counts[5]}, favorites=${counts[6]}, sellerApplications=${counts[7]}, testimonials=${counts[8]}, inquiries=${counts[9]}`
  );
  console.log(`Demo password for seeded accounts: ${DEMO_PASSWORD}`);

  await disconnectDB();
}

seed().catch(async (error) => {
  console.error("Seed failed:", error);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
