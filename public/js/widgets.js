/**
 * Interactive Sidebar & Mood Booster Widgets
 */

const KINDNESS_TASKS = [
  'Отправьте теплое сообщение человеку, с которым давно не общались, и пожелайте ему хорошего дня.',
  'Сделайте искренний комплимент коллеге, соседу или бариста.',
  'Покормите бездомных котиков или насыпьте семечек в птичью кормушку.',
  'Оставьте душевную записку со словами поддержки в книге или на рабочем столе.',
  'Позвоните родителям или бабушке/дедушке просто так, чтобы узнать как их дела.',
  'Поблагодарите курьера или водителя такси с доброй улыбкой.',
  'Поддержите местный благотворительный фонд или приют для животных даже символической суммой.',
  'Сделайте что-то приятное для себя: выпейте любимый чай в тишине и похвалите себя за всё.',
  'Полейте цветы в подъезде или на улице возле дома.',
  'Поделитесь доброй статьей из нашей ленты с тем, кому сейчас нужна поддержка.'
];

const DAILY_AFFIRMATIONS = [
  '«Каждое маленькое доброе дело меняет чей-то целый мир к лучшему.»',
  '«В мире всегда есть место добру и свету — стоит лишь обратить на них внимание.»',
  '«Улыбка — это единственный язык, который понимают абсолютно все живые существа.»',
  '«Теплота одного человеческого сердца способна согреть сотни других.»',
  '«Сегодня прекрасный день, чтобы подарить кому-то повод улыбнуться.»',
  '«Природа исцеляет, а доброта объединяет весь мир.»'
];

export class WidgetsManager {
  constructor(app) {
    this.app = app;
    this.questIndex = parseInt(localStorage.getItem('dobro_quest_idx') || '0', 10);
    this.karmaPoints = parseInt(localStorage.getItem('dobro_karma') || '0', 10);
    this.completedCount = parseInt(localStorage.getItem('dobro_completed_quests') || '0', 10);

    this.initQuest();
    this.initAffirmation();
  }

  initQuest() {
    this.taskEl = document.getElementById('questTaskText');
    this.levelBadge = document.getElementById('questKarmaLevel');
    this.progressText = document.getElementById('questProgressText');
    this.progressFill = document.getElementById('questProgressFill');
    this.completeBtn = document.getElementById('completeQuestBtn');
    this.nextBtn = document.getElementById('nextQuestBtn');

    this.renderQuest();

    this.completeBtn?.addEventListener('click', () => this.completeQuest());
    this.nextBtn?.addEventListener('click', () => this.nextQuest());
  }

  renderQuest() {
    if (this.taskEl) {
      this.taskEl.textContent = `«${KINDNESS_TASKS[this.questIndex % KINDNESS_TASKS.length]}»`;
    }

    const currentLevel = Math.floor(this.karmaPoints / 50) + 1;
    const levelIcons = ['🌱', '🌿', '🌻', '🌳', '🌟', '👑'];
    const icon = levelIcons[Math.min(currentLevel - 1, levelIcons.length - 1)];

    if (this.levelBadge) {
      this.levelBadge.textContent = `Уровень ${currentLevel} ${icon} (${this.karmaPoints} кармы)`;
    }

    const inLevelProgress = this.karmaPoints % 50;
    if (this.progressText) {
      this.progressText.textContent = `${inLevelProgress} / 50 XP`;
    }
    if (this.progressFill) {
      this.progressFill.style.width = `${(inLevelProgress / 50) * 100}%`;
    }
  }

  completeQuest() {
    this.karmaPoints += 10;
    this.completedCount += 1;
    localStorage.setItem('dobro_karma', this.karmaPoints);
    localStorage.setItem('dobro_completed_quests', this.completedCount);

    this.app.toast('🎉 Квест выполнен! +10 очков кармы начислено. Спасибо за добрый поступок!');
    this.app.incrementSmiles(5);

    // Next quest
    this.questIndex = (this.questIndex + 1) % KINDNESS_TASKS.length;
    localStorage.setItem('dobro_quest_idx', this.questIndex);
    this.renderQuest();
  }

  nextQuest() {
    this.questIndex = (this.questIndex + 1) % KINDNESS_TASKS.length;
    localStorage.setItem('dobro_quest_idx', this.questIndex);
    this.renderQuest();
    this.app.toast('✨ Новое доброе задание выбрано');
  }

  initAffirmation() {
    const textEl = document.getElementById('dailyAffirmationText');
    if (!textEl) return;

    // Pick random affirmation or cycle
    const idx = Math.floor(Math.random() * DAILY_AFFIRMATIONS.length);
    textEl.textContent = DAILY_AFFIRMATIONS[idx];

    textEl.addEventListener('click', () => {
      const nextIdx = Math.floor(Math.random() * DAILY_AFFIRMATIONS.length);
      textEl.textContent = DAILY_AFFIRMATIONS[nextIdx];
      this.app.toast('✨ Новая мысль для души');
    });
  }
}
