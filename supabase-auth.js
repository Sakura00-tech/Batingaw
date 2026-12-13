/* St. Augustine Parish — Supabase Auth */
(function () {
  const SUPABASE_REDIRECT = 'https://sakura00-tech.github.io/Batingaw/public_login.html';
  const ready = new Promise((resolve, reject) => {
    function init() {
      try {
        if (!window.supabase || !window.STAUG_SUPABASE_URL || !window.STAUG_SUPABASE_PUBLISHABLE_KEY)
          throw new Error('Supabase configuration is missing. Check supabase-config.js.');
        window.stAugSupabase = window.supabase.createClient(
          window.STAUG_SUPABASE_URL, window.STAUG_SUPABASE_PUBLISHABLE_KEY,
          { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } }
        );
        resolve(window.stAugSupabase);
      } catch (e) { reject(e); }
    }
    if (window.supabase) init();
    else {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.onload = init; s.onerror = () => reject(new Error('Could not load Supabase JS SDK. Check your internet connection.'));
      document.head.appendChild(s);
    }
  });
  window.stAugSupabaseReady = ready;

  function message(text, type='info') {
    let el = document.getElementById('authMessage');
    if (!el) {
      el = document.createElement('div'); el.id = 'authMessage';
      el.style.cssText = 'margin:12px 0;padding:12px;border-radius:10px;font:14px Arial;line-height:1.45;display:block';
      const anchor = document.querySelector('.card.form') || document.querySelector('main') || document.body;
      anchor.appendChild(el);
    }
    el.textContent = text;
    el.style.display = 'block';
    el.style.background = type === 'error' ? '#fee2e2' : '#eaf7ef';
    el.style.color = type === 'error' ? '#991b1b' : '#14532d';
    el.style.border = '1px solid ' + (type === 'error' ? '#fecaca' : '#bbf7d0');
    el.scrollIntoView({behavior:'smooth',block:'nearest'});
  }

  async function profileFor(user) {
    const { data, error } = await window.stAugSupabase.from('profiles')
      .select('id, full_name, role').eq('id', user.id).maybeSingle();
    if (error) throw error;
    return data || { id:user.id, full_name:user.user_metadata?.full_name || user.email, role:'parishioner' };
  }
  function rememberSession(user, profile) {
    const role = profile.role || 'parishioner';
    const base = { user:user.email, email:user.email, accountId:user.id,
      name:profile.full_name || user.user_metadata?.full_name || user.email, role, sessionId:user.id };
    if (role === 'admin' || role === 'viewer') {
      localStorage.setItem('stAugustineAdminSession', JSON.stringify({ user:user.email, name:base.name, role, sessionId:user.id, loginAt:new Date().toISOString() }));
      localStorage.removeItem('stAugustineCurrentUser'); location.replace('admin_dashboard.html');
    } else {
      localStorage.setItem('stAugustineCurrentUser', JSON.stringify(base));
      localStorage.removeItem('stAugustineAdminSession'); location.replace('public_index.html');
    }
  }

  // Parishioner registration: this function is called by public_register.html.
  window.stAugRegister = async function () {
    const name = (document.getElementById('regName')?.value || '').trim();
    const email = (document.getElementById('regEmail')?.value || '').trim().toLowerCase();
    const password = document.getElementById('regPassword')?.value || '';
    const confirm = document.getElementById('regConfirm')?.value || '';
    const btn = document.getElementById('registerBtn');

    if (!name || !email || !password || !confirm) {
      message('Please complete all fields.','error'); return;
    }
    if (password.length < 8) {
      message('Password must be at least 8 characters.','error'); return;
    }
    if (password !== confirm) {
      message('Passwords do not match. Please check both password fields.','error'); return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Creating account…'; }
    try {
      const sb = await ready;
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: SUPABASE_REDIRECT
        }
      });
      if (error) throw error;

      // Supabase may require email confirmation. In that case there is no session yet.
      if (data.session && data.user) {
        try {
          const profile = await profileFor(data.user);
          rememberSession(data.user, profile);
          return;
        } catch (profileError) {
          message('Your account was created, but the profile could not be loaded: ' +
            (profileError.message || 'Check the profiles table permissions and signup trigger.'), 'error');
          return;
        }
      }

      message('Registration submitted successfully. Please check ' + email +
        ' and confirm your email before logging in. If the email does not arrive, check Spam/Junk and your Supabase email settings.');
      const form = document.querySelector('form');
      if (form) form.reset();
    } catch (e) {
      const raw = e?.message || 'Unknown registration error.';
      let friendly = raw;
      if (/already registered|already been registered|user already registered/i.test(raw)) {
        friendly = 'This email is already registered. Please use Log in or Forgot Password.';
      } else if (/profiles|permission denied|row-level security|rls/i.test(raw)) {
        friendly = 'Supabase could not create or read the parishioner profile. Check the profiles table grants, RLS policy, and on_auth_user_created trigger. Details: ' + raw;
      } else if (/fetch|network|failed to load/i.test(raw)) {
        friendly = 'Could not connect to Supabase. Check your internet connection and Supabase project URL/key. Details: ' + raw;
      }
      message('Registration failed: ' + friendly, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Create account'; }
    }
  };

  window.userLogin = async function () {
    const email=(document.getElementById('userLogin')?.value||'').trim().toLowerCase();
    const password=document.getElementById('userPass')?.value||'';
    if(!email||!password){message('Enter your registered email address and password.','error');return;}
    const btn=document.getElementById('loginBtn'); if(btn){btn.disabled=true;btn.textContent='Signing in…';}
    try { const sb=await ready; const {data,error}=await sb.auth.signInWithPassword({email,password});
      if(error) throw error; const profile=await profileFor(data.user); rememberSession(data.user,profile);
    } catch(e){message('Login failed: '+(e.message||'Please check your email and password.'),'error');
      if(btn){btn.disabled=false;btn.textContent='Login';}}
  };

  window.forgotUserPassword = async function () {
    const email=(document.getElementById('userLogin')?.value||'').trim().toLowerCase();
    if(!email){message('Type your registered email address in the Email field first.','error');document.getElementById('userLogin')?.focus();return;}
    const btn=document.querySelector('[onclick="forgotUserPassword()"]');
    if(btn){btn.disabled=true;btn.textContent='Sending…';}
    try { const sb=await ready;
      const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:SUPABASE_REDIRECT});
      if(error) throw error;
      message('Password reset request submitted. Check your Inbox and Spam/Junk folder for the email from Supabase. Open the link on this same website to set a new password. If no email arrives, check Supabase Authentication → URL Configuration and SMTP settings.');
    } catch(e){message('Could not send reset email: '+(e.message||'Unknown error')+'. Check Supabase URL/key, redirect URL, and email settings.','error');}
    finally{if(btn){btn.disabled=false;btn.textContent='Forgot Password';}}
  };

  function showRecoveryForm() {
    let panel=document.getElementById('passwordRecoveryPanel');
    if(panel){panel.style.display='block';return;}
    panel=document.createElement('section'); panel.id='passwordRecoveryPanel'; panel.className='card form';
    panel.style.cssText='display:block;margin:18px auto;max-width:540px;padding:20px;position:relative;z-index:20';
    panel.innerHTML='<h2 style="color:#14532d">Set a new password</h2><p class="muted">Your reset link is valid. Enter and confirm your new password.</p><div class="field"><label for="recoveryNewPassword">New password</label><input id="recoveryNewPassword" type="password" autocomplete="new-password" minlength="8"></div><div class="field"><label for="recoveryConfirmPassword">Confirm new password</label><input id="recoveryConfirmPassword" type="password" autocomplete="new-password" minlength="8"></div><button id="saveRecoveryPassword" class="btn" type="button">Update Password</button><div id="recoveryMessage" role="status" aria-live="polite" style="display:block;margin-top:10px"></div>';
    const host=document.querySelector('main.wrap')||document.querySelector('main')||document.body;
    host.prepend(panel);
    panel.scrollIntoView({behavior:'smooth',block:'start'});
    document.getElementById('saveRecoveryPassword').addEventListener('click',async()=>{
      const p=document.getElementById('recoveryNewPassword').value, c=document.getElementById('recoveryConfirmPassword').value, m=document.getElementById('recoveryMessage');
      m.textContent=''; m.style.color='#991b1b';
      if(p.length<8){m.textContent='Password must be at least 8 characters.';return;}
      if(p!==c){m.textContent='Passwords do not match.';return;}
      const b=document.getElementById('saveRecoveryPassword'); b.disabled=true; b.textContent='Updating…';
      try{const sb=await ready;const {data,error}=await sb.auth.updateUser({password:p});if(error)throw error;
        m.style.color='#14532d';m.textContent='Password updated successfully. You can now return to Login and sign in with your new password.';
        await sb.auth.signOut(); localStorage.removeItem('stAugustineAdminSession');localStorage.removeItem('stAugustineCurrentUser');
        history.replaceState({},document.title,location.pathname+location.search);
      }catch(e){m.textContent='Password update failed: '+(e.message||'Please reopen the newest reset email and try again.');}
      finally{b.disabled=false;b.textContent='Update Password';}
    });
  }

  window.stAugLogout=async function(){try{const sb=await ready;await sb.auth.signOut();}catch(e){console.error(e);}localStorage.removeItem('stAugustineCurrentUser');localStorage.removeItem('stAugustineAdminSession');location.href='public_login.html';};

  window.addEventListener('DOMContentLoaded', async()=>{
    // Show the recovery UI immediately when Supabase redirects back with a recovery token.
    const hash=location.hash||''; const query=new URLSearchParams(location.search);
    const recoveryLink=/type=recovery|access_token=/.test(hash) || query.has('code') || query.get('type')==='recovery';
    if(recoveryLink) showRecoveryForm();
    const hashError=new URLSearchParams(hash.replace(/^#/,''));
    if(hashError.has('error_description')) message('Password reset link error: '+hashError.get('error_description'),'error');
    try { const sb=await ready;
      sb.auth.onAuthStateChange((event, session)=>{
        if(event==='PASSWORD_RECOVERY' || (event==='SIGNED_IN' && recoveryLink)) showRecoveryForm();
      });
      const {data:{session},error}=await sb.auth.getSession();
      if(error) throw error;
      if(recoveryLink) showRecoveryForm();
      if(session?.user){const p=await profileFor(session.user);const role=p.role||'parishioner';
        if(role==='admin'||role==='viewer') localStorage.setItem('stAugustineAdminSession',JSON.stringify({user:session.user.email,name:p.full_name||session.user.email,role,sessionId:session.user.id,loginAt:new Date().toISOString()}));
        else localStorage.setItem('stAugustineCurrentUser',JSON.stringify({user:session.user.email,email:session.user.email,accountId:session.user.id,name:p.full_name||session.user.email,role:'public',sessionId:session.user.id}));
      } else if(recoveryLink) {
        // Leave the panel visible; an invalid/expired link will be explained by updateUser.
      }
    }catch(e){message('Authentication service could not start: '+e.message,'error'); if(recoveryLink) showRecoveryForm();}
  });
})();
