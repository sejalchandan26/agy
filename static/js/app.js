// BigQuery Release Notes Web Application Logic

document.addEventListener('DOMContentLoaded', () => {
    // Application State
    let state = {
        updates: [],
        filteredUpdates: [],
        activeFilter: 'all',
        searchQuery: '',
        selectedUpdate: null,
        theme: 'dark'
    };

    // DOM Elements
    const elements = {
        themeToggle: document.getElementById('theme-toggle'),
        searchInput: document.getElementById('search-input'),
        clearSearch: document.getElementById('clear-search'),
        filtersContainer: document.getElementById('filters-container'),
        refreshBtn: document.getElementById('refresh-btn'),
        syncStatus: document.getElementById('sync-status'),
        updatesGrid: document.getElementById('updates-grid'),
        noResults: document.getElementById('no-results'),
        resetFiltersBtn: document.getElementById('reset-filters-btn'),
        
        // Stats
        statsOverview: document.querySelector('.stats-overview'),
        statTotal: document.getElementById('stat-total'),
        statFeatures: document.getElementById('stat-features'),
        statAnnouncements: document.getElementById('stat-announcements'),
        statOthers: document.getElementById('stat-others'),
        
        // Detail Modal
        detailModal: document.getElementById('detail-modal'),
        closeDetailModal: document.getElementById('close-detail-modal'),
        modalBadge: document.getElementById('modal-badge'),
        modalDate: document.getElementById('modal-date'),
        modalTitle: document.getElementById('modal-title'),
        modalHtmlContent: document.getElementById('modal-html-content'),
        modalExternalLink: document.getElementById('modal-external-link'),
        modalCopyBtn: document.getElementById('modal-copy-btn'),
        modalTweetBtn: document.getElementById('modal-tweet-btn'),
        
        // Tweet Modal
        tweetModal: document.getElementById('tweet-modal'),
        closeTweetModal: document.getElementById('close-tweet-modal'),
        tweetTextarea: document.getElementById('tweet-textarea'),
        tweetPreviewTitle: document.getElementById('tweet-preview-title'),
        tweetPreviewDesc: document.getElementById('tweet-preview-desc'),
        charCounter: document.getElementById('char-counter'),
        progressRingCircle: document.getElementById('progress-ring-circle'),
        postTweetBtn: document.getElementById('post-tweet-btn'),
        
        // Toast
        toast: document.getElementById('toast'),
        toastMessage: document.getElementById('toast-message')
    };

    // Constant values for progress ring (r = 10, circumference = 2 * pi * 10 = 62.83)
    const RING_CIRCUMFERENCE = 2 * Math.PI * 10;
    elements.progressRingCircle.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;

    /* ==========================================================================
       THEME MANAGEMENT
       ========================================================================== */
    function initTheme() {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
            state.theme = savedTheme;
        } else {
            // Default to dark mode
            state.theme = 'dark';
        }
        document.documentElement.setAttribute('data-theme', state.theme);
    }

    function toggleTheme() {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', state.theme);
        localStorage.setItem('theme', state.theme);
    }

    /* ==========================================================================
       DATA FETCHING
       ========================================================================== */
    async function fetchUpdates(force = false) {
        setLoadingState(true);
        elements.syncStatus.textContent = "Syncing...";
        
        try {
            const url = `/api/updates${force ? '?force=true' : ''}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`Server returned status: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.success) {
                state.updates = data.updates;
                updateStats();
                applyFiltersAndSearch();
                updateSyncStatus(data.last_fetched, data.cached);
            } else {
                showToast(`Sync failed: ${data.error}`, 'error');
                elements.syncStatus.textContent = "Sync error";
            }
        } catch (error) {
            console.error("Fetch error:", error);
            showToast(`Error connection: ${error.message}`, 'error');
            elements.syncStatus.textContent = "Connection error";
            showErrorState();
        } finally {
            setLoadingState(false);
        }
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            elements.refreshBtn.classList.add('loading');
            elements.refreshBtn.disabled = true;
            
            // Show skeleton loader cards
            elements.updatesGrid.innerHTML = `
                ${Array(3).fill().map(() => `
                    <div class="skeleton-card">
                        <div class="skeleton-header">
                            <div class="skeleton-circle"></div>
                            <div class="skeleton-line-short"></div>
                        </div>
                        <div class="skeleton-body">
                            <div class="skeleton-line-long"></div>
                            <div class="skeleton-line-long"></div>
                            <div class="skeleton-line-medium"></div>
                        </div>
                        <div class="skeleton-footer"></div>
                    </div>
                `).join('')}
            `;
            elements.noResults.style.display = 'none';
        } else {
            elements.refreshBtn.classList.remove('loading');
            elements.refreshBtn.disabled = false;
        }
    }

    function updateSyncStatus(timestamp, isCached) {
        const lastFetchedDate = new Date(timestamp * 1000);
        const timeStr = lastFetchedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        if (isCached) {
            elements.syncStatus.textContent = `Cached (Synced at ${timeStr})`;
        } else {
            elements.syncStatus.textContent = `Synced: ${timeStr}`;
            showToast('Feed successfully updated!', 'success');
        }
    }

    function showErrorState() {
        elements.updatesGrid.innerHTML = `
            <div class="no-results-state">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width: 50px; height: 50px; color: var(--issue-color);">
                    <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                </svg>
                <h3>Failed to load release notes</h3>
                <p>There was an error connecting to the Google feed or processing its contents. Please try again.</p>
                <button id="retry-btn" class="btn btn-primary">Try Again</button>
            </div>
        `;
        
        // Re-attach listener to dynamic retry button
        const retryBtn = document.getElementById('retry-btn');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => fetchUpdates(true));
        }
    }

    /* ==========================================================================
       STATS
       ========================================================================== */
    function updateStats() {
        const total = state.updates.length;
        const features = state.updates.filter(u => u.type.toLowerCase() === 'feature').length;
        const announcements = state.updates.filter(u => u.type.toLowerCase() === 'announcement').length;
        const others = total - (features + announcements);
        
        elements.statTotal.textContent = total;
        elements.statFeatures.textContent = features;
        elements.statAnnouncements.textContent = announcements;
        elements.statOthers.textContent = others;
        
        elements.statsOverview.style.display = total > 0 ? 'grid' : 'none';
    }

    /* ==========================================================================
       FILTER & SEARCH LOGIC
       ========================================================================== */
    function applyFiltersAndSearch() {
        const query = state.searchQuery.toLowerCase().trim();
        const activeType = state.activeFilter;
        
        state.filteredUpdates = state.updates.filter(update => {
            // Apply category filter
            if (activeType !== 'all') {
                if (activeType.toLowerCase() !== update.type.toLowerCase()) {
                    return false;
                }
            }
            
            // Apply search query filter
            if (query) {
                const searchInText = (
                    update.date + ' ' + 
                    update.type + ' ' + 
                    update.description_text
                ).toLowerCase();
                
                return searchInText.includes(query);
            }
            
            return true;
        });
        
        renderUpdatesGrid();
    }

    function handleSearchInput(e) {
        state.searchQuery = e.target.value;
        elements.clearSearch.style.display = state.searchQuery ? 'block' : 'none';
        applyFiltersAndSearch();
    }

    function handleClearSearch() {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearch.style.display = 'none';
        applyFiltersAndSearch();
        elements.searchInput.focus();
    }

    function handleFilterClick(e) {
        if (!e.target.classList.contains('filter-pill')) return;
        
        // Update active class
        document.querySelectorAll('.filter-pill').forEach(pill => {
            pill.classList.remove('active');
        });
        e.target.classList.add('active');
        
        state.activeFilter = e.target.dataset.type;
        applyFiltersAndSearch();
    }

    function resetFilters() {
        // Reset Search
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearch.style.display = 'none';
        
        // Reset Category Pills
        document.querySelectorAll('.filter-pill').forEach(pill => {
            if (pill.dataset.type === 'all') pill.classList.add('active');
            else pill.classList.remove('active');
        });
        state.activeFilter = 'all';
        
        applyFiltersAndSearch();
    }

    /* ==========================================================================
       RENDER CONTROLLER
       ========================================================================== */
    function renderUpdatesGrid() {
        if (state.filteredUpdates.length === 0) {
            elements.updatesGrid.innerHTML = '';
            elements.noResults.style.display = 'flex';
            return;
        }
        
        elements.noResults.style.display = 'none';
        
        // Render cards
        elements.updatesGrid.innerHTML = state.filteredUpdates.map(update => {
            const typeClass = `badge-${update.type.toLowerCase()}`;
            
            // Format short description snippet
            let descSnippet = update.description_text;
            if (descSnippet.length > 200) {
                descSnippet = descSnippet.substring(0, 197) + '...';
            }
            
            // Highlight text if query is active
            if (state.searchQuery) {
                descSnippet = highlightText(descSnippet, state.searchQuery);
            }
            
            return `
                <article class="update-card" data-id="${update.id}">
                    <div class="card-header-meta">
                        <span class="badge ${typeClass}">${update.type}</span>
                        <span class="card-date">${update.date}</span>
                    </div>
                    <div class="card-body">
                        <p>${descSnippet}</p>
                    </div>
                    <div class="card-footer">
                        <button class="btn-text read-more-btn" data-id="${update.id}">
                            <span>Read More</span>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width: 14px; height: 14px;"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                        </button>
                        <button class="btn-share share-tweet-btn" data-id="${update.id}" aria-label="Share update on X">
                            <svg class="x-logo-svg" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                        </button>
                    </div>
                </article>
            `;
        }).join('');
        
        // Re-attach card events
        attachCardListeners();
    }

    function highlightText(text, query) {
        if (!query) return text;
        
        // Safely escape characters
        const safeQuery = query.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        const regex = new RegExp(`(${safeQuery})`, 'gi');
        
        // Replace with highlighted span
        return text.replace(regex, '<span class="highlight">$1</span>');
    }

    function attachCardListeners() {
        // Handle "Read More" button click
        document.querySelectorAll('.read-more-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.dataset.id;
                const update = state.updates.find(u => u.id === id);
                if (update) openDetailModal(update);
            });
        });

        // Handle direct card clicks (read more trigger)
        document.querySelectorAll('.update-card').forEach(card => {
            card.addEventListener('click', (e) => {
                // Ignore clicks that originated on the share button
                if (e.target.closest('.btn-share')) return;
                
                const id = card.dataset.id;
                const update = state.updates.find(u => u.id === id);
                if (update) openDetailModal(update);
            });
        });

        // Handle X share button click
        document.querySelectorAll('.share-tweet-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.dataset.id;
                const update = state.updates.find(u => u.id === id);
                if (update) openTweetComposer(update);
            });
        });
    }

    /* ==========================================================================
       DETAIL MODAL OPERATIONS
       ========================================================================== */
    function openDetailModal(update) {
        state.selectedUpdate = update;
        
        // Populate modal data
        elements.modalBadge.className = `badge badge-${update.type.toLowerCase()}`;
        elements.modalBadge.textContent = update.type;
        elements.modalDate.textContent = update.date;
        elements.modalTitle.textContent = `${update.type} Update Details`;
        
        // Set HTML content (safely rendered from the parsed Atom feed)
        elements.modalHtmlContent.innerHTML = update.content_html;
        elements.modalExternalLink.href = update.link;
        
        // Reset copy button status
        elements.modalCopyBtn.querySelector('.copy-icon').style.display = 'inline-block';
        elements.modalCopyBtn.querySelector('.check-icon').style.display = 'none';
        elements.modalCopyBtn.querySelector('span').textContent = 'Copy Text';
        
        // Open Modal
        elements.detailModal.classList.add('open');
        document.body.style.overflow = 'hidden'; // Lock scrolling
    }

    function closeDetailModal() {
        elements.detailModal.classList.remove('open');
        document.body.style.overflow = ''; // Release scroll
    }

    function copyModalText() {
        if (!state.selectedUpdate) return;
        
        const date = state.selectedUpdate.date;
        const type = state.selectedUpdate.type;
        const desc = state.selectedUpdate.description_text;
        const link = state.selectedUpdate.link;
        
        const fullText = `BigQuery ${type} (${date}):\n${desc}\n\nRead more: ${link}`;
        
        navigator.clipboard.writeText(fullText).then(() => {
            // Visual toggle of copy state
            const copyIcon = elements.modalCopyBtn.querySelector('.copy-icon');
            const checkIcon = elements.modalCopyBtn.querySelector('.check-icon');
            const textSpan = elements.modalCopyBtn.querySelector('span');
            
            copyIcon.style.display = 'none';
            checkIcon.style.display = 'inline-block';
            textSpan.textContent = 'Copied!';
            
            showToast('Text copied to clipboard!');
            
            // Revert back after 2 seconds
            setTimeout(() => {
                if (state.selectedUpdate) {
                    copyIcon.style.display = 'inline-block';
                    checkIcon.style.display = 'none';
                    textSpan.textContent = 'Copy Text';
                }
            }, 2000);
        }).catch(err => {
            console.error('Clipboard copy failed:', err);
            showToast('Could not copy to clipboard', 'error');
        });
    }

    /* ==========================================================================
       TWEET COMPOSER MOCK OPERATIONS
       ========================================================================== */
    function openTweetComposer(update) {
        state.selectedUpdate = update;
        
        // Close detail modal if it's open (avoids modal stack overlap issues)
        closeDetailModal();
        
        // Generate prefilled text
        const hashtags = "#BigQuery #GCP";
        
        // We calculate how long the description snippet can be
        // Limit is 280.
        // Link takes 23. Hashtags takes hashtags.length.
        // Format: "BigQuery Feature (June 15, 2026): [Snippet] #BigQuery #GCP [URL]"
        const prefix = `BigQuery ${update.type} (${update.date}): `;
        const suffix = `\n\n${hashtags}\n${update.link}`;
        
        // Remaining characters for description text
        // Link is evaluated as 23 characters inside Twitter
        const urlPlaceholderTextLength = 23;
        const suffixEstimateLength = 2 + hashtags.length + 1 + urlPlaceholderTextLength;
        const usedChars = prefix.length + suffixEstimateLength;
        const availableCharsForDesc = 280 - usedChars;
        
        let descSnippet = update.description_text;
        if (descSnippet.length > availableCharsForDesc) {
            descSnippet = descSnippet.substring(0, availableCharsForDesc - 3) + '...';
        }
        
        const initialText = `${prefix}${descSnippet}${suffix}`;
        elements.tweetTextarea.value = initialText;
        
        // Update Composer Modal previews
        elements.tweetPreviewTitle.textContent = `BigQuery Release Notes: ${update.type}`;
        
        let shortDesc = update.description_text;
        if (shortDesc.length > 80) shortDesc = shortDesc.substring(0, 77) + '...';
        elements.tweetPreviewDesc.textContent = shortDesc;
        
        // Update count indicators
        updateCharCount();
        
        // Show Composer Modal
        elements.tweetModal.classList.add('open');
        document.body.style.overflow = 'hidden';
        
        // Set focus to text area
        setTimeout(() => elements.tweetTextarea.focus(), 150);
    }

    function closeTweetComposer() {
        elements.tweetModal.classList.remove('open');
        document.body.style.overflow = '';
    }

    function updateCharCount() {
        const text = elements.tweetTextarea.value;
        
        // Twitter counts URLs as 23 chars. Let's do a more accurate Twitter length count!
        // Find links in text and adjust length
        const urlRegex = /https?:\/\/[^\s]+/g;
        let twitterLength = text.length;
        const matches = text.match(urlRegex);
        
        if (matches) {
            matches.forEach(match => {
                twitterLength = twitterLength - match.length + 23;
            });
        }
        
        const remaining = 280 - twitterLength;
        elements.charCounter.textContent = remaining;
        
        // Styling classes based on remaining characters
        elements.charCounter.className = 'char-counter';
        if (remaining <= 20 && remaining >= 0) {
            elements.charCounter.classList.add('warning');
        } else if (remaining < 0) {
            elements.charCounter.classList.add('error');
        }
        
        // Update Progress Ring
        const progress = Math.max(0, Math.min(280, twitterLength)) / 280;
        const offset = RING_CIRCUMFERENCE - (progress * RING_CIRCUMFERENCE);
        elements.progressRingCircle.style.strokeDashoffset = offset;
        
        // Set Ring Colors
        if (remaining < 0) {
            elements.progressRingCircle.style.stroke = 'var(--issue-color)';
        } else if (remaining <= 20) {
            elements.progressRingCircle.style.stroke = 'var(--deprecated-color)';
        } else {
            elements.progressRingCircle.style.stroke = '#1d9bf0'; // Twitter Blue
        }
        
        // Disable post button if length is invalid
        elements.postTweetBtn.disabled = (twitterLength <= 0 || remaining < 0);
    }

    function postTweetToTwitter() {
        const text = elements.tweetTextarea.value;
        if (!text) return;
        
        // Encode text for web intent
        const encodedText = encodeURIComponent(text);
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
        
        // Open X sharing in a new window/tab
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer,width=550,height=420');
        
        // Close composer and show confirmation
        closeTweetComposer();
        showToast('Redirected to Twitter/X compose box!');
    }

    /* ==========================================================================
       TOAST UTILITY
       ========================================================================== */
    function showToast(message, type = 'success') {
        elements.toastMessage.textContent = message;
        
        // Apply color status styling
        elements.toast.style.borderColor = type === 'error' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(255, 255, 255, 0.12)';
        
        elements.toast.style.display = 'block';
        setTimeout(() => elements.toast.classList.add('show'), 50);
        
        // Clear timeout is reset
        if (state.toastTimeout) {
            clearTimeout(state.toastTimeout);
        }
        
        state.toastTimeout = setTimeout(() => {
            elements.toast.classList.remove('show');
            setTimeout(() => {
                elements.toast.style.display = 'none';
            }, 300);
        }, 3000);
    }

    /* ==========================================================================
       EVENT LISTENERS
       ========================================================================== */
    function setupEventListeners() {
        // Theme button click
        elements.themeToggle.addEventListener('click', toggleTheme);
        
        // Search inputs
        elements.searchInput.addEventListener('input', handleSearchInput);
        elements.clearSearch.addEventListener('click', handleClearSearch);
        
        // Filter pills click
        elements.filtersContainer.addEventListener('click', handleFilterClick);
        elements.resetFiltersBtn.addEventListener('click', resetFilters);
        
        // Refresh feed click (skips cache)
        elements.refreshBtn.addEventListener('click', () => fetchUpdates(true));
        
        // Close modals on close button click
        elements.closeDetailModal.addEventListener('click', closeDetailModal);
        elements.closeTweetModal.addEventListener('click', closeTweetComposer);
        
        // Close modal on background overlay clicks
        elements.detailModal.addEventListener('click', (e) => {
            if (e.target === elements.detailModal) closeDetailModal();
        });
        elements.tweetModal.addEventListener('click', (e) => {
            if (e.target === elements.tweetModal) closeTweetComposer();
        });
        
        // Detail Modal actions
        elements.modalCopyBtn.addEventListener('click', copyModalText);
        elements.modalTweetBtn.addEventListener('click', () => {
            if (state.selectedUpdate) openTweetComposer(state.selectedUpdate);
        });
        
        // Tweet Modal editor typing & actions
        elements.tweetTextarea.addEventListener('input', updateCharCount);
        elements.postTweetBtn.addEventListener('click', postTweetToTwitter);
        
        // Esc key closes modals
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeDetailModal();
                closeTweetComposer();
            }
        });
    }

    /* ==========================================================================
       APP INITIALIZATION
       ========================================================================== */
    initTheme();
    setupEventListeners();
    fetchUpdates(false); // First fetch (uses cache if available)
});
