// Fiverr Privacy Word Detector - Application Logic

// Definition of warning categories and detection rules
const rules = [
  // --- CONTACT METHODS (যোগাযোগের মাধ্যম Related) ---
  {
    id: 'email-address',
    category: 'contact',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i,
    risk: 'critical',
    name: 'Email Address',
    description: 'Sharing direct email addresses violates Fiverr\'s Terms of Service.',
    tip: 'Keep all communications within Fiverr.'
  },
  {
    id: 'contact-words',
    category: 'contact',
    pattern: /\b(contact|skype|zoom|whatsapp|whats app|email|e-mail|messenger|voicemail|voice mail)\b/i,
    risk: 'critical',
    name: 'Contact Platform Mention',
    description: 'Direct contact methods or voice message mentions are strictly restricted.',
    tip: 'Use Fiverr\'s built-in chat or integrated scheduler.'
  },
  {
    id: 'outside-fiverr',
    category: 'contact',
    pattern: /\boutside of fiverr\b/i,
    risk: 'critical',
    name: 'Outside Communication',
    description: 'Fiverr monitors references to off-platform communication.',
    tip: 'Keep conversations within Fiverr\'s chat interface.'
  },
  {
    id: 'other-places',
    category: 'contact',
    pattern: /\bi work in other places besides fiverr\b/i,
    risk: 'critical',
    name: 'Off-Platform Working',
    description: 'Offering to work on other platforms or sites violates Fiverr TOS.',
    tip: 'Discuss and complete orders exclusively on Fiverr.'
  },
  {
    id: 'social-media',
    category: 'contact',
    pattern: /\b(facebook|fb|instagram|insta|ig|linkedin|twitter|x\.com|telegram|discord|viber|wechat)\b/i,
    risk: 'critical',
    name: 'Social Media Referral',
    description: 'Sharing social media profiles or handles is prohibited.',
    tip: 'Keep profiles and conversations internal.'
  },

  // --- PAYMENTS (পেমেন্ট Related) ---
  {
    id: 'payment-methods',
    category: 'payment',
    pattern: /\b(paypal|payoneer|bank account|credit card|transferwise|wise|western union|westernunion|cash|wire|crypto|bitcoin|btc|usdt)\b/i,
    risk: 'critical',
    name: 'Off-Platform Payment Method',
    description: 'Direct payment processors are strictly prohibited to prevent off-platform deals.',
    tip: 'Complete all transactions using Fiverr orders.'
  },
  {
    id: 'payment-words',
    category: 'payment',
    pattern: /\b(pay|payment|money)\b/i,
    risk: 'warning',
    name: 'Payment Reference',
    description: 'Mentioning pay or payment is monitored and can trigger quality checks.',
    tip: 'Refer to "custom offers" or "order budgets" instead.'
  },

  // --- OTHER MARKETPLACES (অন্য মার্কেটপ্লেস Related) ---
  {
    id: 'other-marketplaces',
    category: 'marketplace',
    pattern: /\b(peopleperhour|upwork|freelancer)\b/i,
    risk: 'critical',
    name: 'Competitor Marketplace',
    description: 'Mentioning competitor freelancing sites is not allowed.',
    tip: 'Focus on providing Fiverr services.'
  },

  // --- REVIEWS / RATINGS (রিভিও বা রেটিং Related) ---
  {
    id: 'reviews-ratings',
    category: 'review',
    pattern: /\b(review|reviews|positive rating|rating|ratings|positive feedback|negative feedback|feedback|five star|5-star|5 star|five-star)\b/i,
    risk: 'critical',
    name: 'Feedback Manipulation',
    description: 'Requesting ratings, reviews, or feedback manipulation is highly prohibited.',
    tip: 'Fiverr prompts the client for reviews automatically.'
  },

  // --- BEHAVIOR / ACTIVITIES (কর্মকাণ্ড Related) ---
  {
    id: 'behavior-issues',
    category: 'behavior',
    pattern: /\b(spamming|spam|empty delivery|partial delivery|parcial delivery|unprofessional behavior|unprofessional)\b/i,
    risk: 'warning',
    name: 'Unprofessional Conduct',
    description: 'Phrases relating to spam, empty deliveries, or unprofessional conduct can flag messages.',
    tip: 'Deliver final projects strictly through the official delivery button.'
  }
];

