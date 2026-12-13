/**
 * QuotaNotification.js — Non-blocking notification for cache quota issues.
 */

/**
 * Show a non-blocking notification about cache quota issues.
 * @param {string} message
 */
export function showQuotaNotification(message) {
  // Check if notification already exists
  let notification = document.getElementById('cache-quota-notification');

  if (!notification) {
    notification = document.createElement('div');
    notification.id = 'cache-quota-notification';
    notification.className = 'cache-quota-notification';
    notification.setAttribute('role', 'status');
    notification.setAttribute('aria-live', 'polite');

    // Style the notification
    Object.assign(notification.style, {
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      padding: '12px 16px',
      backgroundColor: '#fff3cd',
      color: '#856404',
      border: '1px solid #ffc107',
      borderRadius: '4px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
      zIndex: '1000',
      maxWidth: '320px',
      fontSize: '14px',
      lineHeight: '1.4',
    });

    document.body.appendChild(notification);
  }

  notification.textContent = message;
  notification.style.display = 'block';

  // Auto-hide after 5 seconds
  clearTimeout(notification._hideTimeout);
  notification._hideTimeout = setTimeout(() => {
    notification.style.display = 'none';
  }, 5000);
}

/**
 * Hide the quota notification.
 */
export function hideQuotaNotification() {
  const notification = document.getElementById('cache-quota-notification');
  if (notification) {
    notification.style.display = 'none';
  }
}
