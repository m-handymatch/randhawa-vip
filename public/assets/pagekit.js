// localconnect.site page kit: templates, section library and the renderer for members' pages
// (<slug>.localconnect.site). Used by member.html (the page itself) and by the "My page" editor
// on localconnect.site, whose live preview renders the same way.
//
// A page = member_sites row (title, about, phone, headshot, agent fields...) + design JSON:
//   { v: 1, palette, accent, font, hero: { layout, tagline, cover }, sections: [ { id, type, on, ...content } ] }
// Everything members type is shown as plain text (never as HTML); links must be http(s).
(function (root) {
  var BASE = /(^|\.)mylocalcircle\.us$/.test(location.hostname) || /localconnect-m\./.test(location.hostname) ? 'mylocalcircle.us' : 'localconnect.site';   // m-site: members' pages are name.mylocalcircle.us

  var TYPES = {
    personal: { name: 'Personal', blurb: 'An about-me page for your neighbors: photo, a few words, links and a way to say hello.', icon: '👋' },
    agent: { name: 'Real estate agent', blurb: 'Headshot, license, market snapshot, homes you’ve sold, client reviews and a contact form.', icon: '🏡' },
    pro: { name: 'Home services', blurb: 'Handyman, plumber, cleaner, gardener: services and prices, service area, photos of your work, reviews and quote requests.', icon: '🛠️' },
    business: { name: 'Local business', blurb: 'Shop, café, salon or studio: what you offer, opening hours, location, photos and a contact form.', icon: '🏪' }
  };
  // mylocalcircle.us is for local residents: personal pages only. Professional pages (agents, home services, businesses) live on localconnect.site.
  if (BASE === 'mylocalcircle.us') TYPES = { personal: TYPES.personal };

  var PALETTES = [
    { id: 'navy', name: 'Navy', top: '#14284B', ink: '#FFFFFF', accent: '#2F8F4E', bg: '#EEF3EF' },
    { id: 'forest', name: 'Forest', top: '#234D33', ink: '#FFF9EE', accent: '#C8693D', bg: '#F7F2E7' },
    { id: 'ocean', name: 'Ocean', top: '#0F4C6E', ink: '#FFFFFF', accent: '#F2795C', bg: '#EEF5F8' },
    { id: 'plum', name: 'Plum', top: '#4A1E44', ink: '#FFF4EC', accent: '#E8683B', bg: '#FDF1EA' },
    { id: 'charcoal', name: 'Charcoal', top: '#1F2937', ink: '#FFFFFF', accent: '#F59E0B', bg: '#F3F4F6' },
    { id: 'teal', name: 'Teal', top: '#134E4A', ink: '#FFFFFF', accent: '#0D9488', bg: '#F0FDFA' },
    { id: 'rose', name: 'Rose', top: '#831843', ink: '#FFFFFF', accent: '#DB2777', bg: '#FDF2F8' },
    { id: 'sand', name: 'Sand', top: '#FFFDF7', ink: '#14284B', accent: '#B7791F', bg: '#F8F5EE' }
  ];
  var FONTS = [
    { id: 'classic', name: 'Classic', head: '"Newsreader", Georgia, serif', body: '"Public Sans", system-ui, sans-serif' },
    { id: 'modern', name: 'Modern', head: '"Poppins", "Public Sans", system-ui, sans-serif', body: '"Public Sans", system-ui, sans-serif' },
    { id: 'friendly', name: 'Friendly', head: '"Nunito", "Public Sans", system-ui, sans-serif', body: '"Nunito", "Public Sans", system-ui, sans-serif' },
    { id: 'elegant', name: 'Elegant', head: '"Playfair Display", Georgia, serif', body: '"Public Sans", system-ui, sans-serif' }
  ];
  var LAYOUTS = [
    { id: 'band', name: 'Photo beside name' },
    { id: 'centered', name: 'Centered' },
    { id: 'cover', name: 'Big cover photo' }
  ];

  // Section library: what each block holds and how the editor shows it.
  // field kinds: text (one line), long (paragraph), list (repeating rows with sub-fields), hours.
  var SECTIONS = {
    about: { name: 'About', icon: '👤', fields: [['title', 'text', 'Heading'], ['text', 'long', 'About text']] },
    services: { name: 'Services & prices', icon: '🧰', fields: [['title', 'text', 'Heading'], ['items', 'list', 'Services', [['name', 'Service'], ['detail', 'Details'], ['price', 'Price (optional)']]]] },
    hours: { name: 'Opening hours', icon: '🕒', fields: [['title', 'text', 'Heading'], ['rows', 'hours', 'Hours'], ['note', 'text', 'Note (e.g. holiday hours)']] },
    location: { name: 'Location', icon: '📍', fields: [['title', 'text', 'Heading'], ['address', 'text', 'Street address'], ['note', 'long', 'Parking or directions (optional)']] },
    area: { name: 'Service area', icon: '🗺️', fields: [['title', 'text', 'Heading'], ['text', 'towns', 'Towns you serve']] },
    media: { name: 'Videos & pictures', icon: '🎬', many: true, fields: [['title', 'text', 'Heading'], ['items', 'media', 'Videos & pictures']], note: 'Short videos (up to 50 MB) and pictures from your phone or computer.' },
    gallery: { name: 'Photos', icon: '🖼️', fields: [['title', 'text', 'Heading']], note: 'Add photos with “Photos & messages”.' },
    reviews: { name: 'Reviews', icon: '⭐', fields: [['title', 'text', 'Heading'], ['items', 'list', 'Reviews', [['quote', 'What they said'], ['name', 'Their name']]]], note: 'Only add real reviews from real clients.' },
    faq: { name: 'Questions & answers', icon: '❓', fields: [['title', 'text', 'Heading'], ['items', 'list', 'Questions', [['q', 'Question'], ['a', 'Answer']]]] },
    links: { name: 'Links', icon: '🔗', fields: [['title', 'text', 'Heading'], ['items', 'list', 'Links', [['label', 'Label'], ['url', 'Web address (https://...)']]]] },
    text: { name: 'Text block', icon: '📝', fields: [['title', 'text', 'Heading'], ['text', 'long', 'Text']], many: true },
    // Dec 30: residents' pages have one way to write: the Messages button in the corner. This section is its on/off switch there.
    contact: BASE === 'mylocalcircle.us' ? { name: 'Messages', icon: '💬', fields: [], note: 'The Messages button in the corner of your page. Turn this off and neighbors can’t write to you. What they send arrives in Messages in your member area.' } : { name: 'Contact form', icon: '✉️', fields: [['title', 'text', 'Heading'], ['intro', 'text', 'Line above the form']], note: 'Messages arrive in “Photos & messages”.' },
    market: { name: 'Market snapshot', icon: '📈', fields: [['title', 'text', 'Heading']], only: 'agent', note: 'Uses the ZIP codes in Header, at the top of Sections.' },
    sold: { name: 'Homes sold', icon: '🏷️', fields: [['title', 'text', 'Heading']], only: 'agent', note: 'Add homes with “Photos & messages”.' },
    weather: { name: 'Today’s weather', icon: '⛅', fields: [['title', 'text', 'Heading'], ['zip', 'text', 'ZIP code for the forecast (empty = yours)']] },
    happenings: { name: 'Markets, events & sales', icon: '🥕', fields: [['title', 'text', 'Heading'], ['zip', 'text', 'ZIP code to show (empty = yours)']], note: 'Farmers markets, local events and garage and estate sales near you, updated automatically.' },
    articles: { name: 'Articles', icon: '📰', fields: [['title', 'text', 'Heading'], ['topic', 'topic', 'Topic']], note: BASE === 'mylocalcircle.us' ? '“Community & neighbors” shows stories from newsrooms near you. Other topics come from around the web. Updated automatically.' : 'Recent articles on a topic, from around the web, updated automatically.' },
    booking: { name: 'Book a time', icon: '📅', fields: [['title', 'text', 'Heading'], ['intro', 'text', 'Line above the calendar'], ['rows', 'hours', 'Days and hours you take bookings'], ['slot', 'text', 'Minutes per booking (e.g. 30)']], note: 'Your public calendar: visitors pick an open day and time and send you a request. It arrives as a chat.' },
    mycal: { name: 'My calendar', icon: '🗓️', ownerOnly: true, fields: [['title', 'text', 'Heading']], note: 'Your private calendar. Only you see it, here in My page. Neighbors never do.' },
    panels: { name: 'From my town', icon: '🧭', fields: [['title', 'text', 'Heading']], note: 'Politics, New laws, Open houses, Cooking, Health and Games. Pick which ones neighbors see from your member home.' },
    town: { name: 'Around my town', icon: '🏘️', fields: [['title', 'text', 'Heading'], ['zip', 'text', 'ZIP code to show (empty = yours)']], note: 'Local headlines and upcoming events for your town, updated automatically.' }
  };
  // Topics for the Articles section (the server keeps a matching list).
  var TOPICS = { gardening: 'Gardening', handyman: 'Home repair & DIY', plumbing: 'Plumbing', electrical: 'Home electrical', cleaning: 'Cleaning tips',
    car: 'Car care', garage: 'Garage doors', realestate: 'Real estate', business: 'Small business', community: 'Community & neighbors' };
  // Each template's look: a starting profile (about 100 characters, the member edits it), its articles and a backdrop.
  var LOOKS = {
    personal: { topic: 'community', mark: '🏡', about: 'Friendly neighbor who loves our town, local events and meeting new people. You\'ll find me at the farmers market, walking the trails or cheering at school games. I\'m always happy to share a tip, lend a hand or recommend a favorite spot nearby. Say hello anytime!' },
    agent: { topic: 'realestate', mark: '🔑', about: 'Local real estate agent helping neighbors buy and sell homes with honest advice and care. I know these streets, schools and parks well, and I\'ll guide you through every step, from the first showing to closing day. Thinking about a move? Let\'s talk. No pressure, ever.' },
    pro: { topic: 'handyman', mark: '🛠️', about: 'Reliable local help around the house with fair prices, tidy work and on-time arrivals. From quick fixes to bigger projects, I treat your home like my own and always clean up after the job. Tell me what you need and I\'ll give you a clear, honest quote before I start.' },
    business: { topic: 'business', mark: '🏪', about: 'Neighborhood shop serving our town with friendly service and quality you can count on. We\'re proud to be local, to know our customers by name and to support the community we love. Stop by, say hello and see what\'s new this week. We can\'t wait to see you!' },
    handyman: { topic: 'handyman', mark: '🔨', about: 'Local handyman for repairs, installs and odd jobs around the house. Doors, drywall, shelves, fixtures, painting touch-ups and more. I show up on time, work tidy and clean up after myself. No job too small. Tell me what needs fixing and I\'ll give you a fair, upfront price.' },
    car_repair: { topic: 'car', mark: '🔧', about: 'Local mechanic keeping neighbors\' cars safe and running smoothly. Oil changes, brakes, diagnostics, batteries and more, done right the first time. I explain what your car needs in plain words and give an honest estimate before any work starts. Your car is in good hands.' },
    garage_shutter_repair: { topic: 'garage', mark: '🚪', about: 'Garage door and shutter repairs and installs for homes around town. Broken springs, noisy openers, doors off track and new installs. I respond quickly, bring the right parts and give fair, upfront prices. Safe, smooth and quiet doors are my specialty. Call or send a note.' },
    plumber: { topic: 'plumbing', mark: '💧', about: 'Local plumber for leaks, clogged drains, fixtures and water heaters. I arrive on time, explain the problem clearly and give an honest quote before starting. Clean, careful work that lasts, and I always leave your kitchen or bathroom tidy. Send a message and I\'ll get back fast.' },
    electrician: { topic: 'electrical', mark: '⚡', about: 'Local electrician for lighting, wiring, outlets, panels and repairs. Safety comes first in every job, big or small, and I follow code and pull permits when needed. Clear quotes, careful work and a clean site when I leave. Ask me about EV chargers and outdoor lights too.' },
    house_cleaning: { topic: 'cleaning', mark: '✨', about: 'Home cleaning done right: regular, deep and move-out cleans. I bring my own supplies, pay attention to the details and treat your home with care and respect. Come home to fresh floors, sparkling kitchens and spotless bathrooms. Flexible schedules and friendly, reliable service.' },
    gardener: { topic: 'gardening', mark: '🌿', about: 'Local gardener caring for lawns, hedges and flower beds all year round. From mowing and pruning to planting, mulching and seasonal cleanups, I keep your yard healthy and beautiful. Reliable, tidy and plant-loving. Tell me about your garden and I\'ll suggest a plan that fits.' }
  };
  var DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // Trades for Home services pages (page_type 'pro'), saved as design.trade. A pro page without a
  // trade (or with one not listed here) is a general Home services page, exactly as before.
  // Nothing here is shown as a claim: services start empty (members tap the suggestions they
  // really offer), text blocks and FAQ answers start empty (so they stay hidden until written),
  // and "if you offer it" sections start switched off.
  //   sections: [type, id, title, extra]; hints: help text in the editor, by section id.
  var TRADES = {
    handyman: { name: 'Handyman', label: 'Handyman', icon: '🔨', palette: 'charcoal', tagline: 'Repairs and odd jobs around the house',
      blurb: 'Repairs, installs and maintenance around the house.',
      sections: [['services', 'services', 'What I do'], ['text', 'skills', 'Skills & specialties']],
      hints: { skills: 'For example carpentry, drywall, tiling or furniture assembly.' },
      suggest: ['Small repairs', 'Drywall patching', 'Door & lock fixes', 'Furniture assembly', 'Shelf & TV mounting', 'Painting touch-ups',
        'Light fixture installation', 'Caulking & sealing', 'Gutter cleaning', 'General home maintenance'],
      faq: ['How soon can you come out?', 'Do you charge by the hour or by the job?', 'Do you bring your own tools and materials?'] },
    car_repair: { name: 'Car repair', label: 'Car Repair Specialist', icon: '🚗', palette: 'navy', tagline: 'Car repair and maintenance',
      blurb: 'Mechanics: repairs, servicing, your workshop and hours.',
      sections: [['services', 'services', 'Automotive services'], ['text', 'vehicles', 'Vehicles I work on'],
        ['hours', 'hours', 'Opening hours', { on: false }], ['location', 'location', 'Where to find me']],
      hints: { vehicles: 'For example makes, models, hybrids or EVs you work on.', hours: 'Fill in your hours, then switch this section on.', location: 'Your workshop address. Leave it empty if you only do mobile repairs.' },
      suggest: ['Oil & filter change', 'Brake repair', 'Diagnostics & check-engine light', 'Battery replacement', 'Tire rotation & balancing',
        'Suspension & steering', 'AC repair', 'Engine repair', 'Transmission service', 'Pre-purchase inspection'],
      faq: ['Do I need an appointment?', 'Do you give an estimate before starting work?', 'Do you offer a warranty on repairs?'] },
    garage_shutter_repair: { name: 'Garage door & shutter repair', label: 'Garage Door & Shutter Repair', icon: '🚪', palette: 'plum', tagline: 'Garage door and shutter repair',
      blurb: 'Garage doors, openers and shutters: repairs and installs.',
      sections: [['services', 'services', 'Door & shutter services'], ['text', 'doors', 'Doors & shutters I service'],
        ['text', 'emergency', 'Emergency call-outs', { on: false }]],
      hints: { doors: 'For example roll-up, sectional or swing doors, openers and motorized shutters.', emergency: 'Only switch this on if you offer it. Say when and how to reach you.' },
      suggest: ['Spring replacement', 'Opener repair', 'Opener installation', 'Cable & roller repair', 'Door off track', 'New door installation',
        'Shutter repair', 'Motorized shutter installation', 'Remote & keypad setup', 'Routine maintenance'],
      faq: ['How soon can you come out?', 'Do you work on all door brands?', 'Do you give an estimate before starting work?'] },
    plumber: { name: 'Plumber', label: 'Plumber', icon: '🚰', palette: 'ocean', tagline: 'Plumbing help for homes',
      blurb: 'Leaks, drains, pipes, fixtures and water heaters.',
      sections: [['services', 'services', 'Plumbing services'], ['text', 'emergency', 'Emergency call-outs', { on: false }]],
      hints: { emergency: 'Only switch this on if you offer it. Say when and how to reach you.' },
      suggest: ['Leak repair', 'Drain unclogging', 'Pipe repair', 'Faucet & fixture installation', 'Toilet repair', 'Water heater repair',
        'Water heater installation', 'Garbage disposal', 'Sewer line service', 'Repiping'],
      faq: ['Are you licensed and insured?', 'How soon can you come out?', 'Do you give an estimate before starting work?'] },
    electrician: { name: 'Electrician', label: 'Electrician', icon: '💡', palette: 'charcoal', tagline: 'Electrical work for homes',
      blurb: 'Installs, repairs, lighting, wiring and inspections.',
      sections: [['services', 'services', 'Electrical services'], ['text', 'lighting', 'Lighting & wiring'],
        ['text', 'emergency', 'Emergency call-outs', { on: false }]],
      hints: { lighting: 'For example indoor and outdoor lighting, rewiring or panel work you do.', emergency: 'Only switch this on if you offer it. Say when and how to reach you.' },
      suggest: ['Outlet & switch repair', 'Light fixture installation', 'Ceiling fan installation', 'Panel upgrade', 'Circuit breaker repair',
        'Wiring & rewiring', 'EV charger installation', 'Outdoor lighting', 'Smoke detector installation', 'Electrical inspection'],
      faq: ['Are you licensed and insured?', 'Do you pull permits when they’re needed?', 'Do you give an estimate before starting work?'] },
    house_cleaning: { name: 'House cleaning', label: 'House Cleaning Service', icon: '🧽', palette: 'teal', tagline: 'Home cleaning',
      blurb: 'Regular, deep and specialized home cleaning.',
      sections: [['services', 'services', 'Cleaning services'], ['text', 'regular', 'Regular & deep cleaning'],
        ['text', 'special', 'Specialized cleaning', { on: false }]],
      hints: { regular: 'How often you can come, and what a regular clean and a deep clean include.', special: 'Only switch this on if you offer it, for example move-out, carpet or window cleaning.' },
      suggest: ['Regular cleaning', 'Deep cleaning', 'Move-in / move-out cleaning', 'Kitchen cleaning', 'Bathroom cleaning', 'Window cleaning',
        'Carpet cleaning', 'Laundry & folding', 'Fridge & oven cleaning', 'Post-renovation cleaning'],
      faq: ['Do you bring your own supplies?', 'How long does a cleaning take?', 'Do I need to be home?'] },
    gardener: { name: 'Gardener', label: 'Gardener', icon: '🌿', palette: 'forest', tagline: 'Gardening and yard care',
      blurb: 'Lawns, plant care, cleanups and landscaping.',
      sections: [['services', 'services', 'Gardening services'], ['text', 'lawn', 'Lawn & plant care'], ['text', 'landscaping', 'Landscaping']],
      hints: { lawn: 'What regular lawn and plant care includes, and how often you visit.', landscaping: 'Landscaping or garden design work you take on.' },
      suggest: ['Lawn mowing', 'Hedge trimming', 'Weeding', 'Planting', 'Pruning', 'Leaf cleanup', 'Mulching', 'Irrigation & sprinklers',
        'Garden design', 'Seasonal cleanup'],
      faq: ['How often do you visit?', 'Do you take away green waste?', 'Do you bring your own tools?'] }
  };
  // The trade of a Home services page, or null (no trade, unknown trade, or another page type).
  function tradeOf(design, site) {
    var type = (site && site.page_type) || (site && site.is_agent ? 'agent' : 'personal');
    var id = design && design.trade;
    return type === 'pro' && typeof id === 'string' && TRADES.hasOwnProperty(id) ? Object.assign({ id: id }, TRADES[id]) : null;
  }

  // Labels for what members choose to show from My details.
  var PP = {
    hobbies: { cooking: '🍳 Cooking & baking', reading: '📚 Reading', music: '🎵 Music', travel: '✈️ Traveling', hiking: '🥾 Walking & hiking', gaming: '🎮 Video gaming',
      gardening: '🌱 Gardening', crafts: '🎨 Arts, crafts & DIY', fitness: '🏃 Fitness & sports', photography: '📷 Photography', movies: '🎬 Movies & TV',
      pets: '🐾 Pets & animals', volunteering: '🤝 Volunteering', cycling: '🚲 Cycling', yoga: '🧘 Yoga & meditation', boardgames: '🧩 Board games & puzzles',
      fishing: '🎣 Fishing & outdoors', sportsfan: '🏟️ Watching sports', dancing: '💃 Dancing', writing: '✍️ Writing', tech: '💻 Tech & gadgets' },
    langs: { en: 'English', es: 'Spanish', zh: 'Chinese', tl: 'Tagalog', vi: 'Vietnamese', hi: 'Hindi', pa: 'Punjabi', ar: 'Arabic', fr: 'French', ko: 'Korean', ru: 'Russian', pt: 'Portuguese', other: 'other languages' },
    years: { 'new': 'New to the neighborhood', '1-5': 'In the neighborhood 1–5 years', '5-10': 'In the neighborhood 5–10 years', '10+': 'In the neighborhood 10+ years' },
    pets: { dog: '🐕 Dog person', cat: '🐈 Cat person', dogcat: '🐕🐈 Dogs and cats', other: '🐾 Has pets' },
    work: { health: 'Healthcare & Medical', tech: 'IT & Engineering', business: 'Business, Finance & Sales', education: 'Education & Social Services',
      trades: 'Construction & Trades', creative: 'Creative, Media & Design', hospitality: 'Hospitality, Retail & Transportation', science_law: 'Science, Law & Public Service' }
  };

  // Avatars for the picture spot: one per hobby (emoji on a colored circle), or initials.
  var AVATARS = {
    cooking: ['🍳', '#FDBA74', '#EA580C'], reading: ['📚', '#93C5FD', '#2563EB'], music: ['🎸', '#C4B5FD', '#7C3AED'], travel: ['✈️', '#7DD3FC', '#0284C7'],
    hiking: ['🥾', '#86EFAC', '#15803D'], gaming: ['🎮', '#A5B4FC', '#4338CA'], gardening: ['🌻', '#BEF264', '#4D7C0F'], crafts: ['🎨', '#F9A8D4', '#DB2777'],
    fitness: ['🏃', '#FCA5A5', '#DC2626'], photography: ['📷', '#CBD5E1', '#475569'], movies: ['🎬', '#FDE68A', '#B45309'], pets: ['🐶', '#FCD34D', '#D97706'],
    volunteering: ['🤝', '#99F6E4', '#0F766E'], cycling: ['🚲', '#6EE7B7', '#047857'], yoga: ['🧘', '#DDD6FE', '#6D28D9'], boardgames: ['🧩', '#FDA4AF', '#BE123C'],
    fishing: ['🎣', '#67E8F9', '#0E7490'], sportsfan: ['🏈', '#FDBA74', '#9A3412'], dancing: ['💃', '#F0ABFC', '#A21CAF'], writing: ['✍️', '#E2E8F0', '#334155'],
    tech: ['💻', '#BAE6FD', '#0369A1']
  };
  function avatarEl(site) {
    var pick = site.avatar || (site.public_profile && site.public_profile.avatar_hobby ? 'hobby:' + site.public_profile.avatar_hobby : 'initials');
    var h = pick.indexOf('hobby:') === 0 && AVATARS[pick.slice(6)];
    if (h) {
      var a = el('span', 'pg-headshot pg-avatar', h[0]);
      a.style.background = 'radial-gradient(circle at 30% 25%, ' + h[1] + ', ' + h[2] + ')';
      a.setAttribute('aria-hidden', 'true');
      return a;
    }
    var ini = String(site.title || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
    var i = el('span', 'pg-headshot pg-initials', ini || '?'); i.setAttribute('aria-hidden', 'true');
    return i;
  }

  function sec(type, extra) { return Object.assign({ id: type, type: type, on: true }, extra || {}); }
  // Starting sections for a Home services page with a trade (see TRADES).
  function tradeTemplate(id, site, first) {
    var t = TRADES[id];
    var secs = t.sections.map(function (x) {
      var s = sec(x[0], Object.assign({ id: x[1], title: x[2] }, x[3] || {}));
      if (x[0] === 'services') s.items = [];
      if (x[0] === 'hours') { s.rows = DAYS.map(function (d) { return { day: d, hours: '' }; }); s.note = ''; }
      if (x[0] === 'location') { s.address = ''; s.note = ''; }
      if (x[0] === 'text') s.text = '';
      return s;
    });
    var hasLocation = t.sections.some(function (x) { return x[0] === 'location'; });
    secs.splice(1, 0, sec('about', { title: 'About ' + first, text: site.about || LOOKS[id].about }));
    // A workshop shows where to find it instead of a list of towns (the member can turn the list on).
    secs.push(sec('area', { title: 'Where I work', text: site.service_area || site.city || '', on: !hasLocation }));
    secs.push(sec('gallery', { title: 'Recent work' }));
    secs.push(sec('reviews', { title: 'What customers say', items: [] }));
    secs.push(sec('faq', { title: 'Questions & answers', items: t.faq.map(function (q) { return { q: q, a: '' }; }) }));
    secs.push(sec('media', { title: 'Videos & pictures', items: [] }));
    secs.push(sec('articles', { title: TOPICS[LOOKS[id].topic] + ' articles', topic: LOOKS[id].topic }));
    secs.push(sec('happenings', { title: 'Markets, events & sales', on: false }));
    secs.push(sec('contact', { title: 'Request a quote', intro: 'Tell me about the job and I’ll get back to you.' }));
    return {
      v: 4, trade: id, mark: LOOKS[id].mark, palette: t.palette, accent: '', font: 'modern',
      hero: { layout: 'band', tagline: t.tagline + (site.city ? ' in ' + site.city : '') + '.' },
      sections: secs
    };
  }

  // Starting point for each page type. Members can change all of it.
  // trade (Home services only): one of TRADES; without it, the general Home services page.
  // Dec 7: every template has two calendars: "My calendar" (private, only the owner sees it in My page)
  // and "Book a time" (public; off until the owner turns it on and sets their days and hours).
  // Dec 7 changes are for computers only; phones keep the earlier page.
  function wide() { return !root.matchMedia || root.matchMedia('(min-width: 641px)').matches; }
  var COMPUTER_ONLY = { booking: 1, mycal: 1 };
  function addCalendars(d) {
    var types = d.sections.map(function (s) { return s.type; });
    if (types.indexOf('mycal') < 0) {
      var ai = types.indexOf('about');
      d.sections.splice(ai < 0 ? 0 : ai + 1, 0, { id: 'mycal', type: 'mycal', on: true, title: 'My calendar' });
    }
    types = d.sections.map(function (s) { return s.type; });
    if (types.indexOf('booking') < 0) {
      var ci = types.indexOf('contact');
      d.sections.splice(ci < 0 ? d.sections.length : ci, 0, { id: 'booking', type: 'booking', on: false, title: 'Book a time',
        intro: 'Pick a day and time that works for you.', slot: '30',
        rows: DAYS.map(function (x, i) { return { day: x, hours: i < 5 ? '9 am – 5 pm' : '' }; }) });
    }
    d.v = Math.max(d.v || 0, 5);
    return d;
  }
  // Dec 30, mylocalcircle.us: the private calendar lives in the member home, and "Markets, events & sales" is on the town page
  function forResidents(d) { if (BASE === 'mylocalcircle.us') d.sections = d.sections.filter(function (s) { return s.type !== 'mycal' && s.type !== 'happenings'; }); return d; }
  function template(type, site, trade) {
    var d = forResidents(addCalendars(baseTemplate(type, site, trade)));
    d.sections.forEach(function (x) { fillSection(x, site || {}, type, d.trade || trade); });
    return d;
  }

  // ----- Starting content, so every section a template brings (or a member adds) shows something
  // useful from the start. Members change all of it. Reviews stay empty: only real ones belong there.
  var FAQ_ANSWERS = {
    'How soon can you come out?': 'Usually within a few days. Send a message with the details and I’ll confirm a time.',
    'Do you charge by the hour or by the job?': 'It depends on the job. I’ll give you a clear price before I start.',
    'Do you bring your own tools and materials?': 'Yes, I bring my own tools. Materials can be included in the quote or you can supply your own.',
    'Do I need an appointment?': 'Appointments are best, so your car is looked at right away. Send a message to book a time.',
    'Do you give an estimate before starting work?': 'Yes. You’ll get an estimate first, and no work starts until you agree to it.',
    'Do you offer a warranty on repairs?': 'Ask me about the warranty on your repair when you get your estimate.',
    'Do you work on all door brands?': 'I work on most common brands. Tell me the make of your door or opener and I’ll confirm.',
    'Are you licensed and insured?': 'Ask me for my license and insurance details when you request a quote.',
    'Do you pull permits when they’re needed?': 'Permit needs depend on the job. I’ll tell you up front if one is needed.',
    'Do you bring your own supplies?': 'Yes, I bring my own supplies. Tell me if you’d like me to use yours.',
    'How long does a cleaning take?': 'It depends on the size of your home. A regular clean usually takes two to four hours.',
    'Do I need to be home?': 'No. Many clients leave a key or a code. We’ll agree on what works for you.',
    'How often do you visit?': 'Weekly, every two weeks or monthly. Whatever your garden needs.',
    'Do you take away green waste?': 'Yes, green waste can be taken away. Ask when you request a quote.',
    'Do you bring your own tools?': 'Yes, I bring my own tools and equipment.'
  };
  var TEXT_STARTERS = {
    skills: 'Carpentry, drywall, tiling, painting touch-ups and furniture assembly.',
    vehicles: 'Most makes and models of cars, SUVs and light trucks.',
    doors: 'Roll-up, sectional and swing garage doors, openers and motorized shutters.',
    emergency: 'Urgent problem? Send a message or call, and I’ll tell you how soon I can get there.',
    lighting: 'Indoor and outdoor lighting, fixtures, switches, outlets and wiring.',
    regular: 'Weekly, every-two-weeks or monthly visits. A regular clean covers kitchens, bathrooms, floors and dusting. A deep clean adds the details.',
    special: 'Move-in and move-out cleans, windows, carpets, and fridge and oven cleaning.',
    lawn: 'Mowing, edging, weeding and plant care on a weekly or every-two-weeks schedule.',
    landscaping: 'New planting beds, mulching, pruning and seasonal garden makeovers.'
  };
  // residents' pages: a saved link to an old town page (either site) opens the member's town on My Local Circle
  function ownTown(u, site) { return u && BASE === 'mylocalcircle.us' && site && /^\d{5}$/.test(site.zip || '') && /^https?:\/\/(www\.)?(localconnect\.site|mylocalcircle\.us)\/town\//i.test(u) ? 'https://mylocalcircle.us/' + site.zip : u; }
  function townLink(site) {
    if (!site.city || !site.state) return null;
    if (BASE === 'mylocalcircle.us') return /^\d{5}$/.test(site.zip || '') ? { label: 'What’s happening in ' + site.city, url: 'https://mylocalcircle.us/' + site.zip } : null;
    return { label: 'What’s happening in ' + site.city, url: 'https://' + BASE + '/town/' + String(site.city).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + String(site.state).toLowerCase() };
  }
  function place(site) { return site.city ? site.city + (site.state ? ', ' + site.state : '') : ''; }
  function fillSection(s, site, type, trade) {
    var t = type === 'pro' && trade && TRADES[trade] ? TRADES[trade] : null;
    var isEmpty = function (a) { return !a || !a.length || a.every(function (x) { return !x || !Object.keys(x).some(function (k) { return x[k]; }); }); };
    switch (s.type) {
      case 'services':
        if (!isEmpty(s.items)) break;
        if (t) s.items = t.suggest.slice(0, 5).map(function (n) { return { name: n, detail: '', price: '' }; });
        else if (type === 'agent') s.items = [{ name: 'Buying a home', detail: 'From the first showing to the closing table.', price: '' }, { name: 'Selling your home', detail: 'Pricing, marketing and negotiating for you.', price: '' }, { name: 'Free home value estimate', detail: 'Find out what your home could sell for today.', price: 'Free' }];
        else if (type === 'business') s.items = [{ name: 'Our most popular choice', detail: 'Ask us what neighbors love most.', price: '' }, { name: 'Daily specials', detail: 'Ask what’s new today.', price: '' }, { name: 'Gift cards', detail: 'Available in any amount.', price: '' }];
        else s.items = [{ name: 'Free first chat', detail: 'Tell me what you need and I’ll let you know how I can help.', price: 'Free' }, { name: 'Help around the neighborhood', detail: 'Small jobs and favors for neighbors.', price: '' }];
        break;
      case 'hours':
        if (!(s.rows || []).some(function (r) { return r && r.hours; })) s.rows = DAYS.map(function (d, i) { return { day: d, hours: i < 5 ? '8 am – 5 pm' : i === 5 ? '9 am – 1 pm' : 'Closed' }; });
        break;
      case 'location':
        if (!s.address && place(site)) s.address = place(site);
        break;
      case 'area':
        if (!s.text && !site.service_area && site.city) s.text = site.city;
        break;
      case 'text':
        if (!s.text) s.text = TEXT_STARTERS[s.id] || (t ? 'Specialties: ' + t.suggest.slice(0, 4).join(', ').toLowerCase() + '.' : 'Thanks for stopping by! Send me a message any time. I’m happy to help neighbors' + (site.city ? ' in ' + site.city : '') + '.');
        break;
      case 'faq':
        if (isEmpty(s.items)) s.items = [{ q: 'How do I get in touch?', a: BASE === 'mylocalcircle.us' ? 'Use the Messages button on this page.' : 'Use the message form or the chat button on this page.' }, { q: 'Where are you based?', a: place(site) ? 'In ' + place(site) + '.' : 'Right here in the neighborhood.' }, { q: 'How soon will I hear back?', a: 'Usually within a day.' }];
        s.items.forEach(function (x) { if (x && x.q && !x.a) x.a = FAQ_ANSWERS[x.q] || 'Send me a message with the details and I’ll get back to you quickly.'; });
        break;
      case 'links':
        if (isEmpty(s.items)) { var tl = townLink(site); s.items = tl ? [tl] : []; }
        break;
      case 'contact':
        if (!s.intro) s.intro = 'Send a message and I’ll get back to you soon.';
        break;
    }
    return s;
  }
  // A new section of kind k, with starting content for this page.
  function starter(k, site, type, trade) { return fillSection({ type: k }, site || {}, type, trade); }
  function baseTemplate(type, site, trade) {
    site = site || {};
    var first = String(site.title || 'me').split(/\s+/)[0];
    if (type === 'pro' && trade && TRADES.hasOwnProperty(trade)) return tradeTemplate(trade, site, first);
    if (type === 'agent') return {
      v: 4, mark: LOOKS.agent.mark, palette: 'navy', accent: '', font: 'classic',
      hero: { layout: 'band', tagline: 'Helping neighbors buy and sell homes' + (site.city ? ' in ' + site.city : '') + '.' },
      sections: [
        sec('about', { title: 'About me', text: site.about || LOOKS.agent.about }),
        sec('market', { title: 'Market snapshot' }),
        sec('sold', { title: 'Homes I’ve sold' }),
        sec('reviews', { title: 'What clients say', items: [] }),
        sec('gallery', { title: 'Photos' }),
        sec('area', { title: 'Areas I serve', text: site.service_area || site.city || '' }),
        sec('media', { title: 'Videos & pictures', items: [] }),
        sec('articles', { title: 'Real estate articles', topic: 'realestate' }),
        sec('happenings', { title: 'Markets, events & sales', on: false }),
        sec('contact', { title: 'Contact ' + first, intro: 'Thinking about buying or selling? Send me a message.' }),
        sec('faq', { title: 'Questions & answers', items: [], on: false })
      ]
    };
    if (type === 'pro') return {
      v: 4, mark: LOOKS.pro.mark, palette: 'charcoal', accent: '', font: 'modern',
      hero: { layout: 'band', tagline: 'Reliable help around the house' + (site.city ? ' in ' + site.city : '') + '.' },
      sections: [
        sec('services', { title: 'What I do', items: [
          { name: 'Repairs & fixes', detail: 'Doors, drywall, fixtures and small jobs.', price: '' },
          { name: 'Installations', detail: 'Shelves, TVs, lights and more.', price: '' }] }),
        sec('about', { title: 'About ' + first, text: site.about || LOOKS.pro.about }),
        sec('area', { title: 'Where I work', text: site.service_area || site.city || '' }),
        sec('gallery', { title: 'Recent work' }),
        sec('reviews', { title: 'What customers say', items: [] }),
        sec('faq', { title: 'Questions & answers', items: [{ q: 'Are you licensed and insured?', a: '' }, { q: 'How soon can you come out?', a: '' }] }),
        sec('media', { title: 'Videos & pictures', items: [] }),
        sec('articles', { title: 'Home repair articles', topic: 'handyman' }),
        sec('happenings', { title: 'Markets, events & sales', on: false }),
        sec('contact', { title: 'Request a quote', intro: 'Tell me about the job and I’ll get back to you.' })
      ]
    };
    if (type === 'business') return {
      v: 4, mark: LOOKS.business.mark, palette: 'teal', accent: '', font: 'elegant',
      hero: { layout: 'cover', tagline: 'A neighborhood favorite' + (site.city ? ' in ' + site.city : '') + '.' },
      sections: [
        sec('about', { title: 'About us', text: site.about || LOOKS.business.about }),
        sec('services', { title: 'Menu & services', items: [] }),
        sec('hours', { title: 'Opening hours', rows: DAYS.map(function (d) { return { day: d, hours: d === 'Sunday' ? 'Closed' : '9 am – 6 pm' }; }), note: '' }),
        sec('location', { title: 'Find us', address: '', note: '' }),
        sec('gallery', { title: 'Photos' }),
        sec('reviews', { title: 'Reviews', items: [] }),
        sec('links', { title: 'Follow us', items: [] }),
        sec('media', { title: 'Videos & pictures', items: [] }),
        sec('articles', { title: 'Small business articles', topic: 'business' }),
        sec('happenings', { title: 'Markets, events & sales', on: false }),
        sec('contact', { title: 'Get in touch', intro: 'Questions, orders or bookings: send us a message.' })
      ]
    };
    return {
      v: 4, mark: LOOKS.personal.mark, palette: 'navy', accent: '', font: 'classic',
      hero: { layout: 'centered', tagline: site.city ? 'Neighbor in ' + site.city + (site.state ? ', ' + site.state : '') : 'Neighbor on ' + BASE },
      sections: [
        sec('about', { title: 'About me', text: site.about || LOOKS.personal.about }),
        sec('gallery', { title: 'Photos' }),
        sec('links', { title: 'Links', items: [] }),
        sec('media', { title: 'Videos & pictures', items: [] }),
        sec('articles', { title: 'Community articles', topic: 'community' }),
        sec('happenings', { title: 'Markets, events & sales', on: false }),
        sec('weather', { title: 'Today in ' + (site.city || 'my town') }),
        sec('contact', { title: 'Say hello', intro: 'Send ' + first + ' a message.' })
      ]
    };
  }

  // Fill in anything missing so older pages (and hand-made JSON) always render.
  function normalize(design, site) {
    var type = (site && site.page_type) || (site && site.is_agent ? 'agent' : 'personal');
    var d = design && typeof design === 'object' && Array.isArray(design.sections) && design.sections.length ? design : template(type, site);
    d = JSON.parse(JSON.stringify(d));
    d.hero = d.hero || {};
    if (!PALETTES.some(function (p) { return p.id === d.palette; })) d.palette = 'navy';
    if (!FONTS.some(function (f) { return f.id === d.font; })) d.font = 'classic';
    if (!LAYOUTS.some(function (l) { return l.id === d.hero.layout; })) d.hero.layout = 'band';
    d.sections = d.sections.filter(function (s) { return s && SECTIONS[s.type] && (!SECTIONS[s.type].only || SECTIONS[s.type].only === type); });
    // Pages made before "Around my town" existed get it once (owners can turn it off; v2 remembers that).
    if (!(d.v >= 2)) {
      if (site && site.city && !d.sections.some(function (s) { return s.type === 'town'; })) {
        var at = d.sections.map(function (s) { return s.type; }).indexOf('contact');
        d.sections.splice(at < 0 ? d.sections.length : at, 0, { id: 'town', type: 'town', on: true, title: 'Around ' + site.city });
      }
      d.v = 2;
    }
    // v3: "Markets, events & sales" once, right after Around my town (owners can remove it).
    if (d.v < 3) {
      if (site && site.city && !d.sections.some(function (s) { return s.type === 'happenings'; })) {
        var ti = d.sections.map(function (s) { return s.type; }).indexOf('town');
        var ci = d.sections.map(function (s) { return s.type; }).indexOf('contact');
        var pos = ti >= 0 ? ti + 1 : (ci < 0 ? d.sections.length : ci);
        d.sections.splice(pos, 0, { id: 'happenings', type: 'happenings', on: true, title: 'Markets, events & sales' });
      }
      d.v = 3;
    }
    // v4: pages with Articles get a Videos & pictures spot just above them (owners can remove it).
    if (d.v < 4) {
      var types = d.sections.map(function (s) { return s.type; });
      if (types.indexOf('articles') >= 0 && types.indexOf('media') < 0) {
        d.sections.splice(types.indexOf('articles'), 0, { id: 'media', type: 'media', on: true, title: 'Videos & pictures', items: [] });
      }
      d.v = 4;
    }
    if (d.v < 5) addCalendars(d);
    return forResidents(d);
  }

  function goodSpot(p) { return p && isFinite(p.lat) && isFinite(p.lon) && Math.abs(p.lat) <= 85 && Math.abs(p.lon) <= 180 && (p.lat || p.lon) ? { lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100, mi: [.5, 1, 2, 5].indexOf(+p.mi) >= 0 ? +p.mi : 1 } : null; }
  // a card with a picture of the page it opens (public/assets/mlc/views)
  function viewCard(k, name, line, ico) {
    var a = el('a', 'pg-view v-' + k), im = el('img'), t = el('span', 'pg-view-t'), i = el('span', 'pg-view-i', ico), x = el('span', 'pg-view-x'); im.src = '/assets/mlc/views/' + k + '.webp?v=1'; im.alt = ''; im.loading = 'lazy'; i.setAttribute('aria-hidden', 'true');
    x.append(el('b', null, name), el('small', null, line)); var go = el('span', 'pg-view-g', '→'); go.setAttribute('aria-hidden', 'true'); t.append(i, x, go); a.append(im, t); return a;
  }
  // ---------- Rendering ----------
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function safeUrl(u) {
    u = String(u || '').trim(); if (!u) return null;
    if (!/^[a-z]+:/i.test(u)) u = 'https://' + u;
    try { var x = new URL(u); return /^https?:$/.test(x.protocol) ? x.toString() : null; } catch (e) { return null; }
  }
  function hexOk(h) { return /^#[0-9a-f]{6}$/i.test(h || ''); }
  function paras(text, cls) {
    var wrap = el('div', cls || 'pg-text');
    String(text || '').split(/\n{2,}/).forEach(function (p) { if (p.trim()) wrap.appendChild(el('p', null, p.trim())); });
    return wrap;
  }
  function telHref(p) { return 'tel:' + String(p).replace(/[^0-9+]/g, ''); }

  // opts: { photoUrl(path), photos: [{path, caption}], onPhoto(i), sold: [...], extra: { market(sectionEl, site), weather(sectionEl, site) }, preview: bool, onLead(form, site) }
  function render(rootEl, site, design, opts) {
    opts = opts || {};
    var d = normalize(design, site);
    var type = site.page_type || (site.is_agent ? 'agent' : 'personal');
    var pal = PALETTES.filter(function (p) { return p.id === d.palette; })[0];
    var font = FONTS.filter(function (f) { return f.id === d.font; })[0];
    var accent = hexOk(d.accent) ? d.accent : pal.accent;
    rootEl.innerHTML = '';
    rootEl.className = 'pg pg-' + type + ' pg-layout-' + d.hero.layout + ' pg-pal-' + pal.id;
    rootEl.style.setProperty('--pg-top', pal.top);
    rootEl.style.setProperty('--pg-ink', pal.ink);
    rootEl.style.setProperty('--pg-accent', accent);
    rootEl.style.setProperty('--pg-bg', pal.bg);
    // A light pattern of the template's mark (🌿 for a gardener, 💧 for a plumber…) behind the page.
    var mark = d.mark || (d.trade && LOOKS[d.trade] && LOOKS[d.trade].mark) || '';
    if (mark) {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><text x="16" y="44" font-size="26" opacity=".13">' + mark + '</text><text x="76" y="104" font-size="26" opacity=".13">' + mark + '</text></svg>';
      rootEl.style.setProperty('--pg-mark', 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")');
      rootEl.classList.add('pg-marked');
    } else { rootEl.style.removeProperty('--pg-mark'); }
    rootEl.style.setProperty('--pg-head', font.head);
    rootEl.style.setProperty('--pg-body', font.body);

    // Hero
    var hero = el('header', 'pg-hero');
    if (d.hero.layout === 'cover' && d.hero.cover && opts.photoUrl) {
      hero.style.backgroundImage = 'linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,.65)), url("' + opts.photoUrl(d.hero.cover).replace(/"/g, '%22') + '")';
      hero.classList.add('has-cover');
    }
    var bar = el('div', 'pg-bar');
    var home = el('a', 'pg-brand'); home.href = 'https://' + BASE + '/';
    var logo = el('img'); logo.src = '/assets/logo-192.png'; logo.alt = ''; logo.width = 32; logo.height = 32;
    home.append(logo, el('span', null, BASE));
    bar.appendChild(home);
    // Personal pages on computers (Dec 7): the localconnect.site mark sits at the right end of the buttons row
    // (above the right-hand column) instead of in its own strip, so everything moves up.
    var brandInline = type === 'personal' && wide();
    if (!brandInline) hero.appendChild(bar); else hero.classList.add('pg-hero-nobar');
    var inner = el('div', 'pg-hero-in');
    if (site.headshot && opts.photoUrl) {
      var hs = el('img', 'pg-headshot'); hs.src = opts.photoUrl(site.headshot); hs.alt = site.title; hs.width = 140; hs.height = 140;
      inner.appendChild(hs);
    } else {
      inner.appendChild(avatarEl(site));
    }
    var txt = el('div', 'pg-hero-text');
    txt.appendChild(el('p', 'pg-addr', site.slug + '.' + BASE));
    txt.appendChild(el('h1', 'pg-title', site.title || 'Your name'));
    if (d.hero.tagline) txt.appendChild(el('p', 'pg-tagline', d.hero.tagline));
    var chips = el('ul', 'pg-facts');
    var trade = tradeOf(d, site);
    if (trade) chips.appendChild(el('li', 'pg-trade', trade.icon + ' ' + trade.label));
    if (site.city) chips.appendChild(el('li', null, '📍 ' + site.city + (site.state ? ', ' + site.state : '')));
    if (site.created_at) { var since = new Date(site.created_at); if (!isNaN(since)) chips.appendChild(el('li', null, '🏡 Neighbor since ' + since.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }))); }
    var pp = site.public_profile || {};
    if (pp.years) chips.appendChild(el('li', null, '🏘️ ' + PP.years[pp.years]));
    if (pp.languages && pp.languages.length) chips.appendChild(el('li', null, '🗣️ Speaks ' + pp.languages.map(function (l) { return PP.langs[l] || l; }).join(', ')));
    if (pp.work && PP.work[pp.work]) chips.appendChild(el('li', null, '💼 ' + PP.work[pp.work]));
    if (pp.age) chips.appendChild(el('li', null, 'Age ' + pp.age.replace('-', '–')));
    if (pp.pets && PP.pets[pp.pets]) chips.appendChild(el('li', null, PP.pets[pp.pets]));
    if (pp.bio) txt.insertBefore(el('p', 'pg-bio', '“' + pp.bio + '”'), txt.querySelector('.pg-tagline') ? txt.querySelector('.pg-tagline').nextSibling : null);
    if (chips.children.length) txt.appendChild(chips);
    if (type === 'agent') {
      var lic = [site.brokerage, site.license_no ? 'License ' + String(site.license_no).replace(/^\s*(lic(ense)?\.?\s*(no\.?|#)?\s*)/i, '') : ''].filter(Boolean).join(' · ');
      if (lic) txt.appendChild(el('p', 'pg-license', lic));
    }
    var cta = el('div', 'pg-cta');
    // Phone numbers are private unless the owner switches on "Show public".
    var phoneHidden = d.hero.phonePublic !== true;
    if (site.phone && (!phoneHidden || opts.owner)) {
      var call = el('a', 'pg-btn' + (phoneHidden ? ' pg-btn-off' : ''), 'Call ' + site.phone); call.href = telHref(site.phone); cta.appendChild(call);
      // My Page: the owner decides whether neighbors see the number.
      if (opts.owner) {
        var sw = el('label', 'pg-phone-pub' + (phoneHidden ? '' : ' is-on'));
        sw.title = phoneHidden ? 'Only you see your number now' : 'Neighbors can see and call this number';
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !phoneHidden; cb.className = 'pg-phone-pub-cb';
        sw.appendChild(cb); sw.appendChild(el('span', 'pg-phone-pub-knob')); sw.appendChild(el('span', 'pg-phone-pub-txt', phoneHidden ? 'Hidden' : 'Show public'));
        cta.appendChild(sw);
      }
    }
    var hasContact = d.sections.some(function (s) { return s.type === 'contact' && s.on; });
    // The chat button in the corner is the one way to start a conversation (no second chat button up here).
    if (hasContact && type === 'pro') {
      var msg = el('a', 'pg-btn pg-btn-ghost', 'Request a quote'); msg.href = '#contact';
      cta.appendChild(msg);
    }
    // Personal pages (Dec 7): today's weather is a small pill under the name, next to Share.
    var wxSec = d.sections.filter(function (x) { return x.type === 'weather'; })[0];
    d._heroWx = wide() && type === 'personal' && wxSec && wxSec.on && !(wxSec.private && !opts.owner);
    if (d._heroWx) {
      var wx = el('div', 'pg-hero-wx'); wx.title = (wxSec.title || 'Today') + ' · National Weather Service';
      cta.appendChild(wx);
      if (opts.extra && opts.extra.weather) Promise.resolve().then(function () { opts.extra.weather(wx, site, wxSec); });
    }
    if (cta.children.length) txt.appendChild(cta);
    if (brandInline) {
      // Two balanced halves: left = name, tagline and town tags; right = the site mark above the buttons and weather.
      home.classList.add('pg-brand-inline');
      var hl = el('div', 'pg-hl'), sub = el('div', 'pg-hl-sub'), hr = el('div', 'pg-hr');
      [].slice.call(txt.children).forEach(function (c) {
        if (c.classList.contains('pg-cta')) return;
        if (c.classList.contains('pg-tagline') || c.classList.contains('pg-facts')) sub.appendChild(c); else hl.appendChild(c);
      });
      if (sub.children.length) hl.appendChild(sub);
      hr.appendChild(home);
      if (cta.parentNode === txt) hr.appendChild(cta);
      txt.innerHTML = ''; txt.append(hl, hr); txt.classList.add('pg-split');
    }
    inner.appendChild(txt);
    hero.appendChild(inner);
    rootEl.appendChild(hero);

    // Sections
    // Two columns on wide screens: the story on the left, quick facts (weather, contact, links, hours) on the right.
    var main = el('main', 'pg-main'); main.id = 'main';
    var colMain = el('div', 'pg-col pg-col-main'), colSide = el('aside', 'pg-col pg-col-side');
    var SIDE = { weather: 1, contact: 1, links: 1, hours: 1, location: 1, area: 1, mycal: 1 };
    var shown = 0, bottom = [];
    // Personal pages (Dec 7): Photos and Videos & pictures are one section, "Photos & videos", shown where
    // Photos is. It is drawn from the Videos & pictures section (so its id, upload button and captions stay).
    var vis = function (x) { return x && x.on && !(x.private && !opts.owner); };
    var mediaSec = d.sections.filter(function (x) { return x.type === 'media'; })[0];
    var gallerySec = d.sections.filter(function (x) { return x.type === 'gallery'; })[0];
    d._combo = wide() && type === 'personal' && vis(mediaSec) && vis(gallerySec);
    d.sections.forEach(function (s0) {
      var s = s0;
      if (d._combo && s0.type === 'media') return;
      if (d._combo && s0.type === 'gallery') s = mediaSec;
      // Personal pages: My calendar takes the weather's spot (the weather moved up under the name).
      var calSec = d.sections.filter(function (x) { return x.type === 'mycal'; })[0];
      if (d._heroWx && calSec && s0.type === 'mycal') return;
      if (d._heroWx && s0.type === 'weather') { if (!calSec) return; s = calSec; }
      if (!s.on) return;
      if (s.type === 'contact' && BASE === 'mylocalcircle.us') return;   // the Messages button, not a form
      if (s.private && !opts.owner) return; // "Only me": shown in My Page, never on the public page
      if (SECTIONS[s.type] && SECTIONS[s.type].ownerOnly && !opts.owner) return; // My calendar: My Page only
      if (COMPUTER_ONLY[s.type] && !wide()) return; // calendars: computers only
      var node = section(s, site, d, opts, type);
      if (node && SECTIONS[s.type] && SECTIONS[s.type].ownerOnly) { node.classList.add('pg-private'); node.insertBefore(el('p', 'pg-private-note', '🔒 Only you see this. Neighbors don’t.'), node.children[1] || null); }
      if (node && s.private) { node.classList.add('pg-private'); node.insertBefore(el('p', 'pg-private-note', '🔒 Only you see this. Neighbors don’t.'), node.children[1] || null); }
      if (node) {
        node.dataset.sec = s.id;
        // Computers: Book a time goes to the strip at the bottom of the page, below a colored line.
        if (s.type === 'booking' && wide()) { bottom.push(node); shown++; return; }
        var toSide = s.col ? s.col === 'side' : SIDE[s.type];
        // Personal pages (Dec 7): My calendar heads the right column, level with About me.
        if (toSide && type === 'personal' && s.type === 'mycal') colSide.insertBefore(node, colSide.firstChild);
        else (toSide ? colSide : colMain).appendChild(node);
        shown++;
      }
    });
    // Interests the member chose to show (from My details), at the top of the story column.
    var ppi = site.public_profile || {};
    if ((ppi.hobbies && ppi.hobbies.length) || ppi.hobbies_other) {
      var iw = el('section', 'pg-sec pg-sec-interests'); iw.appendChild(el('h2', 'pg-h2', 'My interests'));
      var il = el('ul', 'pg-chips');
      (ppi.hobbies || []).forEach(function (h) { if (PP.hobbies[h]) il.appendChild(el('li', null, PP.hobbies[h])); });
      String(ppi.hobbies_other || '').split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) { il.appendChild(el('li', null, x)); });
      iw.appendChild(il);
      colMain.insertBefore(iw, colMain.children[1] || null);
      shown++;
    }
    if (!shown) colMain.appendChild(el('p', 'pg-emptynote', 'This page has no sections turned on yet.'));
    main.appendChild(colMain);
    if (colSide.children.length) { main.appendChild(colSide); rootEl.classList.add('pg-has-side'); } else { main.classList.add('pg-one'); rootEl.classList.remove('pg-has-side'); }
    // If the story side ends up empty (sections that only show with content), use one column.
    if (!colMain.children.length) { main.classList.add('pg-one'); colMain.remove(); }
    rootEl.appendChild(main);
    if (wide() && colSide.parentNode) balanceCols(main, colMain, colSide);
    // Bottom strip (computers): Book a time and, in My page, the page activity, side by side and compact,
    // below a colored line. The right column above stops at this line.
    if (wide() && (bottom.length || opts.owner)) {
      var bw = el('div', 'pg-bottom');
      bottom.forEach(function (n) { bw.appendChild(n); });
      rootEl.appendChild(bw);
    }

    var foot = el('footer', 'pg-foot');
    if (type === 'agent') foot.appendChild(el('p', null, 'Equal Housing Opportunity. Agent details are provided by the agent.'));
    var mk = el('a', 'pg-foot-cta', '✨ Make your own free page on ' + BASE); mk.href = 'https://' + BASE + '/?join=1';
    foot.appendChild(mk);
    var fp = el('p'); fp.append('A member page on ');
    var fa = el('a', null, BASE); fa.href = 'https://' + BASE + '/'; fp.appendChild(fa);
    fp.append('. Content is written by the page owner.');
    foot.appendChild(fp);
    rootEl.appendChild(foot);
    return d;
  }

  // Computers: when the right column runs longer than the left, move cards from the bottom of the right
  // column to the end of the left one until the two end close together (no empty space beside the
  // right column). Re-checked when pictures and maps finish loading and when the window changes size.
  function balanceCols(main, colMain, colSide) {
    var moved = [], order = [].slice.call(colSide.children);
    function run() {
      if (!main.isConnected) return;
      if (moved.length) { order.forEach(function (n) { colSide.appendChild(n); n.classList.remove('pg-moved'); }); moved = []; }
      if (!wide()) return;
      var gap = 22;
      for (var guard = 0; guard < 12; guard++) {
        var hm = colMain.getBoundingClientRect().height, hs = colSide.getBoundingClientRect().height, diff = hs - hm;
        if (diff <= gap) break;
        // The card (not the first one) whose move brings the two columns closest together.
        var best = null, bestDiff = diff;
        [].slice.call(colSide.children, 1).forEach(function (n) {
          var h = n.getBoundingClientRect().height + gap, d2 = Math.abs(diff - 2 * h);
          if (d2 < bestDiff) { bestDiff = d2; best = n; }
        });
        if (!best) break;
        best.classList.add('pg-moved'); moved.push(best); colMain.appendChild(best);
      }
    }
    var t = null; function later() { clearTimeout(t); t = setTimeout(run, 120); }
    (root.requestAnimationFrame || setTimeout)(run);
    root.addEventListener('load', later);
    root.addEventListener('resize', later);
    main.addEventListener('load', later, true);   // pictures inside the page
    setTimeout(run, 1500);                         // maps and feeds that fill in a little later
  }

  function box(s, extraCls) {
    var w = el('section', 'pg-sec pg-sec-' + s.type + (extraCls ? ' ' + extraCls : ''));
    if (s.title) w.appendChild(el('h2', 'pg-h2', s.title));
    return w;
  }
  // Empty sections: My page (preview or owner's view) shows what to add; the public page leaves them out.
  function placeholder(w, text, opts) { var show = opts.preview || opts.owner; if (show) w.appendChild(el('p', 'pg-placeholder', text)); return show ? w : null; }

  // My page only: an empty section shows a colorful example of what it could look like, marked
  // "Example", with "Use this example" to fill it in. Neighbors never see examples.
  var SAMPLE_REVIEWS = [{ quote: 'Friendly, on time and did a great job. I’d happily recommend them to any neighbor.', name: 'A happy neighbor' },
    { quote: 'Quick to reply and easy to work with. Thank you!', name: 'Local customer' }];
  function emptySec(s, site) {
    var none = function (a, f) { return !(a || []).some(f); };
    switch (s.type) {
      case 'text': return !s.text;
      case 'services': case 'specials': case 'team': return none(s.items, function (x) { return x && (x.name || x.detail); });
      case 'faq': return none(s.items, function (x) { return x && x.q && x.a; });
      case 'links': return none(s.items, function (x) { return x && x.url; });
      case 'reviews': return none(s.items, function (x) { return x && x.quote; });
      case 'hours': return none(s.rows, function (r) { return r && r.hours; });
      case 'location': return !s.address && !goodSpot(s.spot);
      case 'area': return !s.text && !site.service_area;
    }
    return false;
  }
  function sampleSection(s, site, d, opts, type) {
    var ex = fillSection({ type: s.type, id: s.id }, Object.assign({ city: 'your town', state: '' }, site), type, d.trade);
    if (s.type === 'reviews') ex.items = SAMPLE_REVIEWS;
    if (s.type === 'location' && !ex.address) ex.address = 'Your street address';
    if (s.type === 'links' && !(ex.items || []).length) ex.items = [{ label: 'My website', url: 'https://' + BASE }, { label: 'Find me on social media', url: 'https://' + BASE }];
    ex = Object.assign({}, s, ex, { title: s.title, _sample: true });
    var node = section(ex, site, d, opts, type);
    if (!node) return null;
    node.classList.add('pg-sample');
    var bar = el('div', 'pg-sample-bar');
    bar.appendChild(el('span', 'pg-sample-tag', '✨ Example · only you see this'));
    if (s.type !== 'reviews' && opts.onSample) {
      var use = el('button', 'pg-sample-use', 'Use this example'); use.type = 'button';
      use.addEventListener('click', function () { opts.onSample(s.id); });
      bar.appendChild(use);
    } else if (s.type === 'reviews') bar.appendChild(el('span', 'pg-sample-note', 'Add reviews from real customers in the editor.'));
    node.insertBefore(bar, node.children[1] || null);
    return node;
  }
  function section(s, site, d, opts, type) {
    if (!s._sample && (opts.preview || opts.owner) && emptySec(s, site)) { var smp = sampleSection(s, site, d, opts, type); if (smp) return smp; }
    var w, list;
    switch (s.type) {
      case 'about':
      case 'text':
        w = box(s);
        var t = s.text || (s.type === 'about' && !s.private ? site.about : '');
        if (!t) return placeholder(w, 'Write a few words in the editor.', opts);
        w.appendChild(paras(t));
        return w;
      case 'services':
        w = box(s);
        var items = (s.items || []).filter(function (x) { return x && (x.name || x.detail); });
        if (!items.length) return placeholder(w, 'Add services in the editor.', opts);
        list = el('ul', 'pg-cards');
        items.forEach(function (x) {
          var li = el('li', 'pg-card');
          var top = el('div', 'pg-card-top');
          top.appendChild(el('h3', null, x.name || ''));
          if (x.price) top.appendChild(el('span', 'pg-price', x.price));
          li.appendChild(top);
          if (x.detail) li.appendChild(el('p', null, x.detail));
          list.appendChild(li);
        });
        w.appendChild(list);
        return w;
      case 'hours':
        w = box(s);
        var rows = (s.rows || []).filter(function (r) { return r && r.day; });
        if (!rows.length) return placeholder(w, 'Add your hours in the editor.', opts);
        var tbl = el('table', 'pg-hours'), today = DAYS[(new Date().getDay() + 6) % 7];
        rows.forEach(function (r) {
          var tr = el('tr'); if (r.day === today) tr.className = 'is-today';
          tr.append(el('th', null, r.day), el('td', null, r.hours || 'Closed'));
          tbl.appendChild(tr);
        });
        w.appendChild(tbl);
        if (s.note) w.appendChild(el('p', 'pg-note', s.note));
        return w;
      case 'location':
        w = box(s);
        var spot = goodSpot(s.spot);
        if (!s.address && !spot) return placeholder(w, 'Add your address in the editor.', opts);
        if (s.address) w.appendChild(el('p', 'pg-address', s.address));
        if (spot) {
          var sm = el('div', 'pg-spot'); sm.dataset.lat = spot.lat; sm.dataset.lon = spot.lon; sm.dataset.mi = spot.mi; sm.setAttribute('role', 'img'); sm.setAttribute('aria-label', 'Map of my general area');
          w.append(sm, el('p', 'pg-spot-n', 'My general area, not an exact address'));
          if (!s.address) { if (s.note) w.appendChild(paras(s.note)); return w; }
        }
        if (s.note) w.appendChild(paras(s.note));
        var go = el('a', 'pg-btn', 'Get directions');
        go.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address); go.target = '_blank'; go.rel = 'noopener';
        w.appendChild(go);
        return w;
      case 'area':
        w = box(s);
        var towns = String(s.text || site.service_area || '').split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (!towns.length) return placeholder(w, 'List the towns you serve in the editor.', opts);
        list = el('ul', 'pg-chips');
        towns.forEach(function (x) { list.appendChild(el('li', null, x)); });
        w.appendChild(list);
        return w;
      case 'media':
        var combo = d._combo;
        w = combo ? box({ type: 'media', title: !s.title || s.title === 'Videos & pictures' ? 'Photos & videos' : s.title }, 'pg-sec-combo') : box(s);
        var media = (s.items || []).filter(function (m) { return m && m.path; });
        var grid = null;
        if (combo && (opts.photos || []).length) {
          var phs = opts.photos, pl = el('ul', 'pg-photos');
          phs.forEach(function (p, i) {
            var li = el('li'), b = el('button', 'pg-photo'); b.type = 'button';
            b.setAttribute('aria-label', 'Open photo ' + (i + 1) + ' of ' + phs.length);
            var img = el('img'); img.src = opts.photoUrl(p.path); img.alt = p.caption || ''; img.loading = 'lazy';
            b.appendChild(img); if (opts.onPhoto) b.addEventListener('click', function () { opts.onPhoto(i); });
            li.appendChild(b); pl.appendChild(li);
          });
          grid = el('div', 'pg-combo-grid'); grid.appendChild(pl); w.appendChild(grid);
          if (!media.length) return w;
        }
        if (!media.length) { w.classList.add('pg-media-empty'); return placeholder(w, combo ? 'Add photos, short videos and pictures here.' : 'Add short videos and pictures here.', { preview: opts.preview || opts.owner }); }
        list = el('ul', 'pg-media');
        media.forEach(function (m, i) {
          var li = el('li', 'pg-media-item'), src = opts.photoUrl(m.path), cap = String(m.caption || '').trim();
          li.dataset.path = m.path;
          var frame = el('div', 'pg-media-frame');
          if (m.kind === 'video') {
            var v = el('video'); v.src = src; v.controls = true; v.preload = 'metadata'; v.playsInline = true;
            if (cap) v.setAttribute('aria-label', cap);
            frame.appendChild(v);
          } else {
            var im = el('img'); im.src = src; im.alt = cap; im.loading = 'lazy'; frame.appendChild(im);
          }
          li.appendChild(frame);
          if (cap) li.appendChild(el('p', 'pg-media-cap', cap));
          list.appendChild(li);
        });
        (grid || w).appendChild(list);
        return w;
      case 'gallery':
        w = box(s);
        var ph = opts.photos || [];
        if (!ph.length) return placeholder(w, 'Add photos with “Photos & messages”.', opts);
        list = el('ul', 'pg-photos');
        ph.forEach(function (p, i) {
          var li = el('li'), b = el('button', 'pg-photo'); b.type = 'button';
          b.setAttribute('aria-label', 'Open photo ' + (i + 1) + ' of ' + ph.length);
          var img = el('img'); img.src = opts.photoUrl(p.path); img.alt = p.caption || ''; img.loading = 'lazy';
          b.appendChild(img); if (opts.onPhoto) b.addEventListener('click', function () { opts.onPhoto(i); });
          li.appendChild(b); list.appendChild(li);
        });
        w.appendChild(list);
        return w;
      case 'reviews':
        w = box(s);
        var rv = (s.items || []).filter(function (x) { return x && x.quote; });
        if (!rv.length) return placeholder(w, 'Add reviews from real clients in the editor.', opts);
        list = el('ul', 'pg-reviews');
        rv.forEach(function (x) {
          var li = el('li', 'pg-review');
          li.appendChild(el('blockquote', null, '“' + x.quote.replace(/^["“]|["”]$/g, '') + '”'));
          if (x.name) li.appendChild(el('p', 'pg-review-by', '— ' + x.name));
          list.appendChild(li);
        });
        w.appendChild(list);
        return w;
      case 'faq':
        w = box(s);
        var qa = (s.items || []).filter(function (x) { return x && x.q && x.a; });
        if (!qa.length) return placeholder(w, 'Add questions with answers in the editor.', opts);
        qa.forEach(function (x) {
          var det = el('details', 'pg-faq');
          det.append(el('summary', null, x.q), paras(x.a));
          w.appendChild(det);
        });
        return w;
      case 'links':
        w = box(s);
        var ln = (s.items || []).map(function (x) { return x && { label: x.label || x.url, url: ownTown(safeUrl(x.url), site) }; }).filter(function (x) { return x && x.url; });
        if (!ln.length) return placeholder(w, 'Add links in the editor.', opts);
        list = el('ul', 'pg-links');
        ln.forEach(function (x) {
          // Dec 31: the town page's link is a big card with that page behind it
          var own = BASE === 'mylocalcircle.us' && /^https:\/\/(www\.)?mylocalcircle\.us(\/\d{5})?\/?$/.test(x.url);
          var li = el('li', own ? 'pg-view-li' : ''), a = own ? viewCard('town', x.label, 'News, weather, events and more', '📍') : el('a', 'pg-btn pg-btn-ghost', x.label); a.href = x.url; a.target = '_blank'; a.rel = 'noopener nofollow';
          li.appendChild(a); list.appendChild(li);
        });
        w.appendChild(list);
        return w;
      case 'contact':
        w = box(s, 'pg-contact'); w.id = 'contact';
        if (s.intro) w.appendChild(el('p', 'pg-note', s.intro));
        var more = el('div', 'pg-formwrap');
        w.appendChild(more);
        w.appendChild(el('p', 'pg-chat-tip', 'Or chat live with the 💬 button in the corner.'));
        var f = el('form', 'pg-form'); f.noValidate = true;
        f.innerHTML = '<label>Your name<input name="name" maxlength="80" autocomplete="name" required></label>' +
          '<label>Email<input name="email" type="email" maxlength="120" autocomplete="email"></label>' +
          '<label>Phone (optional)<input name="phone" type="tel" maxlength="30" autocomplete="tel"></label>' +
          '<label class="pg-wide">Message<textarea name="message" maxlength="2000" rows="4" required data-novoice></textarea></label>' +
          '<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>' +
          '<div class="pg-wide pg-form-row"><button class="pg-btn" type="submit">Send message</button><span class="pg-hint" aria-live="polite"></span></div>';
        if (opts.onLead) f.addEventListener('submit', function (e) { e.preventDefault(); opts.onLead(f, site); });
        else f.addEventListener('submit', function (e) { e.preventDefault(); });
        more.appendChild(f);
        return w;
      case 'market':
      case 'sold':
      case 'weather':
      case 'happenings':
      case 'town':
      case 'articles':
      case 'panels':
      case 'booking':
      case 'mycal':
        w = box(s, 'pg-live'); if (s.type === 'booking') w.id = 'book';   // name.mylocalcircle.us/#book is the booking link
        // In My page, the owner sees which calendar is which (visitors just see the heading).
        if (s.type === 'booking' && opts.owner && w.querySelector('.pg-h2')) w.querySelector('.pg-h2').appendChild(el('span', 'pg-count', '(your public calendar)'));
        if (opts.extra && opts.extra[s.type]) { Promise.resolve().then(function () { opts.extra[s.type](w, site, s); }); return w; }
        return placeholder(w, s.type === 'sold' ? 'Homes you add with “Photos & messages” show here.' : s.type === 'town' ? 'Local headlines and events for your town show here.' : s.type === 'happenings' ? 'Farmers markets, events and sales near you show here.' : s.type === 'articles' ? 'Recent articles on ' + (TOPICS[s.topic] || 'your topic').toLowerCase() + ' show here.' : s.type === 'booking' ? 'Your open days and times show here.' : s.type === 'mycal' ? 'Your private calendar shows here.' : 'Shows on your published page.', opts);
    }
    return null;
  }

  root.PageKit = { TOPICS: TOPICS, LOOKS: LOOKS, AVATARS: AVATARS, avatarEl: avatarEl, BASE: BASE, TYPES: TYPES, PALETTES: PALETTES, FONTS: FONTS, LAYOUTS: LAYOUTS, SECTIONS: SECTIONS, DAYS: DAYS, TRADES: TRADES,
    template: template, starter: starter, emptySec: emptySec, tradeOf: tradeOf, wide: wide, COMPUTER_ONLY: COMPUTER_ONLY, normalize: normalize, render: render, safeUrl: safeUrl, el: el, viewCard: viewCard, goodSpot: goodSpot };
})(window);
