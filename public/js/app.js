/**
 * ДоброЛента — Main Application Bootstrap
 */
import { FeedManager } from './feed.js';
import { WidgetsManager } from './widgets.js';
import { soundscapes } from './audio.js';
import { api } from './api.js';

class App {
  constructor() {
    this.feed = null;
    this.widgets = null;
    this.currentTheme = localStorage.getItem('dobro_theme') || 'warm';
    this.totalSmiles = 12480;

    this.init();
  }

  async init() {
    // Apply saved theme
    this.applyTheme(this.currentTheme);

    // Init managers
    this.feed = new FeedManager(this);
    this.widgets = new WidgetsManager(this);

    // Bind all global UI interactions
    this.bindSearchEvents();
    this.bindCategoryEvents();
    this.bindToolbarEvents();
    this.bindHeaderActions();
    this.bindModals();
    this.bindSoundscapes();

    // Initial feed load
    await this.feed.loadFeed();
    this.fetchAppStats();
  }

  // --- Theme Management ---
  applyTheme(theme) {
    this.currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('dobro_theme', theme);

    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
      if (theme === 'warm') {
        themeBtn.title = 'Тема: Дневной свет (нажмите для смены на закат)';
      } else if (theme === 'sunset') {
        themeBtn.title = 'Тема: Закатный уют (нажмите для смены на ночь)';
      } else {
        themeBtn.title = 'Тема: Звездная ночь (нажмите для смены на светлую)';
      }
    }
  }

  toggleTheme() {
    const cycle = { warm: 'sunset', sunset: 'night', night: 'warm' };
    const next = cycle[this.currentTheme] || 'warm';
    this.applyTheme(next);
    this.toast(`Тема переключена: ${next === 'warm' ? '☀️ Дневной свет' : next === 'sunset' ? '🌅 Закатный уют' : '🌙 Звездная ночь'}`);
  }

  // --- Search Input Events with Debounce ---
  bindSearchEvents() {
    const searchInput = document.getElementById('searchInput');
    const clearBtn = document.getElementById('clearSearchBtn');
    let debounceTimer;

    searchInput?.addEventListener('input', (e) => {
      const query = e.target.value.trim();
      clearBtn.style.display = query ? 'flex' : 'none';

      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        this.feed.searchQuery = query;
        this.feed.loadFeed();
      }, 400);
    });

    clearBtn?.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.style.display = 'none';
      this.feed.searchQuery = '';
      this.feed.loadFeed();
      searchInput.focus();
    });
  }

  // --- Category Nav Pills ---
  bindCategoryEvents() {
    const pills = document.querySelectorAll('.cat-pill');
    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');

        this.feed.currentCategory = pill.dataset.category;
        this.feed.loadFeed();
      });
    });

    document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
      const searchInput = document.getElementById('searchInput');
      if (searchInput) searchInput.value = '';
      const clearBtn = document.getElementById('clearSearchBtn');
      if (clearBtn) clearBtn.style.display = 'none';

      this.feed.searchQuery = '';
      this.feed.currentCategory = 'all';
      this.feed.currentSource = 'all';

      pills.forEach(p => p.classList.toggle('active', p.dataset.category === 'all'));
      const sourceSelect = document.getElementById('sourceSelect');
      if (sourceSelect) sourceSelect.value = 'all';

      this.feed.loadFeed();
    });
  }

  // --- Toolbar Filter & Sort Events ---
  bindToolbarEvents() {
    const sourceSelect = document.getElementById('sourceSelect');
    const sortSelect = document.getElementById('sortSelect');

    sourceSelect?.addEventListener('change', (e) => {
      this.feed.currentSource = e.target.value;
      this.feed.loadFeed();
    });

    sortSelect?.addEventListener('change', (e) => {
      this.feed.currentSort = e.target.value;
      this.feed.loadFeed();
    });
  }

  // --- Header Action Buttons ---
  bindHeaderActions() {
    // Brand click scrolls to top and resets
    document.getElementById('brandLogoIcon')?.parentElement.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Refresh feed
    const refreshBtn = document.getElementById('refreshFeedBtn');
    refreshBtn?.addEventListener('click', async () => {
      refreshBtn.querySelector('svg').style.animation = 'spinSlow 1s linear infinite';
      this.toast('🔄 Ищем свежие добрые вести по всем веб-источникам...');
      await api.refreshFeed();
      await this.feed.loadFeed();
      refreshBtn.querySelector('svg').style.animation = 'none';
      this.toast('✨ Лента добрых новостей обновлена!');
    });

    // Theme toggle
    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      this.toggleTheme();
    });
  }

  // --- Modals (Story View & Submit Form) ---
  bindModals() {
    const storyModal = document.getElementById('storyModal');
    const submitModal = document.getElementById('submitModal');

    // Close Story Modal
    document.getElementById('closeStoryModalBtn')?.addEventListener('click', () => {
      storyModal.style.display = 'none';
      document.body.style.overflow = '';
    });

    // Close on backdrop click
    [storyModal, submitModal].forEach(modal => {
      modal?.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.style.display = 'none';
          document.body.style.overflow = '';
        }
      });
    });

    // Close on ESC
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        storyModal.style.display = 'none';
        submitModal.style.display = 'none';
        document.body.style.overflow = '';
      }
    });

    // Open Submit Modal
    const openSubmit = () => {
      submitModal.style.display = 'flex';
      submitModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    };

    document.getElementById('openSubmitModalBtn')?.addEventListener('click', openSubmit);
    document.getElementById('sidebarSubmitBtn')?.addEventListener('click', openSubmit);

    document.getElementById('closeSubmitModalBtn')?.addEventListener('click', () => {
      submitModal.style.display = 'none';
      document.body.style.overflow = '';
    });

    document.getElementById('cancelSubmitBtn')?.addEventListener('click', () => {
      submitModal.style.display = 'none';
      document.body.style.overflow = '';
    });

    // Submit Story Form Handler
    const submitForm = document.getElementById('communityStoryForm');
    submitForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('storyTitleInput').value.trim();
      const summary = document.getElementById('storySummaryInput').value.trim();
      const author = document.getElementById('storyAuthorInput').value.trim();
      const category = document.getElementById('storyCategorySelect').value;
      const image = document.getElementById('storyImageInput').value.trim();

      if (!title || !summary) {
        this.toast('⚠️ Пожалуйста, заполните заголовок и текст истории');
        return;
      }

      try {
        await api.submitCommunityStory({ title, summary, author, category, image });
        this.toast('🎉 Ваша добрая история успешно опубликована в ленту!');
        submitModal.style.display = 'none';
        document.body.style.overflow = '';
        submitForm.reset();
        await this.feed.loadFeed();
      } catch (err) {
        this.toast(`⚠️ ${err.message}`);
      }
    });
  }

  // --- Soundscapes Player ---
  bindSoundscapes() {
    const masterToggle = document.getElementById('soundMasterToggle');
    const stateLabel = document.getElementById('soundStateLabel');
    const trackBtns = document.querySelectorAll('.sound-track-btn');
    const volumeSlider = document.getElementById('soundVolumeSlider');

    let currentTrack = 'birds';

    trackBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const sound = btn.dataset.sound;
        trackBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTrack = sound;

        soundscapes.playSound(sound);
        masterToggle.classList.add('active');
        stateLabel.textContent = 'Вкл';
        this.toast(`🎧 Звуковой фон: ${btn.querySelector('.sound-track-name').textContent}`);
      });
    });

    masterToggle?.addEventListener('click', () => {
      if (soundscapes.isPlaying) {
        soundscapes.stopCurrent();
        masterToggle.classList.remove('active');
        stateLabel.textContent = 'Выкл';
        trackBtns.forEach(b => b.classList.remove('active'));
        this.toast('🔇 Звуки уюта выключены');
      } else {
        const activeBtn = document.querySelector(`.sound-track-btn[data-sound="${currentTrack}"]`) || trackBtns[0];
        activeBtn.classList.add('active');
        soundscapes.playSound(currentTrack);
        masterToggle.classList.add('active');
        stateLabel.textContent = 'Вкл';
        this.toast(`🎧 Включено: ${activeBtn.querySelector('.sound-track-name').textContent}`);
      }
    });

    volumeSlider?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10) / 100;
      soundscapes.setVolume(val);
    });
  }

  // --- Toast Notifications ---
  toast(message, duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-out');
      setTimeout(() => toast.remove(), 250);
    }, duration);
  }

  // --- Live Smiles & Stats ---
  async fetchAppStats() {
    const data = await api.getStats();
    if (data && data.success) {
      this.totalSmiles = data.totalSmiles || this.totalSmiles;
      const smilesEl = document.getElementById('smilesCounter');
      const storiesEl = document.getElementById('storiesCount');
      if (smilesEl) smilesEl.textContent = `${this.totalSmiles.toLocaleString('ru-RU')}+`;
      if (storiesEl) storiesEl.textContent = `${data.totalNews}+`;
    }
  }

  incrementSmiles(amount = 1) {
    this.totalSmiles += amount;
    const smilesEl = document.getElementById('smilesCounter');
    if (smilesEl) {
      smilesEl.textContent = `${this.totalSmiles.toLocaleString('ru-RU')}+`;
    }
  }
}

// Start app on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
