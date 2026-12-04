import { Component, OnInit, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../services/api.service';
import { NotificationService } from '../../services/notification.service';
import { StatEntry } from '../../models/api.model';
import { Chart, registerables } from 'chart.js';
import { OsIconComponent } from '../../components/os-icon/os-icon.component';

Chart.register(...registerables);

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [CommonModule, OsIconComponent],
  template: `
    <div class="statistics-page">
      <div class="stats-hero">
        <div class="stats-hero-copy">
          <span class="eyebrow">INSIGHTS</span>
          <h1>Statistics</h1>
          <p>Uptime, wake-ups and shutdown activity across your machines.</p>
        </div>
        <div class="period-selector">
          <button *ngFor="let p of periods" class="period-btn"
                  [class.active]="selectedPeriod === p.days"
                  (click)="loadStats(p.days)">
            {{ p.label }}
          </button>
        </div>
      </div>

      <div *ngIf="loading" class="loading-state">
        <div class="loader"></div>
        <p>Loading statistics...</p>
      </div>

      <div *ngIf="!loading && stats.length === 0" class="empty-state">
        <div class="empty-icon">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>
        </div>
        <h2>No statistics yet</h2>
        <p>Uptime data will appear after the status monitor records some activity.</p>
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
          <div class="chart-card chart-pie">
            <h3>Status Distribution</h3>
            <div class="chart-wrap-pie">
              <canvas #pieChart></canvas>
            </div>
          </div>

          <!-- WoL & Shutdown Activity panel -->
          <div class="chart-card chart-activity">
            <h3>WoL &amp; Shutdown Activity</h3>
            <div class="activity-list">
              <div *ngFor="let stat of sortedByActivity" class="act-row">
                <div class="act-name-col">
                  <app-os-icon [type]="stat.os_type"></app-os-icon>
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
        </div>

        <!-- Per-computer stats with timeline -->
        <div class="computer-stats">
          <h2>Computer Details</h2>
          <div class="stats-grid">
            <div *ngFor="let stat of stats" class="stat-detail-card">
              <div class="stat-detail-header">
                <div class="stat-name">
                  <app-os-icon [type]="stat.os_type"></app-os-icon>
                  <span class="stat-name-text">{{ stat.name }}</span>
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
    .period-selector {
      display: flex;
      gap: 3px;
      background: var(--bg-badge);
      border-radius: 12px;
      padding: 4px;
      border: 1px solid var(--border);
    }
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
      border-radius: 14px;
      padding: 14px 16px;
      display: flex;
      align-items: center;
      gap: 12px;
      box-shadow: var(--shadow);
      border: 1px solid var(--border);
      min-width: 0;
    }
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
      grid-template-columns: 320px 1fr;
      gap: 16px;
      margin-bottom: 28px;
    }
    .chart-card {
      background: var(--bg-card);
      border-radius: 16px;
      padding: 20px;
      box-shadow: var(--shadow);
      border: 1px solid var(--border);
      min-width: 0;
    }
    .chart-card h3 { margin: 0 0 14px; font-size: 0.95rem; color: var(--text-secondary); font-weight: 700; }
    .chart-wrap-pie {
      position: relative;
      height: 240px;
      transform: translateZ(0);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .chart-wrap-pie canvas { max-width: 100%; }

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
      .period-selector { width: 100%; }
      .period-btn { flex: 1; text-align: center; padding: 6px 8px; }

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
export class StatisticsComponent implements OnInit, AfterViewInit {
  @ViewChild('pieChart') pieChartRef!: ElementRef<HTMLCanvasElement>;

  stats: StatEntry[] = [];
  loading = true;
  selectedPeriod = 7;
  periods = [
    { label: '24h', days: 1 },
    { label: '7d', days: 7 },
    { label: '30d', days: 30 },
    { label: '90d', days: 90 }
  ];

  private pieChart: Chart | null = null;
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

  get maxWol(): number { return Math.max(1, ...this.stats.map(s => s.wol_count)); }
  get maxSd(): number { return Math.max(1, ...this.stats.map(s => s.shutdown_count)); }

  getWolPct(stat: StatEntry): number { return Math.round((stat.wol_count / this.maxWol) * 100); }
  getSdPct(stat: StatEntry): number { return Math.round((stat.shutdown_count / this.maxSd) * 100); }
  clampPct(val: number): number { return Math.min(100, Math.max(0, val || 0)); }
  uptimeColor(pct: number): string { const v = this.clampPct(pct); return v > 70 ? '#10b981' : v > 30 ? '#f59e0b' : '#ef4444'; }

  constructor(private api: ApiService, private notify: NotificationService) {}

  ngOnInit(): void { this.loadStats(this.selectedPeriod); }
  ngAfterViewInit(): void {}

  loadStats(days: number): void {
    this.selectedPeriod = days;
    this.loading = true;
    this.timelineSegments.clear();

    this.api.getStatistics(days).subscribe({
      next: (res: any) => {
        if (res.success && Array.isArray(res.stats)) {
          this.stats = res.stats;
          this.calculateAllTimelines();
        } else {
          this.stats = [];
          this.notify.error(res.message || 'Failed to load statistics');
        }
        this.loading = false;
        setTimeout(() => {
          try { this.renderPieChart(); } catch (e) { console.error('Chart error:', e); }
        }, 200);
      },
      error: () => {
        this.stats = [];
        this.notify.error('Failed to load statistics');
        this.loading = false;
      }
    });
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
