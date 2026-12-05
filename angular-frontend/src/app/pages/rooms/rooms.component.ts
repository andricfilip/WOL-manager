import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { AppConfigService } from '../../services/app-config.service';
import { NotificationService } from '../../services/notification.service';
import { RoomFormData, RoomSummary, RoomsSettings } from '../../models/room.model';

interface RoomCard extends RoomSummary {
  cells: ({ id: number; name: string; status: string; os_type: string } | null)[];
}

@Component({
  selector: 'app-rooms',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="rooms-page">
      <div class="rooms-hero">
        <div>
          <span class="eyebrow">OFFICE</span>
          <h1>Prostorije</h1>
          <p>Pregled kancelarija, laboratorija i rasporeda računara.</p>
        </div>
        <div class="hero-actions">
          <div class="search-box">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" [(ngModel)]="search" placeholder="Pretraži prostorije...">
          </div>
          <button *ngIf="isAdmin" class="btn btn-primary" (click)="openCreate()">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Nova prostorija
          </button>
        </div>
      </div>

      <div *ngIf="loading" class="loading"><div class="loader"></div></div>

      <div *ngIf="!loading && disabled" class="empty-state">
        <div class="empty-icon">🏢</div>
        <h2>Modul Prostorije je isključen</h2>
        <p *ngIf="isAdmin">Uključi ga u <a routerLink="/admin/settings">Admin → Settings → Prostorije</a>.</p>
        <p *ngIf="!isAdmin">Kontaktiraj administratora da uključi prikaz prostorija.</p>
      </div>

      <div *ngIf="!loading && !disabled && filtered.length === 0" class="empty-state">
        <div class="empty-icon">🏢</div>
        <h2>Još nema prostorija</h2>
        <p *ngIf="isAdmin">Napravi prvu prostoriju i rasporedi računare na tlocrt.</p>
        <button *ngIf="isAdmin" class="btn btn-primary" (click)="openCreate()">Napravi prostoriju</button>
      </div>

      <div *ngIf="!loading && !disabled && filtered.length" class="room-grid">
        <a *ngFor="let room of filtered" class="room-card" [routerLink]="['/rooms', room.id]">
          <div class="room-card-head">
            <div class="room-title">
              <span class="room-icon">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-7h6v7"/></svg>
              </span>
              <div>
                <h3>{{ room.name }}</h3>
                <span class="room-meta">{{ room.building || 'Bez zgrade' }}<ng-container *ngIf="room.floor"> · {{ room.floor }}</ng-container></span>
                <span class="default-room-badge" *ngIf="defaultRoomId === room.id">★ Moja prostorija</span>
              </div>
            </div>
            <span class="online-pill"
                  [class.all-online]="room.total_computers > 0 && room.online_computers === room.total_computers"
                  [class.zero-online]="room.online_computers === 0">
              <span class="dot"></span>{{ room.online_computers }}/{{ room.total_computers }}
            </span>
          </div>

          <div class="mini-plan" [style.grid-template-columns]="'repeat(' + room.grid_cols + ', 1fr)'">
            <span *ngFor="let cell of room.cells" class="mini-cell"
                  [class.has-pc]="!!cell"
                  [class.online]="cell?.status === 'online'"
                  [class.offline]="cell?.status === 'offline'"
                  [class.unknown]="cell && cell.status !== 'online' && cell.status !== 'offline'"
                  [title]="cell ? cell.name : ''">
              <span *ngIf="cell" class="mini-dot"></span>
            </span>
          </div>

          <div class="room-card-foot">
            <span>{{ room.total_computers }} računara</span>
            <span class="open-link">Otvori <span>→</span></span>
          </div>
        </a>
      </div>
    </div>

    <!-- Create room modal -->
    <div *ngIf="showCreate" class="modal-backdrop" (click)="closeCreate()">
      <div class="modal" (click)="$event.stopPropagation()">
        <div class="modal-head">
          <div>
            <span class="eyebrow">NEW ROOM</span>
            <h2>Nova prostorija</h2>
          </div>
          <button class="modal-close" (click)="closeCreate()">×</button>
        </div>

        <div class="form-grid">
          <div class="form-group full">
            <label>Naziv *</label>
            <input type="text" [(ngModel)]="form.name" placeholder="npr. Kancelarija 214" maxlength="120">
          </div>
          <div class="form-group">
            <label>Zgrada</label>
            <input type="text" [(ngModel)]="form.building" placeholder="npr. A" maxlength="120">
          </div>
          <div class="form-group">
            <label>Sprat</label>
            <input type="text" [(ngModel)]="form.floor" placeholder="npr. II sprat" maxlength="50">
          </div>
          <div class="form-group">
            <label>Kolone</label>
            <input type="number" [(ngModel)]="form.grid_cols" min="1" max="12">
          </div>
          <div class="form-group">
            <label>Redovi</label>
            <input type="number" [(ngModel)]="form.grid_rows" min="1" max="12">
          </div>
          <div class="form-group full">
            <label>Vidljivost</label>
            <select [(ngModel)]="form.visibility">
              <option value="all">Svi prijavljeni korisnici</option>
              <option value="assigned">Samo korisnici sa dodeljenim računarom</option>
              <option value="hidden">Samo administratori</option>
            </select>
          </div>
          <div class="form-group full">
            <label>Opis</label>
            <textarea [(ngModel)]="form.description" rows="2" placeholder="Opciono"></textarea>
          </div>
        </div>

        <div class="modal-actions">
          <button class="btn btn-secondary" (click)="closeCreate()">Otkaži</button>
          <button class="btn btn-primary" (click)="createRoom()" [disabled]="creating || !form.name.trim()">
            {{ creating ? 'Kreiranje...' : 'Napravi prostoriju' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .rooms-page { padding: 24px; max-width: 1400px; margin: 0 auto; box-sizing: border-box; }
    .rooms-hero { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; margin-bottom: 22px; flex-wrap: wrap; }
    .eyebrow { display: block; color: var(--accent); font-size: 0.64rem; font-weight: 800; letter-spacing: 1.7px; margin-bottom: 5px; }
    .rooms-hero h1 { margin: 0 0 4px; font-size: 1.7rem; color: var(--text-heading); letter-spacing: -0.3px; }
    .rooms-hero p { margin: 0; color: var(--text-secondary); font-size: 0.9rem; }
    .hero-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .search-box {
      display: flex; align-items: center; gap: 8px;
      padding: 0 12px; height: 40px; border: 1px solid var(--border);
      border-radius: 11px; background: var(--bg-card); color: var(--text-muted);
      box-shadow: var(--shadow);
    }
    .search-box .icon { width: 16px; height: 16px; }
    .search-box input { border: none; outline: none; background: transparent; color: var(--text-primary); font-size: 0.84rem; width: 190px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 10px 16px; border: 1px solid transparent; border-radius: 11px; font-weight: 700; cursor: pointer; font-size: 0.82rem; transition: all 0.2s; }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-primary { background: linear-gradient(135deg, var(--accent), #3b82f6); color: white; box-shadow: 0 5px 14px rgba(0,102,204,0.22); }
    .btn-primary:hover:not(:disabled) { transform: translateY(-1px); }
    .btn-secondary { background: var(--bg-badge); color: var(--text-secondary); }
    .btn .icon { width: 15px; height: 15px; }
    .loading { text-align: center; padding: 80px; }
    .loader { width: 40px; height: 40px; border: 4px solid var(--loader-track); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .empty-state { text-align: center; padding: 70px 20px; color: var(--text-secondary); background: var(--bg-card); border: 1px solid var(--border); border-radius: 18px; box-shadow: var(--shadow); }
    .empty-icon { font-size: 2.4rem; margin-bottom: 8px; }
    .empty-state h2 { margin: 0 0 6px; color: var(--text-heading); font-size: 1.2rem; }
    .empty-state p { margin: 0 0 16px; }
    .room-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    .room-card {
      display: block; text-decoration: none; color: inherit;
      background: var(--bg-card); border: 1px solid var(--border); border-radius: 18px;
      padding: 18px; box-shadow: var(--shadow); transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
    }
    .room-card:hover { transform: translateY(-3px); box-shadow: var(--shadow-lg); border-color: var(--accent); }
    .room-card-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .room-title { display: flex; gap: 11px; align-items: center; min-width: 0; }
    .room-icon { width: 38px; height: 38px; border-radius: 11px; display: flex; align-items: center; justify-content: center; background: var(--accent-glow); color: var(--accent); flex-shrink: 0; }
    .room-icon .icon { width: 19px; height: 19px; }
    .room-title h3 { margin: 0 0 2px; font-size: 1rem; color: var(--text-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .room-meta { color: var(--text-muted); font-size: 0.72rem; }
    .default-room-badge { display: inline-block; margin-top: 4px; padding: 2px 7px; border-radius: 99px; background: rgba(245,158,11,0.12); color: #b45309; font-size: 0.6rem; font-weight: 800; }
    .online-pill { display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 99px; background: var(--bg-badge); color: var(--text-secondary); font-size: 0.7rem; font-weight: 700; white-space: nowrap; }
    .online-pill .dot { width: 7px; height: 7px; border-radius: 50%; background: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,0.12); }
    .online-pill.all-online { background: rgba(16,185,129,0.11); color: #059669; }
    .online-pill.zero-online { color: var(--text-muted); }
    .online-pill.zero-online .dot { background: #94a3b8; box-shadow: none; }
    .mini-plan { display: grid; gap: 4px; margin: 16px 0; padding: 10px; background: var(--bg-page); border: 1px solid var(--border); border-radius: 12px; }
    .mini-cell { aspect-ratio: 1.6; border-radius: 4px; background: var(--bg-badge); opacity: 0.6; display: flex; align-items: center; justify-content: center; }
    .mini-cell.has-pc { opacity: 1; background: var(--bg-card-hover); border: 1px solid var(--border); }
    .mini-cell.online { background: rgba(16,185,129,0.16); border-color: rgba(16,185,129,0.35); }
    .mini-cell.offline { background: rgba(239,68,68,0.12); border-color: rgba(239,68,68,0.3); }
    .mini-cell.unknown { background: rgba(100,116,139,0.12); border-color: rgba(100,116,139,0.25); }
    .mini-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--text-muted); }
    .mini-cell.online .mini-dot { background: #10b981; }
    .mini-cell.offline .mini-dot { background: #ef4444; }
    .room-card-foot { display: flex; justify-content: space-between; color: var(--text-muted); font-size: 0.72rem; font-weight: 600; }
    .open-link { color: var(--accent); }
    .modal-backdrop { position: fixed; inset: 0; z-index: 1200; background: rgba(15,23,42,0.55); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; padding: 18px; }
    .modal { width: 100%; max-width: 540px; max-height: 92vh; overflow: auto; background: var(--bg-card); border: 1px solid var(--border); border-radius: 18px; padding: 22px; box-shadow: var(--shadow-lg); }
    .modal-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 18px; }
    .modal-head h2 { margin: 0; font-size: 1.2rem; color: var(--text-heading); }
    .modal-close { background: none; border: none; color: var(--text-muted); font-size: 1.7rem; line-height: 1; cursor: pointer; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group.full { grid-column: 1 / -1; }
    .form-group label { font-size: 0.72rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.4px; }
    .form-group input, .form-group select, .form-group textarea {
      padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px;
      background: var(--bg-input); color: var(--text-primary); outline: none; font-size: 0.86rem; font-family: inherit;
    }
    .form-group input:focus, .form-group select:focus, .form-group textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
    .modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
    @media (max-width: 768px) {
      .rooms-page { padding: 16px; }
      .rooms-hero { align-items: stretch; }
      .hero-actions { width: 100%; flex-direction: column; align-items: stretch; }
      .search-box input { width: 100%; }
      .room-grid { grid-template-columns: 1fr; }
      .form-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class RoomsComponent implements OnInit {
  rooms: RoomCard[] = [];
  loading = true;
  disabled = false;
  search = '';
  isAdmin = false;

  showCreate = false;
  creating = false;
  form: RoomFormData = this.emptyForm();
  private redirectToDefault = true;

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private appConfig: AppConfigService,
    private notify: NotificationService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.auth.isAdmin;
    this.redirectToDefault = this.route.snapshot.queryParamMap.get('all') !== '1';
    this.appConfig.load().subscribe();
    this.loadRooms();
  }

  get defaultRoomId(): number | null {
    return this.auth.currentUser?.default_room_id ?? null;
  }

  get filtered(): RoomCard[] {
    const term = this.search.trim().toLowerCase();
    if (!term) return this.rooms;
    return this.rooms.filter(room =>
      room.name.toLowerCase().includes(term) ||
      room.building.toLowerCase().includes(term) ||
      room.floor.toLowerCase().includes(term)
    );
  }

  loadRooms(): void {
    this.loading = true;
    this.api.getRooms().subscribe({
      next: res => {
        this.rooms = (res.data?.rooms || []).map(room => this.withCells(room));
        this.loading = false;
        this.disabled = false;

        if (this.redirectToDefault) {
          const defaultId = this.auth.currentUser?.default_room_id;
          if (defaultId && this.rooms.some(room => room.id === defaultId)) {
            this.router.navigate(['/rooms', defaultId]);
            return;
          }
          if (defaultId) {
            // Stale preference (room deleted or no longer visible): clear it.
            this.api.setDefaultRoom(null).subscribe({
              next: () => this.auth.checkAuth().subscribe()
            });
          }
        }
      },
      error: err => {
        this.loading = false;
        if (err.status === 403) this.disabled = true;
        else this.notify.error('Failed to load rooms');
      }
    });
  }

  private withCells(room: RoomSummary): RoomCard {
    const count = Math.max(1, room.grid_cols * room.grid_rows);
    const cells: ({ id: number; name: string; status: string; os_type: string } | null)[] = new Array(count).fill(null);
    room.computers.forEach(c => {
      if (c.room_x === null || c.room_y === null) return;
      const index = c.room_y * room.grid_cols + c.room_x;
      if (index >= 0 && index < count) {
        cells[index] = { id: c.id, name: c.name, status: c.status, os_type: c.os_detected || c.os_type };
      }
    });
    return { ...room, cells };
  }

  openCreate(): void {
    this.form = this.emptyForm();
    this.showCreate = true;
  }

  closeCreate(): void {
    if (!this.creating) this.showCreate = false;
  }

  createRoom(): void {
    if (!this.form.name.trim()) return;
    this.creating = true;
    this.api.createRoom(this.form).subscribe({
      next: res => {
        this.creating = false;
        if (res.success) {
          this.showCreate = false;
          this.notify.success('Prostorija je napravljena');
          this.loadRooms();
        } else {
          this.notify.error(res.message || 'Failed to create room');
        }
      },
      error: err => {
        this.creating = false;
        this.notify.error(err.error?.message || 'Failed to create room');
      }
    });
  }

  private emptyForm(): RoomFormData {
    return {
      name: '',
      building: '',
      floor: '',
      description: '',
      grid_cols: 5,
      grid_rows: 5,
      visibility: 'all'
    };
  }
}