// App State
let appState = {
  theme: localStorage.getItem('fiverr-detector-theme') || 'dark',
  text: '',
  matches: []
};

// DOM Elements
const textarea = document.getElementById('editorTextarea');
const backdrop = document.getElementById('editorBackdrop');
const issuesContainer = document.getElementById('issuesContainer');
const safetyScoreFill = document.getElementById('safetyScoreFill');
const safetyScoreText = document.getElementById('safetyScoreText');
const safetyStatusText = document.getElementById('safetyStatusText');
const charCountText = document.getElementById('charCount');
const wordCountText = document.getElementById('wordCount');
const readTimeText = document.getElementById('readTime');
const btnAutoFix = document.getElementById('btnAutoFix');
const btnCopy = document.getElementById('btnCopy');
const themeToggle = document.getElementById('themeToggle');
const toastContainer = document.getElementById('toastContainer');
const tabButtons = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// Initialize App
function init() {
  // Apply initial theme
  document.documentElement.setAttribute('data-theme', appState.theme);
  updateThemeIcon();

  // Attach event listeners
  textarea.addEventListener('input', handleInput);
  textarea.addEventListener('scroll', handleScroll);
  btnAutoFix.addEventListener('click', autoFixAll);
  btnCopy.addEventListener('click', copyToClipboard);
  themeToggle.addEventListener('click', toggleTheme);

  // Guide Tab Switching
  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const tabId = button.getAttribute('data-tab');
      
      tabButtons.forEach(btn => btn.classList.remove('active'));
      tabContents.forEach(content => content.classList.remove('active'));

      button.classList.add('active');
      document.getElementById(tabId).classList.add('active');
    });
  });

  // Run initial analysis
  analyzeText();
}

// Helper to generate underscore replacement for a keyword/phrase
function getReplacementText(keyword) {
  if (!keyword || keyword.length < 2) return keyword;
  // Inserts underscore after the first letter, e.g., paypal -> p_aypal
  return keyword[0] + '_' + keyword.slice(1);
}

// Synchronize backdrop scrolling with textarea
function handleScroll() {
  backdrop.scrollTop = textarea.scrollTop;
  backdrop.scrollLeft = textarea.scrollLeft;
}

// Input handler with simple layout update
function handleInput(e) {
  appState.text = e.target.value;
  analyzeText();
}

// Main Text Analysis Engine
function analyzeText() {
  const text = appState.text;
  let allMatches = [];

  if (!text) {
    appState.matches = [];
    updateUIForEmptyState();
    return;
  }

  // 1. Scan text for each rule
  rules.forEach(rule => {
    const globalRegex = new RegExp(rule.pattern.source, 'gi');
    let match;
    
    while ((match = globalRegex.exec(text)) !== null) {
      if (match.index === globalRegex.lastIndex) {
        globalRegex.lastIndex++;
      }
      
      allMatches.push({
        id: rule.id + '-' + match.index,
        ruleId: rule.id,
        start: match.index,
        end: match.index + match[0].length,
        keyword: match[0],
        rule: rule
      });
    }
  });

  // 2. Resolve overlaps (greedy strategy: keep earliest and longest match)
  allMatches.sort((a, b) => {
    if (a.start !== b.start) {
      return a.start - b.start;
    }
    return (b.end - b.start) - (a.end - a.start);
  });

  let resolvedMatches = [];
  let lastEnd = -1;

  allMatches.forEach(match => {
    if (match.start >= lastEnd) {
      resolvedMatches.push(match);
      lastEnd = match.end;
    }
  });

  appState.matches = resolvedMatches;

  // 3. Calculate statistics
  updateStatistics(text);

  // 4. Calculate Safety Score
  calculateSafetyScore();

  // 5. Render highlighted backdrop
  renderBackdrop(text);

  // 6. Render violation sidebar cards
  renderIssues();
}

