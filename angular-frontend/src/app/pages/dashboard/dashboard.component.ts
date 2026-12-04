import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { WebSocketService, StatusUpdate } from '../../services/websocket.service';
import { NotificationService } from '../../services/notification.service';
import { AuthService } from '../../services/auth.service';
import { DashboardComputer, DashboardGroup, DashboardData } from '../../models/api.model';
import { Subscription } from 'rxjs';
import { SshTerminalComponent } from '../../components/ssh-terminal/ssh-terminal.component';
import { OsIconComponent } from '../../components/os-icon/os-icon.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, SshTerminalComponent, OsIconComponent],
  template: `
    <div class="dashboard">
      <!-- Hero -->
      <div class="dashboard-hero">
        <div class="hero-copy">
          <span class="eyebrow">NETWORK OVERVIEW</span>
          <h1>{{ greeting }}, {{ username }}</h1>
          <p>Wake, monitor and manage your machines from one place.</p>
        </div>
        <button class="btn btn-refresh" (click)="refreshStatuses()" [disabled]="refreshing">
          <span *ngIf="refreshing" class="spinner-sm"></span>
          <svg *ngIf="!refreshing" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
          {{ refreshing ? 'Checking…' : 'Refresh status' }}
        </button>
      </div>

      <!-- KPI overview -->
      <div class="overview-grid">
        <div class="overview-card overview-total">
          <span class="overview-icon">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
          </span>
          <span class="overview-text"><strong>{{ totalCount }}</strong><small>Computers</small></span>
        </div>
        <div class="overview-card overview-online">
          <span class="overview-icon">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>
          </span>
          <span class="overview-text"><strong>{{ onlineCount }}</strong><small>Online</small></span>
        </div>
        <div class="overview-card overview-offline">
          <span class="overview-icon">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/><path d="M10.71 5.05A16 16 0 0 1 22.58 9"/><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>
          </span>
          <span class="overview-text"><strong>{{ offlineCount }}</strong><small>Offline</small></span>
        </div>
        <div class="overview-card overview-unknown">
          <span class="overview-icon">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </span>
          <span class="overview-text"><strong>{{ unknownCount }}</strong><small>Unknown</small></span>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="dashboard-toolbar">
        <div class="filter-pills">
          <button class="filter-pill" [class.active]="statusFilter === 'all'" (click)="setStatusFilter('all')">All</button>
          <button class="filter-pill filter-online" [class.active]="statusFilter === 'online'" (click)="setStatusFilter('online')">Online</button>
          <button class="filter-pill filter-offline" [class.active]="statusFilter === 'offline'" (click)="setStatusFilter('offline')">Offline</button>
          <button class="filter-pill filter-unknown" [class.active]="statusFilter === 'unknown'" (click)="setStatusFilter('unknown')">Unknown</button>
        </div>
        <div class="search-box" *ngIf="enableSearch">
          <span class="search-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          <input type="text" [(ngModel)]="searchTerm" placeholder="Search by name, IP or MAC…"
                 (input)="filterComputers()">
          <button *ngIf="searchTerm" class="search-clear" (click)="searchTerm = ''; filterComputers()">×</button>
        </div>
      </div>

      <!-- Loading state -->
      <div *ngIf="loading" class="loading-state">
        <div class="loader"></div>
        <p>Loading computers...</p>
      </div>

      <!-- Empty state -->
      <div *ngIf="!loading && computers.length === 0" class="empty-state">
        <div class="empty-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg></div>
        <h2>No computers assigned</h2>
        <p>Contact your administrator to get computers assigned to your account.</p>
      </div>

      <div *ngIf="!loading && computers.length > 0 && filteredUngrouped.length === 0 && visibleGroupsCount === 0" class="empty-state">
        <div class="empty-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div>
        <h2>No matching computers</h2>
        <p>Try another search or status filter.</p>
      </div>

      <!-- Groups -->
      <ng-container *ngIf="!loading && enableGroups && groups.length > 0">
        <ng-container *ngFor="let group of groups">
        <div *ngIf="getGroupComputers(group).length > 0" class="group-section">
          <div class="group-header" [style.border-left-color]="group.color">
            <div class="group-info">
              <span class="group-icon" [innerHTML]="group.icon"></span>
              <h2 class="group-name">{{ group.name }}</h2>
              <span class="group-badge">{{ getGroupComputers(group).length }}</span>
            </div>
            <button *ngIf="group.allow_wake" class="btn btn-success btn-sm"
                    (click)="wakeGroup(group)" [disabled]="wakingGroup === group.id">
              <span *ngIf="wakingGroup === group.id" class="spinner-sm"></span>
              <svg *ngIf="wakingGroup !== group.id" class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg>
              {{ wakingGroup === group.id ? 'Waking...' : 'Wake All' }}
            </button>
          </div>
          <div class="computer-grid">
            <div *ngFor="let computer of getGroupComputers(group)"
                 class="computer-card" [class.online]="computer.status === 'online'"
                 [class.offline]="computer.status === 'offline'">
              <ng-container *ngTemplateOutlet="computerCardTpl; context: { $implicit: computer, group: group }">
              </ng-container>
            </div>
          </div>
        </div>
        </ng-container>
      </ng-container>

      <!-- Ungrouped computers -->
      <div *ngIf="!loading && filteredUngrouped.length > 0" class="group-section">
        <div class="group-header" style="border-left-color: #64748b">
          <div class="group-info">
            <span class="group-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg></span>
            <h2 class="group-name">{{ enableGroups ? 'Ungrouped' : 'My Computers' }}</h2>
            <span class="group-badge">{{ filteredUngrouped.length }}</span>
          </div>
        </div>
        <div class="computer-grid">
          <div *ngFor="let computer of filteredUngrouped"
               class="computer-card" [class.online]="computer.status === 'online'"
               [class.offline]="computer.status === 'offline'">
            <ng-container *ngTemplateOutlet="computerCardTpl; context: { $implicit: computer }">
            </ng-container>
          </div>
        </div>
      </div>
    </div>

    <!-- Computer card template -->
    <ng-template #computerCardTpl let-computer let-group="group">
      <div class="card-top">
        <div class="computer-avatar" [class.avatar-online]="computer.status === 'online'">
          <app-os-icon [type]="effectiveOs(computer)"></app-os-icon>
        </div>
        <div class="computer-title">
          <h3>{{ computer.name }}</h3>
          <span class="computer-mac">{{ computer.mac_address }}</span>
        </div>
        <div class="status-badge" [class.status-online]="computer.status === 'online'"
             [class.status-offline]="computer.status === 'offline'"
             [class.status-unknown]="computer.status === 'unknown'">
          <span class="status-dot"></span>
          {{ computer.status === 'online' ? 'Online' : computer.status === 'offline' ? 'Offline' : 'Unknown' }}
        </div>
      </div>

      <div class="card-meta">
        <div class="meta-item" *ngIf="computer.ip_address">
          <span class="meta-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></span>
          <span class="meta-label">IP</span>
          <span class="meta-value">{{ computer.ip_address }}</span>
        </div>
        <div class="meta-item">
          <span class="meta-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg></span>
          <span class="meta-label">OS</span>
          <span class="meta-value os-value" [title]="computer.os_detected ? 'Auto-detected current OS' : 'Configured OS'">
            <app-os-icon [type]="effectiveOs(computer)"></app-os-icon>
            {{ osLabel(effectiveOs(computer)) }}
            <span class="os-auto-dot" *ngIf="computer.os_detected && computer.status === 'online'"></span>
          </span>
        </div>
        <div class="meta-item meta-description" *ngIf="computer.description">
          <span class="meta-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></span>
          <span class="meta-label">Info</span>
          <span class="meta-value">{{ computer.description }}</span>
        </div>
      </div>

      <div class="card-footer">
        <span class="last-seen" *ngIf="computer.last_checked">
          <span class="live-dot" [class.live]="computer.status === 'online'"></span>
          Checked {{ timeAgo(computer.last_checked) }}
        </span>
        <span class="last-wol" *ngIf="computer.last_wol">
          <svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg>
          WoL {{ timeAgo(computer.last_wol) }}
        </span>
      </div>

      <div class="card-actions">
        <button class="btn btn-wake" (click)="wakeComputer(computer)"
                [disabled]="computer.status === 'online' || wakingComputers[computer.id]"
                [title]="computer.status === 'online' ? 'Computer is already online' : 'Send Wake-on-LAN packet'"
                *ngIf="canOperate(computer, group)">
          <span *ngIf="wakingComputers[computer.id]" class="spinner-sm"></span>
          <svg *ngIf="!wakingComputers[computer.id]" class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg>
          {{ wakingComputers[computer.id] ? 'Sending…' : 'Wake up' }}
        </button>
        <button class="btn btn-shutdown" (click)="shutdownComputer(computer)"
                [disabled]="computer.status !== 'online' || shuttingDown[computer.id]"
                title="Shutdown via SSH"
                *ngIf="computer.has_ssh && canOperate(computer, group)">
          <span *ngIf="shuttingDown[computer.id]" class="spinner-sm"></span>
          <svg *ngIf="!shuttingDown[computer.id]" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
          {{ shuttingDown[computer.id] ? 'Shutting down…' : 'Shutdown' }}
        </button>
        <button class="btn btn-terminal" (click)="openTerminal(computer)"
                [disabled]="computer.status !== 'online'"
                title="Open SSH terminal"
                *ngIf="computer.has_ssh && canOperate(computer, group)">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
          Terminal
        </button>
      </div>
    </ng-template>

    <!-- SSH Terminal Modal -->
    <app-ssh-terminal *ngIf="terminalComputer"
      [computer]="terminalComputer"
      (close)="closeTerminal()">
    </app-ssh-terminal>
  `,
  styles: [`
    .dashboard { padding: 24px; max-width: 1400px; margin: 0 auto; }
    .search-box {
      display: flex;
      align-items: center;
      background: var(--bg-input);
      border: 2px solid var(--border);
      border-radius: 12px;
      padding: 0 12px;
      transition: all 0.2s;
      flex: 1;
      min-width: 200px;
    }
    .search-box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(0,102,204,0.1); }
    .search-icon { margin-right: 8px; }
    .search-box input {
      border: none;
      padding: 10px 0;
      font-size: 0.9rem;
      outline: none;
      width: 100%;
      background: transparent;
      color: var(--text-primary);
    }
    .search-box input::placeholder { color: var(--text-muted); }
    .search-clear {
      background: none;
      border: none;
      font-size: 1.3rem;
      cursor: pointer;
      color: var(--text-muted);
      padding: 0 4px;
    }
    .btn {
      padding: 10px 20px;
      border: none;
      border-radius: 10px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      font-size: 0.875rem;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
    }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-success { background: linear-gradient(135deg, #10b981, #059669); color: white; }
    .btn-success:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(16,185,129,0.4); }
    .btn-sm { padding: 8px 16px; font-size: 0.8rem; }

    /* Loading & Empty */
    .loading-state, .empty-state {
      text-align: center;
      padding: 80px 20px;
      color: var(--text-secondary);
    }
    .loader {
      width: 48px; height: 48px;
      border: 4px solid var(--loader-track);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 20px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .empty-icon { font-size: 4rem; margin-bottom: 16px; }
    .empty-state h2 { color: var(--text-heading); margin-bottom: 8px; }

    /* Groups */
    .group-section { margin-bottom: 32px; }
    .group-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      background: var(--bg-card);
      border-radius: 12px;
      margin-bottom: 16px;
      border-left: 4px solid var(--accent);
      box-shadow: var(--shadow);
    }
    .group-info { display: flex; align-items: center; gap: 10px; }
    .group-icon { font-size: 1.2rem; }
    .group-name { font-size: 1.1rem; font-weight: 700; color: var(--text-heading); margin: 0; }
    .group-badge {
      background: var(--bg-badge);
      color: var(--text-secondary);
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 0.8rem;
      font-weight: 600;
    }

    /* Computer Grid */
    .computer-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 16px;
    }
    .computer-card {
      background: var(--bg-card);
      border-radius: 16px;
      padding: 20px;
      border: 2px solid var(--border);
      transition: all 0.3s ease;
      position: relative;
      overflow: hidden;
    }
    .computer-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: var(--border);
      transition: all 0.3s;
    }
    .computer-card.online::before { background: linear-gradient(90deg, #10b981, #34d399); }
    .computer-card.offline::before { background: linear-gradient(90deg, #ef4444, #f87171); }
    .computer-card:hover {
      transform: translateY(-4px);
      box-shadow: var(--shadow-lg);
      border-color: var(--accent);
    }
    .status-badge {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .status-dot {
      width: 8px; height: 8px;
      border-radius: 50%;
    }
    .status-online { background: #ecfdf5; color: #065f46; }
    .status-online .status-dot { background: #10b981; box-shadow: 0 0 8px #10b981; }
    .status-offline { background: #fef2f2; color: #991b1b; }
    .status-offline .status-dot { background: #ef4444; }
    .status-unknown { background: #f8fafc; color: #64748b; }
    .status-unknown .status-dot { background: #94a3b8; }

    .card-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .btn-wake {
      background: linear-gradient(135deg, #10b981, #059669);
      color: white;
      flex: 1;
    }
    .btn-wake:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(16,185,129,0.4); }
    .btn-shutdown {
      background: linear-gradient(135deg, #ef4444, #dc2626);
      color: white;
      flex: 1;
    }
    .btn-shutdown:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(239,68,68,0.4); }
    .btn-terminal {
      background: linear-gradient(135deg, #6366f1, #4f46e5);
      color: white;
    }
    .btn-terminal:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(99,102,241,0.4); }

    .spinner-sm {
      width: 16px; height: 16px;
      border: 2px solid rgba(0,0,0,0.1);
      border-top-color: #0066cc;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    /* ===== Modern dashboard refresh ===== */
    .dashboard-hero {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
      margin-bottom: 24px;
      flex-wrap: wrap;
    }
    .hero-copy .eyebrow {
      display: inline-block;
      color: var(--accent);
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 2px;
      margin-bottom: 8px;
    }
    .hero-copy h1 {
      margin: 0;
      color: var(--text-heading);
      font-size: clamp(1.6rem, 3vw, 2.15rem);
      font-weight: 800;
      letter-spacing: -0.8px;
      line-height: 1.12;
    }
    .hero-copy p {
      margin: 8px 0 0;
      color: var(--text-secondary);
      font-size: 0.92rem;
    }
    .btn-refresh {
      background: var(--accent);
      color: white;
      box-shadow: 0 8px 20px var(--accent-glow);
    }
    .btn-refresh:hover:not(:disabled) {
      background: var(--accent-hover);
      transform: translateY(-1px);
    }

    .overview-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .overview-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px;
      border-radius: 16px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: inherit;
      transition: box-shadow 0.2s, border-color 0.2s;
      box-shadow: var(--shadow);
    }
    .overview-icon {
      width: 42px; height: 42px;
      border-radius: 12px;
      display: inline-flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      background: var(--bg-badge);
      color: var(--text-secondary);
    }
    .overview-icon .icon { width: 21px; height: 21px; }
    .overview-total .overview-icon { background: rgba(59,130,246,0.12); color: #2563eb; }
    .overview-online .overview-icon { background: rgba(16,185,129,0.13); color: #059669; }
    .overview-offline .overview-icon { background: rgba(239,68,68,0.11); color: #dc2626; }
    .overview-unknown .overview-icon { background: rgba(148,163,184,0.15); color: #64748b; }
    .overview-text { display: flex; flex-direction: column; min-width: 0; }
    .overview-text strong { font-size: 1.45rem; line-height: 1; font-weight: 800; color: var(--text-heading); }
    .overview-text small { margin-top: 4px; color: var(--text-muted); font-size: 0.75rem; font-weight: 600; }

    .dashboard-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      margin-bottom: 26px;
      flex-wrap: wrap;
    }
    .filter-pills { display: flex; gap: 6px; flex-wrap: wrap; }
    .filter-pill {
      display: inline-flex; align-items: center; gap: 7px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--text-secondary);
      border-radius: 999px;
      padding: 7px 12px;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }
    .filter-pill:hover { border-color: var(--accent); color: var(--accent); }
    .filter-pill.active { background: var(--accent); border-color: var(--accent); color: white; }
    .dashboard-toolbar .search-box { max-width: 340px; }

    .computer-card {
      padding: 0;
      border-width: 1px;
      border-radius: 18px;
      background: var(--bg-card);
      display: flex;
      flex-direction: column;
    }
    .computer-card::before { height: 4px; }
    .computer-card.online { border-color: rgba(16,185,129,0.28); }
    .computer-card.offline { border-color: rgba(239,68,68,0.22); }
    .computer-card:hover { transform: translateY(-3px); }

    .card-top {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 18px 18px 12px;
    }
    .card-top .status-badge { flex-shrink: 0; }
    .computer-avatar {
      width: 44px; height: 44px;
      border-radius: 13px;
      display: inline-flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      background: var(--bg-page);
      border: 1px solid var(--border);
    }
    .computer-avatar.avatar-online { background: rgba(16,185,129,0.10); border-color: rgba(16,185,129,0.25); }
    .computer-avatar .icon { width: 22px; height: 22px; }
    .computer-title { flex: 1; min-width: 0; }
    .computer-title h3 {
      margin: 0;
      font-size: 1rem;
      font-weight: 750;
      color: var(--text-heading);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .computer-mac {
      display: block;
      margin-top: 3px;
      color: var(--text-muted);
      font-family: 'Consolas', monospace;
      font-size: 0.71rem;
      letter-spacing: 0.2px;
    }

    .card-meta {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 4px 18px 14px;
    }
    .meta-item {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      font-size: 0.8rem;
    }
    .meta-icon { color: var(--text-muted); display: inline-flex; flex-shrink: 0; }
    .meta-icon .icon { width: 14px; height: 14px; }
    .meta-label {
      width: 26px;
      flex-shrink: 0;
      color: var(--text-muted);
      font-size: 0.65rem;
      font-weight: 800;
      letter-spacing: 0.7px;
      text-transform: uppercase;
    }
    .meta-value {
      color: var(--text-secondary);
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .meta-value.os-value { display: inline-flex; align-items: center; gap: 6px; }
    .os-auto-dot {
      width: 6px; height: 6px; border-radius: 50%;
      background: var(--success); flex-shrink: 0;
      box-shadow: 0 0 0 2px rgba(16,185,129,0.14);
    }
    .meta-description .meta-value { white-space: normal; }

    .card-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin: auto 0 0;
      padding: 10px 18px;
      border-top: 1px solid var(--border);
      background: var(--bg-page);
      color: var(--text-muted);
      font-size: 0.7rem;
      flex-wrap: wrap;
    }
    .last-seen, .last-wol { display: inline-flex; align-items: center; gap: 6px; }
    .last-wol .icon { width: 11px; height: 11px; color: var(--warning); }
    .live-dot {
      width: 7px; height: 7px; border-radius: 50%;
      background: var(--text-muted);
      display: inline-block;
    }
    .live-dot.live { background: var(--success); box-shadow: 0 0 0 3px rgba(16,185,129,0.15); }
    .card-actions {
      padding: 12px 18px 16px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
      gap: 8px;
    }
    .card-actions .btn { justify-content: center; padding: 10px 10px; font-size: 0.78rem; }
    .btn-wake, .btn-shutdown, .btn-terminal { border-radius: 11px; }

    .group-header {
      background: linear-gradient(90deg, var(--bg-card), var(--bg-page));
      border: 1px solid var(--border);
      border-left-width: 4px;
      border-radius: 14px;
    }
    .group-name { letter-spacing: -0.2px; }

    :host-context(html.dark) .status-online { background: rgba(16,185,129,0.14); color: #6ee7b7; }
    :host-context(html.dark) .status-offline { background: rgba(239,68,68,0.14); color: #fca5a5; }
    :host-context(html.dark) .status-unknown { background: rgba(148,163,184,0.14); color: #cbd5e1; }
    :host-context(html.dark) .card-footer { background: rgba(15,23,42,0.35); }
    :host-context(html.dark) .group-header { background: linear-gradient(90deg, var(--bg-card), var(--bg-page)); }

    @media (max-width: 900px) {
      .overview-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 768px) {
      .dashboard { padding: 16px; }
      .dashboard-hero { align-items: flex-start; }
      .overview-grid { gap: 8px; }
      .overview-card { padding: 12px; }
      .overview-text strong { font-size: 1.2rem; }
      .dashboard-toolbar { flex-direction: column; align-items: stretch; }
      .dashboard-toolbar .search-box { max-width: none; }
      .filter-pill { flex: 1 1 auto; justify-content: center; }
      .computer-grid { grid-template-columns: 1fr; }
      .card-actions { grid-template-columns: 1fr; }
      .card-actions .btn { width: 100%; justify-content: center; }
    }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  computers: DashboardComputer[] = [];
  filteredUngrouped: DashboardComputer[] = [];
  groups: DashboardGroup[] = [];
  userRoles: { [key: string]: string } = {};
  enableGroups = false;
  enableSearch = false;
  loading = true;
  refreshing = false;
  searchTerm = '';
  statusFilter: 'all' | 'online' | 'offline' | 'unknown' = 'all';
  wakingComputers: { [key: number]: boolean } = {};
  shuttingDown: { [key: number]: boolean } = {};
  wakingGroup: number | null = null;
  terminalComputer: DashboardComputer | null = null;
  private subs: Subscription[] = [];

  constructor(
    private api: ApiService,
    private ws: WebSocketService,
    private notify: NotificationService,
    private auth: AuthService
  ) {}

  get username(): string {
    return this.auth.currentUser?.username || 'there';
  }

  get greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  get totalCount(): number { return this.computers.length; }
  get onlineCount(): number { return this.computers.filter(c => c.status === 'online').length; }
  get offlineCount(): number { return this.computers.filter(c => c.status === 'offline').length; }
  get unknownCount(): number { return this.computers.filter(c => c.status === 'unknown').length; }
  get visibleGroupsCount(): number {
    return this.groups.filter(group => this.getGroupComputers(group).length > 0).length;
  }

  setStatusFilter(filter: 'all' | 'online' | 'offline' | 'unknown'): void {
    this.statusFilter = filter;
    this.filterComputers();
  }

  private matchesStatus(computer: DashboardComputer): boolean {
    return this.statusFilter === 'all' || computer.status === this.statusFilter;
  }

  effectiveOs(computer: DashboardComputer): string {
    if (computer.os_detected && computer.os_detected !== 'unknown') {
      return computer.os_detected;
    }
    return computer.os_type || 'unknown';
  }

  osLabel(type: string): string {
    const labels: { [key: string]: string } = {
      windows: 'Windows',
      linux: 'Linux',
      macos: 'macOS',
      unknown: 'Unknown'
    };
    return labels[type] || type || 'Unknown';
  }

  private parseUtcDate(dateStr: string): Date {
    const hasZone = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(dateStr);
    return new Date(hasZone ? dateStr : `${dateStr}Z`);
  }

  timeAgo(dateStr: string | null): string {
    if (!dateStr) return 'never';
    const then = this.parseUtcDate(dateStr).getTime();
    if (Number.isNaN(then)) return 'unknown';
    const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return this.parseUtcDate(dateStr).toLocaleDateString();
  }

  ngOnInit(): void {
    this.loadDashboard();
    this.ws.connect();

    this.subs.push(
      this.ws.statusUpdates$.subscribe(update => {
        this.handleStatusUpdate(update);
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  loadDashboard(): void {
    this.loading = true;
    this.api.getDashboard().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.computers = res.data.computers;
          this.groups = res.data.groups;
          this.userRoles = res.data.user_roles;
          this.enableGroups = res.data.enable_groups;
          this.enableSearch = res.data.enable_search;
          this.filterComputers();
        }
        this.loading = false;
      },
      error: () => {
        this.notify.error('Failed to load dashboard');
        this.loading = false;
      }
    });
  }

  filterComputers(): void {
    const term = this.searchTerm.toLowerCase();
    const matchesSearch = (c: DashboardComputer) =>
      !term ||
      c.name.toLowerCase().includes(term) ||
      c.ip_address?.toLowerCase().includes(term) ||
      c.mac_address.toLowerCase().includes(term);

    const filtered = this.computers.filter(c => this.matchesStatus(c) && matchesSearch(c));

    // Gather grouped computer IDs
    const groupedIds = new Set<number>();
    if (this.enableGroups) {
      this.groups.forEach(g => g.computer_ids.forEach(id => groupedIds.add(id)));
    }

    this.filteredUngrouped = filtered.filter(c => !groupedIds.has(c.id));
  }

  getGroupComputers(group: DashboardGroup): DashboardComputer[] {
    const term = this.searchTerm.toLowerCase();
    return this.computers.filter(c => {
      if (!group.computer_ids.includes(c.id) || !this.matchesStatus(c)) return false;
      if (!term) return true;
      return (
        c.name.toLowerCase().includes(term) ||
        c.ip_address?.toLowerCase().includes(term) ||
        c.mac_address.toLowerCase().includes(term)
      );
    });
  }

  canOperate(computer: DashboardComputer, group?: DashboardGroup): boolean {
    if (this.auth.isAdmin) return true;
    const role = computer.role || this.userRoles[computer.id.toString()];
    return role === 'operator' || role === 'owner';
  }

  wakeComputer(computer: DashboardComputer): void {
    this.wakingComputers[computer.id] = true;
    this.api.sendWol(computer.id).subscribe({
      next: (res) => {
        if (res.success) {
          this.notify.success(`WOL packet sent to ${computer.name}!`);
        } else {
          this.notify.error(res.message || 'Failed to send WOL');
        }
        this.wakingComputers[computer.id] = false;
      },
      error: () => {
        this.notify.error('Failed to send WOL packet');
        this.wakingComputers[computer.id] = false;
      }
    });
  }

  shutdownComputer(computer: DashboardComputer): void {
    if (!confirm(`Are you sure you want to shutdown "${computer.name}"?`)) return;

    this.shuttingDown[computer.id] = true;
    this.api.shutdownComputer(computer.id).subscribe({
      next: (res) => {
        if (res.success) {
          this.notify.success(`${computer.name} is shutting down!`);
          computer.status = 'offline';
        } else {
          this.notify.error(res.message || 'Shutdown failed');
        }
        this.shuttingDown[computer.id] = false;
      },
      error: () => {
        this.notify.error('Shutdown failed');
        this.shuttingDown[computer.id] = false;
      }
    });
  }

  wakeGroup(group: DashboardGroup): void {
    this.wakingGroup = group.id;
    this.api.wakeGroup(group.id).subscribe({
      next: (res) => {
        if (res.success) {
          this.notify.success(res.message || 'Wake all sent!');
        } else {
          this.notify.error(res.message || 'Failed');
        }
        this.wakingGroup = null;
      },
      error: () => {
        this.notify.error('Failed to wake group');
        this.wakingGroup = null;
      }
    });
  }

  refreshStatuses(): void {
    this.refreshing = true;
    this.api.getAllComputerStatuses().subscribe({
      next: (res) => {
        if (res.success && res.data?.results) {
          res.data.results.forEach(s => {
            const c = this.computers.find(comp => comp.id === s.id);
            if (c) {
              c.status = s.status;
              c.os_type = s.os_type || c.os_type;
              c.os_detected = s.os_detected ?? c.os_detected;
              c.os_confidence = s.os_confidence ?? c.os_confidence;
              c.os_detected_at = s.os_detected_at ?? c.os_detected_at;
              c.last_checked = s.last_checked;
            }
          });
        }
        this.filterComputers();
        this.refreshing = false;
      },
      error: () => {
        this.notify.error('Failed to refresh statuses');
        this.refreshing = false;
      }
    });
  }

  openTerminal(computer: DashboardComputer): void {
    this.terminalComputer = computer;
  }

  closeTerminal(): void {
    this.terminalComputer = null;
  }

  handleStatusUpdate(update: StatusUpdate): void {
    const computer = this.computers.find(c => c.id === update.computer_id);
    if (computer) {
      computer.status = update.status;
      computer.os_detected = update.os_detected ?? computer.os_detected;
      computer.os_confidence = update.os_confidence ?? computer.os_confidence;
      computer.os_detected_at = update.os_detected_at ?? computer.os_detected_at;
      computer.last_checked = update.last_checked;
      this.filterComputers();
    }
  }

  formatTime(dateStr: string | null): string {
    if (!dateStr) return 'Never';
    return this.parseUtcDate(dateStr).toLocaleString();
  }
}
