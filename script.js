// 1. DOM ELEMENTS
const tabsEl = document.getElementById("levels");
const contentEl = document.getElementById("story-container");
const tooltipEl = document.getElementById("tooltip");
const flashcardContainer = document.getElementById("flashcard-container");
const clearFlashcardsBtn = document.getElementById("clear-flashcards");
let currentLevel = 1;
let activeWord = null;

// Pagination Variables
let currentPage = 1;
const storiesPerPage = 10;

// STORY LOADING: each story is its own file, for example hsk1/one-cat-three-homes.js
const STORY_LIST = window.STORY_LIST || {};
const storyCache = new Map();   // stories that are already loaded
let openRequest = 0;            // lets a late download be ignored if the reader has moved on

function levelFolder(level) { return Number(level) === 7 ? "free-reading" : `hsk${level}`; }

// Every story file calls loadStory({...})
window.loadStory = (story) => { document.currentScript._story = story; };

function fetchStory(level, file) {
    const path = `${levelFolder(level)}/${file}`;
    if (storyCache.has(path)) return Promise.resolve(storyCache.get(path));
    return new Promise((resolve, reject) => {
        const el = document.createElement("script");
        el.src = path;
        el.onload = () => {
            el.remove();
            if (!el._story) { reject(new Error(`${path} has a mistake in it`)); return; }
            storyCache.set(path, el._story);
            resolve(el._story);
        };
        el.onerror = () => { el.remove(); reject(new Error(`${path} was not found`)); };
        document.body.appendChild(el);
    });
}

async function openStory(level, file, chapterIndex = null) {
    const request = ++openRequest;
    hideTooltip();
    contentEl.classList.remove("grid-mode");
    contentEl.innerHTML = `<p style="color: var(--text-light); text-align: center; margin: 20px 0;">Loading story...</p>`;
    try {
        const book = await fetchStory(level, file);
        if (request !== openRequest) return;
        if (chapterIndex !== null && book.chapters[chapterIndex]) renderBook(book, file, chapterIndex);
        else renderChaptersList(book, file);
    } catch (error) {
        console.error(error);
        if (request !== openRequest) return;
        contentEl.innerHTML = `<button class="btn-back" data-action="back-to-books">← Back to Books</button>
            <p style="color: var(--text-light); text-align: center; margin: 20px 0;">This story could not be loaded. Please check your connection and try again.</p>`;
    }
}

function setLevel(level) {
    currentLevel = Number(level);
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', Number(t.dataset.level) === currentLevel));
}

// 2. INITIALIZATION (Tabs)
const tabColors = ['#22c55e', '#84cc16', '#eab308', '#f97316', '#ef4444', '#b91c1c', '#f59e0b'];
for (let i = 1; i <= 7; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `tab ${i === 1 ? 'active' : ''}`;
    btn.textContent = i === 7 ? "Free Reading" : `HSK ${i}`;
    btn.style.setProperty('--tab-color', tabColors[i-1]);
    btn.dataset.level = i;
    btn.onclick = () => {
        setLevel(i);
        currentPage = 1; // Reset page when switching levels
        renderStoriesList();
    };
    tabsEl.appendChild(btn);
}

