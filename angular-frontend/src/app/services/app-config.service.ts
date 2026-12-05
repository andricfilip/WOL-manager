import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, map, of, tap } from 'rxjs';
import { ApiService } from './api.service';
import { RoomsSettings } from '../models/room.model';

const DEFAULT_CONFIG: RoomsSettings = {
  enable_rooms: true,
  rooms_default_view: 'plan',
  rooms_allow_view_switch: true
};

@Injectable({
  providedIn: 'root'
})
export class AppConfigService {
  private configSubject = new BehaviorSubject<RoomsSettings | null>(null);
  public config$ = this.configSubject.asObservable();

  constructor(private api: ApiService) {}

  get config(): RoomsSettings {
    return this.configSubject.value || DEFAULT_CONFIG;
  }

  load(force = false): Observable<RoomsSettings> {
    const cached = this.configSubject.value;
    if (cached && !force) {
      return of(cached);
    }

    return this.api.getAppConfig().pipe(
      tap(res => {
        if (res.success && res.data) {
          this.configSubject.next({ ...DEFAULT_CONFIG, ...res.data });
        }
      }),
      map(res => res.data ? { ...DEFAULT_CONFIG, ...res.data } : DEFAULT_CONFIG),
    );
  }

  set(config: Partial<RoomsSettings>): void {
    this.configSubject.next({ ...this.config, ...config });
  }
}