// Calculate safety rating score
function calculateSafetyScore() {
  let score = 100;
  
  appState.matches.forEach(match => {
    if (match.rule.risk === 'critical') {
      score -= 20;
    } else if (match.rule.risk === 'warning') {
      score -= 10;
    } else {
      score -= 5;
    }
  });

  score = Math.max(0, score);
  updateScoreGauge(score);
}

// Update the circular SVG gauge
function updateScoreGauge(score) {
  const maxDash = 220;
  const dashoffset = maxDash - (score / 100) * maxDash;
  safetyScoreFill.style.strokeDashoffset = dashoffset;
  safetyScoreText.textContent = score + '%';

  let color = 'var(--color-safe)';
  let status = 'Safe';
  let subtitle = 'Message looks solid!';

  if (score < 50) {
    color = 'var(--color-critical)';
    status = 'High Risk';
    subtitle = 'Account alert risk!';
  } else if (score < 80) {
    color = 'var(--color-warning)';
    status = 'Moderate Warning';
    subtitle = 'Review warnings below.';
  } else if (score < 100) {
    color = 'var(--color-info)';
    status = 'Safe with Tips';
    subtitle = 'Minor recommendations.';
  }

  safetyScoreFill.style.stroke = color;
  safetyStatusText.style.color = color;
  safetyStatusText.textContent = status;
  document.querySelector('.gauge-subtitle').textContent = subtitle;
}

// Build HTML for the textarea backdrop highlight layer
function renderBackdrop(text) {
  let html = '';
  let lastIndex = 0;

  const sortedMatches = [...appState.matches].sort((a, b) => a.start - b.start);

  sortedMatches.forEach(match => {
    html += escapeHtml(text.substring(lastIndex, match.start));
    const highlightClass = `highlight-${match.rule.risk}`;
    html += `<mark class="${highlightClass}">${escapeHtml(text.substring(match.start, match.end))}</mark>`;
    lastIndex = match.end;
  });

  html += escapeHtml(text.substring(lastIndex));

  if (text.endsWith('\n')) {
    html += ' ';
  }

  backdrop.innerHTML = html;
}

