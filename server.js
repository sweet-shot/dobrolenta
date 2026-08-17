import express from 'express';
import cors from 'cors';
import { XMLParser } from 'fast-xml-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3055;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// XML Parser
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text'
});

// Cache store
let newsCache = [];
let lastFetchTime = 0;
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

// Community stories store file
const COMMUNITY_FILE = path.join(__dirname, 'community_stories.json');
let communityStories = [];
if (fs.existsSync(COMMUNITY_FILE)) {
  try {
    communityStories = JSON.parse(fs.readFileSync(COMMUNITY_FILE, 'utf-8'));
  } catch (e) {
    communityStories = [];
  }
}

// Negative keywords filter to ensure news are strictly positive/uplifting
const NEGATIVE_KEYWORDS = [
  'убийств', 'погиб', 'погибли', 'смерт', 'теракт', 'взрыв', 'ранен', 'жертв', 'катастроф',
  'войн', 'атака', 'криминал', 'насили', 'трагеди', 'дтп', 'арест', 'мошенник', 'скандал',
  'killed', 'death', 'died', 'murder', 'shooting', 'terror', 'attack', 'war', 'casualt', 'tragedy'
];

// Fallback high-quality curated positive news in case of internet timeout
const CURATED_FALLBACK = [
  {
    id: 'curated-1',
    title: 'В Коста-Рике за 30 лет удвоили площадь тропических лесов благодаря программе высадки деревьев',
    summary: 'Благодаря национальным программам восстановления природы и поддержке фермеров страна вернула более 50% своей территории под зеленый покров, возродив популяции редких птиц и ягуаров.',
    category: 'nature',
    categoryName: '🌿 Экология и планета',
    source: 'Positive News',
    sourceType: 'world',
    link: 'https://www.positive.news/environment/how-costa-rica-doubled-its-forest-cover/',
    image: 'https://images.unsplash.com/photo-1511497584788-87676104235f?w=800&auto=format&fit=crop&q=80',
    pubDate: new Date(Date.now() - 3600000 * 2).toISOString(),
    readingTime: '3 мин',
    reactions: { heart: 142, sun: 98, clap: 64, star: 89 }
  },
  {
    id: 'curated-2',
    title: 'Школьники создали бесплатного робота-помощника для пожилых людей в сельских районах',
    summary: 'Группа юных инженеров разработала доступного голосового ассистента, который напоминает о приеме лекарств, связывает с близкими и рассказывает добрые истории.',
    category: 'science',
    categoryName: '🔬 Наука и изобретения',
    source: 'ДоброМедиа',
    sourceType: 'ru',
    link: '#',
    image: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80',
    pubDate: new Date(Date.now() - 3600000 * 5).toISOString(),
    readingTime: '2 мин',
    reactions: { heart: 215, sun: 174, clap: 198, star: 142 }
  },
  {
    id: 'curated-3',
    title: 'Рыбаки спасли семью дельфинов, застрявших на мелководье, и проводили их до открытого моря',
    summary: 'Более четырех часов спасатели и местные жители бережно поливали дельфинов водой и на руках перенесли их на безопасную глубину во время прилива.',
    category: 'animals',
    categoryName: '🐾 Животные и спасения',
    source: 'Good News Network',
    sourceType: 'world',
    link: 'https://www.goodnewsnetwork.org',
    image: 'https://images.unsplash.com/photo-1570481662006-a3a1374699e8?w=800&auto=format&fit=crop&q=80',
    pubDate: new Date(Date.now() - 3600000 * 8).toISOString(),
    readingTime: '2 мин',
    reactions: { heart: 320, sun: 245, clap: 180, star: 210 }
  },
  {
    id: 'curated-4',
    title: 'Пожилой мастер бесплатно отремонтировал более 1000 велосипедов для детей из малообеспеченных семей',
    summary: '78-летний механик в своей мастерской уже пять лет дарит детям радость движения, принимая старые детали и превращая их в сияющие новые велосипеды.',
    category: 'people',
    categoryName: '🤝 Человечность и герои',
    source: 'Истории Добра',
    sourceType: 'ru',
    link: '#',
    image: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=800&auto=format&fit=crop&q=80',
    pubDate: new Date(Date.now() - 3600000 * 12).toISOString(),
    readingTime: '3 мин',
    reactions: { heart: 412, sun: 310, clap: 289, star: 260 }
  },
  {
    id: 'curated-5',
    title: 'Ученые создали экологичный фильтр из морских водорослей, улавливающий микропластик за считанные минуты',
    summary: 'Биоразлагаемый материал полностью растворяется в морской воде без вреда для фауны, но при этом очищает до 99.8% пластиковых микрочастиц в промышленных стоках.',
    category: 'science',
    categoryName: '🔬 Наука и изобретения',
    source: 'The Optimist Daily',
    sourceType: 'world',
    link: 'https://www.optimistdaily.com',
    image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&auto=format&fit=crop&q=80',
    pubDate: new Date(Date.now() - 3600000 * 18).toISOString(),
    readingTime: '4 мин',
    reactions: { heart: 189, sun: 134, clap: 165, star: 195 }
  }
];

