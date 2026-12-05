import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { WebSocketService } from '../../services/websocket.service';
import { OsIconComponent } from '../../components/os-icon/os-icon.component';
import { SshTerminalComponent } from '../../components/ssh-terminal/ssh-terminal.component';
import {
  RoomComputer,
  RoomDetailData,
  RoomFormData,
  RoomLayoutPlacement,
  RoomSummary,
  RoomsSettings
} from '../../models/room.model';

type ViewMode = 'list' | 'plan';

@Component({
  selector: 'app-room-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, OsIconComponent, SshTerminalComponent],
  template: `
    <div class="room-page">
      <div *ngIf="loading" class="loading"><div class="loader"></div></div>

      <div *ngIf="!loading && error" class="error-state">
        <h2>Prostorija nije dostupna</h2>
        <p>{{ error }}</p>
        <a routerLink="/rooms" [queryParams]="{ all: 1 }" class="btn btn-primary">Nazad na prostorije</a>
      </div>

      <ng-container *ngIf="!loading && !error && room">
        <div class="room-hero">
          <div class="room-heading">
            <a routerLink="/rooms" [queryParams]="{ all: 1 }" class="back-link">← Prostorije</a>
            <div class="title-row">
              <span class="room-badge">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-7h6v7"/></svg>
              </span>
              <div>
                <h1>{{ room.name }}</h1>
                <p class="room-sub">
                  {{ room.building || 'Bez zgrade' }}<ng-container *ngIf="room.floor"> · {{ room.floor }}</ng-container>
                  <span class="sep">·</span>
                  <span class="online-count" [class.zero-online]="onlineCount === 0"><span class="status-dot"></span>{{ onlineCount }}/{{ totalCount }} online</span>
                </p>
              </div>
            </div>
          </div>

          <div class="room-actions" *ngIf="!editMode">
            <div class="view-toggle" *ngIf="settings?.rooms_allow_view_switch">
              <button [class.active]="view === 'plan'" (click)="view = 'plan'">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                Tlocrt
              </button>
              <button [class.active]="view === 'list'" (click)="view = 'list'">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                Lista
              </button>
            </div>

            <button class="btn btn-default-room" [class.active]="isDefaultRoom"
                    (click)="toggleDefaultRoom()" [disabled]="busyDefault"
                    [title]="isDefaultRoom ? 'Ukloni podrazumevanu prostoriju' : 'Otvori ovu prostoriju odmah kada uđeš u Prostorije'">
              <span *ngIf="busyDefault" class="spinner-sm"></span>
              <svg *ngIf="!busyDefault" class="icon" viewBox="0 0 24 24" [attr.fill]="isDefaultRoom ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              {{ isDefaultRoom ? 'Moja prostorija' : 'Postavi kao moju' }}
            </button>
            <button class="btn btn-wake" (click)="wakeRoom()" [disabled]="busy['wake'] || controllableCount === 0">
              <span *ngIf="busy['wake']" class="spinner-sm"></span>
              <svg *ngIf="!busy['wake']" class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg>
              {{ isAdmin ? 'Uključi sve' : 'Uključi moje' }} ({{ controllableCount }})
            </button>
            <button class="btn btn-off" (click)="shutdownRoom()" [disabled]="busy['shutdown'] || controllableOnlineCount === 0">
              <span *ngIf="busy['shutdown']" class="spinner-sm"></span>
              <svg *ngIf="!busy['shutdown']" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
              {{ isAdmin ? 'Isključi sve' : 'Isključi moje' }}
            </button>
            <ng-container *ngIf="isAdmin">
              <button class="btn btn-outline" (click)="enterEdit()">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>
                Uredi raspored
              </button>
              <button class="btn btn-icon" (click)="openRoomSettings()" title="Podešavanja prostorije">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              </button>
            </ng-container>
          </div>

          <div class="edit-actions" *ngIf="editMode">
            <div class="grid-size">
              <label>Kolone</label>
              <input type="number" min="1" max="12" [(ngModel)]="draftCols" (change)="resizeDraft()">
              <label>Redovi</label>
              <input type="number" min="1" max="12" [(ngModel)]="draftRows" (change)="resizeDraft()">
            </div>
            <button class="btn btn-outline" (click)="autoArrange()">Automatski rasporedi</button>
            <button class="btn btn-secondary" (click)="cancelEdit()">Otkaži</button>
            <button class="btn btn-primary" (click)="saveLayout()" [disabled]="savingLayout">
              <span *ngIf="savingLayout" class="spinner-sm"></span>
              {{ savingLayout ? 'Čuvanje...' : 'Sačuvaj raspored' }}
            </button>
          </div>
        </div>

        <div class="room-content">
          <div class="room-main">
            <!-- LIST VIEW -->
            <div *ngIf="view === 'list' && !editMode" class="list-card">
              <div class="list-toolbar">
                <div class="room-search">
                  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  <input type="text" [(ngModel)]="search" placeholder="Pretraži računare...">
                </div>
                <span class="muted-note">{{ listComputers.length }} prikazano</span>
              </div>

              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Računar</th>
                      <th>Dodeljen</th>
                      <th>OS</th>
                      <th>Status</th>
                      <th *ngIf="isAdmin">IP</th>
                      <th>Akcije</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let c of listComputers" [class.row-selected]="selected?.id === c.id">
                      <td>
                        <button class="name-btn" (click)="selectComputer(c)">
                          <app-os-icon [type]="effectiveOs(c)"></app-os-icon>
                          <span>{{ c.name }}</span>
                          <span *ngIf="!c.can_control" class="lock-mini" title="Nije vam dodeljen">🔒</span>
                        </button>
                      </td>
                      <td>{{ assignedLabel(c) }}</td>
                      <td><span class="os-label">{{ osLabel(effectiveOs(c)) }}</span></td>
                      <td>
                        <span class="status-pill" [class.online]="c.status === 'online'" [class.offline]="c.status === 'offline'">
                          <span class="status-dot"></span>{{ c.status }}
                        </span>
                      </td>
                      <td *ngIf="isAdmin" class="mono">{{ c.ip_address || '—' }}</td>
                      <td>
                        <div class="row-actions" *ngIf="c.can_control; else lockedActions">
                          <button class="mini-action wake" (click)="wakeComputer(c)" [disabled]="busy['wake-'+c.id]" title="Wake">
                            <svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg>
                          </button>
                          <button class="mini-action off" (click)="shutdownComputer(c)" [disabled]="!canShutdown(c) || busy['shutdown-'+c.id]" title="Shutdown">
                            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
                          </button>
                          <button class="mini-action term" (click)="openTerminal(c)" [disabled]="!canUseTerminal(c)" title="Terminal">
                            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
                          </button>
                        </div>
                        <ng-template #lockedActions><span class="locked-note">🔒 bez pristupa</span></ng-template>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div *ngIf="listComputers.length === 0" class="list-empty">Nema računara koji odgovaraju pretrazi.</div>
            </div>

            <!-- PLAN VIEW -->
            <div *ngIf="view === 'plan' || editMode" class="plan-card">
              <div class="plan-head">
                <div>
                  <span class="eyebrow">FLOOR PLAN</span>
                  <h2>{{ editMode ? 'Uređivanje rasporeda' : 'Raspored računara' }}</h2>
                </div>
                <div class="plan-legend">
                  <span><i class="legend-dot online"></i>online</span>
                  <span><i class="legend-dot offline"></i>offline</span>
                  <span><i class="legend-dot unknown"></i>unknown</span>
                  <span *ngIf="!editMode"><span class="legend-lock">🔒</span>bez pristupa</span>
                </div>
              </div>

              <div class="plan-scroll" [class.editing]="editMode">
                <div class="floor-plan" [style.grid-template-columns]="'repeat(' + gridCols + ', minmax(0, 1fr))'">
                  <ng-container *ngFor="let row of rows; let y = index">
                    <ng-container *ngFor="let col of cols; let x = index">
                      <div class="plan-cell"
                           [class.edit-cell]="editMode"
                           [class.empty-cell]="!cellAt(x, y)"
                           [class.target-cell]="editMode && !cellAt(x, y)"
                           (click)="onCellClick(x, y)">
                        <ng-container *ngIf="cellAt(x, y) as c">
                          <div class="pc-tile"
                               [class.online]="c.status === 'online'"
                               [class.offline]="c.status === 'offline'"
                               [class.locked]="!c.can_control"
                               [class.selected]="editMode ? selectedComputerId === c.id : selected?.id === c.id"
                               (click)="selectComputer(c, $event)">
                            <div class="pc-tile-top">
                              <span class="pc-name" [title]="c.name">{{ c.name }}</span>
                              <span *ngIf="!c.can_control" class="lock-badge">🔒</span>
                            </div>
                            <span class="pc-user">{{ assignedLabel(c) }}</span>
                            <div class="pc-foot">
                              <app-os-icon [type]="effectiveOs(c)"></app-os-icon>
                              <span class="pc-status" [class.online]="c.status === 'online'" [class.offline]="c.status === 'offline'">
                                <span class="status-dot"></span>{{ c.status }}
                              </span>
                            </div>
                          </div>
                        </ng-container>
                      </div>
                    </ng-container>
                  </ng-container>
                </div>
              </div>

              <p class="plan-hint" *ngIf="editMode">
                Izaberi računar iz liste ili sa tlocrta, pa klikni ćeliju gde treba da stoji.
              </p>
            </div>

            <!-- EDIT TRAY -->
            <div *ngIf="editMode" class="tray-card">
              <div class="tray-head">
                <div>
                  <span class="eyebrow">DOSTUPNI RAČUNARI</span>
                  <h3>Neraspoređeni</h3>
                </div>
                <div class="tray-actions">
                  <a routerLink="/admin/computers/add" [queryParams]="{ room_id: room.id }" class="btn btn-outline btn-xs">
                    + Novi računar
                  </a>
                </div>
              </div>
              <div class="tray-list" *ngIf="draftTray.length; else noTray">
                <button *ngFor="let c of draftTray" class="tray-item"
                        [class.selected]="selectedComputerId === c.id"
                        (click)="selectDraft(c)">
                  <app-os-icon [type]="effectiveOs(c)"></app-os-icon>
                  <span class="tray-name">{{ c.name }}</span>
                  <span class="tray-user">{{ assignedLabel(c) }}</span>
                  <span class="tray-room" *ngIf="c.room_name && c.room_id !== room.id">{{ c.room_name }}</span>
                  <span class="status-dot" [class.online]="c.status === 'online'" [class.offline]="c.status === 'offline'"></span>
                </button>
              </div>
              <ng-template #noTray><div class="tray-empty">Svi dostupni računari su na tlocrtu.</div></ng-template>
            </div>

            <!-- UNPLACED IN VIEW MODE -->
            <div *ngIf="!editMode && unplaced.length" class="tray-card">
              <div class="tray-head">
                <div>
                  <span class="eyebrow">VAN TLOCRTA</span>
                  <h3>Neraspoređeni u ovoj prostoriji</h3>
                </div>
                <span class="muted-note">{{ unplaced.length }}</span>
              </div>
              <div class="tray-list">
                <button *ngFor="let c of unplaced" class="tray-item" (click)="selectComputer(c)">
                  <app-os-icon [type]="effectiveOs(c)"></app-os-icon>
                  <span class="tray-name">{{ c.name }}</span>
                  <span class="tray-user">{{ assignedLabel(c) }}</span>
                  <span class="status-dot" [class.online]="c.status === 'online'" [class.offline]="c.status === 'offline'"></span>
                </button>
              </div>
            </div>
          </div>

          <!-- SIDE PANEL -->
          <aside class="side-panel">
            <ng-container *ngIf="(editMode ? selectedDraft : selected) as c; else noSelection">
              <div class="side-head">
                <div class="side-title">
                  <app-os-icon [type]="effectiveOs(c)"></app-os-icon>
                  <div>
                    <h3>{{ c.name }}</h3>
                    <span class="side-status" [class.online]="c.status === 'online'" [class.offline]="c.status === 'offline'">
                      <span class="status-dot"></span>{{ c.status }}
                    </span>
                  </div>
                </div>
                <button class="side-close" (click)="clearSelection()">×</button>
              </div>

              <div class="detail-list">
                <div class="detail-row">
                  <span>OS</span>
                  <strong>{{ osLabel(effectiveOs(c)) }}</strong>
                </div>
                <div class="detail-row">
                  <span>Dodeljen</span>
                  <strong>{{ assignedLabel(c) }}</strong>
                </div>
                <div class="detail-row" *ngIf="c.ip_address">
                  <span>IP</span>
                  <strong class="mono">{{ c.ip_address }}</strong>
                </div>
                <div class="detail-row" *ngIf="c.mac_address">
                  <span>MAC</span>
                  <strong class="mono">{{ c.mac_address }}</strong>
                </div>
                <div class="detail-row" *ngIf="c.last_checked">
                  <span>Poslednja provera</span>
                  <strong>{{ timeAgo(c.last_checked) }}</strong>
                </div>
              </div>

              <div *ngIf="!c.can_control" class="locked-panel">
                <span class="locked-icon">🔒</span>
                <p>Niste vlasnik ovog računara. Kontrolu može da izvrši administrator ili dodeljeni korisnik.</p>
              </div>

              <div *ngIf="c.can_control && !editMode" class="side-actions">
                <button class="side-btn wake" (click)="wakeComputer(c)" [disabled]="busy['wake-'+c.id]">
                  <svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.09 12.97H11L9 22 19.91 10H13z"/></svg>
                  {{ busy['wake-'+c.id] ? 'Šaljem...' : 'Uključi' }}
                </button>
                <button class="side-btn off" (click)="shutdownComputer(c)" [disabled]="!canShutdown(c) || busy['shutdown-'+c.id]">
                  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
                  Isključi
                </button>
                <button class="side-btn term" (click)="openTerminal(c)" [disabled]="!canUseTerminal(c)">
                  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
                  Terminal
                </button>
              </div>

              <div *ngIf="editMode" class="side-actions">
                <button class="side-btn" (click)="unplaceSelected()" [disabled]="!isSelectedPlaced()">Ukloni sa tlocrta</button>
                <button class="side-btn off" (click)="removeSelectedFromRoom()">Ukloni iz prostorije</button>
              </div>

              <div *ngIf="isAdmin && !editMode" class="side-admin">
                <button class="text-danger" (click)="removeComputerFromRoom(c)">Ukloni iz prostorije</button>
              </div>
            </ng-container>
            <ng-template #noSelection>
              <div class="side-empty">
                <div class="side-empty-icon">🖱️</div>
                <h3>Izaberi računar</h3>
                <p>Klikni na pločicu u tlocrtu ili na red u listi da vidiš detalje i akcije.</p>
              </div>
            </ng-template>
          </aside>
        </div>
      </ng-container>
    </div>

    <!-- Room settings modal -->
    <div *ngIf="showRoomSettings" class="modal-backdrop" (click)="closeRoomSettings()">
      <div class="modal" (click)="$event.stopPropagation()">
        <div class="modal-head">
          <div>
            <span class="eyebrow">ROOM</span>
            <h2>Podešavanja prostorije</h2>
          </div>
          <button class="modal-close" (click)="closeRoomSettings()">×</button>
        </div>
        <div class="form-grid">
          <div class="form-group full">
            <label>Naziv *</label>
            <input type="text" [(ngModel)]="roomForm.name" maxlength="120">
          </div>
          <div class="form-group">
            <label>Zgrada</label>
            <input type="text" [(ngModel)]="roomForm.building" maxlength="120">
          </div>
          <div class="form-group">
            <label>Sprat</label>
            <input type="text" [(ngModel)]="roomForm.floor" maxlength="50">
          </div>
          <div class="form-group">
            <label>Kolone</label>
            <input type="number" [(ngModel)]="roomForm.grid_cols" min="1" max="12">
          </div>
          <div class="form-group">
            <label>Redovi</label>
            <input type="number" [(ngModel)]="roomForm.grid_rows" min="1" max="12">
          </div>
          <div class="form-group full">
            <label>Vidljivost</label>
            <select [(ngModel)]="roomForm.visibility">
              <option value="all">Svi prijavljeni korisnici</option>
              <option value="assigned">Samo korisnici sa dodeljenim računarom</option>
              <option value="hidden">Samo administratori</option>
            </select>
          </div>
          <div class="form-group full">
            <label>Opis</label>
            <textarea [(ngModel)]="roomForm.description" rows="2"></textarea>
          </div>
        </div>
        <div class="modal-actions between">
          <button class="btn btn-danger-outline" (click)="deleteRoom()">Obriši prostoriju</button>
          <div class="modal-actions">
            <button class="btn btn-secondary" (click)="closeRoomSettings()">Otkaži</button>
            <button class="btn btn-primary" (click)="saveRoomSettings()" [disabled]="savingRoom || !roomForm.name.trim()">
              {{ savingRoom ? 'Čuvanje...' : 'Sačuvaj' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <app-ssh-terminal *ngIf="terminalComputer" [computer]="terminalComputer" (close)="terminalComputer = null"></app-ssh-terminal>
  `,
  styles: [`
    .room-page { padding: 24px; max-width: 1500px; margin: 0 auto; box-sizing: border-box; }
    .loading { text-align: center; padding: 90px; }
    .loader { width: 40px; height: 40px; border: 4px solid var(--loader-track); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .error-state { text-align: center; padding: 70px 20px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 18px; }
    .error-state h2 { margin: 0 0 8px; color: var(--text-heading); }
    .error-state p { color: var(--text-secondary); margin-bottom: 18px; }

    .room-hero { display: flex; justify-content: space-between; align-items: flex-end; gap: 18px; margin-bottom: 18px; flex-wrap: wrap; }
    .back-link { display: inline-block; color: var(--text-muted); font-size: 0.78rem; font-weight: 700; text-decoration: none; margin-bottom: 9px; }
    .back-link:hover { color: var(--accent); }
    .title-row { display: flex; align-items: center; gap: 12px; }
    .room-badge { width: 46px; height: 46px; border-radius: 13px; display: flex; align-items: center; justify-content: center; background: var(--accent-glow); color: var(--accent); }
    .room-badge .icon { width: 24px; height: 24px; }
    .room-hero h1 { margin: 0; font-size: 1.65rem; letter-spacing: -0.4px; color: var(--text-heading); }
    .room-sub { margin: 3px 0 0; color: var(--text-muted); font-size: 0.8rem; }
    .sep { margin: 0 6px; opacity: 0.5; }
    .online-count { color: #059669; font-weight: 700; display: inline-flex; align-items: center; gap: 5px; }
    .online-count.zero-online { color: var(--text-muted); }
    .online-count.zero-online .status-dot { background: #94a3b8; box-shadow: none; }
    .status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--text-muted); display: inline-block; flex-shrink: 0; }
    .online-count .status-dot, .status-pill.online .status-dot, .pc-status.online .status-dot, .status-dot.online { background: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,0.12); }
    .status-pill.offline .status-dot, .pc-status.offline .status-dot, .status-dot.offline { background: #ef4444; }
    .room-actions, .edit-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .view-toggle { display: flex; gap: 2px; padding: 3px; background: var(--bg-badge); border: 1px solid var(--border); border-radius: 10px; }
    .view-toggle button { display: inline-flex; align-items: center; gap: 5px; border: none; background: transparent; color: var(--text-muted); padding: 6px 10px; border-radius: 7px; font-size: 0.74rem; font-weight: 700; cursor: pointer; }
    .view-toggle button.active { background: var(--bg-card); color: var(--accent); box-shadow: var(--shadow); }
    .view-toggle .icon { width: 13px; height: 13px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 9px 13px; border: 1px solid transparent; border-radius: 10px; font-size: 0.78rem; font-weight: 700; cursor: pointer; transition: all 0.18s; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn .icon { width: 14px; height: 14px; }
    .btn-primary { background: linear-gradient(135deg, var(--accent), #3b82f6); color: white; box-shadow: 0 5px 14px rgba(0,102,204,0.22); }
    .btn-primary:hover:not(:disabled) { transform: translateY(-1px); }
    .btn-secondary { background: var(--bg-badge); color: var(--text-secondary); }
    .btn-outline { background: var(--bg-card); border-color: var(--border); color: var(--text-secondary); }
    .btn-outline:hover { border-color: var(--accent); color: var(--accent); }
    .btn-default-room { background: var(--bg-card); border-color: var(--border); color: var(--text-secondary); }
    .btn-default-room:hover, .btn-default-room.active { border-color: rgba(245,158,11,0.45); color: #b45309; background: rgba(245,158,11,0.09); }
    .btn-wake { background: rgba(16,185,129,0.12); border-color: rgba(16,185,129,0.25); color: #059669; }
    .btn-off { background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.22); color: #dc2626; }
    .btn-icon { padding: 9px; background: var(--bg-card); border-color: var(--border); color: var(--text-secondary); }
    .btn-xs { padding: 6px 9px; font-size: 0.7rem; }
    .btn-danger-outline { background: transparent; border-color: rgba(239,68,68,0.3); color: #dc2626; }
    .grid-size { display: flex; align-items: center; gap: 6px; padding: 3px 8px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 9px; }
    .grid-size label { font-size: 0.66rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; }
    .grid-size input { width: 42px; padding: 5px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg-input); color: var(--text-primary); text-align: center; }
    .spinner-sm { width: 12px; height: 12px; border: 2px solid rgba(255,255,255,0.45); border-top-color: currentColor; border-radius: 50%; animation: spin 0.8s linear infinite; }

    .room-content { display: grid; grid-template-columns: minmax(0, 1fr) 315px; gap: 16px; align-items: start; }
    .room-main { min-width: 0; }
    .plan-card, .list-card, .tray-card, .side-panel { background: var(--bg-card); border: 1px solid var(--border); border-radius: 17px; box-shadow: var(--shadow); }
    .plan-card { padding: 18px; }
    .plan-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
    .eyebrow { display: block; color: var(--accent); font-size: 0.6rem; font-weight: 800; letter-spacing: 1.5px; margin-bottom: 4px; }
    .plan-head h2 { margin: 0; font-size: 1rem; color: var(--text-heading); }
    .plan-legend { display: flex; gap: 10px; flex-wrap: wrap; color: var(--text-muted); font-size: 0.65rem; font-weight: 600; }
    .plan-legend span { display: inline-flex; align-items: center; gap: 4px; }
    .legend-dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; background: var(--text-muted); }
    .legend-dot.online { background: #10b981; }
    .legend-dot.offline { background: #ef4444; }
    .legend-dot.unknown { background: #94a3b8; }
    .legend-lock { font-size: 0.6rem; }
    .plan-scroll { overflow-x: auto; }
    .floor-plan { display: grid; gap: 8px; min-width: 520px; }
    .plan-cell { min-height: 92px; border-radius: 12px; }
    .plan-cell.edit-cell { border: 1px dashed var(--border); background: var(--bg-page); }
    .plan-cell.target-cell:hover { border-color: var(--accent); background: var(--accent-glow); }
    .pc-tile {
      height: 100%; min-height: 92px; padding: 10px; box-sizing: border-box;
      background: var(--bg-card); border: 1px solid var(--border);
      border-top: 3px solid #94a3b8; border-radius: 12px;
      display: flex; flex-direction: column; gap: 4px; cursor: pointer;
      transition: transform 0.15s, box-shadow 0.15s, border-color 0.15s;
      overflow: hidden;
    }
    .pc-tile:hover { transform: translateY(-1px); box-shadow: var(--shadow); border-color: var(--accent); }
    .pc-tile.online { border-top-color: #10b981; }
    .pc-tile.offline { border-top-color: #ef4444; }
    .pc-tile.unknown { border-top-color: #94a3b8; }
    .pc-tile.locked { opacity: 0.8; background: var(--bg-page); }
    .pc-tile.selected { outline: 2px solid var(--accent); outline-offset: 1px; box-shadow: 0 0 0 4px var(--accent-glow); }
    .pc-tile-top { display: flex; justify-content: space-between; gap: 4px; align-items: flex-start; }
    .pc-name { font-size: 0.78rem; font-weight: 800; color: var(--text-heading); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pc-user { font-size: 0.68rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pc-foot { display: flex; align-items: center; justify-content: space-between; gap: 5px; margin-top: auto; }
    .pc-status { display: inline-flex; align-items: center; gap: 4px; font-size: 0.62rem; color: var(--text-muted); text-transform: capitalize; }
    .lock-badge { font-size: 0.6rem; }
    .lock-mini { font-size: 0.62rem; margin-left: 5px; }
    .plan-hint { margin: 12px 0 0; color: var(--text-muted); font-size: 0.75rem; }

    .list-card { overflow: hidden; }
    .list-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--border); }
    .room-search { display: flex; align-items: center; gap: 7px; color: var(--text-muted); }
    .room-search .icon { width: 15px; height: 15px; }
    .room-search input { border: none; outline: none; background: transparent; color: var(--text-primary); font-size: 0.82rem; width: 220px; }
    .muted-note { color: var(--text-muted); font-size: 0.7rem; font-weight: 600; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; min-width: 660px; }
    th { padding: 10px 14px; text-align: left; font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); background: var(--bg-page); border-bottom: 1px solid var(--border); }
    td { padding: 10px 14px; border-bottom: 1px solid var(--border); color: var(--text-secondary); font-size: 0.78rem; }
    tr:hover td, tr.row-selected td { background: var(--bg-row-hover); }
    .name-btn { display: inline-flex; align-items: center; gap: 7px; border: none; background: none; color: var(--text-primary); font-weight: 700; font-size: 0.8rem; cursor: pointer; padding: 0; }
    .os-label { font-size: 0.73rem; font-weight: 600; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.72rem; }
    .status-pill { display: inline-flex; align-items: center; gap: 5px; font-size: 0.68rem; text-transform: capitalize; }
    .status-pill.online { color: #059669; font-weight: 700; }
    .status-pill.offline { color: #dc2626; font-weight: 700; }
    .row-actions { display: flex; gap: 4px; }
    .mini-action { width: 27px; height: 27px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: 7px; background: var(--bg-card); color: var(--text-secondary); cursor: pointer; }
    .mini-action .icon { width: 12px; height: 12px; }
    .mini-action.wake { color: #059669; }
    .mini-action.off { color: #dc2626; }
    .mini-action.term { color: var(--accent); }
    .mini-action:disabled { opacity: 0.35; cursor: not-allowed; }
    .locked-note { color: var(--text-muted); font-size: 0.68rem; }
    .list-empty, .tray-empty { padding: 22px; text-align: center; color: var(--text-muted); font-size: 0.78rem; }

    .tray-card { margin-top: 14px; padding: 16px; }
    .tray-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 10px; }
    .tray-head h3 { margin: 0; font-size: 0.9rem; color: var(--text-heading); }
    .tray-list { display: flex; flex-wrap: wrap; gap: 7px; max-height: 190px; overflow-y: auto; }
    .tray-item { display: inline-flex; align-items: center; gap: 6px; padding: 7px 9px; border: 1px solid var(--border); border-radius: 9px; background: var(--bg-page); color: var(--text-secondary); cursor: pointer; font-size: 0.72rem; }
    .tray-item:hover, .tray-item.selected { border-color: var(--accent); background: var(--accent-glow); }
    .tray-name { font-weight: 700; color: var(--text-primary); }
    .tray-user { color: var(--text-muted); }
    .tray-room { color: var(--accent); font-size: 0.62rem; font-weight: 700; }

    .side-panel { padding: 16px; position: sticky; top: 18px; }
    .side-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 14px; }
    .side-title { display: flex; align-items: center; gap: 9px; min-width: 0; }
    .side-title h3 { margin: 0 0 2px; font-size: 1rem; color: var(--text-heading); overflow: hidden; text-overflow: ellipsis; }
    .side-status { display: inline-flex; align-items: center; gap: 4px; color: var(--text-muted); font-size: 0.68rem; text-transform: capitalize; }
    .side-status.online { color: #059669; font-weight: 700; }
    .side-status.offline { color: #dc2626; font-weight: 700; }
    .side-close { background: none; border: none; color: var(--text-muted); font-size: 1.3rem; cursor: pointer; line-height: 1; }
    .detail-list { display: flex; flex-direction: column; gap: 0; border-top: 1px solid var(--border); }
    .detail-row { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--border); font-size: 0.74rem; }
    .detail-row span { color: var(--text-muted); }
    .detail-row strong { color: var(--text-primary); text-align: right; font-weight: 600; }
    .locked-panel { margin-top: 14px; padding: 12px; border-radius: 10px; background: rgba(100,116,139,0.09); border: 1px solid var(--border); display: flex; gap: 8px; align-items: flex-start; }
    .locked-icon { font-size: 1rem; }
    .locked-panel p { margin: 0; color: var(--text-secondary); font-size: 0.73rem; line-height: 1.45; }
    .side-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 14px; }
    .side-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 8px 9px; border: 1px solid var(--border); border-radius: 9px; background: var(--bg-page); color: var(--text-secondary); font-size: 0.72rem; font-weight: 700; cursor: pointer; }
    .side-btn .icon { width: 12px; height: 12px; }
    .side-btn.wake { color: #059669; border-color: rgba(16,185,129,0.25); background: rgba(16,185,129,0.08); }
    .side-btn.off { color: #dc2626; border-color: rgba(239,68,68,0.22); background: rgba(239,68,68,0.06); }
    .side-btn.term { color: var(--accent); }
    .side-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .side-admin { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border); }
    .text-danger { background: none; border: none; color: #dc2626; font-size: 0.7rem; font-weight: 700; cursor: pointer; padding: 0; }
    .side-empty { text-align: center; padding: 28px 10px; }
    .side-empty-icon { font-size: 1.7rem; margin-bottom: 8px; }
    .side-empty h3 { margin: 0 0 5px; color: var(--text-heading); font-size: 0.95rem; }
    .side-empty p { margin: 0; color: var(--text-muted); font-size: 0.74rem; line-height: 1.45; }

    .modal-backdrop { position: fixed; inset: 0; z-index: 1200; background: rgba(15,23,42,0.55); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; padding: 18px; }
    .modal { width: 100%; max-width: 540px; max-height: 92vh; overflow: auto; background: var(--bg-card); border: 1px solid var(--border); border-radius: 18px; padding: 22px; box-shadow: var(--shadow-lg); }
    .modal-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 18px; }
    .modal-head h2 { margin: 0; font-size: 1.2rem; color: var(--text-heading); }
    .modal-close { background: none; border: none; color: var(--text-muted); font-size: 1.7rem; line-height: 1; cursor: pointer; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group.full { grid-column: 1 / -1; }
    .form-group label { font-size: 0.72rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.4px; }
    .form-group input, .form-group select, .form-group textarea { padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg-input); color: var(--text-primary); outline: none; font-size: 0.86rem; font-family: inherit; }
    .form-group input:focus, .form-group select:focus, .form-group textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
    .modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
    .modal-actions.between { justify-content: space-between; align-items: center; flex-wrap: wrap; }

    @media (max-width: 1000px) {
      .room-content { grid-template-columns: 1fr; }
      .side-panel { position: static; }
    }
    @media (max-width: 768px) {
      .room-page { padding: 16px; }
      .room-hero { align-items: stretch; }
      .room-actions, .edit-actions { width: 100%; }
      .room-actions .btn, .edit-actions .btn { flex: 1; }
      .form-grid { grid-template-columns: 1fr; }
      .room-search input { width: 100%; }
      .list-toolbar { flex-wrap: wrap; }
    }
    @media (max-width: 600px) {
      .plan-card { padding: 12px; }
      .floor-plan { min-width: 0; gap: 5px; }
      .plan-cell, .pc-tile { min-height: 72px; }
      .pc-tile { padding: 6px; border-radius: 9px; gap: 2px; }
      .pc-name { font-size: 0.66rem; }
      .pc-user { display: none; }
      .pc-status { font-size: 0; gap: 0; }
      .pc-status .status-dot { width: 6px; height: 6px; }
      .pc-foot app-os-icon { transform: scale(0.78); transform-origin: left center; }
      .lock-badge { font-size: 0.5rem; }
      .plan-legend { gap: 7px; font-size: 0.6rem; }
      .side-actions { grid-template-columns: 1fr; }
    }
  `]
})
export class RoomDetailComponent implements OnInit, OnDestroy {
  room: RoomSummary | null = null;
  computers: RoomComputer[] = [];
  unplaced: RoomComputer[] = [];
  available: RoomComputer[] = [];
  settings: RoomsSettings | null = null;