// 3. RENDER FUNCTIONS
function renderStoriesList() {
    openRequest++;
    hideTooltip();
    if (typeof stopFullStory === 'function') stopFullStory();
    contentEl.innerHTML = "";
    
    contentEl.classList.add("grid-mode"); 

    document.getElementById("audio-player").style.display = "none";
    const resumeBtn = document.getElementById("resume-btn");
    if (resumeBtn) resumeBtn.remove();

    const levelStories = STORY_LIST[currentLevel] || [];
    if (levelStories.length === 0) {
        contentEl.innerHTML = `<p style="color: #64748b; text-align: center; margin-top: 20px; grid-column: 1 / -1;">No books here yet.</p>`;
        return;
    }

    // PAGINATION LOGIC
    const totalPages = Math.ceil(levelStories.length / storiesPerPage);
    const startIndex = (currentPage - 1) * storiesPerPage;
    const endIndex = startIndex + storiesPerPage;
    const storiesToDisplay = levelStories.slice(startIndex, endIndex);

    storiesToDisplay.forEach((book, index) => {
        const item = document.createElement("div");
        item.className = "story-item";
        item.style.animationDelay = `${index * 0.05}s`;

        item.innerHTML = `
            <div>
                <h3>📖 ${book.title}</h3>
                <p style="font-size: 14px; color: var(--text-light); margin-top: 8px; line-height: 1.5;">${book.description}</p>
            </div>
            <div style="margin-top: 15px;">
                <span style="font-size: 12px; color: var(--primary); font-weight: bold; background: rgba(79, 70, 229, 0.1); padding: 4px 8px; border-radius: 6px;">Chapters: ${book.chapters}</span>
            </div>
        `;
        item.dataset.action = "open-book";
        item._file = book.file;
        contentEl.appendChild(item);
    });

    // RENDER PAGINATION BUTTONS & DROPDOWN
    if (totalPages > 1) {
        const paginationContainer = document.createElement("div");
        paginationContainer.className = "pagination-container";
        
        // Generate options for the dropdown
        let pageOptions = "";
        for (let i = 1; i <= totalPages; i++) {
            pageOptions += `<option value="${i}" ${i === currentPage ? 'selected' : ''}>Page ${i} of ${totalPages}</option>`;
        }

        paginationContainer.innerHTML = `
            <button class="pagination-btn" id="btn-prev-page" ${currentPage === 1 ? 'disabled' : ''}>
                ← Previous
            </button>
            <select class="page-select" id="page-select">
                ${pageOptions}
            </select>
            <button class="pagination-btn" id="btn-next-page" ${currentPage === totalPages ? 'disabled' : ''}>
                Next →
            </button>
        `;
        
        contentEl.appendChild(paginationContainer);

        // Add event listeners for pagination
        const btnPrev = document.getElementById("btn-prev-page");
        const btnNext = document.getElementById("btn-next-page");
        const pageSelect = document.getElementById("page-select");

        if (btnPrev) {
            btnPrev.addEventListener("click", () => {
                if (currentPage > 1) {
                    currentPage--;
                    renderStoriesList();
                    scrollToTop();
                }
            });
        }

        if (btnNext) {
            btnNext.addEventListener("click", () => {
                if (currentPage < totalPages) {
                    currentPage++;
                    renderStoriesList();
                    scrollToTop();
                }
            });
        }

        if (pageSelect) {
            pageSelect.addEventListener("change", (e) => {
                currentPage = parseInt(e.target.value);
                renderStoriesList();
                scrollToTop();
            });
        }
    }
}

function scrollToTop() {
    const yOffset = -20; 
    const y = contentEl.getBoundingClientRect().top + window.pageYOffset + yOffset;
    window.scrollTo({ top: y, behavior: 'smooth' });
}

function renderChaptersList(book, file) {
    hideTooltip();
    contentEl.innerHTML = "";
    contentEl.classList.remove("grid-mode"); 

    if (typeof stopFullStory === 'function') stopFullStory();
    document.getElementById("audio-player").style.display = "none";
    
    const backBtn = document.createElement("button");
    backBtn.className = "btn-back"; backBtn.textContent = "← Back to Books"; backBtn.dataset.action = "back-to-books";
    contentEl.appendChild(backBtn);

    const title = document.createElement("h2");
    title.style.margin = "10px 0 20px 0"; title.textContent = book.title;
    contentEl.appendChild(title);

    book.chapters.forEach((chapter, index) => {
        const item = document.createElement("div");
        item.className = "chapter-item";
        item.innerHTML = `<h3>${chapter.title}</h3>`;
        item.dataset.action = "open-chapter";
        item._bookData = book; item._file = file; item._chapterIndex = index;
        contentEl.appendChild(item);
    });
}