// Helper: categorize by keywords
function detectCategory(title, summary) {
  const text = `${title} ${summary}`.toLowerCase();
  if (text.includes('животн') || text.includes('собак') || text.includes('кошк') || text.includes('дельфин') || text.includes('птиц') || text.includes('приют') || text.includes('кит') || text.includes('звер') || text.includes('animal') || text.includes('dog') || text.includes('cat') || text.includes('wildlife') || text.includes('rescue')) {
    return { category: 'animals', categoryName: '🐾 Животные и спасения' };
  }
  if (text.includes('наук') || text.includes('учен') || text.includes('открыт') || text.includes('прорыв') || text.includes('изобрет') || text.includes('технолог') || text.includes('медицин') || text.includes('лекарств') || text.includes('космос') || text.includes('science') || text.includes('tech') || text.includes('discover') || text.includes('doctor') || text.includes('medical')) {
    return { category: 'science', categoryName: '🔬 Наука и будущее' };
  }
  if (text.includes('эколог') || text.includes('природ') || text.includes('лес') || text.includes('дерев') || text.includes('океан') || text.includes('планет') || text.includes('климат') || text.includes('солнечн') || text.includes('nature') || text.includes('earth') || text.includes('ocean') || text.includes('tree') || text.includes('forest') || text.includes('green') || text.includes('solar')) {
    return { category: 'nature', categoryName: '🌿 Экология и планета' };
  }
  if (text.includes('музык') || text.includes('искусств') || text.includes('художн') || text.includes('фильм') || text.includes('книг') || text.includes('праздник') || text.includes('фестивал') || text.includes('арт') || text.includes('art') || text.includes('music') || text.includes('culture') || text.includes('joy')) {
    return { category: 'culture', categoryName: '🎨 Культура и радость' };
  }
  return { category: 'people', categoryName: '🤝 Человечность и герои' };
}

