import { Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { NotificationService } from '../../services/notification.service';
import { ThemeService } from '../../services/theme.service';
import { StatEntry, ActivityPoint } from '../../models/api.model';
import { Chart, registerables } from 'chart.js';
import { OsIconComponent } from '../../components/os-icon/os-icon.component';

Chart.register(...registerables);

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [CommonModule, FormsModule, OsIconComponent],
  template: `
    <div class="statistics-page">
      <div class="stats-hero">
        <div class="stats-hero-copy">
          <span class="eyebrow">INSIGHTS</span>
          <h1>Statistics</h1>
          <p>Uptime, wake-ups and shutdown activity across your machines.</p>
        </div>
        <div class="stats-hero-actions">
          <div class="room-filter" *ngIf="rooms.length">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-7h6v7"/></svg>
            <select [(ngModel)]="selectedRoomId" (ngModelChange)="onRoomChange($event)">
              <option [ngValue]="null">Sve prostorije</option>
              <option *ngFor="let room of rooms" [ngValue]="room.id">{{ room.name }}</option>
            </select>
          </div>
          <div class="period-selector">
            <button *ngFor="let p of periods" class="period-btn"
                    [class.active]="selectedPeriod === p.days"
                    (click)="loadStats(p.days)">
              {{ p.label }}
            </button>
          </div>
          <button class="btn-export" (click)="downloadCsv()" title="Download statistics as CSV">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            CSV
          </button>
        </div>
      </div>

      <div *ngIf="loading" class="stats-skeleton">
        <div class="skeleton-hero"></div>
        <div class="skeleton-kpis">
          <div class="skeleton-block" *ngFor="let i of [1,2,3,4]"></div>
        </div>
        <div class="skeleton-charts">
          <div class="skeleton-chart"></div>
          <div class="skeleton-chart small"></div>
        </div>
      </div>

      <div *ngIf="!loading && stats.length === 0" class="empty-state">
        <div class="empty-icon">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>
        </div>
        <h2>{{ selectedRoomId ? 'No computers in this room' : 'No statistics yet' }}</h2>
        <p>{{ selectedRoomId ? 'Izabrana prostorija nema računare ili nemate pristup njihovoj statistici.' : 'Uptime data will appear after the status monitor records some activity.' }}</p>
        <button *ngIf="selectedRoomId" class="btn-export" (click)="loadStats(selectedPeriod, null)">Prikaži sve prostorije</button>
      </div>

      <ng-container *ngIf="!loading && stats.length > 0">
        <!-- Summary Cards -->
        <div class="stats-summary">
          <div class="stat-card">
            <div class="stat-icon-wrap" style="background:rgba(16,185,129,0.12)">
              <svg viewBox="0 0 24 24" fill="currentColor" style="color:#10b981"><circle cx="12" cy="12" r="10"/></svg>
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ onlineCount }}<span class="stat-denom">/{{ stats.length }}</span></span>
              <span class="stat-label">Online</span>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon-wrap" style="background:rgba(59,130,246,0.12)">
              <svg viewBox="0 0 24 24" fill="currentColor" style="color:#3b82f6"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg>
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ totalWol }}</span>
              <span class="stat-label">WoL Sent</span>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon-wrap" style="background:rgba(239,68,68,0.12)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:#ef4444"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ totalShutdowns }}</span>
              <span class="stat-label">Shutdowns</span>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon-wrap" style="background:rgba(245,158,11,0.12)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:#f59e0b"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ avgUptime }}<span class="stat-denom">%</span></span>
              <span class="stat-label">Avg Uptime</span>
            </div>
          </div>
        </div>

        <!-- Charts -->
        <div class="charts-row">
          <div class="chart-card chart-trend">
            <div class="chart-head">
              <div>
                <span class="chart-eyebrow">ACTIVITY</span>
                <h3>Wake-ups &amp; shutdowns</h3>
              </div>
              <span class="chart-total">{{ totalWol + totalShutdowns }} events</span>
            </div>
            <div class="chart-wrap-activity">
              <canvas #activityChart></canvas>
            </div>
          </div>

          <div class="chart-card chart-pie">
            <div class="chart-head">
              <div>
                <span class="chart-eyebrow">STATUS</span>
                <h3>Current distribution</h3>
              </div>
            </div>
            <div class="chart-wrap-pie">
              <canvas #pieChart></canvas>
            </div>
          </div>
        </div>

        <!-- OS distribution -->
        <div class="chart-card os-card">
          <div class="chart-head">
            <div>
              <span class="chart-eyebrow">INVENTORY</span>
              <h3>Operating systems</h3>
            </div>
            <span class="chart-total">{{ stats.length }} computers</span>
          </div>
          <div class="os-dist">
            <div *ngFor="let item of osBreakdown" class="os-dist-row">
              <div class="os-dist-label">
                <app-os-icon [type]="item.type"></app-os-icon>
                <span>{{ item.label }}</span>
                <strong>{{ item.count }}</strong>
              </div>
              <div class="os-dist-track">
                <div class="os-dist-fill" [style.width.%]="item.pct" [style.background]="item.color"></div>
              </div>
            </div>
            <div *ngIf="!osBreakdown.length" class="act-empty">No OS data</div>
          </div>
        </div>

        <!-- Per-computer activity ranking -->
        <div class="chart-card activity-card">
          <div class="chart-head">
            <div>
              <span class="chart-eyebrow">RANKING</span>
              <h3>Computer activity</h3>
            </div>
            <span class="chart-total">WoL / shutdowns</span>
          </div>
          <div class="activity-list">
            <div *ngFor="let stat of sortedByActivity" class="act-row">
              <div class="act-name-col">
                <app-os-icon [type]="stat.os_detected || stat.os_type"></app-os-icon>
                <span class="act-name">{{ stat.name }}</span>
                <span class="act-dot" [class.dot-online]="stat.current_status === 'online'" [class.dot-offline]="stat.current_status === 'offline'"></span>
              </div>
              <div class="act-bars-col">
                <div class="act-bar-wrap">
                  <span class="act-bar-label wol-label">WoL</span>
                  <div class="act-bar-track">
                    <div class="act-bar-fill wol-fill" [style.width.%]="getWolPct(stat)"></div>
                  </div>
                  <span class="act-bar-val">{{ stat.wol_count }}</span>
                </div>
                <div class="act-bar-wrap">
                  <span class="act-bar-label sd-label">Off</span>
                  <div class="act-bar-track">
                    <div class="act-bar-fill sd-fill" [style.width.%]="getSdPct(stat)"></div>
                  </div>
                  <span class="act-bar-val">{{ stat.shutdown_count }}</span>
                </div>
              </div>
            </div>
            <div *ngIf="!stats.length" class="act-empty">No data available</div>
          </div>
        </div>

        <!-- Per-computer stats with timeline -->
        <div class="computer-stats">
          <h2>Computer Details</h2>
          <div class="stats-grid">
            <div *ngFor="let stat of stats" class="stat-detail-card">
              <div class="stat-detail-header">
                <div class="stat-name">
                  <app-os-icon [type]="stat.os_detected || stat.os_type"></app-os-icon>
                  <span class="stat-name-text">{{ stat.name }}</span>
                  <span class="stat-room" *ngIf="stat.room_name">{{ stat.room_name }}</span>
                </div>
                <div class="stat-status" [class.online]="stat.current_status === 'online'"
                     [class.offline]="stat.current_status === 'offline'">
                  {{ stat.current_status }}
                </div>
              </div>
              <div class="stat-metrics">
                <div class="metric">
                  <span class="metric-value">{{ clampPct(stat.uptime_pct) | number:'1.1-1' }}%</span>
                  <span class="metric-label">Uptime</span>
                  <div class="metric-bar">
                    <div class="metric-fill" [style.width.%]="clampPct(stat.uptime_pct)"
                         [style.background]="uptimeColor(stat.uptime_pct)">
                    </div>
                  </div>
                </div>
                <div class="metric">
                  <span class="metric-value">{{ stat.online_hours | number:'1.1-1' }}h</span>
                  <span class="metric-label">Online Hours</span>
                </div>
                <div class="metric">
                  <span class="metric-value">{{ stat.wol_count }}</span>
                  <span class="metric-label">WoL Sent</span>
                </div>
                <div class="metric">
                  <span class="metric-value">{{ stat.shutdown_count }}</span>
                  <span class="metric-label">Shutdowns</span>
                </div>
              </div>
              <div class="timeline-wrapper" *ngIf="getTimeline(stat.id).length > 0">
                <div class="timeline-label-row">
                  <span class="timeline-label-text">Activity Timeline:</span>
                  <span class="tl-legend">
                    <span class="tl-dot tl-dot-on"></span>online
                    <span class="tl-dot tl-dot-off"></span>offline
                  </span>
                </div>
                <div class="timeline-progress-bar">
                  <div *ngFor="let segment of getTimeline(stat.id)"
                       class="timeline-segment"
                       [class.segment-online]="segment.status === 'online'"
                       [class.segment-offline]="segment.status === 'offline'"
                       [style.width.%]="segment.percent"
                       [title]="segment.tooltip">
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .statistics-page {
      padding: 24px;
      max-width: 1400px;
      margin: 0 auto;
      box-sizing: border-box;
      overflow-x: hidden;
    }
    @keyframes riseIn {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .stats-summary, .charts-row, .os-card, .activity-card, .computer-stats {
      animation: riseIn 0.45s ease both;
    }
    .charts-row { animation-delay: 0.04s; }
    .os-card { animation-delay: 0.08s; }
    .activity-card { animation-delay: 0.12s; }
    .computer-stats { animation-delay: 0.16s; }
    .stats-hero {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 24px;
      flex-wrap: wrap;
      gap: 16px;
    }
    .stats-hero-copy .eyebrow {
      display: inline-block;
      color: var(--accent);
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 2px;
      margin-bottom: 8px;
    }
    .stats-hero h1 {
      font-size: clamp(1.6rem, 3vw, 2.1rem);
      font-weight: 800;
      letter-spacing: -0.6px;
      color: var(--text-heading);
      margin: 0;
    }
    .stats-hero p {
      margin: 8px 0 0;
      color: var(--text-secondary);
      font-size: 0.9rem;
    }
    .stats-hero-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .room-filter {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 0 10px;
      height: 38px;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 10px;
      color: var(--text-muted);
    }
    .room-filter .icon { width: 14px; height: 14px; }
    .room-filter select {
      appearance: none;
      border: none;
      outline: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      max-width: 170px;
      padding-right: 4px;
    }
    .period-selector {
      display: flex;
      gap: 3px;
      background: var(--bg-badge);
      border-radius: 12px;
      padding: 4px;
      border: 1px solid var(--border);
    }
    .btn-export {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--bg-card);
      color: var(--text-secondary);
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s;
    }
    .btn-export:hover { border-color: var(--accent); color: var(--accent); transform: translateY(-1px); }
    .btn-export .icon { width: 14px; height: 14px; }
    .period-btn {
      padding: 6px 13px;
      border: none;
      border-radius: 7px;
      background: transparent;
      color: var(--text-secondary);
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      font-size: 0.82rem;
    }
    .period-btn.active { background: var(--bg-card); color: var(--accent); box-shadow: 0 2px 8px rgba(0,0,0,0.12); }
    .period-btn:hover:not(.active) { color: var(--text-primary); }

    .loading-state, .empty-state { text-align: center; padding: 80px 20px; color: var(--text-secondary); }
    .stats-skeleton { display: flex; flex-direction: column; gap: 16px; }
    .skeleton-hero, .skeleton-block, .skeleton-chart {
      background: linear-gradient(90deg, var(--bg-card) 25%, var(--bg-badge) 50%, var(--bg-card) 75%);
      background-size: 200% 100%;
      animation: shimmer 1.4s infinite;
      border: 1px solid var(--border);
      box-shadow: var(--shadow);
    }
    .skeleton-hero { height: 82px; border-radius: 16px; }
    .skeleton-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .skeleton-block { height: 76px; border-radius: 16px; }
    .skeleton-charts { display: grid; grid-template-columns: 1.65fr .85fr; gap: 16px; }
    .skeleton-chart { height: 320px; border-radius: 16px; }
    @keyframes shimmer { to { background-position: -200% 0; } }
    .empty-icon { color: var(--text-muted); margin-bottom: 14px; }
    .empty-icon .icon { width: 48px; height: 48px; }
    .empty-state h2 { margin: 0 0 6px; color: var(--text-heading); font-size: 1.2rem; }
    .empty-state p { margin: 0; font-size: 0.9rem; }
    .loader {
      width: 48px; height: 48px;
      border: 4px solid var(--loader-track);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 20px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* â”€â”€ Summary Cards â”€â”€ */
    .stats-summary {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 20px;
    }
    .stat-card {
      background: var(--bg-card);
      border-radius: 16px;
      padding: 16px;
      display: flex;
      align-items: center;
      gap: 12px;
      box-shadow: var(--shadow);
      border: 1px solid var(--border);
      min-width: 0;
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .stat-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-lg); }
    .stat-icon-wrap {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .stat-icon-wrap svg { width: 20px; height: 20px; }
    .stat-info { display: flex; flex-direction: column; min-width: 0; }
    .stat-value {
      font-size: 1.4rem;
      font-weight: 800;
      color: var(--text-heading);
      line-height: 1.1;
      white-space: nowrap;
    }
    .stat-denom { font-size: 0.9rem; font-weight: 600; color: var(--text-muted); }
    .stat-label { font-size: 0.75rem; color: var(--text-muted); margin-top: 2px; white-space: nowrap; }

    /* â”€â”€ Charts Row â”€â”€ */
    .charts-row {
      display: grid;
      grid-template-columns: minmax(0, 1.65fr) minmax(260px, 0.85fr);
      gap: 16px;
      margin-bottom: 16px;
    }
    .chart-card {
      background: var(--bg-card);
      border-radius: 16px;
      padding: 20px;
      box-shadow: var(--shadow);
      border: 1px solid var(--border);
      min-width: 0;
    }
    .chart-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 14px;
    }
    .chart-eyebrow {
      display: block;
      color: var(--accent);
      font-size: 0.62rem;
      font-weight: 800;
      letter-spacing: 1.5px;
      margin-bottom: 4px;
    }
    .chart-head h3 { margin: 0; font-size: 1rem; color: var(--text-heading); font-weight: 750; }
    .chart-total {
      color: var(--text-muted);
      font-size: 0.72rem;
      font-weight: 600;
      white-space: nowrap;
      padding-top: 2px;
    }
    .chart-wrap-activity { position: relative; height: 270px; }
    .chart-wrap-pie {
      position: relative;
      height: 270px;
      transform: translateZ(0);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .chart-wrap-pie canvas { max-width: 100%; }
    .activity-card { margin-bottom: 16px; }
    .os-card { margin-bottom: 16px; }
    .os-dist { display: flex; flex-direction: column; gap: 9px; }
    .os-dist-row { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 14px; align-items: center; }
    .os-dist-label { display: flex; align-items: center; gap: 7px; color: var(--text-secondary); font-size: 0.76rem; font-weight: 600; }
    .os-dist-label strong { margin-left: auto; color: var(--text-heading); font-size: 0.76rem; }
    .os-dist-track { height: 8px; border-radius: 99px; background: var(--bg-badge); overflow: hidden; }
    .os-dist-fill { height: 100%; border-radius: 99px; transition: width 0.4s ease; }
    .stat-room { margin-left: auto; color: var(--text-muted); font-size: 0.64rem; font-weight: 600; white-space: nowrap; }

    /* Activity panel */
    .chart-activity { display: flex; flex-direction: column; }
    .activity-list { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; max-height: 340px; }
    .activity-list::-webkit-scrollbar { width: 4px; }
    .activity-list::-webkit-scrollbar-thumb { background: var(--scrollbar-thumb); border-radius: 4px; }

    .act-row {
      display: grid;
      grid-template-columns: 180px 1fr;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      background: var(--bg-badge);
      border-radius: 10px;
      border: 1px solid var(--border);
      min-width: 0;
    }
    .act-name-col { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .act-name {
      font-weight: 700;
      font-size: 0.85rem;
      color: var(--text-heading);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
      min-width: 0;
    }
    .act-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
    .dot-online { background: #10b981; box-shadow: 0 0 4px #10b981; }
    .dot-offline { background: #ef4444; }
    .act-bars-col { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
    .act-bar-wrap { display: flex; align-items: center; gap: 6px; }
    .act-bar-label { font-size: 0.68rem; font-weight: 700; width: 22px; flex-shrink: 0; }
    .wol-label { color: #3b82f6; }
    .sd-label { color: #ef4444; }
    .act-bar-track { flex: 1; height: 7px; background: var(--loader-track); border-radius: 4px; overflow: hidden; }
    .act-bar-fill { height: 100%; border-radius: 4px; transition: width 0.5s ease; min-width: 2px; }
    .wol-fill { background: #3b82f6; }
    .sd-fill { background: #ef4444; }
    .act-bar-val { font-size: 0.75rem; font-weight: 700; color: var(--text-secondary); width: 20px; text-align: right; flex-shrink: 0; }
    .act-empty { color: var(--text-muted); text-align: center; padding: 24px; font-size: 0.9rem; }

    /* â”€â”€ Computer Details â”€â”€ */
    .computer-stats h2 { font-size: 1.2rem; font-weight: 700; color: var(--text-heading); margin-bottom: 14px; }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 12px;
    }
    .stat-detail-card {
      background: var(--bg-card);
      border-radius: 14px;
      padding: 16px;
      border: 1px solid var(--border);
      box-shadow: var(--shadow);
      min-width: 0;
    }
    .stat-detail-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      gap: 8px;
    }
    .stat-name {
      display: flex;
      align-items: center;
      gap: 7px;
      font-weight: 700;
      font-size: 0.92rem;
      color: var(--text-heading);
      min-width: 0;
      flex: 1;
    }
    .stat-name-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .stat-status {
      padding: 3px 9px;
      border-radius: 12px;
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      flex-shrink: 0;
    }
    .stat-status.online { background: rgba(16,185,129,0.12); color: #059669; }
    .stat-status.offline { background: rgba(239,68,68,0.12); color: #dc2626; }
    .stat-metrics {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    .metric { display: flex; flex-direction: column; }
    .metric-value { font-size: 1.1rem; font-weight: 700; color: var(--text-primary); }
    .metric-label { font-size: 0.72rem; color: var(--text-muted); margin-top: 2px; }
    .metric-bar {
      height: 4px;
      background: var(--loader-track);
      border-radius: 2px;
      margin-top: 5px;
      overflow: hidden;
    }
    .metric-fill { height: 100%; border-radius: 2px; transition: width 0.5s ease; }

    .timeline-wrapper { margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--border); }
    .timeline-label-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
    .timeline-label-text { font-size: 0.76rem; color: var(--text-muted); font-weight: 600; }
    .tl-legend { display: flex; align-items: center; gap: 5px; font-size: 0.68rem; color: var(--text-muted); }
    .tl-dot { width: 8px; height: 8px; border-radius: 2px; display: inline-block; margin-left: 4px; }
    .tl-dot-on { background: #10b981; }
    .tl-dot-off { background: #ef4444; }
    .timeline-progress-bar {
      display: flex;
      height: 16px;
      background: var(--bg-badge);
      border-radius: 5px;
      overflow: hidden;
    }
    .timeline-segment { height: 100%; flex-shrink: 0; transition: opacity 0.2s; cursor: pointer; min-width: 2px; }
    .timeline-segment.segment-online { background: #10b981; }
    .timeline-segment.segment-offline { background: #ef4444; }
    .timeline-segment:hover { opacity: 0.75; }

    /* â”€â”€ Mobile â”€â”€ */
    @media (max-width: 600px) {
      .statistics-page { padding: 12px; }
      .stats-hero { margin-bottom: 16px; align-items: flex-start; }
      .stats-hero h1 { font-size: 1.3rem; }
      .stats-hero p { font-size: 0.84rem; }
      .stats-hero-actions { width: 100%; flex-direction: column; align-items: stretch; }
      .room-filter { width: 100%; }
      .room-filter select { max-width: none; width: 100%; }
      .os-dist-row { grid-template-columns: 1fr; gap: 5px; }
      .period-selector { width: 100%; }
      .period-btn { flex: 1; text-align: center; padding: 6px 8px; }
      .btn-export { justify-content: center; }
      .chart-wrap-activity { height: 230px; }

      .skeleton-kpis { grid-template-columns: repeat(2, 1fr); gap: 8px; }
      .skeleton-charts { grid-template-columns: 1fr; }
      .skeleton-chart { height: 250px; }
      .stats-summary {
        grid-template-columns: repeat(2, 1fr);
        gap: 8px;
        margin-bottom: 14px;
      }
      .stat-card { padding: 10px 12px; gap: 8px; }
      .stat-icon-wrap { width: 34px; height: 34px; border-radius: 8px; }
      .stat-icon-wrap svg { width: 17px; height: 17px; }
      .stat-value { font-size: 1.2rem; }
      .stat-label { font-size: 0.7rem; }

      .charts-row { grid-template-columns: 1fr; gap: 12px; margin-bottom: 16px; }
      .chart-wrap-pie { height: 200px; }
      .activity-list { max-height: none; }
      .act-row { grid-template-columns: 1fr; gap: 8px; }
      .act-name { font-size: 0.82rem; }
      .act-name-col { width: 100%; }

      .stats-grid { grid-template-columns: 1fr; gap: 10px; }
      .stat-detail-card { padding: 14px; }
    }

    @media (min-width: 601px) and (max-width: 900px) {
      .statistics-page { padding: 16px; }
      .stats-summary { grid-template-columns: repeat(2, 1fr); }
      .charts-row { grid-template-columns: 1fr; }
      .chart-wrap-pie { height: 220px; }
      .activity-list { max-height: none; }
    }
  `]
})
export class StatisticsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('pieChart') pieChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('activityChart') activityChartRef!: ElementRef<HTMLCanvasElement>;

  stats: StatEntry[] = [];
  activity: ActivityPoint[] = [];
  rooms: { id: number; name: string; building: string; floor: string }[] = [];
  selectedRoomId: number | null = null;
  loading = true;
  selectedPeriod = 7;
  periods = [
    { label: '24h', days: 1 },
    { label: '7d', days: 7 },
    { label: '30d', days: 30 },
    { label: '90d', days: 90 }
  ];

  private pieChart: Chart | null = null;
  private activityChart: Chart | null = null;
  private themeSub?: Subscription;
  timelineSegments = new Map<number, { status: string, percent: number, tooltip: string }[]>();

  get onlineCount(): number { return this.stats.filter(s => s.current_status === 'online').length; }
  get totalWol(): number { return this.stats.reduce((sum, s) => sum + s.wol_count, 0); }
  get totalShutdowns(): number { return this.stats.reduce((sum, s) => sum + s.shutdown_count, 0); }
  get avgUptime(): string {
    if (!this.stats.length) return '0';
    return (this.stats.reduce((sum, s) => sum + s.uptime_pct, 0) / this.stats.length).toFixed(1);
  }
  get sortedByActivity(): StatEntry[] {
    return [...this.stats].sort((a, b) => (b.wol_count + b.shutdown_count) - (a.wol_count + a.shutdown_count));
  }

  osBreakdown: { type: string; label: string; count: number; pct: number; color: string }[] = [];

  get maxWol(): number { return Math.max(1, ...this.stats.map(s => s.wol_count)); }
  get maxSd(): number { return Math.max(1, ...this.stats.map(s => s.shutdown_count)); }

  getWolPct(stat: StatEntry): number { return Math.round((stat.wol_count / this.maxWol) * 100); }
  getSdPct(stat: StatEntry): number { return Math.round((stat.shutdown_count / this.maxSd) * 100); }
  clampPct(val: number): number { return Math.min(100, Math.max(0, val || 0)); }
  uptimeColor(pct: number): string { const v = this.clampPct(pct); return v > 70 ? '#10b981' : v > 30 ? '#f59e0b' : '#ef4444'; }

  constructor(
    private api: ApiService,
    private notify: NotificationService,
    private theme: ThemeService
  ) {}

  ngOnInit(): void {
    this.loadStats(this.selectedPeriod);
    // Re-render chart colours when the user switches light/dark mode.
    this.themeSub = this.theme.theme$.subscribe(() => {
      setTimeout(() => this.renderCharts(), 60);
    });
  }

  ngAfterViewInit(): void {}

  ngOnDestroy(): void {
    this.themeSub?.unsubscribe();
    this.pieChart?.destroy();
    this.activityChart?.destroy();
  }

  loadStats(days: number, roomId: number | null | undefined = undefined): void {
    this.selectedPeriod = days;
    if (roomId !== undefined) {
      this.selectedRoomId = roomId;
    }
    this.loading = true;
    this.timelineSegments.clear();

    this.api.getStatistics(days, this.selectedRoomId).subscribe({
      next: (res: any) => {
        if (res.success && Array.isArray(res.stats)) {
          this.stats = res.stats;
          this.activity = Array.isArray(res.activity) ? res.activity : [];
          this.rooms = Array.isArray(res.rooms) ? res.rooms : this.rooms;
          this.rebuildOsBreakdown();
          this.calculateAllTimelines();
        } else {
          this.stats = [];
          this.activity = [];
          this.osBreakdown = [];
          this.notify.error(res.message || 'Failed to load statistics');
        }
        this.loading = false;
        setTimeout(() => {
          try { this.renderCharts(); } catch (e) { console.error('Chart error:', e); }
        }, 200);
      },
      error: () => {
        this.stats = [];
        this.osBreakdown = [];
        this.notify.error('Failed to load statistics');
        this.loading = false;
      }
    });
  }

  private rebuildOsBreakdown(): void {
    const groups = new Map<string, number>();
    for (const stat of this.stats) {
      const type = stat.os_detected || stat.os_type || 'unknown';
      groups.set(type, (groups.get(type) || 0) + 1);
    }
    const total = Math.max(1, this.stats.length);
    const meta: Record<string, { label: string; color: string }> = {
      windows: { label: 'Windows', color: '#3b82f6' },
      linux: { label: 'Linux', color: '#f59e0b' },
      macos: { label: 'macOS', color: '#64748b' },
      unknown: { label: 'Unknown', color: '#94a3b8' }
    };
    const order = ['windows', 'linux', 'macos', 'unknown'];
    this.osBreakdown = order
      .filter(type => groups.has(type))
      .map(type => ({
        type,
        label: meta[type]?.label || type,
        count: groups.get(type) || 0,
        pct: Math.round(((groups.get(type) || 0) / total) * 100),
        color: meta[type]?.color || '#94a3b8'
      }));
  }

  onRoomChange(roomId: number | null): void {
    this.loadStats(this.selectedPeriod, roomId);
  }

  private calculateAllTimelines(): void {
    for (const stat of this.stats) {
      this.timelineSegments.set(stat.id, this.buildTimeline(stat));
    }
  }

  private parseEventTime(value: string): number {
    const hasZone = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(value);
    return new Date(hasZone ? value : `${value}Z`).getTime();
  }

  private buildTimeline(stat: StatEntry): { status: string, percent: number, tooltip: string }[] {
    if (!stat.timeline || stat.timeline.length === 0) {
      return [];
    }

    const totalMs = this.selectedPeriod * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const periodStart = now - totalMs;

    // Parse and sort events, discard duplicates outside window
    const events = stat.timeline
      .map(e => ({ time: this.parseEventTime(e.time), status: e.status }))
      .filter(e => !isNaN(e.time))
      .sort((a, b) => a.time - b.time);

    if (events.length === 0) {
      return [];
    }

    // Find the most recent event at or before periodStart to know the initial status
    let initialStatus = 'offline';
    let firstIdxInWindow = 0;
    for (let i = 0; i < events.length; i++) {
      if (events[i].time <= periodStart) {
        initialStatus = events[i].status;
        firstIdxInWindow = i + 1;
      } else {
        break;
      }
    }

    // Build raw segments within the window [periodStart, now]
    const rawSegs: { start: number, end: number, status: string }[] = [];
    let cursor = periodStart;
    let curStatus = initialStatus;

    for (let i = firstIdxInWindow; i < events.length; i++) {
      const evTime = Math.min(events[i].time, now);
      if (evTime > cursor) {
        rawSegs.push({ start: cursor, end: evTime, status: curStatus });
        cursor = evTime;
      }
      curStatus = events[i].status;
      if (cursor >= now) break;
    }
    // Tail segment: from last event to now
    if (cursor < now) {
      rawSegs.push({ start: cursor, end: now, status: curStatus });
    }

    // Merge adjacent same-status segments
    const merged: { start: number, end: number, status: string }[] = [];
    for (const seg of rawSegs) {
      if (merged.length > 0 && merged[merged.length - 1].status === seg.status) {
        merged[merged.length - 1].end = seg.end;
      } else {
        merged.push({ ...seg });
      }
    }

    // Convert to percent segments
    const result = merged
      .map(seg => {
        const durationMs = seg.end - seg.start;
        const percent = (durationMs / totalMs) * 100;
        const durationH = durationMs / 3600000;
        return {
          status: seg.status,
          percent,
          tooltip: `${seg.status.charAt(0).toUpperCase() + seg.status.slice(1)}: ${durationH.toFixed(1)}h (${percent.toFixed(1)}%)`
        };
      })
      .filter(s => s.percent > 0.05);

    return result;
  }

  getTimeline(statId: number): { status: string, percent: number, tooltip: string }[] {
    return this.timelineSegments.get(statId) || [];
  }

  downloadCsv(): void {
    const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const rows = [
      ['Computer', 'Room', 'Uptime %', 'Online hours', 'Wake-ups', 'Shutdowns', 'Failed shutdowns', 'Current status', 'Detected OS'],
      ...this.stats.map(stat => [
        stat.name,
        stat.room_name || '',
        stat.uptime_pct,
        stat.online_hours,
        stat.wol_count,
        stat.shutdown_count,
        stat.shutdown_failed_count || 0,
        stat.current_status,
        stat.os_detected || stat.os_type
      ])
    ];

    if (this.activity.length) {
      rows.push([]);
      rows.push(['Date', 'Wake-ups', 'Shutdowns']);
      this.activity.forEach(point => rows.push([point.date, point.wol, point.shutdown]));
    }

    const csv = '\uFEFF' + rows.map(row => row.map(escape).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wol-statistics-${this.selectedPeriod}d.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private renderCharts(): void {
    this.renderActivityChart();
    this.renderPieChart();
  }

  private formatChartDate(value: string): string {
    const parts = value.split('-');
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.` : value;
  }

  private renderActivityChart(): void {
    if (!this.activityChartRef?.nativeElement) return;
    this.activityChart?.destroy();

    const canvas = this.activityChartRef.nativeElement;
    const context = canvas.getContext('2d');
    if (!context) return;

    const styles = getComputedStyle(document.documentElement);
    const textColor = styles.getPropertyValue('--text-secondary').trim();
    const mutedColor = styles.getPropertyValue('--text-muted').trim();
    const gridColor = styles.getPropertyValue('--border').trim();

    const wolGradient = context.createLinearGradient(0, 0, 0, 260);
    wolGradient.addColorStop(0, 'rgba(59,130,246,0.95)');
    wolGradient.addColorStop(1, 'rgba(59,130,246,0.35)');
    const shutdownGradient = context.createLinearGradient(0, 0, 0, 260);
    shutdownGradient.addColorStop(0, 'rgba(239,68,68,0.9)');
    shutdownGradient.addColorStop(1, 'rgba(239,68,68,0.32)');

    this.activityChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: this.activity.map(point => this.formatChartDate(point.date)),
        datasets: [
          {
            label: 'Wake-ups',
            data: this.activity.map(point => point.wol),
            backgroundColor: wolGradient,
            borderRadius: 5,
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.65
          },
          {
            label: 'Shutdowns',
            data: this.activity.map(point => point.shutdown),
            backgroundColor: shutdownGradient,
            borderRadius: 5,
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.65
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              color: textColor,
              padding: 16,
              font: { size: 11 }
            }
          },
          tooltip: {
            backgroundColor: 'rgba(15,23,42,0.92)',
            padding: 10,
            cornerRadius: 8,
            titleFont: { size: 11 },
            bodyFont: { size: 11 }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: mutedColor,
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 12,
              font: { size: 10 }
            }
          },
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: { color: mutedColor, precision: 0, font: { size: 10 } }
          }
        }
      }
    });
  }

  private renderPieChart(): void {
    if (!this.pieChartRef?.nativeElement) return;
    this.pieChart?.destroy();
    const online = this.stats.filter(s => s.current_status === 'online').length;
    const offline = this.stats.filter(s => s.current_status === 'offline').length;
    const unknown = this.stats.filter(s => s.current_status === 'unknown').length;
    const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim();
    const isMobile = window.innerWidth <= 600;

    this.pieChart = new Chart(this.pieChartRef.nativeElement, {
      type: 'doughnut',
      data: {
        labels: ['Online', 'Offline', 'Unknown'],
        datasets: [{
          data: [online, offline, unknown],
          backgroundColor: ['#10b981', '#ef4444', '#94a3b8'],
          borderWidth: 0,
          borderRadius: 4,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { padding: isMobile ? 10 : 16, color: textColor, font: { size: isMobile ? 11 : 12 } }
          }
        },
        cutout: '65%'
      }
    });
  }
}