// BOOK PAGE: the whole book on one page, chapter after chapter
let bookPage = null;   // the open book: { file, book, sections, current }

// "第一章：热茶 (Chapter 1: Warm Tea)" -> number "第一章", name "热茶", english "Chapter 1: Warm Tea"
function splitChapterTitle(chapter) {
    const match = chapter.title.match(/^(.*?)\s*[(（]([^()（）]*)[)）]\s*$/);
    const chinese = match ? match[1] : chapter.title;
    const parts = chinese.match(/^(第[^：:\s]{1,4}章)[：:\s]+(.+)$/);
    return {
        number: parts ? parts[1] : "",
        name: parts ? parts[2] : chinese,
        english: chapter.translation || (match ? match[2] : "")
    };
}

function makeWord(w) {
    const container = document.createElement("span");
    container.className = "word-container";
    const charSpan = document.createElement("span");
    charSpan.className = "word"; charSpan.textContent = w.w;
    container.appendChild(charSpan);
    if (w.p && w.e) {
        charSpan.dataset.pinyin = w.p; charSpan.dataset.meaning = w.e;
        const pinyinSpan = document.createElement("span");
        pinyinSpan.className = "pinyin-text"; pinyinSpan.textContent = w.p;
        container.appendChild(pinyinSpan);
    }
    return container;
}