  loading = true;
  error = '';
  isAdmin = false;
  view: ViewMode = 'plan';
  search = '';
  selected: RoomComputer | null = null;
  terminalComputer: RoomComputer | null = null;
  busy: { [key: string]: boolean } = {};
  busyDefault = false;

  editMode = false;
  savingLayout = false;
  draftCols = 5;
  draftRows = 5;
  draftCells: (RoomComputer | null)[] = [];
  allDraftComputers: RoomComputer[] = [];
  draftTray: RoomComputer[] = [];
  removeIds = new Set<number>();
  selectedComputerId: number | null = null;

  viewCells: (RoomComputer | null)[] = [];
  private viewInitialized = false;
  private lastDraftCols = 5;

  showRoomSettings = false;
  savingRoom = false;
  roomForm: RoomFormData = this.emptyRoomForm();

  private roomId = 0;
  private subs = new Subscription();

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private notify: NotificationService,
    private ws: WebSocketService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.auth.isAdmin;
    this.roomId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadRoom();
    this.ws.connect();
    this.subs.add(this.ws.statusUpdates$.subscribe(update => this.handleStatusUpdate(update)));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get rows(): number[] {
    return Array.from({ length: this.gridRows }, (_, i) => i);
  }

  get cols(): number[] {
    return Array.from({ length: this.gridCols }, (_, i) => i);
  }

