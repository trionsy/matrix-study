/**
 * PPT Viewer - Main JavaScript
 * 
 * Loads manifest.json and displays PPT slides with navigation,
 * zoom, chips for related pages, and theme toggle.
 */

(function() {
    'use strict';

    // State
    let manifest = null;
    let currentDeck = null;
    let currentPage = null;
    let currentCardId = null;
    let currentCard = null;
    let deckPageCount = 0;
    let isZoomed = false;
    let zoomScale = 1;

    // DOM elements
    const els = {
        pageInfo: document.getElementById('page-info'),
        cardTitle: document.getElementById('card-title'),
        backLink: document.getElementById('back-link'),
        loading: document.getElementById('loading'),
        error: document.getElementById('error'),
        imageWrapper: document.getElementById('image-wrapper'),
        slideImage: document.getElementById('slide-image'),
        navControls: document.getElementById('nav-controls'),
        prevBtn: document.getElementById('prev-btn'),
        nextBtn: document.getElementById('next-btn'),
        pageInput: document.getElementById('page-input'),
        totalPages: document.getElementById('total-pages'),
        openOriginal: document.getElementById('open-original'),
        chipsContainer: document.getElementById('chips-container'),
        themeToggle: document.getElementById('theme-toggle'),
        imageContainer: document.getElementById('image-container')
    };

    /**
     * Parse URL parameters
     */
    function getUrlParams() {
        const params = new URLSearchParams(window.location.search);
        return {
            deck: parseInt(params.get('deck'), 10) || null,
            page: parseInt(params.get('page'), 10) || null,
            card: params.get('card') || null
        };
    }

    /**
     * Load manifest.json
     */
    async function loadManifest() {
        try {
            const response = await fetch('manifest.json');
            if (!response.ok) {
                throw new Error(`Failed to load manifest: ${response.status}`);
            }
            manifest = await response.json();
            console.log('Manifest loaded:', manifest.decks.length, 'decks,', Object.keys(manifest.cards).length, 'cards');
        } catch (err) {
            showError('无法加载配置文件: ' + err.message);
            throw err;
        }
    }

    /**
     * Get deck info by deck number
     */
    function getDeckInfo(deckNum) {
        return manifest.decks.find(d => d.deck === deckNum);
    }

    /**
     * Get card info by card id
     */
    function getCardInfo(cardId) {
        return manifest.cards[cardId] || null;
    }

    /**
     * Build image path for a given deck and page
     */
    function getImagePath(deck, page) {
        const deckInfo = getDeckInfo(deck);
        if (!deckInfo) return null;
        return `${deckInfo.dir}p${String(page).padStart(3, '0')}.jpg`;
    }

    /**
     * Update the displayed image
     */
    function updateImage() {
        if (!currentDeck || !currentPage) {
            showError('缺少必要的参数');
            return;
        }

        const deckInfo = getDeckInfo(currentDeck);
        if (!deckInfo) {
            showError(`未找到课件 ${currentDeck}`);
            return;
        }

        deckPageCount = deckInfo.pages.length;

        // Validate page range
        if (currentPage < 1 || currentPage > deckPageCount) {
            showError(`页码 ${currentPage} 超出范围 (1-${deckPageCount})`);
            return;
        }

        // Update page info display
        els.pageInfo.textContent = `第 ${currentDeck} 份课件 · 第 ${currentPage} 页 / 共 ${deckPageCount} 页`;
        els.totalPages.textContent = deckPageCount;
        els.pageInput.value = currentPage;
        els.pageInput.min = 1;
        els.pageInput.max = deckPageCount;

        // Update navigation buttons
        els.prevBtn.disabled = currentPage <= 1;
        els.nextBtn.disabled = currentPage >= deckPageCount;

        // Load image
        const imagePath = getImagePath(currentDeck, currentPage);
        if (!imagePath) {
            showError('无法构建图片路径');
            return;
        }

        els.loading.style.display = 'flex';
        els.error.style.display = 'none';
        els.imageWrapper.style.display = 'none';
        els.navControls.style.display = 'none';

        // Reset zoom
        isZoomed = false;
        zoomScale = 1;
        els.imageWrapper.classList.remove('zoomed');
        els.slideImage.style.transform = '';

        els.slideImage.onload = function() {
            els.loading.style.display = 'none';
            els.imageWrapper.style.display = 'block';
            els.navControls.style.display = 'flex';
        };

        els.slideImage.onerror = function() {
            els.loading.style.display = 'none';
            showError(`无法加载图片: ${imagePath}`);
        };

        els.slideImage.src = imagePath;

        // Update open original link
        els.openOriginal.onclick = function() {
            window.open(imagePath, '_blank');
        };

        // Update URL without reloading
        updateUrl();
    }

    /**
     * Update URL parameters
     */
    function updateUrl() {
        const params = new URLSearchParams();
        if (currentDeck) params.set('deck', currentDeck.toString());
        if (currentPage) params.set('page', currentPage.toString());
        if (currentCardId) params.set('card', currentCardId);

        const newUrl = window.location.pathname + '?' + params.toString();
        window.history.replaceState(null, '', newUrl);
    }

    /**
     * Show error message
     */
    function showError(message) {
        els.loading.style.display = 'none';
        els.imageWrapper.style.display = 'none';
        els.navControls.style.display = 'none';
        els.error.style.display = 'flex';
        els.error.textContent = message;
    }

    /**
     * Render chips for the current card's related pages
     */
    function renderChips() {
        els.chipsContainer.innerHTML = '';

        if (!currentCard || !currentCard.sourcePages || currentCard.sourcePages.length === 0) {
            els.chipsContainer.innerHTML = '<div style="font-size: 12px; opacity: 0.6;">无关联页码</div>';
            return;
        }

        currentCard.sourcePages.forEach((sourcePage, index) => {
            const chip = document.createElement('button');
            chip.className = 'chip';
            if (sourcePage.page === currentPage) {
                chip.classList.add('active');
            }

            const pageLabel = document.createElement('div');
            pageLabel.textContent = `第 ${sourcePage.page} 页`;

            const roleLabel = document.createElement('div');
            roleLabel.className = 'chip-role';
            roleLabel.textContent = sourcePage.role || sourcePage.label || '';

            chip.appendChild(pageLabel);
            chip.appendChild(roleLabel);

            chip.onclick = function() {
                if (sourcePage.page !== currentPage) {
                    currentPage = sourcePage.page;
                    updateImage();
                    renderChips();
                }
            };

            els.chipsContainer.appendChild(chip);
        });
    }

    /**
     * Navigate to previous page
     */
    function goToPrevPage() {
        if (currentPage > 1) {
            currentPage--;
            updateImage();
            renderChips();
        }
    }

    /**
     * Navigate to next page
     */
    function goToNextPage() {
        if (currentPage < deckPageCount) {
            currentPage++;
            updateImage();
            renderChips();
        }
    }

    /**
     * Jump to a specific page
     */
    function jumpToPage(pageNum) {
        const page = parseInt(pageNum, 10);
        if (page >= 1 && page <= deckPageCount) {
            currentPage = page;
            updateImage();
            renderChips();
        }
    }

    /**
     * Toggle zoom on/off
     */
    function toggleZoom() {
        if (isZoomed) {
            isZoomed = false;
            zoomScale = 1;
            els.imageWrapper.classList.remove('zoomed');
            els.slideImage.style.transform = '';
        } else {
            isZoomed = true;
            zoomScale = 2;
            els.imageWrapper.classList.add('zoomed');
            els.slideImage.style.transform = `scale(${zoomScale})`;
        }
    }

    /**
     * Handle mouse wheel for zoom
     */
    function handleWheel(e) {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            if (e.deltaY < 0) {
                // Zoom in
                zoomScale = Math.min(zoomScale + 0.2, 4);
            } else {
                // Zoom out
                zoomScale = Math.max(zoomScale - 0.2, 1);
            }
            if (zoomScale > 1) {
                isZoomed = true;
                els.imageWrapper.classList.add('zoomed');
            } else {
                isZoomed = false;
                zoomScale = 1;
                els.imageWrapper.classList.remove('zoomed');
            }
            els.slideImage.style.transform = `scale(${zoomScale})`;
        }
    }

    /**
     * Setup theme toggle
     */
    function setupTheme() {
        // Check system preference or saved preference
        const savedTheme = localStorage.getItem('ppt-viewer-theme');
        if (savedTheme) {
            document.documentElement.setAttribute('data-theme', savedTheme);
        } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.documentElement.setAttribute('data-theme', 'dark');
        }

        els.themeToggle.onclick = function() {
            const current = document.documentElement.getAttribute('data-theme');
            const next = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('ppt-viewer-theme', next);
        };
    }

    /**
     * Setup keyboard navigation
     */
    function setupKeyboard() {
        document.addEventListener('keydown', function(e) {
            // Ignore if typing in input
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                if (e.key === 'Enter') {
                    jumpToPage(els.pageInput.value);
                }
                return;
            }

            switch (e.key) {
                case 'ArrowLeft':
                    e.preventDefault();
                    goToPrevPage();
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    goToNextPage();
                    break;
                case 'Home':
                    e.preventDefault();
                    jumpToPage(1);
                    break;
                case 'End':
                    e.preventDefault();
                    jumpToPage(deckPageCount);
                    break;
            }
        });
    }

    /**
     * Initialize the viewer
     */
    async function init() {
        setupTheme();
        setupKeyboard();

        // Load manifest
        await loadManifest();

        // Parse URL params
        const params = getUrlParams();
        currentDeck = params.deck;
        currentPage = params.page;
        currentCardId = params.card;

        // Validate required params
        if (!currentDeck || !currentPage) {
            showError('缺少必要参数。请使用格式: slides.html?deck=2&page=60&card=pb-2-060');
            return;
        }

        // Load card info if card id provided
        if (currentCardId) {
            currentCard = getCardInfo(currentCardId);
            if (currentCard) {
                els.cardTitle.textContent = currentCard.title || '';
                // Published at the site root as slides.html, next to types.html
                els.backLink.href = `types.html#card-${currentCardId}`;
            } else {
                console.warn('Card not found:', currentCardId);
                els.backLink.href = 'types.html';
            }
        } else {
            els.backLink.href = 'types.html';
        }

        // Render chips
        renderChips();

        // Display image
        updateImage();

        // Setup event listeners
        els.prevBtn.onclick = goToPrevPage;
        els.nextBtn.onclick = goToNextPage;

        els.pageInput.onchange = function() {
            jumpToPage(this.value);
        };

        els.imageWrapper.onclick = toggleZoom;

        // Mouse wheel zoom
        els.imageContainer.addEventListener('wheel', handleWheel, { passive: false });
    }

    // Start when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
