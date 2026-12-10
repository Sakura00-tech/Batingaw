/* St. Augustine Parish — Supabase Auth foundation.
   Uses Supabase Auth for credentials. Profile role is read from public.profiles.
   Database permissions must still be enforced by RLS policies in Supabase.
*/
(function () {
  const ready = new Promise((resolve, reject) => {
    function init() {
      if (!window.supabase || !window.STAUG_SUPABASE_URL || !window.STAUG_SUPABASE_PUBLISHABLE_KEY) {
        reject(new Error('Supabase client/config not available')); return;
      }
      window.stAugSupabase = window.supabase.createClient(
        window.STAUG_SUPABASE_URL, window.STAUG_SUPABASE_PUBLISHABLE_KEY,
        { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
      );
      resolve(window.stAugSupabase);
    }
    if (window.supabase) init();
    else {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.onload = init; s.onerror = () => reject(new Error('Could not load Supabase JS SDK'));
      document.head.appendChild(s);
    }
  });
  window.stAugSupabaseReady = ready;

  async function profileFor(user) {
    const { data, error } = await window.stAugSupabase.from('profiles')
      .select('id, full_name, role').eq('id', user.id).maybeSingle();
    if (error) throw error;
    return data || { id: user.id, full_name: user.user_metadata?.full_name || user.email, role: 'parishioner' };
  }
  function rememberSession(user, profile) {
    const role = profile.role || 'parishioner';
    const base = { user: user.email, email: user.email, accountId: user.id,
      name: profile.full_name || user.user_metadata?.full_name || user.email,
      role, sessionId: user.id };
    if (role === 'admin' || role === 'viewer') {
      localStorage.setItem('stAugustineAdminSession', JSON.stringify({
        user: user.email, name: base.name, role, sessionId: user.id, loginAt: new Date().toISOString()
      }));
      localStorage.removeItem('stAugustineCurrentUser');
      location.href = 'admin_dashboard.html';
    } else {
      localStorage.setItem('stAugustineCurrentUser', JSON.stringify(base));
      localStorage.removeItem('stAugustineAdminSession');
      location.href = 'public_index.html';
    }
  }

  window.userLogin = async function () {
    const email = (document.getElementById('userLogin')?.value || '').trim().toLowerCase();
    const password = document.getElementById('userPass')?.value || '';
    if (!email || !password) { alert('Enter your email address and password.'); return; }
    const btn = document.getElementById('loginBtn'); if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
    try {
      const sb = await ready;
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const profile = await profileFor(data.user);
      rememberSession(data.user, profile);
    } catch (e) {
      alert('Login failed: ' + (e.message || 'Please check your email and password.'));
      if (btn) { btn.disabled = false; btn.textContent = 'Login'; }
    }
  };

  window.stAugRegister = async function () {
    const name = document.getElementById('regName')?.value.trim();
    const email = document.getElementById('regEmail')?.value.trim().toLowerCase();
    const password = document.getElementById('regPassword')?.value || '';
    const confirm = document.getElementById('regConfirm')?.value || '';
    if (!name || !email || !password) { alert('Complete all fields.'); return; }
    if (password.length < 8) { alert('Use a password with at least 8 characters.'); return; }
    if (password !== confirm) { alert('Passwords do not match.'); return; }
    const btn = document.getElementById('registerBtn'); if (btn) { btn.disabled = true; btn.textContent = 'Creating account…'; }
    try {
      const sb = await ready;
      const { data, error } = await sb.auth.signUp({
        email, password, options: { data: { full_name: name } }
      });
      if (error) throw error;
      if (data.session && data.user) {
        const p = await profileFor(data.user); rememberSession(data.user, p);
      } else {
        alert('Registration submitted. Check your email to confirm your account, then log in.');
        location.href = 'public_login.html';
      }
    } catch (e) {
      alert('Registration failed: ' + (e.message || 'Please try again.'));
      if (btn) { btn.disabled = false; btn.textContent = 'Create account'; }
    }
  };

  window.forgotUserPassword = async function () {
    const email = (document.getElementById('userLogin')?.value || '').trim().toLowerCase();
    if (!email) { alert('Enter your registered email address in the Email field first.'); return; }
    try {
      const sb = await ready;
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + location.pathname.replace(/[^/]*$/, 'public_login.html')
      });
      if (error) throw error;
      alert('If the email is registered, Supabase will send a password reset link.');
    } catch (e) { alert('Could not request password reset: ' + e.message); }
  };

  window.stAugLogout = async function () {
    try { const sb = await ready; await sb.auth.signOut(); } catch (e) { console.error(e); }
    localStorage.removeItem('stAugustineCurrentUser');
    localStorage.removeItem('stAugustineAdminSession');
    location.href = 'public_login.html';
  };

  window.addEventListener('DOMContentLoaded', async () => {
    try {
      const sb = await ready;
      // Supabase redirects password-recovery links back to public_login.html.
      // When a recovery session is detected, securely set a new password here.
      let recoveryHandled = false;
      async function completePasswordRecovery(session) {
        if (recoveryHandled || !session) return;
        recoveryHandled = true;
        const next = prompt('Enter your new password (at least 8 characters):');
        if (!next || next.length < 8) {
          recoveryHandled = false;
          alert('Password must contain at least 8 characters. Open the recovery link again to retry.');
          return;
        }
        const { error } = await sb.auth.updateUser({ password: next });
        if (error) { recoveryHandled = false; alert('Password update failed: ' + error.message); }
        else { alert('Password updated. You can now sign in with your new password.'); history.replaceState({}, document.title, location.pathname); }
      }
      sb.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') completePasswordRecovery(session);
      });
      // Fallback for browsers where the recovery event fires before the listener attaches.
      if (location.hash.includes('type=recovery')) {
        const { data } = await sb.auth.getSession();
        if (data?.session) await completePasswordRecovery(data.session);
      }
      const { data: { session } } = await sb.auth.getSession();
      if (session?.user) {
        const p = await profileFor(session.user);
        const role = p.role || 'parishioner';
        if (role === 'admin' || role === 'viewer') {
          localStorage.setItem('stAugustineAdminSession', JSON.stringify({
            user: session.user.email, name: p.full_name || session.user.email,
            role, sessionId: session.user.id, loginAt: new Date().toISOString()
          }));
        } else {
          localStorage.setItem('stAugustineCurrentUser', JSON.stringify({
            user: session.user.email, email: session.user.email, accountId: session.user.id,
            name: p.full_name || session.user.email, role: 'public', sessionId: session.user.id
          }));
        }
      }
    } catch (e) { console.warn('Supabase session initialization:', e.message); }
  });
})();