  get gridCols(): number {
    return this.editMode ? this.draftCols : (this.room?.grid_cols || 5);
  }

  get gridRows(): number {
    return this.editMode ? this.draftRows : (this.room?.grid_rows || 5);
  }

  get displayCells(): (RoomComputer | null)[] {
    return this.editMode ? this.draftCells : this.viewCells;
  }

  get totalCount(): number {
    return this.computers.length + this.unplaced.length;
  }

  get onlineCount(): number {
    return [...this.computers, ...this.unplaced].filter(c => c.status === 'online').length;
  }

  get controllableCount(): number {
    return [...this.computers, ...this.unplaced].filter(c => c.can_control).length;
  }

  get controllableOnlineCount(): number {
    return [...this.computers, ...this.unplaced].filter(c => c.can_control && c.has_ssh && c.status === 'online').length;
  }

  get isDefaultRoom(): boolean {
    return !!this.room && this.auth.currentUser?.default_room_id === this.room.id;
  }

  get listComputers(): RoomComputer[] {
    const term = this.search.trim().toLowerCase();
    const all = [...this.computers, ...this.unplaced];
    if (!term) return all;
    return all.filter(c =>
      c.name.toLowerCase().includes(term) ||
      this.assignedLabel(c).toLowerCase().includes(term) ||
      this.effectiveOs(c).toLowerCase().includes(term)
    );
  }

