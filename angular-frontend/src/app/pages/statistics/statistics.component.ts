import { Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { NotificationService } from '../../services/notification.service';
import { ThemeService } from '../../services/theme.service';
import {
  ActivityPoint,
  HourlyActivity,
  RoomBreakdown,
  StatEntry,
  StatsSummary,
  StatisticsResponse
} from '../../models/api.model';
import { Chart, registerables } from 'chart.js';
import { OsIconComponent } from '../../components/os-icon/os-icon.component';

Chart.register(...registerables);

type SortKey = 'name' | 'status' | 'uptime' | 'hours' | 'wol' | 'shutdown';
type HeatmapMode = 'wol' | 'shutdown';

interface HeatCell {
  value: number;
  color: string;
  title: string;
}

interface HeatRow {
  label: string;
  cells: HeatCell[];
}

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [CommonModule, FormsModule, OsIconComponent],
  template: `
    <div class="stats-page">
      <div class="stats-hero">
        <div class="hero-copy">
          <span class="eyebrow">NETWORK INTELLIGENCE</span>
          <h1>Statistika</h1>
          <p>Zdravlje mreže, uptime i aktivnost računara na jednom mestu.</p>
        </div>
        <div class="hero-actions">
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
          <button class="btn-export" (click)="downloadCsv()" title="Preuzmi statistiku kao CSV">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            CSV
          </button>
        </div>
      </div>

      <!-- Loading skeleton -->
      <div *ngIf="loading" class="stats-skeleton">
        <div class="skeleton-kpis">
          <div class="skeleton-block" *ngFor="let i of [1,2,3,4]"></div>
        </div>
        <div class="skeleton-main">
          <div class="skeleton-chart"></div>
          <div class="skeleton-chart small"></div>
        </div>
        <div class="skeleton-wide"></div>
        <div class="skeleton-table"></div>
      </div>

      <!-- Empty -->
      <div *ngIf="!loading && stats.length === 0" class="empty-state">
        <div class="empty-icon">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>
        </div>
        <h2>{{ selectedRoomId ? 'Nema računara u izabranoj prostoriji' : 'Još nema statistike' }}</h2>
        <p>{{ selectedRoomId ? 'Izabrana prostorija nema računare ili nemate pristup njihovoj statistici.' : 'Podaci se pojavljuju kada status monitor zabeleži aktivnost računara.' }}</p>
        <button *ngIf="selectedRoomId" class="btn-export" (click)="loadStats(selectedPeriod, null)">Prikaži sve prostorije</button>
      </div>

      <ng-container *ngIf="!loading && stats.length > 0">
        <!-- KPI cards -->
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-icon green">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
              </span>
              <span class="delta" [class.positive]="delta('avg_uptime').positive && !delta('avg_uptime').neutral" [class.negative]="!delta('avg_uptime').positive && !delta('avg_uptime').neutral" [class.neutral]="delta('avg_uptime').neutral">
                {{ delta('avg_uptime').text }}
              </span>
            </div>
            <span class="kpi-value">{{ avgUptime }}<small>%</small></span>
            <span class="kpi-label">Prosečan uptime</span>
            <div class="kpi-progress"><span [style.width.%]="avgUptime" [style.background]="uptimeColor(avgUptime)"></span></div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-icon blue">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg>
              </span>
              <span class="delta" [class.positive]="delta('wol_count').positive && !delta('wol_count').neutral" [class.negative]="!delta('wol_count').positive && !delta('wol_count').neutral" [class.neutral]="delta('wol_count').neutral">
                {{ delta('wol_count').text }}
              </span>
            </div>
            <span class="kpi-value">{{ totalWol | number }}</span>
            <span class="kpi-label">WoL paketa</span>
            <span class="kpi-foot">{{ summary?.previous?.wol_count || 0 }} u prethodnom periodu</span>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-icon red">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
              </span>
              <span class="delta" [class.positive]="delta('shutdown_count').positive && !delta('shutdown_count').neutral" [class.negative]="!delta('shutdown_count').positive && !delta('shutdown_count').neutral" [class.neutral]="delta('shutdown_count').neutral">
                {{ delta('shutdown_count').text }}
              </span>
            </div>
            <span class="kpi-value">{{ totalShutdowns | number }}</span>
            <span class="kpi-label">Uspešnih gašenja</span>
            <span class="kpi-foot">Uspešnost {{ shutdownSuccessRate }}%</span>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-icon amber">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>
              </span>
              <span class="delta" [class.positive]="delta('online_hours').positive && !delta('online_hours').neutral" [class.negative]="!delta('online_hours').positive && !delta('online_hours').neutral" [class.neutral]="delta('online_hours').neutral">
                {{ delta('online_hours').text }}
              </span>
            </div>
            <span class="kpi-value">{{ totalOnlineHours | number:'1.0-0' }}<small>h</small></span>
            <span class="kpi-label">Online sati</span>
            <span class="kpi-foot">{{ stats.length }} računara u obuhvatu</span>
          </div>
        </div>

        <!-- Main row: activity + network health -->
        <div class="main-grid">
          <div class="card activity-card">
            <div class="card-head">
              <div>
                <span class="eyebrow">AKTIVNOST</span>
                <h2>Buđenja i gašenja</h2>
              </div>
              <span class="card-note">{{ activityTotal | number }} događaja</span>
            </div>
            <div class="activity-chart-wrap">
              <canvas #activityChart></canvas>
            </div>
          </div>

          <div class="card health-card">
            <div class="card-head">
              <div>
                <span class="eyebrow">ZDRAVLJE</span>
                <h2>Stanje mreže</h2>
              </div>
              <span class="live-badge"><span></span>live</span>
            </div>

            <div class="health-main">
              <div class="uptime-ring" [style.background]="uptimeRing">
                <div class="ring-inner">
                  <strong>{{ avgUptime }}%</strong>
                  <span>uptime</span>
                </div>
              </div>
              <div class="health-counts">
                <div class="health-count">
                  <span class="count-dot online"></span>
                  <strong>{{ onlineCount }}</strong>
                  <span>online</span>
                </div>
                <div class="health-count">
                  <span class="count-dot offline"></span>
                  <strong>{{ offlineCount }}</strong>
                  <span>offline</span>
                </div>
                <div class="health-count">
                  <span class="count-dot unknown"></span>
                  <strong>{{ unknownCount }}</strong>
                  <span>unknown</span>
                </div>
              </div>
            </div>

            <div class="health-row">
              <span>Uspešnost gašenja</span>
              <strong>{{ shutdownSuccessRate }}%</strong>
            </div>
            <div class="health-bar"><span [style.width.%]="shutdownSuccessRate"></span></div>

            <div class="health-row">
              <span>Uptime&nbsp;&nbsp;90%+</span>
              <strong>{{ uptimeBands.excellent }}/{{ stats.length }}</strong>
            </div>
            <div class="health-bar muted"><span [style.width.%]="bandPct(uptimeBands.excellent)"></span></div>

            <div class="health-row">
              <span>Neuspešna gašenja</span>
              <strong class="danger">{{ failedShutdowns }}</strong>
            </div>
          </div>
        </div>

        <!-- Heatmap -->
        <div class="card heatmap-card">
          <div class="card-head">
            <div>
              <span class="eyebrow">RASPORED</span>
              <h2>Kada se računari bude i gase</h2>
            </div>
            <div class="heat-actions">
              <span class="card-note">{{ heatTotal | number }} događaja</span>
              <div class="segmented small">
                <button [class.active]="heatmapMode === 'wol'" (click)="setHeatmapMode('wol')">WoL</button>
                <button [class.active]="heatmapMode === 'shutdown'" (click)="setHeatmapMode('shutdown')">Gašenja</button>
              </div>
            </div>
          </div>

          <div class="heatmap-scroll">
            <div class="heatmap-grid">
              <div class="heat-hours">
                <span class="heat-spacer"></span>
                <span *ngFor="let hour of hours" class="heat-hour">{{ hour % 3 === 0 ? hour : '' }}</span>
              </div>
              <div class="heat-row" *ngFor="let row of heatRows">
                <span class="heat-day">{{ row.label }}</span>
                <span *ngFor="let cell of row.cells" class="heat-cell"
                      [style.background]="cell.color" [title]="cell.title"></span>
              </div>
            </div>
          </div>
          <div class="heat-legend">
            <span>manje</span>
            <i class="heat-scale" [class.shutdown]="heatmapMode === 'shutdown'"></i>
            <span>više</span>
            <span class="heat-hint">Pon–Ned · 00–23h</span>
          </div>
        </div>

        <!-- Room + OS insights -->
        <div class="insights-grid">
          <div class="card rooms-card">
            <div class="card-head">
              <div>
                <span class="eyebrow">PROSTORIJE</span>
                <h2>Uptime po prostorijama</h2>
              </div>
            </div>
            <div class="room-list" *ngIf="roomBreakdown.length; else noRooms">
              <div class="room-row" *ngFor="let room of roomBreakdown">
                <div class="room-row-head">
                  <span class="room-row-name">{{ room.room_name }}</span>
                  <span class="room-row-meta">{{ room.online }}/{{ room.total }} online</span>
                  <strong>{{ room.avg_uptime }}%</strong>
                </div>
                <div class="room-row-bar">
                  <span [style.width.%]="room.avg_uptime" [style.background]="uptimeColor(room.avg_uptime)"></span>
                </div>
                <div class="room-row-foot">
                  <span>{{ room.wol }} WoL</span>
                  <span>{{ room.shutdown }} gašenja</span>
                </div>
              </div>
            </div>
            <ng-template #noRooms><div class="mini-empty">Računari nisu dodeljeni prostorijama.</div></ng-template>
          </div>

          <div class="card os-card">
            <div class="card-head">
              <div>
                <span class="eyebrow">INVENTAR</span>
                <h2>Operativni sistemi</h2>
              </div>
              <span class="card-note">{{ stats.length }} računara</span>
            </div>
            <div class="os-bars">
              <div class="os-item" *ngFor="let item of osBreakdown">
                <div class="os-item-head">
                  <span class="os-name"><app-os-icon [type]="item.type"></app-os-icon>{{ item.label }}</span>
                  <strong>{{ item.count }} <small>{{ item.pct }}%</small></strong>
                </div>
                <div class="os-track"><span [style.width.%]="item.pct" [style.background]="item.color"></span></div>
              </div>
              <div *ngIf="!osBreakdown.length" class="mini-empty">Nema OS podataka.</div>
            </div>
          </div>
        </div>

        <!-- Computer table -->
        <div class="card table-card">
          <div class="table-head">
            <div>
              <span class="eyebrow">DETALJI</span>
              <h2>Računari</h2>
            </div>
            <div class="table-tools">
              <div class="search-box">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" [(ngModel)]="search" (ngModelChange)="applyTable()" placeholder="Pretraži računar ili prostoriju...">
              </div>
              <span class="card-note">{{ tableStats.length }} prikazano</span>
            </div>
          </div>

          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th (click)="sortBy('name')" class="sortable">Računar <span>{{ sortArrow('name') }}</span></th>
                  <th (click)="sortBy('status')" class="sortable">Status <span>{{ sortArrow('status') }}</span></th>
                  <th (click)="sortBy('uptime')" class="sortable">Uptime <span>{{ sortArrow('uptime') }}</span></th>
                  <th (click)="sortBy('hours')" class="sortable col-hours">Online h <span>{{ sortArrow('hours') }}</span></th>
                  <th (click)="sortBy('wol')" class="sortable">WoL <span>{{ sortArrow('wol') }}</span></th>
                  <th (click)="sortBy('shutdown')" class="sortable">Gašenja <span>{{ sortArrow('shutdown') }}</span></th>
                  <th class="col-check">Provera</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <ng-container *ngFor="let stat of tableStats">
                  <tr class="data-row" [class.expanded]="expandedId === stat.id" (click)="toggleExpand(stat.id)">
                    <td>
                      <div class="comp-cell">
                        <app-os-icon [type]="effectiveOs(stat)"></app-os-icon>
                        <div>
                          <strong>{{ stat.name }}</strong>
                          <span>{{ stat.room_name || 'Neraspoređeno' }}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span class="status-pill" [class.online]="stat.current_status === 'online'" [class.offline]="stat.current_status === 'offline'">
                        <span class="status-dot"></span>{{ stat.current_status }}
                      </span>
                    </td>
                    <td>
                      <div class="uptime-cell">
                        <div class="uptime-track"><span [style.width.%]="clampPct(stat.uptime_pct)" [style.background]="uptimeColor(stat.uptime_pct)"></span></div>
                        <strong>{{ stat.uptime_pct | number:'1.1-1' }}%</strong>
                      </div>
                    </td>
                    <td class="col-hours">{{ stat.online_hours | number:'1.1-1' }}h</td>
                    <td><span class="num-pill blue">{{ stat.wol_count }}</span></td>
                    <td>
                      <span class="num-pill red">{{ stat.shutdown_count }}</span>
                      <span class="failed-count" *ngIf="stat.shutdown_failed_count">{{ stat.shutdown_failed_count }} fail</span>
                    </td>
                    <td class="col-check muted">{{ timeAgo(stat.last_checked) }}</td>
                    <td class="expand-cell">
                      <button class="expand-btn" [class.open]="expandedId === stat.id" (click)="$event.stopPropagation(); toggleExpand(stat.id)" title="Detalji">
                        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
                      </button>
                    </td>
                  </tr>
                  <tr *ngIf="expandedId === stat.id" class="detail-row">
                    <td colspan="8">
                      <div class="detail-grid">
                        <div class="detail-timeline">
                          <div class="detail-label-row">
                            <span>Activity timeline</span>
                            <span class="tl-legend"><i class="tl-dot online"></i>online <i class="tl-dot offline"></i>offline</span>
                          </div>
                          <div class="timeline-bar" *ngIf="getTimeline(stat.id).length; else noTimeline">
                            <span *ngFor="let segment of getTimeline(stat.id)"
                                  class="timeline-segment"
                                  [class.online]="segment.status === 'online'"
                                  [class.offline]="segment.status === 'offline'"
                                  [style.width.%]="segment.percent"
                                  [title]="segment.tooltip"></span>
                          </div>
                          <ng-template #noTimeline><div class="timeline-empty">Nema dovoljno istorije za timeline.</div></ng-template>
                        </div>
                        <div class="detail-metrics">
                          <div><span>Uptime</span><strong>{{ stat.uptime_pct | number:'1.1-1' }}%</strong></div>
                          <div><span>Online</span><strong>{{ stat.online_hours | number:'1.1-1' }}h</strong></div>
                          <div><span>WoL</span><strong>{{ stat.wol_count }}</strong></div>
                          <div><span>Gašenja</span><strong>{{ stat.shutdown_count }}</strong></div>
                          <div><span>Neuspešno</span><strong class="danger">{{ stat.shutdown_failed_count || 0 }}</strong></div>
                          <div><span>OS</span><strong>{{ osLabel(effectiveOs(stat)) }}</strong></div>
                        </div>
                      </div>
                    </td>
                  </tr>
                </ng-container>
              </tbody>
            </table>
          </div>
          <div *ngIf="tableStats.length === 0" class="table-empty">Nema računara koji odgovaraju pretrazi.</div>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .stats-page { padding: 24px; max-width: 1500px; margin: 0 auto; box-sizing: border-box; }
    .eyebrow { display: block; color: var(--accent); font-size: 0.61rem; font-weight: 800; letter-spacing: 1.6px; margin-bottom: 4px; }
    .stats-hero { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
    .hero-copy h1 { margin: 0 0 4px; font-size: 1.7rem; letter-spacing: -0.4px; color: var(--text-heading); }
    .hero-copy p { margin: 0; color: var(--text-secondary); font-size: 0.88rem; }
    .hero-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .room-filter { display: flex; align-items: center; gap: 6px; padding: 0 10px; height: 38px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 10px; color: var(--text-muted); }
    .room-filter .icon { width: 14px; height: 14px; }
    .room-filter select { appearance: none; border: none; outline: none; background: transparent; color: var(--text-secondary); font-size: 0.78rem; font-weight: 600; cursor: pointer; max-width: 175px; }
    .period-selector { display: flex; gap: 3px; padding: 4px; background: var(--bg-badge); border: 1px solid var(--border); border-radius: 11px; }
    .period-btn { padding: 6px 12px; border: none; border-radius: 7px; background: transparent; color: var(--text-secondary); font-size: 0.78rem; font-weight: 700; cursor: pointer; transition: all 0.18s; }
    .period-btn.active { background: var(--bg-card); color: var(--accent); box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .btn-export { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg-card); color: var(--text-secondary); font-size: 0.76rem; font-weight: 700; cursor: pointer; transition: all 0.18s; }
    .btn-export:hover { border-color: var(--accent); color: var(--accent); transform: translateY(-1px); }
    .btn-export .icon { width: 14px; height: 14px; }

    .stats-skeleton { display: flex; flex-direction: column; gap: 14px; }
    .skeleton-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .skeleton-block, .skeleton-chart, .skeleton-wide, .skeleton-table { background: linear-gradient(90deg, var(--bg-card) 25%, var(--bg-badge) 50%, var(--bg-card) 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; border: 1px solid var(--border); box-shadow: var(--shadow); border-radius: 16px; }
    .skeleton-block { height: 110px; }
    .skeleton-main { display: grid; grid-template-columns: 1.6fr .9fr; gap: 14px; }
    .skeleton-chart { height: 320px; }
    .skeleton-wide { height: 230px; }
    .skeleton-table { height: 420px; }
    @keyframes shimmer { to { background-position: -200% 0; } }
    .empty-state { text-align: center; padding: 70px 20px; color: var(--text-secondary); background: var(--bg-card); border: 1px solid var(--border); border-radius: 18px; box-shadow: var(--shadow); }
    .empty-icon { color: var(--text-muted); margin-bottom: 10px; }
    .empty-icon .icon { width: 42px; height: 42px; }
    .empty-state h2 { margin: 0 0 6px; font-size: 1.2rem; color: var(--text-heading); }
    .empty-state p { margin: 0 0 16px; }

    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
    .kpi-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: 14px 15px; box-shadow: var(--shadow); display: flex; flex-direction: column; gap: 3px; min-width: 0; transition: transform 0.2s, box-shadow 0.2s; }
    .kpi-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-lg); }
    .kpi-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
    .kpi-icon { width: 30px; height: 30px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; }
    .kpi-icon svg { width: 15px; height: 15px; }
    .kpi-icon.green { background: rgba(16,185,129,0.12); color: #10b981; }
    .kpi-icon.blue { background: rgba(59,130,246,0.12); color: #3b82f6; }
    .kpi-icon.red { background: rgba(239,68,68,0.12); color: #ef4444; }
    .kpi-icon.amber { background: rgba(245,158,11,0.13); color: #f59e0b; }
    .delta { font-size: 0.62rem; font-weight: 800; padding: 3px 6px; border-radius: 99px; background: var(--bg-badge); color: var(--text-muted); }
    .delta.positive { background: rgba(16,185,129,0.11); color: #059669; }
    .delta.negative { background: rgba(239,68,68,0.1); color: #dc2626; }
    .delta.neutral { background: var(--bg-badge); color: var(--text-muted); }
    .kpi-value { font-size: 1.5rem; line-height: 1.1; font-weight: 800; color: var(--text-heading); letter-spacing: -0.4px; }
    .kpi-value small { font-size: 0.8rem; font-weight: 700; margin-left: 2px; color: var(--text-muted); }
    .kpi-label { font-size: 0.7rem; color: var(--text-secondary); font-weight: 700; }
    .kpi-foot { font-size: 0.62rem; color: var(--text-muted); margin-top: 3px; }
    .kpi-progress { height: 5px; border-radius: 99px; background: var(--bg-badge); overflow: hidden; margin-top: 5px; }
    .kpi-progress span { display: block; height: 100%; border-radius: 99px; }

    .card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 17px; box-shadow: var(--shadow); }
    .main-grid { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(280px, 0.9fr); gap: 14px; margin-bottom: 14px; }
    .activity-card { padding: 18px; min-width: 0; }
    .health-card { padding: 18px; }
    .card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
    .card-head h2 { margin: 0; font-size: 0.98rem; color: var(--text-heading); }
    .card-note { color: var(--text-muted); font-size: 0.66rem; font-weight: 600; white-space: nowrap; }
    .live-badge { display: inline-flex; align-items: center; gap: 4px; color: #059669; background: rgba(16,185,129,0.1); padding: 3px 7px; border-radius: 99px; font-size: 0.61rem; font-weight: 800; text-transform: uppercase; }
    .live-badge span { width: 5px; height: 5px; border-radius: 50%; background: #10b981; animation: pulse 1.6s infinite; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: .35; } }
    .activity-chart-wrap { height: 270px; position: relative; }
    .health-main { display: flex; align-items: center; gap: 16px; margin: 8px 0 14px; }
    .uptime-ring { width: 128px; height: 128px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 9px; box-shadow: inset 0 0 0 1px var(--border); }
    .ring-inner { width: 100%; height: 100%; border-radius: 50%; background: var(--bg-card); display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid var(--border); }
    .ring-inner strong { font-size: 1.45rem; color: var(--text-heading); font-weight: 800; letter-spacing: -0.4px; }
    .ring-inner span { font-size: 0.62rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; }
    .health-counts { display: flex; flex-direction: column; gap: 7px; flex: 1; }
    .health-count { display: grid; grid-template-columns: 9px 1fr auto; align-items: center; gap: 6px; font-size: 0.68rem; color: var(--text-secondary); }
    .health-count strong { color: var(--text-heading); font-size: 0.8rem; }
    .count-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
    .count-dot.online { background: #10b981; }
    .count-dot.offline { background: #ef4444; }
    .count-dot.unknown { background: #94a3b8; }
    .health-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 0.68rem; color: var(--text-muted); margin-top: 7px; }
    .health-row strong { color: var(--text-heading); font-size: 0.72rem; }
    .health-row strong.danger { color: #dc2626; }
    .health-bar { height: 5px; border-radius: 99px; background: var(--bg-badge); overflow: hidden; margin-top: 4px; }
    .health-bar span { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #10b981, #34d399); }
    .health-bar.muted span { background: linear-gradient(90deg, #3b82f6, #60a5fa); }

    .heatmap-card { padding: 18px; margin-bottom: 14px; }
    .heat-actions { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
    .segmented { display: flex; gap: 2px; background: var(--bg-badge); border: 1px solid var(--border); border-radius: 8px; padding: 2px; }
    .segmented button { border: none; background: transparent; color: var(--text-muted); font-size: 0.64rem; font-weight: 700; padding: 4px 8px; border-radius: 6px; cursor: pointer; }
    .segmented button.active { background: var(--bg-card); color: var(--accent); box-shadow: var(--shadow); }
    .heatmap-scroll { overflow-x: auto; }
    .heatmap-grid { min-width: 680px; }
    .heat-hours, .heat-row { display: grid; grid-template-columns: 38px repeat(24, minmax(0, 1fr)); gap: 3px; align-items: center; }
    .heat-hours { margin-bottom: 3px; }
    .heat-hour { font-size: 0.52rem; color: var(--text-muted); text-align: center; }
    .heat-day { font-size: 0.6rem; color: var(--text-muted); font-weight: 700; }
    .heat-cell { height: 16px; border-radius: 3px; background: var(--bg-page); transition: transform 0.12s; }
    .heat-cell:hover { transform: scale(1.25); outline: 1px solid var(--accent); }
    .heat-legend { display: flex; align-items: center; gap: 6px; justify-content: flex-end; margin-top: 8px; color: var(--text-muted); font-size: 0.58rem; }
    .heat-scale { width: 70px; height: 6px; border-radius: 99px; background: linear-gradient(90deg, rgba(59,130,246,0.12), rgba(59,130,246,0.95)); }
    .heat-scale.shutdown { background: linear-gradient(90deg, rgba(239,68,68,0.1), rgba(239,68,68,0.9)); }
    .heat-hint { margin-left: auto; }

    .insights-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 14px; margin-bottom: 14px; }
    .rooms-card, .os-card { padding: 18px; }
    .room-list { display: flex; flex-direction: column; gap: 11px; }
    .room-row-head { display: flex; align-items: center; gap: 8px; font-size: 0.72rem; }
    .room-row-name { color: var(--text-heading); font-weight: 700; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .room-row-meta { color: var(--text-muted); font-size: 0.62rem; }
    .room-row-head strong { color: var(--text-heading); font-size: 0.72rem; }
    .room-row-bar { height: 6px; border-radius: 99px; background: var(--bg-badge); overflow: hidden; margin: 4px 0; }
    .room-row-bar span { display: block; height: 100%; border-radius: 99px; }
    .room-row-foot { display: flex; gap: 12px; color: var(--text-muted); font-size: 0.58rem; }
    .os-bars { display: flex; flex-direction: column; gap: 11px; }
    .os-item-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 0.72rem; color: var(--text-secondary); }
    .os-name { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
    .os-item-head strong { color: var(--text-heading); font-size: 0.74rem; }
    .os-item-head small { color: var(--text-muted); font-size: 0.6rem; font-weight: 600; }
    .os-track { height: 7px; border-radius: 99px; background: var(--bg-badge); overflow: hidden; margin-top: 4px; }
    .os-track span { display: block; height: 100%; border-radius: 99px; }
    .mini-empty { color: var(--text-muted); font-size: 0.72rem; padding: 10px 0; }

    .table-card { padding: 18px; }
    .table-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
    .table-tools { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .search-box { display: flex; align-items: center; gap: 6px; padding: 0 10px; height: 34px; border: 1px solid var(--border); border-radius: 9px; background: var(--bg-input); color: var(--text-muted); }
    .search-box .icon { width: 14px; height: 14px; }
    .search-box input { border: none; outline: none; background: transparent; color: var(--text-primary); font-size: 0.74rem; width: 190px; }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; min-width: 800px; }
    th { padding: 8px 10px; text-align: left; font-size: 0.59rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid var(--border); white-space: nowrap; }
    th.sortable { cursor: pointer; user-select: none; }
    th.sortable:hover { color: var(--accent); }
    th span { color: var(--accent); }
    td { padding: 9px 10px; border-bottom: 1px solid var(--border); font-size: 0.72rem; color: var(--text-secondary); }
    .data-row { cursor: pointer; transition: background 0.15s; }
    .data-row:hover td, .data-row.expanded td { background: var(--bg-row-hover); }
    .comp-cell { display: flex; align-items: center; gap: 7px; min-width: 160px; }
    .comp-cell strong { display: block; color: var(--text-heading); font-size: 0.76rem; }
    .comp-cell span { display: block; color: var(--text-muted); font-size: 0.62rem; margin-top: 1px; }
    .status-pill { display: inline-flex; align-items: center; gap: 4px; font-size: 0.64rem; text-transform: capitalize; color: var(--text-muted); }
    .status-pill.online { color: #059669; font-weight: 700; }
    .status-pill.offline { color: #dc2626; font-weight: 700; }
    .status-dot { width: 6px; height: 6px; border-radius: 50%; background: #94a3b8; display: inline-block; }
    .status-pill.online .status-dot { background: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,0.12); }
    .status-pill.offline .status-dot { background: #ef4444; }
    .uptime-cell { display: flex; align-items: center; gap: 7px; min-width: 110px; }
    .uptime-track { width: 58px; height: 5px; border-radius: 99px; background: var(--bg-badge); overflow: hidden; }
    .uptime-track span { display: block; height: 100%; border-radius: 99px; }
    .uptime-cell strong { font-size: 0.66rem; color: var(--text-heading); }
    .num-pill { display: inline-block; min-width: 24px; text-align: center; border-radius: 99px; padding: 2px 6px; font-size: 0.62rem; font-weight: 700; }
    .num-pill.blue { background: rgba(59,130,246,0.1); color: #2563eb; }
    .num-pill.red { background: rgba(239,68,68,0.09); color: #dc2626; }
    .failed-count { margin-left: 4px; color: #dc2626; font-size: 0.56rem; }
    .muted { color: var(--text-muted); }
    .expand-cell { width: 30px; }
    .expand-btn { width: 24px; height: 24px; border: 1px solid var(--border); border-radius: 7px; background: var(--bg-card); color: var(--text-muted); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: all 0.2s; }
    .expand-btn .icon { width: 13px; height: 13px; transition: transform 0.2s; }
    .expand-btn.open .icon { transform: rotate(180deg); color: var(--accent); }
    .detail-row td { background: var(--bg-page); padding: 14px 16px; }
    .detail-grid { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 20px; align-items: center; }
    .detail-label-row { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 7px; color: var(--text-muted); font-size: 0.62rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; }
    .tl-legend { display: inline-flex; align-items: center; gap: 4px; text-transform: none; letter-spacing: 0; font-weight: 500; }
    .tl-dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; margin-left: 3px; }
    .tl-dot.online { background: #10b981; }
    .tl-dot.offline { background: #ef4444; }
    .timeline-bar { display: flex; height: 12px; border-radius: 99px; overflow: hidden; background: var(--bg-badge); }
    .timeline-segment.online { background: #10b981; }
    .timeline-segment.offline { background: #ef4444; }
    .timeline-empty { color: var(--text-muted); font-size: 0.68rem; padding: 6px 0; }
    .detail-metrics { display: grid; grid-template-columns: repeat(3, auto); gap: 8px 20px; }
    .detail-metrics div { display: flex; flex-direction: column; gap: 1px; }
    .detail-metrics span { font-size: 0.56rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; }
    .detail-metrics strong { font-size: 0.72rem; color: var(--text-heading); }
    .detail-metrics strong.danger { color: #dc2626; }
    .table-empty { text-align: center; padding: 26px; color: var(--text-muted); font-size: 0.76rem; }

    @media (max-width: 1100px) {
      .main-grid { grid-template-columns: 1fr; }
      .insights-grid { grid-template-columns: 1fr; }
      .health-card { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18px; }
      .health-card .card-head { grid-column: 1 / -1; }
      .health-main { margin-top: 0; }
    }
    @media (max-width: 700px) {
      .stats-page { padding: 14px; }
      .stats-hero { align-items: stretch; }
      .hero-actions { width: 100%; flex-direction: column; align-items: stretch; }
      .room-filter { width: 100%; height: 40px; }
      .room-filter select { max-width: none; width: 100%; }
      .period-selector { width: 100%; }
      .period-btn { flex: 1; }
      .btn-export { justify-content: center; }
      .kpi-grid { grid-template-columns: repeat(2, 1fr); gap: 8px; }
      .kpi-card { padding: 11px 12px; }
      .kpi-value { font-size: 1.2rem; }
      .health-card { display: block; }
      .health-main { margin-top: 8px; }
      .activity-chart-wrap { height: 230px; }
      .heatmap-card, .rooms-card, .os-card, .table-card, .activity-card, .health-card { padding: 13px; }
      .table-tools { width: 100%; justify-content: space-between; }
      .search-box input { width: 140px; }
      .heat-hint { display: none; }
      .detail-grid { grid-template-columns: 1fr; gap: 12px; }
      .detail-metrics { grid-template-columns: repeat(3, 1fr); }
      .col-hours, .col-check { display: none; }
      table { min-width: 620px; }
    }
    @media (max-width: 430px) {
      .kpi-grid { grid-template-columns: 1fr 1fr; }
      .kpi-foot { display: none; }
      .health-main { gap: 10px; }
      .uptime-ring { width: 106px; height: 106px; }
      .ring-inner strong { font-size: 1.2rem; }
    }
  `]
})
export class StatisticsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('activityChart') activityChartRef!: ElementRef<HTMLCanvasElement>;

  stats: StatEntry[] = [];
  activity: ActivityPoint[] = [];
  hourly: HourlyActivity = {
    wol: Array.from({ length: 7 }, () => Array(24).fill(0)),
    shutdown: Array.from({ length: 7 }, () => Array(24).fill(0))
  };
  summary: StatsSummary | null = null;
  roomBreakdown: RoomBreakdown[] = [];
  rooms: { id: number; name: string; building: string; floor: string }[] = [];
  selectedRoomId: number | null = null;
  selectedPeriod = 7;
  periods = [
    { label: '24h', days: 1 },
    { label: '7d', days: 7 },
    { label: '30d', days: 30 },
    { label: '90d', days: 90 }
  ];

  loading = true;
  search = '';
  tableStats: StatEntry[] = [];
  sortKey: SortKey = 'uptime';
  sortDir: 'asc' | 'desc' = 'desc';
  expandedId: number | null = null;
  heatmapMode: HeatmapMode = 'wol';
  heatRows: HeatRow[] = [];
  heatTotal = 0;
  osBreakdown: { type: string; label: string; count: number; pct: number; color: string }[] = [];
  uptimeBands = { excellent: 0, good: 0, poor: 0 };

  readonly hours = Array.from({ length: 24 }, (_, i) => i);
  readonly weekdayLabels = ['Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub', 'Ned'];
  private readonly weekdayNames = ['Ponedeljak', 'Utorak', 'Sreda', 'Četvrtak', 'Petak', 'Subota', 'Nedelja'];

  timelineSegments = new Map<number, { status: string; percent: number; tooltip: string }[]>();
  private activityChart: Chart | null = null;
  private themeSub?: Subscription;

  constructor(
    private api: ApiService,
    private notify: NotificationService,
    private theme: ThemeService
  ) {}

  get totalWol(): number { return this.summary?.wol_count ?? this.stats.reduce((sum, stat) => sum + stat.wol_count, 0); }
  get totalShutdowns(): number { return this.summary?.shutdown_count ?? this.stats.reduce((sum, stat) => sum + stat.shutdown_count, 0); }
  get totalOnlineHours(): number { return this.summary?.online_hours ?? this.stats.reduce((sum, stat) => sum + stat.online_hours, 0); }
  get failedShutdowns(): number { return this.summary?.shutdown_failed_count ?? this.stats.reduce((sum, stat) => sum + (stat.shutdown_failed_count || 0), 0); }
  get avgUptime(): number {
    if (this.summary) return this.summary.avg_uptime;
    if (!this.stats.length) return 0;
    return Math.round((this.stats.reduce((sum, stat) => sum + stat.uptime_pct, 0) / this.stats.length) * 10) / 10;
  }
  get onlineCount(): number { return this.summary?.online ?? this.stats.filter(stat => stat.current_status === 'online').length; }
  get offlineCount(): number { return this.summary?.offline ?? this.stats.filter(stat => stat.current_status === 'offline').length; }
  get unknownCount(): number { return this.summary?.unknown ?? this.stats.filter(stat => stat.current_status !== 'online' && stat.current_status !== 'offline').length; }
  get shutdownSuccessRate(): number {
    if (this.summary) return this.summary.shutdown_success_rate;
    const attempts = this.totalShutdowns + this.failedShutdowns;
    return attempts ? Math.round((this.totalShutdowns / attempts) * 1000) / 10 : 0;
  }
  get activityTotal(): number { return this.activity.reduce((sum, point) => sum + point.wol + point.shutdown, 0); }
  get uptimeRing(): string {
    const pct = Math.max(0, Math.min(100, this.avgUptime));
    return `conic-gradient(#10b981 0 ${pct}%, var(--bg-badge) ${pct}% 100%)`;
  }

  ngOnInit(): void {
    this.loadStats(this.selectedPeriod);
    this.themeSub = this.theme.theme$.subscribe(() => {
      setTimeout(() => this.renderActivityChart(), 60);
    });
  }

  ngAfterViewInit(): void {}

  ngOnDestroy(): void {
    this.themeSub?.unsubscribe();
    this.activityChart?.destroy();
  }

  loadStats(days: number, roomId: number | null | undefined = undefined): void {
    this.selectedPeriod = days;
    if (roomId !== undefined) this.selectedRoomId = roomId;
    this.loading = true;
    this.expandedId = null;
    this.timelineSegments.clear();

    this.api.getStatistics(days, this.selectedRoomId).subscribe({
      next: (res: StatisticsResponse) => {
        if (res.success && Array.isArray(res.stats)) {
          this.stats = res.stats;
          this.activity = Array.isArray(res.activity) ? res.activity : [];
          this.hourly = res.hourly || this.hourly;
          this.summary = res.summary || null;
          this.roomBreakdown = res.room_breakdown || [];
          this.rooms = Array.isArray(res.rooms) ? res.rooms : this.rooms;
          this.rebuildDerived();
        } else {
          this.resetData();
          this.notify.error(res.message || 'Statistika nije učitana');
        }
        this.loading = false;
        setTimeout(() => this.renderActivityChart(), 160);
      },
      error: () => {
        this.resetData();
        this.loading = false;
        this.notify.error('Statistika nije učitana');
      }
    });
  }

  private resetData(): void {
    this.stats = [];
    this.activity = [];
    this.hourly = { wol: Array.from({ length: 7 }, () => Array(24).fill(0)), shutdown: Array.from({ length: 7 }, () => Array(24).fill(0)) };
    this.summary = null;
    this.roomBreakdown = [];
    this.tableStats = [];
    this.heatRows = [];
    this.osBreakdown = [];
    this.timelineSegments.clear();
  }

  private rebuildDerived(): void {
    this.rebuildOsBreakdown();
    this.rebuildHeatmap();
    this.rebuildUptimeBands();
    this.rebuildTimelines();
    this.applyTable();
  }

  onRoomChange(roomId: number | null): void {
    this.loadStats(this.selectedPeriod, roomId);
  }

  setHeatmapMode(mode: HeatmapMode): void {
    if (this.heatmapMode === mode) return;
    this.heatmapMode = mode;
    this.rebuildHeatmap();
  }

  private rebuildHeatmap(): void {
    const grid = this.heatmapMode === 'wol' ? this.hourly.wol : this.hourly.shutdown;
    const values = grid.flat();
    const max = Math.max(1, ...values);
    this.heatTotal = values.reduce((sum, value) => sum + value, 0);
    const base = this.heatmapMode === 'wol' ? '59,130,246' : '239,68,68';
    this.heatRows = this.weekdayLabels.map((label, day) => ({
      label,
      cells: (grid[day] || Array(24).fill(0)).map((value, hour) => {
        const alpha = value === 0 ? 0.05 : 0.16 + (value / max) * 0.78;
        return {
          value,
          color: `rgba(${base},${alpha.toFixed(2)})`,
          title: `${this.weekdayNames[day]} ${String(hour).padStart(2, '0')}:00 — ${value}`
        };
      })
    }));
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
    this.osBreakdown = ['windows', 'linux', 'macos', 'unknown']
      .filter(type => groups.has(type))
      .map(type => ({
        type,
        label: meta[type]?.label || type,
        count: groups.get(type) || 0,
        pct: Math.round(((groups.get(type) || 0) / total) * 100),
        color: meta[type]?.color || '#94a3b8'
      }));
  }

  private rebuildUptimeBands(): void {
    this.uptimeBands = {
      excellent: this.stats.filter(stat => stat.uptime_pct >= 90).length,
      good: this.stats.filter(stat => stat.uptime_pct >= 70 && stat.uptime_pct < 90).length,
      poor: this.stats.filter(stat => stat.uptime_pct < 70).length
    };
  }

  bandPct(value: number): number {
    if (!this.stats.length) return 0;
    return Math.round((value / this.stats.length) * 100);
  }

  delta(field: 'avg_uptime' | 'wol_count' | 'shutdown_count' | 'online_hours'): { text: string; positive: boolean; neutral: boolean } {
    const current = (this.summary as any)?.[field] ?? 0;
    const previous = (this.summary?.previous as any)?.[field] ?? 0;
    const diff = current - previous;
    if (field === 'avg_uptime') {
      if (Math.abs(diff) < 0.05) return { text: '—', positive: false, neutral: true };
      return {
        text: `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp`,
        positive: diff >= 0,
        neutral: false
      };
    }
    const pct = previous > 0 ? (diff / previous) * 100 : (current > 0 ? 100 : 0);
    if (Math.abs(pct) < 0.5) return { text: '—', positive: false, neutral: true };
    return {
      text: `${pct >= 0 ? '+' : ''}${pct.toFixed(0)}%`,
      positive: pct >= 0,
      neutral: false
    };
  }

  applyTable(): void {
    const term = this.search.trim().toLowerCase();
    let rows = this.stats.filter(stat => {
      if (!term) return true;
      return stat.name.toLowerCase().includes(term)
        || (stat.room_name || '').toLowerCase().includes(term)
        || (stat.os_detected || stat.os_type || '').toLowerCase().includes(term)
        || stat.current_status.toLowerCase().includes(term);
    });

    rows = [...rows].sort((a, b) => {
      let result = 0;
      switch (this.sortKey) {
        case 'name': result = a.name.localeCompare(b.name); break;
        case 'status': result = (a.current_status || '').localeCompare(b.current_status || ''); break;
        case 'uptime': result = a.uptime_pct - b.uptime_pct; break;
        case 'hours': result = a.online_hours - b.online_hours; break;
        case 'wol': result = a.wol_count - b.wol_count; break;
        case 'shutdown': result = a.shutdown_count - b.shutdown_count; break;
      }
      return this.sortDir === 'asc' ? result : -result;
    });
    this.tableStats = rows;
  }

  sortBy(key: SortKey): void {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDir = key === 'name' || key === 'status' ? 'asc' : 'desc';
    }
    this.applyTable();
  }

  sortArrow(key: SortKey): string {
    if (this.sortKey !== key) return '';
    return this.sortDir === 'asc' ? '↑' : '↓';
  }

  toggleExpand(id: number): void {
    this.expandedId = this.expandedId === id ? null : id;
  }

  private rebuildTimelines(): void {
    for (const stat of this.stats) {
      this.timelineSegments.set(stat.id, this.buildTimeline(stat));
    }
  }

  getTimeline(statId: number): { status: string; percent: number; tooltip: string }[] {
    return this.timelineSegments.get(statId) || [];
  }

  private parseEventTime(value: string): number {
    const hasZone = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(value);
    return new Date(hasZone ? value : `${value}Z`).getTime();
  }

  private buildTimeline(stat: StatEntry): { status: string; percent: number; tooltip: string }[] {
    if (!stat.timeline || stat.timeline.length === 0) return [];

    const totalMs = this.selectedPeriod * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const periodStart = now - totalMs;

    const events = stat.timeline
      .map(event => ({ time: this.parseEventTime(event.time), status: event.status }))
      .filter(event => !isNaN(event.time))
      .sort((a, b) => a.time - b.time);
    if (!events.length) return [];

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

    const rawSegs: { start: number; end: number; status: string }[] = [];
    let cursor = periodStart;
    let curStatus = initialStatus;
    for (let i = firstIdxInWindow; i < events.length; i++) {
      const eventTime = Math.min(events[i].time, now);
      if (eventTime > cursor) {
        rawSegs.push({ start: cursor, end: eventTime, status: curStatus });
        cursor = eventTime;
      }
      curStatus = events[i].status;
      if (cursor >= now) break;
    }
    if (cursor < now) rawSegs.push({ start: cursor, end: now, status: curStatus });

    const merged: { start: number; end: number; status: string }[] = [];
    for (const seg of rawSegs) {
      if (merged.length && merged[merged.length - 1].status === seg.status) {
        merged[merged.length - 1].end = seg.end;
      } else {
        merged.push({ ...seg });
      }
    }

    return merged
      .map(seg => {
        const durationMs = seg.end - seg.start;
        const percent = (durationMs / totalMs) * 100;
        const durationH = durationMs / 3600000;
        return {
          status: seg.status,
          percent,
          tooltip: `${seg.status === 'online' ? 'Online' : 'Offline'}: ${durationH.toFixed(1)}h (${percent.toFixed(1)}%)`
        };
      })
      .filter(seg => seg.percent > 0.05);
  }

  private renderActivityChart(): void {
    if (!this.activityChartRef?.nativeElement) return;
    this.activityChart?.destroy();
    if (!this.activity.length) return;

    const canvas = this.activityChartRef.nativeElement;
    const context = canvas.getContext('2d');
    if (!context) return;

    const styles = getComputedStyle(document.documentElement);
    const textColor = styles.getPropertyValue('--text-secondary').trim();
    const mutedColor = styles.getPropertyValue('--text-muted').trim();
    const gridColor = styles.getPropertyValue('--border').trim();

    const wolGradient = context.createLinearGradient(0, 0, 0, 280);
    wolGradient.addColorStop(0, 'rgba(59,130,246,0.95)');
    wolGradient.addColorStop(1, 'rgba(59,130,246,0.28)');
    const shutdownGradient = context.createLinearGradient(0, 0, 0, 280);
    shutdownGradient.addColorStop(0, 'rgba(239,68,68,0.9)');
    shutdownGradient.addColorStop(1, 'rgba(239,68,68,0.25)');

    this.activityChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: this.activity.map(point => this.formatChartDate(point.date)),
        datasets: [
          {
            label: 'Buđenja',
            data: this.activity.map(point => point.wol),
            backgroundColor: wolGradient,
            borderRadius: 5,
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.65
          },
          {
            label: 'Gašenja',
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
            labels: { usePointStyle: true, boxWidth: 8, color: textColor, padding: 16, font: { size: 11 } }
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
            ticks: { color: mutedColor, maxRotation: 0, autoSkip: true, maxTicksLimit: 12, font: { size: 10 } }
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

  private formatChartDate(value: string): string {
    const parts = value.split('-');
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.` : value;
  }

  effectiveOs(stat: StatEntry): string {
    return stat.os_detected || stat.os_type || 'unknown';
  }

  osLabel(type: string): string {
    return ({ windows: 'Windows', linux: 'Linux', macos: 'macOS', unknown: 'Unknown' } as Record<string, string>)[type] || type || 'Unknown';
  }

  clampPct(value: number): number {
    return Math.min(100, Math.max(0, value || 0));
  }

  uptimeColor(value: number): string {
    const pct = this.clampPct(value);
    return pct >= 90 ? '#10b981' : pct >= 70 ? '#f59e0b' : '#ef4444';
  }

  timeAgo(value: string | null | undefined): string {
    if (!value) return '—';
    const then = this.parseEventTime(value);
    if (isNaN(then)) return '—';
    const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (seconds < 60) return 'upravo sad';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `pre ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `pre ${hours} h`;
    const days = Math.floor(hours / 24);
    return `pre ${days} d`;
  }

  downloadCsv(): void {
    const escape = (value: string | number | null | undefined) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows: (string | number)[][] = [];

    rows.push(['WoL Manager statistika']);
    rows.push(['Period', `${this.selectedPeriod} dana`, 'Prostorija', this.selectedRoomId ? (this.rooms.find(room => room.id === this.selectedRoomId)?.name || '') : 'Sve']);
    rows.push([]);
    rows.push(['Sažetak']);
    rows.push(['Prosečan uptime %', this.avgUptime]);
    rows.push(['Online', this.onlineCount]);
    rows.push(['Offline', this.offlineCount]);
    rows.push(['Unknown', this.unknownCount]);
    rows.push(['WoL paketa', this.totalWol]);
    rows.push(['Uspešna gašenja', this.totalShutdowns]);
    rows.push(['Neuspešna gašenja', this.failedShutdowns]);
    rows.push(['Uspešnost gašenja %', this.shutdownSuccessRate]);
    rows.push(['Online sati', this.totalOnlineHours]);
    rows.push([]);
    rows.push(['Po prostorijama']);
    rows.push(['Prostorija', 'Online', 'Ukupno', 'Uptime %', 'WoL', 'Gašenja']);
    this.roomBreakdown.forEach(room => rows.push([room.room_name, room.online, room.total, room.avg_uptime, room.wol, room.shutdown]));
    rows.push([]);
    rows.push(['Dnevna aktivnost']);
    rows.push(['Datum', 'WoL', 'Gašenja']);
    this.activity.forEach(point => rows.push([point.date, point.wol, point.shutdown]));
    rows.push([]);
    rows.push(['Računari']);
    rows.push(['Računar', 'Prostorija', 'Status', 'OS', 'Uptime %', 'Online sati', 'WoL', 'Gašenja', 'Neuspešno', 'Poslednja provera']);
    this.stats.forEach(stat => rows.push([
      stat.name,
      stat.room_name || '',
      stat.current_status,
      this.effectiveOs(stat),
      stat.uptime_pct,
      stat.online_hours,
      stat.wol_count,
      stat.shutdown_count,
      stat.shutdown_failed_count || 0,
      stat.last_checked || ''
    ]));

    const csv = '\uFEFF' + rows.map(row => row.map(escape).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wol-statistika-${this.selectedPeriod}d.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}
