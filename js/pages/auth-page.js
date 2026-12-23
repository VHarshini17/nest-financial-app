/* ============================================================================
   NEST Welcome / Sign In / Create Household Screen
   Mirrors the approved NEST split-screen design with exact hero-nest.jpg
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function renderAuthPage(root, mode = 'login', pendingMfaAccount = null) {
    const ui = NEST.ui;

    if (pendingMfaAccount) {
      root.innerHTML = `
        <div class="auth-screen">
          <div class="auth-card">
            <div class="auth-hero">
              <img src="assets/brand/hero-nest.jpg" alt="NEST — Plan today. Secure tomorrow. Together." />
            </div>
            <div class="auth-form-pane">
              <div style="margin-bottom:18px">
                <span class="badge badge-blue" style="margin-bottom:10px">${ui.icon('shield')} Two-Step Verification</span>
                <h2>Verify your sign in</h2>
                <p style="color:var(--text-secondary);font-size:0.88rem;margin-top:4px">Enter the 6-digit authenticator code for <strong>${ui.esc(pendingMfaAccount.email)}</strong>. For this local demo, use <code>246810</code>.</p>
              </div>
              <form id="mfa-form" class="stack-md">
                <div class="field">
                  <label for="mfa-code">6-digit code</label>
                  <input id="mfa-code" name="code" class="input" placeholder="246810" maxlength="6" autocomplete="one-time-code" required />
                </div>
                <div id="mfa-err" class="field-error" style="display:none"></div>
                <button type="submit" class="btn btn-primary" style="width:100%;height:44px">Verify & Continue</button>
                <button type="button" class="btn btn-ghost" id="mfa-back">Back to Sign in</button>
              </form>
            </div>
          </div>
        </div>
      `;
      root.querySelector('#mfa-back').addEventListener('click', () => renderAuthPage(root, 'login'));
      root.querySelector('#mfa-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const code = e.target.code.value;
        const res = NEST.auth.completeMfa(pendingMfaAccount, code);
        if (!res.ok) {
          const err = root.querySelector('#mfa-err');
          err.textContent = res.error;
          err.style.display = 'block';
          return;
        }
        NEST.onSignedIn();
      });
      return;
    }

    root.innerHTML = `
      <div class="auth-screen">
        <div class="auth-card">
          <div class="auth-hero">
            <img src="assets/brand/hero-nest.jpg" alt="NEST — Plan today. Secure tomorrow. Together." />
            <div class="auth-hero-caption">
              Calm, private household finance management for income, expenses, budgets, loans, savings, and investments — organised together.
            </div>
          </div>
          <div class="auth-form-pane">
            <div class="auth-tabs" role="tablist">
              <button type="button" class="auth-tab ${mode === 'login' ? 'active' : ''}" data-mode="login">Log in</button>
              <button type="button" class="auth-tab ${mode === 'register' ? 'active' : ''}" data-mode="register">Create household</button>
            </div>

            ${mode === 'login' ? `
              <h2 style="margin-bottom:4px">Welcome back</h2>
              <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:22px">Log in to your NEST household account</p>
              <form id="login-form" class="stack-md">
                <div class="field">
                  <label for="login-email">Email address</label>
                  <input id="login-email" name="email" type="email" class="input" placeholder="arjun@nest-demo.local" required />
                </div>
                <div class="field">
                  <label for="login-pw">Password</label>
                  <div class="input-with-icon">
                    <input id="login-pw" name="password" type="password" class="input" placeholder="Enter your password" required />
                    <button type="button" class="input-icon-btn" id="toggle-pw" aria-label="Toggle password visibility">${ui.icon('eye')}</button>
                  </div>
                </div>
                <div id="auth-err" class="field-error" style="display:none"></div>
                <button type="submit" class="btn btn-primary" style="width:100%;height:44px">Log in</button>
              </form>

              <div class="demo-access-box">
                <div class="demo-access-title">Sample Demo Household · Password: <code>nest1234</code></div>
                <div class="demo-user-pills">
                  <button type="button" class="demo-user-pill" data-demo-login="acc_arjun">
                    <img src="assets/avatars/arjun.png" alt="Arjun" />
                    <span>Arjun <span style="color:var(--text-tertiary);font-weight:400">(Admin)</span></span>
                  </button>
                  <button type="button" class="demo-user-pill" data-demo-login="acc_meera">
                    <img src="assets/avatars/meera.png" alt="Meera" />
                    <span>Meera <span style="color:var(--text-tertiary);font-weight:400">(Spouse)</span></span>
                  </button>
                  <button type="button" class="demo-user-pill" data-demo-login="acc_vihaan">
                    <img src="assets/avatars/vihaan.png" alt="Vihaan" />
                    <span>Vihaan <span style="color:var(--text-tertiary);font-weight:400">(Limited)</span></span>
                  </button>
                </div>
              </div>
              <p style="font-size:0.74rem;color:var(--text-tertiary);margin-top:14px;line-height:1.45">
                Offline-ready browser workspace with salted SHA-256 local authentication and household isolation. Production PostgreSQL RLS schema included in <code>docs/schema.sql</code>.
              </p>
            ` : `
              <h2 style="margin-bottom:4px">Create your household</h2>
              <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:18px">You'll become the Household Administrator and can add family members next.</p>
              <form id="register-form" class="stack-sm">
                <div class="field">
                  <label>Your full name</label>
                  <input name="name" class="input" placeholder="e.g. Priya Sharma" required />
                </div>
                <div class="field">
                  <label>Household name</label>
                  <input name="householdName" class="input" placeholder="e.g. Sharma Family" required />
                </div>
                <div class="form-grid">
                  <div class="field">
                    <label>Email address</label>
                    <input name="email" type="email" class="input" placeholder="you@example.com" required />
                  </div>
                  <div class="field">
                    <label>Password</label>
                    <input name="password" type="password" class="input" placeholder="Min. 6 chars" minlength="6" required />
                  </div>
                </div>
                <div class="field">
                  <label>Choose your portrait</label>
                  ${ui.avatarPickerHtml('arjun', 'avatar')}
                </div>
                <div id="auth-err" class="field-error" style="display:none"></div>
                <button type="submit" class="btn btn-primary" style="width:100%;height:44px;margin-top:6px">Create Household & Continue</button>
              </form>
            `}
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('.auth-tab').forEach(btn => {
      btn.addEventListener('click', () => renderAuthPage(root, btn.dataset.mode));
    });

    const togglePw = root.querySelector('#toggle-pw');
    if (togglePw) {
      togglePw.addEventListener('click', () => {
        const input = root.querySelector('#login-pw');
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        togglePw.innerHTML = ui.icon(showing ? 'eye' : 'eyeOff');
      });
    }

    const loginForm = root.querySelector('#login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await NEST.auth.login(e.target.email.value, e.target.password.value);
        if (!res.ok) {
          const err = root.querySelector('#auth-err');
          err.textContent = res.error;
          err.style.display = 'block';
          return;
        }
        if (res.requiresMfa) {
          renderAuthPage(root, 'login', res.account);
          return;
        }
        NEST.onSignedIn();
      });
    }

    root.querySelectorAll('[data-demo-login]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const res = await NEST.auth.quickDemoLogin(btn.dataset.demoLogin);
        if (res.ok) NEST.onSignedIn();
      });
    });

    const regForm = root.querySelector('#register-form');
    if (regForm) {
      ui.bindAvatarPicker(regForm, 'avatar');
      regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const res = await NEST.auth.registerHousehold({
          name: fd.get('name'),
          householdName: fd.get('householdName'),
          email: fd.get('email'),
          password: fd.get('password'),
          avatar: fd.get('avatar')
        });
        if (!res.ok) {
          const err = root.querySelector('#auth-err');
          err.textContent = res.error;
          err.style.display = 'block';
          return;
        }
        ui.toast('Household created! Welcome to NEST.', 'sage');
        NEST.onSignedIn();
      });
    }
  }

  NEST.pages.auth = renderAuthPage;
})();

