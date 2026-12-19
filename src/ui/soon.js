/**
 * Placeholder options ("Shop", "Missions", ...) do nothing yet: clicking one writes
 * "COMING SOON" on the button itself for a moment.
 */
export function showSoon(el) {
  let msg = el.querySelector(':scope > .soon-msg');
  if (!msg) {
    msg = document.createElement('span');
    msg.className = 'soon-msg' + (el.dataset.soonSide === 'left' ? ' left' : '');
    msg.textContent = 'COMING SOON';
    el.appendChild(msg);
  }
  msg.classList.remove('on');
  el.classList.remove('shake');
  void msg.offsetWidth;
  msg.classList.add('on');
  el.classList.add('shake');
  clearTimeout(el._soonT);
  el._soonT = setTimeout(() => {
    msg.classList.remove('on');
    el.classList.remove('shake');
  }, 1500);
}

/** Make every [data-soon] element inside `root` an inert "coming soon" button. */
export function wireSoon(root, onClick) {
  root.querySelectorAll('[data-soon]').forEach((el) => {
    el.setAttribute('aria-disabled', 'true');
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onClick) onClick();
      showSoon(el);
    });
  });
}
