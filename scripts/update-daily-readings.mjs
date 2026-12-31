import fs from 'node:fs/promises';
import path from 'node:path';

const OUTPUT_PATH = path.resolve(process.cwd(), 'data/daily-readings.json');
const API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const MODELS = process.env.GEMINI_MODEL
  ? [process.env.GEMINI_MODEL.trim()]
  : ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.0-flash', 'gemini-2.5-flash'];

const FEEDS = [
  {
    topic: '科技',
    level: '考研英二 · 科技',
    urls: [
      { source: 'BBC Technology', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
      { source: 'NPR Technology', url: 'https://feeds.npr.org/1019/rss.xml' },
    ],
  },
  {
    topic: '商业',
    level: '考研英二 · 商业',
    urls: [
      { source: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
      { source: 'NPR Business', url: 'https://feeds.npr.org/1006/rss.xml' },
    ],
  },
  {
    topic: '科学',
    level: '考研英二 · 科学',
    urls: [
      { source: 'BBC Science', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
      { source: 'The Guardian Science', url: 'https://www.theguardian.com/science/rss' },
    ],
  },
];

function beijingDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function decodeXml(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeXml(m[1]) : '';
}

function parseRssItems(xml, source) {
  const items = [];
  const matches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of matches) {
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    const description = extractTag(block, 'description');
    const pubDate = extractTag(block, 'pubDate');
    if (!title || !link || !link.startsWith('http')) continue;
    if (/\/videos?\//i.test(link) || /^watch:/i.test(title)) continue;
    if (description.length < 30) continue;
    items.push({ title, url: link, description, pubDate, source });
  }
  return items;
}

async function fetchText(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'StudyDeskDailyBot/1.0 (+https://shi-yitm.github.io)',
        Accept: 'application/rss+xml, application/xml, text/xml, */*',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function readPreviousUrls() {
  try {
    const raw = await fs.readFile(OUTPUT_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return new Set((parsed.articles || []).map((a) => a.url));
  } catch {
    return new Set();
  }
}

async function pickCandidates(previousUrls) {
  const selected = [];
  const usedUrls = new Set();

  for (const group of FEEDS) {
    let picked = null;
    for (const feed of group.urls) {
      try {
        const xml = await fetchText(feed.url);
        const items = parseRssItems(xml, feed.source);
        picked =
          items.find((i) => !previousUrls.has(i.url) && !usedUrls.has(i.url)) ||
          items.find((i) => !usedUrls.has(i.url));
        if (picked) break;
      } catch (err) {
        console.warn(`[RSS] Failed ${feed.source}: ${err.message}`);
      }
    }
    if (picked) {
      usedUrls.add(picked.url);
      selected.push({ ...picked, topic: group.topic, level: group.level });
    }
  }

  if (selected.length === 0) {
    throw new Error('Could not fetch any candidate articles from RSS feeds.');
  }
  return selected;
}

function buildPrompt(candidates) {
  const itemsText = candidates
    .map(
      (c, i) =>
        `[${i + 1}] Topic: ${c.topic}\nSource: ${c.source}\nOriginal Title: ${c.title}\nOriginal Brief: ${c.description}\nURL: ${c.url}`,
    )
    .join('\n\n');

  return `You are an experienced Chinese postgraduate entrance exam (考研英语二 / Kaoyan English II) reading editor.
Rewrite each of the ${candidates.length} real news items below into an engaging, well-structured English reading passage suitable for Kaoyan English II preparation.

Requirements for EACH article:
1. Length: 300 to 400 English words, structured into 4 or 5 clear paragraphs separated by "\\n\\n".
2. Difficulty & Style: Upper-intermediate academic-journalistic prose (CET-6 / Kaoyan English II level). Mix concise sentences with moderate complex sentences and logical transitions (e.g., however, meanwhile, consequently, in contrast).
3. Grounding: Stay strictly faithful to the facts in the original title and brief. You may add general background context and analytical commentary on broader implications, but NEVER invent fake statistics, fake quotes, or fake people.
4. "title": Clear, natural English headline (max 95 characters).
5. "summary": One concise Chinese sentence summarizing the article (25 to 48 Chinese characters).
6. "keywords": Array of 5 useful Kaoyan vocabulary words or phrases that actually appear in your passage, each with "word" and concise Chinese "meaning".

Return ONLY valid JSON matching this exact schema:
{
  "articles": [
    {
      "index": 1,
      "title": "...",
      "summary": "...",
      "passage": "Paragraph 1...\\n\\nParagraph 2...",
      "keywords": [
        { "word": "...", "meaning": "..." }
      ]
    }
  ]
}

Source news items:
${itemsText}`;
}

async function callGeminiOnce(endpoint, headers, prompt) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.55,
        responseMimeType: 'application/json',
      },
    }),
  });
  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}: ${text.slice(0, 320)}`);
    err.status = res.status;
    throw err;
  }
  const data = JSON.parse(text);
  const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson) throw new Error('Empty response text from Gemini');
  return JSON.parse(rawJson.replace(/^```json\s*|\s*```$/g, '').trim());
}

async function discoverFlashModels() {
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      headers: { 'x-goog-api-key': API_KEY },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter((name) => /flash/i.test(name) && !/embedding|tts|image|audio|live|thinking/i.test(name))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

async function generateAdaptedArticles(candidates) {
  const prompt = buildPrompt(candidates);
  const errors = [];
  const tried = new Set();

  async function tryModels(list) {
    for (const model of list) {
      if (!model || tried.has(model)) continue;
      tried.add(model);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const headers = { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY };
      try {
        console.log(`[Gemini] Trying ${model}...`);
        const parsed = await callGeminiOnce(url, headers, prompt);
        if (Array.isArray(parsed?.articles) && parsed.articles.length > 0) {
          console.log(`[Gemini] Succeeded via ${model}`);
          return { model, articles: parsed.articles };
        }
        throw new Error('Response JSON missing articles array');
      } catch (err) {
        console.warn(`[Gemini] ${model} failed: ${err.message}`);
        errors.push(`${model}: ${err.message}`);
      }
    }
    return null;
  }

  const firstPass = await tryModels(MODELS);
  if (firstPass) return firstPass;

  const discovered = await discoverFlashModels();
  if (discovered.length > 0) {
    console.log(`[Gemini] Auto-discovered fallback models: ${discovered.join(', ')}`);
    const secondPass = await tryModels(discovered);
    if (secondPass) return secondPass;
  }

  throw new Error(`All Gemini models failed:\n${errors.join('\n')}`);
}

function wordCount(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

async function main() {
  if (!API_KEY) {
    throw new Error('Missing GEMINI_API_KEY environment variable.');
  }

  const today = beijingDateString();
  const previousUrls = await readPreviousUrls();
  const candidates = await pickCandidates(previousUrls);
  console.log(`[RSS] Selected ${candidates.length} candidates for ${today}`);

  const { model, articles: generated } = await generateAdaptedArticles(candidates);

  const normalized = [];
  candidates.forEach((candidate, idx) => {
    const match =
      generated.find((g) => Number(g.index) === idx + 1) || generated[idx];
    if (!match) return;
    const title = String(match.title || candidate.title).trim();
    const summary = String(match.summary || '').trim();
    const passage = String(match.passage || '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const wc = wordCount(passage);
    if (wc < 150) {
      console.warn(`[Validate] Skipping article ${idx + 1}: too short (${wc} words)`);
      return;
    }
    const keywords = Array.isArray(match.keywords)
      ? match.keywords
          .filter((k) => k && k.word && k.meaning)
          .slice(0, 6)
          .map((k) => ({
            word: String(k.word).trim(),
            meaning: String(k.meaning).trim(),
          }))
      : [];

    normalized.push({
      id: `daily-${today}-${idx + 1}`,
      title,
      url: candidate.url,
      source: candidate.source,
      publishedAt: today,
      level: candidate.level,
      summary,
      passage,
      keywords,
      isDaily: true,
      read: false,
    });
  });

  if (normalized.length === 0) {
    throw new Error('No valid articles passed validation.');
  }

  const payload = {
    date: today,
    updatedAt: new Date().toISOString(),
    model,
    articles: normalized,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[Done] Wrote ${normalized.length} daily articles to data/daily-readings.json`);
}

main().catch((err) => {
  console.error('[Fatal]', err);
  process.exit(1);
});
