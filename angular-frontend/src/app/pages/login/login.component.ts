import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="login-page">
      <div class="login-card">
        <div class="login-header">
          <div class="logo-icon"><svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg></div>
          <h1>WoL Manager</h1>
          <p class="subtitle">Wake-on-LAN Manager</p>
        </div>

        <div *ngIf="errorMessage" class="login-alert" role="alert">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>{{ errorMessage }}</span>
        </div>

        <!--
          Native form POST (no XHR): Chrome/Firefox password managers only
          reliably offer "Save password" and autofill for real form submits.
          The backend answers with a 303 redirect to /dashboard.
        -->
        <form class="login-form" method="post" action="/api/angular/auth/login"
              autocomplete="on" (submit)="onSubmit()">
          <div class="form-group">
            <label for="username">Username</label>
            <div class="input-wrapper">
              <span class="input-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></span>
              <input type="text" id="username" name="username"
                     placeholder="Enter your username" required autocomplete="username"
                     autocapitalize="none" autocorrect="off" spellcheck="false">
            </div>
          </div>

          <div class="form-group">
            <label for="password">Password</label>
            <div class="input-wrapper">
              <span class="input-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>
              <input [type]="showPassword ? 'text' : 'password'" id="password"
                     name="password"
                     placeholder="Enter your password" required autocomplete="current-password">
              <button type="button" class="toggle-password" (click)="showPassword = !showPassword"
                      [attr.aria-label]="showPassword ? 'Hide password' : 'Show password'"
                      [attr.aria-pressed]="showPassword">
                <svg *ngIf="!showPassword" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <svg *ngIf="showPassword" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
              </button>
            </div>
          </div>

          <div class="form-options">
            <label class="checkbox-label">
              <input type="checkbox" name="remember" value="on" checked>
              <span class="checkmark"></span>
              Keep me signed in
            </label>
            <span class="remember-hint">30 days</span>
          </div>

          <button type="submit" class="btn-login" [class.loading]="loading" [attr.aria-busy]="loading">
            <span *ngIf="loading" class="spinner"></span>
            {{ loading ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>

        <div class="login-footer">
          <p>Need an account? Contact your administrator.</p>
        </div>
      </div>

      <div class="login-bg">
        <div class="bg-shape bg-shape-1"></div>
        <div class="bg-shape bg-shape-2"></div>
        <div class="bg-shape bg-shape-3"></div>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #0a1628 0%, #1a365d 50%, #0d2137 100%);
      position: relative;
      overflow: hidden;
      padding:
        max(20px, env(safe-area-inset-top))
        max(16px, env(safe-area-inset-right))
        max(20px, env(safe-area-inset-bottom))
        max(16px, env(safe-area-inset-left));
    }
    :host-context(html.dark) .login-page {
      background: linear-gradient(135deg, #070d18 0%, #12233d 50%, #0a1628 100%);
    }
    .login-bg {
      position: absolute;
      inset: 0;
      overflow: hidden;
      z-index: 0;
    }
    .bg-shape {
      position: absolute;
      border-radius: 50%;
      filter: blur(80px);
      opacity: 0.15;
    }
    .bg-shape-1 {
      width: 500px; height: 500px;
      background: #0066cc;
      top: -100px; right: -100px;
      animation: float 8s ease-in-out infinite;
    }
    .bg-shape-2 {
      width: 400px; height: 400px;
      background: #00a8e8;
      bottom: -50px; left: -50px;
      animation: float 10s ease-in-out infinite reverse;
    }
    .bg-shape-3 {
      width: 300px; height: 300px;
      background: #2a9d8f;
      top: 50%; left: 50%;
      animation: float 12s ease-in-out infinite;
    }
    @keyframes float {
      0%, 100% { transform: translate(0, 0); }
      50% { transform: translate(30px, -30px); }
    }
    .login-card {
      background: var(--bg-card, #ffffff);
      color: var(--text-primary, #1e293b);
      border: 1px solid var(--border, #e2e8f0);
      border-radius: 24px;
      padding: clamp(28px, 5vw, 48px) clamp(20px, 5vw, 40px);
      width: 100%;
      max-width: 430px;
      box-shadow: 0 25px 60px rgba(0,0,0,0.3);
      position: relative;
      z-index: 1;
      backdrop-filter: blur(20px);
    }
    .login-header {
      text-align: center;
      margin-bottom: 28px;
    }
    .logo-icon {
      width: 64px;
      height: 64px;
      margin: 0 auto 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 18px;
      background: linear-gradient(135deg, #0066cc, #00a8e8);
      color: white;
      box-shadow: 0 8px 24px rgba(0,102,204,0.35);
    }
    .logo-icon .icon { width: 34px; height: 34px; }
    .login-header h1 {
      font-size: clamp(1.45rem, 4vw, 1.8rem);
      font-weight: 800;
      color: var(--text-heading, #1a365d);
      letter-spacing: -0.5px;
      margin: 0;
    }
    .subtitle {
      color: var(--text-secondary, #64748b);
      font-size: 0.95rem;
      margin-top: 4px;
    }
    .login-alert {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      margin-bottom: 20px;
      border-radius: 12px;
      border: 1px solid rgba(239, 68, 68, 0.28);
      background: rgba(239, 68, 68, 0.09);
      color: #dc2626;
      font-size: 0.88rem;
      font-weight: 500;
      line-height: 1.4;
    }
    .login-alert .icon { width: 18px; height: 18px; flex-shrink: 0; margin-top: 1px; }
    .form-group {
      margin-bottom: 20px;
    }
    .form-group label {
      display: block;
      margin-bottom: 8px;
      font-weight: 600;
      color: var(--text-label, #334155);
      font-size: 0.9rem;
    }
    .input-wrapper {
      display: flex;
      align-items: center;
      background: var(--bg-page, #f8fafc);
      border: 2px solid var(--border, #e2e8f0);
      border-radius: 12px;
      transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
      overflow: hidden;
    }
    .input-wrapper:focus-within {
      border-color: var(--accent, #0066cc);
      box-shadow: 0 0 0 4px var(--accent-glow, rgba(0,102,204,0.1));
      background: var(--bg-input, #ffffff);
    }
    .input-icon {
      padding: 0 12px;
      font-size: 1.1rem;
      color: var(--text-muted, #64748b);
      display: flex;
    }
    .input-icon .icon { width: 18px; height: 18px; }
    .input-wrapper input {
      flex: 1;
      min-width: 0;
      padding: 14px 12px 14px 0;
      border: none;
      background: transparent;
      font-size: 1rem;
      color: var(--text-primary, #1e293b);
      outline: none;
    }
    .input-wrapper input::placeholder { color: var(--text-muted, #94a3b8); }
    .toggle-password {
      background: none;
      border: none;
      padding: 0 12px;
      min-width: 44px;
      min-height: 44px;
      cursor: pointer;
      color: var(--text-muted, #64748b);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: color 0.2s;
    }
    .toggle-password:hover { color: var(--accent, #0066cc); }
    .toggle-password:focus-visible {
      outline: 2px solid var(--accent, #0066cc);
      outline-offset: -4px;
      border-radius: 10px;
    }
    .toggle-password .icon { width: 18px; height: 18px; }
    .form-options {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 22px;
    }
    .remember-hint {
      color: var(--text-muted, #94a3b8);
      font-size: 0.78rem;
      white-space: nowrap;
    }
    .checkbox-label {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--text-secondary, #64748b);
      font-size: 0.9rem;
      cursor: pointer;
      user-select: none;
      position: relative;
      min-height: 44px;
    }
    .checkbox-label input[type="checkbox"] {
      appearance: none;
      width: 20px;
      height: 20px;
      border: 2px solid var(--border, #cbd5e1);
      border-radius: 6px;
      background: var(--bg-page, #f8fafc);
      cursor: pointer;
      transition: all 0.2s;
      position: relative;
      flex-shrink: 0;
    }
    .checkbox-label input[type="checkbox"]:hover {
      border-color: var(--accent, #0066cc);
      background: var(--bg-input, #fff);
    }
    .checkbox-label input[type="checkbox"]:checked {
      background: linear-gradient(135deg, #0066cc, #0052a3);
      border-color: #0066cc;
    }
    /* The global dark-mode input override uses !important; keep the custom
       checked checkbox blue and its white checkmark visible. */
    :host-context(html.dark) .checkbox-label input[type="checkbox"]:checked {
      background: linear-gradient(135deg, #0066cc, #0052a3) !important;
      border-color: #0066cc !important;
    }
    .checkbox-label input[type="checkbox"]:checked::after {
      content: '';
      position: absolute;
      left: 5px;
      top: 2px;
      width: 5px;
      height: 9px;
      border: solid white;
      border-width: 0 2px 2px 0;
      transform: rotate(45deg);
    }
    .btn-login {
      width: 100%;
      padding: 16px;
      background: linear-gradient(135deg, #0066cc, #0052a3);
      color: white;
      border: none;
      border-radius: 12px;
      font-size: 1.05rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.3s;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      letter-spacing: 0.3px;
    }
    .btn-login:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 8px 25px rgba(0,102,204,0.4);
    }
    .btn-login:focus-visible {
      outline: 3px solid rgba(255,255,255,0.85);
      outline-offset: 3px;
    }
    .btn-login:disabled { opacity: 0.7; cursor: not-allowed; }
    .btn-login.loading { opacity: 0.75; pointer-events: none; }
    .spinner {
      width: 20px; height: 20px;
      border: 3px solid rgba(255,255,255,0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .login-footer {
      text-align: center;
      margin-top: 24px;
      font-size: 0.85rem;
      color: var(--text-muted, #94a3b8);
    }

    @media (max-width: 480px) {
      .login-page { padding: 16px; }
      .login-card { border-radius: 18px; }
      .bg-shape-1 { width: 320px; height: 320px; }
      .bg-shape-2 { width: 280px; height: 280px; }
      .bg-shape-3 { width: 220px; height: 220px; }
      .form-options { align-items: center; }
      .login-footer { margin-top: 18px; }
    }

    @media (prefers-reduced-motion: reduce) {
      .bg-shape { animation: none; }
      .btn-login { transition: none; }
      .spinner { animation-duration: 1.5s; }
    }
  `]
})
export class LoginComponent {
  showPassword = false;
  loading = false;
  errorMessage = '';

  constructor(route: ActivatedRoute) {
    const params = route.snapshot.queryParamMap;
    const error = params.get('error');

    if (error === 'invalid') {
      this.errorMessage = 'Invalid username or password.';
    } else if (error === 'required') {
      this.errorMessage = 'Please enter your username and password.';
    } else if (error === 'rate_limited') {
      this.errorMessage = 'Too many sign-in attempts. Please wait a minute and try again.';
    } else if (params.get('expired')) {
      this.errorMessage = 'Your session has expired. Please sign in again.';
    } else if (params.get('logged_out')) {
      this.errorMessage = 'You have been signed out.';
    }
  }

  onSubmit(): void {
    // Intentionally do NOT call preventDefault() here. The browser must perform
    // the native form POST so password managers can detect the login and offer
    // to save/fill the credentials. The backend redirects to /dashboard.
    this.loading = true;
  }
}