  get selectedDraft(): RoomComputer | null {
    if (this.selectedComputerId === null) return null;
    return this.allDraftComputers.find(c => c.id === this.selectedComputerId) || null;
  }

  loadRoom(): void {
    this.loading = true;
    this.error = '';
    this.api.getRoom(this.roomId).subscribe({
      next: res => {
        if (!res.success || !res.data) {
          this.error = res.message || 'Room not found';
          this.loading = false;
          return;
        }
        this.applyRoomData(res.data);
        this.loading = false;
      },
      error: err => {
        this.loading = false;
        this.error = err.status === 403
          ? 'Nemate pristup ovoj prostoriji ili je modul isključen.'
          : 'Greška pri učitavanju prostorije.';
      }
    });
  }

  private applyRoomData(data: RoomDetailData): void {
    this.room = { ...data.room };
    this.computers = data.computers || [];
    this.unplaced = data.unplaced || [];
    this.available = data.available || data.unassigned || [];
    this.settings = data.settings || null;
    if (!this.editMode && this.settings) {
      if (!this.viewInitialized) {
        this.view = this.settings.rooms_default_view;
        this.viewInitialized = true;
      }
      if (!this.settings.rooms_allow_view_switch) {
        this.view = this.settings.rooms_default_view;
      }
    }
    this.rebuildViewCells();
    this.syncSelected();
  }

