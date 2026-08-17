/**
 * News Feed Manager & Renderer
 */
import { api } from './api.js';

export class FeedManager {
  constructor(app) {
    this.app = app;
    this.container = document.getElementById('newsFeedContainer');
    this.emptyState = document.getElementById('emptyState');
    this.statusText = document.getElementById('feedStatusText');
    this.favoritesBadge = document.getElementById('favoritesBadge');
    
    this.currentCategory = 'all';
    this.currentSource = 'all';
    this.currentSort = 'newest';
    this.searchQuery = '';
    
    this.newsItems = [];
    this.bookmarkedIds = new Set(JSON.parse(localStorage.getItem('dobro_bookmarks') || '[]'));
    this.userReactions = JSON.parse(localStorage.getItem('dobro_reactions') || '{}');

    this.updateFavoritesBadge();
  }

  updateFavoritesBadge() {
    if (this.favoritesBadge) {
      this.favoritesBadge.textContent = this.bookmarkedIds.size;
    }
  }

  async loadFeed() {
    this.showSkeletons();
    this.statusText.textContent = 'Ищем добрые новости в сети...';

    let data;
    if (this.searchQuery) {
      data = await api.searchNews(this.searchQuery);
    } else {
      data = await api.getFeed({
        category: this.currentCategory,
        source: this.currentSource,
        sort: this.currentSort
      });
    }

    let items = data.news || [];

    // Filter by bookmarks if in favorites tab
    if (this.currentCategory === 'favorites') {
      items = items.filter(n => this.bookmarkedIds.has(n.id));
    }

    this.newsItems = items;
    this.render();

    if (this.searchQuery) {
      this.statusText.textContent = `Найдено ${items.length} добрых новостей по запросу «${this.searchQuery}»`;
    } else if (this.currentCategory === 'favorites') {
      this.statusText.textContent = `В вашей коллекции ${items.length} сохраненных историй`;
    } else {
      this.statusText.textContent = `Показано ${items.length} светлых историй из открытых источников`;
    }
  }

  showSkeletons() {
    this.emptyState.style.display = 'none';
    this.container.innerHTML = `
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
    `;
  }

  render() {
    if (!this.newsItems || this.newsItems.length === 0) {
      this.container.innerHTML = '';
      this.emptyState.style.display = 'flex';
      return;
    }

    this.emptyState.style.display = 'none';
    this.container.innerHTML = this.newsItems.map(item => this.createCardHTML(item)).join('');
    this.bindCardEvents();
  }

