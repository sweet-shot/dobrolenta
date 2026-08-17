/**
 * Client API for Good News Feed & Search
 */

export const api = {
  // Fetch live feed with optional filters
  async getFeed({ category = 'all', source = 'all', sort = 'newest', limit = 40 } = {}) {
    try {
      const params = new URLSearchParams({ category, source, sort, limit });
      const res = await fetch(`/api/feed?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.warn('API fetch feed failed, using fallback:', err.message);
      return { success: false, news: [] };
    }
  },

  // Live search across web and cached news
  async searchNews(query) {
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.warn('API search failed:', err.message);
      return { success: false, news: [] };
    }
  },

  // Force refresh news from web sources
  async refreshFeed() {
    try {
      const res = await fetch('/api/refresh', { method: 'POST' });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.warn('API refresh failed:', err.message);
      return { success: false };
    }
  },

  // Submit reader's community story
  async submitCommunityStory(data) {
    try {
      const res = await fetch('/api/community-news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Ошибка при сохранении истории');
      }
      return await res.json();
    } catch (err) {
      throw err;
    }
  },

  // Translate text to Russian
  async translateText(text) {
    if (!text) return '';
    try {
      const res = await fetch(`/api/translate?text=${encodeURIComponent(text)}`);
      if (res.ok) {
        const json = await res.json();
        return json.translated || text;
      }
    } catch (e) {}
    return text;
  },

  // Get statistics
  async getStats() {
    try {
      const res = await fetch('/api/stats');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      return { success: false };
    }
  }
};