  private rebuildViewCells(): void {
    const room = this.room;
    if (!room) {
      this.viewCells = [];
      return;
    }
    const cells: (RoomComputer | null)[] = new Array(room.grid_cols * room.grid_rows).fill(null);
    this.computers.forEach(c => {
      if (c.room_x === null || c.room_y === null) return;
      const index = c.room_y * room.grid_cols + c.room_x;
      if (index >= 0 && index < cells.length) cells[index] = c;
    });
    this.viewCells = cells;
  }

  private syncSelected(): void {
    if (!this.selected) return;
    const current = [...this.computers, ...this.unplaced].find(c => c.id === this.selected!.id);
    this.selected = current || null;
  }

  cellAt(x: number, y: number): RoomComputer | null {
    const index = y * this.gridCols + x;
    return this.displayCells[index] || null;
  }

  selectComputer(computer: RoomComputer, event?: Event): void {
    event?.stopPropagation();
    if (this.editMode) {
      this.selectedComputerId = computer.id;
    } else {
      this.selected = computer;
      this.selectedComputerId = computer.id;
    }
  }

  clearSelection(): void {
    this.selected = null;
    this.selectedComputerId = null;
  }

  effectiveOs(computer: RoomComputer): string {
    return computer.os_detected || computer.os_type || 'unknown';
  }

