/**
 * PayFlow JavaScript SDK v1.0.0
 * Accept Cardano payments on your website
 *
 * Usage:
 *   <script src="https://your-domain.com/sdk/payflow.js"></script>
 *   <script>
 *     PayFlow.init({ publicKey: 'pk_test_xxx' });
 *     PayFlow.createButton('#pay-button', { amount: 10, currency: 'ADA' });
 *   </script>
 */

(function(window) {
  'use strict';

  // Configuration
  const VERSION = '1.0.0';
  let config = {
    publicKey: null,
    apiUrl: null, // Auto-detected from script src
    debug: false
  };

  // Auto-detect API URL from script source
  function detectApiUrl() {
    const scripts = document.getElementsByTagName('script');
    for (let i = 0; i < scripts.length; i++) {
      const src = scripts[i].src;
      if (src && src.includes('payflow.js')) {
        const url = new URL(src);
        return url.origin;
      }
    }
    return window.location.origin;
  }

  // Logging utility
  function log(...args) {
    if (config.debug) {
      console.log('[PayFlow]', ...args);
    }
  }

  // Initialize the SDK
  function init(options) {
    if (!options.publicKey) {
      console.error('[PayFlow] publicKey is required');
      return;
    }

    config.publicKey = options.publicKey;
    config.apiUrl = options.apiUrl || detectApiUrl();
    config.debug = options.debug || false;

    log('Initialized with config:', { publicKey: config.publicKey.slice(0, 12) + '...', apiUrl: config.apiUrl });
  }

  // Create a checkout session via API
  async function createCheckoutSession(options) {
    if (!config.publicKey) {
      throw new Error('PayFlow not initialized. Call PayFlow.init() first.');
    }

    const response = await fetch(`${config.apiUrl}/api/v1/checkout/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.publicKey}` // Using public key for client-side
      },
      body: JSON.stringify({
        amount: options.amount,
        currency: options.currency || 'ADA',
        description: options.description,
        item_name: options.itemName || options.description,
        external_id: options.externalId,
        metadata: options.metadata,
        success_url: options.successUrl,
        cancel_url: options.cancelUrl
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Failed to create checkout session');
    }

    return response.json();
  }

  // Create a payment button
  function createButton(selector, options) {
    const container = typeof selector === 'string'
      ? document.querySelector(selector)
      : selector;

    if (!container) {
      console.error('[PayFlow] Container not found:', selector);
      return;
    }

    const style = options.style || {};
    const theme = style.theme || 'dark';
    const size = style.size || 'medium';
    const shape = style.shape || 'rounded';
    const label = style.label || `Pay ${options.amount} ADA`;

    // Create button element
    const button = document.createElement('button');
    button.className = `payflow-button payflow-${theme} payflow-${size} payflow-${shape}`;
    button.innerHTML = `
      <svg class="payflow-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <path d="M12 6v12M6 12h12"/>
      </svg>
      <span class="payflow-label">${label}</span>
    `;

    // Add styles
    addButtonStyles();

    // Handle click
    button.addEventListener('click', async () => {
      button.disabled = true;
      button.classList.add('payflow-loading');

      try {
        const session = await createCheckoutSession(options);
        log('Checkout session created:', session.id);

        // Open payment modal or redirect
        if (options.mode === 'redirect') {
          window.location.href = session.payment_url;
        } else {
          openPaymentModal(session, options);
        }
      } catch (error) {
        console.error('[PayFlow] Error:', error);
        if (options.onError) {
          options.onError(error);
        }
      } finally {
        button.disabled = false;
        button.classList.remove('payflow-loading');
      }
    });

    container.appendChild(button);
    return button;
  }

  // Open payment modal
  function openPaymentModal(session, options) {
    // Create modal overlay
    const overlay = document.createElement('div');
    overlay.className = 'payflow-modal-overlay';
    overlay.innerHTML = `
      <div class="payflow-modal">
        <div class="payflow-modal-header">
          <h3>Complete Payment</h3>
          <button class="payflow-modal-close">&times;</button>
        </div>
        <div class="payflow-modal-content">
          <div class="payflow-amount">${session.amount} ${session.currency}</div>
          <div class="payflow-description">${session.description || session.item_name || 'Payment'}</div>

          <div class="payflow-qr-container">
            <img class="payflow-qr" src="${session.qr_code_url}" alt="Payment QR Code" />
          </div>

          <div class="payflow-address-container">
            <label>Payment Address</label>
            <div class="payflow-address">
              <code>${session.payment_address}</code>
              <button class="payflow-copy" data-address="${session.payment_address}">Copy</button>
            </div>
          </div>

          <div class="payflow-status">
            <div class="payflow-spinner"></div>
            <span>Waiting for payment...</span>
          </div>
        </div>
      </div>
    `;

    // Add modal styles
    addModalStyles();

    document.body.appendChild(overlay);

    // Handle close
    const closeBtn = overlay.querySelector('.payflow-modal-close');
    closeBtn.addEventListener('click', () => {
      overlay.remove();
      if (options.onCancel) {
        options.onCancel();
      }
    });

    // Handle overlay click
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.remove();
        if (options.onCancel) {
          options.onCancel();
        }
      }
    });

    // Handle copy
    const copyBtn = overlay.querySelector('.payflow-copy');
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(session.payment_address);
      copyBtn.textContent = 'Copied!';
      setTimeout(() => {
        copyBtn.textContent = 'Copy';
      }, 2000);
    });

    // Poll for payment status
    pollPaymentStatus(session.id, overlay, options);
  }

  // Poll for payment status
  async function pollPaymentStatus(sessionId, modal, options) {
    const statusEl = modal.querySelector('.payflow-status span');
    let attempts = 0;
    const maxAttempts = 360; // 30 minutes at 5 second intervals

    const poll = async () => {
      try {
        const response = await fetch(`${config.apiUrl}/api/v1/checkout/sessions/${sessionId}`, {
          headers: {
            'Authorization': `Bearer ${config.publicKey}`
          }
        });

        if (!response.ok) {
          throw new Error('Failed to check payment status');
        }

        const session = await response.json();
        log('Payment status:', session.status, session.payment_status);

        if (session.status === 'completed' || session.payment_status === 'paid' || session.payment_status === 'overpaid') {
          statusEl.textContent = 'Payment confirmed!';
          modal.querySelector('.payflow-spinner').style.display = 'none';

          setTimeout(() => {
            modal.remove();
            if (options.onSuccess) {
              options.onSuccess({
                session_id: sessionId,
                tx_hash: session.tx_hash,
                amount_received: session.amount_received,
                status: session.payment_status
              });
            }
            if (options.successUrl) {
              window.location.href = options.successUrl.replace('{CHECKOUT_SESSION_ID}', sessionId);
            }
          }, 1500);
          return;
        }

        if (session.status === 'expired' || session.status === 'cancelled') {
          statusEl.textContent = 'Payment expired';
          modal.querySelector('.payflow-spinner').style.display = 'none';
          if (options.onError) {
            options.onError(new Error('Payment expired'));
          }
          return;
        }

        if (session.payment_status === 'partial') {
          statusEl.textContent = `Partial payment received: ${session.amount_received} ADA`;
        }

        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        }
      } catch (error) {
        console.error('[PayFlow] Poll error:', error);
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        }
      }
    };

    poll();
  }

  // Checkout function (programmatic)
  function checkout(options) {
    return new Promise((resolve, reject) => {
      createCheckoutSession(options)
        .then(session => {
          openPaymentModal(session, {
            ...options,
            onSuccess: (result) => {
              resolve(result);
              if (options.onSuccess) options.onSuccess(result);
            },
            onError: (error) => {
              reject(error);
              if (options.onError) options.onError(error);
            },
            onCancel: () => {
              reject(new Error('Payment cancelled'));
              if (options.onCancel) options.onCancel();
            }
          });
        })
        .catch(reject);
    });
  }

  // Add button styles
  function addButtonStyles() {
    if (document.getElementById('payflow-button-styles')) return;

    const style = document.createElement('style');
    style.id = 'payflow-button-styles';
    style.textContent = `
      .payflow-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        border: none;
        cursor: pointer;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-weight: 600;
        transition: all 0.2s ease;
      }

      .payflow-button:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }

      .payflow-button.payflow-loading .payflow-icon {
        animation: payflow-spin 1s linear infinite;
      }

      @keyframes payflow-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      .payflow-icon {
        width: 20px;
        height: 20px;
      }

      /* Themes */
      .payflow-dark {
        background: linear-gradient(135deg, #0891b2 0%, #06b6d4 100%);
        color: white;
      }
      .payflow-dark:hover:not(:disabled) {
        background: linear-gradient(135deg, #0e7490 0%, #0891b2 100%);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(8, 145, 178, 0.3);
      }

      .payflow-light {
        background: white;
        color: #0891b2;
        border: 2px solid #0891b2;
      }
      .payflow-light:hover:not(:disabled) {
        background: #f0fdfa;
      }

      /* Sizes */
      .payflow-small {
        padding: 8px 16px;
        font-size: 14px;
      }
      .payflow-medium {
        padding: 12px 24px;
        font-size: 16px;
      }
      .payflow-large {
        padding: 16px 32px;
        font-size: 18px;
      }

      /* Shapes */
      .payflow-square {
        border-radius: 4px;
      }
      .payflow-rounded {
        border-radius: 12px;
      }
      .payflow-pill {
        border-radius: 50px;
      }
    `;
    document.head.appendChild(style);
  }

  // Add modal styles
  function addModalStyles() {
    if (document.getElementById('payflow-modal-styles')) return;

    const style = document.createElement('style');
    style.id = 'payflow-modal-styles';
    style.textContent = `
      .payflow-modal-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        padding: 20px;
        animation: payflow-fadeIn 0.2s ease;
      }

      @keyframes payflow-fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      .payflow-modal {
        background: #1a1a2e;
        border-radius: 16px;
        width: 100%;
        max-width: 400px;
        overflow: hidden;
        animation: payflow-slideUp 0.3s ease;
      }

      @keyframes payflow-slideUp {
        from { transform: translateY(20px); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }

      .payflow-modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        border-bottom: 1px solid rgba(255,255,255,0.1);
      }

      .payflow-modal-header h3 {
        margin: 0;
        color: white;
        font-size: 18px;
        font-weight: 600;
      }

      .payflow-modal-close {
        background: none;
        border: none;
        color: rgba(255,255,255,0.5);
        font-size: 24px;
        cursor: pointer;
        padding: 0;
        line-height: 1;
      }
      .payflow-modal-close:hover {
        color: white;
      }

      .payflow-modal-content {
        padding: 24px;
        text-align: center;
      }

      .payflow-amount {
        font-size: 32px;
        font-weight: 700;
        color: #06b6d4;
        margin-bottom: 8px;
      }

      .payflow-description {
        color: rgba(255,255,255,0.6);
        margin-bottom: 24px;
      }

      .payflow-qr-container {
        background: white;
        border-radius: 12px;
        padding: 16px;
        display: inline-block;
        margin-bottom: 20px;
      }

      .payflow-qr {
        width: 200px;
        height: 200px;
        display: block;
      }

      .payflow-address-container {
        text-align: left;
        margin-bottom: 20px;
      }

      .payflow-address-container label {
        display: block;
        color: rgba(255,255,255,0.5);
        font-size: 12px;
        text-transform: uppercase;
        margin-bottom: 8px;
      }

      .payflow-address {
        display: flex;
        align-items: center;
        gap: 8px;
        background: rgba(255,255,255,0.05);
        border-radius: 8px;
        padding: 12px;
      }

      .payflow-address code {
        flex: 1;
        font-size: 11px;
        color: rgba(255,255,255,0.8);
        word-break: break-all;
      }

      .payflow-copy {
        background: #06b6d4;
        border: none;
        color: white;
        padding: 6px 12px;
        border-radius: 6px;
        font-size: 12px;
        cursor: pointer;
        white-space: nowrap;
      }
      .payflow-copy:hover {
        background: #0891b2;
      }

      .payflow-status {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        color: rgba(255,255,255,0.6);
        font-size: 14px;
      }

      .payflow-spinner {
        width: 20px;
        height: 20px;
        border: 2px solid rgba(255,255,255,0.2);
        border-top-color: #06b6d4;
        border-radius: 50%;
        animation: payflow-spin 1s linear infinite;
      }
    `;
    document.head.appendChild(style);
  }

  // Public API
  window.PayFlow = {
    version: VERSION,
    init: init,
    createButton: createButton,
    checkout: checkout,
    createCheckoutSession: createCheckoutSession
  };

})(window);
