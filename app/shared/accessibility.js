/**
 * Accessibility and keyboard navigation utilities
 */

class AccessibilityManager {
  constructor() {
    this.focusableElements = 'a, button, input, textarea, select, [tabindex]';
    this.keyBindings = new Map();
    this.announcements = [];
  }

  /**
   * Initialize accessibility features
   */
  init() {
    this.setupKeyboardNavigation();
    this.setupAriaRoles();
    this.setupLiveRegion();
  }

  /**
   * Setup keyboard shortcuts
   */
  setupKeyboardNavigation() {
    document.addEventListener('keydown', (e) => {
      // Arrow keys for navigation
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        this.handleArrowNavigation(e);
      }

      // Enter for activation
      if (e.key === 'Enter' && e.target.getAttribute('role') === 'button') {
        e.target.click();
      }

      // Escape to close modals/dialogs
      if (e.key === 'Escape') {
        this.handleEscapeKey(e);
      }

      // Alt+I for import
      if (e.altKey && e.key === 'i') {
        const importBtn = document.querySelector('#btn-import');
        importBtn?.click();
      }

      // Alt+/ for help
      if (e.altKey && e.key === '/') {
        this.showKeyboardHelp();
      }
    });
  }

  /**
   * Handle arrow key navigation
   */
  handleArrowNavigation(e) {
    const focusable = Array.from(document.querySelectorAll(this.focusableElements));
    const current = document.activeElement;
    const index = focusable.indexOf(current);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = focusable[index + 1] || focusable[0];
      next?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = focusable[index - 1] || focusable[focusable.length - 1];
      prev?.focus();
    }
  }

  /**
   * Handle Escape key (close detail view, etc.)
   */
  handleEscapeKey(e) {
    const detailSection = document.querySelector('#album-detail');
    if (detailSection && !detailSection.classList.contains('hidden')) {
      const backBtn = document.querySelector('#btn-back');
      backBtn?.click();
    }
  }

  /**
   * Setup ARIA roles for semantic elements
   */
  setupAriaRoles() {
    // Album cards are interactive
    document.querySelectorAll('.album-card').forEach((card) => {
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', card.querySelector('.album-card-title')?.textContent);
    });

    // Photo items are interactive
    document.querySelectorAll('.photo-item').forEach((item) => {
      item.setAttribute('role', 'button');
      item.setAttribute('tabindex', '0');
      item.setAttribute('aria-label', 'Photo');
    });

    // Buttons
    document.querySelectorAll('button').forEach((btn) => {
      btn.setAttribute('role', 'button');
      if (!btn.getAttribute('aria-label')) {
        btn.setAttribute('aria-label', btn.textContent.trim());
      }
    });

    // Navigation
    const nav = document.querySelector('.app-nav');
    if (nav) {
      nav.setAttribute('role', 'navigation');
      nav.setAttribute('aria-label', 'Main navigation');
    }

    // Main content area
    const main = document.querySelector('.app-main');
    if (main) {
      main.setAttribute('role', 'main');
    }

    // Status area
    const status = document.querySelector('.app-footer');
    if (status) {
      status.setAttribute('role', 'contentinfo');
    }
  }

  /**
   * Setup live region for announcements
   */
  setupLiveRegion() {
    let liveRegion = document.querySelector('[role="status"]');
    if (!liveRegion) {
      liveRegion = document.createElement('div');
      liveRegion.setAttribute('role', 'status');
      liveRegion.setAttribute('aria-live', 'polite');
      liveRegion.setAttribute('aria-atomic', 'true');
      liveRegion.style.cssText = `
        position: absolute;
        left: -10000px;
        width: 1px;
        height: 1px;
        overflow: hidden;
      `;
      document.body.appendChild(liveRegion);
    }
    return liveRegion;
  }

  /**
   * Announce message to screen readers
   */
  announce(message) {
    const liveRegion = document.querySelector('[role="status"]');
    if (liveRegion) {
      liveRegion.textContent = message;
      this.announcements.push(message);
    }
  }

  /**
   * Enable drag/drop keyboard alternative (cut/paste)
   */
  setupDragDropKeyboardAlternative() {
    let selectedItem = null;

    document.addEventListener('keydown', (e) => {
      // Ctrl+X or Cmd+X to cut
      if ((e.ctrlKey || e.metaKey) && e.key === 'x') {
        if (e.target.classList.contains('album-card')) {
          selectedItem = e.target.dataset.albumId;
          this.announce(`Album selected for move. Press Ctrl+V to drop.`);
        }
      }

      // Ctrl+V or Cmd+V to paste
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        if (selectedItem && e.target.classList.contains('album-card')) {
          const targetId = e.target.dataset.albumId;
          const event = new CustomEvent('album-reorder', {
            detail: { sourceId: selectedItem, targetId },
          });
          document.dispatchEvent(event);
          this.announce(`Album moved. New position: ${e.target.querySelector('.album-card-title')?.textContent}`);
          selectedItem = null;
        }
      }
    });
  }

  /**
   * Show keyboard help dialog
   */
  showKeyboardHelp() {
    const helpDialog = document.createElement('div');
    helpDialog.setAttribute('role', 'dialog');
    helpDialog.setAttribute('aria-label', 'Keyboard shortcuts help');
    helpDialog.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: white;
      padding: 24px;
      border-radius: 8px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
      z-index: 1000;
      max-width: 400px;
    `;

    const shortcuts = [
      ['↑/↓', 'Navigate between elements'],
      ['Enter', 'Activate button or open album'],
      ['Escape', 'Close detail view or dialog'],
      ['Alt+I', 'Import photos'],
      ['Ctrl+X', 'Cut (select album for move)'],
      ['Ctrl+V', 'Paste (drop album at new position)'],
      ['Alt+/', 'Show this help'],
    ];

    let html = '<h2 style="margin-top: 0;">Keyboard Shortcuts</h2>';
    html += '<table style="width: 100%; border-collapse: collapse;">';
    shortcuts.forEach(([key, description]) => {
      html += `
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 8px; font-weight: 600; width: 100px;">${key}</td>
          <td style="padding: 8px;">${description}</td>
        </tr>
      `;
    });
    html += '</table>';
    html += `
      <button
        style="margin-top: 16px; padding: 8px 16px; background: #1976d2; color: white; border: none; border-radius: 4px; cursor: pointer;"
        onclick="this.parentElement.remove()"
      >
        Close
      </button>
    `;

    helpDialog.innerHTML = html;
    document.body.appendChild(helpDialog);
    helpDialog.querySelector('button').focus();
  }

  /**
   * Add ARIA labels for dynamic content
   */
  updateAriaLabel(element, label) {
    element.setAttribute('aria-label', label);
  }

  /**
   * Set focus to element
   */
  setFocus(selector) {
    const element = document.querySelector(selector);
    if (element) {
      element.focus();
      element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  /**
   * Check if element is focusable
   */
  isFocusable(element) {
    return element.matches(this.focusableElements) && !element.disabled;
  }

  /**
   * Get all keyboard shortcuts
   */
  getShortcuts() {
    return [
      { key: 'ArrowUp/ArrowDown', action: 'Navigate between elements' },
      { key: 'Enter', action: 'Activate button or open album' },
      { key: 'Escape', action: 'Close detail view or dialog' },
      { key: 'Alt+I', action: 'Import photos' },
      { key: 'Ctrl+X', action: 'Cut (select album for move)' },
      { key: 'Ctrl+V', action: 'Paste (drop album at new position)' },
      { key: 'Alt+/', action: 'Show keyboard help' },
    ];
  }
}

module.exports = AccessibilityManager;
