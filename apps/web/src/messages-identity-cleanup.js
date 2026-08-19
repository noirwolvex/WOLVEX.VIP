const FALLBACK_NAME = 'WOLVEX member';
const FALLBACK_USERNAME = '@member';

function cleanMessagesIdentity() {
  document.querySelectorAll('.messages-page .message-person').forEach((row) => {
    const strong = row.querySelector('strong');
    const username = row.querySelector('span:not(.message-start)');
    if (!strong) return;

    const name = strong.textContent.trim();
    const handle = username?.textContent.trim() || '';

    if (name === FALLBACK_NAME) {
      if (handle && handle !== FALLBACK_USERNAME) {
        strong.textContent = handle.replace(/^@/, '');
      } else {
        row.remove();
      }
    }

    if (username && username.textContent.trim() === FALLBACK_USERNAME) {
      username.textContent = '';
      username.style.display = 'none';
    }
  });
}

const observer = new MutationObserver(cleanMessagesIdentity);
observer.observe(document.body, { childList: true, subtree: true });
cleanMessagesIdentity();
