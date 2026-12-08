(() => {
const USERS_KEY = 'personal-tracker-users-v1';
const SESSION_KEY = 'personal-tracker-session-v1';
const PASSWORD_ITERATIONS = 120000;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function readUsers() {
  try {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    return Array.isArray(users) ? users : [];
  } catch {
    return [];
  }
}

function bytesToHex(bytes) {
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function passwordDigest(password, salt, iterations = PASSWORD_ITERATIONS) {
  if (!window.crypto?.subtle) {
    throw new Error('Secure password hashing is unavailable in this browser. Open the project using localhost or a modern browser.');
  }
  const material = await window.crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']
  );
  const bits = await window.crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: Uint8Array.from(salt.match(/.{2}/g), pair => parseInt(pair, 16)),
    iterations,
    hash: 'SHA-256'
  }, material, 256);
  return bytesToHex(new Uint8Array(bits));
}

function setMessage(message = '', kind = 'error') {
  const messageBox = $('#authMessage');
  messageBox.textContent = message;
  messageBox.className = `auth-message${message ? ` ${kind}` : ''}`;
}

function showForm(mode) {
  const registering = mode === 'register';
  $('#loginForm').classList.toggle('hidden', registering);
  $('#registerForm').classList.toggle('hidden', !registering);
  $('#authHeading').textContent = registering ? 'Create your account' : 'Welcome back';
  $('#authSubheading').textContent = registering
    ? 'Set up your personal space to start tracking.'
    : 'Sign in to continue to your dashboard.';
  $$('[data-auth-tab]').forEach(tab => {
    const active = tab.dataset.authTab === mode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  setMessage();
}

function setBusy(form, busy, label) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = busy;
  if (busy) {
    button.dataset.originalLabel = button.innerHTML;
    button.textContent = label;
  } else if (button.dataset.originalLabel) {
    button.innerHTML = button.dataset.originalLabel;
    delete button.dataset.originalLabel;
  }
}

$$('[data-auth-tab]').forEach(tab => tab.addEventListener('click', () => showForm(tab.dataset.authTab)));

$('#registerForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) {
    setMessage('Please complete every required field with valid information.');
    return;
  }

  const name = form.elements.name.value.trim();
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  const confirmation = form.elements.confirmPassword.value;
  if (name.length < 2) {
    setMessage('Enter your name using at least two characters.');
    form.elements.name.focus();
    return;
  }
  if (name.length > 80) {
    setMessage('Your name must be 80 characters or fewer.');
    form.elements.name.focus();
    return;
  }
  if (password.length < 8) {
    setMessage('Choose a password with at least eight characters.');
    form.elements.password.focus();
    return;
  }
  if (password !== confirmation) {
    setMessage('The passwords do not match.');
    form.elements.confirmPassword.focus();
    return;
  }

  const users = readUsers();
  if (users.some(user => user.email.toLowerCase() === email)) {
    setMessage('An account already exists for that email. Please sign in.');
    return;
  }
  setBusy(form, true, 'Creating account…');
  try {
    const saltBytes = window.crypto.getRandomValues(new Uint8Array(16));
    const salt = bytesToHex(saltBytes);
    const id = bytesToHex(window.crypto.getRandomValues(new Uint8Array(16)));
    const user = {
      id,
      name,
      email,
      salt,
      passwordHash: await passwordDigest(password, salt),
      passwordIterations: PASSWORD_ITERATIONS,
      createdAt: new Date().toISOString()
    };
    users.push(user);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    setBusy(form, false);
    form.reset();
    $('#loginForm').reset();
    $('#loginForm').elements.email.value = email;
    showForm('login');
    setMessage('Your account was created. Please sign in with your email and password.', 'success');
    $('#loginForm').elements.password.focus();
  } catch (error) {
    setMessage(error.message || 'The account could not be saved in this browser.');
    setBusy(form, false);
  }
});

$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  const user = readUsers().find(account => account.email.toLowerCase() === email);
  if (!user) {
    setMessage('No account was found for that email. Check the address or create an account.');
    return;
  }
  setBusy(form, true, 'Signing in…');
  try {
    const digest = await passwordDigest(password, user.salt, user.passwordIterations || PASSWORD_ITERATIONS);
    if (digest !== user.passwordHash) {
      setMessage('That password does not match this account.');
      setBusy(form, false);
      return;
    }
    localStorage.setItem(SESSION_KEY, user.id);
    window.location.replace('index.html?view=overview');
  } catch (error) {
    setMessage(error.message || 'Could not sign in. Please try again.');
    setBusy(form, false);
  }
});

})();
