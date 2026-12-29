import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const dbPath = path.resolve(process.env.DB_PATH || './data/riddhisiddhi.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT,
      badge TEXT,
      image_url TEXT NOT NULL,
      cta_text TEXT DEFAULT 'Book Now',
      cta_link TEXT DEFAULT '/book',
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      short_desc TEXT NOT NULL,
      description TEXT,
      price_label TEXT NOT NULL,
      base_price INTEGER DEFAULT 0,
      price_unit TEXT DEFAULT 'per person',
      duration TEXT,
      location TEXT,
      image_url TEXT,
      inclusions TEXT DEFAULT '[]',
      important_info TEXT DEFAULT '[]',
      availability TEXT DEFAULT 'Open all 7 days · Instant desk confirmation',
      sub_options TEXT DEFAULT '[]',
      is_featured INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS packages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      duration TEXT NOT NULL,
      route TEXT NOT NULL,
      price_label TEXT NOT NULL,
      base_price INTEGER DEFAULT 0,
      short_desc TEXT NOT NULL,
      image_url TEXT,
      inclusions TEXT DEFAULT '[]',
      itinerary TEXT DEFAULT '[]',
      is_featured INTEGER DEFAULT 1,
      is_active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS destinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      subtitle TEXT,
      description TEXT,
      image_url TEXT,
      tag TEXT,
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS hotels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      location TEXT NOT NULL,
      capacity TEXT,
      amenities TEXT DEFAULT '[]',
      price INTEGER NOT NULL,
      mrp INTEGER,
      price_unit TEXT DEFAULT 'per night',
      image_url TEXT,
      description TEXT,
      is_active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price_per_day INTEGER NOT NULL,
      mrp INTEGER,
      deposit INTEGER DEFAULT 1000,
      specs TEXT,
      image_url TEXT,
      is_active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS gallery (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      caption TEXT,
      album TEXT NOT NULL,
      media_type TEXT DEFAULT 'image',
      media_url TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      location TEXT,
      service_name TEXT,
      rating INTEGER DEFAULT 5,
      comment TEXT NOT NULL,
      travel_date TEXT,
      is_verified INTEGER DEFAULT 1,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      service_slug TEXT NOT NULL,
      service_name TEXT NOT NULL,
      sub_option TEXT,
      travel_date TEXT NOT NULL,
      people_count INTEGER NOT NULL DEFAULT 1,
      estimated_total INTEGER DEFAULT 0,
      message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending',
      admin_notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      topic TEXT DEFAULT 'General Enquiry',
      message TEXT NOT NULL,
      status TEXT DEFAULT 'New',
      admin_notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'admin',
      active_session_id TEXT DEFAULT '',
      active_device_id TEXT DEFAULT '',
      last_login_date TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS login_attempts (
      attempt_key TEXT PRIMARY KEY,
      fail_count INTEGER DEFAULT 0,
      locked_until INTEGER DEFAULT 0,
      last_attempt INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS admin_login_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT,
      ip TEXT,
      device_id TEXT,
      user_agent TEXT,
      status TEXT,
      details TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Safe migrations for existing databases
  const adminCols = db.prepare('PRAGMA table_info(admins)').all().map((c) => c.name);
  if (!adminCols.includes('active_session_id')) {
    db.exec("ALTER TABLE admins ADD COLUMN active_session_id TEXT DEFAULT ''");
  }
  if (!adminCols.includes('active_device_id')) {
    db.exec("ALTER TABLE admins ADD COLUMN active_device_id TEXT DEFAULT ''");
  }
  if (!adminCols.includes('last_login_date')) {
    db.exec("ALTER TABLE admins ADD COLUMN last_login_date TEXT DEFAULT ''");
  }

  seedInitialData();
}

function setSettingIfMissing(key, valueObj) {
  const existing = db.prepare('SELECT key FROM settings WHERE key = ?').get(key);
  if (!existing) {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, JSON.stringify(valueObj));
  }
}

function seedInitialData() {
  // 1. Admin account
  const adminEmail = process.env.ADMIN_EMAIL || 'godrikuop@gmail.com';
  const adminPass = process.env.ADMIN_PASSWORD || 'RIDDHI@9955';
  const existingAdmin = db.prepare('SELECT id FROM admins WHERE email = ?').get(adminEmail);
  if (!existingAdmin) {
    const hash = bcrypt.hashSync(adminPass, 10);
    db.prepare('INSERT INTO admins (email, password_hash, name, role) VALUES (?, ?, ?, ?)').run(
      adminEmail,
      hash,
      'Prem Sagar Kushwaha',
      'admin'
    );
  }

  // 2. Settings
  setSettingIfMissing('branding', {
    businessName: 'Riddhi Siddhi Yatra Club',
    ownerName: 'Prem Sagar Kushwaha',
    tagline: 'Your Journey, Our Priority!',
    hindiTagline: '|| यात्रा ही जीवन है ||',
    logoUrl: 'https://res.cloudinary.com/may4tite/image/upload/v1798549983/Riddhi_Siddhi_Yatra_Club_Adventure_Emblem.png',
    heroHeadline: 'Your Journey, Our Priority!',
    heroSubheadline: 'Rishikesh Adventure, Yatra & Travel Bookings',
    heroBadge: 'Laxman Jhula, Rishikesh',
  });

  setSettingIfMissing('about', {
    title: 'About Riddhi Siddhi Yatra Club',
    subtitle: 'Local Rishikesh Expertise Led by Prem Sagar Kushwaha',
    story:
      'Based near Anand Dham Ashram in Laxman Jhula, Rishikesh, Riddhi Siddhi Yatra Club helps travellers experience Uttarakhand effortlessly — from Ganga white-water rafting and Mohanchatti bungee jumping to clean stays, reliable two-wheeler rentals, and sacred Char Dham Yatra circuits.',
    mission:
      'We believe booking a Himalayan trip should be simple, transparent, and personal. No complicated logins, no online document uploads, and no advance payment pressure — submit your request in seconds and our local Rishikesh desk confirms availability directly.',
    needsAdminUpdate: true,
    highlights: [
      'Zero online document upload required',
      'Pay smoothly only after desk confirmation',
      'Verified adventure operators & inspected bikes',
      'Dedicated Laxman Jhula local support desk',
    ],
  });

  setSettingIfMissing('contact', {
    phone: '+91 9458105749',
    whatsapp: '+91 9997393864',
    email: 'riddhisiddhiyatraclub@gmail.com',
    address: 'Anand Dham Ashram, Near Paid al Marg, Laxman Jhula, Rishikesh, Uttarakhand, India',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Anand+Dham+Ashram+Laxman+Jhula+Rishikesh+Uttarakhand',
    mapsDirUrl: 'https://www.google.com/maps/dir/?api=1&destination=Anand+Dham+Ashram+Laxman+Jhula+Rishikesh+Uttarakhand+India',
    upiId: '',
    officeHours: 'Open All 7 Days · 7:00 AM – 10:00 PM IST',
  });

  setSettingIfMissing('social', {
    instagram: 'https://www.instagram.com/riddhisiddhiyatra?utm_source=ig_web_button_share_sheet&lqvp=ZDNlZDc0MzIxNw==',
    facebook: 'https://www.facebook.com/search/top?q=Prem%20Sagar%20Kushwaha',
    facebookLabel: 'Prem Sagar Kushwaha',
    youtube: '',
    twitter: '',
  });

  setSettingIfMissing('footer', {
    description:
      'Riddhi Siddhi Yatra Club — Your local travel partner in Laxman Jhula, Rishikesh for Adventure, Stays, Bike Rentals & Char Dham Yatra.',
    copyright: '© 2026 Riddhi Siddhi Yatra Club. All rights reserved.',
  });

  // 3. Banners
  const bannerCount = db.prepare('SELECT COUNT(*) as count FROM banners').get().count;
  if (bannerCount === 0) {
    const banners = [
      {
        title: 'Explore. Travel. Experience.',
        subtitle:
          'Bungy Jump, Ganga River Rafting, Riverside Camping, Clean Rooms, Bike Rentals & Sacred Char Dham Yatra — book in 30 seconds.',
        badge: 'Laxman Jhula, Rishikesh',
        image_url: 'https://res.cloudinary.com/may4tite/image/upload/v1798549544/Rishikesh_Adventure_Yatra_Poster.png',
        cta_text: 'Book Now',
        cta_link: '/book',
        sort_order: 1,
      },
      {
        title: 'Ganga White-Water Rafting Expeditions',
        subtitle: 'Guided 9 km, 16 km & 26 km rafting stretches with certified safety gear and riverside photos.',
        badge: 'From ₹600 / person',
        image_url: 'https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=1800&q=80',
        cta_text: 'Explore Rafting',
        cta_link: '/services/river-rafting',
        sort_order: 2,
      },
      {
        title: 'Sacred Char Dham Yatra 2026',
        subtitle: '10 Days / 9 Nights complete circuit across Yamunotri, Gangotri, Kedarnath & Badrinath.',
        badge: 'From ₹18,500 / person',
        image_url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1800&q=80',
        cta_text: 'View Yatra Plan',
        cta_link: '/services/char-dham-yatra',
        sort_order: 3,
      },
    ];
    const insertBanner = db.prepare(
      'INSERT INTO banners (title, subtitle, badge, image_url, cta_text, cta_link, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const b of banners) {
      insertBanner.run(b.title, b.subtitle, b.badge, b.image_url, b.cta_text, b.cta_link, b.sort_order);
    }
  }

  // 4. Services (All 16 verified services from original site)
  const serviceCount = db.prepare('SELECT COUNT(*) as count FROM services').get().count;
  if (serviceCount === 0) {
    const services = [
      {
        slug: 'bungee-jumping',
        name: 'Bungy Jump',
        category: 'Bungy & Jumps',
        short_desc: '83m fixed-platform Bungy Jump at Mohanchatti with video, cab & 18% GST included.',
        description:
          'Experience India’s iconic 83-meter fixed-platform Bungy Jump at Jumpin Heights, Mohanchatti. Includes free pickup & drop cab from Tapovan office, jump video, and 18% GST.',
        price_label: '₹4,500 / person',
        base_price: 4500,
        price_unit: 'per person',
        duration: '9:00 AM · 11:00 AM · 1:00 PM · 3:00 PM',
        location: 'Mohanchatti (Pickup from Tapovan Office)',
        image_url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          '83m fixed-platform canyon jump',
          'Free pickup & drop cab from Tapovan Office',
          'HD jump video & Dare to Jump certificate',
          '18% GST included (Non-refundable)',
        ]),
        important_info: JSON.stringify([
          'Carry original government photo ID',
          'Open all 7 days · Report 30 mins before slot',
          'Disclose any medical conditions prior to jump',
        ]),
        sub_options: JSON.stringify([{ name: 'Bungy Jump (83m)', price: 4500, note: 'Video, Cab & 18% GST included' }]),
        is_featured: 1,
        sort_order: 1,
      },
      {
        slug: 'valley-rope-jump',
        name: 'Valley Rope Jump',
        category: 'Bungy & Jumps',
        short_desc: 'Thrilling Giant Swing / Valley Rope Jump with video, cab and 18% GST included.',
        description:
          'Soar across the forested Himalayan valley on a high-adrenaline Giant Swing / Valley Rope Jump. Includes Tapovan cab transfer, video, and 18% GST.',
        price_label: '₹4,500 / person',
        base_price: 4500,
        price_unit: 'per person',
        duration: '9:00 AM · 11:00 AM · 1:00 PM · 3:00 PM',
        location: 'Mohanchatti, Rishikesh',
        image_url: 'https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          'Valley Rope Jump (Giant Swing)',
          'Tapovan pickup & drop cab included',
          'Video & 18% GST included',
        ]),
        important_info: JSON.stringify(['Wear comfortable athletic clothes & closed shoes', 'Non-refundable operator slot']),
        sub_options: JSON.stringify([{ name: 'Valley Rope Jump (Solo)', price: 4500, note: 'Video, Cab & GST included' }]),
        is_featured: 0,
        sort_order: 2,
      },
      {
        slug: 'flying-fox',
        name: 'Flying Fox',
        category: 'Bungy & Jumps',
        short_desc: 'Fly across the valley — Tandem, Triple or Solo ride with video & cab.',
        description:
          'Zip 1 km across the river valley at up to 160 kmph. Available in Tandem/Triple (₹2,500/person) or Solo (₹4,000/person) with Tapovan cab and video.',
        price_label: 'From ₹2,500 / person',
        base_price: 2500,
        price_unit: 'per person',
        duration: '9:00 AM · 11:00 AM · 1:00 PM · 3:00 PM',
        location: 'Mohanchatti, Rishikesh',
        image_url: 'https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['1 km valley zip flight', 'Free Tapovan cab transfer', 'Video & 18% GST included']),
        important_info: JSON.stringify(['Available in Tandem, Triple, or Solo', 'Weight & safety checks apply']),
        sub_options: JSON.stringify([
          { name: 'Flying Fox (Tandem or Triple)', price: 2500, note: 'Per person · Video, Cab & GST' },
          { name: 'Flying Fox (Solo)', price: 4000, note: 'Per person · Video, Cab & GST' },
        ]),
        is_featured: 0,
        sort_order: 3,
      },
      {
        slug: 'adventure-combos',
        name: 'Adventure Combos',
        category: 'Bungy & Jumps',
        short_desc: 'Save more with Jumpin Heights multi-activity & couple adventure combos.',
        description:
          'Combine Bungy Jump, Valley Rope Jump, and Flying Fox in one seamless session with Tapovan cab transfers, video, and 18% GST included.',
        price_label: 'From ₹7,000 combo',
        base_price: 7000,
        price_unit: 'per person / combo',
        duration: 'Half Day (Morning / Afternoon Slots)',
        location: 'Mohanchatti, Rishikesh',
        image_url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['Multi-activity canyon passes', 'Tapovan pickup & drop cab', 'Video & 18% GST included']),
        important_info: JSON.stringify(['All activities completed in same session', 'Non-refundable once booked']),
        sub_options: JSON.stringify([
          { name: 'Bungy Jump + Valley Rope Jump', price: 7000, note: 'Per person' },
          { name: 'Bungy Jump + Flying Fox (Tandem)', price: 7000, note: 'Per person' },
          { name: 'Valley Rope Jump + Flying Fox (Tandem)', price: 7000, note: 'Per person' },
          { name: 'Valley Rope Jump (Couple)', price: 7000, note: 'Couple combo' },
          { name: 'Triple Combo (Bungy + Valley + Flying Fox)', price: 9000, note: 'Per person' },
        ]),
        is_featured: 1,
        sort_order: 4,
      },
      {
        slug: 'river-rafting',
        name: 'River Rafting',
        category: 'Rafting',
        short_desc: 'Guided Ganga rafting (9 km, 16 km & 26 km) with certified guides & safety gear.',
        description:
          'Paddle through Grade I–III+ rapids on the sacred Ganga with certified river guides, life jackets, helmets, and dry bags. Choose Brahmpuri (9 km), Shivpuri (16 km), or Marine Drive (26 km).',
        price_label: 'From ₹600 / person',
        base_price: 600,
        price_unit: 'per person',
        duration: '1.5 to 4 Hours',
        location: 'Brahmpuri / Shivpuri / Marine Drive to NIM Beach',
        image_url: 'https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          'Certified river guide & safety kayaker support',
          'Life jacket, helmet, paddle & dry bag',
          'Cliff jumping & body surfing (river conditions permitting)',
        ]),
        important_info: JSON.stringify([
          'Wear quick-dry clothing & secure footwear',
          'Subject to Ganga water levels & weather directives',
        ]),
        sub_options: JSON.stringify([
          { name: 'Brahmpuri Stretch (9 km · 1.5 hrs)', price: 600, note: 'Beginner friendly' },
          { name: 'Shivpuri Stretch (16 km · 2.5–3 hrs)', price: 850, note: 'Most popular rapids' },
          { name: 'Marine Drive Stretch (26 km · 3.5–4 hrs)', price: 1350, note: 'Full thrill expedition' },
        ]),
        is_featured: 1,
        sort_order: 5,
      },
      {
        slug: 'camping',
        name: 'Camping',
        category: 'Rooms & Camping',
        short_desc: 'Riverside Swiss tents & luxury AC glamping with meals, bonfire and music.',
        description:
          'Unwind beneath the stars beside the Ganga at Shivpuri & Neelkanth Road. Enjoy attached washrooms, buffet meals, evening bonfire snacks, and morning tea.',
        price_label: 'From ₹1,599 / person',
        base_price: 1599,
        price_unit: 'per person',
        duration: '1 Night / 2 Days',
        location: 'Shivpuri & Neelkanth Road, Rishikesh',
        image_url: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          'Swiss Cottage Tent or Luxury AC Glamping',
          'Welcome drink, evening snacks, dinner & breakfast',
          'Seasonal evening bonfire & outdoor games',
        ]),
        important_info: JSON.stringify(['Carry original photo ID at check-in', 'Check-in 12:00 PM · Check-out 10:00 AM']),
        sub_options: JSON.stringify([
          { name: 'Riverside Swiss Cottage Tent (Shivpuri)', price: 1599, note: 'Meals & bonfire included' },
          { name: 'Luxury AC Glamping Cottage (Shivpuri / Neelkanth)', price: 2499, note: 'All 3 buffet meals + snacks' },
        ]),
        is_featured: 1,
        sort_order: 6,
      },
      {
        slug: 'room-booking',
        name: 'Hotel & Room Booking',
        category: 'Rooms & Camping',
        short_desc: 'Clean AC & Non-AC rooms near Laxman Jhula, Tapovan and Ganga ghats.',
        description:
          'Verified budget, deluxe Ganga-view, and family 4-bed suites within walking distance of Laxman Jhula, ghats, and cafes.',
        price_label: 'From ₹999 / night',
        base_price: 999,
        price_unit: 'per night',
        duration: 'Flexible Nights',
        location: 'Laxman Jhula & Tapovan, Rishikesh',
        image_url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          'Clean sanitized rooms with fresh linens',
          'Walkable to Laxman Jhula & Anand Dham Ashram',
          'Transparent check-in & seasonal tariffs',
        ]),
        important_info: JSON.stringify(['Original Govt Photo ID required at check-in']),
        sub_options: JSON.stringify([
          { name: 'Clean Budget Traveller Room (Non-AC · Up to 2)', price: 999, note: 'Near Anand Dham Ashram' },
          { name: 'Deluxe Ganga View Room (AC · Up to 3)', price: 1899, note: 'Laxman Jhula Partner Stays' },
          { name: 'Family 4-Bed Suite (AC · Up to 5)', price: 3200, note: 'Tapovan & Laxman Jhula Residency' },
        ]),
        is_featured: 1,
        sort_order: 7,
      },
      {
        slug: 'bike-rental',
        name: 'Bike Rental',
        category: 'Bikes & Scooty',
        short_desc: 'Inspected Royal Enfield Classic 350 & Himalayan bikes with helmets near Laxman Jhula.',
        description:
          'Explore Neelkanth, Tehri Lake, and Devprayag on mechanically inspected motorcycles. Helmets included; pickup near Laxman Jhula.',
        price_label: 'From ₹1,100 / day',
        base_price: 1100,
        price_unit: 'per day',
        duration: 'Daily Rental (24 hrs / day)',
        location: 'Laxman Jhula, Rishikesh',
        image_url: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['Pre-ride mechanical inspection', 'ISI helmet included', 'Local roadside support']),
        important_info: JSON.stringify([
          'Original MCWG Driving Licence required at pickup',
          'Refundable security deposit (₹2,000–₹3,000)',
        ]),
        sub_options: JSON.stringify([
          { name: 'Royal Enfield Classic 350', price: 1100, note: 'Deposit ₹2,000 · Helmet included' },
          { name: 'Royal Enfield Himalayan', price: 1400, note: 'Deposit ₹3,000 · Helmet included' },
        ]),
        is_featured: 0,
        is_active: 0,
        sort_order: 8,
      },
      {
        slug: 'scooty-rental',
        name: 'Scooty Rental',
        category: 'Scooty Rental',
        short_desc: 'Scooty Rental',
        description: 'Contact owner on WhatsApp for booking details.',
        price_label: '₹600 / day',
        base_price: 600,
        price_unit: 'per day',
        duration: 'Per Day',
        location: 'Laxman Jhula, Rishikesh',
        image_url: '/images/scooty.jpg',
        inclusions: JSON.stringify([]),
        important_info: JSON.stringify([]),
        sub_options: JSON.stringify([{ name: 'Scooty', price: 600, note: 'Per day' }]),
        is_featured: 1,
        sort_order: 9,
      },
      {
        slug: 'char-dham-yatra',
        name: 'Char Dham Yatra',
        category: 'Yatra & Tours',
        short_desc: 'Complete 10-day Yamunotri, Gangotri, Kedarnath & Badrinath pilgrimage.',
        description:
          'Sacred 10 Days / 9 Nights Char Dham Yatra ex-Rishikesh / Haridwar with hill-experienced drivers, verified mountain hotels, permits, and daily route coordination.',
        price_label: 'From ₹18,500 / person',
        base_price: 18500,
        price_unit: 'per person',
        duration: '10 Days / 9 Nights',
        location: 'Yamunotri · Gangotri · Kedarnath · Badrinath',
        image_url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          'Private hill-experienced vehicle & driver',
          'Verified stays in Barkot, Uttarkashi, Guptkashi & Badrinath',
          'Toll taxes, state permits & Yatra registration guidance',
        ]),
        important_info: JSON.stringify(['Custom group & family quotes confirmed by desk', 'Weather/highway advisories apply']),
        sub_options: JSON.stringify([
          { name: 'Standard Char Dham Circuit (10D/9N)', price: 18500, note: 'Per person (group sharing)' },
          { name: 'Private Family Char Dham (Custom Quote)', price: 0, note: 'Desk confirms exact vehicle & stay quote' },
        ]),
        is_featured: 1,
        sort_order: 10,
      },
      {
        slug: 'local-guide',
        name: 'Local Guide',
        category: 'Yatra & Tours',
        short_desc: 'Private Rishikesh heritage walks, Beatles Ashram, waterfalls & temple tours.',
        description:
          'Discover hidden waterfalls, Vashishta Gufa, Beatles Ashram, and ancient temples with a friendly local Rishikesh guide.',
        price_label: 'From ₹1,200 / day',
        base_price: 1200,
        price_unit: 'per day',
        duration: 'Full Day / Half Day',
        location: 'Rishikesh & Surrounding Hills',
        image_url: 'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['Experienced bilingual local guide', 'Custom temple, ashram & waterfall itinerary']),
        important_info: JSON.stringify(['Entry tickets to Beatles Ashram/monuments excluded']),
        sub_options: JSON.stringify([{ name: 'Full-Day Local Rishikesh Guide', price: 1200, note: 'Per day' }]),
        is_featured: 0,
        sort_order: 11,
      },
      {
        slug: 'ganga-aarti',
        name: 'Ganga Aarti',
        category: 'Yatra & Tours',
        short_desc: 'Guided evening Ganga Aarti experience at Triveni Ghat & Parmarth Niketan.',
        description:
          'Experience the serene evening Ganga Aarti at Triveni Ghat or Parmarth Niketan with prime ghat guidance and ritual coordination.',
        price_label: 'From ₹500 / person',
        base_price: 500,
        price_unit: 'per person',
        duration: 'Evening (2 Hours)',
        location: 'Triveni Ghat & Parmarth Niketan',
        image_url: 'https://images.unsplash.com/photo-1561361058-c24cecae35ca?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['Guided ghat seating & ritual assistance', 'Evening walk across Laxman Jhula / Ram Jhula']),
        important_info: JSON.stringify(['Direct confirmation by our Rishikesh desk']),
        sub_options: JSON.stringify([{ name: 'Guided Evening Ganga Aarti', price: 500, note: 'Per person' }]),
        is_featured: 0,
        sort_order: 12,
      },
      {
        slug: 'travel-packages',
        name: 'Travel Packages',
        category: 'Yatra & Tours',
        short_desc: 'Custom Uttarakhand holiday packages for families, couples & groups.',
        description:
          'Curated 2 to 10 day packages combining stays, rafting, bungee jumping, Kunjapuri sunrise, Tehri Lake, and Char Dham.',
        price_label: 'From ₹2,499 / person',
        base_price: 2499,
        price_unit: 'per person',
        duration: '2 to 10 Days',
        location: 'Rishikesh · Tehri · Uttarakhand',
        image_url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['Custom stay + transport + activity bundles', 'Dedicated Rishikesh desk support']),
        important_info: JSON.stringify(['Exact itinerary & quote shared on confirmation']),
        sub_options: JSON.stringify([]),
        is_featured: 0,
        sort_order: 13,
      },
      {
        slug: 'train-booking',
        name: 'Train Booking',
        category: 'Tickets',
        short_desc: 'Personal rail desk for Yog Nagari Rishikesh (YNRK), Haridwar (HW) & pan-India trains.',
        description:
          'Hassle-free train ticket booking assistance for Yog Nagari Rishikesh (YNRK), Haridwar Junction (HW), and all-India rail routes.',
        price_label: 'Desk Quote on Request',
        base_price: 0,
        price_unit: 'quote on confirmation',
        duration: 'All Routes',
        location: 'YNRK · Haridwar · Pan-India',
        image_url: 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['Route & availability check', 'Instant WhatsApp confirmation']),
        important_info: JSON.stringify(['Ticket fare depends on class & IRCTC availability']),
        sub_options: JSON.stringify([]),
        is_featured: 0,
        sort_order: 14,
      },
      {
        slug: 'flight-booking',
        name: 'Flight Booking',
        category: 'Tickets',
        short_desc: 'Domestic flight tickets & punctual Dehradun Jolly Grant Airport (DED) transfers.',
        description:
          'Flight ticket booking assistance for Dehradun (DED), Delhi (DEL), and pan-India routes along with reliable airport taxi pickups.',
        price_label: 'Desk Quote on Request',
        base_price: 0,
        price_unit: 'quote on confirmation',
        duration: 'All Routes',
        location: 'Dehradun (DED) · Delhi · Pan-India',
        image_url: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['Flight fare comparison', 'Optional Dehradun airport cab transfer']),
        important_info: JSON.stringify(['Live airline fares confirmed before ticketing']),
        sub_options: JSON.stringify([]),
        is_featured: 0,
        sort_order: 15,
      },
      {
        slug: 'bus-booking',
        name: 'Bus Booking',
        category: 'Tickets',
        short_desc: 'AC Volvo, semi-sleeper & sleeper buses for Delhi NCR, Rishikesh & hills.',
        description:
          'Comfortable AC Volvo and sleeper bus tickets connecting Delhi, Kashmiri Gate, Haridwar, Rishikesh, and hill destinations.',
        price_label: 'Desk Quote on Request',
        base_price: 0,
        price_unit: 'quote on confirmation',
        duration: 'Overnight & Day Coaches',
        location: 'Delhi NCR · Haridwar · Rishikesh',
        image_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify(['Verified AC Volvo & sleeper operators', 'Boarding point guidance']),
        important_info: JSON.stringify(['Seat selection confirmed via desk']),
        sub_options: JSON.stringify([]),
        is_featured: 0,
        sort_order: 16,
      },
    ];

    const insertSvc = db.prepare(`
      INSERT INTO services (
        slug, name, category, short_desc, description, price_label, base_price,
        price_unit, duration, location, image_url, inclusions, important_info,
        sub_options, is_featured, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of services) {
      insertSvc.run(
        s.slug, s.name, s.category, s.short_desc, s.description, s.price_label, s.base_price,
        s.price_unit, s.duration, s.location, s.image_url, s.inclusions, s.important_info,
        s.sub_options, s.is_featured, s.is_active ?? 1, s.sort_order
      );
    }
  }

  // 5. Packages (All 5 verified packages from original site)
  const pkgCount = db.prepare('SELECT COUNT(*) as count FROM packages').get().count;
  if (pkgCount === 0) {
    const packages = [
      {
        slug: 'sacred-char-dham-yatra-circuit',
        title: 'Sacred Char Dham Yatra Circuit',
        duration: '10 Days / 9 Nights',
        route: 'Yamunotri · Gangotri · Kedarnath · Badrinath',
        price_label: 'From ₹18,500 / person (Quote on Confirmation)',
        base_price: 18500,
        short_desc: 'Complete 10-day Himalayan pilgrimage with private hill vehicle, verified stays & daily coordination.',
        image_url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          'Dedicated private hill-experienced vehicle & driver (Ex-Rishikesh / Haridwar)',
          'Verified hotels / guesthouses across Barkot, Uttarkashi, Guptkashi & Badrinath',
          'Toll taxes, state permits, parking & driver allowance',
          'Yatra registration guidance and daily route coordination',
        ]),
        itinerary: JSON.stringify([
          'Day 1: Rishikesh / Haridwar to Barkot scenic drive.',
          'Day 2: Barkot to Janki Chatti, Yamunotri Dham trek & darshan, return to Barkot.',
          'Day 3: Drive from Barkot to Uttarkashi; visit Kashi Vishwanath Temple.',
          'Day 4: Day excursion to Gangotri Dham along the Bhagirathi valley.',
          'Day 5: Uttarkashi to Guptkashi / Sitapur via Mandakini valley.',
          'Day 6: Sonprayag to Kedarnath Dham trek & evening Aarti.',
          'Day 7: Morning Kedarnath darshan, descend to Sonprayag, overnight at Guptkashi.',
          'Day 8: Guptkashi to Badrinath Dham via Joshimath.',
          'Day 9: Badrinath darshan, Mana Village visit, drive to Rudraprayag / Srinagar.',
          'Day 10: Return to Rishikesh / Haridwar via Devprayag confluence.',
        ]),
        sort_order: 1,
      },
      {
        slug: 'rishikesh-adventure-bungee-weekend',
        title: 'Rishikesh Adventure & Bungee Weekend',
        duration: '3 Days / 2 Nights',
        route: 'Mohanchatti · Shivpuri · Tapovan',
        price_label: 'Quote on Confirmation',
        base_price: 0,
        short_desc: 'The ultimate adrenaline weekend combining 83m Bungy Jump, 16 km River Rafting & boutique stay.',
        image_url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          '2 nights stay in boutique hotel or riverside camp',
          'Bungee jump slot coordination & transfer to jump zone',
          '16 km Shivpuri white-water rafting with certified guide',
          'Local sightseeing guidance for waterfalls & evening Aarti',
        ]),
        itinerary: JSON.stringify([
          'Day 1: Arrival in Rishikesh, hotel check-in, Laxman Jhula heritage walk & Triveni Ghat Ganga Aarti.',
          'Day 2: Morning transfer for Bungee Jumping at Mohanchatti, afternoon cafe leisure or Neer Garh Waterfall.',
          'Day 3: Morning Ganga River Rafting expedition, checkout and onward transfer.',
        ]),
        sort_order: 2,
      },
      {
        slug: 'rishikesh-rafting-riverside-camp-escape',
        title: 'Rishikesh Rafting & Riverside Camp Escape',
        duration: '2 Days / 1 Night',
        route: 'Shivpuri & Laxman Jhula, Rishikesh',
        price_label: 'Quote on Confirmation',
        base_price: 0,
        short_desc: 'Overnight Swiss riverside camp with meals, bonfire & 16 km Shivpuri white-water rafting.',
        image_url: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          '1 night stay in Swiss camp or cottage (attached washroom)',
          '16 km Shivpuri to NIM Beach guided river rafting',
          'Dinner, evening snacks, and morning breakfast at camp',
          'Evening bonfire (seasonal) and local Aarti guidance',
        ]),
        itinerary: JSON.stringify([
          'Day 1: Arrive in Rishikesh, camp check-in, leisure riverside walk, optional evening Ganga Aarti, bonfire & dinner.',
          'Day 2: Morning tea & breakfast, check-out, 16 km Shivpuri river rafting expedition, depart with memories.',
        ]),
        sort_order: 3,
      },
      {
        slug: 'rishikesh-tehri-himalayan-ride',
        title: 'Rishikesh & Tehri Himalayan Ride',
        duration: '2 Days / 1 Night',
        route: 'Rishikesh · Neelkanth · Chamba · Tehri Lake',
        price_label: 'Quote on Confirmation',
        base_price: 0,
        short_desc: 'Scenic 2-day Himalayan motorcycle ride via Chamba & Tehri Lake with emergency desk support.',
        image_url: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          '2-day inspected motorcycle rental with helmets',
          'Route briefing, scenic stop map & emergency local desk support',
          'Optional 1-night stay coordination near Tehri or Kanatal',
        ]),
        itinerary: JSON.stringify([
          'Day 1: Morning bike handover near Laxman Jhula, ride via Narendra Nagar to Chamba & Tehri Lake overlook.',
          'Day 2: Scenic ridge return via Kanatal or Devprayag valley, bike return at Laxman Jhula.',
        ]),
        sort_order: 4,
      },
      {
        slug: 'spiritual-rishikesh-ganga-aarti-retreat',
        title: 'Spiritual Rishikesh & Ganga Aarti Retreat',
        duration: '3 Days / 2 Nights',
        route: 'Laxman Jhula · Vashishta Gufa · Kunjapuri',
        price_label: 'Quote on Confirmation',
        base_price: 0,
        short_desc: 'Peaceful spiritual retreat covering Kunjapuri sunrise, Vashishta Gufa, Beatles Ashram & Ganga Aarti.',
        image_url: 'https://images.unsplash.com/photo-1561361058-c24cecae35ca?auto=format&fit=crop&w=1200&q=80',
        inclusions: JSON.stringify([
          '2 nights comfortable room near Laxman Jhula',
          'Sunrise excursion to Kunjapuri Devi Temple',
          'Private local guide for Beatles Ashram, Vashishta Gufa & ghats',
          'Guided evening visits to Triveni Ghat & Parmarth Niketan Aarti',
        ]),
        itinerary: JSON.stringify([
          'Day 1: Arrival, check-in near Laxman Jhula, evening Parmarth Niketan Ganga Aarti.',
          'Day 2: Early Kunjapuri sunrise drive, afternoon Vashishta Gufa & riverside walk, Triveni Ghat Aarti.',
          'Day 3: Beatles Ashram heritage tour, souvenir browsing, departure assistance.',
        ]),
        sort_order: 5,
      },
    ];
    const insertPkg = db.prepare(`
      INSERT INTO packages (slug, title, duration, route, price_label, base_price, short_desc, image_url, inclusions, itinerary, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of packages) {
      insertPkg.run(p.slug, p.title, p.duration, p.route, p.price_label, p.base_price, p.short_desc, p.image_url, p.inclusions, p.itinerary, p.sort_order);
    }
  }

  // 6. Destinations
  const destCount = db.prepare('SELECT COUNT(*) as count FROM destinations').get().count;
  if (destCount === 0) {
    const dests = [
      { name: 'Laxman Jhula & Tapovan', subtitle: 'Cafes, Ashrams & Riverfront', description: 'Heart of Rishikesh with ghats, temples, bike rentals and clean stays.', image_url: 'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=900&q=80', tag: 'Rishikesh Hub', sort_order: 1 },
      { name: 'Shivpuri Rapids', subtitle: 'White-Water Rafting & Camps', description: 'Famous 16 km Ganga rapids and serene riverside Swiss cottage camps.', image_url: 'https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=900&q=80', tag: 'Adventure', sort_order: 2 },
      { name: 'Mohanchatti Valley', subtitle: '83m Bungy & Giant Swing', description: 'Home to India’s iconic fixed-platform bungee jumping & flying fox.', image_url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=900&q=80', tag: 'Extreme Thrill', sort_order: 3 },
      { name: 'Kedarnath & Char Dham', subtitle: 'Sacred Himalayan Circuit', description: '10-day pilgrimage across Yamunotri, Gangotri, Kedarnath & Badrinath.', image_url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=900&q=80', tag: 'Pilgrimage', sort_order: 4 },
      { name: 'Tehri Lake & Kanatal', subtitle: 'Scenic Himalayan Rides', description: 'Winding mountain roads, pine forests and emerald lake viewpoints.', image_url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80', tag: 'Road Trip', sort_order: 5 },
      { name: 'Triveni Ghat & Kunjapuri', subtitle: 'Ganga Aarti & Sunrise', description: 'Spiritual evening lamps on the Ganga and panoramic Himalayan sunrises.', image_url: 'https://images.unsplash.com/photo-1561361058-c24cecae35ca?auto=format&fit=crop&w=900&q=80', tag: 'Spiritual', sort_order: 6 },
    ];
    const ins = db.prepare('INSERT INTO destinations (name, subtitle, description, image_url, tag, sort_order) VALUES (?, ?, ?, ?, ?, ?)');
    for (const d of dests) ins.run(d.name, d.subtitle, d.description, d.image_url, d.tag, d.sort_order);
  }

  // 7. Hotels & Camps
  const hotelCount = db.prepare('SELECT COUNT(*) as count FROM hotels').get().count;
  if (hotelCount === 0) {
    const hotels = [
      {
        name: 'Clean Budget Traveller Room',
        type: 'Hotel Room',
        location: 'Near Anand Dham Ashram, Laxman Jhula',
        capacity: 'Up to 2 guests · Non-AC',
        amenities: JSON.stringify(['Attached Washroom', '24x7 Water', 'Wi-Fi', 'Walkable to Ghats']),
        price: 999,
        mrp: 1200,
        price_unit: 'per night',
        image_url: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=900&q=80',
        description: 'Clean, peaceful room steps away from Anand Dham Ashram and Laxman Jhula.',
        sort_order: 1,
      },
      {
        name: 'Deluxe Ganga View Room',
        type: 'Hotel Room',
        location: 'Laxman Jhula Partner Stays',
        capacity: 'Up to 3 guests · AC',
        amenities: JSON.stringify(['Air Conditioning', 'Ganga View Balcony', 'Wi-Fi', 'Room Service']),
        price: 1899,
        mrp: 2200,
        price_unit: 'per night',
        image_url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
        description: 'Bright AC room with serene river views and modern comforts.',
        sort_order: 2,
      },
      {
        name: 'Family 4-Bed Suite',
        type: 'Hotel Suite',
        location: 'Tapovan & Laxman Jhula Residency',
        capacity: 'Up to 5 guests · AC',
        amenities: JSON.stringify(['4-Bed Family Layout', 'AC', 'Hot Water', 'Parking Nearby']),
        price: 3200,
        mrp: 3600,
        price_unit: 'per night',
        image_url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80',
        description: 'Spacious AC family suite ideal for groups and Yatra families.',
        sort_order: 3,
      },
      {
        name: 'Riverside Swiss Cottage Tent',
        type: 'Riverside Camp',
        location: 'Shivpuri, Rishikesh',
        capacity: 'Per person · Meals Included',
        amenities: JSON.stringify(['Attached Washroom', 'Buffet Dinner & Breakfast', 'Evening Bonfire', 'River Access']),
        price: 1599,
        mrp: 1800,
        price_unit: 'per person',
        image_url: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=900&q=80',
        description: 'Welcome drink, evening snacks, veg/non-veg buffet dinner & morning breakfast included.',
        sort_order: 4,
      },
      {
        name: 'Luxury AC Glamping Cottage',
        type: 'Luxury Camp',
        location: 'Shivpuri / Neelkanth Road, Rishikesh',
        capacity: 'Per person · All 3 Meals',
        amenities: JSON.stringify(['AC Glamping Cottage', 'All 3 Buffet Meals', 'Bonfire Snacks', 'Morning Tea']),
        price: 2499,
        mrp: 2900,
        price_unit: 'per person',
        image_url: 'https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=900&q=80',
        description: 'Premium AC glamping retreat with all 3 buffet meals and evening bonfire snacks.',
        sort_order: 5,
      },
    ];
    const ins = db.prepare(
      'INSERT INTO hotels (name, type, location, capacity, amenities, price, mrp, price_unit, image_url, description, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const h of hotels) {
      ins.run(h.name, h.type, h.location, h.capacity, h.amenities, h.price, h.mrp, h.price_unit, h.image_url, h.description, h.sort_order);
    }
  }

  // 8. Vehicles (Only 1 Scooty @ ₹600/day)
  const vehicleCount = db.prepare('SELECT COUNT(*) as count FROM vehicles').get().count;
  if (vehicleCount === 0) {
    db.prepare(
      'INSERT INTO vehicles (name, category, price_per_day, mrp, deposit, specs, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      'Scooty',
      'Scooty',
      600,
      null,
      0,
      '',
      '/images/scooty.jpg',
      1
    );
  }

  // 9. Gallery (24x7 Live Videos)
  const galleryCount = db.prepare('SELECT COUNT(*) as count FROM gallery').get().count;
  if (galleryCount === 0) {
    const items = [
      'https://res.cloudinary.com/may4tite/video/upload/v1798550182/WhatsApp_Video_2026-12-29_at_6.28.53_PM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798550178/WhatsApp_Video_2026-12-29_at_6.28.47_PM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798550175/WhatsApp_Video_2026-12-29_at_6.30.18_PM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798550172/WhatsApp_Video_2026-12-29_at_6.30.17_PM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798550168/WhatsApp_Video_2026-12-29_at_6.30.37_PM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798550168/WhatsApp_Video_2026-12-29_at_6.30.26_PM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798550166/WhatsApp_Video_2026-12-29_at_6.30.58_PM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798550165/WhatsApp_Video_2026-12-29_at_6.32.16_PM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798522092/WhatsApp_Video_2026-12-10_at_9.32.14_AM.mp4',
      'https://res.cloudinary.com/may4tite/video/upload/v1798522298/WhatsApp_Video_2026-12-10_at_9.32.27_AM.mp4',
    ];
    const ins = db.prepare('INSERT INTO gallery (title, caption, album, media_type, media_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)');
    items.forEach((url, idx) => ins.run(`Video ${idx + 1}`, '', 'Rishikesh Travel', 'video', url, idx + 1));
  }
}