  formatTime(dateStr) {
    try {
      const date = new Date(dateStr);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 5) return 'Только что';
      if (diffMins < 60) return `${diffMins} мин назад`;
      if (diffHours < 24) return `${diffHours} ч назад`;
      if (diffDays === 1) return 'Вчера';
      return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    } catch (e) {
      return 'Недавно';
    }
  }

  createCardHTML(item) {
    const isBookmarked = this.bookmarkedIds.has(item.id);
    const itemReactions = this.userReactions[item.id] || {};
    const r = item.reactions || { heart: 12, sun: 8, clap: 5, star: 7 };

    const heartCount = (r.heart || 0) + (itemReactions.heart ? 1 : 0);
    const sunCount = (r.sun || 0) + (itemReactions.sun ? 1 : 0);
    const clapCount = (r.clap || 0) + (itemReactions.clap ? 1 : 0);
    const starCount = (r.star || 0) + (itemReactions.star ? 1 : 0);

    return `
      <article class="news-card" data-id="${item.id}">
        
        <!-- Top Image & Badges -->
        <div class="card-image-wrapper" data-action="open-modal">
          <img src="${item.image || 'https://images.unsplash.com/photo-1511497584788-87676104235f?w=800'}" alt="${this.escapeHtml(item.title)}" class="card-img" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=800'">
          <span class="card-cat-badge">${item.categoryName || '✨ Добро'}</span>
          <span class="card-source-pill">${item.source || 'Сеть'}</span>
        </div>

        <!-- Body -->
        <div class="card-body">
          <div class="card-meta">
            <span class="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              ${this.formatTime(item.pubDate)}
            </span>
            <span class="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
              ${item.readingTime || '2 мин'}
            </span>
          </div>

          <h2 class="card-title" data-action="open-modal">${this.escapeHtml(item.title)}</h2>
          <p class="card-summary">${this.escapeHtml(item.summary || '')}</p>

          <!-- Footer with Reactions & Actions -->
          <div class="card-footer">
            
            <div class="reactions-bar">
              <button class="reaction-btn ${itemReactions.heart ? 'reacted' : ''}" data-reaction="heart" data-emoji="❤️" title="Согрело сердце">
                ❤️ <span class="react-count">${heartCount}</span>
              </button>
              <button class="reaction-btn ${itemReactions.sun ? 'reacted' : ''}" data-reaction="sun" data-emoji="☀️" title="Подарило улыбку">
                ☀️ <span class="react-count">${sunCount}</span>
              </button>
              <button class="reaction-btn ${itemReactions.clap ? 'reacted' : ''}" data-reaction="clap" data-emoji="👏" title="Молодцы!">
                👏 <span class="react-count">${clapCount}</span>
              </button>
              <button class="reaction-btn ${itemReactions.star ? 'reacted' : ''}" data-reaction="star" data-emoji="🌟" title="Вдохновило">
                🌟 <span class="react-count">${starCount}</span>
              </button>
            </div>

            <div class="card-bottom-actions">
              <span class="read-more-link" data-action="open-modal">
                Читать подробнее →
              </span>
              
              <div class="icon-action-group">
                <button class="icon-tool-btn bookmark-btn ${isBookmarked ? 'bookmarked' : ''}" data-action="bookmark" title="${isBookmarked ? 'Удалить из избранного' : 'Сохранить в избранное'}">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="${isBookmarked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
                </button>
                <button class="icon-tool-btn share-btn" data-action="share" title="Поделиться добром">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                </button>
              </div>
            </div>

          </div>
        </div>
      </article>
    `;
  }

  bindCardEvents() {
    this.container.querySelectorAll('.news-card').forEach(card => {
      const id = card.dataset.id;
      const item = this.newsItems.find(n => n.id === id);
      if (!item) return;

      // Open Modal on title/image/read-more
      card.querySelectorAll('[data-action="open-modal"]').forEach(el => {
        el.addEventListener('click', () => this.openStoryModal(item));
      });

      // Reaction clicks
      card.querySelectorAll('.reaction-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const reactionType = btn.dataset.reaction;
          const emoji = btn.dataset.emoji;
          this.handleReaction(item, reactionType, btn, emoji, e);
        });
      });

      // Bookmark
      const bookmarkBtn = card.querySelector('[data-action="bookmark"]');
      if (bookmarkBtn) {
        bookmarkBtn.addEventListener('click', () => this.toggleBookmark(item, bookmarkBtn));
      }

      // Share
      const shareBtn = card.querySelector('[data-action="share"]');
      if (shareBtn) {
        shareBtn.addEventListener('click', () => this.shareStory(item));
      }

      // Automatic on-the-fly translation check for any leftover English text
      const hasEnglish = (item.title && (item.title.match(/[a-zA-Z]/g) || []).length > item.title.length * 0.35);
      if (hasEnglish) {
        api.translateText(item.title).then(translated => {
          if (translated && translated !== item.title) {
            item.title = translated;
            const titleEl = card.querySelector('.card-title');
            if (titleEl) titleEl.textContent = translated;
          }
        });
        if (item.summary) {
          api.translateText(item.summary).then(translated => {
            if (translated && translated !== item.summary) {
              item.summary = translated;
              const summaryEl = card.querySelector('.card-summary');
              if (summaryEl) summaryEl.textContent = translated;
            }
          });
        }
      }
    });
  }

  handleReaction(item, type, btn, emoji, event) {
    if (!this.userReactions[item.id]) {
      this.userReactions[item.id] = {};
    }

    const current = !!this.userReactions[item.id][type];
    this.userReactions[item.id][type] = !current;
    localStorage.setItem('dobro_reactions', JSON.stringify(this.userReactions));

    const countEl = btn.querySelector('.react-count');
    const baseCount = (item.reactions && item.reactions[type]) || 10;
    const newCount = baseCount + (this.userReactions[item.id][type] ? 1 : 0);

    countEl.textContent = newCount;
    btn.classList.toggle('reacted', this.userReactions[item.id][type]);

    if (!current) {
      // Spawn floating sparks
      this.spawnParticle(event.clientX, event.clientY, emoji);
      this.app.toast(`Спасибо за вашу реакцию ${emoji}! Добро возвращается.`);
      this.app.incrementSmiles();
    }
  }

  toggleBookmark(item, btn) {
    const has = this.bookmarkedIds.has(item.id);
    if (has) {
      this.bookmarkedIds.delete(item.id);
      btn.classList.remove('bookmarked');
      btn.querySelector('svg').setAttribute('fill', 'none');
      this.app.toast('Удалено из избранного');
      if (this.currentCategory === 'favorites') {
        this.loadFeed();
      }
    } else {
      this.bookmarkedIds.add(item.id);
      btn.classList.add('bookmarked');
      btn.querySelector('svg').setAttribute('fill', 'currentColor');
      this.app.toast('💖 Сохранено в избранное');
    }
    localStorage.setItem('dobro_bookmarks', JSON.stringify([...this.bookmarkedIds]));
    this.updateFavoritesBadge();
  }

  async shareStory(item) {
    const text = `${item.title} — Читайте на ДоброЛенте`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: item.title,
          text: item.summary,
          url: item.link && item.link !== '#' ? item.link : window.location.href
        });
        this.app.toast('✨ Спасибо, что делитесь добром!');
        return;
      } catch (err) {}
    }

    // Fallback: copy link/title to clipboard
    try {
      await navigator.clipboard.writeText(`${item.title}\n\n${item.summary}\n\nИсточник: ${item.source}`);
      this.app.toast('📋 Текст новости скопирован в буфер обмена!');
    } catch (e) {
      this.app.toast('✨ Поделитесь этой новостью с близкими!');
    }
  }

  openStoryModal(item) {
    const modal = document.getElementById('storyModal');
    const modalBody = document.getElementById('storyModalBody');

    const isBookmarked = this.bookmarkedIds.has(item.id);

    modalBody.innerHTML = `
      <img src="${item.image || 'https://images.unsplash.com/photo-1511497584788-87676104235f?w=800'}" alt="${this.escapeHtml(item.title)}" class="story-modal-img" onerror="this.src='https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=800'">
      
      <div class="story-modal-content-inner">
        <span class="story-modal-cat-pill">${item.categoryName || '✨ Добрая весть'}</span>
        
        <h1 class="story-modal-title">${this.escapeHtml(item.title)}</h1>

        <div class="story-modal-meta">
          <span>🕒 ${this.formatTime(item.pubDate)}</span>
          <span>⏱️ ${item.readingTime || '2 мин чтения'}</span>
          <span>📰 Источник: <strong>${item.source || 'Открытые источники'}</strong></span>
        </div>

        <div class="story-modal-text">
          <p>${this.escapeHtml(item.summary || '')}</p>
        </div>

        <div class="story-modal-highlight-box">
          <strong>💡 Почему это важно:</strong>
          Позитивные новости и взаимная забота укрепляют веру в людей, улучшают здоровье и вдохновляют на собственные добрые поступки.
        </div>

        <div class="story-modal-footer">
          ${item.link && item.link !== '#' ? `
            <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="action-btn primary-btn">
              Читать первоисточник в сети ↗
            </a>
          ` : `
            <span class="brand-badge">✨ История ДоброЛенты</span>
          `}
          
          <button class="action-btn secondary-btn" id="modalShareBtn">
            Поделиться добром 🕊️
          </button>
        </div>
      </div>
    `;

    document.getElementById('modalShareBtn')?.addEventListener('click', () => {
      this.shareStory(item);
    });

    modal.style.display = 'flex';
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  spawnParticle(x, y, emoji) {
    const layer = document.getElementById('particleLayer');
    if (!layer) return;

    for (let i = 0; i < 4; i++) {
      const p = document.createElement('div');
      p.className = 'floating-particle';
      p.textContent = emoji;
      p.style.left = `${x + (Math.random() * 40 - 20)}px`;
      p.style.top = `${y + (Math.random() * 20 - 10)}px`;
      p.style.setProperty('--drift-x', `${(Math.random() - 0.5) * 80}px`);
      p.style.setProperty('--rot', `${(Math.random() - 0.5) * 60}deg`);

      layer.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }

  escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>"']/g, m => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[m]);
  }
}
