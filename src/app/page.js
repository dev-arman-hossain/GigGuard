"use client";

import { useState, useEffect, useRef } from "react";

// Definition of warning categories and detection rules
const rules = [
  // --- CONTACT METHODS (যোগাযোগের মাধ্যম Related) ---
  {
    id: "email-address",
    category: "contact",
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i,
    risk: "critical",
    name: "Email Address",
    description: "Sharing direct email addresses violates Fiverr's Terms of Service.",
    tip: "Keep all communications within Fiverr."
  },
  {
    id: "contact-words",
    category: "contact",
    pattern: /\b(contact|skype|zoom|whatsapp|whats app|email|e-mail|messenger|voicemail|voice mail)\b/i,
    risk: "critical",
    name: "Contact Platform Mention",
    description: "Direct contact methods or voice message mentions are strictly restricted.",
    tip: "Use Fiverr's built-in chat or integrated scheduler."
  },
  {
    id: "outside-fiverr",
    category: "contact",
    pattern: /\boutside of fiverr\b/i,
    risk: "critical",
    name: "Outside Communication",
    description: "Fiverr monitors references to off-platform communication.",
    tip: "Keep conversations within Fiverr's chat interface."
  },
  {
    id: "other-places",
    category: "contact",
    pattern: /\bi work in other places besides fiverr\b/i,
    risk: "critical",
    name: "Off-Platform Working",
    description: "Offering to work on other platforms or sites violates Fiverr TOS.",
    tip: "Discuss and complete orders exclusively on Fiverr."
  },
  {
    id: "social-media",
    category: "contact",
    pattern: /\b(facebook|fb|instagram|insta|ig|linkedin|twitter|x\.com|telegram|discord|viber|wechat)\b/i,
    risk: "critical",
    name: "Social Media Referral",
    description: "Sharing social media profiles or handles is prohibited.",
    tip: "Keep profiles and conversations internal."
  },

  // --- PAYMENTS (পেমেন্ট Related) ---
  {
    id: "payment-methods",
    category: "payment",
    pattern: /\b(paypal|payoneer|bank account|credit card|transferwise|wise|western union|westernunion|cash|wire|crypto|bitcoin|btc|usdt)\b/i,
    risk: "critical",
    name: "Off-Platform Payment Method",
    description: "Direct payment processors are strictly prohibited to prevent off-platform deals.",
    tip: "Complete all transactions using Fiverr orders."
  },
  {
    id: "payment-words",
    category: "payment",
    pattern: /\b(pay|payment|money)\b/i,
    risk: "warning",
    name: "Payment Reference",
    description: "Mentioning pay or payment is monitored and can trigger quality checks.",
    tip: "Refer to 'custom offers' or 'order budgets' instead."
  },

  // --- OTHER MARKETPLACES (অন্য মার্কেটপ্লেস Related) ---
  {
    id: "other-marketplaces",
    category: "marketplace",
    pattern: /\b(peopleperhour|upwork|freelancer)\b/i,
    risk: "critical",
    name: "Competitor Marketplace",
    description: "Mentioning competitor freelancing sites is not allowed.",
    tip: "Focus on providing Fiverr services."
  },

  // --- REVIEWS / RATINGS (রিভিও বা রেটিং Related) ---
  {
    id: "reviews-ratings",
    category: "review",
    // "review" is only flagged when combined with stars, quality words, or action phrases.
    // Plain usage like "review the website" / "review the changes" is intentionally excluded.
    pattern: /\b(?:positive\s+)?rating[s]?\b|\b(?:positive|negative)\s+feedback\b|\bfeedback\b|\b(?:five|5)[\s-]?star[s]?\b|\b\d+[\s-]?star[s]?\b|\b(?:good|bad|great|poor|terrible|positive|negative)\s+reviews?\b|\b(?:\d+[\s-]?star[s]?\s+|(?:five|5)[\s-]?star[s]?\s+|star[s]?\s+)reviews?\b|\bleave\s+(?:a\s+)?reviews?\b|\b(?:give|get|write|drop|post|request)\s+(?:a\s+)?(?:(?:good|bad|positive|negative)\s+)?reviews?\b/i,
    risk: "critical",
    name: "Feedback Manipulation",
    description: "Requesting star ratings, quality reviews, or feedback manipulation is highly prohibited.",
    tip: "Fiverr prompts the client for reviews automatically. Never ask for a rating."
  },

  // --- BEHAVIOR / ACTIVITIES (কর্মকাণ্ড Related) ---
  {
    id: "behavior-issues",
    category: "behavior",
    pattern: /\b(spamming|spam|empty delivery|partial delivery|parcial delivery|unprofessional behavior|unprofessional)\b/i,
    risk: "warning",
    name: "Unprofessional Conduct",
    description: "Phrases relating to spam, empty deliveries, or unprofessional conduct can flag messages.",
    tip: "Deliver final projects strictly through the official delivery button."
  }
];