function makeSentence(sentence) {
    const block = document.createElement("div");
    block.className = "sentence-block";
    const line = document.createElement("div");
    line.className = "sentence-line";

    // Keep punctuation on the same line as the word it belongs to
    let group = null, waitingForWord = false;
    sentence.words.forEach(w => {
        const opening = /^[“‘「『《（(【]+$/.test(w.w);
        const closing = !opening && !w.p && /^[^\p{L}\p{N}]+$/u.test(w.w);
        if (!group || (!closing && !waitingForWord)) {
            group = document.createElement("span");
            group.className = "word-group";
            line.appendChild(group);
        }
        group.appendChild(makeWord(w));
        waitingForWord = opening;
    });

    block.appendChild(line);
    const translation = document.createElement("span");
    translation.className = "sentence-translation"; translation.textContent = sentence.en;
    block.appendChild(translation);
    return block;
}

function backToChaptersButton(book, file) {
    const btn = document.createElement("button");
    btn.className = "btn-back"; btn.textContent = "← Chapters List"; btn.dataset.action = "back-to-chapters";
    btn._bookData = book; btn._file = file;
    return btn;
}

function renderBook(book, file, chapterIndex) {
    hideTooltip();
    stopFullStory();
    contentEl.innerHTML = "";
    contentEl.classList.remove("grid-mode");
    contentEl.appendChild(backToChaptersButton(book, file));

    const sections = book.chapters.map(chapter => {
        const section = document.createElement("section");
        section.className = "book-chapter";
        const { number, name, english } = splitChapterTitle(chapter);
        const addLine = (tag, className, text) => {
            if (!text) return;
            const el = document.createElement(tag);
            el.className = className; el.textContent = text;
            section.appendChild(el);
        };
        addLine("div", "chapter-number", number);
        addLine("h2", "chapter-name", name);
        addLine("p", "chapter-sub", [chapter.pinyin, english].filter(Boolean).join(" — "));
        let paragraph = null;
        chapter.sentences.forEach(s => {
            // "join: true" in a story file: this sentence continues the paragraph before it
            if (!s.join || !paragraph) {
                paragraph = document.createElement("div");
                paragraph.className = "book-paragraph";
                section.appendChild(paragraph);
            }
            paragraph.appendChild(makeSentence(s));
        });
        contentEl.appendChild(section);
        return section;
    });
    contentEl.appendChild(backToChaptersButton(book, file));

    bookPage = { file, book, sections, current: -1 };
    playerPanel.style.display = "flex";
    if (chapterIndex > 0) sections[chapterIndex].scrollIntoView();
    else contentEl.scrollIntoView();
    setCurrentChapter(chapterIndex);
}

// Remembers the chapter being read, for "Continue" and for the Play button
function setCurrentChapter(index) {
    if (!bookPage || index === bookPage.current) return;
    bookPage.current = index;
    saveProgress(currentLevel, bookPage.file, index, bookPage.book.chapters[index].title);
}
let scrollCheckWaiting = false;
window.addEventListener("scroll", () => {
    if (scrollCheckWaiting) return;
    scrollCheckWaiting = true;
    requestAnimationFrame(() => {
        scrollCheckWaiting = false;
        if (!bookPage || !bookPage.sections[0].isConnected) return;
        let index = 0;
        bookPage.sections.forEach((section, i) => { if (section.getBoundingClientRect().top < window.innerHeight * 0.4) index = i; });
        setCurrentChapter(index);
    });
}, { passive: true });

// 4. TOOLTIP & AUDIO
function getTone(pinyin) {
    if (!pinyin) return 5; 
    const numMatch = pinyin.match(/[1-4]/); if (numMatch) return parseInt(numMatch[0]);
    if (/[āēīōūǖĀĒĪŌŪǕ]/.test(pinyin)) return 1; if (/[áéíóúǘÁÉÍÓÚǗ]/.test(pinyin)) return 2;
    if (/[ǎěǐǒǔǚǍĚǏǑǓǙ]/.test(pinyin)) return 3; if (/[àèìòùǜÀÈÌÒÙǛ]/.test(pinyin)) return 4;
    return 5;
}

function showTooltip(wordEl) {
    const text = wordEl.textContent;
    // Use the pinyin written in the story, so the tooltip always matches the text
    const pinyinHtml = wordEl.dataset.pinyin.split(" ").map(py => `<span class="tone-${getTone(py)}">${py}</span>`).join(" ");

    tooltipEl.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap: 10px;">
            <div style="text-align: left;">
                <span class="pinyin" style="display:flex; gap:4px; justify-content:center;">${pinyinHtml}</span>
                <span>${wordEl.dataset.meaning}</span>
            </div>
            <button class="btn-save-flashcard" data-char="${text}" data-pinyin="${wordEl.dataset.pinyin}" data-meaning="${wordEl.dataset.meaning}" title="Save to Flashcards">+</button>
        </div>
    `;
    tooltipEl.style.display = "block";
    const rect = wordEl.getBoundingClientRect();
    tooltipEl.style.left = `${rect.left + window.scrollX + (rect.width / 2) - (tooltipEl.offsetWidth / 2)}px`;
    tooltipEl.style.top = `${rect.top + window.scrollY - tooltipEl.offsetHeight - 8}px`;
    if (activeWord) activeWord.classList.remove("active");
    activeWord = wordEl; wordEl.classList.add("active");
}

function hideTooltip() {
    tooltipEl.style.display = "none";
    if (activeWord) { activeWord.classList.remove("active"); activeWord = null; }
}

function chineseVoice() {
    return window.speechSynthesis.getVoices().find(v => /^zh[-_]CN/i.test(v.lang));
}
function playAudio(text) {
    stopFullStory();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    const voice = chineseVoice();
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
}

// 5. EVENT DELEGATION
contentEl.addEventListener("click", (event) => {
    const wordEl = event.target.closest(".word");
    if (wordEl && wordEl.dataset.pinyin) {
        event.stopPropagation(); showTooltip(wordEl);
        playAudio(wordEl.textContent);
        return;
    }
    const sentenceBlock = event.target.closest(".sentence-block");
    if (sentenceBlock) { sentenceBlock.classList.toggle("show-translation"); return; }

    const actionTarget = event.target.closest("[data-action]");
    if (actionTarget) {
        const action = actionTarget.dataset.action;
        if (action === "open-book") openStory(currentLevel, actionTarget._file);
        else if (action === "open-chapter") renderBook(actionTarget._bookData, actionTarget._file, actionTarget._chapterIndex);
        else if (action === "back-to-books") renderStoriesList();
        else if (action === "back-to-chapters") renderChaptersList(actionTarget._bookData, actionTarget._file);
    }
});

document.addEventListener("click", (event) => {
    if (!event.target.closest("#story-container") && !event.target.closest(".tooltip")) hideTooltip();
    if (event.target.classList.contains("btn-save-flashcard")) {
        const btn = event.target;
        saveFlashcard(btn.dataset.char, btn.dataset.pinyin, btn.dataset.meaning);
        btn.textContent = "✓"; setTimeout(() => { btn.textContent = "+"; }, 1000);
    }
    const card = event.target.closest(".flashcard");
    if (card) card.classList.toggle("flipped");
});
window.addEventListener("resize", hideTooltip);

// 6. PROGRESS SAVING
// The story's file name is saved, so adding or moving stories never breaks "Continue"
function saveProgress(level, file, chapterIndex, chapterTitle) { localStorage.setItem("hskProgress", JSON.stringify({ level, file, chapterIndex, chapterTitle })); }
function checkForProgress() {
    const saved = localStorage.getItem("hskProgress"); if (!saved) return;
    try {
        const progress = JSON.parse(saved);
        const known = (STORY_LIST[progress.level] || []).some(book => book.file === progress.file);
        if (!known) return;
        const resumeBtn = document.createElement("div");
        resumeBtn.className = "resume-banner";
        resumeBtn.innerHTML = `<span>👋 Welcome back! You were reading <b>${progress.chapterTitle}</b>.</span><button class="btn-resume">Continue</button>`;
        contentEl.prepend(resumeBtn);
        resumeBtn.querySelector("button").addEventListener("click", () => {
            setLevel(progress.level);
            currentPage = 1;
            openStory(progress.level, progress.file, progress.chapterIndex);
        });
    } catch (e) { console.error(e); }
}

// 7. FLASHCARDS
function getFlashcards() { return JSON.parse(localStorage.getItem("hskFlashcards")) || []; }
function saveFlashcard(char, pinyin, meaning) {
    const cards = getFlashcards();
    if (!cards.some(c => c.char === char)) {
        cards.push({ char, pinyin, meaning });
        localStorage.setItem("hskFlashcards", JSON.stringify(cards));
        renderFlashcards();
    }
}
function renderFlashcards() {
    const cards = getFlashcards();
    flashcardContainer.innerHTML = "";
    if (cards.length === 0) { flashcardContainer.innerHTML = `<p style="color: var(--text-light); font-size: 14px;">No flashcards saved yet. Click a word and press "+" to save it!</p>`; return; }
    cards.forEach(card => {
        const cardEl = document.createElement("div");
        cardEl.className = "flashcard";
        cardEl.innerHTML = `<div class="flashcard-inner"><div class="flashcard-front"><span>${card.char}</span><span class="pinyin">${card.pinyin}</span></div><div class="flashcard-back"><span>${card.meaning}</span></div></div>`;
        flashcardContainer.appendChild(cardEl);
    });
}
clearFlashcardsBtn.addEventListener("click", () => {
    if(confirm("Are you sure you want to clear all your flashcards?")) { localStorage.removeItem("hskFlashcards"); renderFlashcards(); }
});

// 8. FULL STORY AUDIO
let fullStoryUtterance = null; let fullStoryText = ""; let charMap = []; 
let isPlayingFullStory = false; let isPaused = false;
const playerPanel = document.getElementById("audio-player");
const btnPlayPause = document.getElementById("btn-play-pause");
const btnStop = document.getElementById("btn-stop");
const speedSlider = document.getElementById("speed-slider");
const speedLabel = document.getElementById("speed-label");

// Play reads the chapter that is on the screen
function prepareStoryAudio() {
    fullStoryText = ""; charMap = []; let currentIndex = 0;
    bookPage.sections[bookPage.current].querySelectorAll(".word").forEach(el => {
        const text = el.textContent;
        charMap.push({ start: currentIndex, end: currentIndex + text.length - 1, element: el.parentElement });
        fullStoryText += text; currentIndex += text.length;
    });
}
function playFullStory() {
    if (isPaused) { window.speechSynthesis.resume(); isPaused = false; btnPlayPause.textContent = "⏸️ Pause"; return; }
    window.speechSynthesis.cancel(); 
    prepareStoryAudio();
    fullStoryUtterance = new SpeechSynthesisUtterance(fullStoryText);
    fullStoryUtterance.lang = "zh-CN"; fullStoryUtterance.rate = parseFloat(speedSlider.value);
    const zhVoice = chineseVoice();
    if (zhVoice) fullStoryUtterance.voice = zhVoice;
    fullStoryUtterance.onboundary = (event) => {
        if (event.name === 'word' || event.name === 'sentence') {
            const charIndex = event.charIndex;
            document.querySelectorAll('.reading-highlight').forEach(el => el.classList.remove('reading-highlight'));
            const currentMap = charMap.find(map => charIndex >= map.start && charIndex <= map.end);
            if (currentMap && currentMap.element) currentMap.element.classList.add('reading-highlight');
        }
    };
    const thisUtterance = fullStoryUtterance;
    const finished = () => { if (thisUtterance === fullStoryUtterance) resetPlayerUI(); };
    fullStoryUtterance.onend = finished; fullStoryUtterance.onerror = finished;
    window.speechSynthesis.speak(fullStoryUtterance);
    isPlayingFullStory = true; btnPlayPause.textContent = "⏸️ Pause";
}
function pauseFullStory() { if (window.speechSynthesis.speaking) { window.speechSynthesis.pause(); isPaused = true; btnPlayPause.textContent = "▶️ Resume"; } }
function stopFullStory() { window.speechSynthesis.cancel(); resetPlayerUI(); }
function resetPlayerUI() { isPlayingFullStory = false; isPaused = false; btnPlayPause.textContent = "▶️ Play"; document.querySelectorAll('.reading-highlight').forEach(el => el.classList.remove('reading-highlight')); }
btnPlayPause.addEventListener("click", () => { if (isPlayingFullStory && !isPaused) pauseFullStory(); else playFullStory(); });
btnStop.addEventListener("click", stopFullStory);

// Back button in the bar that stays on the screen
document.getElementById("btn-bar-back").addEventListener("click", () => {
    if (!bookPage) return;
    stopFullStory();
    renderChaptersList(bookPage.book, bookPage.file);
    contentEl.scrollIntoView();
});
speedSlider.addEventListener("input", (e) => { speedLabel.textContent = `${e.target.value}x`; if (isPlayingFullStory && !isPaused) { stopFullStory(); playFullStory(); } });

// 9. START APP & TOGGLES
window.onload = () => { 
    renderStoriesList(); checkForProgress(); renderFlashcards();

    const titleEl = document.querySelector('header h1');
    if (titleEl) {
        const text = titleEl.textContent.trim();
        titleEl.innerHTML = text.split('').map(char => `<span class="title-letter">${char === ' ' ? '&nbsp;' : char}</span>`).join('');
    }
};

const pinyinToggle = document.getElementById("pinyin-toggle");
if (pinyinToggle) {
    if (localStorage.getItem("hidePinyin") === "yes") { document.body.classList.add("hide-pinyin-mode"); pinyinToggle.checked = true; }
    pinyinToggle.addEventListener("change", (e) => {
        hideTooltip();
        document.body.classList.toggle("hide-pinyin-mode", e.target.checked);
        localStorage.setItem("hidePinyin", e.target.checked ? "yes" : "no");
    });
}

const spacingToggle = document.getElementById("spacing-toggle");
if (spacingToggle) {
    if (localStorage.getItem("textSpacing") === "compact") { document.body.classList.add("tight-text"); spacingToggle.checked = true; }
    spacingToggle.addEventListener("change", (e) => {
        document.body.classList.toggle("tight-text", e.target.checked);
        localStorage.setItem("textSpacing", e.target.checked ? "compact" : "normal");
    });
}

const themeToggle = document.getElementById("theme-toggle");
if (themeToggle) {
    if (localStorage.getItem("theme") === "dark") { document.body.classList.add("dark-mode"); themeToggle.textContent = "☀️ Light Mode"; }
    themeToggle.addEventListener("click", function(e) {
        e.preventDefault(); document.body.classList.toggle("dark-mode");
        if (document.body.classList.contains("dark-mode")) { themeToggle.textContent = "☀️ Light Mode"; localStorage.setItem("theme", "dark"); } 
        else { themeToggle.textContent = "🌙 Dark Mode"; localStorage.setItem("theme", "light"); }
    });
}

// 10. ANIMATIONS
document.addEventListener('mousemove', (e) => {
    const titleLetters = document.querySelectorAll('.title-letter');
    titleLetters.forEach(letter => {
        const rect = letter.getBoundingClientRect(); const centerX = rect.left + rect.width / 2; const centerY = rect.top + rect.height / 2;
        const distX = centerX - e.clientX; const distY = centerY - e.clientY; const distance = Math.sqrt(distX * distX + distY * distY);
        if (distance < 100) { const lift = (1 - (distance / 100)) * 15; letter.style.transform = `translateY(-${lift}px)`; } 
        else { letter.style.transform = `translateY(0px)`; }
    });

    const magneticElements = document.querySelectorAll('.btn-back, .btn-theme, .story-item, .chapter-item, .player-btn, .switch, .toggle-label, .pagination-btn');
    magneticElements.forEach(el => {
        const rect = el.getBoundingClientRect(); const centerX = rect.left + rect.width / 2; const centerY = rect.top + rect.height / 2;
        const distX = centerX - e.clientX; const distY = centerY - e.clientY; const distance = Math.sqrt(distX*distX + distY*distY);
        if (distance < 100) {
            const moveX = (distX / 100) * 8; const moveY = (distY / 100) * 8;
            el.style.transform = `translate(${moveX}px, ${moveY}px)`; el.style.transition = 'transform 0.1s ease-out';
        } else { el.style.transform = `translate(0px, 0px)`; el.style.transition = 'transform 0.3s ease-out'; }
    });
});

document.addEventListener('click', function(e) {
    const target = e.target.closest('button, .story-item, .chapter-item, .tab, .flashcard, .switch, .pagination-btn');
    if (!target || target.disabled) return;
    
    const computedStyle = getComputedStyle(target);
    const tabColor = computedStyle.getPropertyValue('--tab-color').trim();
    const splashColor = tabColor || 'var(--primary)';
    
    const splashContainer = document.createElement('div');
    splashContainer.style.position = 'fixed'; 
    splashContainer.style.left = `${e.clientX}px`; 
    splashContainer.style.top = `${e.clientY}px`;
    splashContainer.style.pointerEvents = 'none'; 
    splashContainer.style.zIndex = '99999'; 
    document.body.appendChild(splashContainer);

    for (let i = 0; i < 12; i++) {
        const splash = document.createElement('span'); splash.className = 'water-splash';
        splash.style.left = '0px'; splash.style.top = '0px';
        const size = 10 + Math.random() * 10; splash.style.width = `${size}px`; splash.style.height = `${size}px`;
        splash.style.background = `radial-gradient(circle at 30% 30%, rgba(255,255,255,1), ${splashColor} 80%)`;
        splash.style.borderColor = splashColor;
        const angle = Math.random() * Math.PI * 2; const distance = 20 + Math.random() * 40; 
        splash.style.setProperty('--tx', `${Math.cos(angle) * distance}px`); splash.style.setProperty('--ty', `${Math.sin(angle) * distance}px`);
        const delay = Math.random() * 0.1; splash.style.animationDelay = `${delay}s`;
        splashContainer.appendChild(splash);
    }
    setTimeout(() => splashContainer.remove(), 1200);
});
