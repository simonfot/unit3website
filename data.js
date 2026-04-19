/* UNIT3 - INFINITE WALL DATABASE (COMPLETE) */

// Configuration - Update this URL when CueUp is deployed
const CUEUP_BASE_URL = window.location.hostname === 'localhost'
    ? 'http://localhost:3000'
    : 'https://cueup.unit3.co'; // Update with your actual CueUp production URL

const mockDatabase = [
    /* --- CREATES --- */
    // Workshops
    {
        id: 'cr-ws-1', pillar: 'creates', type: 'workshop',
        title: 'Lino Cut Workshop',
        content: 'Learn the basics of relief printing. Carve your own design and print onto paper or fabric.',
        date: '2026-04-05T14:00:00',
        tags: ['Workshops', 'Printmaking']
    },
    {
        id: 'cr-ws-2', pillar: 'creates', type: 'workshop',
        title: 'Ceramics: Hand Building',
        content: 'Introduction to pinch pots and coil building techniques.',
        date: '2026-04-12T18:00:00',
        tags: ['Workshops', 'Ceramics']
    },
    // Marketplace
    {
        id: 'cr-mp-1', pillar: 'creates', type: 'marketplace',
        title: 'Handmade Ceramics by Studio Clay',
        content: 'Functional pottery and decorative pieces made with locally sourced clay. Available in the shop.',
        date: '2026-03-30T10:00:00',
        image: 'assets/ceramics.jpg',
        tags: ['Marketplace', 'For Sale']
    },
    // Skill-Share
    {
        id: 'cr-ss-1', pillar: 'creates', type: 'skill-share',
        title: 'Offering: Web Dev Basics',
        content: 'Happy to teach HTML/CSS basics in exchange for gardening tips.',
        date: '2026-04-02T09:00:00',
        tags: ['Skill-Share', 'Teaching']
    },
    // The Workroom
    {
        id: 'cr-wr-1', pillar: 'creates', type: 'note',
        title: 'The Workroom: Laser Cutter Status',
        content: 'The new laser cutter is installed and calibrated. Booking slots available from Monday.',
        date: '2026-03-30T11:00:00',
        tags: ['The Workroom', 'Equipment']
    },

    /* --- CURATES --- */
    // Exhibitions
    {
        id: 'cu-ex-1', pillar: 'curates', type: 'exhibition',
        title: 'Regenerative Futures',
        content: 'Current Exhibition: Artists explore sustainable practices and environmental consciousness through mixed media.',
        date: '2026-03-30T10:00:00',
        image: 'assets/regenerative-futures.jpg',
        tags: ['Exhibitions', 'Art']
    },
    // Events
    {
        id: 'cu-ev-1', pillar: 'curates', type: 'event',
        title: 'Jam Night',
        content: 'Friday 7pm. Open mic and improvisation. Bring your instrument or just your ears.',
        date: '2026-04-03T19:00:00',
        tags: ['Events', 'Music']
    },
    {
        id: 'cu-ev-2', pillar: 'curates', type: 'event',
        title: 'Community Dinner',
        content: 'Monthly potluck. Theme: Fermentation. Bring a dish to share.',
        date: '2026-04-11T19:30:00',
        tags: ['Events', 'Food']
    },
    // The Fungi Room
    {
        id: 'cu-fr-1', pillar: 'curates', type: 'exhibition',
        title: 'The Fungi Room: Oyster Harvest',
        content: 'The pink oyster mushrooms are fruiting beautifully this week. Come take a look.',
        date: '2026-03-30T10:30:00',
        tags: ['The Fungi Room', 'Mycology']
    },
    // Creative Climate Collab
    {
        id: 'cu-ccc-1', pillar: 'curates', type: 'note',
        title: 'CCC: Repair Café Results',
        content: 'We diverted 23kg of electronic waste from landfill at last Sunday\'s session.',
        date: '2026-03-29T16:00:00',
        tags: ['Creative Climate Collab', 'Sustainability']
    },

    /* --- CONNECTS --- */
    // Directory
    {
        id: 'co-dir-1', pillar: 'connects', type: 'directory',
        title: 'Sarah Chen',
        content: 'Ceramicist based in Studio 4. Specializing in functional ware.',
        date: '2026-03-28T12:00:00',
        tags: ['Directory', 'Member']
    },
    {
        id: 'co-dir-2', pillar: 'connects', type: 'directory',
        title: 'James Wright',
        content: 'Mycologist and educator. Runs the Fungi Room workshops.',
        date: '2026-03-28T14:00:00',
        tags: ['Directory', 'Educator']
    },
    // Zine
    {
        id: 'co-zine-1', pillar: 'connects', type: 'note',
        title: 'UNIT3 Zine: Issue #4 Call for Submissions',
        content: 'Theme: "Roots". Submit your poetry, sketches, or photos by April 30th.',
        date: '2026-03-30T12:00:00',
        tags: ['Zine', 'Creative']
    },
    // Opportunities
    {
        id: 'co-opp-1', pillar: 'creates', type: 'opportunity',
        title: 'Opportunity: Sound Engineer',
        content: 'Looking for a volunteer sound engineer for the upcoming Spring party.',
        date: '2026-04-01T11:00:00',
        tags: ['Opportunities', 'Volunteer']
    },

    /* --- IMPORTED DIRECTORY (CONNECTS) --- */
    // Ceramics & Craft
    { id: 'dir-cc-1', pillar: 'connects', type: 'directory', title: 'Dot Studio', content: 'Screen printers.', category: 'Ceramics & Craft', tags: ['Directory', 'Ceramics & Craft'] },
    { id: 'dir-cc-2', pillar: 'connects', type: 'directory', title: 'Archie', content: 'Sign writer.', category: 'Ceramics & Craft', tags: ['Directory', 'Ceramics & Craft'] },
    { id: 'dir-cc-3', pillar: 'connects', type: 'directory', title: 'Bart', content: 'Shoe maker.', category: 'Ceramics & Craft', tags: ['Directory', 'Ceramics & Craft'] },
    { id: 'dir-cc-4', pillar: 'connects', type: 'directory', title: 'Gigi', content: 'Ceramics.', category: 'Ceramics & Craft', tags: ['Directory', 'Ceramics & Craft'] },
    { id: 'dir-cc-5', pillar: 'connects', type: 'directory', title: 'Hat Guy', content: 'Hats.', category: 'Ceramics & Craft', tags: ['Directory', 'Ceramics & Craft'] },
    { id: 'dir-cc-6', pillar: 'connects', type: 'directory', title: 'Paper Guy', content: 'Paper.', category: 'Ceramics & Craft', tags: ['Directory', 'Ceramics & Craft'] },

    // Drinks & Food
    { id: 'dir-df-1', pillar: 'connects', type: 'directory', title: 'Crucible London', content: 'Drinks specialists.', category: 'Drinks & Food', tags: ['Directory', 'Drinks & Food'] },

    // Fabrication & Materials
    { id: 'dir-fm-1', pillar: 'connects', type: 'directory', title: 'Callum Fellows', content: 'Fabrications.', category: 'Fabrication & Materials', tags: ['Directory', 'Fabrication & Materials'] },
    { id: 'dir-fm-2', pillar: 'connects', type: 'directory', title: 'Guy Mainwiring', content: 'Fabrications.', category: 'Fabrication & Materials', tags: ['Directory', 'Fabrication & Materials'] },

    // Fashion & Design
    { id: 'dir-fd-1', pillar: 'connects', type: 'directory', title: 'KIORI Studios', content: 'Fashion & Art Design Space, specialising in knitwear, Garment, Accessories, Art & Furniture design. <br>Socials: instagram.com/kiori_studio', category: 'Fashion & Design', tags: ['Directory', 'Fashion & Design'] },
    { id: 'dir-fd-2', pillar: 'connects', type: 'directory', title: 'SNOOZE Fabric', content: 'Fabric and textiles.', category: 'Fashion & Design', tags: ['Directory', 'Fashion & Design'] },
    { id: 'dir-fd-3', pillar: 'connects', type: 'directory', title: 'Clothing', content: 'Kiori, Wonderround, Snooze.', category: 'Fashion & Design', tags: ['Directory', 'Fashion & Design'] },
    { id: 'dir-fd-4', pillar: 'connects', type: 'directory', title: 'Eliza', content: 'Leather.', category: 'Fashion & Design', tags: ['Directory', 'Fashion & Design'] },
    { id: 'dir-fd-5', pillar: 'connects', type: 'directory', title: 'Klara', content: 'Leather.', category: 'Fashion & Design', tags: ['Directory', 'Fashion & Design'] },

    // Fungi & Agriculture
    { id: 'dir-fa-1', pillar: 'connects', type: 'directory', title: 'Agriculture', content: 'Charles Dowding, Gold&Wild, Wild City, Fat Fox.', category: 'Fungi & Agriculture', tags: ['Directory', 'Fungi & Agriculture'] },
    { id: 'dir-fa-2', pillar: 'connects', type: 'directory', title: 'Fat Fox Mushrooms', content: 'Fungi Specialists, Mushroom growers.', category: 'Fungi & Agriculture', tags: ['Directory', 'Fungi & Agriculture'] },
    { id: 'dir-fa-3', pillar: 'connects', type: 'directory', title: 'Wild City Studios', content: 'Gold & Wild. Agriculture, landscaping.', category: 'Fungi & Agriculture', tags: ['Directory', 'Fungi & Agriculture'] },

    // Hair & Beauty
    { id: 'dir-hb-1', pillar: 'connects', type: 'directory', title: 'Hair', content: 'Idris, Andree Simonin, David Dorling.', category: 'Hair & Beauty', tags: ['Directory', 'Hair & Beauty'] },
    { id: 'dir-hb-2', pillar: 'connects', type: 'directory', title: 'Next Door Tattoos', content: 'Tattoos.', category: 'Hair & Beauty', tags: ['Directory', 'Hair & Beauty'] },
    { id: 'dir-hb-3', pillar: 'connects', type: 'directory', title: 'Viv', content: 'Tattoo.', category: 'Hair & Beauty', tags: ['Directory', 'Hair & Beauty'] },

    // Music & Audio
    { id: 'dir-ma-1', pillar: 'connects', type: 'directory', title: 'Audio', content: 'Marley.', category: 'Music & Audio', tags: ['Directory', 'Music & Audio'] },
    { id: 'dir-ma-2', pillar: 'connects', type: 'directory', title: 'Leo', content: 'Lighting.', category: 'Music & Audio', tags: ['Directory', 'Music & Audio'] },
    { id: 'dir-ma-3', pillar: 'connects', type: 'directory', title: 'Music Studios', content: 'Ten 87, Cargo Rooms, That Sound Studio.', category: 'Music & Audio', tags: ['Directory', 'Music & Audio'] },
    { id: 'dir-ma-4', pillar: 'connects', type: 'directory', title: 'Producers/Mixing', content: 'Danny T, Alex, Matthew. Mixing, mastering, engineering.', category: 'Music & Audio', tags: ['Directory', 'Music & Audio'] },

    // Photography & Film
    { id: 'dir-pf-1', pillar: 'connects', type: 'directory', title: 'Photographers/Studios', content: 'Hana, Stel, Austeja, Ekin, Dem, Christina, Blay, The Cove.', category: 'Photography & Film', tags: ['Directory', 'Photography & Film'] },
    { id: 'dir-pf-2', pillar: 'connects', type: 'directory', title: 'Videographers', content: 'Ollie.', category: 'Photography & Film', tags: ['Directory', 'Photography & Film'] },

    // Studios & Production
    { id: 'dir-sp-1', pillar: 'connects', type: 'directory', title: 'Chew Productions', content: 'Post production film/tv/advert.', category: 'Studios & Production', tags: ['Directory', 'Studios & Production'] },
    { id: 'dir-sp-2', pillar: 'connects', type: 'directory', title: 'Kia Coates', content: 'VFX.', category: 'Studios & Production', tags: ['Directory', 'Studios & Production'] },
    { id: 'dir-sp-3', pillar: 'connects', type: 'directory', title: 'Patrick Lee', content: 'Sound design, post production.', category: 'Studios & Production', tags: ['Directory', 'Studios & Production'] },
    { id: 'dir-sp-4', pillar: 'connects', type: 'directory', title: 'Preference Studio', content: 'Studio, video, post production.', category: 'Studios & Production', tags: ['Directory', 'Studios & Production'] },

    // Uncategorised
    { id: 'dir-un-1', pillar: 'connects', type: 'directory', title: 'Leo Jah Light', content: 'Lighting specialist.', category: 'Uncategorised', tags: ['Directory', 'Uncategorised'] },

    // Water & Sustainability
    { id: 'dir-ws-1', pillar: 'connects', type: 'directory', title: 'Water Freedom', content: 'Water Filtration - Boats + Portable Systems. <br>Socials: instagram.com/waterfreedomuk', category: 'Water & Sustainability', tags: ['Directory', 'Water & Sustainability'] },
    { id: 'dir-ws-2', pillar: 'connects', type: 'directory', title: 'Initiatives', content: 'C3.', category: 'Water & Sustainability', tags: ['Directory', 'Water & Sustainability'] },
];

