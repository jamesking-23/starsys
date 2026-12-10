// Icons: Material Symbols Rounded (variable font, bundled with the app so it works offline).
// The app marks icons in its HTML with <i data-lucide="icon-name" class="w-4 h-4 ..."></i> (the
// attribute name is kept from the earlier Lucide set so existing markup keeps working);
// refreshIcons() swaps each placeholder for a <span class="ms"> ligature sized from its w-* class.
//
// Adding an icon: add its kebab-case name and the Material Symbols name to `MAP` below.
const MAP = {
  'activity': 'monitoring',
  'alarm-clock': 'alarm',
  'alert-circle': 'error',
  'alert-triangle': 'warning',
  'arrow-left': 'arrow_back',
  'arrow-right': 'arrow_forward',
  'at-sign': 'alternate_email',
  'bar-chart-3': 'bar_chart',
  'bell': 'notifications',
  'bell-off': 'notifications_off',
  'bell-ring': 'notifications_active',
  'camera': 'photo_camera',
  'check': 'check',
  'check-check': 'done_all',
  'check-circle': 'check_circle',
  'chevron-left': 'chevron_left',
  'chevron-right': 'chevron_right',
  'church': 'church',
  'circle': 'radio_button_unchecked',
  'clock': 'schedule',
  'coins': 'payments',
  'download': 'download',
  'file': 'draft',
  'file-down': 'file_save',
  'file-plus': 'note_add',
  'file-text': 'description',
  'info': 'info',
  'key-round': 'key',
  'layout-dashboard': 'space_dashboard',
  'lock-keyhole': 'lock',
  'log-out': 'logout',
  'mail': 'mail',
  'mail-check': 'mark_email_read',
  'mail-open': 'drafts',
  'map': 'map',
  'menu': 'menu',
  'minus': 'remove',
  'more-horizontal': 'more_horiz',
  'more-vertical': 'more_vert',
  'pen-line': 'edit',
  'plus': 'add',
  'printer': 'print',
  'refresh-cw': 'sync',
  'rotate-ccw': 'undo',
  'save': 'save',
  'search': 'search',
  'settings': 'settings',
  'shield-alert': 'gpp_maybe',
  'shield-check': 'verified_user',
  'sliders-horizontal': 'tune',
  'sparkles': 'auto_awesome',
  'sun-moon': 'dark_mode',
  'trending-down': 'trending_down',
  'trending-up': 'trending_up',
  'user-check': 'how_to_reg',
  'user-cog': 'manage_accounts',
  'user-plus': 'person_add',
  'users': 'group',
  'wrench': 'build',
  'x': 'close',
};

// Tailwind width class -> icon size in px (Material Symbols read a touch smaller than Lucide).
const SIZE = { '3': 14, '3.5': 16, '4': 20, '5': 22, '6': 24, '7': 28, '8': 32, '10': 40, '12': 48 };

export function iconName(name) { return MAP[name] || 'radio_button_unchecked'; }

export function refreshIcons(root) {
  try {
    (root || document).querySelectorAll('i[data-lucide]').forEach((el) => {
      const name = el.getAttribute('data-lucide');
      const span = document.createElement('span');
      for (const a of el.attributes) if (a.name !== 'data-lucide') span.setAttribute(a.name, a.value);
      span.classList.add('ms');
      span.setAttribute('data-icon', name);
      if (!span.hasAttribute('aria-hidden')) span.setAttribute('aria-hidden', 'true');
      const m = (el.getAttribute('class') || '').match(/(?:^|\s)w-(\d+(?:\.5)?)(?:\s|$)/);
      if (m && SIZE[m[1]]) span.style.fontSize = SIZE[m[1]] + 'px';
      span.textContent = iconName(name);
      el.replaceWith(span);
    });
  } catch (e) { console.error('Icon render failed:', e); }
}
