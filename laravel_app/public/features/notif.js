/**
 * Notification Feature Module
 * Capstone Smart Warehouse Dashboard
 * Local Notification Dropdown & Toast Alert System
 */

const NOTIF_STORAGE_KEY = 'capstone_notifications';
let notifications = [];

function loadNotifications() {
  try {
    const raw = localStorage.getItem(NOTIF_STORAGE_KEY);
    notifications = raw ? JSON.parse(raw) : [];
  } catch (e) {
    notifications = [];
  }
}

function saveNotifications() {
  try {
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(notifications.slice(0, 20)));
  } catch (e) {}
}

window.addNotification = function (message) {
  const notif = {
    id: Date.now(),
    text: message,
    time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  };

  notifications.unshift(notif);
  saveNotifications();
  window.renderNotificationUI();
  window.showToast(message);
};

window.clearAllNotifications = function () {
  notifications = [];
  try {
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify([]));
  } catch (e) {}
  window.renderNotificationUI();
};

window.renderNotificationUI = function () {
  const badge = document.getElementById('notif-badge');
  const list = document.getElementById('notif-list');

  if (badge) {
    if (notifications.length > 0) {
      badge.textContent = notifications.length > 9 ? '9+' : notifications.length;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }

  if (list) {
    if (notifications.length === 0) {
      list.innerHTML = `
        <div style="padding: 24px; text-align: center; color: #94a3b8; font-size: 12px;">
          Belum ada aktivitas notifikasi.
        </div>
      `;
    } else {
      list.innerHTML = notifications.slice(0, 8).map(n => `
        <div style="padding: 10px 14px; border-bottom: 1px solid #f1f5f9; font-size: 12px; display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
          <div style="color: #1e293b; font-weight: 500;">
            <i class="fa-solid fa-circle-info" style="color: #0284c7; margin-right: 6px;"></i>${n.text}
          </div>
          <span style="font-size: 10px; color: #94a3b8; white-space: nowrap; margin-top: 2px;">${n.time}</span>
        </div>
      `).join('');
    }
  }
};

window.showToast = function (message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.style.cssText = `
    background: #0f172a;
    color: #ffffff;
    padding: 12px 18px;
    border-radius: 8px;
    box-shadow: 0 10px 25px rgba(0,0,0,0.2);
    font-size: 13px;
    font-weight: 500;
    display: flex;
    align-items: center;
    gap: 10px;
    pointer-events: auto;
    border-left: 4px solid #0284c7;
    transition: all 0.3s ease;
    opacity: 0;
    transform: translateY(10px);
  `;
  toast.innerHTML = `<i class="fa-solid fa-circle-check" style="color: #10b981;"></i> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  }, 10);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, 3500);
};

document.addEventListener('DOMContentLoaded', () => {
  loadNotifications();
  window.renderNotificationUI();

  const wrapper = document.getElementById('notif-wrapper');
  const dropdown = document.getElementById('notif-dropdown');

  if (wrapper && dropdown) {
    wrapper.addEventListener('click', (e) => {
      e.stopPropagation();
      const isVisible = dropdown.style.display === 'block';
      dropdown.style.display = isVisible ? 'none' : 'block';
    });

    document.addEventListener('click', () => {
      dropdown.style.display = 'none';
    });
  }
});