// Attach to window
window.mockDatabase = mockDatabase;
window.CUEUP_BASE_URL = CUEUP_BASE_URL;

/* ============================================
   CONNECTS DIRECTORY DATA (V10)
   ============================================ */
const directoryData = [
    {
        name: "KIORI Studios",
        category: "Fashion & Art Design",
        description: "Fashion & Art Design Space, specialising in knitwear, Garment, Accessories, Art & Furniture design.",
        contact: "",
        socials: "https://www.instagram.com/kiori_studio/, https://www.linkedin.com/in/k-i-o-r-i-studio-497b4117a/, https://kioristudio.co.uk/",
        tags: ["fashion", "knitwear", "furniture"],
        icon: "🧵",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/kiori_studio/",
        featured: true
    },
    {
        name: "Fat Fox Mushrooms",
        category: "Food & Drink",
        description: "Fungi Specialists, Mushroom growers.",
        contact: "",
        socials: "https://www.instagram.com/fatfoxmushrooms/, https://www.fatfoxmushrooms.com",
        tags: ["mushrooms", "food", "farming"],
        icon: "🍄",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/fatfoxmushrooms/",
        featured: true
    },
    {
        name: "Leo Jah Light",
        category: "Photography & Video",
        description: "Light Technician",
        contact: "",
        socials: "https://www.instagram.com/leo_jah_light/",
        tags: ["lighting", "tech", "video"],
        icon: "💡",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/leo_jah_light/",
        featured: false
    },
    {
        name: "Water Freedom",
        category: "Sustainability & Tech",
        description: "Water Filtration - Boats + Portable Systems",
        contact: "",
        socials: "www.instagram.com/waterfreedomuk, www.waterfreedom.co.uk",
        tags: ["water", "filtration", "sustainability"],
        icon: "💧",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/waterfreedomuk",
        featured: false
    },
    {
        name: "Josephina Isaza",
        category: "Ceramics & Craft",
        description: "Ceramicist",
        contact: "",
        socials: "https://www.instagram.com/josefinaisazaceramics/, https://www.josefinaisaza.com/",
        tags: ["ceramics", "pottery", "clay"],
        icon: "🏺",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/josefinaisazaceramics/",
        featured: false
    },
    {
        name: "Dot Studio",
        category: "Print & Design",
        description: "Screen Printer",
        contact: "",
        socials: "https://www.instagram.com/dotstudio/, dotstudio.xyz",
        tags: ["screen printing", "print", "design"],
        icon: "🖨️",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/dotstudio/",
        featured: false
    },
    {
        name: "Wild City studios",
        category: "Architecture & Space",
        description: "Wild City Studio is an award-winning landscape design collective led by Jon Davies & Steve Williams, creating immersive, ecology-centered gardens, installations and urban nature projects that reconnect people, plants and place.",
        contact: "",
        socials: "https://www.instagram.com/wildcitystudio/, https://wildcitystudio.com",
        tags: ["landscape", "design", "installation"],
        icon: "🌿",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/wildcitystudio/",
        featured: true
    },
    {
        name: "Austeja Cheg",
        category: "Photography & Video",
        description: "Photographer",
        contact: "",
        socials: "https://www.instagram.com/austeja.cheg/, https://www.austejacheg.com",
        tags: ["photography", "photos"],
        icon: "📸",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/austeja.cheg/",
        featured: false
    },
    {
        name: "Hana Zebzabi",
        category: "Photography & Video",
        description: "Photographer",
        contact: "",
        socials: "https://www.instagram.com/hanazebzabi/, www.hanazebzabi.com",
        tags: ["photography", "photos"],
        icon: "📸",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/hanazebzabi/",
        featured: false
    },
    {
        name: "Stella Morais",
        category: "Photography & Video",
        description: "Photographer",
        contact: "",
        socials: "https://www.instagram.com/stellamorais_/, https://www.stella-morais.co.uk",
        tags: ["photography", "photos"],
        icon: "📸",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/stellamorais_/",
        featured: false
    },
    {
        name: "Divurgent Studios",
        category: "Photography & Video",
        description: "Photography Studio",
        contact: "",
        socials: "https://www.instagram.com/divurgentstudios/, https://www.divurgentstudios.com",
        tags: ["studio", "photography", "photos"],
        icon: "🎥",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/divurgentstudios/",
        featured: false
    },
    {
        name: "The Cove",
        category: "Photography & Video",
        description: "Photography Studio",
        contact: "",
        socials: "https://www.instagram.com/thecovelondon/, https://www.the-cove-studio.com",
        tags: ["studio", "photography"],
        icon: "🌅",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/thecovelondon/",
        featured: false
    },
    {
        name: "Ten87",
        category: "Music & Audio",
        description: "Music Studio, Rehersal Studio",
        contact: "",
        socials: "https://www.instagram.com/ten87studios/, https://ten87.studio/",
        tags: ["music", "studio", "rehearsal"],
        icon: "🎧",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/ten87studios/",
        featured: false
    },
    {
        name: "That Sound Studios",
        category: "Music & Audio",
        description: "Music Studio, Rehersal Studio",
        contact: "",
        socials: "https://www.instagram.com/thatsoundstudio/, https://thatsoundstudio.co.uk",
        tags: ["music", "studio", "rehearsal"],
        icon: "🎸",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/thatsoundstudio/",
        featured: false
    },
    {
        name: "Studio 15",
        category: "Music & Audio",
        description: "Music Studio, Rehersal Studio",
        contact: "",
        socials: "",
        tags: ["music", "studio", "rehearsal"],
        icon: "🎹",
        logo: "",
        qrCodeUrl: "",
        featured: false
    },
    {
        name: "Snooze Fabrics",
        category: "Fashion & Art Design",
        description: "Art, Clothing, Making & Events",
        contact: "",
        socials: "https://www.instagram.com/snoozefabric/, http://www.snoozefabric.com",
        tags: ["clothing", "art", "fabric"],
        icon: "👕",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/snoozefabric/",
        featured: false
    },
    {
        name: "Marley Moses",
        category: "Music & Audio",
        description: "Audio Specialist",
        contact: "",
        socials: "https://www.instagram.com/marleymoses_/",
        tags: ["audio", "specialist", "sound"],
        icon: "🔊",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/marleymoses_/",
        featured: false
    },
    {
        name: "IDRIS",
        category: "Fashion & Art Design",
        description: "Hair Studio",
        contact: "",
        socials: "",
        tags: ["hair", "beauty", "studio"],
        icon: "✂️",
        logo: "",
        qrCodeUrl: "",
        featured: false
    },
    {
        name: "Creative Climate Collab",
        category: "Sustainability & Tech",
        description: "Climate Action & Social Justice Non Profit",
        contact: "",
        socials: "",
        tags: ["climate", "action", "nonprofit"],
        icon: "🌍",
        logo: "",
        qrCodeUrl: "",
        featured: true
    },
    {
        name: "Klara Hulten",
        category: "Ceramics & Craft",
        description: "Leather Makers",
        contact: "",
        socials: "https://www.instagram.com/klarahulten/, http://klarahulten.com",
        tags: ["leather", "craft", "making"],
        icon: "👜",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/klarahulten/",
        featured: false
    },
    {
        name: "Eliza Fazio",
        category: "Ceramics & Craft",
        description: "Leather Makers",
        contact: "",
        socials: "https://www.instagram.com/fazio.london, https://www.faziolondon.com",
        tags: ["leather", "craft", "making"],
        icon: "👞",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/fazio.london",
        featured: false
    },
    {
        name: "Archie Proudfoot",
        category: "Ceramics & Craft",
        description: "Artist & Sign Writer",
        contact: "",
        socials: "https://www.instagram.com/archieproudfoot/, https://www.archieproudfoot.com",
        tags: ["sign writing", "artist", "craft"],
        icon: "🖌️",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/archieproudfoot/",
        featured: false
    },
    {
        name: "Uptown Yardie",
        category: "Fashion & Art Design",
        description: "Hat Maker",
        contact: "",
        socials: "https://www.instagram.com/uptownyardie/, https://www.uptownyardie.com",
        tags: ["hats", "fashion", "maker"],
        icon: "🎩",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/uptownyardie/",
        featured: false
    },
    {
        name: "Preference Studio",
        category: "Photography & Video",
        description: "Production Company and film studio",
        contact: "",
        socials: "https://www.instagram.com/preferencestudio/, www.preferencestudio.com",
        tags: ["production", "film", "studio"],
        icon: "🎬",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/preferencestudio/",
        featured: false
    },
    {
        name: "Crucible London",
        category: "Food & Drink",
        description: "Crucible is a laboratory, collaborative workspace and creative hub for bartenders, brands and entrepreneurs, as well as a world class, innovation-led drinks consultancy.",
        contact: "",
        socials: "https://crucible.london, https://www.instagram.com/crucibleldn/",
        tags: ["drinks", "laboratory", "consultancy"],
        icon: "🍸",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://crucible.london",
        featured: true
    },
    {
        name: "Made by cal - callum fellows",
        category: "Architecture & Space",
        description: "Fabrications",
        contact: "",
        socials: "https://callumdfellows.com/, https://www.instagram.com/madebycal1/",
        tags: ["fabrications", "metal", "wood"],
        icon: "🛠️",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://callumdfellows.com/",
        featured: false
    },
    {
        name: "guy mainwiring",
        category: "Architecture & Space",
        description: "Fabrications",
        contact: "",
        socials: "",
        tags: ["fabrications", "making", "build"],
        icon: "🔨",
        logo: "",
        qrCodeUrl: "",
        featured: false
    },
    {
        name: "chew productions",
        category: "Photography & Video",
        description: "Post Production - Film / Tv / Adverts",
        contact: "",
        socials: "https://www.instagram.com/chewproductions/, https://www.chew.productions",
        tags: ["post production", "film", "adverts"],
        icon: "🎞️",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/chewproductions/",
        featured: false
    },
    {
        name: "Pineapple VFX",
        category: "Photography & Video",
        description: "Independant Award Winning VFX Company",
        contact: "",
        socials: "https://www.instagram.com/pineapple_vfx/, https://www.pineapplevfx.com",
        tags: ["vfx", "visual effects", "film"],
        icon: "🍍",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/pineapple_vfx/",
        featured: false
    },
    {
        name: "Bart Shoe Rex",
        category: "Ceramics & Craft",
        description: "Shoe Repair & Cobbler",
        contact: "",
        socials: "",
        tags: ["shoe repair", "cobbler", "leather"],
        icon: "👞",
        logo: "",
        qrCodeUrl: "",
        featured: false
    },
    {
        name: "Patrick Lee",
        category: "Music & Audio",
        description: "Sound Design, Post Production, Composer",
        contact: "",
        socials: "",
        tags: ["sound design", "composer", "audio"],
        icon: "🎵",
        logo: "",
        qrCodeUrl: "",
        featured: false
    },
    {
        name: "Greg Smart",
        category: "Photography & Video",
        description: "Audio Visual, Sound Design, Graphic Design, VIdeo Editor",
        contact: "",
        socials: "https://www.instagram.com/do.sumfing/",
        tags: ["av", "editing", "graphic design"],
        icon: "🖥️",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/do.sumfing/",
        featured: false
    },
    {
        name: "Gloria by Frances",
        category: "Fashion & Art Design",
        description: "Tattoo Studio",
        contact: "",
        socials: "",
        tags: ["tattoo", "art", "studio"],
        icon: "🖋️",
        logo: "",
        qrCodeUrl: "",
        featured: false
    },
    {
        name: "London Balloon Company",
        category: "Fashion & Art Design",
        description: "Balloon Artist",
        contact: "",
        socials: "https://www.instagram.com/londonballooncompany/, https://londonballooncompany.co.uk/",
        tags: ["balloons", "events", "art"],
        icon: "🎈",
        logo: "",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://www.instagram.com/londonballooncompany/",
        featured: false
    }
];
