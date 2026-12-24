import "dotenv/config";
import { connectDB, disconnectDB, getCollection } from "../config/Database";
import { setupIndexes } from "../config/indexes";
import { getAuthForRoute } from "../config/auth";
/**
 * Idempotent demo seed for Bechedaw.com.
 * Run with: npm run db:seed
 *
 * Demo accounts (all use password: Demo@1234):
 * - seller@bechedaw.com          approved seller (TechHub BD)
 * - seller2@bechedaw.com         approved seller (Nest & Nook)
 * - pending.seller@bechedaw.com  seller with pending application
 * - rejected.seller@bechedaw.com seller with rejected application
 * - buyer@bechedaw.com           buyer with orders, reviews and favorites
 * - buyer2@bechedaw.com          buyer with orders and favorites
 */
const DEMO_PASSWORD = "Demo@1234";
const now = new Date();
const daysAgo = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
const demoProfiles = [
    {
        key: "techhub",
        email: "seller@bechedaw.com",
        name: "Arif Hossain",
        role: "seller",
        sellerStatus: "approved",
        isSellerApproved: true,
        businessName: "TechHub BD",
        businessDescription: "Pre-owned phones, laptops and audio gear, tested and cleaned before every handover.",
        phone: "+8801711556677",
        address: "Gulshan 2, Dhaka",
        image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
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
        businessDescription: "Pre-loved furniture, books and home essentials, checked and cleaned before every sale.",
        phone: "+8801722667788",
        address: "Dhanmondi 27, Dhaka",
        image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
        daysAgo: 270,
    },
    {
        key: "pendingSeller",
        email: "pending.seller@bechedaw.com",
        name: "Kamal Uddin",
        role: "seller",
        sellerStatus: "pending",
        isSellerApproved: false,
        businessName: "Gadget Corner",
        businessDescription: "Second-hand smartphones, tablets and accessories with honest condition notes.",
        phone: "+8801614778899",
        address: "Mirpur 10, Dhaka",
        image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
        daysAgo: 3,
    },
    {
        key: "rejectedSeller",
        email: "rejected.seller@bechedaw.com",
        name: "Mim Akter",
        role: "seller",
        sellerStatus: "rejected",
        isSellerApproved: false,
        businessName: "Mim Vintage",
        businessDescription: "Curated vintage clothing, bags and accessories from local collections.",
        phone: "+8801811223344",
        address: "Khulshi, Chattogram",
        image: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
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
        image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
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
        image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&h=200&crop=faces&q=80",
        daysAgo: 180,
    },
];
async function ensureDemoUser(profile) {
    const users = getCollection("users");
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
    const setFields = {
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
        createdAt: user.createdAt ?? daysAgo(profile.daysAgo),
        updatedAt: now,
    };
    if (profile.businessName)
        setFields.businessName = profile.businessName;
    if (profile.businessDescription) {
        setFields.businessDescription = profile.businessDescription;
    }
    await users.updateOne({ _id: user._id }, { $set: setFields });
    const updated = await users.findOne({ _id: user._id });
    if (!updated)
        throw new Error(`Demo user disappeared: ${profile.email}`);
    return updated;
}
const categorySeeds = [
    {
        name: "Electronics",
        slug: "electronics",
        description: "Phones, laptops, cameras and everyday gadgets.",
        image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=80",
        sortOrder: 1,
        daysAgo: 330,
    },
    {
        name: "Furniture",
        slug: "furniture",
        description: "Chairs, tables, sofas and home decor.",
        image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=80",
        sortOrder: 2,
        daysAgo: 330,
    },
    {
        name: "Vehicles",
        slug: "vehicles",
        description: "Bicycles, motorcycles, cars and spare parts.",
        image: "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=900&q=80",
        sortOrder: 3,
        daysAgo: 330,
    },
    {
        name: "Books",
        slug: "books",
        description: "Novels, textbooks, comics and magazines.",
        image: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80",
        sortOrder: 4,
        daysAgo: 330,
    },
    {
        name: "Fashion",
        slug: "fashion",
        description: "Clothing, shoes, bags and accessories.",
        image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80",
        sortOrder: 5,
        daysAgo: 330,
    },
    {
        name: "Home Appliances",
        slug: "home-appliances",
        description: "Fridges, washing machines and kitchen gear.",
        image: "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80",
        sortOrder: 6,
        daysAgo: 330,
    },
];
const listingSeeds = [
    {
        key: "sony",
        title: "Sony WH-1000XM4 Wireless Headphones",
        description: "Noise-cancelling over-ear headphones with up to 30 hours of battery life. Comes with the original case, charging cable and a 3.5mm audio cable. Lightly used for six months and kept in excellent condition.",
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
        description: "13-inch MacBook Air with the M1 chip, 8GB RAM and 256GB SSD. Battery holds a full day of work; a few faint marks on the lid, fully functional and ready for a new home.",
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
        description: "Mid-century inspired accent chair upholstered in soft mustard fabric with solid wood legs. Sturdy frame, clean upholstery and only minor signs of use in a child-free home.",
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
        description: "Six well-kept paperbacks including Milk and Honey by Rupi Kaur. No missing pages, no highlighting and no water damage — perfect for a new reader.",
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
        description: "Authentic pastel colourway worn only a handful of times indoors. Clean soles, original laces included and no creasing on the toe box.",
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
        description: "Compact solid oak desk with two drawers and a cable cut-out. Light wear on the desktop edge, sturdy legs and smooth drawer runners.",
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
        description: "Well-maintained espresso machine with steam wand and portafilter. Descaled regularly and comes with original accessories and manual.",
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
        description: "Bluetooth smartwatch with box, charger and extra silicone strap. Screen is flawless and battery easily lasts a full day.",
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
        description: "Includes 15-45mm kit lens, battery, charger and 32GB SD card. Shutter count is low and the sensor is clean; ideal starter mirrorless kit.",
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
        description: "Phantom Black 256GB model with S Pen and clear case. Screen has no scratches and battery health is excellent.",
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
        description: "Adjustable lumbar support, armrests and smooth casters. Mesh is intact with no tears; minor scuffs on the base.",
        images: [
            "https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=1200&q=80",
        ],
        price: 11500,
        categorySlug: "furniture",
        condition: "used",
        location: "Dhanmondi, Dhaka",
        sellerKey: "nestnook",
        status: "pending",
        isFeatured: false,
        views: 26,
        daysAgo: 1,
    },
    {
        key: "keyboard",
        title: "Damaged Mechanical Keyboard",
        description: "Mechanical keyboard with a few non-working keys. Suitable for spare switches and keycaps only.",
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
        description: "Classic 35mm film camera in working condition with strap. Light meter works and lens glass is clear.",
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
        description: "Midnight 128GB iPhone 13 with 89% battery health. Face ID works, screen is clean and the phone comes with a case.",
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
        description: "Tall five-shelf wooden bookshelf with a warm walnut finish. Solid joinery and only minor surface scratches.",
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
        description: "Black genuine leather jacket with quilted shoulders and zip pockets. Soft broken-in feel with no tears or peeling.",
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
        description: "Lightweight alloy frame with a single-speed drivetrain, new tyres and fresh brake pads. Great for daily commuting around the city.",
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
        description: "8kg front-load washer with quick wash and eco modes. Recently serviced, drum is clean and all hoses are included.",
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
        description: "PS5 Slim disc edition with one DualSense controller, HDMI cable and original box. Well cared for in a smoke-free home.",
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
];
const orderSeeds = [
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
            comment: "Phone arrived exactly as described. Battery health was great and the seller packaged it safely.",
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
            comment: "Solid bookshelf with only a small scratch on the back. Easy handover in Dhanmondi.",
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
            comment: "Jacket fits perfectly and smells fresh. Great communication from the seller.",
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
];
async function seed() {
    await connectDB();
    await setupIndexes();
    const users = getCollection("users");
    const applications = getCollection("sellerApplications");
    const categories = getCollection("categories");
    const listings = getCollection("listings");
    const orders = getCollection("orders");
    const payments = getCollection("payments");
    const reviews = getCollection("reviews");
    const favorites = getCollection("favorites");
    const testimonials = getCollection("testimonials");
    // 1. Demo user accounts
    const demoUsers = new Map();
    for (const profile of demoProfiles) {
        const user = await ensureDemoUser(profile);
        demoUsers.set(profile.key, user);
    }
    const admin = await users.findOne({ role: "admin" });
    console.log(`\u2713 ${demoUsers.size} demo accounts ready`);
    const userByKey = (key) => {
        const user = demoUsers.get(key);
        if (!user?._id)
            throw new Error(`Missing demo user: ${key}`);
        return user;
    };
    const userIdByKey = (key) => userByKey(key)._id;
    // 2. Seller applications (audit history + one pending and one rejected)
    const appSeeds = [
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
            userKey: "pendingSeller",
            status: "pending",
            createdAtDaysAgo: 2,
        },
        {
            userKey: "rejectedSeller",
            status: "rejected",
            createdAtDaysAgo: 12,
            reviewedDaysAgo: 10,
            rejectionReason: "Business details could not be verified. Please re-apply with a valid trade document.",
        },
    ];
    for (const app of appSeeds) {
        const user = userByKey(app.userKey);
        if (!user._id || !user.businessName)
            continue;
        const filter = { userId: user._id, businessName: user.businessName };
        const createdAt = daysAgo(app.createdAtDaysAgo);
        const updatedAt = daysAgo(app.reviewedDaysAgo ?? app.createdAtDaysAgo);
        await applications.updateOne(filter, {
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
        }, { upsert: true });
    }
    console.log("\u2713 seller applications ready");
    // 3. Categories
    const categoriesBySlug = new Map();
    for (const seedCategory of categorySeeds) {
        await categories.updateOne({ slug: seedCategory.slug }, {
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
        }, { upsert: true });
        const category = await categories.findOne({ slug: seedCategory.slug });
        if (!category?._id) {
            throw new Error(`Could not seed category ${seedCategory.slug}`);
        }
        categoriesBySlug.set(seedCategory.slug, category);
    }
    console.log(`\u2713 ${categoriesBySlug.size} categories ready`);
    // 4. Listings
    const listingMap = new Map();
    for (const seedListing of listingSeeds) {
        const category = categoriesBySlug.get(seedListing.categorySlug);
        if (!category?._id) {
            throw new Error(`Missing category ${seedListing.categorySlug}`);
        }
        const sellerId = userIdByKey(seedListing.sellerKey);
        const filter = { title: seedListing.title, isSample: true };
        await listings.updateOne(filter, {
            $set: {
                title: seedListing.title,
                description: seedListing.description,
                images: seedListing.images,
                price: seedListing.price,
                categoryId: category._id,
                condition: seedListing.condition,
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
            },
            ...(seedListing.rejectionReason
                ? {}
                : { $unset: { rejectionReason: "" } }),
        }, { upsert: true });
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
        await orders.updateOne({ stripeSessionId }, {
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
        }, { upsert: true });
        const order = await orders.findOne({ stripeSessionId });
        if (!order?._id) {
            throw new Error(`Could not seed order ${seedOrder.key}`);
        }
        const paymentCreatedAt = new Date(createdAt.getTime() + 2 * 60 * 1000);
        const paymentUpdatedAt = new Date(createdAt.getTime() + 5 * 60 * 1000);
        const paymentSet = {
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
        await payments.updateOne({ orderId: order._id }, { $set: paymentSet }, { upsert: true });
        if (seedOrder.review) {
            const reviewCreatedAt = daysAgo(Math.max(0, seedOrder.daysAgo - 3));
            await reviews.updateOne({ orderId: order._id }, {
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
            }, { upsert: true });
        }
    }
    console.log(`\u2713 ${orderSeeds.length} orders, payments and reviews ready`);
    // 6. Favorites
    const favoriteSeeds = [
        { userKey: "buyer", listingKey: "sony", daysAgo: 10 },
        { userKey: "buyer", listingKey: "armchair", daysAgo: 8 },
        { userKey: "buyer", listingKey: "macbook", daysAgo: 4 },
        { userKey: "buyer2", listingKey: "books", daysAgo: 6 },
        { userKey: "buyer2", listingKey: "nike", daysAgo: 5 },
        { userKey: "buyer2", listingKey: "camera", daysAgo: 2 },
    ];
    for (const favoriteSeed of favoriteSeeds) {
        const listing = listingMap.get(favoriteSeed.listingKey);
        if (!listing)
            continue;
        const userId = userIdByKey(favoriteSeed.userKey);
        await favorites.updateOne({ userId, listingId: listing.id }, {
            $setOnInsert: {
                userId,
                listingId: listing.id,
                createdAt: daysAgo(favoriteSeed.daysAgo),
            },
        }, { upsert: true });
    }
    console.log("\u2713 favorites ready");
    // 7. Testimonials
    const testimonialSeeds = [
        {
            userKey: "buyer",
            content: "I found a barely used bookshelf for less than half the store price. The seller was verified, the condition matched the photos, and the whole handover took one afternoon.",
            rating: 5,
            daysAgo: 20,
        },
        {
            userKey: "buyer2",
            content: "Selling my old washing machine was quick and stress-free. The moderation step made the buyer trust the listing right away.",
            rating: 5,
            daysAgo: 12,
        },
        {
            userKey: "pendingSeller",
            content: "The application review was clear and fair. I like that every seller is verified before listings go live — it makes the marketplace feel safe.",
            rating: 4,
            daysAgo: 6,
        },
    ];
    for (const testimonialSeed of testimonialSeeds) {
        const userId = userIdByKey(testimonialSeed.userKey);
        await testimonials.updateOne({ userId, content: testimonialSeed.content }, {
            $set: {
                userId,
                content: testimonialSeed.content,
                rating: testimonialSeed.rating,
                isApproved: true,
                isFeatured: true,
                createdAt: daysAgo(testimonialSeed.daysAgo),
                updatedAt: now,
            },
        }, { upsert: true });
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
    ]);
    console.log(`\nSeed complete: users=${counts[0]}, categories=${counts[1]}, listings=${counts[2]}, orders=${counts[3]}, payments=${counts[4]}, reviews=${counts[5]}, favorites=${counts[6]}, sellerApplications=${counts[7]}, testimonials=${counts[8]}`);
    console.log(`Demo password for seeded accounts: ${DEMO_PASSWORD}`);
    await disconnectDB();
}
seed().catch(async (error) => {
    console.error("Seed failed:", error);
    await disconnectDB().catch(() => { });
    process.exit(1);
});
//# sourceMappingURL=seed.js.map