export default function FiverrPrivacyDetector() {
  const [text, setText] = useState("");
  const [matches, setMatches] = useState([]);
  const [score, setScore] = useState(100);
  const [theme, setTheme] = useState("dark");
  const [activeTab, setActiveTab] = useState("tabContactPay");
  const [toasts, setToasts] = useState([]);
  const [copySuccess, setCopySuccess] = useState(false);

  const textareaRef = useRef(null);
  const backdropRef = useRef(null);

  // Sync HTML data-theme attribute on theme state change
  useEffect(() => {
    const savedTheme = localStorage.getItem("fiverr-detector-theme") || "dark";
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("fiverr-detector-theme", newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
    showToast(`Switched to ${newTheme} theme`, "info");
  };

  const showToast = (message, type = "success") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  // Helper to generate replacement text
  const getReplacementText = (keyword) => {
    if (!keyword) return keyword;
    // Email address: replace @ with " at "
    // e.g. arman@gmail.com -> arman at gmail.com
    if (keyword.includes("@")) {
      return keyword.replace(/@/g, " at ");
    }
    // Replace "outside of" with "except", keeping the rest of the phrase
    // e.g. "outside of Fiverr" -> "except Fiverr"
    if (/outside\s+of\b/i.test(keyword)) {
      return keyword.replace(/outside\s+of\b/i, (match) => {
        if (match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()) {
          return "Except";
        }
        return "except";
      });
    }
    // Replace "feedback" with "response", preserving capitalization
    if (/^feedback$/i.test(keyword)) {
      if (keyword === keyword.toUpperCase()) return "RESPONSE";
      if (keyword[0] === keyword[0].toUpperCase()) return "Response";
      return "response";
    }
    // For review/reviews inside multi-word phrases (e.g. "good review", "5 star reviews"),
    // only underscore the word "review" itself — keep the surrounding words intact.
    if (/\breviews?\b/i.test(keyword)) {
      return keyword.replace(/\b(review)(s?)\b/gi, (match, word, plural) => {
        if (word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()) {
          return "R_eview" + plural;
        }
        return "r_eview" + plural;
      });
    }
    if (keyword.length < 2) return keyword;
    return keyword[0] + "_" + keyword.slice(1);
  };

  // Run detection parser
  const analyzeText = (inputText) => {
    if (!inputText) {
      setMatches([]);
      setScore(100);
      return;
    }

    let allMatches = [];

    // Scan for violations
    rules.forEach((rule) => {
      const globalRegex = new RegExp(rule.pattern.source, "gi");
      let match;

      while ((match = globalRegex.exec(inputText)) !== null) {
        if (match.index === globalRegex.lastIndex) {
          globalRegex.lastIndex++;
        }

        allMatches.push({
          id: `${rule.id}-${match.index}`,
          ruleId: rule.id,
          start: match.index,
          end: match.index + match[0].length,
          keyword: match[0],
          rule: rule
        });
      }
    });

    // Resolve overlaps
    allMatches.sort((a, b) => {
      if (a.start !== b.start) {
        return a.start - b.start;
      }
      return (b.end - b.start) - (a.end - a.start);
    });

    let resolvedMatches = [];
    let lastEnd = -1;

    allMatches.forEach((match) => {
      if (match.start >= lastEnd) {
        resolvedMatches.push(match);
        lastEnd = match.end;
      }
    });

    setMatches(resolvedMatches);

    // Calculate score
    let newScore = 100;
    resolvedMatches.forEach((match) => {
      if (match.rule.risk === "critical") {
        newScore -= 20;
      } else if (match.rule.risk === "warning") {
        newScore -= 10;
      } else {
        newScore -= 5;
      }
    });
    setScore(Math.max(0, newScore));
  };

  const handleTextareaChange = (e) => {
    const val = e.target.value;
    setText(val);
    analyzeText(val);
  };

  const handleScroll = () => {
    if (textareaRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = textareaRef.current.scrollTop;
      backdropRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  const applyQuickFix = (matchId) => {
    const match = matches.find((m) => m.id === matchId);
    if (!match) return;

    const replacement = getReplacementText(match.keyword);
    const newText = text.substring(0, match.start) + replacement + text.substring(match.end);
    
    setText(newText);
    analyzeText(newText);
    showToast(`Replaced with "${replacement}"`);
  };

  const autoFixAll = () => {
    let newText = text;
    
    const sorted = [...matches].sort((a, b) => b.start - a.start);
    if (sorted.length === 0) {
      showToast("No warnings found.", "info");
      return;
    }

    sorted.forEach((match) => {
      const replacement = getReplacementText(match.keyword);
      newText = newText.substring(0, match.start) + replacement + newText.substring(match.end);
    });

    setText(newText);
    analyzeText(newText);
    showToast("All violations auto-corrected!");
  };

  // Fix only the first remaining violation (step-through mode)
  const fixNext = () => {
    if (matches.length === 0) {
      showToast("No more violations to fix!", "info");
      return;
    }
    const first = matches[0];
    const replacement = getReplacementText(first.keyword);
    const newText = text.substring(0, first.start) + replacement + text.substring(first.end);
    setText(newText);
    analyzeText(newText);
    const remaining = matches.length - 1;
    showToast(
      remaining > 0
        ? `Fixed "${first.keyword}" → "${replacement}". ${remaining} left.`
        : `Fixed "${first.keyword}" → "${replacement}". All clear! ✅`
    );
  };

  const copyToClipboard = () => {
    if (!text) {
      showToast("Nothing to copy!", "info");
      return;
    }

    navigator.clipboard.writeText(text).then(() => {
      showToast("Message copied to clipboard!", "success");
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }).catch(() => {
      showToast("Failed to copy text.", "error");
    });
  };

  // Escape HTML
  const escapeHtml = (str) => {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  // Build backdrop overlay highlights
  const renderBackdropHtml = () => {
    if (!text) return "";
    let html = "";
    let lastIndex = 0;

    const sortedMatches = [...matches].sort((a, b) => a.start - b.start);

    sortedMatches.forEach((match) => {
      html += escapeHtml(text.substring(lastIndex, match.start));
      const highlightClass = `highlight-${match.rule.risk}`;
      html += `<mark class="${highlightClass}">${escapeHtml(text.substring(match.start, match.end))}</mark>`;
      lastIndex = match.end;
    });

    html += escapeHtml(text.substring(lastIndex));

    if (text.endsWith("\n")) {
      html += " ";
    }

    return html;
  };

  // Stats
  const charCount = text.length;
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const readingTime = Math.ceil(words / 200);

  // SVG circular gauge properties
  const maxDash = 220;
  const dashoffset = maxDash - (score / 100) * maxDash;

  const getScoreColor = () => {
    if (score < 50) return "var(--color-critical)";
    if (score < 80) return "var(--color-warning)";
    if (score < 100) return "var(--color-info)";
    return "var(--color-safe)";
  };

  const getScoreStatus = () => {
    if (score < 50) return "High Risk";
    if (score < 80) return "Moderate Warning";
    if (score < 100) return "Safe with Tips";
    return "Safe";
  };

  const getScoreSubtitle = () => {
    if (score < 50) return "Account alert risk!";
    if (score < 80) return "Review warnings below.";
    if (score < 100) return "Minor recommendations.";
    return "Message looks solid!";
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header>
        <div className="brand">
          <div className="brand-icon">G</div>
          <div className="brand-title">
            <h1>GigGuard</h1>
            <span>Fiverr message safety checker — stay TOS compliant</span>
          </div>
        </div>
        <div className="header-controls">
          <button onClick={toggleTheme} className="btn-icon" title="Toggle Theme" aria-label="Toggle Theme">
            {theme === "dark" ? (
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m12.728 12.728l.707.707M12 8a4 4 0 100 8 4 4 0 000-8z"/>
              </svg>
            ) : (
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Main Grid Dashboard */}
      <div className="dashboard-grid">
        {/* Editor Panel */}
        <section className="glass-panel editor-panel">
          <div className="editor-header">
            <div className="panel-title">
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
              </svg>
              <span>Client Message Editor</span>
            </div>
          </div>

          {/* Editor Workspace */}
          <div className="editor-workspace">
            <div className="editor-wrapper">
              <div 
                ref={backdropRef}
                className="editor-backdrop"
                dangerouslySetInnerHTML={{ __html: renderBackdropHtml() }}
              />
              <textarea 
                ref={textareaRef}
                value={text}
                onChange={handleTextareaChange}
                onScroll={handleScroll}
                className="editor-textarea" 
                placeholder="Type or paste your Fiverr client message here... e.g. 'Hey, send me your email and we can hop on a Skype call to talk about the payment via PayPal. Also, please do my homework and give me a 5 star review after!'" 
                spellCheck="false"
              />
            </div>
          </div>

          {/* Stats and Actions */}
          <div className="editor-footer">
            <div className="editor-stats">
              <div className="stat-item">Characters: <span>{charCount}</span></div>
              <div className="stat-item">Words: <span>{words}</span></div>
              <div className="stat-item">Reading Time: <span>{words > 0 ? `${readingTime} min read` : "0 min read"}</span></div>
            </div>
            <div className="editor-actions">
              <button onClick={autoFixAll} className="btn btn-primary" disabled={matches.length === 0}>
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/>
                </svg>
                Auto-Insert Underscores
              </button>
              <button onClick={fixNext} className="btn btn-fix-next" disabled={matches.length === 0}>
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7"/>
                </svg>
                Fix Next
                {matches.length > 0 && (
                  <span className="fix-next-badge">{matches.length}</span>
                )}
              </button>
              <button 
                onClick={copyToClipboard} 
                className={`btn ${copySuccess ? "btn-success" : "btn-secondary"}`}
              >
                {copySuccess ? (
                  <>
                    <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                    </svg>
                    Copied!
                  </>
                ) : (
                  <>
                    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"/>
                    </svg>
                    Copy Message
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Sidebar Panel */}
        <section className="glass-panel sidebar-panel">
          {/* Safety Gauge */}
          <div className="safety-gauge-container">
            <div className="gauge-svg-container">
              <svg className="gauge-svg" viewBox="0 0 80 80">
                <circle className="gauge-bg" cx="40" cy="40" r="35"></circle>
                <circle 
                  className="gauge-fill" 
                  cx="40" 
                  cy="40" 
                  r="35"
                  style={{
                    strokeDashoffset: dashoffset,
                    stroke: getScoreColor()
                  }}
                ></circle>
              </svg>
              <div className="gauge-percentage">{score}%</div>
            </div>
            <div className="gauge-info">
              <div className="gauge-status" style={{ color: getScoreColor() }}>{getScoreStatus()}</div>
              <div className="gauge-subtitle">{getScoreSubtitle()}</div>
            </div>
          </div>

          <div className="panel-title">
            <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
            </svg>
            <span>Detected Warnings</span>
          </div>

          {/* Warnings Feed */}
          <div className="issues-container">
            {matches.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <svg fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                  </svg>
                </div>
                <h3>No Violations Found</h3>
                <p>Your message is completely clean and complies with general Fiverr safety policies.</p>
              </div>
            ) : (
              matches.map((match) => {
                const replacement = getReplacementText(match.keyword);
                return (
                  <div key={match.id} className={`issue-card ${match.rule.risk}`}>
                    <div className="issue-header">
                      <span className={`issue-badge ${match.rule.risk}`}>{match.rule.risk}</span>
                      <span className="issue-keyword">"{match.keyword}"</span>
                    </div>
                    <div className="issue-desc">
                      <strong>{match.rule.name}:</strong> {match.rule.description}
                    </div>
                    <div className="issue-footer">
                      <div className="issue-tip">💡 Tip: {match.rule.tip}</div>
                      <button 
                        onClick={() => applyQuickFix(match.id)} 
                        className="btn btn-secondary btn-fix"
                      >
                        Bypass as "{replacement}"
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Info Tab Section */}
      <section className="glass-panel info-section">
        <div className="panel-title">
          <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
          </svg>
          <span>Fiverr Communication Policy Guide</span>
        </div>

        <div className="guide-tabs">
          <button 
            onClick={() => setActiveTab("tabContactPay")} 
            className={`tab-btn ${activeTab === "tabContactPay" ? "active" : ""}`}
          >
            Contact & Payments
          </button>
          <button 
            onClick={() => setActiveTab("tabMarketReviews")} 
            className={`tab-btn ${activeTab === "tabMarketReviews" ? "active" : ""}`}
          >
            Marketplaces & Reviews
          </button>
          <button 
            onClick={() => setActiveTab("tabBypass")} 
            className={`tab-btn ${activeTab === "tabBypass" ? "active" : ""}`}
          >
            Bypass Method
          </button>
        </div>

        {/* Tab Content: Contact & Payments */}
        <div id="tabContactPay" className={`tab-content ${activeTab === "tabContactPay" ? "active" : ""}`}>
          <div className="guide-grid">
            <div className="guide-card" style={{ borderLeft: "4px solid var(--color-critical)" }}>
              <h4>যোগাযোগের মাধ্যম Related</h4>
              <ul>
                <li><strong>Restricted Platforms:</strong> Whatsapp, Skype, Zoom, Messenger, Telegram, Discord, Viber, WeChat</li>
                <li><strong>Contact Keywords:</strong> Contact, Email, E-mail, Voicemail (often flagged)</li>
                <li><strong>Off-Platform Referrals:</strong> "Outside of Fiverr", "I work in other places besides Fiverr"</li>
                <li><strong>Social Media Profiles:</strong> Facebook, Instagram, LinkedIn, Twitter, etc.</li>
              </ul>
            </div>
            <div className="guide-card" style={{ borderLeft: "4px solid var(--color-critical)" }}>
              <h4>পেমেন্ট Related</h4>
              <ul>
                <li><strong>Restricted Platforms:</strong> Paypal, Payoneer, Transferwise, Wise, Western Union</li>
                <li><strong>Payment Details:</strong> Bank Account, Credit card details, Wire</li>
                <li><strong>General Terms:</strong> Pay, Payment, Money, Cash, Dollars</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Tab Content: Marketplaces & Reviews */}
        <div id="tabMarketReviews" className={`tab-content ${activeTab === "tabMarketReviews" ? "active" : ""}`}>
          <div className="guide-grid">
            <div className="guide-card" style={{ borderLeft: "4px solid var(--color-critical)" }}>
              <h4>অন্য মার্কেটপ্লেস Related</h4>
              <ul>
                <li><strong>Competitors:</strong> Upwork, Freelancer.com, Peopleperhour</li>
                <li>Avoid mentioning other sites where you offer services to prevent system flags.</li>
              </ul>
            </div>
            <div className="guide-card" style={{ borderLeft: "4px solid var(--color-critical)" }}>
              <h4>রিভিও বা রেটিং Related</h4>
              <ul>
                <li><strong>Feedback Requests:</strong> Reviews, Positive Rating, Five Star, Positive/Negative Feedback</li>
                <li>Fiverr strictly prohibits requesting client reviews or rating scores.</li>
              </ul>
            </div>
            <div className="guide-card" style={{ borderLeft: "4px solid var(--color-warning)" }}>
              <h4>নিষিদ্ধ কর্মকাণ্ড Related</h4>
              <ul>
                <li><strong>Spamming:</strong> Bulk cold messaging client inbox is banned.</li>
                <li><strong>Empty/Partial Delivery:</strong> Delivering placeholders or partial works to stop timers.</li>
                <li><strong>Unprofessional Behavior:</strong> Rude remarks or terms.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Tab Content: Bypass */}
        <div id="tabBypass" className={`tab-content ${activeTab === "tabBypass" ? "active" : ""}`}>
          <div className="guide-grid">
            <div className="guide-card">
              <h4>Underscore Insertion Method (আন্ডারস্কোর পদ্ধতি)</h4>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "12px" }}>
                To prevent Fiverr's automatic keyword scanning bots from triggering alerts on normal discussion words, you can place an underscore after the first character of the word.
              </p>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-color)", color: "var(--text-main)" }}>
                    <th style={{ padding: "6px 0" }}>Original Word</th>
                    <th style={{ padding: "6px 0" }}>Safe Bypass Format</th>
                  </tr>
                </thead>
                <tbody style={{ color: "var(--text-secondary)" }}>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                    <td style={{ padding: "6px 0", fontFamily: "var(--font-mono)" }}>paypal</td>
                    <td style={{ padding: "6px 0", color: "var(--color-safe)", fontFamily: "var(--font-mono)" }}>p_aypal</td>
                  </tr>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                    <td style={{ padding: "6px 0", fontFamily: "var(--font-mono)" }}>whatsapp</td>
                    <td style={{ padding: "6px 0", color: "var(--color-safe)", fontFamily: "var(--font-mono)" }}>w_hatsapp</td>
                  </tr>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                    <td style={{ padding: "6px 0", fontFamily: "var(--font-mono)" }}>skype</td>
                    <td style={{ padding: "6px 0", color: "var(--color-safe)", fontFamily: "var(--font-mono)" }}>s_kype</td>
                  </tr>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                    <td style={{ padding: "6px 0", fontFamily: "var(--font-mono)" }}>reviews</td>
                    <td style={{ padding: "6px 0", color: "var(--color-safe)", fontFamily: "var(--font-mono)" }}>r_eviews</td>
                  </tr>
                  <tr>
                    <td style={{ padding: "6px 0", fontFamily: "var(--font-mono)" }}>email</td>
                    <td style={{ padding: "6px 0", color: "var(--color-safe)", fontFamily: "var(--font-mono)" }}>e_mail</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Toast Notification Container */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === "success" ? (
              <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
              </svg>
            ) : (
              <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
              </svg>
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