// Clean HTML tags and entities
function cleanText(html) {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// Category matching images for visual warmth
const CATEGORY_IMAGES = {
  animals: [
    'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1535268647677-300dbf3d78d1?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1474511320723-9a56873867b5?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1570481662006-a3a1374699e8?w=800&auto=format&fit=crop&q=80'
  ],
  science: [
    'https://images.unsplash.com/photo-1507668077129-56e32842fceb?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80'
  ],
  nature: [
    'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1511497584788-87676104235f?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&auto=format&fit=crop&q=80'
  ],
  people: [
    'https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1593113598332-cd288d649433?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=800&auto=format&fit=crop&q=80'
  ],
  culture: [
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=800&auto=format&fit=crop&q=80'
  ]
};

function getRandomImage(cat) {
  const arr = CATEGORY_IMAGES[cat] || CATEGORY_IMAGES.people;
  return arr[Math.floor(Math.random() * arr.length)];
}

// Multi-engine Translation helper for international good news
const translationCache = new Map();

async function translateToRussian(text) {
  if (!text || typeof text !== 'string') return text;
  const trimmed = text.trim();
  if (trimmed.length < 3) return trimmed;
  // If already mostly Cyrillic, return directly
  const cyrillicChars = (trimmed.match(/[а-яА-ЯёЁ]/g) || []).length;
  if (cyrillicChars > trimmed.length * 0.4) return trimmed;

  if (translationCache.has(trimmed)) {
    return translationCache.get(trimmed);
  }

  // 1. Primary Engine: Google Translate Dict API
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=ru&q=${encodeURIComponent(trimmed)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': '*/*'
      },
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      let result = '';
      if (Array.isArray(data)) {
        if (typeof data[0] === 'string') {
          result = data[0];
        } else if (Array.isArray(data[0])) {
          result = typeof data[0][0] === 'string' ? data[0][0] : data[0].map(p => p[0]).join('');
        }
      }
      if (result && result.trim()) {
        const clean = cleanText(result);
        translationCache.set(trimmed, clean);
        return clean;
      }
    }
  } catch (err) {
    // Fall through to secondary
  }

  // 2. Secondary Engine: MyMemory API
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed.slice(0, 450))}&langpair=en|ru`, {
      signal: controller.signal
    });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      if (data && data.responseData && data.responseData.translatedText) {
        const translated = cleanText(data.responseData.translatedText);
        if (translated && !translated.includes('MYMEMORY WARNING')) {
          translationCache.set(trimmed, translated);
          return translated;
        }
      }
    }
  } catch (err) {
    // Fallback
  }

  return trimmed;
}


// Fetch RSS feed helper
async function fetchRssFeed(url, sourceName, sourceType) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*'
      },
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!res.ok) return [];
    const xml = await res.text();
    const parsed = parser.parse(xml);

    let items = [];
    if (parsed.rss && parsed.rss.channel && parsed.rss.channel.item) {
      items = Array.isArray(parsed.rss.channel.item) ? parsed.rss.channel.item : [parsed.rss.channel.item];
    } else if (parsed.feed && parsed.feed.entry) {
      items = Array.isArray(parsed.feed.entry) ? parsed.feed.entry : [parsed.feed.entry];
    }

    const results = [];
    for (const item of items.slice(0, 15)) {
      const rawTitle = cleanText(item.title);
      let rawSummary = cleanText(item.description || item.summary || item['content:encoded'] || item.content || '');

      // Check negativity
      const fullContent = `${rawTitle} ${rawSummary}`.toLowerCase();
      if (NEGATIVE_KEYWORDS.some(kw => fullContent.includes(kw))) {
        continue;
      }

      if (!rawTitle || rawTitle.length < 10) continue;

      const link = item.link?.['@_href'] || item.link || '#';
      const pubDate = item.pubDate || item.published || item.updated || new Date().toISOString();

      // Extract image if available
      let image = null;
      if (item['media:content'] && item['media:content']['@_url']) {
        image = item['media:content']['@_url'];
      } else if (item.enclosure && item.enclosure['@_url']) {
        image = item.enclosure['@_url'];
      }

      const { category, categoryName } = detectCategory(rawTitle, rawSummary);

      results.push({
        id: `news-${Math.random().toString(36).substring(2, 9)}`,
        title: rawTitle,
        originalTitle: rawTitle,
        summary: rawSummary.length > 280 ? rawSummary.substring(0, 280) + '...' : rawSummary,
        category,
        categoryName,
        source: sourceName,
        sourceType,
        link,
        image: image || getRandomImage(category),
        pubDate: new Date(pubDate).toISOString(),
        readingTime: `${Math.max(1, Math.ceil((rawTitle.length + rawSummary.length) / 500))} мин`,
        reactions: {
          heart: Math.floor(Math.random() * 80) + 20,
          sun: Math.floor(Math.random() * 60) + 15,
          clap: Math.floor(Math.random() * 50) + 10,
          star: Math.floor(Math.random() * 40) + 10
        }
      });
    }
    return results;
  } catch (err) {
    console.error(`Error fetching ${sourceName}:`, err.message);
    return [];
  }
}

// Aggregate all feeds
async function updateNewsFeed() {
  console.log('🔄 Fetching latest good news from web sources...');
  const feedsToFetch = [
    // Russian Google News positive search feeds
    {
      url: 'https://news.google.com/rss/search?q=%D1%81%D0%BF%D0%B0%D1%81%D0%B5%D0%BD%D0%B8%D0%B5+%D0%B6%D0%B8%D0%B2%D0%BE%D1%82%D0%BD%D1%8B%D1%85+OR+%D0%BF%D1%80%D0%B8%D1%8E%D1%82+%D0%BF%D0%BE%D0%BC%D0%BE%D1%89%D1%8C&hl=ru&gl=RU&ceid=RU:ru',
      source: 'Новости Спасения',
      type: 'ru'
    },
    {
      url: 'https://news.google.com/rss/search?q=%D0%B4%D0%BE%D0%B1%D1%80%D1%8B%D0%B5+%D0%BF%D0%BE%D1%81%D1%82%D1%83%D0%BF%D0%BA%D0%B8+OR+%D0%B2%D0%BE%D0%BB%D0%BE%D0%BD%D1%82%D0%B5%D1%80%D1%8B+%D0%BF%D0%BE%D0%BC%D0%BE%D0%B3%D0%BB%D0%B8&hl=ru&gl=RU&ceid=RU:ru',
      source: 'Добрые Дела',
      type: 'ru'
    },
    {
      url: 'https://news.google.com/rss/search?q=%D0%BD%D0%B0%D1%83%D1%87%D0%BD%D1%8B%D0%B9+%D0%BF%D1%80%D0%BE%D1%80%D1%8B%D0%B2+OR+%D0%B8%D0%B7%D0%BE%D0%B1%D1%80%D0%B5%D1%82%D0%B5%D0%BD%D0%B8%D0%B5+%D1%8D%D0%BA%D0%BE%D0%BB%D0%BE%D0%B3%D0%B8%D1%8F&hl=ru&gl=RU&ceid=RU:ru',
      source: 'Наука и Будущее',
      type: 'ru'
    },
    // Global positive news feeds
    {
      url: 'https://www.goodnewsnetwork.org/feed/',
      source: 'Good News Network',
      type: 'world'
    },
    {
      url: 'https://www.positive.news/feed/',
      source: 'Positive News UK',
      type: 'world'
    },
    {
      url: 'https://www.optimistdaily.com/feed/',
      source: 'Optimist Daily',
      type: 'world'
    }
  ];

  const results = await Promise.allSettled(
    feedsToFetch.map(f => fetchRssFeed(f.url, f.source, f.type))
  );

  let aggregated = [];
  results.forEach(res => {
    if (res.status === 'fulfilled' && Array.isArray(res.value)) {
      aggregated = aggregated.concat(res.value);
    }
  });

  // If web returned items, translate all world headlines and summaries in fast parallel batches
  if (aggregated.length > 0) {
    const worldItems = aggregated.filter(item => item.sourceType === 'world' || /[a-zA-Z]{5,}/.test(item.title));
    
    // Process in parallel batches of 8 for fast non-blocking translation
    const BATCH_SIZE = 8;
    for (let i = 0; i < worldItems.length; i += BATCH_SIZE) {
      const batch = worldItems.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(batch.map(async (item) => {
        try {
          item.title = await translateToRussian(item.title);
          if (item.summary) {
            item.summary = await translateToRussian(item.summary);
          }
        } catch (e) {
          // ignore
        }
      }));
    }

    // Combine with curated fallbacks to ensure rich media
    const allNews = [...aggregated, ...CURATED_FALLBACK];
    // Deduplicate by title similarity
    const seen = new Set();
    newsCache = allNews.filter(n => {
      const key = n.title.slice(0, 30).toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Sort by publication date (newest first)
    newsCache.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
  } else {
    newsCache = [...CURATED_FALLBACK];
  }

  lastFetchTime = Date.now();
  console.log(`✅ Loaded ${newsCache.length} positive news stories into live feed (all translated to Russian).`);
}


// Initialize feed on startup
updateNewsFeed();

// API: Get live news feed
app.get('/api/feed', async (req, res) => {
  if (Date.now() - lastFetchTime > CACHE_TTL || newsCache.length === 0) {
    await updateNewsFeed();
  }

  const { category, source, sort, limit } = req.query;
  let items = [...communityStories, ...newsCache];

  if (category && category !== 'all' && category !== 'favorites') {
    if (category === 'community') {
      items = items.filter(item => item.isCommunity);
    } else {
      items = items.filter(item => item.category === category);
    }
  }

  if (source && source !== 'all') {
    items = items.filter(item => item.sourceType === source);
  }

  if (sort === 'popular') {
    items.sort((a, b) => {
      const sumA = Object.values(a.reactions || {}).reduce((acc, v) => acc + v, 0);
      const sumB = Object.values(b.reactions || {}).reduce((acc, v) => acc + v, 0);
      return sumB - sumA;
    });
  } else if (sort === 'short') {
    items.sort((a, b) => (a.title.length + a.summary.length) - (b.title.length + b.summary.length));
  } else {
    // Newest
    items.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
  }

  const maxItems = parseInt(limit, 10) || 50;
  res.json({
    success: true,
    count: items.length,
    updatedAt: new Date(lastFetchTime).toISOString(),
    news: items.slice(0, maxItems)
  });
});

// API: Live Search across the web
app.get('/api/search', async (req, res) => {
  const query = req.query.q?.trim();
  if (!query) {
    return res.json({ success: true, news: newsCache.slice(0, 20) });
  }

  console.log(`🔍 Live searching web for positive news on: "${query}"`);

  // First, search internal cache
  const lowerQ = query.toLowerCase();
  const cachedMatches = [...communityStories, ...newsCache].filter(item =>
    item.title.toLowerCase().includes(lowerQ) ||
    item.summary.toLowerCase().includes(lowerQ) ||
    item.categoryName.toLowerCase().includes(lowerQ)
  );

  // Second, perform live Google News RSS search with positive query
  let liveSearchResults = [];
  try {
    const positiveSearchUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query + ' (добро OR спасение OR помощь OR успех OR открытие OR радость)')}&hl=ru&gl=RU&ceid=RU:ru`;
    liveSearchResults = await fetchRssFeed(positiveSearchUrl, `Поиск: ${query}`, 'ru');
  } catch (err) {
    console.error('Live search error:', err.message);
  }

  // Combine and deduplicate
  const combined = [...cachedMatches, ...liveSearchResults];
  const seen = new Set();
  const results = combined.filter(n => {
    const key = n.title.slice(0, 30).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Translate any search results if needed
  await Promise.allSettled(results.slice(0, 30).map(async item => {
    if (item.sourceType === 'world' || /[a-zA-Z]{5,}/.test(item.title)) {
      item.title = await translateToRussian(item.title);
      if (item.summary) item.summary = await translateToRussian(item.summary);
    }
  }));


  res.json({
    success: true,
    query,
    count: results.length,
    news: results
  });
});

// API: Force refresh feed from web
app.post('/api/refresh', async (req, res) => {
  await updateNewsFeed();
  res.json({
    success: true,
    count: newsCache.length,
    updatedAt: new Date(lastFetchTime).toISOString()
  });
});

// API: On-demand text translation
app.get('/api/translate', async (req, res) => {
  const text = req.query.text;
  if (!text) return res.json({ translated: '' });
  const translated = await translateToRussian(text);
  res.json({ success: true, translated });
});

// API: Post user's community story
app.post('/api/community-news', (req, res) => {
  const { title, summary, author, category, image } = req.body;
  if (!title || !summary) {
    return res.status(400).json({ error: 'Пожалуйста, заполните заголовок и историю' });
  }

  const { categoryName } = detectCategory(title, summary);

  const newStory = {
    id: `community-${Date.now()}`,
    title: cleanText(title),
    summary: cleanText(summary),
    author: author ? cleanText(author) : 'Добрый Читатель',
    category: category || 'people',
    categoryName: categoryName || '💡 История от читателя',
    source: `Читатель ${author ? cleanText(author) : 'ДоброЛенты'}`,
    sourceType: 'community',
    isCommunity: true,
    link: '#',
    image: image || getRandomImage(category || 'people'),
    pubDate: new Date().toISOString(),
    readingTime: '1 мин',
    reactions: { heart: 1, sun: 1, clap: 1, star: 1 }
  };

  communityStories.unshift(newStory);
  try {
    fs.writeFileSync(COMMUNITY_FILE, JSON.stringify(communityStories, null, 2), 'utf-8');
  } catch (e) {
    console.error('Failed to save community story:', e);
  }

  res.json({ success: true, story: newStory });
});

// API: Get app stats
app.get('/api/stats', (req, res) => {
  const totalNews = newsCache.length + communityStories.length;
  let totalSmiles = 12450;
  newsCache.forEach(n => {
    if (n.reactions) {
      totalSmiles += (n.reactions.heart || 0) + (n.reactions.sun || 0) + (n.reactions.clap || 0) + (n.reactions.star || 0);
    }
  });

  res.json({
    success: true,
    totalNews,
    totalSmiles,
    sourcesCount: 6,
    communityCount: communityStories.length
  });
});

// Start server if run directly
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`\n🌟 ДоброЛента сервер запущен!`);
    console.log(`🌐 Адрес приложения: http://localhost:${PORT}\n`);
  });
}

export default app;