  osLabel(type: string): string {
    return ({ windows: 'Windows', linux: 'Linux', macos: 'macOS', unknown: 'Unknown' } as Record<string, string>)[type] || type || 'Unknown';
  }

  assignedLabel(computer: RoomComputer): string {
    const users = computer.assigned_users || [];
    if (!users.length) return 'Nedodeljen';
    if (users.length === 1) return users[0].username;
    return `${users[0].username} +${users.length - 1}`;
  }

  timeAgo(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';
    const then = new Date(dateStr).getTime();
    if (Number.isNaN(then)) return '—';
    const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (seconds < 60) return 'upravo sad';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `pre ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `pre ${hours} h`;
    const days = Math.floor(hours / 24);
    return `pre ${days} d`;
  }

  canShutdown(computer: RoomComputer): boolean {
    return !!computer.can_control && !!computer.has_ssh && computer.status === 'online';
  }

  canUseTerminal(computer: RoomComputer): boolean {
    return this.canShutdown(computer);
  }

  private handleStatusUpdate(update: { computer_id: number; status: string; os_detected?: string | null; os_confidence?: number; os_detected_at?: string | null; last_checked?: string }): void {
    const apply = (computer: RoomComputer) => {
      if (computer.id !== update.computer_id) return false;
      computer.status = update.status;
      if (update.os_detected != null) computer.os_detected = update.os_detected;
      if (update.os_confidence != null) computer.os_confidence = update.os_confidence;
      if (update.os_detected_at != null) computer.os_detected_at = update.os_detected_at;
      if (update.last_checked) computer.last_checked = update.last_checked;
      return true;
    };
    this.computers.forEach(apply);
    this.unplaced.forEach(apply);
    this.available.forEach(apply);
    this.rebuildViewCells();
    this.syncSelected();
  }

  // ---------- Room actions ----------
  wakeRoom(): void {
    this.runRoomAction('wake');
  }

  shutdownRoom(): void {
    if (!confirm(`Isključiti ${this.isAdmin ? 'sve dostupne' : 'vaše'} računare u ovoj prostoriji?`)) return;
    this.runRoomAction('shutdown');
  }

  private runRoomAction(action: 'wake' | 'shutdown', ids?: number[]): void {
    if (!this.room) return;
    const key = ids && ids.length === 1 ? `${action}-${ids[0]}` : action;
    this.busy[key] = true;
    this.api.roomAction(this.room.id, action, ids).subscribe({
      next: res => {
        this.busy[key] = false;
        if (res.success) {
          this.notify.success(res.message || 'Komanda je poslata');
          if (action === 'shutdown' && res.results) {
            const ids = new Set(res.results.filter(r => r.success).map(r => r.id));
            [...this.computers, ...this.unplaced].forEach(c => {
              if (ids.has(c.id)) c.status = 'offline';
            });
            this.rebuildViewCells();
            this.syncSelected();
          }
        } else {
          this.notify.error(res.message || 'Komanda nije izvršena');
        }
      },
      error: err => {
        this.busy[key] = false;
        this.notify.error(err.error?.message || 'Komanda nije izvršena');
      }
    });
  }

  wakeComputer(computer: RoomComputer): void {
    this.runRoomAction('wake', [computer.id]);
  }

  shutdownComputer(computer: RoomComputer): void {
    if (!confirm(`Isključiti računar "${computer.name}"?`)) return;
    this.runRoomAction('shutdown', [computer.id]);
  }

  openTerminal(computer: RoomComputer): void {
    if (!this.canUseTerminal(computer)) return;
    this.terminalComputer = computer;
  }

  removeComputerFromRoom(computer: RoomComputer): void {
    if (!this.room) return;
    if (!confirm(`Ukloniti "${computer.name}" iz prostorije? Računar ostaje u sistemu.`)) return;
    this.api.removeRoomComputer(this.room.id, computer.id).subscribe({
      next: res => {
        if (res.success) {
          this.notify.success(res.message || 'Računar je uklonjen iz prostorije');
          this.loadRoom();
        } else {
          this.notify.error(res.message || 'Greška');
        }
      },
      error: err => this.notify.error(err.error?.message || 'Greška')
    });
  }

  // ---------- Edit mode ----------
  enterEdit(): void {
    if (!this.room || !this.isAdmin) return;
    this.editMode = true;
    this.view = 'plan';
    this.selected = null;
    this.selectedComputerId = null;
    this.removeIds.clear();
    this.draftCols = this.room.grid_cols;
    this.draftRows = this.room.grid_rows;
    this.lastDraftCols = this.draftCols;
    this.draftCells = new Array(this.draftCols * this.draftRows).fill(null);

    const byId = new Map<number, RoomComputer>();
    [...this.computers, ...this.unplaced, ...this.available].forEach(c => byId.set(c.id, c));
    this.allDraftComputers = Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));

    this.computers.forEach(c => {
      if (c.room_x === null || c.room_y === null) return;
      const index = c.room_y * this.draftCols + c.room_x;
      if (index >= 0 && index < this.draftCells.length) this.draftCells[index] = c;
    });
    this.recomputeTray();
  }

  cancelEdit(): void {
    this.editMode = false;
    this.selectedComputerId = null;
    this.removeIds.clear();
    this.loadRoom();
  }

  resizeDraft(): void {
    this.draftCols = Math.max(1, Math.min(12, Number(this.draftCols) || 5));
    this.draftRows = Math.max(1, Math.min(12, Number(this.draftRows) || 5));
    const old = this.draftCells;
    const oldCols = this.lastDraftCols;
    const next = new Array(this.draftCols * this.draftRows).fill(null);
    old.forEach((computer, index) => {
      if (!computer) return;
      const x = index % oldCols;
      const y = Math.floor(index / oldCols);
      if (x < this.draftCols && y < this.draftRows) {
        next[y * this.draftCols + x] = computer;
      }
    });
    this.draftCells = next;
    this.lastDraftCols = this.draftCols;
    this.recomputeTray();
  }

  private recomputeTray(): void {
    const placed = new Set(this.draftCells.filter((c): c is RoomComputer => !!c).map(c => c.id));
    this.draftTray = this.allDraftComputers
      .filter(c => !placed.has(c.id) && !this.removeIds.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  selectDraft(computer: RoomComputer): void {
    this.selectedComputerId = computer.id;
  }

  isSelectedPlaced(): boolean {
    if (this.selectedComputerId === null) return false;
    return this.draftCells.some(c => c?.id === this.selectedComputerId);
  }

  onCellClick(x: number, y: number): void {
    if (!this.editMode || this.selectedComputerId === null) return;
    this.placeSelected(y * this.draftCols + x);
  }

  private placeSelected(index: number): void {
    const computer = this.selectedDraft;
    if (!computer) return;

    const sourceIndex = this.draftCells.findIndex(c => c?.id === computer.id);
    const target = this.draftCells[index];

    if (sourceIndex === index) {
      this.selectedComputerId = null;
      return;
    }

    if (target && target.id !== computer.id) {
      if (sourceIndex >= 0) {
        this.draftCells[sourceIndex] = target;
      }
      // If the selected computer came from the tray, the previous occupant
      // becomes unplaced and will appear in the tray after recompute.
    } else if (sourceIndex >= 0) {
      this.draftCells[sourceIndex] = null;
    }

    this.draftCells[index] = computer;
    this.recomputeTray();
    this.selectedComputerId = null;
  }

  unplaceSelected(): void {
    if (this.selectedComputerId === null) return;
    const index = this.draftCells.findIndex(c => c?.id === this.selectedComputerId);
    if (index >= 0) this.draftCells[index] = null;
    this.recomputeTray();
  }

  removeSelectedFromRoom(): void {
    if (this.selectedComputerId === null) return;
    const id = this.selectedComputerId;
    this.removeIds.add(id);
    this.draftCells = this.draftCells.map(c => c?.id === id ? null : c);
    this.allDraftComputers = this.allDraftComputers.filter(c => c.id !== id);
    this.recomputeTray();
    this.selectedComputerId = null;
  }

  autoArrange(): void {
    const pool = this.allDraftComputers.filter(c => !this.removeIds.has(c.id));
    this.draftCells = new Array(this.draftCols * this.draftRows).fill(null);
    pool.slice(0, this.draftCells.length).forEach((computer, index) => {
      this.draftCells[index] = computer;
    });
    this.recomputeTray();
    this.selectedComputerId = null;
  }

  saveLayout(): void {
    if (!this.room) return;
    const placements: RoomLayoutPlacement[] = [];
    this.draftCells.forEach((computer, index) => {
      if (!computer) return;
      placements.push({
        computer_id: computer.id,
        x: index % this.draftCols,
        y: Math.floor(index / this.draftCols)
      });
    });

    this.savingLayout = true;
    this.api.saveRoomLayout(this.room.id, {
      grid_cols: this.draftCols,
      grid_rows: this.draftRows,
      placements,
      ...(this.removeIds.size ? { remove_ids: Array.from(this.removeIds) } : {})
    }).subscribe({
      next: res => {
        this.savingLayout = false;
        if (res.success) {
          this.notify.success('Raspored je sačuvan');
          this.editMode = false;
          this.selectedComputerId = null;
          this.loadRoom();
        } else {
          this.notify.error(res.message || 'Greška pri čuvanju');
        }
      },
      error: err => {
        this.savingLayout = false;
        this.notify.error(err.error?.message || 'Greška pri čuvanju');
      }
    });
  }

  toggleDefaultRoom(): void {
    if (!this.room || this.busyDefault) return;
    const clear = this.isDefaultRoom;
    this.busyDefault = true;
    this.api.setDefaultRoom(clear ? null : this.room.id).subscribe({
      next: res => {
        this.busyDefault = false;
        if (res.success) {
          this.notify.success(clear ? 'Podrazumevana prostorija je uklonjena' : 'Ova prostorija će se otvarati prva');
          this.auth.checkAuth().subscribe();
        } else {
          this.notify.error(res.message || 'Greška');
        }
      },
      error: err => {
        this.busyDefault = false;
        this.notify.error(err.error?.message || 'Greška');
      }
    });
  }

  // ---------- Room settings ----------
  openRoomSettings(): void {
    if (!this.room) return;
    this.roomForm = {
      name: this.room.name,
      building: this.room.building,
      floor: this.room.floor,
      description: this.room.description,
      grid_cols: this.room.grid_cols,
      grid_rows: this.room.grid_rows,
      visibility: this.room.visibility
    };
    this.showRoomSettings = true;
  }

  closeRoomSettings(): void {
    if (!this.savingRoom) this.showRoomSettings = false;
  }

  saveRoomSettings(): void {
    if (!this.room || !this.roomForm.name.trim()) return;
    this.savingRoom = true;
    this.api.updateRoom(this.room.id, this.roomForm).subscribe({
      next: res => {
        this.savingRoom = false;
        if (res.success) {
          this.showRoomSettings = false;
          this.notify.success('Prostorija je ažurirana');
          this.loadRoom();
        } else {
          this.notify.error(res.message || 'Greška');
        }
      },
      error: err => {
        this.savingRoom = false;
        this.notify.error(err.error?.message || 'Greška');
      }
    });
  }

  deleteRoom(): void {
    if (!this.room) return;
    if (!confirm(`Obrisati prostoriju "${this.room.name}"? Računari ostaju u sistemu.`)) return;
    this.api.deleteRoom(this.room.id).subscribe({
      next: res => {
        if (res.success) {
          this.notify.success('Prostorija je obrisana');
          this.router.navigate(['/rooms'], { queryParams: { all: 1 } });
        } else {
          this.notify.error(res.message || 'Greška');
        }
      },
      error: err => this.notify.error(err.error?.message || 'Greška')
    });
  }

  private emptyRoomForm(): RoomFormData {
    return { name: '', building: '', floor: '', description: '', grid_cols: 5, grid_rows: 5, visibility: 'all' };
  }
}