// Escape HTML utility
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Render Issue Warning Cards in sidebar
function renderIssues() {
  issuesContainer.innerHTML = '';
  
  if (appState.matches.length === 0) {
    issuesContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <svg fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
        </div>
        <h3>No Violations Found</h3>
        <p>Your message is completely clean and complies with general Fiverr safety policies.</p>
      </div>
    `;
    btnAutoFix.disabled = true;
    return;
  }

  btnAutoFix.disabled = false;

  appState.matches.forEach(match => {
    const card = document.createElement('div');
    card.className = `issue-card ${match.rule.risk}`;
    const replacement = getReplacementText(match.keyword);

    card.innerHTML = `
      <div class="issue-header">
        <span class="issue-badge ${match.rule.risk}">${match.rule.risk}</span>
        <span class="issue-keyword">"${escapeHtml(match.keyword)}"</span>
      </div>
      <div class="issue-desc">
        <strong>${escapeHtml(match.rule.name)}:</strong> ${escapeHtml(match.rule.description)}
      </div>
      <div class="issue-footer">
        <div class="issue-tip">💡 Tip: ${escapeHtml(match.rule.tip)}</div>
        <button class="btn btn-secondary btn-fix" data-id="${match.id}">Bypass as "${escapeHtml(replacement)}"</button>
      </div>
    `;

    const fixButton = card.querySelector('.btn-fix');
    if (fixButton) {
      fixButton.addEventListener('click', () => {
        applyQuickFix(match.id);
      });
    }

    issuesContainer.appendChild(card);
  });
}

// Update statistics counters
function updateStatistics(text) {
  const characters = text.length;
  const wordsArray = text.trim().split(/\s+/).filter(Boolean);
  const words = wordsArray.length;
  const readingTime = Math.ceil(words / 200);

  charCountText.textContent = characters;
  wordCountText.textContent = words;
  readTimeText.textContent = words > 0 ? `${readingTime} min read` : '0 min read';
}

// Reset UI state for empty textarea
function updateUIForEmptyState() {
  backdrop.innerHTML = '';
  issuesContainer.innerHTML = `
    <div class="empty-state" style="opacity: 0.6;">
      <div class="empty-icon" style="background: rgba(255, 255, 255, 0.05); color: var(--text-secondary);">
        <svg fill="currentColor" viewBox="0 0 24 24"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
      </div>
      <h3>Start Typing</h3>
      <p>Enter your Fiverr client message above. The real-time checker will scan and flag any sensitive terms.</p>
    </div>
  `;
  updateScoreGauge(100);
  charCountText.textContent = '0';
  wordCountText.textContent = '0';
  readTimeText.textContent = '0 min read';
  btnAutoFix.disabled = true;
}

// Quick Fix single match term (adds underscore after first character)
function applyQuickFix(matchId) {
  const match = appState.matches.find(m => m.id === matchId);
  if (!match) return;

  const replacement = getReplacementText(match.keyword);
  const text = appState.text;
  const newText = text.substring(0, match.start) + replacement + text.substring(match.end);
  
  textarea.value = newText;
  appState.text = newText;
  
  analyzeText();
  showToast(`Replaced with "${replacement}"`);
}

// Auto-Fix All violating terms
function autoFixAll() {
  let text = appState.text;
  
  const fixableMatches = [...appState.matches]
    .sort((a, b) => b.start - a.start); // End to start

  if (fixableMatches.length === 0) {
    showToast('No warnings found.', 'info');
    return;
  }

  fixableMatches.forEach(match => {
    const replacement = getReplacementText(match.keyword);
    text = text.substring(0, match.start) + replacement + text.substring(match.end);
  });

  textarea.value = text;
  appState.text = text;
  analyzeText();
  showToast('All violations auto-corrected with underscores!');
}

// Copy cleaned text to system clipboard
function copyToClipboard() {
  if (!appState.text) {
    showToast('Nothing to copy!', 'info');
    return;
  }

  navigator.clipboard.writeText(appState.text).then(() => {
    showToast('Message copied to clipboard!', 'success');
    
    const originalContent = btnCopy.innerHTML;
    btnCopy.classList.remove('btn-secondary');
    btnCopy.classList.add('btn-success');
    btnCopy.innerHTML = `
      <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
      Copied!
    `;
    
    setTimeout(() => {
      btnCopy.classList.remove('btn-success');
      btnCopy.classList.add('btn-secondary');
      btnCopy.innerHTML = originalContent;
    }, 2000);
  }).catch(err => {
    console.error('Failed to copy: ', err);
    showToast('Failed to copy text.', 'error');
  });
}

// Toggle Light/Dark UI Theme
function toggleTheme() {
  const newTheme = appState.theme === 'dark' ? 'light' : 'dark';
  appState.theme = newTheme;
  localStorage.setItem('fiverr-detector-theme', newTheme);
  
  document.documentElement.setAttribute('data-theme', newTheme);
  updateThemeIcon();
  showToast(`Switched to ${newTheme} theme`);
}

// Theme Icon updating helper
function updateThemeIcon() {
  if (appState.theme === 'dark') {
    themeToggle.innerHTML = `<svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m12.728 12.728l.707.707M12 8a4 4 0 100 8 4 4 0 000-8z"/></svg>`;
  } else {
    themeToggle.innerHTML = `<svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/></svg>`;
  }
}

// Display modern Toast Notification
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let iconSvg = '';
  if (type === 'success') {
    iconSvg = `<svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>`;
  } else {
    iconSvg = `<svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>`;
  }

  toast.innerHTML = `
    ${iconSvg}
    <span>${message}</span>
  `;

  toastContainer.appendChild(toast);
  
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

// Run initializer on load
document.addEventListener('DOMContentLoaded', init);
