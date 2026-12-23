/* ============================================================================
   NEST Welcome / Sign In / Sign Up / Password Reset Screen
   Uses Supabase Auth for persistent registration, login & password recovery
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function renderAuthPage(root, mode = 'login') {
    const ui = NEST.ui;

    // Handle returning from a Supabase password-reset email link
    if (NEST.auth.isRecoveryMode()) {
      root.innerHTML = `
        <div class="auth-screen">
          <div class="auth-card">
            <div class="auth-hero">
              <img src="assets/brand/hero-nest.jpg" alt="NEST — Plan today. Secure tomorrow. Together." />
            </div>
            <div class="auth-form-pane">
              <h2 style="margin-bottom:4px">Set a new password</h2>
              <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:20px">Choose a strong new password for your NEST account.</p>
              <form id="new-pw-form" class="stack-md">
                <div class="field">
                  <label>New password</label>
                  <input name="password" type="password" class="input" minlength="6" placeholder="Min. 6 characters" required />
                </div>
                <div class="field">
                  <label>Confirm new password</label>
                  <input name="confirm" type="password" class="input" minlength="6" placeholder="Re-enter password" required />
                </div>
                <div id="auth-err" class="field-error" style="display:none"></div>
                <button type="submit" class="btn btn-gold" style="width:100%;height:44px">Update Password & Continue</button>
              </form>
            </div>
          </div>
        </div>
      `;
      root.querySelector('#new-pw-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const pw = e.target.password.value;
        const cf = e.target.confirm.value;
        const err = root.querySelector('#auth-err');
        if (pw !== cf) {
          err.textContent = 'Passwords do not match.';
          err.style.display = 'block';
          return;
        }
        const res = await NEST.auth.completePasswordReset(pw);
        if (!res.ok) {
          err.textContent = res.error;
          err.style.display = 'block';
          return;
        }
        ui.toast('Password updated successfully!', 'sage');
        await NEST.auth.restoreSession();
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
              Calm, private household finance management for income, expenses, recurring bills, loans, and savings — organised together.
            </div>
          </div>
          <div class="auth-form-pane">
            <div class="auth-tabs" role="tablist">
              <button type="button" class="auth-tab ${mode === 'login' ? 'active' : ''}" data-mode="login">Log in</button>
              <button type="button" class="auth-tab ${mode === 'register' ? 'active' : ''}" data-mode="register">Create account</button>
            </div>

            ${mode === 'login' ? `
              <h2 style="margin-bottom:4px">Welcome back</h2>
              <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:20px">Log in to your NEST household account</p>
              <form id="login-form" class="stack-md">
                <div class="field">
                  <label for="login-email">Email address</label>
                  <input id="login-email" name="email" type="email" class="input" placeholder="you@example.com" autocomplete="email" required />
                </div>
                <div class="field">
                  <div class="row-between">
                    <label for="login-pw">Password</label>
                    <button type="button" id="forgot-pw-link" style="border:none;background:none;padding:0;font-size:0.78rem;color:var(--gold-700);font-weight:600">Forgot password?</button>
                  </div>
                  <div class="input-with-icon">
                    <input id="login-pw" name="password" type="password" class="input" placeholder="Enter your password" autocomplete="current-password" required />
                    <button type="button" class="input-icon-btn" id="toggle-pw" aria-label="Toggle password visibility">${ui.icon('eye')}</button>
                  </div>
                </div>
                <div id="auth-err" class="field-error" style="display:none"></div>
                <button type="submit" id="login-submit" class="btn btn-primary" style="width:100%;height:44px">Log in</button>
              </form>

              <div class="demo-access-box">
                <div class="demo-access-title">Sample Demo Preview (Offline)</div>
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
            ` : mode === 'forgot' ? `
              <h2 style="margin-bottom:4px">Reset password</h2>
              <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:20px">Enter your registered email address and we'll send you a secure reset link.</p>
              <form id="forgot-form" class="stack-md">
                <div class="field">
                  <label for="forgot-email">Email address</label>
                  <input id="forgot-email" name="email" type="email" class="input" placeholder="you@example.com" required />
                </div>
                <div id="auth-err" class="field-error" style="display:none"></div>
                <div id="auth-ok" class="callout sage" style="display:none"></div>
                <button type="submit" id="forgot-submit" class="btn btn-gold" style="width:100%;height:44px">Send Reset Link</button>
                <button type="button" class="btn btn-ghost" data-mode="login">Back to Log in</button>
              </form>
            ` : `
              <h2 style="margin-bottom:4px">Create your household</h2>
              <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:16px">Your account and household data are saved securely in NEST's database.</p>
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
                    <input name="email" type="email" class="input" placeholder="you@example.com" autocomplete="email" required />
                  </div>
                  <div class="field">
                    <label>Password</label>
                    <input name="password" type="password" class="input" placeholder="Min. 6 chars" minlength="6" autocomplete="new-password" required />
                  </div>
                </div>
                <div class="field">
                  <label>Choose your portrait</label>
                  ${ui.avatarPickerHtml('arjun', 'avatar')}
                </div>
                <div id="auth-err" class="field-error" style="display:none"></div>
                <div id="auth-ok" class="callout sage" style="display:none"></div>
                <button type="submit" id="reg-submit" class="btn btn-gold" style="width:100%;height:44px;margin-top:6px">Create Account & Continue</button>
              </form>
            `}
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => renderAuthPage(root, btn.dataset.mode));
    });

    const forgotLink = root.querySelector('#forgot-pw-link');
    if (forgotLink) {
      forgotLink.addEventListener('click', () => renderAuthPage(root, 'forgot'));
    }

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
        const btn = root.querySelector('#login-submit');
        const err = root.querySelector('#auth-err');
        err.style.display = 'none';
        btn.disabled = true;
        btn.textContent = 'Logging in...';
        const res = await NEST.auth.login(e.target.email.value, e.target.password.value);
        btn.disabled = false;
        btn.textContent = 'Log in';
        if (!res.ok) {
          err.textContent = res.error;
          err.style.display = 'block';
          return;
        }
        NEST.onSignedIn();
      });
    }

    const forgotForm = root.querySelector('#forgot-form');
    if (forgotForm) {
      forgotForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = root.querySelector('#forgot-submit');
        const err = root.querySelector('#auth-err');
        const ok = root.querySelector('#auth-ok');
        err.style.display = 'none';
        ok.style.display = 'none';
        btn.disabled = true;
        btn.textContent = 'Sending...';
        const res = await NEST.auth.requestPasswordReset(e.target.email.value);
        btn.disabled = false;
        btn.textContent = 'Send Reset Link';
        if (!res.ok) {
          err.textContent = res.error;
          err.style.display = 'block';
          return;
        }
        ok.textContent = 'Password reset link sent! Please check your email inbox.';
        ok.style.display = 'flex';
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
        const btn = root.querySelector('#reg-submit');
        const err = root.querySelector('#auth-err');
        const ok = root.querySelector('#auth-ok');
        err.style.display = 'none';
        ok.style.display = 'none';
        btn.disabled = true;
        btn.textContent = 'Creating account...';

        const fd = new FormData(e.target);
        const res = await NEST.auth.registerHousehold({
          name: fd.get('name'),
          householdName: fd.get('householdName'),
          email: fd.get('email'),
          password: fd.get('password'),
          avatar: fd.get('avatar')
        });
        btn.disabled = false;
        btn.textContent = 'Create Account & Continue';

        if (!res.ok) {
          err.textContent = res.error;
          err.style.display = 'block';
          return;
        }
        if (res.requiresConfirmation) {
          const emailSentTo = res.email || '';
          ok.innerHTML = `
            <div style="width:100%">
              <div>${ui.esc(res.message)}</div>
              <div class="row-wrap" style="margin-top:10px;gap:8px">
                <button type="button" class="btn btn-secondary btn-sm" id="btn-resend-verify">Resend verification email</button>
              </div>
            </div>
          `;
          ok.style.display = 'flex';
          e.target.reset();

          const resendBtn = ok.querySelector('#btn-resend-verify');
          const updateCooldown = () => {
            const rem = NEST.auth.getEmailCooldownSeconds();
            if (rem > 0) {
              resendBtn.disabled = true;
              resendBtn.textContent = `Resend in ${rem}s`;
              setTimeout(updateCooldown, 1000);
            } else {
              resendBtn.disabled = false;
              resendBtn.textContent = 'Resend verification email';
            }
          };
          updateCooldown();
          resendBtn.addEventListener('click', async () => {
            resendBtn.disabled = true;
            const r = await NEST.auth.resendConfirmation(emailSentTo);
            if (!r.ok) {
              err.textContent = r.error;
              err.style.display = 'block';
            } else {
              ui.toast('Verification email resent! Check your inbox.', 'sage');
            }
            updateCooldown();
          });
          return;
        }
        ui.toast('Household created! Welcome to NEST.', 'sage');
        NEST.onSignedIn();
      });
    }
  }

  NEST.pages.auth = renderAuthPage;
})();
